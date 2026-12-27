/** biome-ignore-all lint/style/useExportsLast: Helper functions in between exports. */

import {
	type Container,
	type Dimension,
	type Enchantment,
	type EnchantmentType,
	EnchantmentTypes,
	type Entity,
	EntityComponentTypes,
	type EntityEquippableComponent,
	type EntityHealthComponent,
	type EntityInventoryComponent,
	type EntityRideableComponent,
	type EntityRidingComponent,
	EquipmentSlot,
	GameMode,
	ItemComponentTypes,
	type ItemDurabilityComponent,
	type ItemEnchantableComponent,
	type ItemStack,
	type Player,
	type Vector3,
} from "@minecraft/server";
import { MinecraftEffectTypes } from "@minecraft/vanilla-data";

export const MAX_EFFECT_DURATION: number = 2e7;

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

export function decrementMainhandItem(entity: Entity): void {
	const equippable: EntityEquippableComponent | undefined = entity.getComponent(
		EntityComponentTypes.Equippable,
	);
	if (equippable === undefined) {
		return;
	}
	const mainhandItem: ItemStack | undefined = equippable.getEquipment(EquipmentSlot.Mainhand);
	if (mainhandItem === undefined) {
		return;
	}
	if (mainhandItem.amount === 1) {
		equippable.setEquipment(EquipmentSlot.Mainhand);
	} else {
		mainhandItem.amount--;
		equippable.setEquipment(EquipmentSlot.Mainhand, mainhandItem);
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
		const overflow: ItemStack | undefined = container.addItem(item);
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

export function giveItemToEntity(
	entity: Entity,
	item: ItemStack,
	amount: number = item.amount,
	spawnOverflow = true,
): void {
	const inventory: EntityInventoryComponent | undefined = entity.getComponent(
		EntityComponentTypes.Inventory,
	);
	let spawnOverflowInfo: SpawnOverflowInfo | undefined;
	if (spawnOverflow) {
		spawnOverflowInfo = {
			dimension: entity.dimension,
			location: entity.location,
		};
	}
	if (inventory !== undefined) {
		giveItem(inventory.container, item, amount, spawnOverflowInfo);
	}
}

export function clearEntityEquippable(entity: Entity): void {
	const equippable: EntityEquippableComponent | undefined = entity.getComponent(
		EntityComponentTypes.Equippable,
	);
	if (equippable !== undefined) {
		equippable.setEquipment(EquipmentSlot.Head, undefined);
		equippable.setEquipment(EquipmentSlot.Chest, undefined);
		equippable.setEquipment(EquipmentSlot.Legs, undefined);
		equippable.setEquipment(EquipmentSlot.Feet, undefined);
		equippable.setEquipment(EquipmentSlot.Offhand, undefined);
	}
}

export function clearEntityInventory(entity: Entity): void {
	const inventory: EntityInventoryComponent | undefined = entity.getComponent(
		EntityComponentTypes.Inventory,
	);
	if (inventory !== undefined) {
		inventory.container.clearAll();
	}
}

export function applyEnchant(item: ItemStack, id: string, level = 1): void {
	const enchantable: ItemEnchantableComponent | undefined = item.getComponent(
		ItemComponentTypes.Enchantable,
	);
	if (enchantable === undefined) {
		return;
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
}

export function setDurability(item: ItemStack, value: number | "unbreakable" | "max"): void {
	const durabilityComponent: ItemDurabilityComponent | undefined = item.getComponent(
		ItemComponentTypes.Durability,
	);
	if (durabilityComponent === undefined) {
		return;
	}
	if (value === "unbreakable") {
		durabilityComponent.unbreakable = true;
		return;
	}
	durabilityComponent.unbreakable = false;
	if (value === "max" || value > durabilityComponent.maxDurability) {
		durabilityComponent.damage = 0;
		return;
	}
	if (value < 0) {
		return;
	}
	durabilityComponent.unbreakable = false;
	durabilityComponent.damage = durabilityComponent.maxDurability - value;
}

export function clearEntityEffects(entity: Entity): void {
	for (const effect of entity.getEffects()) {
		entity.removeEffect(effect.typeId);
	}
}

export function changeEntityHealth(entity: Entity, by: number): void {
	const health: EntityHealthComponent | undefined = entity.getComponent(
		EntityComponentTypes.Health,
	);
	if (health === undefined) {
		return;
	}
	const newValue = health.currentValue + by;
	if (newValue > health.effectiveMax) {
		health.resetToMaxValue();
	} else if (newValue < health.effectiveMin) {
		health.resetToMinValue();
	} else {
		health.setCurrentValue(newValue);
	}
}

// Sets up player to join hub (weakness, adventure mode, clear items, etc)
export function spawnSetupForHub(player: Player): void {
	spawnSetupForPvp(player);
	clearEntityInventory(player);
	clearEntityEquippable(player);
	player.addEffect(MinecraftEffectTypes.Weakness, MAX_EFFECT_DURATION, {
		amplifier: 255,
		showParticles: false,
	});
	player.setGameMode(GameMode.Adventure);
}

export function spawnSetupForPvp(player: Player): void {
	player.extinguishFire();
	clearEntityEffects(player);
	player.addEffect(MinecraftEffectTypes.Saturation, MAX_EFFECT_DURATION, {
		amplifier: 255,
		showParticles: false,
	});
	const health: EntityHealthComponent | undefined = player.getComponent(
		EntityComponentTypes.Health,
	);
	if (health !== undefined) {
		health.resetToMaxValue();
	}
}

export function ejectFromMount(entity: Entity): void {
	const riding: EntityRidingComponent | undefined = entity.getComponent(
		EntityComponentTypes.Riding,
	);
	if (riding === undefined || !riding.entityRidingOn.isValid) {
		return;
	}
	const rideable: EntityRideableComponent | undefined = riding.entityRidingOn.getComponent(
		EntityComponentTypes.Rideable,
	);
	if (rideable !== undefined) {
		rideable.ejectRider(entity);
	}
}
