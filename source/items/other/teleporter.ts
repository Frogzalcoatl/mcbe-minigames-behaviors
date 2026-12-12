import {
	ItemLockMode,
	ItemStack,
	type ItemUseAfterEvent,
	type PlayerSwingStartAfterEvent,
} from "@minecraft/server";
import { MinecraftItemTypes } from "@minecraft/vanilla-data";
import { minigames } from "../../config";
import { showFormTeleporter } from "../../forms/teleporter";

const typeId: string = MinecraftItemTypes.Compass;
const nameTag: string = "§r§dTeleporter §7(Use)";

minigames.items.registerItemUse(typeId, nameTag, 0, (event: ItemUseAfterEvent): void => {
	showFormTeleporter(event.source);
});

minigames.items.registerItemSwing(typeId, nameTag, (event: PlayerSwingStartAfterEvent): void => {
	showFormTeleporter(event.player);
});

export function itemTeleporter(): ItemStack {
	const item = new ItemStack(typeId);
	item.nameTag = nameTag;
	item.lockMode = ItemLockMode.inventory;
	return item;
}
