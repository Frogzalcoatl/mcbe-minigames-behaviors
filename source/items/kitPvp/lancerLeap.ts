import { ItemStack, type ItemUseAfterEvent } from "@minecraft/server";
import { MinecraftItemTypes } from "@minecraft/vanilla-data";
import { minigames } from "../../config";
import { entityLeap } from "../../tools/entities/leap";

const typeId: string = MinecraftItemTypes.Feather;
const nameTag: string = "§rLancer Leap §7(Use)";

minigames.items.events.registerItemUse(typeId, nameTag, 60, (event: ItemUseAfterEvent): void => {
	entityLeap(event.source, 4, 0.5);
	event.source.dimension.playSound("mob.horse.land", event.source.location);
});

export function itemLancerLeap(): ItemStack {
	const item = new ItemStack(typeId);
	item.nameTag = nameTag;
	return item;
}
