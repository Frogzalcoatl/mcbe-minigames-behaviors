import { ItemLockMode, ItemStack, type Player } from "@minecraft/server";
import { ActionFormData, type ActionFormResponse } from "@minecraft/server-ui";
import { MinecraftItemTypes } from "@minecraft/vanilla-data";
import {
	dummyGameTypeInfo,
	GameType,
	type GameTypeInfo,
	gameTypeItemIcon,
	gameTypesArrByPublicity,
	getGameTypeInfo,
	queueGameType,
} from "../../games/misc/gameTypes";
import {
	ContainerUi,
	type ContainerUiBeforeOpenEvent,
	type ContainerUiItemSelectEvent,
} from "../../tools/containerUi/containerUi";
import { Game } from "../../tools/game";
import { ColorCode } from "../../tools/utils/colorCodes";
import { showFormSafeAction } from "../../tools/utils/showFormSafe";
import { GuiPreference, getGuiPreference } from "../guiPreference";
import { uiGameTypeInstances } from "./gameTypeInstances";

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
	const instancesItem = new ItemStack(MinecraftItemTypes.Paper);
	instancesItem.lockMode = ItemLockMode.inventory;
	instancesItem.nameTag = "§r§aView Instances";
	instancesItem.setLore(["", "§r§7Click to View!"]);
	for (const [slot, gameType] of gameTypeSlots) {
		const item = gameTypeItemIcon(gameType, ColorCode.DarkAqua);
		const playerCount = Game.playerCountByType(gameType);
		item.nameTag = `§r§3${item.nameTag}§r §7(${playerCount} Player${playerCount !== 1 ? "s" : ""})`;
		item.setLore(["", "§r§aClick to join!"]);
		event.container.setItem(slot, item);
		event.container.setItem(slot + 9, instancesItem);
	}
};

containerUi.onItemSelection = function onItemSelection(event: ContainerUiItemSelectEvent): void {
	event.virtualContainer.close(event.player);
	const selectedType = gameTypeSlots.get(event.slot);
	if (selectedType !== undefined) {
		queueGameType(selectedType, event.player);
		return;
	}
	const selectedInstancesType = gameTypeSlots.get(event.slot - 9);
	if (selectedInstancesType !== undefined) {
		uiGameTypeInstances(
			event.player,
			selectedInstancesType,
			function onClose(player: Player): void {
				uiTeleporter(player, false);
			},
		);
	} else {
		event.player.sendMessage(`§cUnable to queue game`);
	}
};

export function uiTeleporter(player: Player, playSound = true): void {
	if (playSound) {
		player.playSound("random.pop", { pitch: 0.5, volume: 0.5 });
	}
	const preference = getGuiPreference(player);
	if (preference === GuiPreference.Container) {
		containerUi.open(player, 27, "Teleporter");
	} else {
		form(player);
	}
}
