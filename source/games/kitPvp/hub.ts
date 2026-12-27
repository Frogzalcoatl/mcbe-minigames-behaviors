import {
	type DimensionLocation,
	EntityComponentTypes,
	GameMode,
	type Player,
	PlayerPermissionLevel,
	world,
} from "@minecraft/server";
import { MinecraftItemTypes } from "@minecraft/vanilla-data";
import { minigames } from "../../config";
import { itemKitPvpSelect } from "../../items/kitPvp/kitPvpSelect";
import { itemPreferences } from "../../items/misc/preferences";
import { itemTeleporter } from "../../items/misc/teleporter";
import { itemSettings } from "../../items/misc/worldSettings";
import { Game, GameJoinResult } from "../../tools/game";
import type { Kit } from "../../tools/kitManager";
import { clearEntityEquippable, hubEffectHelper } from "../../tools/utils/componentUtils";
import type { PlayerManagerDisconnectEvent } from "../../tools/utils/playerManager";
import { GameType, registerGameTypeInfo } from "../misc/gameTypes";
import { queueRandomFromDiffGameType } from "../misc/queuePresets";
import { settingsTemplateReset } from "../misc/settingsPresets";

registerGameTypeInfo(GameType.KitPvpHub, {
	displayName: "Kit Pvp",
	icon: "textures/items/blaze_powder.png",
	iconItemType: MinecraftItemTypes.BlazePowder,
	isPublic: true,
	queue: queueRandomFromDiffGameType,
	async settingsUi(viewer: Player): Promise<void> {
		settingsTemplateReset(viewer, GameType.KitPvpHub);
	},
});

export class KitPvpHub extends Game {
	public readonly kits: Kit[];
	public readonly arenaId: string;

	public constructor(id: string, arenaId: string) {
		super(id, GameType.KitPvpHub, minigames.dimensions.register(id));
		this.kits = [];
		this.arenaId = arenaId;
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
		this.addPlayer(player);
		player.setGameMode(GameMode.Adventure);
		hubEffectHelper(player);
		clearEntityEquippable(player);
		const inventory = player.getComponent(EntityComponentTypes.Inventory);
		if (inventory !== undefined) {
			inventory.container.clearAll();
			inventory.container.setItem(2, itemPreferences());
			inventory.container.setItem(4, itemTeleporter());
			inventory.container.setItem(6, itemKitPvpSelect());
			if (player.playerPermissionLevel === PlayerPermissionLevel.Operator) {
				inventory.container.setItem(0, itemSettings());
			}
		}
		const spawn: DimensionLocation = { dimension: dimension, x: 0, y: 0, z: 0 };
		player.setSpawnPoint(spawn);
		player.teleport(spawn, { dimension: dimension });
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
				`§4Unable to reset Kit Pvp Hub "${this.id}": Invalid dimension ID "${this.dimensionId}"`,
			);
			return;
		}
		minigames.structures.load("ghostly/shopNoChests", { x: -33, y: -3, z: -41 }, dimension);
	}

	public shutdown(): void {
		this.shutdownPlayerManager();
	}
}
