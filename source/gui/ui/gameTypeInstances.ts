import {
	ItemLockMode,
	ItemStack,
	type Player,
	system,
	type VirtualContainerCloseAfterEvent,
} from "@minecraft/server";
import { ActionFormData } from "@minecraft/server-ui";
import {
	dummyGameTypeData,
	gameInstanceItemIcon,
	getGameTypeData,
} from "../../games/shared/gameTypes";
import { Game, gameStateToString } from "../../tools/minigames/game";
import {
	ContainerUi,
	type ContainerUiBeforeOpenEvent,
	type ContainerUiItemSelectEvent,
} from "../../tools/ui/containerUi";
import { showFormSafeAction } from "../../tools/ui/showFormSafe";
import { GuiPreference, getGuiPreference } from "../guiPreference";

async function form(
	player: Player,
	type: string,
	onClose?: (player: Player) => void,
): Promise<void> {
	const form = new ActionFormData();
	const data = getGameTypeData(type) ?? dummyGameTypeData(type);
	form.title(`§0${data.displayName}`);
	form.button("Back");
	form.divider();
	const games = Game.getType(type);
	for (const game of games) {
		const players = game.players.size;
		form.button(
			`${game.id}§r - ${gameStateToString(game.state)}\n${players} Player${players !== 1 ? "s" : ""}`,
			data.icon,
		);
	}
	const resp = await showFormSafeAction(form, player);
	if (!player.isValid) {
		return;
	}
	if (resp.selection === undefined || resp.selection === 0) {
		if (onClose !== undefined) {
			system.run(() => {
				onClose(player);
			});
		}
		return;
	}
	const selectedGame = games[resp.selection - 1];
	if (selectedGame === undefined) {
		player.sendMessage(`§cNo valid game at index: ${resp.selection - 1}`);
		return;
	}
	selectedGame.join(player);
}

function container(player: Player, type: string, onClose?: (player: Player) => void): void {
	const data = getGameTypeData(type) ?? dummyGameTypeData(type);
	const games = Game.getType(type);
	const ui = new ContainerUi();
	const containerSize = Math.min(54, Math.max(9, Math.ceil(games.length / 9) * 9));
	ui.beforeOpen = function beforeOpen(event: ContainerUiBeforeOpenEvent): void {
		const item = new ItemStack(data.iconItemType);
		item.lockMode = ItemLockMode.inventory;
		for (let i = 0; i < Math.min(games.length, event.container.size); i++) {
			const game = games[i];
			if (game === undefined) {
				continue;
			}
			event.container.setItem(i, gameInstanceItemIcon(game, event.player));
		}
	};
	if (onClose !== undefined) {
		ui.onClose = function onCloseUi(event: VirtualContainerCloseAfterEvent): void {
			onClose(event.player);
		};
	}
	ui.onItemSelection = function onItemSelection(event: ContainerUiItemSelectEvent): void {
		ui.onClose = null;
		event.virtualContainer.close(event.player);
		const selectedGame = games[event.slot];
		if (selectedGame === undefined) {
			player.sendMessage("§cInvalid game selected. Please try again.");
		} else {
			selectedGame.join(event.player);
		}
	};
	ui.open(player, containerSize, data.displayName);
}

export function uiGameTypeInstances(
	player: Player,
	type: string,
	onClose?: (player: Player) => void,
): void {
	const preference = getGuiPreference(player);
	if (preference === GuiPreference.Container) {
		container(player, type, onClose);
	} else {
		form(player, type, onClose);
	}
}
