import { EntityComponentTypes, type Player, PlayerPermissionLevel, world } from "@minecraft/server";
import { MinecraftEffectTypes, MinecraftItemTypes } from "@minecraft/vanilla-data";
import { minigames } from "../../config";
import { uiKitPvpSelect } from "../../gui/ui/kitPvpSelect";
import { itemKitPvpSelect } from "../../items/kitPvp/kitPvpSelect";
import { itemPreferences } from "../../items/misc/preferences";
import { itemTeleporter } from "../../items/misc/teleporter";
import { itemSettings } from "../../items/misc/worldSettings";
import type { Kit } from "../../tools/combat/kitManager";
import { MAX_EFFECT_DURATION } from "../../tools/entities/componentUtils";
import { Npc, type NpcInteractEvent } from "../../tools/entities/persistent/npc";
import { PersistentEntityManager } from "../../tools/entities/persistent/persistentEntityManager";
import { Game, GameJoinResult } from "../../tools/minigames/game";
import { spawnSetupForHub } from "../../tools/minigames/spawnSetup";
import { type TeleportLocation, teleportLocation } from "../../tools/world/locations";
import { GameType, registerGameTypeInfo, sendToHub } from "../shared/gameTypes";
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
	icon: "textures/items/diamond_chestplate.png",
	iconItemType: MinecraftItemTypes.DiamondChestplate,
	isPublic: true,
	queue: queueRandomFromDiffGameType,
	settingsUi(viewer: Player): void {
		settingsTemplateReset(viewer, GameType.KitPvpHub);
	},
});

export class KitPvpHub extends Game {
	static #spawn: TeleportLocation = {
		facing: { x: 0.5, y: 0, z: -0.5 },
		pos: { x: 0.5, y: 0, z: 0.5 },
	};

	public readonly kits: Kit[];
	public readonly arenaId: string;
	readonly #persistentEntities: PersistentEntityManager;

	public constructor(id: string, arenaId: string) {
		super(id, GameType.KitPvpHub, minigames.dimensions.register(id));
		this.kits = [];
		this.arenaId = arenaId;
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
		player.addEffect(MinecraftEffectTypes.NightVision, MAX_EFFECT_DURATION, {
			amplifier: 255,
			showParticles: false,
		});
		const inventory = player.getComponent(EntityComponentTypes.Inventory);
		if (inventory !== undefined) {
			inventory.container.setItem(2, minigames.items.cache.get(itemPreferences));
			inventory.container.setItem(4, minigames.items.cache.get(itemTeleporter));
			inventory.container.setItem(6, minigames.items.cache.get(itemKitPvpSelect));
			if (player.playerPermissionLevel === PlayerPermissionLevel.Operator) {
				inventory.container.setItem(0, minigames.items.cache.get(itemSettings));
			}
		}
		player.setSpawnPoint({
			dimension: dimension,
			x: KitPvpHub.#spawn.pos.x,
			y: KitPvpHub.#spawn.pos.y,
			z: KitPvpHub.#spawn.pos.z,
		});
		teleportLocation(player, KitPvpHub.#spawn, dimension);
		this.#persistentEntities.start(20);
		return GameJoinResult.Success;
	}

	public canJoin(_player: Player): GameJoinResult {
		return this.dimension !== undefined ? GameJoinResult.Success : GameJoinResult.Failure;
	}

	public reset(initialReset = false): void {
		this.shutdown();
		if (!initialReset) {
			return;
		}
		const dimension = this.dimension;
		if (dimension === undefined) {
			world.sendMessage(
				`§4Unable to reset Kit Pvp Hub "${this.id}": Invalid dimension ID "${this.dimensionId}"`,
			);
			return;
		}
		minigames.structures.load(
			"frogzalcoatl:lobby/darkHouse",
			{ x: -23, y: -6, z: -21 },
			dimension,
		);
	}

	protected override onShutdown(): void {
		for (const p of this.players.getAll()) {
			sendToHub(p);
		}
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
		const kitSelect = new Npc(`${this.id}_kit_select`, {
			nameTag: "§l§eKit Selection§r\n§7Click to Open!",
			skinIndex: 34,
		});
		const toHub = new Npc(`${this.id}_hub`, {
			nameTag: "§l§3Hub§r\n§7Click to Return!",
			skinIndex: 24,
		});
		const shop = new Npc(`${this.id}_shop`, {
			nameTag: "§l§6Kit Shop§r\n§7Click to Open!",
			skinIndex: 33,
		});

		kitSelect.onInteract = (event: NpcInteractEvent): void => {
			uiKitPvpSelect(event.player);
		};
		toHub.onInteract = (event: NpcInteractEvent): void => {
			sendToHub(event.player);
		};
		shop.onInteract = (event: NpcInteractEvent): void => {
			event.player.sendMessage(`§6Under construction...`);
			event.player.playSound("mob.enderman.portal", { pitch: 0.5, volume: 0.5 });
		};

		this.#persistentEntities.register(kitSelect, (dim) =>
			kitSelect.spawn({ x: 0.5, y: -1, z: -4.5 }, dim, {
				facingLocation: { x: 0.5, y: 0, z: 0.5 },
			}),
		);
		this.#persistentEntities.register(toHub, (dim) =>
			toHub.spawn({ x: -4.5, y: -1, z: -1.5 }, dim, {
				facingLocation: { x: 0.5, y: 0, z: 0.5 },
			}),
		);
		this.#persistentEntities.register(shop, (dim) =>
			shop.spawn({ x: 5.5, y: -1, z: -1.5 }, dim, {
				facingLocation: { x: 0.5, y: 0, z: 0.5 },
			}),
		);
	}
}
