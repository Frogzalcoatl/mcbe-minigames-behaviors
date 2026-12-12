/** biome-ignore-all lint/style/useNamingConvention: GameJoinResult enum style */
/** biome-ignore-all assist/source/useSortedInterfaceMembers: Pref */
/** biome-ignore-all assist/source/useSortedKeys: enum style */

import type { Player } from "@minecraft/server";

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
};
export type GameJoinResult = (typeof GameJoinResult)[keyof typeof GameJoinResult];

export const GameType = {
	MainHub: "hub",
	KitPvp: "kit",
	Duels: "duels",
} as const;
export type GameType = (typeof GameType)[keyof typeof GameType];

export interface Game {
	readonly type: GameType;
	readonly id: string;
	readonly state: GameState;
	readonly playerCount: number;

	canJoin(player: Player): GameJoinResult;
	join(player: Player): GameJoinResult;
	leave(player: Player | string): void; // string is playerId
	reset(): void;
	shutdown(): void;
}
