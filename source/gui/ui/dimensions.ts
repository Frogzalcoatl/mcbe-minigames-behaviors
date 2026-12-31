import { ItemLockMode, ItemStack, type Player } from "@minecraft/server";
import { ActionFormData } from "@minecraft/server-ui";
import { MinecraftItemTypes } from "@minecraft/vanilla-data";
import { minigames } from "../../config";
import {
	ContainerUi,
	type ContainerUiBeforeOpenEvent,
	type ContainerUiItemSelectEvent,
} from "../../tools/ui/containerUi";
import { showFormSafeAction } from "../../tools/ui/showFormSafe";
import { getDimensionSafe } from "../../tools/world/getDimensionSafe";
import { GuiPreference, getGuiPreference } from "../guiPreference";

async function form(player: Player): Promise<void> {
	const form = new ActionFormData();
	form.title("§0Dimensions");
	// Can't use MinecraftDimensionTypes without type assertion for some reason
	const dimensionIds = [
		"minecraft:nether",
		"minecraft:overworld",
		"minecraft:the_end",
		...minigames.dimensions.getAll(),
	];
	for (const id of dimensionIds) {
		form.button(`${id}\nClick to Warp!`);
	}
	const resp = await showFormSafeAction(form, player);
	if (!player.isValid || resp.selection === undefined) {
		return;
	}
	const selectedId = dimensionIds[resp.selection];
	if (selectedId === undefined) {
		player.sendMessage(`§cUnable to get selected game type at index ${resp.selection}`);
		return;
	}
	const dimension = getDimensionSafe(selectedId);
	if (dimension === undefined) {
		player.sendMessage(`§cDimension ID "${selectedId}§r§c" is invalid`);
		return;
	}
	player.teleport(player.location, { dimension });
}

function container(player: Player): void {
	const ui = new ContainerUi();
	const dimensionIds = [
		"minecraft:nether",
		"minecraft:overworld",
		"minecraft:the_end",
		...minigames.dimensions.getAll(),
	];
	ui.beforeOpen = (event: ContainerUiBeforeOpenEvent): void => {
		const itemCount = Math.min(dimensionIds.length, 54);
		const item = new ItemStack(MinecraftItemTypes.EndPortalFrame);
		item.lockMode = ItemLockMode.inventory;
		item.setLore(["", "§r§7Click to Warp!"]);
		for (let i = 0; i < itemCount; i++) {
			const id = dimensionIds[i];
			if (id === undefined) {
				continue;
			}
			item.nameTag = `§r§e${id.slice(0, 251)}`;
			event.container.setItem(i, item);
		}
	};
	ui.onItemSelection = (event: ContainerUiItemSelectEvent): void => {
		const selectedId = dimensionIds[event.slot];
		if (selectedId === undefined) {
			return;
		}
		event.virtualContainer.close(event.player);
		const dimension = getDimensionSafe(selectedId);
		if (dimension === undefined) {
			event.player.sendMessage(`§cDimension ID "${selectedId}§r§c" is invalid`);
			return;
		}
		player.teleport(player.location, { dimension });
	};
	ui.open(player, 54, "Dimensions");
}

export function uiDimensions(player: Player): void {
	const guiPreference = getGuiPreference(player);
	if (guiPreference === GuiPreference.Container) {
		container(player);
	} else {
		form(player);
	}
}
