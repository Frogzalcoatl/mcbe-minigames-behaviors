import { ItemLockMode, ItemStack, type Player } from "@minecraft/server";
import { ActionFormData, type ActionFormResponse } from "@minecraft/server-ui";
import { MinecraftItemTypes } from "@minecraft/vanilla-data";
import {
	GameType,
	type GameTypeInfo,
	gameTypeDummyInfo,
	gameTypeGetInfo,
	gameTypesArrFilterPublicity,
	queueGame,
} from "../../games/gameTypes";
import {
	ContainerUi,
	type ContainerUiItemSelectEvent,
	type ContainerUiOpenEvent,
} from "../../tools/containerUi";
import { Game } from "../../tools/game";
import { showFormSafeAction } from "../../tools/shared/showFormSafe";
import { GuiPreference, getGuiPreference } from "../guiPreference";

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

const containerUi = new ContainerUi();

const gameTypeSlots = new Map<number, GameType>([
	[11, GameType.MainHub],
	[13, GameType.KitPvpHub],
	[15, GameType.Duels],
]);

containerUi.beforeOpen = function beforeOpen(event: ContainerUiOpenEvent): void {
	event.player.playSound("random.pop", { pitch: 0.5, volume: 0.5 });
	for (const [slot, gameType] of gameTypeSlots) {
		const info = gameTypeGetInfo(gameType);
		const item = new ItemStack(info?.iconItemType ?? MinecraftItemTypes.IronSword);
		item.nameTag = `§r${info?.displayName ?? gameType}`;
		item.lockMode = ItemLockMode.inventory;
		event.container.setItem(slot, item);
	}
};

containerUi.onItemSelection = function onItemSelection(event: ContainerUiItemSelectEvent): void {
	const selectedType = gameTypeSlots.get(event.slot);
	if (selectedType === undefined) {
		event.player.sendMessage(`§cUnable to queue game`);
	} else {
		queueGame(selectedType, event.player);
	}
	event.virtualContainer.close();
};

export function uiTeleporter(player: Player): void {
	const preference = getGuiPreference(player);
	if (preference === GuiPreference.Container) {
		containerUi.open(player, 27, "Teleporter");
	} else {
		form(player);
	}
}
