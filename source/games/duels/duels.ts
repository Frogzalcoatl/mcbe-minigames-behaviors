import {
	type Dimension,
	EntityComponentTypes,
	type Player,
	PlayerPermissionLevel,
	world,
} from "@minecraft/server";
import { minigames } from "../../config";
import { defaultWaitingRoomSubscribe } from "../../eventHandlers/waitingRoom";
import { itemLeaveGame } from "../../items/other/leaveGame";
import { itemSettings } from "../../items/other/settings";
import { Game, GameJoinResult, GameState, gameStateToString } from "../../tools/game";
import { clearEntityEquippable } from "../../tools/shared/componentUtils";
import type { TeleportLocation } from "../../tools/shared/locations";
import type {
	PlayerManagerDisconnectEvent,
	ReadonlyPlayerManager,
} from "../../tools/shared/playerManager";
import { SpectatorManager } from "../../tools/spectatorManager";
import { WaitingRoom, WaitingRoomState } from "../../tools/waitingRoom";
import { GameType, gameTypeRegisterInfo } from "../gameTypes";
import { queueWithPlayersWaiting } from "../queuePresets";
import { settingsFormResetButtons } from "../settingsPresets";
import type { DuelsMap } from "./maps";

gameTypeRegisterInfo(GameType.Duels, {
	displayName: "Duels",
	icon: "textures/items/iron_sword.png",
	isPublic: true,
	queue: queueWithPlayersWaiting,
	async settingsForm(viewer: Player): Promise<void> {
		settingsFormResetButtons(viewer, GameType.Duels);
	},
});

export class Duels extends Game {
	public map: DuelsMap;
	private readonly _waitingRoom: WaitingRoom;
	private readonly _spectators: SpectatorManager;

	public constructor(id: string, map: DuelsMap) {
		super(id, GameType.Duels, minigames.dimensions.register(id));
		this.map = map;
		this._waitingRoom = new WaitingRoom({
			countdownDurationSeconds: 15,
			maxPlayers: 2,
			playersToStartCountdown: 2,
		});
		defaultWaitingRoomSubscribe(this._waitingRoom);
		this._spectators = new SpectatorManager(this.dimensionId, map.area.from, map.area.to);
		this._state = GameState.Open;
	}

	public get spectators(): ReadonlyPlayerManager {
		return this._spectators.players;
	}

	public get maxPlayers(): number {
		return this._waitingRoom.maxPlayers;
	}

	public canJoin(_player: Player): GameJoinResult {
		if (this.dimension === undefined) {
			return GameJoinResult.Failure;
		}
		switch (this._state) {
			case GameState.Open:
				return GameJoinResult.Success;
			case GameState.Active:
				return GameJoinResult.Spectate;
			default:
				return GameJoinResult.Failure;
		}
	}

	public join(player: Player): GameJoinResult {
		const canJoinResult = this.canJoin(player);
		if (canJoinResult === GameJoinResult.Failure) {
			player.sendMessage(`§cUnable to join (Game ${gameStateToString(canJoinResult)})`);
			return GameJoinResult.Failure;
		}
		const dimension: Dimension | undefined = this.dimension;
		if (dimension === undefined) {
			player.sendMessage(`§4Unable to join: §cInvalid dimension ID "${this.dimensionId}"`);
			return GameJoinResult.Failure;
		}
		this.addPlayer(player);
		clearEntityEquippable(player);
		const inventory = player.getComponent(EntityComponentTypes.Inventory);
		if (inventory !== undefined) {
			inventory.container.clearAll();
			if (canJoinResult !== GameJoinResult.Spectate) {
				inventory.container.setItem(8, itemLeaveGame());
				if (player.playerPermissionLevel === PlayerPermissionLevel.Operator) {
					inventory.container.setItem(0, itemSettings());
				}
			}
		}
		if (canJoinResult === GameJoinResult.Spectate) {
			this._spectators.add(player);
			player.teleport(this._spectators.bounds.getCenter(), { dimension: dimension });
			return GameJoinResult.Spectate;
		} else {
			this._waitingRoom.join(player);
			this._state =
				this._waitingRoom.state === WaitingRoomState.Open ? GameState.Open : GameState.Full;
			const spawn: TeleportLocation = this.map.spawnPoints.waitingRoom;
			player.teleport(spawn.pos, { dimension: dimension, facingLocation: spawn.facing });
			return GameJoinResult.Success;
		}
	}

	public leave(player: Player): void {
		this.removePlayer(player);
		this._spectators.remove(player);
		this._waitingRoom.leave(player);
		if (this._waitingRoom.state !== WaitingRoomState.Closed) {
			this._state =
				this._waitingRoom.state === WaitingRoomState.Open ? GameState.Open : GameState.Full;
		}
	}

	protected handleDisconnect = (_event: PlayerManagerDisconnectEvent): void => {};

	public shutdown(): void {
		this.shutdownPlayerManager();
		this._spectators.shutdown();
		this._waitingRoom.shutdown();
	}

	public reset(): void {
		const dimension = this.dimension;
		if (dimension === undefined) {
			world.sendMessage(
				`§4Unable to reset Duels "${this.id}": §cInvalid dimension ID "${this.dimensionId}"`,
			);
			return;
		}
		minigames.structures.load(this.map.structure.id, this.map.structure.location, dimension);
	}

	private onCountdownComplete = (room: WaitingRoom): void => {
		
	}
}
