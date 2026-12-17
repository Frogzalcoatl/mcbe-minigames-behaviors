import {
	ItemLockMode,
	ItemStack,
	type ItemUseAfterEvent,
	type PlayerSwingStartAfterEvent,
} from "@minecraft/server";
import { MinecraftItemTypes } from "@minecraft/vanilla-data";
import { minigames } from "../../config";
import { formPreferences } from "../../ui/preferences";

const typeId: string = MinecraftItemTypes.PlayerHead;
const nameTag: string = "§r§ePreferences §7(Use)";

minigames.items.registerItemUse(typeId, nameTag, 0, (event: ItemUseAfterEvent): void => {
	formPreferences.open(event.source);
});

minigames.items.registerItemSwing(typeId, nameTag, (event: PlayerSwingStartAfterEvent): void => {
	formPreferences.open(event.player);
});

export function itemPreferences(): ItemStack {
	const item = new ItemStack(typeId);
	item.nameTag = nameTag;
	item.lockMode = ItemLockMode.inventory;
	return item;
}
