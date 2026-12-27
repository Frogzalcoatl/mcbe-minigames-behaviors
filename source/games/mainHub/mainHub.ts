import {
	EntityComponentTypes,
	type EntityInventoryComponent,
	GameMode,
	type Player,
	PlayerPermissionLevel,
	type Vector3,
	world,
} from "@minecraft/server";
import { MinecraftItemTypes } from "@minecraft/vanilla-data";
import { minigames } from "../../config";
import { itemPreferences } from "../../items/misc/preferences";
import { itemProfiles } from "../../items/misc/profiles";
import { itemTeleporter } from "../../items/misc/teleporter";
import { itemSettings } from "../../items/misc/worldSettings";
import { Game, GameJoinResult } from "../../tools/game";
import { clearEntityEquippable, hubEffectHelper } from "../../tools/utils/componentUtils";
import { type TeleportLocation, teleportLocation } from "../../tools/utils/locations";
import type { PlayerManagerDisconnectEvent } from "../../tools/utils/playerManager";
import { GameType, registerGameTypeInfo } from "../misc/gameTypes";
import { queueRandomFromDiffGameType } from "../misc/queuePresets";
import { settingsTemplateReset } from "../misc/settingsPresets";

registerGameTypeInfo(GameType.MainHub, {
	displayName: "Main Hub",
	icon: "textures/items/ender_eye.png",
	iconItemType: MinecraftItemTypes.EnderEye,
	isPublic: true,
	queue: queueRandomFromDiffGameType,
	async settingsUi(viewer: Player): Promise<void> {
		settingsTemplateReset(viewer, GameType.MainHub);
	},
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
			inventory.container.setItem(2, itemPreferences());
			inventory.container.setItem(4, itemTeleporter());
			inventory.container.setItem(6, itemProfiles());
			if (player.playerPermissionLevel === PlayerPermissionLevel.Operator) {
				inventory.container.setItem(0, itemSettings());
			}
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
