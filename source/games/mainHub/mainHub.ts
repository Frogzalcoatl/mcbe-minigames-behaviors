import {
	EntityComponentTypes,
	type EntityInventoryComponent,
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
import { Game, GameJoinResult } from "../../tools/minigames/game";
import { spawnSetupForHub } from "../../tools/minigames/spawnSetup";
import { type TeleportLocation, teleportLocation } from "../../tools/world/locations";
import { GameType, registerGameTypeInfo } from "../shared/gameTypes";
import { queueRandomFromDiffGameType } from "../shared/queueHelpers";
import { settingsTemplateReset } from "../shared/settingsHelpers";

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

	public constructor(id: string, spawn: Vector3) {
		super(id, GameType.MainHub, minigames.dimensions.register(id));
		this.spawn = { facing: { x: spawn.x - 1, y: spawn.y, z: spawn.z }, pos: spawn };
	}

	public join(player: Player): GameJoinResult {
		const dimension = this.dimension;
		if (dimension === undefined) {
			player.sendMessage(`§4Unable to join: §cInvalid dimension ID "${this.dimensionId}"`);
			return GameJoinResult.Failure;
		}
		this.addPlayer(player);
		spawnSetupForHub(player);
		const inventory: EntityInventoryComponent | undefined = player.getComponent(
			EntityComponentTypes.Inventory,
		);
		if (inventory !== undefined) {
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

	public canJoin(_player: Player): GameJoinResult {
		return this.dimension !== undefined ? GameJoinResult.Success : GameJoinResult.Failure;
	}

	public reset(): void {
		const dimension = this.dimension;
		if (dimension === undefined) {
			world.sendMessage(
				`§4Unable to reset MainHub "${this.id}": §cInvalid dimension ID "${this.dimensionId}"`,
			);
			return;
		}
		const loadPos: Vector3 = {
			x: this.spawn.pos.x - 28,
			y: this.spawn.pos.y - 22,
			z: this.spawn.pos.z - 29,
		};
		minigames.structures.load("frogzalcoatl/lobby/frogland", loadPos, dimension);
	}
}
