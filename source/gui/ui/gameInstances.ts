import { ItemStack, type Player, type VirtualContainerCloseAfterEvent } from "@minecraft/server";
import { ActionFormData } from "@minecraft/server-ui";
import { MinecraftItemTypes } from "@minecraft/vanilla-data";
import { getGameTypeData } from "../../games/shared/gameTypes";
import { Game } from "../../tools/minigames/game";
import {
	ContainerUi,
	type ContainerUiBeforeOpenEvent,
	type ContainerUiItemSelectEvent,
} from "../../tools/ui/containerUi";
import { showFormSafeAction } from "../../tools/ui/showFormSafe";
import { GuiPreference, getGuiPreference } from "../guiPreference";

async function form(player: Player, onClose?: (player: Player) => void): Promise<void> {
	const form = new ActionFormData();
	form.title("§0Game Instances");
	const games: Game[] = [...Game.getAll()];
	for (const game of games) {
		form.button(
			`${game.id}\n${game.players.size} Player${game.players.size !== 1 ? "s" : ""}`,
			getGameTypeData(game.type)?.icon,
		);
	}
	const resp = await showFormSafeAction(form, player);
	if (!player.isValid) {
		return;
	}
	if (resp.selection === undefined) {
		if (onClose !== undefined) {
			onClose(player);
		}
		return;
	}
	const selectedGame = games[resp.selection];
	if (selectedGame === undefined) {
		player.sendMessage(`§cInvalid game at index "${resp.selection}"`);
		return;
	} else {
		selectedGame.join(player);
	}
}

function container(player: Player, onClose?: (player: Player) => void): void {
	const games: Game[] = [...Game.getAll()];
	const ui = new ContainerUi();
	ui.beforeOpen = (event: ContainerUiBeforeOpenEvent): void => {
		const size = Math.min(games.length, 54);
		for (let i = 0; i < size; i++) {
			const game = games[i];
			if (game === undefined) {
				continue;
			}
			const data = getGameTypeData(game.type);
			const item = new ItemStack(data?.iconItemType ?? MinecraftItemTypes.Barrier);
			item.nameTag = `§r${data?.colorCode ?? "§f"}${game.id} §7(${game.players.size} Player${game.players.size !== 1 ? "s" : ""})`;
			item.setLore(["", "§r§7Click to Join!"]);
			event.container.setItem(i, item);
		}
	};
	if (onClose !== undefined) {
		ui.onClose = (event: VirtualContainerCloseAfterEvent): void => {
			onClose(event.player);
		};
	}
	ui.onItemSelection = (event: ContainerUiItemSelectEvent): void => {
		const selectedGame = games[event.slot];
		if (selectedGame !== undefined) {
			ui.onClose = null;
			event.virtualContainer.close(event.player);
			selectedGame.join(event.player);
		}
	};
	ui.open(player, 54, "Game Instances");
}

export function uiGameInstances(player: Player, onClose?: (player: Player) => void): void {
	const guiPreference = getGuiPreference(player);
	if (guiPreference === GuiPreference.Container) {
		container(player, onClose);
	} else {
		form(player, onClose);
	}
}
