import { GameMode, ItemStack, type ItemUseAfterEvent } from "@minecraft/server";
import { MinecraftEffectTypes, MinecraftItemTypes } from "@minecraft/vanilla-data";
import { minigames } from "../../config";
import { decrementMainhandItem } from "../../tools/entities/componentUtils";

const typeId: string = MinecraftItemTypes.HeartOfTheSea;
const nameTag: string = "§r§bPoseidon Buff §7(Use)";
const effectDurationTicks: number = 20 * 10;
const absoprtionDurationTicks: number = 20 * 120;

minigames.items.events.registerItemUse(typeId, nameTag, 0, (event: ItemUseAfterEvent): void => {
	if (event.source.getGameMode() !== GameMode.Creative) {
		decrementMainhandItem(event.source);
	}
	event.source.addEffect(MinecraftEffectTypes.Speed, effectDurationTicks, { amplifier: 1 });
	event.source.addEffect(MinecraftEffectTypes.ConduitPower, effectDurationTicks);
	event.source.addEffect(MinecraftEffectTypes.Regeneration, effectDurationTicks, {
		amplifier: 2,
	});
	event.source.removeEffect(MinecraftEffectTypes.Absorption);
	event.source.addEffect(MinecraftEffectTypes.Absorption, absoprtionDurationTicks, {
		amplifier: 0,
	});
	event.source.dimension.playSound("random.burp", event.source.location);
});

export function itemPoseidonBuff(): ItemStack {
	const item = new ItemStack(typeId);
	item.nameTag = nameTag;
	return item;
}
