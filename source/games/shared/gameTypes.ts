/** biome-ignore-all lint/style/useNamingConvention: GameJoinResult enum style */
/** biome-ignore-all assist/source/useSortedKeys: enum style */

import { ItemLockMode, ItemStack, type Player } from "@minecraft/server";
import { MinecraftItemTypes } from "@minecraft/vanilla-data";
import { ColorCode } from "../../tools/core/colorCodes";
import { Game, GameJoinResult, gameStateToString } from "../../tools/minigames/game";

const gameTypeData = new Map<string, GameTypeData>();

export const GameType = {
	MainHub: "hub",
	KitPvpHub: "kit",
	KitPvpArena: "kit-arena",
	Duels: "duels",
	SkyWars: "sky",
} as const;
export type GameType = (typeof GameType)[keyof typeof GameType];

export interface GameTypeData {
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
export const gameTypeDataKeys: (keyof GameTypeData)[] = [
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

export function registerGameTypeData(type: GameType, data: GameTypeData): void {
	gameTypeData.set(type, data);
}

export function getGameTypeData(type: GameType | string): GameTypeData | undefined {
	return gameTypeData.get(type);
}

export function queueGameType(type: GameType | string, player: Player): GameJoinResult {
	return gameTypeData.get(type)?.queue(player, Game.getType(type)) ?? GameJoinResult.Failure;
}

export function gameTypesArrByPublicity(isPublic: boolean): GameType[] {
	return Object.values(GameType).filter((type) => {
		const data = gameTypeData.get(type);
		return data !== undefined && data.isPublic === isPublic;
	});
}

export function sendToHub(player: Player, displayIndex?: number): GameJoinResult {
	const currentGame = Game.findPlayer(player.id);
	if (currentGame !== undefined) {
		const data = gameTypeData.get(currentGame.type);
		if (data !== undefined && data.onHub !== undefined) {
			return data.onHub(player, displayIndex);
		}
		if (currentGame.type === GameType.MainHub && displayIndex === undefined) {
			return currentGame.join(player);
		}
	}
	const mainHubs = Game.getType(GameType.MainHub);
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

export function dummyGameTypeData(type: string): GameTypeData {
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
			return Game.playerCount(type);
		},
	};
}

export function gameTypeItemIcon(type: GameType | string): ItemStack {
	const data = gameTypeData.get(type);
	const item = new ItemStack(data?.iconItemType ?? MinecraftItemTypes.Barrier);
	item.nameTag = `§r${data?.colorCode ?? ""}${data?.displayName ?? type}`;
	item.lockMode = ItemLockMode.inventory;
	return item;
}

export function gameInstanceItemIcon(game: Game, forPlayer: Player): ItemStack {
	const data = gameTypeData.get(game.type);
	const item = new ItemStack(data?.iconItemType ?? MinecraftItemTypes.Barrier);
	item.nameTag = `§r${data?.colorCode ?? ""}${game.id} §r§7(${game.players.size} Player${game.players.size !== 1 ? "s" : ""})`;
	item.lockMode = ItemLockMode.inventory;
	const lore = [""];
	const canJoinResult = game.canJoin(forPlayer);
	if (canJoinResult === GameJoinResult.Success) {
		lore.push("§r§aClick to Join!");
	} else if (canJoinResult === GameJoinResult.Spectate) {
		lore.push("§r§bClick to Spectate!");
	} else {
		lore.push(`§r§cGame ${gameStateToString(game.state)}`);
	}
	item.setLore(lore);
	return item;
}
