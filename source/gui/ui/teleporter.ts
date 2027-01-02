import { ItemLockMode, ItemStack, type Player, world } from "@minecraft/server";
import { ActionFormData } from "@minecraft/server-ui";
import { MinecraftItemTypes } from "@minecraft/vanilla-data";
import {
	dummyGameTypeInfo,
	GameType,
	type GameTypeInfo,
	gameTypeItemIcon,
	gameTypesArrByPublicity,
	getGameTypeInfo,
	queueGameType,
} from "../../games/shared/gameTypes";
import {
	ContainerUi,
	type ContainerUiBeforeOpenEvent,
	type ContainerUiItemSelectEvent,
} from "../../tools/ui/containerUi";
import { showFormSafeAction } from "../../tools/ui/showFormSafe";
import { GuiPreference, getGuiPreference } from "../guiPreference";
import { uiGameInstances } from "./gameInstances";

function thisOnClose(player: Player): void {
	uiTeleporter(player, false);
}

async function form(player: Player): Promise<void> {
	const form = new ActionFormData();
	form.title("§0Teleporter");
	const gameTypes = gameTypesArrByPublicity(true);
	for (const type of gameTypes) {
		const info: GameTypeInfo | undefined = getGameTypeInfo(type) ?? dummyGameTypeInfo(type);
		const playerCount: number = info?.getPlayerCount() ?? 0;
		form.button(
			`${info.displayName}§r\n${playerCount} Player${playerCount !== 1 ? "s" : ""}`,
			info.icon,
		);
	}
	const worldPlayerCount = world.getAllPlayers().length;
	form.button(
		`All Rooms\n${world.getAllPlayers().length} Player${worldPlayerCount !== 1 ? "s" : ""}`,
		"textures/items/spyglass.png",
	);
	const viewInstancesIndex = gameTypes.length;
	const resp = await showFormSafeAction(form, player);
	if (!player.isValid || resp.selection === undefined) {
		return;
	}
	if (resp.selection === viewInstancesIndex) {
		uiGameInstances(player, thisOnClose);
		return;
	}
	const selectedType = gameTypes[resp.selection];
	if (selectedType === undefined) {
		player.sendMessage(`§cUnable to get selected game type at index ${resp.selection}`);
		return;
	}
	queueGameType(selectedType, player);
}

function container(player: Player): void {
	const ui = new ContainerUi();
	const gameTypeSlots = new Map<number, GameType>([
		[4, GameType.MainHub],
		[12, GameType.KitPvpHub],
		[13, GameType.Duels],
		[14, GameType.SkyWars],
	]);
	const allRoomsIndex = 22;
	ui.beforeOpen = (event: ContainerUiBeforeOpenEvent): void => {
		const allRoomsItem = new ItemStack(MinecraftItemTypes.Spyglass);
		allRoomsItem.lockMode = ItemLockMode.inventory;
		allRoomsItem.nameTag = "§r§aAll Rooms";
		allRoomsItem.setLore(["", "§r§7Click to View!"]);
		event.container.setItem(allRoomsIndex, allRoomsItem);

		for (const [slot, gameType] of gameTypeSlots) {
			const item = gameTypeItemIcon(gameType);
			const info = getGameTypeInfo(gameType);
			const playerCount = info?.getPlayerCount() ?? 0;
			item.nameTag += `§r §7(${playerCount} Player${playerCount !== 1 ? "s" : ""})`;
			item.setLore(["", "§r§aClick to join!"]);
			event.container.setItem(slot, item);
		}
	};
	ui.onItemSelection = (event: ContainerUiItemSelectEvent): void => {
		event.virtualContainer.close(event.player);
		if (event.slot === allRoomsIndex) {
			uiGameInstances(event.player, thisOnClose);
			return;
		}
		const selectedGameType = gameTypeSlots.get(event.slot);
		if (selectedGameType === undefined) {
			event.player.sendMessage("§cUnable to queue game");
		} else {
			queueGameType(selectedGameType, event.player);
		}
	};
	ui.open(player, 27, "Teleporter");
}

export function uiTeleporter(player: Player, playSound = true): void {
	if (playSound) {
		player.playSound("random.pop", { pitch: 0.5, volume: 0.5 });
	}
	const preference = getGuiPreference(player);
	if (preference === GuiPreference.Container) {
		container(player);
	} else {
		form(player);
	}
}
