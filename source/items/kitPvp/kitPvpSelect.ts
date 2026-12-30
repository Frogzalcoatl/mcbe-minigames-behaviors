import {
	ItemLockMode,
	ItemStack,
	type ItemUseAfterEvent,
	type PlayerSwingStartAfterEvent,
	world,
} from "@minecraft/server";
import { MinecraftItemTypes } from "@minecraft/vanilla-data";
import { minigames } from "../../config";
import { uiKitPvpSelect } from "../../gui/ui/kitPvpSelect";

const typeId: string = MinecraftItemTypes.TotemOfUndying;
const nameTag: string = "§r§eKit Select §7(Use)";

minigames.items.events.registerItemUse(typeId, nameTag, 0, (event: ItemUseAfterEvent): void => {
	uiKitPvpSelect(event.source);
});

minigames.items.events.registerItemSwing(
	typeId,
	nameTag,
	(event: PlayerSwingStartAfterEvent): void => {
		uiKitPvpSelect(event.player);
	},
);

world.afterEvents.worldLoad.subscribe(() => {
	const item = new ItemStack(typeId);
	item.nameTag = nameTag;
	item.lockMode = ItemLockMode.inventory;
	minigames.items.cache.set(itemKitPvpSelect, item);
});

export const itemKitPvpSelect = "frogzalcoatl:kit_pvp_select";
