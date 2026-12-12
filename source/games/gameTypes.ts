/** biome-ignore-all lint/style/useNamingConvention: GameJoinResult enum style */
/** biome-ignore-all assist/source/useSortedKeys: enum style */
/** biome-ignore-all lint/style/useExportsLast: Registering types beneath export of enum */

import type { Player } from "@minecraft/server";
import { Game, GameJoinResult, type GameTypeInfo } from "../tools/game/game";

export const GameType = {
	MainHub: "hub",
	KitPvp: "kit",
	Duels: "duels",
} as const;
export type GameType = (typeof GameType)[keyof typeof GameType];

export function dummyGameTypeInfo(type: string): GameTypeInfo {
	return {
		displayName: type,
		icon: "unknown",
		queue(player: Player): GameJoinResult {
			player.sendMessage(`§cUnable to join "${type}"`);
			return GameJoinResult.Failure;
		},
	};
}

Game.registerType(GameType.KitPvp, {
	displayName: "KitPvp",
	icon: "textures/items/blaze_powder.png",
	queue(_player: Player, _games: readonly Game[]): GameJoinResult {
		return GameJoinResult.Success;
	},
});

Game.registerType(GameType.Duels, {
	displayName: "Duels",
	icon: "textures/items/iron_sword.png",
	queue(_player: Player, _games: readonly Game[]): GameJoinResult {
		return GameJoinResult.Success;
	},
});
