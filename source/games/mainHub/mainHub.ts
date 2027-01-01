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
import { Npc, type NpcInteractEvent } from "../../tools/entities/persistent/npc";
import { PersistentEntityManager } from "../../tools/entities/persistent/persistentEntityManager";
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
		return Game.playerCount(GameType.MainHub);
	},
	icon: "textures/items/compass_item.png",
	iconItemType: MinecraftItemTypes.Compass,
	isPublic: true,
	queue: queueRandomFromDiffGameType,
	settingsUi(viewer: Player): void {
		settingsTemplateReset(viewer, GameType.MainHub);
	},
});

export class MainHub extends Game {
	public spawn: TeleportLocation;
	readonly #persistentEntities: PersistentEntityManager;

	public constructor(id: string, spawn: Vector3) {
		super(id, GameType.MainHub, minigames.dimensions.register(id));
		this.spawn = { facing: { x: spawn.x - 1, y: spawn.y, z: spawn.z }, pos: spawn };

		this.#persistentEntities = new PersistentEntityManager(() => this.dimension);
		this.#registerNpcs();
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
			inventory.container.setItem(2, minigames.items.cache.get(itemPreferences));
			inventory.container.setItem(4, minigames.items.cache.get(itemTeleporter));
			inventory.container.setItem(6, minigames.items.cache.get(itemProfiles));
			if (player.playerPermissionLevel === PlayerPermissionLevel.Operator) {
				inventory.container.setItem(0, minigames.items.cache.get(itemSettings));
			}
		}
		player.setSpawnPoint({
			dimension: dimension,
			x: this.spawn.pos.x,
			y: this.spawn.pos.y,
			z: this.spawn.pos.z,
		});
		teleportLocation(player, this.spawn, dimension);
		this.#persistentEntities.start(20);
		return GameJoinResult.Success;
	}

	public canJoin(_player: Player): GameJoinResult {
		return this.dimension !== undefined ? GameJoinResult.Success : GameJoinResult.Failure;
	}

	public reset(initialReset = false): void {
		const players = this.players.getAll();
		this.shutdown();
		for (const p of players) {
			this.join(p);
		}
		if (!initialReset) {
			return;
		}
		const dimension = this.dimension;
		if (dimension === undefined) {
			world.sendMessage(
				`§4Unable to reset MainHub "${this.id}": §cInvalid dimension ID "${this.dimensionId}"`,
			);
			return;
		}
		minigames.structures.load(
			"frogzalcoatl:lobby/frogland",
			{
				x: this.spawn.pos.x - 28,
				y: this.spawn.pos.y - 22,
				z: this.spawn.pos.z - 29,
			},
			dimension,
		);
	}

	protected override onShutdown(): void {
		this.#persistentEntities.stop();
	}

	protected override onLeave(
		_playerId: string,
		_playerName: string,
		_disconnected: boolean,
	): void {
		if (this.players.size === 0) {
			this.#persistentEntities.stop();
		}
	}

	#registerNpcs(): void {
		const gameNpcData: { type: GameType; location: Vector3; skinIndex: number }[] = [
			{
				location: { x: -18.5, y: -1.5, z: -1.5 },
				skinIndex: 15,
				type: GameType.SkyWars,
			},
			{
				location: { x: -18.5, y: -1.5, z: 0.5 },
				skinIndex: 38,
				type: GameType.Duels,
			},
			{
				location: { x: -18.5, y: -1.5, z: 2.5 },
				skinIndex: 34,
				type: GameType.KitPvpHub,
			},
		];

		const gameNpcFacing = { x: 0.5, y: 0, z: 0.5 };
		for (const value of gameNpcData) {
			const npc = new Npc(`${this.id}_${value.type}_npc`, { skinIndex: value.skinIndex });
			npc.onInteract = (event: NpcInteractEvent): void => {
				queueGameType(value.type, event.player);
			};
			this.#persistentEntities.register(
				npc,
				(dim) => npc.spawn(value.location, dim, { facingLocation: gameNpcFacing }),
				(funcNpc: Npc) => {
					const info = getGameTypeInfo(value.type);
					const playerCount = info?.getPlayerCount() ?? 0;
					const displayName = info?.displayName ?? value.type;
					const colorCode = info?.colorCode ?? ColorCode.White;
					funcNpc.nameTag = `§l${colorCode}${displayName}§r\n§7${playerCount} Player${playerCount !== 1 ? "s" : ""}§r`;
				},
			);
		}

		const preferencesNpc = new Npc(`${this.id}_preferences`, {
			nameTag: "§l§ePreferences§r\n§7Click to Open!§r",
			skinIndex: 55,
		});
		const profilesNpc = new Npc(`${this.id}_profiles`, {
			nameTag: "§l§3Profiles§r\n§7Click to Open!§r",
			skinIndex: 19,
		});

		preferencesNpc.onInteract = (event: NpcInteractEvent): void => {
			uiPreferences(event.player);
		};
		profilesNpc.onInteract = (event: NpcInteractEvent): void => {
			uiAllProfiles(event.player, true);
		};

		this.#persistentEntities.register(preferencesNpc, (dim) =>
			preferencesNpc.spawn({ x: 17.5, y: -1.5, z: -1.5 }, dim, {
				facingLocation: { x: 16.5, y: -1.5, z: -1.5 },
			}),
		);
		this.#persistentEntities.register(profilesNpc, (dim) =>
			profilesNpc.spawn({ x: 17.5, y: -1.5, z: 2.5 }, dim, {
				facingLocation: { x: 16.5, y: -1.5, z: 2.5 },
			}),
		);
	}
}
