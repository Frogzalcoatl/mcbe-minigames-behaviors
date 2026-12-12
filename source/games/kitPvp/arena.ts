import { EntityComponentTypes, GameMode, type Player, world } from "@minecraft/server";
import { MinecraftEffectTypes } from "@minecraft/vanilla-data";
import { minigames } from "../../config";
import { Game, GameJoinResult } from "../../tools/game";
import { clearEntityEffects, MAX_EFFECT_DURATION } from "../../tools/shared/componentUtils";
import { type TeleportLocation, teleportLocation } from "../../tools/shared/locations";
import type { PlayerManagerDisconnectEvent } from "../../tools/shared/playerManager";
import { GameType, gameTypeGetInfo, gameTypeRegisterInfo, queueGame } from "../gameTypes";
import { settingsFormResetButtons } from "../settingsPresets";

gameTypeRegisterInfo(GameType.KitPvpArena, {
	displayName: "KitPvp Arena",
	icon: "textures/items/blaze_powder.png",
	isPublic: false,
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
		return (
			gameTypeGetInfo(GameType.KitPvpHub)?.queue(player, Game.getByType(GameType.KitPvpHub)) ??
			GameJoinResult.Failure
		);
	},
	async settingsForm(viewer: Player): Promise<void> {
		settingsFormResetButtons(viewer, GameType.KitPvpArena);
	},
});

export class KitPvpArena extends Game {
	public spawnPoints: TeleportLocation[];
	public hubId: string;

	public constructor(id: string, hubId: string) {
		super(id, GameType.KitPvpArena, minigames.dimensions.register(hubId));
		this.spawnPoints = [];
		this.hubId = hubId;
	}

	public canJoin(_player: Player): GameJoinResult {
		return GameJoinResult.Success;
	}

	public join(player: Player): GameJoinResult {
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
		teleportLocation(player, spawnPoint);
		return GameJoinResult.Success;
	}

	public leave(player: Player): void {
		this.removePlayer(player);
	}

	protected handleDisconnect = (_event: PlayerManagerDisconnectEvent): void => {};

	public reset(): void {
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
	}
}
