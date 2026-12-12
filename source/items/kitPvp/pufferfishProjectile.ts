import { GameMode, ItemStack, type ItemUseAfterEvent } from "@minecraft/server";
import { MinecraftItemTypes } from "@minecraft/vanilla-data";
import { minigames } from "../../config";
import { decrementMainhandItem } from "../../tools/shared/componentUtils";
import { pufferfishProjectile } from "../projectiles/pufferfish";

const typeId: string = MinecraftItemTypes.Pufferfish;
const nameTag: string = "§r§aPufferfish§7 (Use)";

minigames.items.registerItemUse(typeId, nameTag, 0, (event: ItemUseAfterEvent): void => {
	if (event.source.getGameMode() !== GameMode.Creative) {
		decrementMainhandItem(event.source);
	}
	event.source.dimension.playSound("cauldron_drip.water.pointed_dripstone", event.source.location);
	pufferfishProjectile(event.source, 2, 0.25);
});

export function itemPufferfishProjectile(): ItemStack {
	const item = new ItemStack(typeId);
	item.nameTag = nameTag;
	return item;
}
