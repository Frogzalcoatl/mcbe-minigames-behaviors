import { BlockVolume, type Player } from "@minecraft/server";
import { minigames } from "../../config";
import { Game, GameJoinResult, GameState, gameStateToString } from "../../tools/game";
import type {
	PlayerManagerDisconnectEvent,
	ReadonlyPlayerManager,
} from "../../tools/shared/playerManager";
import { SpectatorManager } from "../../tools/spectatorManager";
import { WaitingRoom } from "../../tools/waitingRoom";
import { GameType, gameTypeRegisterInfo } from "../gameTypes";
import type { DuelsMap } from "./maps";

gameTypeRegisterInfo(GameType.Duels, {
	displayName: "Duels",
	icon: "textures/items/iron_sword.png",
	isPublic: true,
	queue(_player: Player, _games: readonly Game[]): GameJoinResult {
		return GameJoinResult.Success;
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
		this._spectators = new SpectatorManager(this.dimensionId, map.area.from, map.area.to);
		this._state = GameState.Resetting;
	}

	public get spectators(): ReadonlyPlayerManager {
		return this._spectators.players;
	}

	public get maxPlayers(): number {
		return this._waitingRoom.maxPlayers;
	}

	public canJoin(_player: Player): GameJoinResult {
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
		this.addPlayer(player);
		if (canJoinResult === GameJoinResult.Spectate) {
			this._spectators.add(player);
			return GameJoinResult.Spectate;
		}
		return GameJoinResult.Success;
	}

	public leave(player: Player): void {
		this.removePlayer(player);
		this._spectators.remove(player);
		this._waitingRoom.leave(player);
	}

	protected handleDisconnect = (_event: PlayerManagerDisconnectEvent): void => {};

	public shutdown(): void {
		this.shutdownPlayerManager();
	}

	public reset(): void {}
}
