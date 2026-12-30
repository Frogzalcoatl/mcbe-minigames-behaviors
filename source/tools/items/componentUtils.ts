import {
	type Container,
	type Dimension,
	type DimensionLocation,
	type Enchantment,
	type EnchantmentType,
	EnchantmentTypes,
	type Entity,
	type EntityEquippableComponent,
	type EntityInventoryComponent,
	type EquipmentSlot,
	ItemComponentTypes,
	type ItemDurabilityComponent,
	type ItemEnchantableComponent,
	type ItemStack,
	type Vector3,
} from "@minecraft/server";

// Sets item slot in a container and adds previous item back to the container.
// Define containerLocation to spawn overflow from previous item as an entity when the container is full.
export function setItemSafe(
	container: Container,
	item: ItemStack,
	slot: number,
	containerLocation?: DimensionLocation,
): void {
	const oldItem = container.getItem(slot);
	container.setItem(slot, item);
	if (oldItem !== undefined) {
		const overflow = container.addItem(oldItem);
		if (containerLocation !== undefined && overflow !== undefined) {
			containerLocation.dimension.spawnItem(overflow, containerLocation);
		}
	}
}

// Sets equipment slot and adds previous item to inventory.
// When entity is defined, the previous item can be spawned as an entity when their inventory is ful
export function setEquipmentSafe(
	equippable: EntityEquippableComponent,
	slot: EquipmentSlot,
	item: ItemStack,
	inventory?: EntityInventoryComponent,
	entity?: Entity,
): void {
	let oldEquipment: ItemStack | undefined = equippable.getEquipment(slot);
	equippable.setEquipment(slot, item);
	if (oldEquipment === undefined) {
		return;
	}
	if (inventory !== undefined) {
		// oldEquipment now holds item overflow or is undefined
		oldEquipment = inventory.container.addItem(oldEquipment);
	}
	if (oldEquipment !== undefined && entity !== undefined) {
		entity.dimension.spawnItem(oldEquipment, entity.location);
	}
}

export function removeItem(container: Container, item: ItemStack, amount: number): void {
	if (amount <= 0) {
		return;
	}
	const itemIndex = container.find(item);
	if (itemIndex === undefined) {
		return;
	}
	const inventoryItem = container.getItem(itemIndex);
	if (inventoryItem === undefined) {
		return;
	}
	if (inventoryItem.amount < amount) {
		container.setItem(itemIndex);
		removeItem(container, item, amount - inventoryItem.amount);
	} else if (inventoryItem.amount === amount) {
		container.setItem(itemIndex);
	} else {
		inventoryItem.amount -= amount;
		container.setItem(itemIndex, inventoryItem);
	}
}

export interface SpawnOverflowInfo {
	dimension: Dimension;
	location: Vector3;
}

// spawnOverflowItems: When true, spawns item as entity if container is full
export function giveItem(
	container: Container,
	item: ItemStack,
	amount: number = item.amount,
	spawnOverflow?: SpawnOverflowInfo,
): void {
	const savedAmount: number = item.amount;
	while (amount > 0) {
		item.amount = Math.min(item.maxAmount, amount);
		const overflow = container.addItem(item);
		if (overflow === undefined) {
			amount -= item.amount;
			continue;
		}
		amount -= item.amount - overflow.amount;
		if (spawnOverflow === undefined) {
			break;
		}
		if (spawnOverflow.dimension.isChunkLoaded(spawnOverflow.location)) {
			spawnOverflow.dimension.spawnItem(overflow, spawnOverflow.location);
			amount -= overflow.amount;
		} else {
			break;
		}
	}
	item.amount = savedAmount;
}

export function applyEnchant(
	item: ItemStack,
	id: string,
	level = 1,
): ItemEnchantableComponent | undefined {
	const enchantable = item.getComponent(ItemComponentTypes.Enchantable);
	if (enchantable === undefined) {
		return undefined;
	}
	const enchantType: EnchantmentType | undefined = EnchantmentTypes.get(id);
	if (enchantType === undefined) {
		return;
	}
	const enchantment: Enchantment = {
		level: level,
		type: enchantType,
	};
	enchantable.addEnchantment(enchantment);
	return enchantable;
}

export function setDurability(
	item: ItemStack,
	value: number | "unbreakable" | "max",
): ItemDurabilityComponent | undefined {
	const durability = item.getComponent(ItemComponentTypes.Durability);
	if (durability === undefined) {
		return undefined;
	}
	if (value === "unbreakable") {
		durability.unbreakable = true;
		return durability;
	}
	durability.unbreakable = false;
	if (value === "max" || value > durability.maxDurability) {
		durability.damage = 0;
		return durability;
	}
	if (value < 0) {
		return durability;
	}
	durability.unbreakable = false;
	durability.damage = durability.maxDurability - value;
	return durability;
}
