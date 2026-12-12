import {
	ItemLockMode,
	ItemStack,
	type ItemUseAfterEvent,
	type PlayerSwingStartAfterEvent,
	world,
} from "@minecraft/server";
import { MinecraftItemTypes } from "@minecraft/vanilla-data";
import { minigames } from "../../config";
import { showFormSettings } from "../../forms/settings";

const typeId: string = MinecraftItemTypes.Comparator;
const nameTag: string = "§r§bWorld Settings §7(Use)";

world.afterEvents.worldLoad.subscribe(() => {
	const item = new ItemStack(typeId);
	item.nameTag = nameTag;
	minigames.items.registerItemUse(item, 0, (event: ItemUseAfterEvent): void => {
		showFormSettings(event.source);
	});
	minigames.items.registerItemSwing(item, (event: PlayerSwingStartAfterEvent): void => {
		showFormSettings(event.player);
	});
});

export function itemSettings(): ItemStack {
	const item = new ItemStack(typeId);
	item.nameTag = nameTag;
	item.lockMode = ItemLockMode.inventory;
	return item;
}
