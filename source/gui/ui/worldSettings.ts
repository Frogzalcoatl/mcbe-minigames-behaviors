import {
	ItemLockMode,
	ItemStack,
	type Player,
	PlayerPermissionLevel,
	system,
} from "@minecraft/server";
import { ActionFormData, type ActionFormResponse } from "@minecraft/server-ui";
import { MinecraftItemTypes } from "@minecraft/vanilla-data";
import { dummyGameTypeInfo, GameType, getGameTypeInfo } from "../../games/gameTypes";
import {
	ContainerUi,
	type ContainerUiBeforeOpenEvent,
	type ContainerUiItemSelectEvent,
} from "../../tools/containerUi";
import { Game } from "../../tools/game";
import { showFormSafeAction } from "../../tools/shared/showFormSafe";
import { GuiPreference, getGuiPreference } from "../guiPreference";
import { showFormGameType } from "./gameType";

async function form(player: Player): Promise<void> {
	if (player.playerPermissionLevel !== PlayerPermissionLevel.Operator) {
		player.sendMessage(`§cOnly operators can view this menu`);
		return;
	}
	const form = new ActionFormData();
	form.title("§0Settings");
	const gameTypes = Object.values(GameType);
	for (const type of gameTypes) {
		const info = getGameTypeInfo(type) ?? dummyGameTypeInfo(type);
		const playerCount = Game.playerCountByType(type);
		form.button(
			`${info.displayName}§r\n${playerCount} Player${playerCount !== 1 ? "s" : ""}`,
			info.icon,
		);
	}
	const resp: ActionFormResponse = await showFormSafeAction(form, player);
	if (!player.isValid || resp.selection === undefined) {
		return;
	}
	const selectedType: GameType | undefined = gameTypes[resp.selection];
	if (selectedType !== undefined) {
		system.run(() => {
			showFormGameType(player, selectedType);
		});
	}
}

function container(player: Player): void {
	const ui = new ContainerUi();
	const gameTypes = Object.values(GameType);
	ui.beforeOpen = function beforeOpen(event: ContainerUiBeforeOpenEvent): void {
		for (let i = 0; i < Math.min(54, gameTypes.length); i++) {
			const type = gameTypes[i];
			if (type === undefined) {
				continue;
			}
			const info = getGameTypeInfo(type) ?? dummyGameTypeInfo(type);
			const playerCount = Game.playerCountByType(type);
			const item = new ItemStack(info.iconItemType ?? MinecraftItemTypes.Barrier);
			item.nameTag = `§r§3${info.displayName}§r §7(${playerCount} Player${playerCount !== 1 ? "s" : ""})`;
			item.setLore(["", "§r§7Click to view Settings!"]);
			item.lockMode = ItemLockMode.inventory;
			event.container.setItem(i, item);
		}
	};
	ui.onItemSelection = function onItemSelection(event: ContainerUiItemSelectEvent): void {
		const selectedType = gameTypes[event.slot];
		if (selectedType !== undefined) {
			showFormGameType(player, selectedType);
		}
	};
	ui.open(
		player,
		Math.min(54, Math.max(9, Math.ceil(gameTypes.length / 9) * 9)),
		"World Settings",
	);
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
