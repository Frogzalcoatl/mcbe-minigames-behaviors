import { type Entity, ItemLockMode, ItemStack, Player } from "@minecraft/server";
import { MinecraftEnchantmentTypes, MinecraftItemTypes } from "@minecraft/vanilla-data";
import { itemBreezeLeap } from "../../../items/kitPvp/breezeLeap";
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
	const windCharge = killerKit.inventory[1]?.item;
	if (windCharge === undefined) {
		return;
	}
	giveItemToEntity(killer, windCharge, 1);
	if (killer instanceof Player) {
		killer.sendMessage("§7+1 Wind Charge");
	}
}

export function getKitBreeze(): Kit {
	const kit: Kit = {
		boots: new ItemStack(MinecraftItemTypes.LeatherBoots),
		chestplate: new ItemStack(MinecraftItemTypes.ChainmailChestplate),
		helmet: new ItemStack(MinecraftItemTypes.LeatherHelmet),
		icon: "textures/items/wind_charge.png",
		iconItemType: MinecraftItemTypes.WindCharge,
		inventory: [],
		leggings: new ItemStack(MinecraftItemTypes.ChainmailLeggings),
		name: "Breeze",
	};
	kitArmorEnchant(kit, MinecraftEnchantmentTypes.Protection, 4);
	kitArmorDurability(kit, "unbreakable");
	kitArmorLockMode(kit, ItemLockMode.slot);
	const mace = new ItemStack(MinecraftItemTypes.Mace);
	setDurability(mace, "unbreakable");
	applyEnchant(mace, MinecraftEnchantmentTypes.WindBurst);
	const breezeLeap = itemBreezeLeap();
	kit.inventory = [
		{ item: mace, slot: 0 },
		{ item: new ItemStack(MinecraftItemTypes.WindCharge, 2), slot: 1 },
		{ item: breezeLeap, slot: 2 },
	];
	kitInventoryLockMode(kit, ItemLockMode.inventory);
	kit.onKill = onKill;
	return kit;
}
