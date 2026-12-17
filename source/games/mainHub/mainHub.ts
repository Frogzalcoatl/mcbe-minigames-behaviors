import {
	EntityComponentTypes,
	type EntityInventoryComponent,
	GameMode,
	ItemStack,
	type Player,
	PlayerPermissionLevel,
	type Vector3,
	world,
} from "@minecraft/server";
import { MinecraftItemTypes } from "@minecraft/vanilla-data";
import { minigames } from "../../config";
import { itemPreferences } from "../../items/misc/preferences";
import { itemSettings } from "../../items/misc/settings";
import { itemTeleporter } from "../../items/misc/teleporter";
import { Game, GameJoinResult } from "../../tools/game";
import { clearEntityEquippable, hubEffectHelper } from "../../tools/shared/componentUtils";
import { type TeleportLocation, teleportLocation } from "../../tools/shared/locations";
import type { PlayerManagerDisconnectEvent } from "../../tools/shared/playerManager";
import { GameType, gameTypeRegisterInfo } from "../gameTypes";
import { queueRandomFromDiffGameType } from "../queuePresets";
import { settingsFormResetButtons } from "../settingsPresets";

world.afterEvents.worldLoad.subscribe(() => {
	const itemIcon = new ItemStack(MinecraftItemTypes.EnderEye);
	itemIcon.nameTag = "§rMain Hub";
	gameTypeRegisterInfo(GameType.MainHub, {
		displayName: "Main Hub",
		icon: "textures/items/ender_eye.png",
		isPublic: true,
		itemIcon: itemIcon,
		queue: queueRandomFromDiffGameType,
		async settingsForm(viewer: Player): Promise<void> {
			settingsFormResetButtons(viewer, GameType.MainHub);
		},
	});
});

export class MainHub extends Game {
	public spawn: TeleportLocation;

	public constructor(id: string, spawn: TeleportLocation) {
		super(id, GameType.MainHub, minigames.dimensions.register(id));
		this.spawn = spawn;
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
		const inventory: EntityInventoryComponent | undefined = player.getComponent(
			EntityComponentTypes.Inventory,
		);
		if (inventory !== undefined) {
			inventory.container.clearAll();
			inventory.container.setItem(4, itemTeleporter());
			if (player.playerPermissionLevel === PlayerPermissionLevel.Operator) {
				inventory.container.setItem(0, itemSettings());
			}
			inventory.container.setItem(2, itemPreferences());
		}
		player.setSpawnPoint({
			dimension: dimension,
			x: this.spawn.pos.x,
			y: this.spawn.pos.y,
			z: this.spawn.pos.z,
		});
		teleportLocation(player, this.spawn, dimension);
		return GameJoinResult.Success;
	}

	public leave(player: Player | string): void {
		this.removePlayer(player);
	}

	protected handleDisconnect = (_event: PlayerManagerDisconnectEvent): void => {};

	public reset(): void {
		const dimension = this.dimension;
		if (dimension === undefined) {
			world.sendMessage(
				`§4Unable to reset MainHub "${this.id}": §cInvalid dimension ID "${this.dimensionId}"`,
			);
			return;
		}
		const loadPos: Vector3 = {
			x: this.spawn.pos.x - 55,
			y: this.spawn.pos.y - 11,
			z: this.spawn.pos.z - 59,
		};
		minigames.structures.load("ghostly/spawn", loadPos, dimension);
	}

	public shutdown(): void {
		this.shutdownPlayerManager();
	}
}
