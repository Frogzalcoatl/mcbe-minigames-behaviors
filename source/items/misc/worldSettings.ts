import {
	ItemLockMode,
	ItemStack,
	type ItemUseAfterEvent,
	type PlayerSwingStartAfterEvent,
} from "@minecraft/server";
import { MinecraftItemTypes } from "@minecraft/vanilla-data";
import { minigames } from "../../config";
import { showFormSettings } from "../../gui/ui/settings";

const typeId: string = MinecraftItemTypes.NetherStar;
const nameTag: string = "§r§bWorld Settings §7(Use)";

minigames.items.registerItemUse(typeId, nameTag, 0, (event: ItemUseAfterEvent): void => {
	event.source.playSound("random.pop", { pitch: 0.5, volume: 0.5 });
	showFormSettings(event.source);
});

minigames.items.registerItemSwing(typeId, nameTag, (event: PlayerSwingStartAfterEvent): void => {
	event.player.playSound("random.pop", { pitch: 0.5, volume: 0.5 });
	showFormSettings(event.player);
});

export function itemSettings(): ItemStack {
	const item = new ItemStack(typeId);
	item.nameTag = nameTag;
	item.lockMode = ItemLockMode.inventory;
	return item;
}
