import {
	ItemLockMode,
	ItemStack,
	type ItemUseAfterEvent,
	type PlayerSwingStartAfterEvent,
	world,
} from "@minecraft/server";
import { MinecraftItemTypes } from "@minecraft/vanilla-data";
import { frogland } from "../../config";
import { sendToHub } from "../../games/shared/gameTypes";

const typeId: string = MinecraftItemTypes.RedDye;
const nameTag: string = "§r§cLeave";

frogland.items.events.registerItemUse(typeId, nameTag, 0, (event: ItemUseAfterEvent): void => {
	sendToHub(event.source);
});

frogland.items.events.registerItemSwing(
	typeId,
	nameTag,
	(event: PlayerSwingStartAfterEvent): void => {
		sendToHub(event.player);
	},
);

world.afterEvents.worldLoad.subscribe(() => {
	const item = new ItemStack(typeId);
	item.nameTag = nameTag;
	item.lockMode = ItemLockMode.inventory;
	frogland.items.cache.set(itemLeaveGame, item);
});

export const itemLeaveGame = "frogzalcoatl:leave_game";
