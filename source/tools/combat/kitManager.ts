import {
	type Entity,
	EntityComponentTypes,
	type EntityDieAfterEvent,
	type EntityEquippableComponent,
	type EntityInventoryComponent,
	EquipmentSlot,
	type ItemLockMode,
	type ItemStack,
	type PlayerLeaveAfterEvent,
	world,
} from "@minecraft/server";
import { MinecraftEntityTypes } from "@minecraft/vanilla-data";
import { applyEnchant, setDurability } from "../items/componentUtils";

export type KitInventory = { item: ItemStack; slot: number }[];

export interface Kit {
	boots?: ItemStack;
	chestplate?: ItemStack;
	helmet?: ItemStack;
	icon?: string;
	iconItemType?: string;
	inventory: KitInventory;
	leggings?: ItemStack;
	name: string;
	offhand?: ItemStack;
	onDeath?: (deadKit: Kit, dead: Entity, killer?: Entity) => void;
	onKill?: (killerKit: Kit, killer: Entity, dead?: Entity) => void;
}

export class KitManager {
	readonly #entityKits: Map<string, Kit>;
	#isInitialized: boolean;

	public constructor() {
		this.#entityKits = new Map<string, Kit>();
		this.#isInitialized = false;
	}

	public hasEntity(entity: Entity | string): boolean {
		const id = typeof entity === "string" ? entity : entity.id;
		return this.#entityKits.has(id);
	}

	public untrackEntity(entity: Entity | string): void {
		const id = typeof entity === "string" ? entity : entity.id;
		this.#entityKits.delete(id);
	}

	public getEntityKit(entity: Entity | string): Kit | undefined {
		const id = typeof entity === "string" ? entity : entity.id;
		return this.#entityKits.get(id);
	}

	public applyKit(entity: Entity, kit: Kit): void {
		this.#entityKits.set(entity.id, kit);
		const equippable: EntityEquippableComponent | undefined = entity.getComponent(
			EntityComponentTypes.Equippable,
		);
		const inventory: EntityInventoryComponent | undefined = entity.getComponent(
			EntityComponentTypes.Inventory,
		);
		if (equippable !== undefined) {
			equippable.setEquipment(EquipmentSlot.Head, kit.helmet);
			equippable.setEquipment(EquipmentSlot.Chest, kit.chestplate);
			equippable.setEquipment(EquipmentSlot.Legs, kit.leggings);
			equippable.setEquipment(EquipmentSlot.Feet, kit.boots);
			equippable.setEquipment(EquipmentSlot.Offhand, kit.offhand);
		}
		if (inventory !== undefined) {
			inventory.container.clearAll();
			for (const entry of kit.inventory) {
				if (inventory.container.size > entry.slot) {
					inventory.container.setItem(entry.slot, entry.item);
				}
			}
		}
	}

	public handleDeath(deadEntity: Entity | null, killer: Entity | null): void {
		if (deadEntity?.isValid) {
			const kit: Kit | undefined = this.#entityKits.get(deadEntity.id);
			if (kit?.onDeath) {
				kit.onDeath(kit, deadEntity, killer ?? undefined);
			}
		}
		if (killer?.isValid) {
			const kit: Kit | undefined = this.#entityKits.get(killer.id);
			if (kit?.onKill) {
				kit.onKill(kit, killer, deadEntity ?? undefined);
			}
		}
	}

	#entityDie = (event: EntityDieAfterEvent): void => {
		if (event.deadEntity.typeId !== MinecraftEntityTypes.Player) {
			// Non-player entities do not respawn
			this.#entityKits.delete(event.deadEntity.id);
		}
	};

	#playerLeave = (event: PlayerLeaveAfterEvent): void => {
		this.#entityKits.delete(event.playerId);
	};

	public init(): void {
		if (!this.#isInitialized) {
			world.afterEvents.entityDie.subscribe(this.#entityDie);
			world.afterEvents.playerLeave.subscribe(this.#playerLeave);
			this.#isInitialized = true;
		}
	}

	public shutdown(): void {
		if (this.#isInitialized) {
			world.afterEvents.entityDie.unsubscribe(this.#entityDie);
			world.afterEvents.playerLeave.unsubscribe(this.#playerLeave);
			this.#entityKits.clear();
			this.#isInitialized = false;
		}
	}
}

// Helper funcs
export function kitArmorEnchant(kit: Kit, id: string, level = 1): void {
	if (kit.helmet) {
		applyEnchant(kit.helmet, id, level);
	}
	if (kit.chestplate) {
		applyEnchant(kit.chestplate, id, level);
	}
	if (kit.leggings) {
		applyEnchant(kit.leggings, id, level);
	}
	if (kit.boots) {
		applyEnchant(kit.boots, id, level);
	}
}

export function kitArmorDurability(kit: Kit, value: number | "unbreakable"): void {
	if (kit.helmet) {
		setDurability(kit.helmet, value);
	}
	if (kit.chestplate) {
		setDurability(kit.chestplate, value);
	}
	if (kit.leggings) {
		setDurability(kit.leggings, value);
	}
	if (kit.boots) {
		setDurability(kit.boots, value);
	}
}

export function kitArmorLockMode(kit: Kit, mode: ItemLockMode): void {
	if (kit.helmet) {
		kit.helmet.lockMode = mode;
	}
	if (kit.chestplate) {
		kit.chestplate.lockMode = mode;
	}
	if (kit.leggings) {
		kit.leggings.lockMode = mode;
	}
	if (kit.boots) {
		kit.boots.lockMode = mode;
	}
}

export function kitInventoryLockMode(kit: Kit, mode: ItemLockMode): void {
	for (const entry of kit.inventory) {
		entry.item.lockMode = mode;
	}
}
