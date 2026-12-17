/** biome-ignore-all lint/style/useNamingConvention: GameJoinResult enum style */
/** biome-ignore-all assist/source/useSortedKeys: enum style */

import type { ItemStack, Player } from "@minecraft/server";
import { Game, GameJoinResult } from "../tools/game";

const gameTypeInfo = new Map<string, GameTypeInfo>();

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
	readonly itemIcon?: ItemStack;
	readonly mapVote?: (player: Player, game: Game) => void;
	readonly modeVote?: (player: Player, game: Game) => void;
	readonly onHub?: (player: Player, displayIndex?: number) => GameJoinResult;
	readonly queue: (player: Player, games: readonly Game[]) => GameJoinResult;
	readonly settingsForm?: (viewer: Player) => Promise<void>;
}
export const gameTypeInfoKeys: (keyof GameTypeInfo)[] = [
	"displayName",
	"icon",
	"isPublic",
	"itemIcon",
	"mapVote",
	"modeVote",
	"onHub",
	"queue",
	"settingsForm",
];

export function gameTypeRegisterInfo(type: GameType, info: GameTypeInfo): void {
	gameTypeInfo.set(type, info);
}

export function gameTypeGetInfo(type: GameType | string): GameTypeInfo | undefined {
	return gameTypeInfo.get(type);
}

export function queueGame(type: GameType | string, player: Player): GameJoinResult {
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

export function sendToHub(player: Player, displayIndex?: number): GameJoinResult {
	const currentGame = Game.findPlayer(player.id);
	if (currentGame !== undefined) {
		const info = gameTypeInfo.get(currentGame.type);
		if (info !== undefined && info.onHub !== undefined) {
			return info.onHub(player, displayIndex);
		}
		if (currentGame.type === GameType.MainHub && displayIndex === undefined) {
			return currentGame.join(player);
		}
	}
	const mainHubs = Game.getByType(GameType.MainHub);
	if (displayIndex !== undefined) {
		const selectedHub = mainHubs[displayIndex - 1];
		if (selectedHub === undefined) {
			player.sendMessage(`§cHub ${displayIndex} does not exist`);
			return GameJoinResult.Failure;
		} else if (selectedHub.join(player) === GameJoinResult.Success) {
			return GameJoinResult.Success;
		}
	}
	return queueGame(GameType.MainHub, player);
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
