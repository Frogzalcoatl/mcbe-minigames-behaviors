import { EntityComponentTypes, EquipmentSlot, type Player } from "@minecraft/server";
import { minigames } from "../..";
import { kitSelectionForm } from "../../tools/kits/form";
import type { Kit } from "../../tools/kits/manager";

export async function selectKit(player: Player, kits: Kit[]): Promise<void> {
	player.playSound("random.pop", { pitch: 0.5 });
	const kit: Kit | undefined = await kitSelectionForm(kits, player);
	if (kit !== undefined) {
		const inventory = player.getComponent(EntityComponentTypes.Inventory);
		if (inventory !== undefined) {
			inventory.container.clearAll();
		}
		const equippable = player.getComponent(EntityComponentTypes.Equippable);
		if (equippable !== undefined) {
			equippable.setEquipment(EquipmentSlot.Head);
			equippable.setEquipment(EquipmentSlot.Chest);
			equippable.setEquipment(EquipmentSlot.Legs);
			equippable.setEquipment(EquipmentSlot.Feet);
			equippable.setEquipment(EquipmentSlot.Offhand);
		}
		minigames.kits.set(player, kit);
		player.sendMessage(`Selected Kit: ${kit.name}`);
	}
}
