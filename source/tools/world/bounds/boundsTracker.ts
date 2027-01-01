import { type Player, system, type Vector3 } from "@minecraft/server";
import { EventSignal } from "../../core/eventSignal";
import {
	PlayerManager,
	type PlayerManagerDisconnectEvent,
	type ReadonlyPlayerManager,
} from "../../core/playerManager";
import { Bounds } from "./bounds";

export interface OutOfBoundsTickEvent {
	players: Player[];
}

export interface ReenterBoundsEvent {
	player: Player;
}

export class BoundsTracker {
	public readonly bounds: Bounds;
	public readonly outOfBoundsTick: EventSignal<OutOfBoundsTickEvent>;
	public readonly onReenter: EventSignal<ReenterBoundsEvent>;
	readonly #players: PlayerManager;
	#outsidePlayerIds: Set<string>;
	#intervalTicks: number;
	#intervalId: number | null;

	public constructor(from: Vector3, to: Vector3) {
		this.bounds = new Bounds(from.x, from.y, from.z, to.x, to.y, to.z);
		this.#players = new PlayerManager();
		this.#players.onDisconnect.subscribe(this.#handleDisconnect);
		this.outOfBoundsTick = new EventSignal();
		this.onReenter = new EventSignal();
		this.#outsidePlayerIds = new Set();
		this.#intervalTicks = 20;
		this.#intervalId = null;
	}

	public get intervalTicks(): number {
		return this.#intervalTicks;
	}

	public set intervalTicks(val: number) {
		this.#intervalTicks = val;
		if (this.#intervalId !== null) {
			system.clearRun(this.#intervalId);
			this.#intervalId = system.runInterval(this.#tick, this.#intervalTicks);
		}
	}

	public get players(): ReadonlyPlayerManager {
		return this.#players;
	}

	public addPlayer(player: Player): void {
		this.#players.add(player);
		this.init();
	}

	public removePlayer(player: Player | string): void {
		this.#players.attemptRemove(player);
		this.#outsidePlayerIds.delete(typeof player === "string" ? player : player.id);
		if (this.#players.size === 0) {
			this.shutdown();
		}
	}

	public clearPlayers(): void {
		for (const p of this.#players.getPlayerIds()) {
			this.removePlayer(p);
		}
	}

	public init(): void {
		this.#intervalId ??= system.runInterval(this.#tick, this.#intervalTicks);
	}

	public shutdown(): void {
		this.clearPlayers();
		this.#players.shutdown();
		this.#outsidePlayerIds.clear(); // Sanity check
		if (this.#intervalId !== null) {
			system.clearRun(this.#intervalId);
		}
		this.#intervalId = null;
	}

	#tick = (): void => {
		const players: Player[] = [];
		for (const p of this.#players.getAll()) {
			if (!this.bounds.isInside(p.location)) {
				players.push(p);
				this.#outsidePlayerIds.add(p.id);
			} else if (this.#outsidePlayerIds.delete(p.id)) {
				this.onReenter.triggerEvent({ player: p });
			}
		}
		this.outOfBoundsTick.triggerEvent({ players: players });
	};

	#handleDisconnect = (event: PlayerManagerDisconnectEvent): void => {
		this.#outsidePlayerIds.delete(event.playerId);
	};
}
