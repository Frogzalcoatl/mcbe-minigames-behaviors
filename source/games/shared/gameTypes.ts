/** biome-ignore-all lint/style/useNamingConvention: GameJoinResult enum style */
/** biome-ignore-all assist/source/useSortedKeys: enum style */

import { ItemLockMode, ItemStack, type Player } from "@minecraft/server";
import { MinecraftItemTypes } from "@minecraft/vanilla-data";
import { ColorCode } from "../../tools/core/colorCodes";
import { Game, GameJoinResult } from "../../tools/minigames/game";

const gameTypeInfo = new Map<string, GameTypeInfo>();

export const GameType = {
	MainHub: "hub",
	KitPvpHub: "kit",
	KitPvpArena: "kit-arena",
	Duels: "duels",
	SkyWars: "sky",
} as const;
export type GameType = (typeof GameType)[keyof typeof GameType];

export interface GameTypeInfo {
	colorCode: ColorCode;
	displayName: string;
	getPlayerCount: () => number;
	icon: string;
	iconItemType: string;
	isPublic: boolean; // if false, should only be displayed to operators
	mapVote?: (player: Player, game: Game) => void;
	modeVote?: (player: Player, game: Game) => void;
	onHub?: (player: Player, displayIndex?: number) => GameJoinResult;
	queue: (player: Player, games: readonly Game[]) => GameJoinResult;
	settingsUi?: (viewer: Player) => Promise<void> | void;
}
export const gameTypeInfoKeys: (keyof GameTypeInfo)[] = [
	"displayName",
	"icon",
	"iconItemType",
	"isPublic",
	"mapVote",
	"modeVote",
	"onHub",
	"queue",
	"settingsUi",
];

export function registerGameTypeInfo(type: GameType, info: GameTypeInfo): void {
	gameTypeInfo.set(type, info);
}

export function getGameTypeInfo(type: GameType | string): GameTypeInfo | undefined {
	return gameTypeInfo.get(type);
}

export function queueGameType(type: GameType | string, player: Player): GameJoinResult {
	return gameTypeInfo.get(type)?.queue(player, Game.getByType(type)) ?? GameJoinResult.Failure;
}

export function gameTypesArrByPublicity(isPublic: boolean): GameType[] {
	return Object.values(GameType).filter((type) => {
		const info = gameTypeInfo.get(type);
		return info !== undefined && info.isPublic === isPublic;
	});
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
	return queueGameType(GameType.MainHub, player);
}

export function dummyGameTypeInfo(type: string): GameTypeInfo {
	return {
		colorCode: ColorCode.White,
		displayName: type,
		icon: "unknown",
		iconItemType: MinecraftItemTypes.Barrier,
		isPublic: false,
		queue(player: Player): GameJoinResult {
			player.sendMessage(`§cUnable to join "${type}"`);
			return GameJoinResult.Failure;
		},
		getPlayerCount(): number {
			return Game.playerCountByType(type);
		},
	};
}

export function gameTypeItemIcon(type: GameType | string): ItemStack {
	const info = gameTypeInfo.get(type);
	const item = new ItemStack(info?.iconItemType ?? MinecraftItemTypes.IronSword);
	item.nameTag = `§r${info?.colorCode ?? ""}${info?.displayName ?? type}`;
	item.lockMode = ItemLockMode.inventory;
	return item;
}
