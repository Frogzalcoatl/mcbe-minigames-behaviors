/** biome-ignore-all lint/style/useNamingConvention: GameJoinResult enum style */
/** biome-ignore-all assist/source/useSortedKeys: enum style */

import { type Player, world } from "@minecraft/server";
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

export const GameJoinResult = {
	Failure: 0,
	Success: 1,
	Spectate: 2,
} as const;
export type GameJoinResult = (typeof GameJoinResult)[keyof typeof GameJoinResult];

export interface GameTypeInfo {
	readonly displayName: string;
	readonly icon: string;
	readonly queue: (player: Player, games: readonly Game[]) => GameJoinResult;
	readonly settingsForm?: (viewer: Player) => Promise<void>;
}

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
		this._state = GameState.Inactive;
		if (Game._games.has(id)) {
			world.sendMessage(`§4Duplicate Game Error: §cMultiple games created with ID §6"${id}"`);
		} else {
			Game._games.set(id, this);
			const list = Game._gamesByType.get(type) ?? [];
			list.push(this);
			Game._gamesByType.set(type, list);
		}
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

	public get dimension(): Dimension | undefined {
		return getDimensionSafe(this.dimensionId);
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
		this._players.add(player);
		Game._globalPlayerIds.set(player.id, this);
		player.sendMessage(`§7Joined: ${this.id}`);
	}

	protected removePlayer(player: Player | string): void {
		this._players.remove(player);
		Game._globalPlayerIds.delete(typeof player === "string" ? player : player.id);
	}

	public hasPlayer(player: Player | string): boolean {
		return this._players.has(player);
	}

	public clearPlayers(): void {
		for (const p of this.getPlayerIds()) {
			this.removePlayer(p);
		}
	}

	public getPlayers(): Player[] {
		return this._players.getAll();
	}

	public getPlayerIds(): SetIterator<string> {
		return this._players.getPlayerIds();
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
	private static _typeInfo = new Map<string, GameTypeInfo>();

	public static registerType(type: string, info: GameTypeInfo): void {
		Game._typeInfo.set(type, info);
	}

	public static getTypeInfo(type: string): GameTypeInfo | undefined {
		return Game._typeInfo.get(type);
	}

	public static getByType(type: string): readonly Game[] {
		return Game._gamesByType.get(type) ?? [];
	}

	public static queue(player: Player, type: string): GameJoinResult {
		const info = Game._typeInfo.get(type);
		if (info === undefined) {
			world.sendMessage(`§4Queue Error: §cUnregistered game type "${type}"`);
			return GameJoinResult.Failure;
		}
		return info.queue(player, Game.getByType(type));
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
