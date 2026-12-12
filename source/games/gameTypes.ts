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

Game.registerType(GameType.MainHub, {
	displayName: "Main Hub",
	icon: "textures/items/ender_eye.png",
	queue(player: Player, games: readonly Game[]): GameJoinResult {
		const randomIndex = Math.floor(Math.random() * games.length);
		for (let i = 0; i < games.length; i++) {
			// Loop through all of them in case player cannot join randomIndex for some reason
			const current = games[(i + randomIndex) % games.length];
			if (current === undefined) {
				continue;
			}
			if (current.join(player) === GameJoinResult.Success) {
				// Not checking current.canJoin() for MainHubs because players should theoretically
				// always be able to join a hub
				return GameJoinResult.Success;
			}
		}
		return GameJoinResult.Failure;
	},
});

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
