import {
	ItemLockMode,
	ItemStack,
	type Player,
	system,
	type VirtualContainerCloseAfterEvent,
} from "@minecraft/server";
import { ActionFormData } from "@minecraft/server-ui";
import { MinecraftItemTypes } from "@minecraft/vanilla-data";
import {
	type GameType,
	type GameTypeData,
	gameTypeDataKeys,
	getGameTypeData,
} from "../../games/shared/gameTypes";
import {
	ContainerUi,
	type ContainerUiBeforeOpenEvent,
	type ContainerUiItemSelectEvent,
} from "../../tools/ui/containerUi";
import { showFormSafeAction } from "../../tools/ui/showFormSafe";
import { GuiPreference, getGuiPreference } from "../guiPreference";
import { uiGameTypeInstances } from "./gameTypeInstances";
import { uiWorldSettings } from "./worldSettings";

function setBody(form: ActionFormData, data: GameTypeData): void {
	let body = "";
	for (const key of gameTypeDataKeys) {
		body += `${key}: §e`;
		const value = data[key];
		const type = typeof value;
		if (type === "function" || type === "object" || type === "symbol") {
			body += `${value !== undefined ? "defined" : "undefined"}`;
		} else {
			body += `${value}`;
		}
		body += "§r\n";
	}
	form.body(body);
}

async function form(player: Player, type: GameType): Promise<void> {
	const form = new ActionFormData();
	const data = getGameTypeData(type);
	if (data === undefined) {
		form.title(`§0${type}`);
		form.body("No available game data");
		form.divider();
		form.button("Back");
		await showFormSafeAction(form, player);
		if (!player.isValid) {
			return;
		}
		system.run(() => {
			uiWorldSettings(player);
		});
		return;
	}
	form.title(`§0${data.displayName}`);
	setBody(form, data);
	form.divider();
	form.button("View Instances", "textures/items/spyglass.png");
	const viewInstances = 0;
	let settings = -1;
	if (data.settingsUi !== undefined) {
		form.button("Settings", "textures/ui/settings_glyph_color_2x.png");
		settings = 1;
	}
	form.button("Back");
	const resp = await showFormSafeAction(form, player);
	if (!player.isValid) {
		return;
	}
	system.run(() => {
		switch (resp.selection) {
			case viewInstances:
				uiGameTypeInstances(player, type, function onClose(player): void {
					uiGameType(player, type);
				});
				break;
			case settings:
				if (data.settingsUi === undefined) {
					player.sendMessage(`§cNo valid settings for game type ${data.displayName}`);
				} else {
					data.settingsUi(player);
				}
				break;
			default:
				uiWorldSettings(player);
		}
	});
}

// Makes most sense to simply use a ActionFormData with no buttons to show data for container ui
async function containerViewData(
	player: Player,
	type: GameType,
	data: GameTypeData,
): Promise<void> {
	const form = new ActionFormData();
	form.title(`§0${data.displayName} Data`);
	setBody(form, data);
	await showFormSafeAction(form, player);
	if (player.isValid) {
		container(player, type);
	}
}

function container(player: Player, type: GameType): void {
	const data = getGameTypeData(type);
	const ui = new ContainerUi();
	ui.onClose = function onClose(event: VirtualContainerCloseAfterEvent): void {
		uiWorldSettings(event.player);
	};
	if (data === undefined) {
		ui.beforeOpen = function beforeOpen(event: ContainerUiBeforeOpenEvent): void {
			const item = new ItemStack(MinecraftItemTypes.Barrier);
			item.lockMode = ItemLockMode.inventory;
			item.nameTag = "§r§cNo available game data";
			item.setLore(["", "§r§7Click to Return!"]);
			event.container.setItem(13, item);
		};
		ui.onItemSelection = function onItemSelection(event: ContainerUiItemSelectEvent): void {
			if (event.slot === 13) {
				ui.onClose = null;
				event.virtualContainer.close(event.player);
				uiWorldSettings(event.player);
			}
		};
	} else {
		const viewDataSlot = 11;
		const viewInstancesSlot = 13;
		const viewSettingsSlot = 15;
		ui.beforeOpen = function beforeOpen(event: ContainerUiBeforeOpenEvent): void {
			const viewData = new ItemStack(MinecraftItemTypes.Book);
			viewData.lockMode = ItemLockMode.inventory;
			viewData.nameTag = "§r§eGame Data";
			viewData.setLore(["", "§r§7Click to View!"]);
			event.container.setItem(viewDataSlot, viewData);

			const viewInstances = new ItemStack(MinecraftItemTypes.Spyglass);
			viewInstances.lockMode = ItemLockMode.inventory;
			viewInstances.nameTag = "§r§aView Instances";
			viewInstances.setLore(["", "§r§7Click to View!"]);
			event.container.setItem(viewInstancesSlot, viewInstances);

			const viewSettings = new ItemStack(MinecraftItemTypes.CommandBlock);
			viewSettings.lockMode = ItemLockMode.inventory;
			viewSettings.nameTag = "§r§dSettings";
			viewSettings.setLore(["", "§r§7Click to View!"]);
			event.container.setItem(viewSettingsSlot, viewSettings);
		};
		ui.onItemSelection = function onItemSelection(event: ContainerUiItemSelectEvent): void {
			event.virtualContainer.close(event.player);
			switch (event.slot) {
				case viewDataSlot:
					ui.onClose = function onClose(event: VirtualContainerCloseAfterEvent): void {
						containerViewData(event.player, type, data);
					};
					break;
				case viewInstancesSlot:
					ui.onClose = null;
					uiGameTypeInstances(
						event.player,
						type,
						function instancesOnClose(player: Player): void {
							uiGameType(player, type);
						},
					);
					break;
				case viewSettingsSlot:
					ui.onClose = function onClose(event: VirtualContainerCloseAfterEvent): void {
						if (data.settingsUi !== undefined) {
							data.settingsUi(event.player);
						} else {
							event.player.sendMessage(
								`§cNo valid settings for game type ${data.displayName}`,
							);
						}
					};
					break;
				default:
					break;
			}
		};
	}
	ui.open(player, 27, data?.displayName ?? type);
}

export function uiGameType(player: Player, type: GameType): void {
	const preference = getGuiPreference(player);
	if (preference === GuiPreference.Container) {
		container(player, type);
	} else {
		form(player, type);
	}
}
