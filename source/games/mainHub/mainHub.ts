import {
	EntityComponentTypes,
	type EntityInventoryComponent,
	type Player,
	PlayerPermissionLevel,
	system,
	type Vector3,
	world,
} from "@minecraft/server";
import { MinecraftItemTypes } from "@minecraft/vanilla-data";
import { minigames } from "../../config";
import { itemPreferences } from "../../items/misc/preferences";
import { itemProfiles } from "../../items/misc/profiles";
import { itemTeleporter } from "../../items/misc/teleporter";
import { itemSettings } from "../../items/misc/worldSettings";
import { ColorCode } from "../../tools/core/colorCodes";
import { Npc, type NpcInteractEvent } from "../../tools/entities/npc";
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

interface MainHubNpcValue {
	gameType: GameType;
	location: TeleportLocation;
	npc: Npc;
	skinIndex: number;
}

export class MainHub extends Game {
	public spawn: TeleportLocation;
	private _gameNpcs: MainHubNpcValue[];
	private _npcUpdateIntervalId: number | null;

	public constructor(id: string, spawn: Vector3) {
		super(id, GameType.MainHub, minigames.dimensions.register(id));
		this.spawn = { facing: { x: spawn.x - 1, y: spawn.y, z: spawn.z }, pos: spawn };
		this._gameNpcs = [];
		this._npcUpdateIntervalId = null;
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
		this.initGameNpcs();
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

	private updateGameNpcs = (): void => {
		for (const value of this._gameNpcs) {
			const info = getGameTypeInfo(value.gameType);
			const playerCount = info?.getPlayerCount() ?? 0;
			const displayName = info?.displayName ?? value.gameType;
			const colorCode = info?.colorCode ?? ColorCode.White;
			value.npc.nameTag = `§l${colorCode}${displayName}§r\n§7Players: §e${playerCount}`;
			if (!value.npc.isSpawned) {
				const dimension = this.dimension;
				if (dimension !== undefined) {
					value.npc.spawn(value.location.pos, dimension, {
						facingLocation: value.location.facing,
					});
				}
			}
		}
	};

	private initGameNpcs(): void {
		if (this._npcUpdateIntervalId !== null) {
			return;
		}
		if (this._gameNpcs.length > 0) {
			this.updateGameNpcs();
			this._npcUpdateIntervalId = system.runInterval(this.updateGameNpcs, 20);
			return;
		}
		const dimension = this.dimension;
		if (dimension === undefined) {
			return;
		}
		const data: { type: GameType; location: TeleportLocation; skinIndex: number }[] = [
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
		this._gameNpcs.length = 0;
		for (const value of data) {
			const npc = new Npc(
				`${this.id}_${value.type}_npc`,
				`${this.id}_${value.type}_text`,
				"",
				value.skinIndex,
			);
			npc.onInteract.subscribe((event: NpcInteractEvent) => {
				queueGameType(value.type, event.player);
			});
			npc.spawn(value.location.pos, dimension, { facingLocation: value.location.facing });
			this._gameNpcs.push({
				gameType: value.type,
				location: value.location,
				npc: npc,
				skinIndex: value.skinIndex,
			});
		}
		this.updateGameNpcs();
		this._npcUpdateIntervalId = system.runInterval(this.updateGameNpcs, 20);
	}

	private shutdownGameNpcs(): void {
		if (this._npcUpdateIntervalId !== null) {
			system.clearRun(this._npcUpdateIntervalId);
			this._npcUpdateIntervalId = null;
		}
	}

	protected override onShutdown(): void {
		this.shutdownGameNpcs();
	}

	protected override onLeave(
		_playerId: string,
		_playerName: string,
		_disconnected: boolean,
	): void {
		if (this.players.size === 0) {
			this.shutdownGameNpcs();
		}
	}
}
