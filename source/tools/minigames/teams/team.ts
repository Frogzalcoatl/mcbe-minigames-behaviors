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
	readonly #activePlayers: PlayerManager;
	readonly #eliminatedPlayers: PlayerManager;
	#eliminationManager: EliminationManager | null;

	public constructor(name: string, maxPlayers: number) {
		this.name = name;
		this.maxPlayers = maxPlayers;
		this.colorCode = ColorCode.White;
		this.dyeColor = DyeColorId.White;
		this.#activePlayers = new PlayerManager();
		this.#eliminatedPlayers = new PlayerManager();
		this.#eliminationManager = null;
		this.#activePlayers.onDisconnect.subscribe(this.#handleDisconnect);
		this.#eliminatedPlayers.onDisconnect.subscribe(this.#handleDisconnect);
	}

	public get displayName(): string {
		return `${this.colorCode}${this.name}§r`;
	}

	public get eliminationManager(): EliminationManager | null {
		return this.#eliminationManager;
	}

	public get activePlayers(): ReadonlyPlayerManager {
		return this.#activePlayers;
	}

	public get eliminatedPlayers(): ReadonlyPlayerManager {
		return this.#eliminatedPlayers;
	}

	public initEliminationManager(spawnPoint: TeleportLocation, dimensionId: string): void {
		if (this.#eliminationManager !== null) {
			return;
		}
		this.#eliminationManager = new EliminationManager(spawnPoint, dimensionId, this);
		this.#eliminationManager.onPlayerElimination.subscribe(this.#handleElimination);
	}

	public shutdownEliminationManager(): void {
		if (this.#eliminationManager !== null) {
			this.#eliminationManager.onPlayerElimination.unsubscribe(this.#handleElimination);
			this.#eliminationManager.shutdown();
			this.#eliminationManager = null;
		}
	}

	#handleDisconnect = (event: PlayerManagerDisconnectEvent): void => {
		Team.#globalPlayerIds.delete(event.playerId);
	};

	#handleElimination = (event: EliminationEvent): void => {
		this.#activePlayers.attemptRemove(event.playerId);
		const player: Entity | undefined = world.getEntity(event.playerId);
		if (player instanceof Player && isEntityValid(player)) {
			this.#eliminatedPlayers.add(player);
		}
	};

	public shutdown(): void {
		this.reset();
		this.#activePlayers.shutdown();
		this.#eliminatedPlayers.shutdown();
		if (this.#eliminationManager !== null) {
			this.#eliminationManager.shutdown();
		}
	}

	public join(player: Player): void {
		// Not doing this._eliminatedPlayers.has() so an eliminated player can be added back to a team using this.join()
		if (this.#activePlayers.has(player) || this.#activePlayers.size >= this.maxPlayers) {
			return;
		}
		const oldTeam: Team | undefined = Team.#globalPlayerIds.get(player.id);
		if (oldTeam !== undefined) {
			oldTeam.leave(player);
		}
		this.#activePlayers.add(player);
		Team.#globalPlayerIds.set(player.id, this);
		if (this.#eliminationManager !== null) {
			this.#eliminationManager.addPlayer(player);
		}
		player.nameTag = `${this.colorCode}${player.name}§r`;
		player.chatNamePrefix = this.colorCode;
		player.sendMessage(`§7Joined team: ${this.displayName}`);
	}

	public leave(player: Player): void {
		if (
			!(
				this.#activePlayers.attemptRemove(player) ||
				this.#eliminatedPlayers.attemptRemove(player)
			)
		) {
			return;
		}
		Team.#globalPlayerIds.delete(player.id);
		if (this.#eliminationManager !== null) {
			this.#eliminationManager.removePlayer(player);
		}
		Team.clearPlayerStyle(player);
	}

	public reset(): void {
		for (const p of this.#activePlayers.getPlayerIds()) {
			Team.#globalPlayerIds.delete(p);
			this.#activePlayers.attemptRemove(p);
			const entity = world.getEntity(p);
			if (entity instanceof Player && isEntityValid(entity)) {
				Team.clearPlayerStyle(entity);
			}
		}
		for (const p of this.#eliminatedPlayers.getPlayerIds()) {
			Team.#globalPlayerIds.delete(p);
			this.#eliminatedPlayers.attemptRemove(p);
			const entity = world.getEntity(p);
			if (entity instanceof Player && isEntityValid(entity)) {
				Team.clearPlayerStyle(entity);
			}
		}
		if (this.#eliminationManager !== null) {
			this.#eliminationManager.clearPlayers();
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

	static #globalPlayerIds = new Map<string, Team>();

	public static findPlayer(playerId: string): Team | undefined {
		return Team.#globalPlayerIds.get(playerId);
	}
}
