import { type Entity, ItemLockMode, ItemStack, Player } from "@minecraft/server";
import { MinecraftEnchantmentTypes, MinecraftItemTypes } from "@minecraft/vanilla-data";
import { itemRabbitGoldenCarrot } from "../../../items/kitPvp/rabbitBuff";
import { itemRabbitLeap } from "../../../items/kitPvp/rabbitLeap";
import {
	type Kit,
	kitArmorDurability,
	kitArmorEnchant,
	kitArmorLockMode,
	kitInventoryLockMode,
} from "../../../tools/combat/kitManager";
import { giveItemToEntity } from "../../../tools/entities/componentUtils";
import { applyEnchant, setDurability } from "../../../tools/items/componentUtils";

function onKill(killerKit: Kit, killer: Entity, _dead?: Entity): void {
	const rabbitBuff = killerKit.inventory[2]?.item;
	if (rabbitBuff === undefined) {
		return;
	}
	giveItemToEntity(killer, rabbitBuff, 1);
	if (killer instanceof Player) {
		killer.sendMessage("§7+1 Golden Carrot");
	}
}

export function getKitRabbit(): Kit {
	const kit: Kit = {
		boots: new ItemStack(MinecraftItemTypes.LeatherBoots),
		chestplate: new ItemStack(MinecraftItemTypes.IronChestplate),
		helmet: new ItemStack(MinecraftItemTypes.LeatherHelmet),
		icon: "textures/items/rabbit_foot.png",
		iconItemType: MinecraftItemTypes.RabbitFoot,
		inventory: [],
		leggings: new ItemStack(MinecraftItemTypes.ChainmailLeggings),
		name: "Rabbit",
	};
	kitArmorEnchant(kit, MinecraftEnchantmentTypes.Protection, 4);
	kitArmorDurability(kit, "unbreakable");
	kitArmorLockMode(kit, ItemLockMode.slot);
	const diamondAxe = new ItemStack(MinecraftItemTypes.DiamondAxe);
	setDurability(diamondAxe, "unbreakable");
	applyEnchant(diamondAxe, MinecraftEnchantmentTypes.Sharpness, 2);
	const leap: ItemStack = itemRabbitLeap();
	const goldenCarrot: ItemStack = itemRabbitGoldenCarrot();
	goldenCarrot.amount = 2;
	kit.inventory = [
		{ item: diamondAxe, slot: 0 },
		{ item: leap, slot: 1 },
		{ item: goldenCarrot, slot: 2 },
	];
	kitInventoryLockMode(kit, ItemLockMode.inventory);
	kit.onKill = onKill;
	return kit;
}
