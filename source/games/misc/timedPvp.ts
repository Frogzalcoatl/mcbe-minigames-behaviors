import type { Player } from "@minecraft/server";
import { Game, GameJoinResult, GameState } from "../../tools/game";
import { KillTracker } from "../../tools/killTracker";
import { SpectatorManager } from "../../tools/spectatorManager";
import { Timer } from "../../tools/timer";
import type { ReadonlyPlayerManager } from "../../tools/utils/playerManager";
import { VotingManager } from "../../tools/votingManager";
import { WaitingRoom } from "../../tools/waitingRoom";
import type { MinigamesMapInfo } from "./mapInfo";

export interface TimedPvpConfig {
	dimensionId: string;
	durationSeconds: number;
	id: string;
	map: MinigamesMapInfo;
	maxPlayers: number;
	minPlayers: number;
	type: string;
	waitingRoomCountdownSeconds: number;
}

export abstract class TimedPvp extends Game {
	private _map: MinigamesMapInfo;
	protected readonly _mapVote: VotingManager<MinigamesMapInfo>;
	protected readonly _timer: Timer;
	protected readonly _waitingRoom: WaitingRoom;
	protected readonly _spectators: SpectatorManager;
	protected readonly _killTracker: KillTracker;
	protected readonly _placements: {
		playerId: string;
		name: string;
		eliminationTimestamp: number;
	}[];
	private _durationSeconds: number;
	private _endGameTriggered: boolean;

	public constructor(config: TimedPvpConfig) {
		super(config.id, config.type, config.dimensionId);
		this._map = config.map;
		this._mapVote = new VotingManager("Map Vote");
		this._timer = new Timer(20);
		this._waitingRoom = new WaitingRoom({
			countdownDurationSeconds: config.waitingRoomCountdownSeconds,
			maxPlayers: config.maxPlayers,
			minPlayers: config.minPlayers,
		});
		this._spectators = new SpectatorManager(
			this.dimensionId,
			this._map.area.from,
			this._map.area.to,
		);
		this._killTracker = new KillTracker(140);
		this._placements = [];
		this._durationSeconds = config.durationSeconds;
		this._endGameTriggered = false;
	}

	public get map(): MinigamesMapInfo {
		return this._map;
	}

	public set map(val: MinigamesMapInfo) {
		this.map = val;
		this._spectators.bounds.from = val.area.from;
		this._spectators.bounds.to = val.area.to;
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
}
