import { type Player, system } from "@minecraft/server";
import { KillTracker, type KillTrackerDeathEvent } from "../combat/killTracker";
import { EventSignal } from "../core/eventSignal";
import type { ReadonlyPlayerManager } from "../core/playerManager";
import type { TaskGroup } from "../core/taskGroup";

export interface EliminationSessionPlacement {
	eliminationTimestamp: number;
	playerId: string;
	playerName: string;
}

export interface EliminationSessionEndEvent {
	placements: EliminationSessionPlacement[];
	winners: Player[];
}

export class EliminationSession {
	public taskGroup: TaskGroup;
	public readonly onMatchEnd: EventSignal<EliminationSessionEndEvent>;
	public readonly killTracker: KillTracker;
	readonly #placements: EliminationSessionPlacement[]; // index 0 = last place
	#endGameTriggered: boolean;

	public constructor(taskGroup: TaskGroup) {
		this.taskGroup = taskGroup;
		this.onMatchEnd = new EventSignal();
		this.killTracker = new KillTracker(140);
		this.killTracker.onDeath.subscribe(this.#onDeath);
		this.#placements = [];
		this.#endGameTriggered = false;
	}

	public get players(): ReadonlyPlayerManager {
		return this.killTracker.players;
	}

	public init(): void {
		this.killTracker.init();
		this.#endGameTriggered = false;
	}

	public shutdown(): void {
		this.killTracker.shutdown();
		this.#placements.length = 0;
		this.#endGameTriggered = false;
	}

	public addPlayer(player: Player): void {
		this.killTracker.addPlayer(player);
	}

	public removePlayer(playerId: string, playerName: string, shouldEliminate = false): void {
		if (shouldEliminate) {
			this.#eliminate(playerId, playerName);
		} else {
			this.killTracker.attemptPlayerRemove(playerId);
		}
	}

	#eliminate(playerId: string, playerName: string): void {
		if (!this.killTracker.attemptPlayerRemove(playerId)) {
			return;
		}
		this.#placements.push({
			eliminationTimestamp: system.currentTick,
			playerId: playerId,
			playerName: playerName,
		});
		if (!this.#endGameTriggered && this.killTracker.players.size <= 1) {
			this.#endGameTriggered = true;
			this.taskGroup.timeout(this.endGame, 1); // Delay in case other players died on same tick
		}
	}

	public endGame = (): void => {
		this.#endGameTriggered = false;
		const alivePlayers = this.killTracker.players.getAll();
		for (const player of alivePlayers) {
			this.#placements.push({
				eliminationTimestamp: system.currentTick,
				playerId: player.id,
				playerName: player.name,
			});
		}
		this.killTracker.shutdown();
		this.onMatchEnd.triggerEvent({ placements: this.#placements, winners: alivePlayers });
		this.#placements.length = 0;
	};

	#onDeath = (event: KillTrackerDeathEvent): void => {
		this.#eliminate(event.deadPlayerId, event.deadPlayerName);
	};

	// position: 1 = first place, 2 = second place, etc
	public static getPositionFromEvent(
		event: EliminationSessionEndEvent,
		position: number,
	): EliminationSessionPlacement[] {
		if (position === 1 && event.winners.length > 0) {
			return event.winners.map((v) => {
				return { eliminationTimestamp: Infinity, playerId: v.id, playerName: v.name };
			});
		}
		let currentPosition = 1;
		let currentDeathTimestamp = Infinity;
		let i = event.placements.length - 1;
		for (; i >= 0; i--) {
			const current = event.placements[i];
			if (current === undefined) {
				continue;
			}
			if (currentPosition === position) {
				currentDeathTimestamp = current.eliminationTimestamp;
				break;
			}
			if (current.eliminationTimestamp < currentDeathTimestamp) {
				currentPosition++;
			}
		}
		if (currentPosition !== position) {
			return [];
		}
		const requestedPlacements: EliminationSessionPlacement[] = [];
		for (; i >= 0; i--) {
			const current = event.placements[i];
			if (current === undefined) {
				continue;
			}
			if (current.eliminationTimestamp === currentDeathTimestamp) {
				requestedPlacements.push(current);
			} else {
				break;
			}
		}
		return requestedPlacements;
	}
}
