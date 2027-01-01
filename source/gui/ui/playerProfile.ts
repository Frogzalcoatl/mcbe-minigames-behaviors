import {
	ItemLockMode,
	type Player,
	system,
	type VirtualContainerCloseAfterEvent,
} from "@minecraft/server";
import { ActionFormData, type ActionFormResponse } from "@minecraft/server-ui";
import { gameTypeItemIcon } from "../../games/shared/gameTypes";
import { Game } from "../../tools/minigames/game";
import {
	ContainerUi,
	type ContainerUiBeforeOpenEvent,
	type ContainerUiItemSelectEvent,
} from "../../tools/ui/containerUi";
import { showFormSafeAction } from "../../tools/ui/showFormSafe";
import { GuiPreference, getGuiPreference } from "../guiPreference";
import { uiAllProfiles } from "./allProfiles";

async function form(
	viewer: Player,
	playerToView: Player,
	allProfilesOnCancel: boolean,
): Promise<void> {
	const form = new ActionFormData();
	form.title(`§0${playerToView.name}`);
	let game = Game.findPlayer(playerToView.id);
	let currentButtonIndex = 0;
	let joinButtonIndex: number | undefined;
	if (viewer.id !== playerToView.id && game !== undefined) {
		form.button(`>> Join <<\nCurrently On: ${game.id}`);
		joinButtonIndex = currentButtonIndex;
		currentButtonIndex++;
	}
	const resp: ActionFormResponse = await showFormSafeAction(form, viewer);
	if (!(viewer.isValid && playerToView.isValid)) {
		return;
	}
	if (resp.selection === undefined) {
		if (allProfilesOnCancel) {
			system.run(() => {
				uiAllProfiles(viewer, false);
			});
		}
	} else if (resp.selection === joinButtonIndex) {
		game = Game.findPlayer(playerToView.id);
		if (game !== undefined) {
			game.join(viewer);
		}
	}
}

function container(viewer: Player, playerToView: Player, allProfilesOnCancel: boolean): void {
	const ui = new ContainerUi();
	const containerSize = 27;
	let joinSlot: number | undefined;
	ui.beforeOpen = function beforeOpen(event: ContainerUiBeforeOpenEvent): void {
		const game = Game.findPlayer(playerToView.id);
		if (game === undefined || viewer.id === playerToView.id) {
			return;
		}
		const joinItem = gameTypeItemIcon(game.type);
		joinItem.lockMode = ItemLockMode.inventory;
		joinItem.nameTag = `§r§dPlaying: ${joinItem.nameTag} §7(${game.players.size} Player${game.players.size !== 1 ? "s" : ""})`;
		joinItem.setLore(["", "§r§aClick to join!"]);
		joinSlot = Math.floor(containerSize / 2);
		event.container.setItem(joinSlot, joinItem);
	};
	ui.onClose = function onClose(event: VirtualContainerCloseAfterEvent): void {
		if (allProfilesOnCancel && event.player.isValid) {
			uiAllProfiles(viewer, false);
		}
	};
	ui.onItemSelection = function onItemSelection(event: ContainerUiItemSelectEvent): void {
		if (joinSlot !== undefined && event.slot === joinSlot) {
			ui.onClose = null;
			event.virtualContainer.close(event.player);
			const game = Game.findPlayer(playerToView.id);
			if (game !== undefined) {
				game.join(viewer);
			}
		}
	};
	ui.open(viewer, containerSize, playerToView.name);
}

export function uiPlayerProfile(
	viewer: Player,
	playerToView: Player,
	allProfilesOnCancel: boolean,
): void {
	if (!allProfilesOnCancel) {
		viewer.playSound("random.pop", { pitch: 0.5, volume: 0.5 });
	}
	const preference = getGuiPreference(viewer);
	if (preference === GuiPreference.Container) {
		container(viewer, playerToView, allProfilesOnCancel);
	} else {
		form(viewer, playerToView, allProfilesOnCancel);
	}
}
