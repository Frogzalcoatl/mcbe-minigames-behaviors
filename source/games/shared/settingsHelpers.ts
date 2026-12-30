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
import { type GameType, type GameTypeInfo, getGameTypeInfo } from "./gameTypes";

function resetAll(instances: readonly Game[], info: GameTypeInfo): void {
	world.sendMessage(`§6Resetting all ${info.displayName} instances!`);
	for (const game of instances) {
		game.reset();
	}
	world.sendMessage(`§aFinished resetting all ${info.displayName} instances!`);
	return;
}

function resetInstance(viewer: Player, instance: Game | undefined, info: GameTypeInfo): void {
	if (instance === undefined) {
		viewer.sendMessage("§cNo valid instance selected");
	} else {
		world.sendMessage(`§6Resetting ${info.displayName} instance: §e${instance.id}`);
		instance.reset();
		world.sendMessage(`§aFinished resetting: §e${instance.id}`);
	}
}

async function settingsTemplateResetForm(
	viewer: Player,
	type: GameType,
	info: GameTypeInfo,
): Promise<void> {
	const instances = Game.getByType(type);
	const form = new ActionFormData();
	form.title(`§0${info.displayName}`);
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
		resetAll(instances, info);
		return;
	}
	resetInstance(viewer, instances[result.selection - gamesStartingIndex], info);
}

function settingsTemplateResetContainer(viewer: Player, type: GameType, info: GameTypeInfo): void {
	const instances = Game.getByType(type);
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

		const item = new ItemStack(info.iconItemType);
		item.lockMode = ItemLockMode.inventory;
		item.setLore(["", "§r§eClick to reset!"]);
		for (let i = gamesStartingSlot; i < Math.min(54, event.container.size); i++) {
			const game = instances[i - gamesStartingSlot];
			if (game === undefined) {
				continue;
			}
			item.nameTag = `§r${info.colorCode}${game.id}`;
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
			resetAll(instances, info);
			return;
		}
		resetInstance(viewer, instances[event.slot - gamesStartingSlot], info);
	};
	ui.open(viewer, containerSize, "Select an Instance to Reset!");
}

export function settingsTemplateReset(viewer: Player, type: GameType): void {
	const info = getGameTypeInfo(type);
	if (info === undefined) {
		viewer.sendMessage(`§cUnable to get ${type} info`);
		return;
	}
	const preference = getGuiPreference(viewer);
	if (preference === GuiPreference.Container) {
		settingsTemplateResetContainer(viewer, type, info);
	} else {
		settingsTemplateResetForm(viewer, type, info);
	}
}
