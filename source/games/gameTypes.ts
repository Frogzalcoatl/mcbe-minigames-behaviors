/** biome-ignore-all lint/style/useNamingConvention: GameJoinResult enum style */
/** biome-ignore-all assist/source/useSortedKeys: enum style */
/** biome-ignore-all lint/style/useExportsLast: Registering types beneath export of enum */

import type { Player } from "@minecraft/server";
import { Game, GameJoinResult } from "../tools/game/game";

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
	readonly onHub?: (player: Player, displayIndex?: number) => GameJoinResult;
	readonly queue: (player: Player, games: readonly Game[]) => GameJoinResult;
	readonly settingsForm?: (viewer: Player) => Promise<void>;
}

const gameTypeInfo = new Map<string, GameTypeInfo>();

export function gameTypeRegisterInfo(type: GameType, info: GameTypeInfo): void {
	gameTypeInfo.set(type, info);
}

export function gameTypeGetInfo(type: GameType): GameTypeInfo | undefined {
	return gameTypeInfo.get(type);
}

export function gameTypeQueue(type: GameType, player: Player): GameJoinResult {
	return gameTypeInfo.get(type)?.queue(player, Game.getByType(type)) ?? GameJoinResult.Failure;
}

export function gameTypesArrFilterPublicity(isPublic: boolean): GameType[] {
	const result: GameType[] = [];
	for (const type of Object.values(GameType)) {
		const info = gameTypeInfo.get(type);
		if (info !== undefined && info.isPublic === isPublic) {
			result.push(type);
		}
	}
	return result;
}

export function gameTypesRunHub(player: Player, displayIndex?: number): GameJoinResult {
	const game = Game.findPlayer(player.id);
	if (game !== undefined) {
		if (game.type === GameType.MainHub) {
			return game.join(player);
		}
		const info = gameTypeInfo.get(game.type);
		if (info !== undefined && info.onHub !== undefined) {
			return info.onHub(player, displayIndex);
		}
	}
	return gameTypeQueue(GameType.MainHub, player);
}

export function gameTypeDummyInfo(type: string): GameTypeInfo {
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

gameTypeRegisterInfo(GameType.Duels, {
	displayName: "Duels",
	icon: "textures/items/iron_sword.png",
	isPublic: true,
	queue(_player: Player, _games: readonly Game[]): GameJoinResult {
		return GameJoinResult.Success;
	},
});
