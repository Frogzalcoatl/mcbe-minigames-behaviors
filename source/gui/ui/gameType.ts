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
	type GameTypeInfo,
	gameTypeInfoKeys,
	getGameTypeInfo,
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

function setBody(form: ActionFormData, info: GameTypeInfo): void {
	let body = "";
	for (const key of gameTypeInfoKeys) {
		body += `${key}: §e`;
		const value = info[key];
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
	const info = getGameTypeInfo(type);
	if (info === undefined) {
		form.title(`§0${type}`);
		form.body("No available info");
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
	form.title(`§0${info.displayName}`);
	setBody(form, info);
	form.divider();
	form.button("View Instances", "textures/items/spyglass.png");
	const viewInstances = 0;
	let settings = -1;
	if (info.settingsUi !== undefined) {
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
				if (info.settingsUi === undefined) {
					player.sendMessage(`§cNo valid settings for game type ${info.displayName}`);
				} else {
					info.settingsUi(player);
				}
				break;
			default:
				uiWorldSettings(player);
		}
	});
}

// Makes most sense to simply use a ActionFormData with no buttons to show info for container ui
async function containerViewInfo(
	player: Player,
	type: GameType,
	info: GameTypeInfo,
): Promise<void> {
	const form = new ActionFormData();
	form.title(`§0${info.displayName} Info`);
	setBody(form, info);
	await showFormSafeAction(form, player);
	if (player.isValid) {
		container(player, type);
	}
}

function container(player: Player, type: GameType): void {
	const info = getGameTypeInfo(type);
	const ui = new ContainerUi();
	ui.onClose = function onClose(event: VirtualContainerCloseAfterEvent): void {
		uiWorldSettings(event.player);
	};
	if (info === undefined) {
		ui.beforeOpen = function beforeOpen(event: ContainerUiBeforeOpenEvent): void {
			const item = new ItemStack(MinecraftItemTypes.Barrier);
			item.lockMode = ItemLockMode.inventory;
			item.nameTag = "§r§cNo available info";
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
		const viewInfoSlot = 11;
		const viewInstancesSlot = 13;
		const viewSettingsSlot = 15;
		ui.beforeOpen = function beforeOpen(event: ContainerUiBeforeOpenEvent): void {
			const viewInfo = new ItemStack(MinecraftItemTypes.Book);
			viewInfo.lockMode = ItemLockMode.inventory;
			viewInfo.nameTag = "§r§eInfo";
			viewInfo.setLore(["", "§r§7Click to View!"]);
			event.container.setItem(viewInfoSlot, viewInfo);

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
				case viewInfoSlot:
					ui.onClose = function onClose(event: VirtualContainerCloseAfterEvent): void {
						containerViewInfo(event.player, type, info);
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
						if (info.settingsUi !== undefined) {
							info.settingsUi(event.player);
						} else {
							event.player.sendMessage(
								`§cNo valid settings for game type ${info.displayName}`,
							);
						}
					};
					break;
				default:
					break;
			}
		};
	}
	ui.open(player, 27, info?.displayName ?? type);
}

export function uiGameType(player: Player, type: GameType): void {
	const preference = getGuiPreference(player);
	if (preference === GuiPreference.Container) {
		container(player, type);
	} else {
		form(player, type);
	}
}
