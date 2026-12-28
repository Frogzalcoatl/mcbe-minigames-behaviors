/** biome-ignore-all lint/style/useNamingConvention: GameJoinResult enum style */
/** biome-ignore-all assist/source/useSortedKeys: enum style */

import { type Dimension, type Player, world } from "@minecraft/server";
import {
	PlayerManager,
	type PlayerManagerDisconnectEvent,
	type ReadonlyPlayerManager,
} from "../core/playerManager";
import { getDimensionSafe } from "../world/getDimensionSafe";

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
		this._players.onDisconnect.subscribe(this.handleDisconnect);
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

	private removePlayer(player: Player | string): boolean {
		if (!this._players.remove(player)) {
			return false;
		}
		Game._globalPlayerIds.delete(typeof player === "string" ? player : player.id);
		return true;
	}

	protected clearPlayers(): void {
		for (const p of this._players.getPlayerIds()) {
			this.removePlayer(p);
		}
		this._players.clear(); // Sanity check
	}

	// Should call this.addPlayer() when GameJoinResult is not GameJoinResult.Failure
	public abstract join(player: Player): GameJoinResult;

	public abstract canJoin(player: Player): GameJoinResult;
	protected onLeave(_playerId: string, _playerName: string, _disconnected: boolean): void {}
	protected onShutdown(): void {}
	public abstract reset(): void;

	public leave(player: Player): void {
		if (!this.removePlayer(player)) {
			return;
		}
		this.onLeave(player.id, player.name, false);
	}

	private handleDisconnect = (event: PlayerManagerDisconnectEvent): void => {
		Game._globalPlayerIds.delete(event.playerId);
		this.onLeave(event.playerId, event.playerName, true);
	};

	public shutdown(): void {
		this.clearPlayers();
		this.onShutdown();
	}

	public sendMessage(message: string): void {
		for (const p of this._players.getAll()) {
			p.sendMessage(message);
		}
	}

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
