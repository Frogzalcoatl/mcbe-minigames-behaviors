import { type Entity, Player, world } from "@minecraft/server";
import { ColorCode } from "../../core/colorCodes";
import { DyeColorId } from "../../core/dyeColorId";
import { isEntityValid } from "../../core/entityState";
import {
	PlayerManager,
	type PlayerManagerDisconnectEvent,
	type ReadonlyPlayerManager,
} from "../../core/playerManager";
import type { TeleportLocation } from "../../world/locations";
import { type EliminationEvent, EliminationManager } from "./eliminationManager";

export class Team {
	public name: string;
	public maxPlayers: number;
	public colorCode: ColorCode;
	public dyeColor: DyeColorId;
	private readonly _activePlayers: PlayerManager;
	private readonly _eliminatedPlayers: PlayerManager;
	private _eliminationManager: EliminationManager | null;

	public constructor(name: string, maxPlayers: number) {
		this.name = name;
		this.maxPlayers = maxPlayers;
		this.colorCode = ColorCode.White;
		this.dyeColor = DyeColorId.White;
		this._activePlayers = new PlayerManager();
		this._eliminatedPlayers = new PlayerManager();
		this._eliminationManager = null;
		this._activePlayers.onDisconnect.subscribe(this.handleDisconnect);
		this._eliminatedPlayers.onDisconnect.subscribe(this.handleDisconnect);
	}

	public get displayName(): string {
		return `${this.colorCode}${this.name}§r`;
	}

	public get eliminationManager(): EliminationManager | null {
		return this._eliminationManager;
	}

	public get activePlayers(): ReadonlyPlayerManager {
		return this._activePlayers;
	}

	public get eliminatedPlayers(): ReadonlyPlayerManager {
		return this._eliminatedPlayers;
	}

	public initEliminationManager(spawnPoint: TeleportLocation, dimensionId: string): void {
		if (this._eliminationManager !== null) {
			return;
		}
		this._eliminationManager = new EliminationManager(spawnPoint, dimensionId, this);
		this._eliminationManager.onPlayerElimination.subscribe(this.handleElimination);
	}

	public shutdownEliminationManager(): void {
		if (this._eliminationManager !== null) {
			this._eliminationManager.onPlayerElimination.unsubscribe(this.handleElimination);
			this._eliminationManager.shutdown();
			this._eliminationManager = null;
		}
	}

	private handleDisconnect = (event: PlayerManagerDisconnectEvent): void => {
		Team._globalPlayerIds.delete(event.playerId);
	};

	private handleElimination = (event: EliminationEvent): void => {
		this._activePlayers.remove(event.playerId);
		const player: Entity | undefined = world.getEntity(event.playerId);
		if (player instanceof Player && isEntityValid(player)) {
			this._eliminatedPlayers.add(player);
		}
	};

	public shutdown(): void {
		this.reset();
		this._activePlayers.shutdown();
		this._eliminatedPlayers.shutdown();
		if (this._eliminationManager !== null) {
			this._eliminationManager.shutdown();
		}
	}

	public join(player: Player): boolean {
		// Not doing this._eliminatedPlayers.has() so an eliminated player can be added back to a team using this.join()
		if (this._activePlayers.has(player) || this._activePlayers.size >= this.maxPlayers) {
			return false;
		}
		const oldTeam: Team | undefined = Team._globalPlayerIds.get(player.id);
		if (oldTeam !== undefined) {
			oldTeam.leave(player);
		}
		this._activePlayers.add(player);
		Team._globalPlayerIds.set(player.id, this);
		if (this._eliminationManager !== null) {
			this._eliminationManager.addPlayer(player);
		}
		player.nameTag = `${this.colorCode}${player.name}§r`;
		player.chatNamePrefix = this.colorCode;
		player.sendMessage(`§7Joined team: ${this.displayName}`);
		return true;
	}

	public leave(player: Player): boolean {
		if (!(this._activePlayers.remove(player) || this._eliminatedPlayers.remove(player))) {
			return false;
		}
		Team._globalPlayerIds.delete(player.id);
		if (this._eliminationManager !== null) {
			this._eliminationManager.removePlayer(player);
		}
		Team.clearPlayerStyle(player);
		return true;
	}

	public reset(): void {
		for (const p of this._activePlayers.getPlayerIds()) {
			Team._globalPlayerIds.delete(p);
			this._activePlayers.remove(p);
			const entity = world.getEntity(p);
			if (entity instanceof Player && isEntityValid(entity)) {
				Team.clearPlayerStyle(entity);
			}
		}
		for (const p of this._eliminatedPlayers.getPlayerIds()) {
			Team._globalPlayerIds.delete(p);
			this._eliminatedPlayers.remove(p);
			const entity = world.getEntity(p);
			if (entity instanceof Player && isEntityValid(entity)) {
				Team.clearPlayerStyle(entity);
			}
		}
		if (this._eliminationManager !== null) {
			this._eliminationManager.clearPlayers();
		}
	}

	public static clearPlayerStyle(player: Player): void {
		player.nameTag = player.name;
		player.chatNamePrefix = "";
		player.chatNameSuffix = "";
	}

	public static clearAllPlayerStyles(): void {
		for (const p of world.getAllPlayers()) {
			Team.clearPlayerStyle(p);
		}
	}

	private static _globalPlayerIds = new Map<string, Team>();

	public static findPlayer(playerId: string): Team | undefined {
		return Team._globalPlayerIds.get(playerId);
	}
}
