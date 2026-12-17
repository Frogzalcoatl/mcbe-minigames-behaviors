import {
	type Entity,
	EntityComponentTypes,
	GameMode,
	ItemStack,
	Player,
	world,
} from "@minecraft/server";
import { MinecraftEffectTypes, MinecraftItemTypes } from "@minecraft/vanilla-data";
import { minigames } from "../../config";
import { Game, GameJoinResult } from "../../tools/game";
import {
	KillTracker,
	type KillTrackerDeathEvent,
	type KillTrackerRespawnEvent,
} from "../../tools/killTracker";
import {
	changeEntityHealth,
	clearEntityEffects,
	MAX_EFFECT_DURATION,
} from "../../tools/shared/componentUtils";
import { type TeleportLocation, teleportLocation } from "../../tools/shared/locations";
import type { PlayerManagerDisconnectEvent } from "../../tools/shared/playerManager";
import { deathMessageFormat } from "../../tools/shared/textFormatting";
import { GameType, gameTypeRegisterInfo, queueGame } from "../gameTypes";
import { settingsFormResetButtons } from "../settingsPresets";

world.afterEvents.worldLoad.subscribe(() => {
	const itemIcon = new ItemStack(MinecraftItemTypes.BlazePowder);
	itemIcon.nameTag = "§rKit PvP";
	gameTypeRegisterInfo(GameType.KitPvpArena, {
		displayName: "KitPvp Arena",
		icon: "textures/items/blaze_powder.png",
		isPublic: false,
		itemIcon: itemIcon,
		onHub(player: Player, _displayIndex?: number): GameJoinResult {
			const arena = Game.findPlayer(player.id);
			if (arena === undefined || arena instanceof KitPvpArena === false) {
				return queueGame(GameType.KitPvpHub, player);
			}
			const hub = Game.getId(arena.hubId);
			if (hub === undefined) {
				return queueGame(GameType.KitPvpHub, player);
			}
			if (hub.join(player) === GameJoinResult.Success) {
				return GameJoinResult.Success;
			}
			return queueGame(GameType.KitPvpHub, player);
		},
		queue(player: Player, _games: readonly Game[]): GameJoinResult {
			// Players should not be able to directly queue into an arena
			// Simply queue into kit pvp hub instead
			return queueGame(GameType.KitPvpHub, player);
		},
		async settingsForm(viewer: Player): Promise<void> {
			settingsFormResetButtons(viewer, GameType.KitPvpArena);
		},
	});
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
		this.killTracker.onDeath.subscribe(this.onDeath);
		this.killTracker.onRespawn.subscribe(this.onRespawn);
		this.healthOnKill = 8;
	}

	public canJoin(_player: Player): GameJoinResult {
		return this.dimension !== undefined ? GameJoinResult.Success : GameJoinResult.Failure;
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
			return queueGame(GameType.KitPvpHub, player);
		}
		const randomIndex = Math.floor(Math.random() * this.spawnPoints.length);
		let spawnPoint: TeleportLocation | undefined;
		for (let i = 0; i < this.spawnPoints.length; i++) {
			const current = this.spawnPoints[(i + randomIndex) % this.spawnPoints.length];
			if (current !== undefined) {
				spawnPoint = current;
				break;
			}
		}
		if (spawnPoint === undefined) {
			player.sendMessage("§cNo valid spawn points in arena");
			queueGame(GameType.KitPvpHub, player);
			return GameJoinResult.Failure;
		}
		this.addPlayer(player);
		this.killTracker.addPlayer(player);
		player.setGameMode(GameMode.Adventure);
		const health = player.getComponent(EntityComponentTypes.Health);
		clearEntityEffects(player);
		if (health !== undefined) {
			health.resetToMaxValue();
		}
		player.addEffect(MinecraftEffectTypes.Saturation, MAX_EFFECT_DURATION, {
			amplifier: 255,
			showParticles: false,
		});
		player.setSpawnPoint({
			dimension: dimension,
			x: 0,
			y: 0,
			z: 0,
		});
		teleportLocation(player, spawnPoint, dimension);
		return GameJoinResult.Success;
	}

	public leave(player: Player): void {
		this.killTracker.simulateDeath(player);
		this.killTracker.removePlayer(player);
		minigames.kits.removeEntity(player);
		this.removePlayer(player);
	}

	protected handleDisconnect = (_event: PlayerManagerDisconnectEvent): void => {};

	public reset(): void {
		this.clearPlayers();
		this.killTracker.clearPlayers();
		const dimension = this.dimension;
		if (dimension === undefined) {
			world.sendMessage(
				`§4Unable to reset Kit Pvp Arena "${this.id}": Invalid dimension ID "${this.dimensionId}"`,
			);
			return;
		}
		minigames.structures.load("ghostly/kitPvp", { x: 128, y: 0, z: 128 }, dimension);
	}

	public shutdown(): void {
		this.shutdownPlayerManager();
		this.killTracker.shutdown();
	}

	private onDeath = (event: KillTrackerDeathEvent): void => {
		const deadPlayer = world.getEntity(event.deadPlayerId);
		const deadName: string = deadPlayer?.nameTag ?? event.deadPlayerName;
		let killer: Entity | undefined;
		let killerName: string | null = null;
		if (event.killerId !== undefined) {
			killer = world.getEntity(event.killerId);
			if (killer !== undefined) {
				if (killer.nameTag.length > 0) {
					killerName = killer.nameTag;
				} else if (killer instanceof Player) {
					killerName = killer.name;
				} else {
					killerName = killer?.typeId;
				}
			}
		}
		const message = deathMessageFormat(deadName, killerName, event.cause);
		for (const p of this.players.getAll()) {
			p.sendMessage(message);
		}
		minigames.kits.handleDeath(deadPlayer ?? null, killer ?? null);
		if (killer !== undefined) {
			changeEntityHealth(killer, this.healthOnKill);
		}
	};

	private onRespawn = (event: KillTrackerRespawnEvent): void => {
		const hub = Game.getId(this.hubId);
		if (hub !== undefined) {
			hub.join(event.player);
		}
	};
}
