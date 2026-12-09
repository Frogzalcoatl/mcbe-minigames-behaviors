/** biome-ignore-all lint/style/useNamingConvention: GameJoinResult enum style */
/** biome-ignore-all assist/source/useSortedKeys: enum style */
import { type Dimension, type Player, type Vector3, world } from "@minecraft/server";
import { EventSignal } from "../shared/eventSignal";
import { PlayerManager, type PlayerManagerDisconnectEvent } from "../shared/playerManager";

export const GameState = {
	Inactive: 0,
	Open: 1,
	Full: 2,
	Active: 3,
	Ending: 4,
	Resetting: 5,
} as const;
export type GameState = (typeof GameState)[keyof typeof GameState];

export function gameStateToString(state: GameState): string {
	switch (state) {
		case GameState.Resetting:
			return "Resetting";
		case GameState.Open:
			return "Open";
		case GameState.Full:
			return "Full";
		case GameState.Active:
			return "Active";
		case GameState.Ending:
			return "Ending";
		default:
			return "Unknown";
	}
}

export const GameJoinResult = {
	Failure: 0,
	Success: 1,
	Spectate: 2,
};
export type GameJoinResult = (typeof GameJoinResult)[keyof typeof GameJoinResult];

export interface GameSpawn {
	facing: Vector3;
	pos: Vector3;
}

export interface GameTestJoinEvent {
	player: Player;
	result: GameJoinResult;
}

export interface GameJoinAfterEvent {
	game: Game;
	player: Player;
}

export interface GameLeaveAfterEvent {
	game: Game;
	playerId: string;
	playerName: string;
}

export class Game {
	private static _globalPlayerIds = new Map<string, Game>();

	public static findPlayer(playerId: string): Game | undefined {
		return Game._globalPlayerIds.get(playerId);
	}

	private static _games = new Map<string, Game>();

	public static getId(id: string): Game | undefined {
		return Game._games.get(id);
	}

	public id: string; // Should be unique to each instance
	public spawn: GameSpawn;
	public dimension: Dimension;
	private readonly _players: PlayerManager;
	protected _state: GameState;
	public canJoin: (player: Player) => GameJoinResult;
	public readonly afterJoin: EventSignal<GameJoinAfterEvent>;
	public readonly afterLeave: EventSignal<GameLeaveAfterEvent>;

	public constructor(id: string, spawn: GameSpawn, dimension: Dimension) {
		this.id = id;
		if (Game._games.has(id)) {
			world.sendMessage(`§4Duplicate Game Error: §cMultiple games created with ID "${id}"`);
		} else {
			Game._games.set(id, this);
		}
		this.spawn = spawn;
		this.dimension = dimension;
		this._players = new PlayerManager();
		this._players.onDisconnect.subscribe(this.handleDisconnect);
		this._state = GameState.Inactive;
		this.canJoin = (): GameJoinResult => {
			return GameJoinResult.Success;
		};
		this.afterJoin = new EventSignal();
		this.afterLeave = new EventSignal();
	}

	public get playerCount(): number {
		return this._players.size;
	}

	public get isEmpty(): boolean {
		return this._players.isEmpty;
	}

	public get state(): GameState {
		return this._state;
	}

	private handleDisconnect = (event: PlayerManagerDisconnectEvent): void => {
		this.leave(event.playerId);
	};

	public join(player: Player): void {
		const oldGame: Game | undefined = Game._globalPlayerIds.get(player.id);
		if (oldGame !== undefined) {
			oldGame.leave(player);
		}
		Game._globalPlayerIds.set(player.id, this);
		this._players.add(player);
	}

	protected internalLeave(player: Player | string): void {
		Game._globalPlayerIds.delete(typeof player === "string" ? player : player.id);
		this._players.remove(player);
	}

	protected internalShutdown(): void {
		this._players.shutdown();
	}

	public getPlayers(): Player[] {
		return this._players.getAll();
	}

	public getPlayerIds(): SetIterator<string> {
		return this._players.getPlayerIds();
	}

	public hasPlayer(player: Player | string): boolean {
		return this._players.has(player);
	}

	public abstract join(player: Player): GameJoinResult;

	public abstract leave(player: Player | string): void;

	public abstract reset(): void;

	public abstract shutdown(): void;
}
