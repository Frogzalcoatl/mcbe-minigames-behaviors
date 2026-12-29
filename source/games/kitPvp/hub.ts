import { EntityComponentTypes, type Player, PlayerPermissionLevel, world } from "@minecraft/server";
import { MinecraftEffectTypes, MinecraftItemTypes } from "@minecraft/vanilla-data";
import { minigames } from "../../config";
import { itemKitPvpSelect } from "../../items/kitPvp/kitPvpSelect";
import { itemPreferences } from "../../items/misc/preferences";
import { itemTeleporter } from "../../items/misc/teleporter";
import { itemSettings } from "../../items/misc/worldSettings";
import type { Kit } from "../../tools/combat/kitManager";
import { MAX_EFFECT_DURATION } from "../../tools/entities/componentUtils";
import { Game, GameJoinResult } from "../../tools/minigames/game";
import { spawnSetupForHub } from "../../tools/minigames/spawnSetup";
import { type TeleportLocation, teleportLocation } from "../../tools/world/locations";
import { GameType, registerGameTypeInfo } from "../shared/gameTypes";
import { queueRandomFromDiffGameType } from "../shared/queueHelpers";
import { settingsTemplateReset } from "../shared/settingsHelpers";

registerGameTypeInfo(GameType.KitPvpHub, {
	colorCode: "§d",
	displayName: "Kit Pvp",
	getPlayerCount(): number {
		return (
			Game.playerCountByType(GameType.KitPvpArena) + Game.playerCountByType(GameType.KitPvpHub)
		);
	},
	icon: "textures/items/blaze_powder.png",
	iconItemType: MinecraftItemTypes.BlazePowder,
	isPublic: true,
	queue: queueRandomFromDiffGameType,
	async settingsUi(viewer: Player): Promise<void> {
		settingsTemplateReset(viewer, GameType.KitPvpHub);
	},
});

export class KitPvpHub extends Game {
	private static _spawn: TeleportLocation = {
		facing: { x: 0.5, y: 0, z: -0.5 },
		pos: { x: 0.5, y: 0, z: 0.5 },
	};

	public readonly kits: Kit[];
	public readonly arenaId: string;

	public constructor(id: string, arenaId: string) {
		super(id, GameType.KitPvpHub, minigames.dimensions.register(id));
		this.kits = [];
		this.arenaId = arenaId;
	}

	public join(player: Player): GameJoinResult {
		const dimension = this.dimension;
		if (dimension === undefined) {
			player.sendMessage(`§4Unable to join: §cInvalid dimension ID "${this.dimensionId}"`);
			return GameJoinResult.Failure;
		}
		this.addPlayer(player);
		spawnSetupForHub(player);
		player.addEffect(MinecraftEffectTypes.NightVision, MAX_EFFECT_DURATION, {
			amplifier: 255,
			showParticles: false,
		});
		const inventory = player.getComponent(EntityComponentTypes.Inventory);
		if (inventory !== undefined) {
			inventory.container.setItem(2, itemPreferences());
			inventory.container.setItem(4, itemTeleporter());
			inventory.container.setItem(6, itemKitPvpSelect());
			if (player.playerPermissionLevel === PlayerPermissionLevel.Operator) {
				inventory.container.setItem(0, itemSettings());
			}
		}
		player.setSpawnPoint({
			dimension: dimension,
			x: KitPvpHub._spawn.pos.x,
			y: KitPvpHub._spawn.pos.y,
			z: KitPvpHub._spawn.pos.z,
		});
		teleportLocation(player, KitPvpHub._spawn, dimension);
		return GameJoinResult.Success;
	}

	public canJoin(_player: Player): GameJoinResult {
		return this.dimension !== undefined ? GameJoinResult.Success : GameJoinResult.Failure;
	}

	public reset(): void {
		const dimension = this.dimension;
		if (dimension === undefined) {
			world.sendMessage(
				`§4Unable to reset Kit Pvp Hub "${this.id}": Invalid dimension ID "${this.dimensionId}"`,
			);
			return;
		}
		minigames.structures.load(
			"frogzalcoatl/lobby/darkHouse",
			{ x: -23, y: -6, z: -21 },
			dimension,
		);
	}
}
