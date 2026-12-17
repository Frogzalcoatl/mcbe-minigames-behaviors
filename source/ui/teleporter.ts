import { ItemLockMode, ItemStack, type Player, system } from "@minecraft/server";
import { ActionFormData, type ActionFormResponse } from "@minecraft/server-ui";
import { MinecraftItemTypes } from "@minecraft/vanilla-data";
import {
	GameType,
	type GameTypeInfo,
	gameTypeDummyInfo,
	gameTypeGetInfo,
	gameTypesArrFilterPublicity,
	queueGame,
} from "../games/gameTypes";
import { Game } from "../tools/game";
import { showFormSafeAction } from "../tools/shared/showFormSafe";
import {
	ContainerUi,
	type ContainerUiItemSelectEvent,
	type ContainerUiOpenEvent,
} from "../tools/ui/container";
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
	const ui = uiTeleporter.containerUi;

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
			ui.items.push({ item: item, slot: slot });
		} else {
			defaultItem.nameTag = `§r${info?.displayName ?? gameType}`;
			ui.items.push({ item: defaultItem, slot: slot });
		}
	}

	ui.onOpen = (event: ContainerUiOpenEvent): void => {
		event.player.playSound("random.pop", { pitch: 0.5, volume: 0.5 });
	};

	ui.onItemSelection = (event: ContainerUiItemSelectEvent): void => {
		const selectedType = gameTypeSlots.get(event.slot);
		if (selectedType === undefined) {
			event.player.sendMessage(`§cUnable to queue game`);
		} else {
			queueGame(selectedType, event.player);
		}
		event.virtualContainer.close();
	};
}, 1);

export const uiTeleporter = new DualUi(form, new ContainerUi(27, "Teleporter"));
