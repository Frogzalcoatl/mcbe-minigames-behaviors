import {
	ItemLockMode,
	ItemStack,
	type ItemUseAfterEvent,
	type Player,
	type PlayerSwingStartAfterEvent,
} from "@minecraft/server";
import { MinecraftItemTypes } from "@minecraft/vanilla-data";
import { minigames } from "../../config";
import { gameTypeGetInfo } from "../../games/gameTypes";
import { Game } from "../../tools/game";

const typeId: string = MinecraftItemTypes.Diamond;
const nameTag = "§r§bMap Vote";

function form(player: Player): void {
	const currentGame = Game.findPlayer(player.id);
	if (currentGame === undefined) {
		player.sendMessage("§cNo maps to vote for");
		return;
	}
	const info = gameTypeGetInfo(currentGame.type);
	if (info === undefined || info.mapVote === undefined) {
		player.sendMessage("§cNo maps to vote for");
		return;
	}
	info.mapVote(player, currentGame);
}

minigames.items.registerItemUse(typeId, nameTag, 0, (event: ItemUseAfterEvent): void => {
	form(event.source);
});

minigames.items.registerItemSwing(typeId, nameTag, (event: PlayerSwingStartAfterEvent): void => {
	form(event.player);
});

export function itemModeVote(): ItemStack {
	const item = new ItemStack(typeId);
	item.nameTag = nameTag;
	item.lockMode = ItemLockMode.inventory;
	return item;
}
