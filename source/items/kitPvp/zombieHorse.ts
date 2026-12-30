import {
	type Entity,
	EntityComponentTypes,
	type EntityInventoryComponent,
	ItemStack,
	type ItemUseAfterEvent,
	system,
} from "@minecraft/server";
import { MinecraftEntityTypes, MinecraftItemTypes } from "@minecraft/vanilla-data";
import { minigames } from "../../config";
import { isEntityValid } from "../../tools/core/entityState";

const typeId: string = MinecraftItemTypes.ZombieHorseSpawnEgg;
const nameTag: string = "§r§dZombie Horse §7(Use)";
const horseRideDurationTicks: number = 20 * 8;

// 15 second cooldown
minigames.items.events.registerItemUse(typeId, nameTag, 300, (event: ItemUseAfterEvent): void => {
	const entity: Entity | undefined = minigames.temporaryMounts.spawn(
		MinecraftEntityTypes.ZombieHorse,
		event.source,
		horseRideDurationTicks,
	);
	if (entity === undefined) {
		return;
	}
	system.runTimeout(() => {
		// Must wait one tick for inventory to exist
		if (!isEntityValid(entity)) {
			return;
		}
		entity.extinguishFire();
		const inventory: EntityInventoryComponent | undefined = entity.getComponent(
			EntityComponentTypes.Inventory,
		);
		if (inventory !== undefined) {
			inventory.container.setItem(0, new ItemStack(MinecraftItemTypes.Saddle));
			inventory.container.setItem(1, new ItemStack(MinecraftItemTypes.NetheriteHorseArmor));
		}
	}, 1);
});

export function itemZombieHorse(): ItemStack {
	const item = new ItemStack(typeId);
	item.nameTag = nameTag;
	return item;
}
