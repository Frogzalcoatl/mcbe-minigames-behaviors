import {
	ItemLockMode,
	ItemStack,
	type ItemUseAfterEvent,
	type PlayerSwingStartAfterEvent,
	world,
} from "@minecraft/server";
import { MinecraftItemTypes } from "@minecraft/vanilla-data";
import { minigames } from "../../config";
import { uiAllProfiles } from "../../gui/ui/allProfiles";

const typeId: string = MinecraftItemTypes.Book;
const nameTag: string = "§r§3Profiles §7(Use)";

minigames.items.events.registerItemUse(typeId, nameTag, 0, (event: ItemUseAfterEvent): void => {
	uiAllProfiles(event.source);
});

minigames.items.events.registerItemSwing(
	typeId,
	nameTag,
	(event: PlayerSwingStartAfterEvent): void => {
		uiAllProfiles(event.player);
	},
);

world.afterEvents.worldLoad.subscribe(() => {
	const item = new ItemStack(typeId);
	item.nameTag = nameTag;
	item.lockMode = ItemLockMode.inventory;
	minigames.items.cache.set(itemProfiles, item);
});

export const itemProfiles = "frogzalcoatl:profiles";
