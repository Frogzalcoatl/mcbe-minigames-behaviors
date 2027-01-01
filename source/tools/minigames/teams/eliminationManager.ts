import { type Player, system } from "@minecraft/server";
import { EventSignal } from "../../core/eventSignal";
import {
	PlayerManager,
	type PlayerManagerDisconnectEvent,
	type ReadonlyPlayerManager,
} from "../../core/playerManager";
import { getDimensionSafe } from "../../world/getDimensionSafe";
import { type TeleportLocation, teleportLocation } from "../../world/locations";
import type { Team } from "./team";

export interface PlayerRespawnTickEvent {
	isInitialTick: boolean;
	player: Player;
	team: Team;
	ticksRemaining: number;
}

export interface EliminationEvent {
	playerId: string;
	playerName: string;
	team: Team;
}

export interface EliminationSpawnEvent {
	initialSpawn: boolean;
	player: Player;
	team: Team;
}

export class EliminationManager {
	public canRespawn: boolean;
	public respawnTimeTicks: number;
	public spawnPoint: TeleportLocation;
	public dimensionId: string;
	public readonly team: Team;
	public readonly onSpawn: EventSignal<EliminationSpawnEvent>;
	public readonly onRespawnTick: EventSignal<PlayerRespawnTickEvent>;
	public readonly onPlayerElimination: EventSignal<EliminationEvent>;
	public readonly onTeamElimination: EventSignal<Team>;
	readonly #players: PlayerManager;
	readonly #respawnIntervalIds: Map<string, number>; // key is playerId

	public constructor(spawnPoint: TeleportLocation, dimensionId: string, team: Team) {
		this.canRespawn = false;
		this.respawnTimeTicks = 0;
		this.spawnPoint = spawnPoint;
		this.dimensionId = dimensionId;
		this.team = team;
		this.onSpawn = new EventSignal();
		this.onRespawnTick = new EventSignal();
		this.onPlayerElimination = new EventSignal();
		this.onTeamElimination = new EventSignal();
		this.#players = new PlayerManager();
		this.#players.onDisconnect.subscribe(this.#handleDisconnect);
		this.#respawnIntervalIds = new Map();
	}

	public get players(): ReadonlyPlayerManager {
		return this.#players;
	}

	#handleDisconnect = (event: PlayerManagerDisconnectEvent): void => {
		this.#clearRespawnInterval(event.playerId);
		EliminationManager.#globalPlayers.delete(event.playerId);
		this.onPlayerElimination.triggerEvent({
			playerId: event.playerId,
			playerName: event.playerName,
			team: this.team,
		});
		if (this.#players.isEmpty) {
			this.onTeamElimination.triggerEvent(this.team);
		}
	};

	#clearRespawnInterval(playerId: string): void {
		const intervalId: number | undefined = this.#respawnIntervalIds.get(playerId);
		if (intervalId !== undefined) {
			system.clearRun(intervalId);
			this.#respawnIntervalIds.delete(playerId);
		}
	}

	#clearAllRespawnIntervals(): void {
		for (const [, intervalId] of this.#respawnIntervalIds) {
			system.clearRun(intervalId);
		}
		this.#respawnIntervalIds.clear();
	}

	public addPlayer(player: Player): void {
		const oldManager = EliminationManager.#globalPlayers.get(player.id);
		if (oldManager !== undefined) {
			oldManager.removePlayer(player);
		}
		this.#players.add(player);
		EliminationManager.#globalPlayers.set(player.id, this);
	}

	// Removes player without triggering events
	public removePlayer(player: Player | string): void {
		if (!this.#players.attemptRemove(player)) {
			return;
		}
		const id = typeof player === "string" ? player : player.id;
		this.#clearRespawnInterval(id);
		EliminationManager.#globalPlayers.delete(id);
		return;
	}

	public clearPlayers(): void {
		this.#clearAllRespawnIntervals();
		for (const p of this.#players.getPlayerIds()) {
			this.#players.attemptRemove(p);
			EliminationManager.#globalPlayers.delete(p);
		}
	}

	public shutdown(): void {
		this.clearPlayers();
		this.#players.shutdown();
	}

	public eliminate(player: Player): void {
		if (!this.#players.has(player)) {
			return;
		}
		this.removePlayer(player);
		this.onPlayerElimination.triggerEvent({
			playerId: player.id,
			playerName: player.name,
			team: this.team,
		});
		if (this.#players.isEmpty) {
			this.onTeamElimination.triggerEvent(this.team);
		}
	}

	public eliminateAll(): void {
		const oldPlayerCount: number = this.#players.size;
		this.#clearAllRespawnIntervals();
		for (const p of this.#players.getAll()) {
			this.onPlayerElimination.triggerEvent({
				playerId: p.id,
				playerName: p.name,
				team: this.team,
			});
		}
		this.clearPlayers();
		if (oldPlayerCount > 0) {
			this.onTeamElimination.triggerEvent(this.team);
		}
	}

	public spawn(player: Player): void {
		if (!this.#players.has(player)) {
			return;
		}
		teleportLocation(player, this.spawnPoint, getDimensionSafe(this.dimensionId));
		this.onSpawn.triggerEvent({ initialSpawn: true, player: player, team: this.team });
	}

	public spawnAll(): void {
		for (const p of this.#players.getAll()) {
			this.spawn(p);
		}
	}

	// ticksToSubtract to account for time spent on respawning ui
	public respawn(player: Player, ticksToSubtract = 0): void {
		if (this.#respawnIntervalIds.has(player.id) || !this.#players.has(player)) {
			return;
		}
		if (!this.canRespawn) {
			this.eliminate(player);
			return;
		}
		if (this.respawnTimeTicks <= 0) {
			teleportLocation(player, this.spawnPoint, getDimensionSafe(this.dimensionId));
			this.onSpawn.triggerEvent({ initialSpawn: false, player: player, team: this.team });
			return;
		}
		let ticksRemaining = this.respawnTimeTicks - ticksToSubtract;
		this.onRespawnTick.triggerEvent({
			isInitialTick: true,
			player: player,
			team: this.team,
			ticksRemaining: ticksRemaining,
		});
		const intervalId: number = system.runInterval(() => {
			if (!player.isValid) {
				this.#clearRespawnInterval(player.id);
				return;
			}
			if (ticksRemaining <= 0) {
				this.#clearRespawnInterval(player.id);
				teleportLocation(player, this.spawnPoint, getDimensionSafe(this.dimensionId));
				this.onSpawn.triggerEvent({ initialSpawn: false, player: player, team: this.team });
				return;
			}
			this.onRespawnTick.triggerEvent({
				isInitialTick: false,
				player: player,
				team: this.team,
				ticksRemaining: ticksRemaining,
			});
			ticksRemaining--;
		});
		this.#respawnIntervalIds.set(player.id, intervalId);
	}

	static readonly #globalPlayers = new Map<string, EliminationManager>();

	public static findPlayer(playerId: string): EliminationManager | undefined {
		return EliminationManager.#globalPlayers.get(playerId);
	}
}
