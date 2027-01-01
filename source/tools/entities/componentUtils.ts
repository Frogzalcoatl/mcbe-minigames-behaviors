/** biome-ignore-all lint/style/useExportsLast: Helper functions in between exports. */

import {
	type Entity,
	EntityComponentTypes,
	type EntityEquippableComponent,
	type EntityHealthComponent,
	type EntityInventoryComponent,
	type EntityRideableComponent,
	type EntityRidingComponent,
	EquipmentSlot,
	type ItemStack,
} from "@minecraft/server";
import { giveItem, type SpawnOverflowInfo } from "../items/componentUtils";

export const MAX_EFFECT_DURATION: number = 2e7;

export function decrementMainhandItem(entity: Entity): EntityEquippableComponent | undefined {
	const equippable = entity.getComponent(EntityComponentTypes.Equippable);
	if (equippable === undefined) {
		return undefined;
	}
	const mainhandItem = equippable.getEquipment(EquipmentSlot.Mainhand);
	if (mainhandItem === undefined) {
		return undefined;
	}
	if (mainhandItem.amount === 1) {
		equippable.setEquipment(EquipmentSlot.Mainhand);
	} else {
		mainhandItem.amount--;
		equippable.setEquipment(EquipmentSlot.Mainhand, mainhandItem);
	}
	return equippable;
}

export function giveItemToEntity(
	entity: Entity,
	item: ItemStack,
	amount: number = item.amount,
	spawnOverflow = true,
): EntityInventoryComponent | undefined {
	const inventory = entity.getComponent(EntityComponentTypes.Inventory);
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
	return inventory;
}

export function clearEntityEquippable(entity: Entity): EntityEquippableComponent | undefined {
	const equippable = entity.getComponent(EntityComponentTypes.Equippable);
	if (equippable !== undefined) {
		equippable.setEquipment(EquipmentSlot.Head, undefined);
		equippable.setEquipment(EquipmentSlot.Chest, undefined);
		equippable.setEquipment(EquipmentSlot.Legs, undefined);
		equippable.setEquipment(EquipmentSlot.Feet, undefined);
		equippable.setEquipment(EquipmentSlot.Offhand, undefined);
	}
	return equippable;
}

export function clearEntityInventory(entity: Entity): EntityInventoryComponent | undefined {
	const inventory = entity.getComponent(EntityComponentTypes.Inventory);
	if (inventory !== undefined) {
		inventory.container.clearAll();
	}
	return inventory;
}

export function clearEntityEffects(entity: Entity): void {
	for (const effect of entity.getEffects()) {
		entity.removeEffect(effect.typeId);
	}
}

export function changeEntityHealth(entity: Entity, by: number): EntityHealthComponent | undefined {
	const health = entity.getComponent(EntityComponentTypes.Health);
	if (health === undefined) {
		return undefined;
	}
	const newValue = health.currentValue + by;
	if (newValue > health.effectiveMax) {
		health.resetToMaxValue();
	} else if (newValue < health.effectiveMin) {
		health.resetToMinValue();
	} else {
		health.setCurrentValue(newValue);
	}
	return health;
}

export function ejectFromMount(
	entity: Entity,
): { riding: EntityRidingComponent; rideable: EntityRideableComponent } | undefined {
	const riding: EntityRidingComponent | undefined = entity.getComponent(
		EntityComponentTypes.Riding,
	);
	if (riding === undefined || !riding.entityRidingOn.isValid) {
		return undefined;
	}
	const rideable: EntityRideableComponent | undefined = riding.entityRidingOn.getComponent(
		EntityComponentTypes.Rideable,
	);
	if (rideable === undefined) {
		return undefined;
	}
	rideable.ejectRider(entity);
	return { rideable, riding };
}
