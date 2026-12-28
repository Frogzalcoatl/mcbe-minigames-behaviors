import {
	EnchantmentTypes,
	ItemComponentTypes,
	ItemLockMode,
	ItemStack,
	world,
} from "@minecraft/server";
import { MinecraftEnchantmentTypes, MinecraftItemTypes } from "@minecraft/vanilla-data";
import {
	type Kit,
	kitArmorDurability,
	kitArmorLockMode,
	kitInventoryLockMode,
} from "../../tools/combat/kitManager";
import { setDurability } from "../../tools/entities/componentUtils";
import { Duels } from "./duels";
import { DuelsMode } from "./modes";

function kitNormal(): Kit {
	const kit: Kit = {
		boots: new ItemStack(MinecraftItemTypes.IronBoots),
		chestplate: new ItemStack(MinecraftItemTypes.IronChestplate),
		helmet: new ItemStack(MinecraftItemTypes.IronHelmet),
		inventory: [
			{ item: new ItemStack(MinecraftItemTypes.IronSword), slot: 0 },
			{ item: new ItemStack(MinecraftItemTypes.Bow), slot: 1 },
			{ item: new ItemStack(MinecraftItemTypes.Arrow, 4), slot: 2 },
			{ item: new ItemStack(MinecraftItemTypes.GoldenApple, 2), slot: 3 },
		],
		leggings: new ItemStack(MinecraftItemTypes.IronLeggings),
		name: "Duels Normal",
	};
	kitArmorDurability(kit, "unbreakable");
	kitArmorLockMode(kit, ItemLockMode.slot);
	kitInventoryLockMode(kit, ItemLockMode.inventory);
	return kit;
}

function kitBow(): Kit {
	const bow = new ItemStack(MinecraftItemTypes.Bow);
	setDurability(bow, "unbreakable");
	const enchantable = bow.getComponent(ItemComponentTypes.Enchantable);
	if (enchantable !== undefined) {
		const infinity = EnchantmentTypes.get(MinecraftEnchantmentTypes.BowInfinity);
		if (infinity !== undefined) {
			enchantable.addEnchantment({
				level: 1,
				type: infinity,
			});
		}
	}
	const kit: Kit = {
		boots: new ItemStack(MinecraftItemTypes.IronBoots),
		helmet: new ItemStack(MinecraftItemTypes.IronHelmet),
		inventory: [
			{ item: bow, slot: 0 },
			{ item: new ItemStack(MinecraftItemTypes.Arrow), slot: 1 },
		],
		name: "Duels Bow",
	};
	kitArmorDurability(kit, "unbreakable");
	kitArmorLockMode(kit, ItemLockMode.slot);
	kitInventoryLockMode(kit, ItemLockMode.inventory);
	return kit;
}

world.afterEvents.worldLoad.subscribe(() => {
	const kits: [DuelsMode, Kit][] = [
		[DuelsMode.Normal, kitNormal()],
		[DuelsMode.Bow, kitBow()],
	];
	for (const [mode, kit] of kits) {
		Duels.kits.set(mode, kit);
	}
});
