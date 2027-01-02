import {
	ItemLockMode,
	ItemStack,
	type ItemUseAfterEvent,
	type Player,
	type PlayerSwingStartAfterEvent,
	world,
} from "@minecraft/server";
import { MinecraftItemTypes } from "@minecraft/vanilla-data";
import { frogland } from "../../config";
import { getGameTypeData } from "../../games/shared/gameTypes";
import { Game } from "../../tools/minigames/game";

const typeId: string = MinecraftItemTypes.Diamond;
const nameTag = "§r§bMode Vote";

function form(player: Player): void {
	const currentGame = Game.findPlayer(player.id);
	if (currentGame === undefined) {
		player.sendMessage("§cNo modes to vote for");
		return;
	}
	const data = getGameTypeData(currentGame.type);
	if (data === undefined || data.modeVote === undefined) {
		player.sendMessage("§cNo modes to vote for");
		return;
	}
	data.modeVote(player, currentGame);
}

frogland.items.events.registerItemUse(typeId, nameTag, 0, (event: ItemUseAfterEvent): void => {
	form(event.source);
});

frogland.items.events.registerItemSwing(
	typeId,
	nameTag,
	(event: PlayerSwingStartAfterEvent): void => {
		form(event.player);
	},
);

world.afterEvents.worldLoad.subscribe(() => {
	const item = new ItemStack(typeId);
	item.nameTag = nameTag;
	item.lockMode = ItemLockMode.inventory;
	frogland.items.cache.set(itemModeVote, item);
});

export const itemModeVote = "frogzalcoatl:mode_vote";
