import {
	ItemLockMode,
	ItemStack,
	type Player,
	system,
	type VirtualContainerCloseAfterEvent,
} from "@minecraft/server";
import { ActionFormData } from "@minecraft/server-ui";
import { MinecraftItemTypes } from "@minecraft/vanilla-data";
import { frogland } from "../../config";
import { getGameTypeData } from "../../games/shared/gameTypes";
import { Game } from "../../tools/minigames/game";
import {
	ContainerUi,
	type ContainerUiBeforeOpenEvent,
	type ContainerUiItemSelectEvent,
} from "../../tools/ui/containerUi";
import { showFormSafeAction } from "../../tools/ui/showFormSafe";
import { getDimensionSafe } from "../../tools/world/getDimensionSafe";
import { GuiPreference, getGuiPreference } from "../guiPreference";

function getFormIcon(dimensionId: string): string {
	const defaultIcon = "textures/blocks/endframe_side.png";
	switch (dimensionId) {
		case "minecraft:overworld":
			return "textures/blocks/grass_side_carried.png";
		case "minecraft:nether":
			return "textures/blocks/portal_placeholder.png";
		case "minecraft:the_end":
			return "textures/blocks/endframe_top.png";
		default: {
			const gameId = dimensionId.split(":")[1];
			if (gameId === undefined) {
				return defaultIcon;
			}
			const game = Game.getId(gameId);
			return game === undefined
				? defaultIcon
				: (getGameTypeData(game.type)?.icon ?? defaultIcon);
		}
	}
}

async function form(player: Player, onClose?: (player: Player) => void): Promise<void> {
	const form = new ActionFormData();
	form.title("§0Dimensions");
	// Can't use MinecraftDimensionTypes without type assertion for some reason
	const dimensionIds = [
		"minecraft:overworld",
		"minecraft:nether",
		"minecraft:the_end",
		...frogland.dimensions.getAll(),
	];
	for (const id of dimensionIds) {
		form.button(`${id}\nClick to Warp!`, getFormIcon(id));
	}
	const resp = await showFormSafeAction(form, player);
	if (!player.isValid) {
		return;
	}
	if (resp.selection === undefined) {
		if (onClose !== undefined) {
			system.run(() => {
				onClose(player);
			});
		}
		return;
	}
	const selectedId = dimensionIds[resp.selection];
	if (selectedId === undefined) {
		player.sendMessage(`§cUnable to get selected game type at index ${resp.selection}`);
		return;
	}
	const dimension = getDimensionSafe(selectedId);
	if (dimension === undefined) {
		player.sendMessage(`§cDimension ID "${selectedId}§r§c" is invalid`);
		return;
	}
	player.teleport(player.location, { dimension });
}

function getContainerItem(dimensionId: string): ItemStack {
	let type: string;
	const defaultType = MinecraftItemTypes.EndPortalFrame;
	switch (dimensionId) {
		case "minecraft:overworld":
			type = MinecraftItemTypes.GrassBlock;
			break;
		case "minecraft:nether":
			type = MinecraftItemTypes.Netherrack;
			break;
		case "minecraft:the_end":
			type = MinecraftItemTypes.EndPortalFrame;
			break;
		default: {
			const gameId = dimensionId.split(":")[1];
			if (gameId === undefined) {
				type = defaultType;
			} else {
				const game = Game.getId(gameId);
				type =
					game === undefined
						? defaultType
						: (getGameTypeData(game.type)?.iconItemType ?? defaultType);
			}
		}
	}
	const item = new ItemStack(type);
	item.lockMode = ItemLockMode.inventory;
	item.nameTag = `§r§e${dimensionId.slice(0, 251)}`;
	item.setLore(["", "§r§7Click to Transfer!"]);
	return item;
}

function container(player: Player, onClose?: (player: Player) => void): void {
	const ui = new ContainerUi();
	const dimensionIds = [
		"minecraft:overworld",
		"minecraft:nether",
		"minecraft:the_end",
		...frogland.dimensions.getAll(),
	];
	ui.beforeOpen = (event: ContainerUiBeforeOpenEvent): void => {
		const itemCount = Math.min(dimensionIds.length, 54);
		for (let i = 0; i < itemCount; i++) {
			const id = dimensionIds[i];
			if (id === undefined) {
				continue;
			}
			event.container.setItem(i, getContainerItem(id));
		}
	};
	ui.onItemSelection = (event: ContainerUiItemSelectEvent): void => {
		const selectedId = dimensionIds[event.slot];
		if (selectedId === undefined) {
			return;
		}
		ui.onClose = null;
		event.virtualContainer.close(event.player);
		const dimension = getDimensionSafe(selectedId);
		if (dimension === undefined) {
			event.player.sendMessage(`§cDimension ID "${selectedId}§r§c" is invalid`);
			return;
		}
		player.teleport(player.location, { dimension });
	};
	if (onClose !== undefined) {
		ui.onClose = (event: VirtualContainerCloseAfterEvent): void => {
			onClose(event.player);
		};
	}
	ui.open(player, 54, "Dimensions");
}

export function uiDimensions(player: Player, onClose?: (player: Player) => void): void {
	const guiPreference = getGuiPreference(player);
	if (guiPreference === GuiPreference.Container) {
		container(player, onClose);
	} else {
		form(player, onClose);
	}
}
