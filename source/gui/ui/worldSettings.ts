import {
	EntityComponentTypes,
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
import { dummyGameTypeData, GameType, getGameTypeData } from "../../games/shared/gameTypes";
import { PersistentEntity } from "../../tools/entities/persistent/persistentEntity";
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
import { uiPersistentEntities } from "./persistentEntities";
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
	form.button("All Rooms", "textures/items/spyglass.png");
	const gameInstancesIndex = 0;
	form.button("Reset all Games", "textures/items/hopper.png");
	const resetGamesIndex = 1;
	form.button("Dimensions", "textures/blocks/endframe_top.png");
	const dimensionIndex = 2;
	form.button("Ticking Area Queue", "textures/items/clock_item.png");
	const tickingAreaIndex = 3;
	form.button(
		`Persistent Entities\nAmount: ${PersistentEntity.size}`,
		"textures/items/egg_npc.png",
	);
	const persistentEntitiesIndex = 4;
	const gameTypesStartingIndex = 5;
	const gameTypes = Object.values(GameType);
	for (const type of gameTypes) {
		const data = getGameTypeData(type) ?? dummyGameTypeData(type);
		const playerCount = data.getPlayerCount();
		form.button(
			`${data.displayName}§r\n${playerCount} Player${playerCount !== 1 ? "s" : ""}`,
			data.icon,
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
		case persistentEntitiesIndex:
			uiPersistentEntities(player, openThisOnClose);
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
	const gameTypePadding = 29;
	const gameInstancesIndex = 11;
	const resetGamesIndex = 12;
	const dimensionsIndex = 13;
	const tickingAreaIndex = 14;
	const persistentEntitiesIndex = 15;
	const containerSize = 45;
	ui.beforeOpen = function beforeOpen(event: ContainerUiBeforeOpenEvent): void {
		const gameInstancesItem = new ItemStack(MinecraftItemTypes.Spyglass);
		gameInstancesItem.lockMode = ItemLockMode.inventory;
		gameInstancesItem.nameTag = "§r§aAll Rooms";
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
		tickingAreaItem.nameTag = "§r§eTicking Area Queue";
		event.container.setItem(tickingAreaIndex, tickingAreaItem);

		const playerInv = player.getComponent(EntityComponentTypes.Inventory);
		if (playerInv !== undefined) {
			const currentItem = playerInv.container.getItem(0);
			event.player.runCommand(`replaceitem entity @s slot.hotbar 0 spawn_egg 1 51`);
			const npcSpawnEgg = playerInv.container.getItem(0);
			playerInv.container.setItem(0, currentItem);
			if (npcSpawnEgg !== undefined) {
				npcSpawnEgg.lockMode = ItemLockMode.inventory;
				npcSpawnEgg.nameTag = `§r§6Persistent Entities §7(${PersistentEntity.size})`;
				npcSpawnEgg.setLore(["", "§r§7Click to View!"]);
				event.container.setItem(persistentEntitiesIndex, npcSpawnEgg);
			}
		}

		for (let i = gameTypePadding; i < containerSize; i++) {
			const type = gameTypes[i - gameTypePadding];
			if (type === undefined) {
				continue;
			}
			const data = getGameTypeData(type) ?? dummyGameTypeData(type);
			const playerCount = data.getPlayerCount();
			const item = new ItemStack(data.iconItemType);
			item.lockMode = ItemLockMode.inventory;
			item.nameTag = `§r${data.colorCode}${data.displayName}§r §7(${playerCount} Player${playerCount !== 1 ? "s" : ""})`;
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
			case tickingAreaIndex:
				break;
			case persistentEntitiesIndex:
				event.virtualContainer.close(event.player);
				ui.onClose = (event: VirtualContainerCloseAfterEvent): void => {
					uiPersistentEntities(event.player, openThisOnClose);
				};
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
	ui.open(player, containerSize, "World Settings");
	const intervalId = system.runInterval(() => {
		const debugInfo = frogland.tickingAreas.debugInfo().split("\n");
		for (let i = 0; i < debugInfo.length; i++) {
			debugInfo[i] = `§r${debugInfo[i]}`;
		}
		debugInfo.unshift("");
		for (const v of ui.getViewers()) {
			const item = v.container.getItem(tickingAreaIndex);
			if (item === undefined) {
				continue;
			}
			item.setLore(debugInfo);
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
