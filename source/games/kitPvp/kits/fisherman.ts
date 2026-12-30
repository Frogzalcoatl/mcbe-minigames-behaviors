import { type Entity, ItemLockMode, ItemStack, Player } from "@minecraft/server";
import { MinecraftEnchantmentTypes, MinecraftItemTypes } from "@minecraft/vanilla-data";
import { itemPufferfishProjectile } from "../../../items/kitPvp/pufferfishProjectile";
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
	const pufferFish = killerKit.inventory[2]?.item;
	if (pufferFish === undefined) {
		return;
	}
	giveItemToEntity(killer, pufferFish, 1);
	if (killer instanceof Player) {
		killer.sendMessage("§7+1 Pufferfish");
	}
}

export function getKitFisherman(): Kit {
	const kit: Kit = {
		boots: new ItemStack(MinecraftItemTypes.CopperBoots),
		chestplate: new ItemStack(MinecraftItemTypes.CopperChestplate),
		helmet: new ItemStack(MinecraftItemTypes.CopperHelmet),
		icon: "textures/items/fishing_rod_uncast.png",
		iconItemType: MinecraftItemTypes.FishingRod,
		inventory: [],
		leggings: new ItemStack(MinecraftItemTypes.CopperLeggings),
		name: "Fisherman",
	};
	kitArmorEnchant(kit, MinecraftEnchantmentTypes.Protection, 4);
	kitArmorDurability(kit, "unbreakable");
	kitArmorLockMode(kit, ItemLockMode.slot);
	const copperSword = new ItemStack(MinecraftItemTypes.CopperSword);
	setDurability(copperSword, "unbreakable");
	applyEnchant(copperSword, MinecraftEnchantmentTypes.Sharpness, 2);
	const fishingRod = new ItemStack(MinecraftItemTypes.FishingRod);
	setDurability(fishingRod, "unbreakable");
	const pufferfish: ItemStack = itemPufferfishProjectile();
	pufferfish.amount = 4;
	kit.inventory = [
		{ item: copperSword, slot: 0 },
		{ item: fishingRod, slot: 1 },
		{ item: pufferfish, slot: 2 },
	];
	kitInventoryLockMode(kit, ItemLockMode.inventory);
	kit.onKill = onKill;
	return kit;
}
