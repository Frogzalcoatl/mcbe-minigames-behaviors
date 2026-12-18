import type { Player } from "@minecraft/server";
import { ActionFormData, type ActionFormResponse } from "@minecraft/server-ui";
import {
	dummyGameTypeInfo,
	GameType,
	type GameTypeInfo,
	gameTypeItemIcon,
	gameTypesArrByPublicity,
	getGameTypeInfo,
	queueGameType,
} from "../../games/gameTypes";
import {
	ContainerUi,
	type ContainerUiBeforeOpenEvent,
	type ContainerUiItemSelectEvent,
} from "../../tools/containerUi";
import { Game } from "../../tools/game";
import { ColorCode } from "../../tools/shared/colorCodes";
import { showFormSafeAction } from "../../tools/shared/showFormSafe";
import { GuiPreference, getGuiPreference } from "../guiPreference";

async function form(player: Player): Promise<void> {
	const form = new ActionFormData();
	form.title("§0Teleporter");
	const gameTypes = gameTypesArrByPublicity(true);
	for (const type of gameTypes) {
		const info: GameTypeInfo | undefined = getGameTypeInfo(type) ?? dummyGameTypeInfo(type);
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
	queueGameType(selectedType, player);
}

const containerUi = new ContainerUi();

const gameTypeSlots = new Map<number, GameType>([
	[11, GameType.MainHub],
	[13, GameType.KitPvpHub],
	[15, GameType.Duels],
]);

containerUi.beforeOpen = function beforeOpen(event: ContainerUiBeforeOpenEvent): void {
	for (const [slot, gameType] of gameTypeSlots) {
		const item = gameTypeItemIcon(gameType, ColorCode.DarkAqua);
		const playerCount = Game.playerCountByType(gameType);
		item.nameTag = `§r§3${item.nameTag}§r §7(${playerCount} Player${playerCount !== 1 ? "s" : ""})`;
		item.setLore(["", "§r§aClick to join!"]);
		event.container.setItem(slot, item);
	}
};

containerUi.onItemSelection = function onItemSelection(event: ContainerUiItemSelectEvent): void {
	const selectedType = gameTypeSlots.get(event.slot);
	if (selectedType === undefined) {
		event.player.sendMessage(`§cUnable to queue game`);
	} else {
		queueGameType(selectedType, event.player);
	}
	event.virtualContainer.close(event.player);
};

export function uiTeleporter(player: Player): void {
	player.playSound("random.pop", { pitch: 0.5, volume: 0.5 });
	const preference = getGuiPreference(player);
	if (preference === GuiPreference.Container) {
		containerUi.open(player, 27, "Teleporter");
	} else {
		form(player);
	}
}
