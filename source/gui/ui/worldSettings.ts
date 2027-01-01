import {
	ItemLockMode,
	ItemStack,
	type Player,
	PlayerPermissionLevel,
	system,
	type VirtualContainerCloseAfterEvent,
} from "@minecraft/server";
import { ActionFormData, type ActionFormResponse } from "@minecraft/server-ui";
import { MinecraftItemTypes } from "@minecraft/vanilla-data";
import { frogland } from "../../config";
import { dummyGameTypeInfo, GameType, getGameTypeInfo } from "../../games/shared/gameTypes";
import {
	ContainerUi,
	type ContainerUiBeforeOpenEvent,
	type ContainerUiItemSelectEvent,
} from "../../tools/ui/containerUi";
import { showFormSafeAction } from "../../tools/ui/showFormSafe";
import { GuiPreference, getGuiPreference } from "../guiPreference";
import { uiDimensions } from "./dimensions";
import { uiGameInstances } from "./gameInstances";
import { uiGameType } from "./gameType";
import { uiResetAllGames } from "./resetAllGames";

function openThisOnClose(player: Player): void {
	uiWorldSettings(player);
}

async function form(player: Player): Promise<void> {
	if (player.playerPermissionLevel !== PlayerPermissionLevel.Operator) {
		player.sendMessage(`§cOnly operators can view this menu`);
		return;
	}
	const form = new ActionFormData();
	form.title("§0Settings");
	form.button("Game Instances", "textures/items/paper.png");
	const gameInstancesIndex = 0;
	form.button("Reset all Games", "textures/items/hopper.png");
	const resetGamesIndex = 1;
	form.button("Dimensions", "textures/blocks/endframe_top.png");
	const dimensionIndex = 2;
	form.button("Ticking Area Info", "textures/items/clock_item.png");
	const tickingAreaIndex = 3;
	const gameTypesStartingIndex = 4;
	const gameTypes = Object.values(GameType);
	for (const type of gameTypes) {
		const info = getGameTypeInfo(type) ?? dummyGameTypeInfo(type);
		const playerCount = info.getPlayerCount();
		form.button(
			`${info.displayName}§r\n${playerCount} Player${playerCount !== 1 ? "s" : ""}`,
			info.icon,
		);
	}
	const resp: ActionFormResponse = await showFormSafeAction(form, player);
	if (!player.isValid || resp.selection === undefined) {
		return;
	}
	switch (resp.selection) {
		case gameInstancesIndex:
			uiGameInstances(player, openThisOnClose);
			break;
		case resetGamesIndex:
			uiResetAllGames(player, openThisOnClose);
			break;
		case dimensionIndex:
			uiDimensions(player, openThisOnClose);
			break;
		case tickingAreaIndex:
			player.sendMessage(frogland.tickingAreas.debugInfo());
			break;
		default: {
			const selectedType: GameType | undefined =
				gameTypes[resp.selection - gameTypesStartingIndex];
			if (selectedType !== undefined) {
				system.run(() => {
					uiGameType(player, selectedType);
				});
			}
		}
	}
}

function container(player: Player): void {
	const ui = new ContainerUi();
	const gameTypes = Object.values(GameType);
	const gameTypePadding = 18;
	const gameInstancesIndex = 0;
	const resetGamesIndex = 1;
	const dimensionsIndex = 2;
	const tickingAreaIndex = 3;
	ui.beforeOpen = function beforeOpen(event: ContainerUiBeforeOpenEvent): void {
		const gameInstancesItem = new ItemStack(MinecraftItemTypes.Paper);
		gameInstancesItem.lockMode = ItemLockMode.inventory;
		gameInstancesItem.nameTag = "§r§aGame Instances";
		gameInstancesItem.setLore(["", "§r§7Click to View!"]);
		event.container.setItem(gameInstancesIndex, gameInstancesItem);

		const resetGamesItem = new ItemStack(MinecraftItemTypes.Hopper);
		resetGamesItem.lockMode = ItemLockMode.inventory;
		resetGamesItem.nameTag = "§r§cReset all Games";
		resetGamesItem.setLore(["", "§r§7Click to Run!"]);
		event.container.setItem(resetGamesIndex, resetGamesItem);

		const dimensionsItem = new ItemStack(MinecraftItemTypes.EndPortalFrame);
		dimensionsItem.lockMode = ItemLockMode.inventory;
		dimensionsItem.nameTag = "§r§dDimensions";
		dimensionsItem.setLore(["", "§r§7Click to View!"]);
		event.container.setItem(dimensionsIndex, dimensionsItem);

		const tickingAreaItem = new ItemStack(MinecraftItemTypes.Clock);
		tickingAreaItem.lockMode = ItemLockMode.inventory;
		tickingAreaItem.nameTag = "§r§eTicking Areas";
		event.container.setItem(tickingAreaIndex, tickingAreaItem);

		for (let i = gameTypePadding; i < 54; i++) {
			const type = gameTypes[i - gameTypePadding];
			if (type === undefined) {
				continue;
			}
			const info = getGameTypeInfo(type) ?? dummyGameTypeInfo(type);
			const playerCount = info.getPlayerCount();
			const item = new ItemStack(info.iconItemType);
			item.lockMode = ItemLockMode.inventory;
			item.nameTag = `§r${info.colorCode}${info.displayName}§r §7(${playerCount} Player${playerCount !== 1 ? "s" : ""})`;
			item.setLore(["", "§r§7Click to view Settings!"]);
			event.container.setItem(i, item);
		}
	};
	ui.onItemSelection = function onItemSelection(event: ContainerUiItemSelectEvent): void {
		switch (event.slot) {
			case gameInstancesIndex:
				uiGameInstances(player, openThisOnClose);
				break;
			case resetGamesIndex:
				uiResetAllGames(player, openThisOnClose);
				break;
			case dimensionsIndex:
				uiDimensions(player, openThisOnClose);
				break;
			default: {
				const selectedType = gameTypes[event.slot - gameTypePadding];
				if (selectedType !== undefined) {
					uiGameType(player, selectedType);
				}
			}
		}
	};
	ui.onClose = (_event: VirtualContainerCloseAfterEvent): void => {
		system.clearRun(intervalId);
	};
	ui.open(player, 54, "World Settings");
	const intervalId = system.runInterval(() => {
		const info = frogland.tickingAreas.debugInfo().split("\n");
		for (let i = 0; i < info.length; i++) {
			info[i] = `§r${info[i]}`;
		}
		info.unshift("");
		for (const v of ui.getViewers()) {
			const item = v.container.getItem(tickingAreaIndex);
			if (item === undefined) {
				continue;
			}
			item.setLore(info);
			v.container.setItem(tickingAreaIndex, item);
		}
	}, 5);
}

export function uiWorldSettings(player: Player): void {
	if (player.playerPermissionLevel !== PlayerPermissionLevel.Operator) {
		player.sendMessage("§cOnly operators can view the world settings ui");
		return;
	}
	const preference = getGuiPreference(player);
	if (preference === GuiPreference.Container) {
		container(player);
	} else {
		form(player);
	}
}
