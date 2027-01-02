import {
	ItemLockMode,
	ItemStack,
	type Player,
	system,
	type VirtualContainerCloseAfterEvent,
	world,
} from "@minecraft/server";
import { ActionFormData } from "@minecraft/server-ui";
import { MinecraftItemTypes } from "@minecraft/vanilla-data";
import { GuiPreference, getGuiPreference } from "../../gui/guiPreference";
import { uiGameType } from "../../gui/ui/gameType";
import { Game } from "../../tools/minigames/game";
import {
	ContainerUi,
	type ContainerUiBeforeOpenEvent,
	type ContainerUiItemSelectEvent,
} from "../../tools/ui/containerUi";
import { showFormSafeAction } from "../../tools/ui/showFormSafe";
import { type GameType, type GameTypeData, getGameTypeData } from "./gameTypes";

function resetAll(viewer: Player, instances: readonly Game[], data: GameTypeData): void {
	world.sendMessage(`§e${viewer.name}: §6Resetting all ${data.displayName} instances!`);
	for (const game of instances) {
		game.reset(true);
	}
	return;
}

function resetInstance(viewer: Player, instance: Game | undefined, data: GameTypeData): void {
	if (instance === undefined) {
		viewer.sendMessage("§cNo valid instance selected");
	} else {
		world.sendMessage(
			`§e${viewer.name}: §6Resetting ${data.displayName} instance "${instance.id}"`,
		);
		instance.reset(true);
	}
}

async function settingsTemplateResetForm(
	viewer: Player,
	type: GameType,
	data: GameTypeData,
): Promise<void> {
	const instances = Game.getType(type);
	const form = new ActionFormData();
	form.title(`§0${data.displayName}`);
	form.body("Select an instance to reset");
	form.button("Back");
	const backButtonIndex = 0;
	form.divider();
	const allIndex = 1;
	form.button("Select All");
	const gamesStartingIndex = 2;
	for (const game of instances) {
		form.button(`${game.id}§r\nClick to reset!`);
	}
	const result = await showFormSafeAction(form, viewer);
	if (result.selection === undefined || result.selection === backButtonIndex) {
		system.run(() => {
			uiGameType(viewer, type);
		});
		return;
	}
	if (result.selection === allIndex) {
		resetAll(viewer, instances, data);
		return;
	}
	resetInstance(viewer, instances[result.selection - gamesStartingIndex], data);
}

function settingsTemplateResetContainer(viewer: Player, type: GameType, data: GameTypeData): void {
	const instances = Game.getType(type);
	const ui = new ContainerUi();
	const selectAllSlot = 0;
	const gamesStartingSlot = 1;
	const containerSize = Math.min(54, Math.max(9, Math.ceil((instances.length + 1) / 9) * 9));
	ui.beforeOpen = function beforeOpen(event: ContainerUiBeforeOpenEvent): void {
		const selectAll = new ItemStack(MinecraftItemTypes.Hopper);
		selectAll.lockMode = ItemLockMode.inventory;
		selectAll.nameTag = "§r§6Select All";
		selectAll.setLore(["", "§r§eClick to reset all instances!"]);
		event.container.setItem(selectAllSlot, selectAll);

		const item = new ItemStack(data.iconItemType);
		item.lockMode = ItemLockMode.inventory;
		item.setLore(["", "§r§eClick to reset!"]);
		for (let i = gamesStartingSlot; i < Math.min(54, event.container.size); i++) {
			const game = instances[i - gamesStartingSlot];
			if (game === undefined) {
				continue;
			}
			item.nameTag = `§r${data.colorCode}${game.id}`;
			event.container.setItem(i, item);
		}
	};
	ui.onClose = function onClose(event: VirtualContainerCloseAfterEvent): void {
		uiGameType(event.player, type);
	};
	ui.onItemSelection = function onItemSelection(event: ContainerUiItemSelectEvent): void {
		ui.onClose = null;
		event.virtualContainer.close(event.player);
		if (event.slot === selectAllSlot) {
			resetAll(viewer, instances, data);
			return;
		}
		resetInstance(viewer, instances[event.slot - gamesStartingSlot], data);
	};
	ui.open(viewer, containerSize, "Select an Instance to Reset!");
}

export function settingsTemplateReset(viewer: Player, type: GameType): void {
	const data = getGameTypeData(type);
	if (data === undefined) {
		viewer.sendMessage(`§cUnable to get ${type} data`);
		return;
	}
	const preference = getGuiPreference(viewer);
	if (preference === GuiPreference.Container) {
		settingsTemplateResetContainer(viewer, type, data);
	} else {
		settingsTemplateResetForm(viewer, type, data);
	}
}
