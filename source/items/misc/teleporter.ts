import {
	ItemLockMode,
	ItemStack,
	type ItemUseAfterEvent,
	type PlayerSwingStartAfterEvent,
	world,
} from "@minecraft/server";
import { MinecraftItemTypes } from "@minecraft/vanilla-data";
import { minigames } from "../../config";
import { uiTeleporter } from "../../gui/ui/teleporter";

const typeId: string = MinecraftItemTypes.Compass;
const nameTag: string = "§r§dTeleporter §7(Use)";

minigames.items.events.registerItemUse(typeId, nameTag, 0, (event: ItemUseAfterEvent): void => {
	uiTeleporter(event.source);
});

minigames.items.events.registerItemSwing(
	typeId,
	nameTag,
	(event: PlayerSwingStartAfterEvent): void => {
		uiTeleporter(event.player);
	},
);

world.afterEvents.worldLoad.subscribe(() => {
	const item = new ItemStack(typeId);
	item.nameTag = nameTag;
	item.lockMode = ItemLockMode.inventory;
	minigames.items.cache.add(itemTeleporter, item);
});

export const itemTeleporter = "frogzalcoatl:teleporter";
