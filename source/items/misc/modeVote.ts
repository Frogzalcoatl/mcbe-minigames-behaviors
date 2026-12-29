import {
	ItemLockMode,
	ItemStack,
	type ItemUseAfterEvent,
	type Player,
	type PlayerSwingStartAfterEvent,
} from "@minecraft/server";
import { MinecraftItemTypes } from "@minecraft/vanilla-data";
import { minigames } from "../../config";
import { getGameTypeInfo } from "../../games/shared/gameTypes";
import { Game } from "../../tools/minigames/game";

const typeId: string = MinecraftItemTypes.Diamond;
const nameTag = "§r§bMode Vote";

function form(player: Player): void {
	const currentGame = Game.findPlayer(player.id);
	if (currentGame === undefined) {
		player.sendMessage("§cNo modes to vote for");
		return;
	}
	const info = getGameTypeInfo(currentGame.type);
	if (info === undefined || info.modeVote === undefined) {
		player.sendMessage("§cNo modes to vote for");
		return;
	}
	info.modeVote(player, currentGame);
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
