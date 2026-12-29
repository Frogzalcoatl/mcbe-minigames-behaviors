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
import { uiAllProfiles } from "../../gui/ui/allProfiles";
import { uiPreferences } from "../../gui/ui/preferences";
import { itemPreferences } from "../../items/misc/preferences";
import { itemProfiles } from "../../items/misc/profiles";
import { itemTeleporter } from "../../items/misc/teleporter";
import { itemSettings } from "../../items/misc/worldSettings";
import { ColorCode } from "../../tools/core/colorCodes";
import { Npc, type NpcInteractEvent } from "../../tools/entities/npc";
import { PersistentEntityManager } from "../../tools/entities/persistentEntityManager";
import { Game, GameJoinResult } from "../../tools/minigames/game";
import { spawnSetupForHub } from "../../tools/minigames/spawnSetup";
import { type TeleportLocation, teleportLocation } from "../../tools/world/locations";
import {
	GameType,
	getGameTypeInfo,
	queueGameType,
	registerGameTypeInfo,
} from "../shared/gameTypes";
import { queueRandomFromDiffGameType } from "../shared/queueHelpers";
import { settingsTemplateReset } from "../shared/settingsHelpers";

registerGameTypeInfo(GameType.MainHub, {
	colorCode: "§b",
	displayName: "Main Hub",
	getPlayerCount(): number {
		return Game.playerCountByType(GameType.MainHub);
	},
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
	private readonly _persistantEntities: PersistentEntityManager;

	public constructor(id: string, spawn: Vector3) {
		super(id, GameType.MainHub, minigames.dimensions.register(id));
		this.spawn = { facing: { x: spawn.x - 1, y: spawn.y, z: spawn.z }, pos: spawn };

		this._persistantEntities = new PersistentEntityManager(() => this.dimension);
		this.registerNpcs();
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
		this._persistantEntities.start(20);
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

	private registerNpcs(): void {
		const gameNpcData: { type: GameType; location: TeleportLocation; skinIndex: number }[] = [
			{
				location: {
					facing: {
						x: -17,
						y: -1.5,
						z: 0.5,
					},
					pos: { x: -18.5, y: -1.5, z: 0.5 },
				},
				skinIndex: 38,
				type: GameType.Duels,
			},
			{
				location: {
					facing: {
						x: -17,
						y: -1.5,
						z: 2.5,
					},
					pos: { x: -18.5, y: -1.5, z: 2.5 },
				},
				skinIndex: 0,
				type: GameType.KitPvpHub,
			},
		];

		for (const value of gameNpcData) {
			const npc = new Npc(
				`${this.id}_${value.type}_npc`,
				`${this.id}_${value.type}_text`,
				"",
				value.skinIndex,
			);
			npc.onInteract = (event: NpcInteractEvent): void => {
				queueGameType(value.type, event.player);
			};
			this._persistantEntities.register(
				npc,
				(dim) => npc.spawn(value.location.pos, dim, { facingLocation: value.location.facing }),
				(entity: Npc) => {
					const info = getGameTypeInfo(value.type);
					const playerCount = info?.getPlayerCount() ?? 0;
					const displayName = info?.displayName ?? value.type;
					const colorCode = info?.colorCode ?? ColorCode.White;
					entity.nameTag = `§l${colorCode}${displayName}§r\n§7Players: §e${playerCount}§r`;
				},
			);
		}

		const preferencesNpc = new Npc(
			`${this.id}_preferences`,
			`${this.id}_preferences_text`,
			"§l§ePreferences§r\n§7Click to Open!§r",
		);
		const profilesNpc = new Npc(
			`${this.id}_profiles`,
			`${this.id}_profiles_text`,
			"§l§3Profiles§r\n§7Click to Open!§r",
		);

		preferencesNpc.onInteract = (event: NpcInteractEvent): void => {
			uiPreferences(event.player);
		};
		profilesNpc.onInteract = (event: NpcInteractEvent): void => {
			uiAllProfiles(event.player, true);
		};

		this._persistantEntities.register(preferencesNpc, (dim) =>
			preferencesNpc.spawn({ x: 17.5, y: -1.5, z: -1.5 }, dim, {
				facingLocation: { x: 16.5, y: -1.5, z: -1.5 },
			}),
		);
		this._persistantEntities.register(profilesNpc, (dim) =>
			profilesNpc.spawn({ x: 17.5, y: -1.5, z: 2.5 }, dim, {
				facingLocation: { x: 16.5, y: -1.5, z: 2.5 },
			}),
		);
	}

	protected override onShutdown(): void {
		this._persistantEntities.stop();
	}

	protected override onLeave(
		_playerId: string,
		_playerName: string,
		_disconnected: boolean,
	): void {
		if (this.players.size === 0) {
			this._persistantEntities.stop();
		}
	}
}
