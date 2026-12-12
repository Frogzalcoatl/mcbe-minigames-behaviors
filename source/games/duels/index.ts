import type { Player } from "@minecraft/server";
import { type Game, GameJoinResult } from "../../tools/game/game";
import { GameType, gameTypeRegisterInfo } from "../gameTypes";

gameTypeRegisterInfo(GameType.Duels, {
	displayName: "Duels",
	icon: "textures/items/iron_sword.png",
	isPublic: true,
	queue(_player: Player, _games: readonly Game[]): GameJoinResult {
		return GameJoinResult.Success;
	},
});
