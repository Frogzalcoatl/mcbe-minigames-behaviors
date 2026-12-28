import {
	type Entity,
	EntityComponentTypes,
	type EntityInventoryComponent,
	ItemLockMode,
	ItemStack,
	Player,
} from "@minecraft/server";
import { MinecraftEnchantmentTypes, MinecraftItemTypes } from "@minecraft/vanilla-data";
import { itemLightning } from "../../../items/kitPvp/lightning";
import { itemPoseidonBuff } from "../../../items/kitPvp/poseidonBuff";
import {
	type Kit,
	kitArmorDurability,
	kitArmorEnchant,
	kitArmorLockMode,
	kitInventoryLockMode,
} from "../../../tools/combat/kitManager";
import { applyEnchant, giveItem, setDurability } from "../../../tools/entities/componentUtils";

function onKill(kitUser: Entity, _dead?: Entity): void {
	const inventory: EntityInventoryComponent | undefined = kitUser.getComponent(
		EntityComponentTypes.Inventory,
	);
	if (inventory === undefined) {
		return;
	}
	const buff = itemPoseidonBuff();
	buff.lockMode = ItemLockMode.inventory;
	const lightning: ItemStack = itemLightning();
	lightning.lockMode = ItemLockMode.inventory;
	giveItem(inventory.container, buff);
	giveItem(inventory.container, lightning);
	if (kitUser instanceof Player) {
		kitUser.sendMessage("§7+1 Poseidon Buff");
		kitUser.sendMessage("§7+1 Lightning");
	}
}

export function getKitPoseidon(): Kit {
	const kit: Kit = {
		boots: new ItemStack(MinecraftItemTypes.LeatherBoots),
		chestplate: new ItemStack(MinecraftItemTypes.ChainmailChestplate),
		helmet: new ItemStack(MinecraftItemTypes.TurtleHelmet),
		icon: "textures/items/trident.png",
		iconItemType: MinecraftItemTypes.Trident,
		inventory: [],
		leggings: new ItemStack(MinecraftItemTypes.LeatherLeggings),
		name: "Poseidon",
	};
	kitArmorEnchant(kit, MinecraftEnchantmentTypes.Protection, 4);
	kitArmorDurability(kit, "unbreakable");
	kitArmorLockMode(kit, ItemLockMode.slot);
	const trident = new ItemStack(MinecraftItemTypes.Trident);
	applyEnchant(trident, MinecraftEnchantmentTypes.Loyalty, 3);
	setDurability(trident, "unbreakable");
	const buff: ItemStack = itemPoseidonBuff();
	buff.amount = 2;
	const lightning: ItemStack = itemLightning();
	lightning.amount = 4;
	kit.inventory = [
		{ item: trident, slot: 0 },
		{ item: buff, slot: 1 },
		{ item: lightning, slot: 2 },
	];
	kitInventoryLockMode(kit, ItemLockMode.inventory);
	kit.onKill = onKill;
	return kit;
}
