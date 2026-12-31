import {
	EntityComponentTypes,
	type EntityEquippableComponent,
	type EntityHitEntityAfterEvent,
	EquipmentSlot,
	ItemStack,
	world,
} from "@minecraft/server";
import { MinecraftItemTypes } from "@minecraft/vanilla-data";

const typeId: string = MinecraftItemTypes.BlazeRod;
const nameTag: string = "§r§eFire Stick";

world.afterEvents.entityHitEntity.subscribe((event: EntityHitEntityAfterEvent) => {
	if (!(event.damagingEntity.isValid && event.hitEntity.isValid)) {
		return;
	}
	const equippable: EntityEquippableComponent | undefined = event.damagingEntity.getComponent(
		EntityComponentTypes.Equippable,
	);
	if (equippable === undefined) {
		return;
	}
	const mainhandItem: ItemStack | undefined = equippable.getEquipment(EquipmentSlot.Mainhand);
	if (mainhandItem === undefined) {
		return;
	}
	if (mainhandItem.typeId === typeId && mainhandItem.nameTag === nameTag) {
		event.hitEntity.setOnFire(10, false);
	}
});

export function itemFireStick(): ItemStack {
	const item = new ItemStack(typeId);
	item.nameTag = nameTag;
	return item;
}
