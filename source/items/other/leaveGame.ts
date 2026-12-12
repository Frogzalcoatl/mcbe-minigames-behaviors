import {
	ItemLockMode,
	ItemStack,
	type ItemUseAfterEvent,
	type PlayerSwingStartAfterEvent,
} from "@minecraft/server";
import { MinecraftItemTypes } from "@minecraft/vanilla-data";
import { minigames } from "../../config";
import { gameTypesRunHub } from "../../games/gameTypes";

const typeId: string = MinecraftItemTypes.RedDye;
const nameTag: string = "§r§cLeave";

minigames.items.registerItemUse(typeId, nameTag, 0, (event: ItemUseAfterEvent): void => {
	gameTypesRunHub(event.source);
});

minigames.items.registerItemSwing(typeId, nameTag, (event: PlayerSwingStartAfterEvent): void => {
	gameTypesRunHub(event.player);
});

export function itemLeaveGame(): ItemStack {
	const item = new ItemStack(typeId);
	item.nameTag = nameTag;
	item.lockMode = ItemLockMode.inventory;
	return item;
}
