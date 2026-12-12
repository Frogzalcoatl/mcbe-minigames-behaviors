/** biome-ignore-all lint/style/useNamingConvention: GameJoinResult enum style */
/** biome-ignore-all assist/source/useSortedKeys: enum style */
/** biome-ignore-all lint/style/useExportsLast: Registering types beneath export of enum */

import type { Player } from "@minecraft/server";
import { type Game, GameJoinResult } from "../tools/game/game";

export const GameType = {
	MainHub: "hub",
	KitPvpHub: "kit",
	KitPvpArena: "kit-arena",
	Duels: "duels",
} as const;
export type GameType = (typeof GameType)[keyof typeof GameType];

export interface GameTypeInfo {
	readonly displayName: string;
	readonly icon: string;
	readonly isPublic: boolean; // if false, should only be displayed to operators
	readonly onHub?: (player: Player) => GameJoinResult;
	readonly queue: (player: Player, games: readonly Game[]) => GameJoinResult;
	readonly settingsForm?: (viewer: Player) => Promise<void>;
}

const gameTypeInfo = new Map<GameType, GameTypeInfo>();

export function gameTypeInfoRegister(type: GameType, info: GameTypeInfo): void {
	gameTypeInfo.set(type, info);
}

export function gameTypeInfoGet(type: GameType): GameTypeInfo | undefined {
	return gameTypeInfo.get(type);
}

export function gameTypeInfoDummy(type: string): GameTypeInfo {
	return {
		displayName: type,
		icon: "unknown",
		isPublic: false,
		queue(player: Player): GameJoinResult {
			player.sendMessage(`§cUnable to join "${type}"`);
			return GameJoinResult.Failure;
		},
	};
}

gameTypeInfoRegister(GameType.Duels, {
	displayName: "Duels",
	icon: "textures/items/iron_sword.png",
	isPublic: true,
	queue(_player: Player, _games: readonly Game[]): GameJoinResult {
		return GameJoinResult.Success;
	},
});
