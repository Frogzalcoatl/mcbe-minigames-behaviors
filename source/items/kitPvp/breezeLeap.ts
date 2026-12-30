import { ItemStack, type ItemUseAfterEvent } from "@minecraft/server";
import { MinecraftItemTypes } from "@minecraft/vanilla-data";
import { minigames } from "../../config";
import { entityLeap } from "../../tools/entities/leap";

const typeId: string = MinecraftItemTypes.BreezeRod;
const nameTag: string = "§r§bBreeze Leap §7(Use)";

minigames.items.events.registerItemUse(typeId, nameTag, 60, (event: ItemUseAfterEvent): void => {
	entityLeap(event.source, 3, 0.5);
	event.source.dimension.spawnParticle("minecraft:wind_explosion_emitter", event.source.location);
	event.source.dimension.playSound("mob.breeze.jump", event.source.location);
});

export function itemBreezeLeap(): ItemStack {
	const item = new ItemStack(typeId);
	item.nameTag = nameTag;
	return item;
}
