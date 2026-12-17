import { ItemLockMode, ItemStack, type Player, system } from "@minecraft/server";
import { ActionFormData, type ActionFormResponse } from "@minecraft/server-ui";
import { MinecraftItemTypes } from "@minecraft/vanilla-data";
import {
	type GameType,
	type GameTypeInfo,
	gameTypeDummyInfo,
	gameTypeGetInfo,
	gameTypesArrFilterPublicity,
	queueGame,
} from "../games/gameTypes";
import { Game } from "../tools/game";
import { showFormSafeAction } from "../tools/shared/showFormSafe";
import { ContainerUi, type ContainerUiEvent } from "../tools/ui/container";
import { DualUi } from "../tools/ui/dualUi";

async function form(player: Player): Promise<void> {
	player.playSound("random.pop", { pitch: 0.5, volume: 0.5 });
	const form = new ActionFormData();
	form.title("§0Teleporter");
	const gameTypes = gameTypesArrFilterPublicity(true);
	for (const type of gameTypes) {
		const info: GameTypeInfo | undefined = gameTypeGetInfo(type) ?? gameTypeDummyInfo(type);
		const playerCount: number = Game.playerCountByType(type);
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
	if (selectedType === undefined) {
		player.sendMessage(`§cUnable to get selected game type at index ${resp.selection}`);
		return;
	}
	queueGame(selectedType, player);
}

system.runTimeout(() => {
	uiTeleporter.containerUi = new ContainerUi(27, "Teleporter");
	const ui = uiTeleporter.containerUi;
	const gameTypes = gameTypesArrFilterPublicity(true);
	const defaultItem = new ItemStack(MinecraftItemTypes.IronSword);
	defaultItem.lockMode = ItemLockMode.inventory;
	const startingIndex = Math.floor(ui.size / 2) - Math.floor(gameTypes.length / 2);
	for (let i = 0; i < gameTypes.length; i++) {
		const type = gameTypes[i];
		if (type === undefined) {
			continue;
		}
		const info = gameTypeGetInfo(type);
		if (info === undefined || info.itemIcon === undefined) {
			defaultItem.nameTag = `§r${info?.displayName ?? type}`;
			ui.items.push({ item: defaultItem, slot: i + startingIndex });
			continue;
		}
		info.itemIcon.lockMode = ItemLockMode.inventory;
		ui.items.push({ item: info.itemIcon, slot: i + startingIndex });
	}
	uiTeleporter.containerUi.onOpen = (player: Player): void => {
		player.playSound("random.pop", { pitch: 0.5, volume: 0.5 });
	};
	uiTeleporter.containerUi.onItemSelection = (event: ContainerUiEvent): void => {
		event.shouldClose = true;
		const selectedType = gameTypes[event.slot - startingIndex];
		if (selectedType === undefined) {
			event.player.sendMessage(`§cUnable to queue game`);
		} else {
			queueGame(selectedType, event.player);
		}
	};
}, 1);

export const uiTeleporter = new DualUi(form);
