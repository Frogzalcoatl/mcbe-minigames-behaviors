import { type Player, system, world } from "@minecraft/server";
import { getDimensionSafe } from "../helpers/getDimensionSafe";
import { EventSignal } from "../shared/eventSignal";
import { type TeleportLocation, teleportLocation } from "../shared/locations";
import { PlayerManager, type PlayerManagerDisconnectEvent } from "../shared/playerManager";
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
	private readonly _players: PlayerManager;
	private readonly _respawnIntervalIds: Map<string, number>; // key is playerId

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
		this._players = new PlayerManager();
		this._players.onDisconnect.subscribe(this.handleDisconnect);
		this._respawnIntervalIds = new Map();
	}

	private handleDisconnect = (event: PlayerManagerDisconnectEvent): void => {
		this.clearRespawnInterval(event.playerId);
		EliminationManager._globalPlayers.delete(event.playerId);
		this.onPlayerElimination.triggerEvent({
			playerId: event.playerId,
			playerName: event.playerName,
			team: this.team,
		});
		if (this._players.isEmpty) {
			this.onTeamElimination.triggerEvent(this.team);
		}
	};

	private clearRespawnInterval(playerId: string): void {
		const intervalId: number | undefined = this._respawnIntervalIds.get(playerId);
		if (intervalId !== undefined) {
			system.clearRun(intervalId);
			this._respawnIntervalIds.delete(playerId);
		}
	}

	private clearAllRespawnIntervals(): void {
		for (const [, intervalId] of this._respawnIntervalIds) {
			system.clearRun(intervalId);
		}
		this._respawnIntervalIds.clear();
	}

	public getPlayers(): Player[] {
		return this._players.getAll();
	}

	public hasPlayer(player: Player): boolean {
		return this._players.has(player);
	}

	public addPlayer(player: Player): void {
		const oldManager = EliminationManager._globalPlayers.get(player.id);
		if (oldManager !== undefined) {
			oldManager.removePlayer(player);
		}
		this._players.add(player);
		EliminationManager._globalPlayers.set(player.id, this);
	}

	// Removes player without triggering events
	public removePlayer(player: Player | string): boolean {
		if (!this._players.remove(player)) {
			return false;
		}
		const id = typeof player === "string" ? player : player.id;
		this.clearRespawnInterval(id);
		EliminationManager._globalPlayers.delete(id);
		return true;
	}

	public clearPlayers(): void {
		this.clearAllRespawnIntervals();
		for (const p of this._players.getPlayerIds()) {
			this._players.remove(p);
			EliminationManager._globalPlayers.delete(p);
		}
	}

	public shutdown(): void {
		this.clearPlayers();
		this._players.shutdown();
	}

	public eliminate(player: Player): void {
		if (!this.removePlayer(player)) {
			return;
		}
		this.onPlayerElimination.triggerEvent({
			playerId: player.id,
			playerName: player.name,
			team: this.team,
		});
		if (this._players.isEmpty) {
			this.onTeamElimination.triggerEvent(this.team);
		}
	}

	public eliminateAll(): void {
		const oldPlayerCount: number = this._players.size;
		this.clearAllRespawnIntervals();
		for (const p of this._players.getAll()) {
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
		if (!this._players.has(player)) {
			return;
		}
		teleportLocation(player, this.spawnPoint, getDimensionSafe(this.dimensionId));
		this.onSpawn.triggerEvent({ initialSpawn: true, player: player, team: this.team });
	}

	public spawnAll(): void {
		for (const p of this._players.getAll()) {
			this.spawn(p);
		}
	}

	// ticksToSubtract to account for time spent on respawning ui
	public respawn(player: Player, ticksToSubtract = 0): void {
		if (this._respawnIntervalIds.has(player.id) || !this._players.has(player)) {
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
				this.clearRespawnInterval(player.id);
				return;
			}
			if (ticksRemaining <= 0) {
				this.clearRespawnInterval(player.id);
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
		this._respawnIntervalIds.set(player.id, intervalId);
	}

	private static readonly _globalPlayers = new Map<string, EliminationManager>();

	public static findPlayer(playerId: string): EliminationManager | undefined {
		return EliminationManager._globalPlayers.get(playerId);
	}
}
