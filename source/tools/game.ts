/** biome-ignore-all lint/style/useNamingConvention: GameJoinResult enum style */
/** biome-ignore-all assist/source/useSortedKeys: enum style */

import { type Dimension, type Player, world } from "@minecraft/server";
import { getDimensionSafe } from "./utils/getDimensionSafe";
import {
	PlayerManager,
	type PlayerManagerDisconnectEvent,
	type ReadonlyPlayerManager,
} from "./utils/playerManager";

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
		case GameState.Inactive:
			return "Inactive";
		case GameState.Open:
			return "Open";
		case GameState.Full:
			return "Full";
		case GameState.Active:
			return "Active";
		case GameState.Ending:
			return "Ending";
		case GameState.Resetting:
			return "Resetting";
		default:
			return "Unknown";
	}
}

export function gameStateFormatted(state: GameState): string {
	switch (state) {
		case GameState.Inactive:
			return "§cInactive";
		case GameState.Open:
			return "§aOpen";
		case GameState.Full:
			return "§cFull";
		case GameState.Active:
			return "§eActive";
		case GameState.Ending:
			return "§eEnding";
		case GameState.Resetting:
			return "§eResetting";
		default:
			return "§cUnknown";
	}
}

export const GameJoinResult = {
	Failure: 0,
	Success: 1,
	Spectate: 2,
} as const;
export type GameJoinResult = (typeof GameJoinResult)[keyof typeof GameJoinResult];

export abstract class Game {
	public readonly id: string; // Should be unique to each instance
	public readonly type: string;
	public dimensionId: string;
	private readonly _players: PlayerManager;
	protected _state: GameState;

	public constructor(id: string, type: string, dimensionId: string) {
		this.id = id;
		this.type = type;
		this.dimensionId = dimensionId;
		this._players = new PlayerManager();
		this._players.onDisconnect.subscribe(this.handleDisconnectBase);
		this._state = GameState.Open;
		if (Game._games.has(id)) {
			world.sendMessage(`§4Duplicate Game Error: §cMultiple games created with ID §6"${id}"`);
		} else {
			Game._games.set(id, this);
			const list = Game._gamesByType.get(type) ?? [];
			list.push(this);
			Game._gamesByType.set(type, list);
		}
	}

	public get state(): GameState {
		return this._state;
	}

	public get dimension(): Dimension | undefined {
		return getDimensionSafe(this.dimensionId);
	}

	public get players(): ReadonlyPlayerManager {
		return this._players;
	}

	private handleDisconnectBase = (event: PlayerManagerDisconnectEvent): void => {
		this.removePlayer(event.playerId);
		this.handleDisconnect(event);
	};

	protected addPlayer(player: Player): void {
		const oldGame: Game | undefined = Game._globalPlayerIds.get(player.id);
		if (oldGame !== undefined && oldGame.id !== this.id) {
			oldGame.leave(player);
		}
		if (!this._players.has(player)) {
			player.sendMessage(`§7Joined: ${this.id}`);
		}
		this._players.add(player);
		Game._globalPlayerIds.set(player.id, this);
	}

	protected removePlayer(player: Player | string): void {
		this._players.remove(player);
		Game._globalPlayerIds.delete(typeof player === "string" ? player : player.id);
	}

	public clearPlayers(): void {
		for (const p of this._players.getPlayerIds()) {
			this.removePlayer(p);
		}
	}

	protected shutdownPlayerManager(): void {
		this.clearPlayers();
		this._players.shutdown();
	}

	public abstract canJoin(player: Player): GameJoinResult;

	// Should call this.addPlayer()
	public abstract join(player: Player): GameJoinResult;

	// Should call this.removePlayer()
	public abstract leave(player: Player): void;

	protected abstract handleDisconnect: (event: PlayerManagerDisconnectEvent) => void;

	public abstract reset(): void;

	// Should call this.shutdownPlayerManager()
	public abstract shutdown(): void;

	private static _globalPlayerIds = new Map<string, Game>();

	public static findPlayer(playerId: string): Game | undefined {
		return Game._globalPlayerIds.get(playerId);
	}

	private static _games = new Map<string, Game>();

	public static getId(gameId: string): Game | undefined {
		return Game._games.get(gameId);
	}

	private static _gamesByType = new Map<string, Game[]>();

	public static getByType(type: string): readonly Game[] {
		return Game._gamesByType.get(type) ?? [];
	}

	public static playerCountByType(type: string): number {
		const list = Game._gamesByType.get(type);
		if (list === undefined) {
			return 0;
		}
		let count = 0;
		for (const game of list) {
			count += game._players.size;
		}
		return count;
	}
}
