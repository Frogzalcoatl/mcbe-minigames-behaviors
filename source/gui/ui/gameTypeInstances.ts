import {
	ItemLockMode,
	ItemStack,
	type Player,
	system,
	type VirtualContainerCloseAfterEvent,
} from "@minecraft/server";
import { ActionFormData } from "@minecraft/server-ui";
import { dummyGameTypeData, type GameType, getGameTypeData } from "../../games/shared/gameTypes";
import {
	Game,
	GameJoinResult,
	GameState,
	gameStateFormatted,
	gameStateToString,
} from "../../tools/minigames/game";
import {
	ContainerUi,
	type ContainerUiBeforeOpenEvent,
	type ContainerUiItemSelectEvent,
} from "../../tools/ui/containerUi";
import { showFormSafeAction } from "../../tools/ui/showFormSafe";
import { GuiPreference, getGuiPreference } from "../guiPreference";

async function form(
	player: Player,
	type: GameType,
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

function container(player: Player, type: GameType, onClose?: (player: Player) => void): void {
	const data = getGameTypeData(type) ?? dummyGameTypeData(type);
	const games = Game.getType(type);
	const ui = new ContainerUi();
	const containerSize = Math.min(54, Math.max(9, Math.ceil(games.length / 9) * 9));
	ui.beforeOpen = function beforeOpen(event: ContainerUiBeforeOpenEvent): void {
		const item = new ItemStack(data.iconItemType);
		item.lockMode = ItemLockMode.inventory;
		for (let i = 0; i < Math.min(games.length, event.container.size); i++) {
			const game = games[i];
			item.nameTag = `§r${data.colorCode}${game?.id ?? "§cUnknown Instance"} §7(${game?.players.size ?? 0} Player${game?.players.size !== 1 ? "s" : ""})`;
			const lore: string[] = [
				`§r§7State: ${gameStateFormatted(game?.state ?? GameState.Inactive)}`,
				"",
			];
			const canJoinResult = game?.canJoin(player);
			if (canJoinResult === GameJoinResult.Success) {
				lore.push("§r§7Click to Join!");
			} else if (canJoinResult === GameJoinResult.Spectate) {
				lore.push("§r§7Click to Spectate!");
			} else {
				lore.push("");
			}
			item.setLore(lore);
			event.container.setItem(i, item);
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
	type: GameType,
	onClose?: (player: Player) => void,
): void {
	const preference = getGuiPreference(player);
	if (preference === GuiPreference.Container) {
		container(player, type, onClose);
	} else {
		form(player, type, onClose);
	}
}
