import { GameMode, Player, world } from "@minecraft/server";
import { MinecraftItemTypes } from "@minecraft/vanilla-data";
import { minigames } from "../../config";
import { deathMessageFromEvent } from "../../tools/combat/deathMessages";
import {
	KillTracker,
	type KillTrackerDeathEvent,
	type KillTrackerRespawnEvent,
} from "../../tools/combat/killTracker";
import { changeEntityHealth } from "../../tools/entities/componentUtils";
import { Game, GameJoinResult } from "../../tools/minigames/game";
import { spawnSetupForPvp } from "../../tools/minigames/spawnSetup";
import { type TeleportLocation, teleportLocation } from "../../tools/world/locations";
import { GameType, queueGameType, registerGameTypeInfo, sendToHub } from "../shared/gameTypes";
import { settingsTemplateReset } from "../shared/settingsHelpers";

registerGameTypeInfo(GameType.KitPvpArena, {
	colorCode: "§d",
	displayName: "Kit Pvp Arena",
	getPlayerCount(): number {
		return (
			Game.playerCountByType(GameType.KitPvpArena) + Game.playerCountByType(GameType.KitPvpHub)
		);
	},
	icon: "textures/items/diamond_chestplate.png",
	iconItemType: MinecraftItemTypes.DiamondChestplate,
	isPublic: false,
	onHub(player: Player, _displayIndex?: number): GameJoinResult {
		const arena = Game.findPlayer(player.id);
		if (arena === undefined || arena instanceof KitPvpArena === false) {
			return queueGameType(GameType.KitPvpHub, player);
		}
		const hub = Game.getId(arena.hubId);
		if (hub === undefined) {
			return queueGameType(GameType.KitPvpHub, player);
		}
		if (hub.join(player) === GameJoinResult.Success) {
			return GameJoinResult.Success;
		}
		return queueGameType(GameType.KitPvpHub, player);
	},
	queue(player: Player, _games: readonly Game[]): GameJoinResult {
		// Players should not be able to directly queue into an arena
		// Simply queue into kit pvp hub instead
		return queueGameType(GameType.KitPvpHub, player);
	},
	settingsUi(viewer: Player): void {
		settingsTemplateReset(viewer, GameType.KitPvpArena);
	},
});

export class KitPvpArena extends Game {
	public spawnPoints: TeleportLocation[];
	public hubId: string;
	public readonly killTracker: KillTracker;
	public healthOnKill: number;

	public constructor(id: string, hubId: string) {
		super(id, GameType.KitPvpArena, minigames.dimensions.register(hubId));
		this.spawnPoints = [];
		this.hubId = hubId;
		this.killTracker = new KillTracker(140);
		this.killTracker.onDeath.subscribe(this.#onDeath);
		this.killTracker.onRespawn.subscribe(this.#onRespawn);
		this.healthOnKill = 8;
	}

	public join(player: Player): GameJoinResult {
		const dimension = this.dimension;
		if (dimension === undefined) {
			player.sendMessage(`§4Unable to join: §cInvalid dimension ID "${this.dimensionId}"`);
			return GameJoinResult.Failure;
		}

		const currentGame = Game.findPlayer(player.id);
		if (currentGame === undefined || currentGame.type !== GameType.KitPvpHub) {
			// Should only be able to join arena from the kit pvp hub
			sendToHub(player);
			return GameJoinResult.Failure;
		}

		const randomSpawnIndex = Math.floor(Math.random() * this.spawnPoints.length);
		let spawnPoint: TeleportLocation | undefined;
		for (let i = 0; i < this.spawnPoints.length; i++) {
			const current = this.spawnPoints[(i + randomSpawnIndex) % this.spawnPoints.length];
			if (current !== undefined) {
				spawnPoint = current;
				break;
			}
		}
		if (spawnPoint === undefined) {
			player.sendMessage("§cNo valid spawn points in arena");
			sendToHub(player);
			return GameJoinResult.Failure;
		}

		this.addPlayer(player);
		this.killTracker.addPlayer(player);
		spawnSetupForPvp(player);
		player.setGameMode(GameMode.Adventure);
		player.setSpawnPoint({
			dimension: dimension,
			x: 0.5,
			y: 0,
			z: 0.5,
		});
		teleportLocation(player, spawnPoint, dimension);
		return GameJoinResult.Success;
	}

	public canJoin(_player: Player): GameJoinResult {
		return this.dimension !== undefined ? GameJoinResult.Success : GameJoinResult.Failure;
	}

	protected override onLeave(playerId: string, _playerName: string, disconnected: boolean): void {
		if (!disconnected) {
			const player = world.getEntity(playerId);
			if (player instanceof Player) {
				this.killTracker.simulateDeath(player);
			}
		}
		this.killTracker.removePlayer(playerId);
		minigames.kits.untrackEntity(playerId);
	}

	public reset(initialReset = false): void {
		this.shutdown();
		if (!initialReset) {
			return;
		}
		const dimension = this.dimension;
		if (dimension === undefined) {
			world.sendMessage(
				`§4Unable to reset Kit Pvp Arena "${this.id}": Invalid dimension ID "${this.dimensionId}"`,
			);
			return;
		}
		minigames.structures.load("ghostly:kitPvp", { x: 128, y: 0, z: 128 }, dimension);
	}

	protected override onShutdown(): void {
		for (const p of this.players.getAll()) {
			sendToHub(p);
		}
		this.killTracker.shutdown();
	}

	#onDeath = (event: KillTrackerDeathEvent): void => {
		const result = deathMessageFromEvent(event);
		this.sendMessage(result.deathMessage);
		minigames.kits.handleDeath(result.deadPlayer ?? null, result.killer);
		if (result.killer !== null) {
			changeEntityHealth(result.killer, this.healthOnKill);
		}
	};

	#onRespawn = (event: KillTrackerRespawnEvent): void => {
		const hub = Game.getId(this.hubId);
		if (hub !== undefined) {
			hub.join(event.player);
		}
	};
}
