import {
	type DimensionLocation,
	EntityComponentTypes,
	GameMode,
	ItemStack,
	type Player,
	PlayerPermissionLevel,
	world,
} from "@minecraft/server";
import { MinecraftItemTypes } from "@minecraft/vanilla-data";
import { minigames } from "../../config";
import { itemKitPvpSelect } from "../../items/kitPvp/kitPvpSelect";
import { itemPreferences } from "../../items/misc/preferences";
import { itemSettings } from "../../items/misc/settings";
import { itemTeleporter } from "../../items/misc/teleporter";
import { Game, GameJoinResult } from "../../tools/game";
import type { Kit } from "../../tools/kits/manager";
import { clearEntityEquippable, hubEffectHelper } from "../../tools/shared/componentUtils";
import type { PlayerManagerDisconnectEvent } from "../../tools/shared/playerManager";
import { GameType, gameTypeRegisterInfo } from "../gameTypes";
import { queueRandomFromDiffGameType } from "../queuePresets";
import { settingsFormResetButtons } from "../settingsPresets";

world.afterEvents.worldLoad.subscribe(() => {
	const itemIcon = new ItemStack(MinecraftItemTypes.BlazePowder);
	itemIcon.nameTag = "§rKit PvP";
	gameTypeRegisterInfo(GameType.KitPvpHub, {
		displayName: "Kit Pvp",
		icon: "textures/items/blaze_powder.png",
		isPublic: true,
		itemIcon: itemIcon,
		queue: queueRandomFromDiffGameType,
		async settingsForm(viewer: Player): Promise<void> {
			settingsFormResetButtons(viewer, GameType.KitPvpHub);
		},
	});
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
