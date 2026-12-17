import { ItemLockMode, ItemStack, type Player, world } from "@minecraft/server";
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

const containerUi = new ContainerUi(27, "Teleporter");
world.afterEvents.worldLoad.subscribe(() => {
	const gameTypeSlots = new Map<number, GameType>([
		[11, GameType.MainHub],
		[13, GameType.KitPvpHub],
		[15, GameType.Duels],
	]);

	const defaultItem = new ItemStack(MinecraftItemTypes.IronSword);
	defaultItem.lockMode = ItemLockMode.inventory;

	for (const [slot, gameType] of gameTypeSlots) {
		const info = gameTypeGetInfo(gameType);

		if (info !== undefined && info.iconItemType !== undefined) {
			const item = new ItemStack(info.iconItemType);
			item.nameTag = `§r${info.displayName}`;
			item.lockMode = ItemLockMode.inventory;
			containerUi.items.push({ item: item, slot: slot });
		} else {
			defaultItem.nameTag = `§r${info?.displayName ?? gameType}`;
			containerUi.items.push({ item: defaultItem, slot: slot });
		}
	}

	containerUi.onOpen = (event: ContainerUiOpenEvent): void => {
		event.player.playSound("random.pop", { pitch: 0.5, volume: 0.5 });
	};

	containerUi.onItemSelection = (event: ContainerUiItemSelectEvent): void => {
		const selectedType = gameTypeSlots.get(event.slot);
		if (selectedType === undefined) {
			event.player.sendMessage(`§cUnable to queue game`);
		} else {
			queueGame(selectedType, event.player);
		}
		event.virtualContainer.close();
	};
});

export function uiTeleporter(player: Player): void {
	const preference = getGuiPreference(player);
	if (preference === GuiPreference.Container) {
		containerUi.open(player);
	} else {
		form(player);
	}
}
