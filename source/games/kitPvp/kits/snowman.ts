import {
	type Entity,
	EntityComponentTypes,
	type EntityInventoryComponent,
	ItemLockMode,
	ItemStack,
	Player,
} from "@minecraft/server";
import { MinecraftEnchantmentTypes, MinecraftItemTypes } from "@minecraft/vanilla-data";
import {
	type Kit,
	kitArmorDurability,
	kitArmorEnchant,
	kitArmorLockMode,
	kitInventoryLockMode,
} from "../../../tools/combat/kitManager";
import { applyEnchant, giveItem, setDurability } from "../../../tools/items/componentUtils";

function onKill(killerKit: Kit, killer: Entity, _dead?: Entity): void {
	const inventory: EntityInventoryComponent | undefined = killer.getComponent(
		EntityComponentTypes.Inventory,
	);
	if (inventory === undefined) {
		return;
	}
	const snowballs = killerKit.inventory[1]?.item;
	if (snowballs !== undefined) {
		giveItem(inventory.container, snowballs, 2);
		if (killer instanceof Player) {
			killer.sendMessage("§7+2 Snowball");
		}
	}
	const iceBomb = killerKit.inventory[2]?.item;
	if (iceBomb !== undefined) {
		giveItem(inventory.container, iceBomb, 1);
		if (killer instanceof Player) {
			killer.sendMessage("§7+1 Ice Bomb");
		}
	}
}

export function getKitSnowman(): Kit {
	const kit: Kit = {
		boots: new ItemStack(MinecraftItemTypes.ChainmailBoots),
		chestplate: new ItemStack(MinecraftItemTypes.ChainmailChestplate),
		helmet: new ItemStack(MinecraftItemTypes.ChainmailHelmet),
		icon: "textures/items/snowball.png",
		iconItemType: MinecraftItemTypes.Snowball,
		inventory: [],
		leggings: new ItemStack(MinecraftItemTypes.ChainmailLeggings),
		name: "Snowman",
	};
	kitArmorEnchant(kit, MinecraftEnchantmentTypes.Protection, 4);
	kitArmorDurability(kit, "unbreakable");
	kitArmorLockMode(kit, ItemLockMode.slot);
	const ironSword = new ItemStack(MinecraftItemTypes.IronSword);
	setDurability(ironSword, "unbreakable");
	applyEnchant(ironSword, MinecraftEnchantmentTypes.Sharpness, 2);
	const iceBomb = new ItemStack("minecraft:ice_bomb", 4);
	kit.inventory = [
		{ item: ironSword, slot: 0 },
		{ item: new ItemStack(MinecraftItemTypes.Snowball, 12), slot: 1 },
		{ item: iceBomb, slot: 2 },
	];
	kitInventoryLockMode(kit, ItemLockMode.inventory);
	kit.onKill = onKill;
	return kit;
}
