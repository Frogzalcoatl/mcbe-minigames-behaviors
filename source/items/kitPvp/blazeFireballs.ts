import { GameMode, ItemStack, type ItemUseAfterEvent } from "@minecraft/server";
import { MinecraftEntityTypes, MinecraftItemTypes } from "@minecraft/vanilla-data";
import { minigames } from "../../config";
import { decrementMainhandItem } from "../../tools/entities/componentUtils";
import { throwFireballFromEntity } from "../../tools/entities/fireball";

const typeId: string = MinecraftItemTypes.FireCharge;
const nameTag: string = "§rBlaze Fireball";
const blazeFireballSpeed: number = 4;

minigames.items.events.registerItemUse(typeId, nameTag, 0, (event: ItemUseAfterEvent): void => {
	if (event.source.getGameMode() !== GameMode.Creative) {
		decrementMainhandItem(event.source);
	}
	throwFireballFromEntity(event.source, MinecraftEntityTypes.SmallFireball, blazeFireballSpeed);
	event.source.dimension.playSound("mob.blaze.shoot", event.source.location);
});

export function itemBlazeFireball(): ItemStack {
	const item = new ItemStack(typeId);
	item.nameTag = nameTag;
	return item;
}
