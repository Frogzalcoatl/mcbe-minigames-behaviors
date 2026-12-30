import { ItemStack, type ItemUseAfterEvent } from "@minecraft/server";
import { MinecraftEffectTypes, MinecraftItemTypes } from "@minecraft/vanilla-data";
import { minigames } from "../../config";
import { decrementMainhandItem } from "../../tools/entities/componentUtils";

const typeId: string = MinecraftItemTypes.GoldenCarrot;
const nameTag: string = "§r§eGolden Carrot §7(Use)";
const effectDurationTicks: number = 20 * 10;
const absorptionDurationTicks: number = 20 * 180;

minigames.items.events.registerItemUse(typeId, nameTag, 0, (event: ItemUseAfterEvent): void => {
	decrementMainhandItem(event.source);
	event.source.addEffect(MinecraftEffectTypes.Speed, effectDurationTicks, { amplifier: 4 });
	event.source.addEffect(MinecraftEffectTypes.JumpBoost, effectDurationTicks, {
		amplifier: 2,
	});
	event.source.addEffect(MinecraftEffectTypes.Regeneration, effectDurationTicks, {
		amplifier: 2,
	});
	event.source.removeEffect(MinecraftEffectTypes.Absorption);
	event.source.addEffect(MinecraftEffectTypes.Absorption, absorptionDurationTicks, {
		amplifier: 0,
	});
	event.source.dimension.playSound("random.burp", event.source.location);
});

export function itemRabbitGoldenCarrot(): ItemStack {
	const item = new ItemStack(typeId);
	item.nameTag = nameTag;
	return item;
}
