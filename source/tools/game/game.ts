/** biome-ignore-all lint/style/useNamingConvention: GameJoinResult enum style */
/** biome-ignore-all assist/source/useSortedKeys: enum style */
import { type Dimension, type Player, type Vector3, world } from "@minecraft/server";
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

export abstract class Game {
	private static _globalPlayerIds = new Map<string, Game>();

	public static findPlayer(playerId: string): Game | undefined {
		return Game._globalPlayerIds.get(playerId);
	}

	private static _games = new Map<string, Game>();

	public static getId(id: string): Game | undefined {
		return Game._games.get(id);
	}

	public spawn: GameSpawn;
	public dimension: Dimension;
	private readonly _players: PlayerManager;
	private _id: string; // Should be unique to each instance
	protected _state: GameState;

	public constructor(id: string, spawn: GameSpawn, dimension: Dimension) {
		this._id = id;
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

	public get id(): string {
		return this._id;
	}

	protected addPlayer(player: Player): void {
		const oldGame: Game | undefined = Game._globalPlayerIds.get(player.id);
		if (oldGame !== undefined) {
			oldGame.leave(player);
		}
		this._players.add(player);
		Game._globalPlayerIds.set(player.id, this);
	}

	protected removePlayer(player: Player | string): void {
		this._players.remove(player);
		Game._globalPlayerIds.delete(typeof player === "string" ? player : player.id);
	}

	public hasPlayer(player: Player | string): boolean {
		return this._players.has(player);
	}

	public getPlayers(): Player[] {
		return this._players.getAll();
	}

	public getPlayerIds(): SetIterator<string> {
		return this._players.getPlayerIds();
	}

	protected shutdownPlayerManager(): void {
		this._players.shutdown();
	}

	public abstract canJoin(player: Player): GameJoinResult;

	public abstract join(player: Player): GameJoinResult;

	public abstract leave(player: Player | string): void;

	protected abstract handleDisconnect(event: PlayerManagerDisconnectEvent): void;

	public abstract reset(): void;

	public abstract shutdown(): void;
}
