import {
	ItemLockMode,
	ItemStack,
	type Player,
	system,
	type VirtualContainerCloseAfterEvent,
} from "@minecraft/server";
import { MessageFormData } from "@minecraft/server-ui";
import { MinecraftItemTypes } from "@minecraft/vanilla-data";
import {
	ContainerUi,
	type ContainerUiBeforeOpenEvent,
	type ContainerUiItemSelectEvent,
} from "../../tools/ui/containerUi";
import { showFormSafeMessage } from "../../tools/ui/showFormSafe";
import { GuiPreference, getGuiPreference } from "../guiPreference";

async function form(
	player: Player,
	message: string,
	onAccept: (player: Player) => void,
	onReject?: (player: Player) => void,
): Promise<void> {
	const form = new MessageFormData();
	form.title("§0Confirm");
	form.body(message);
	form.button1("Confirm");
	form.button2("Cancel");
	const resp = await showFormSafeMessage(form, player);
	if (!player.isValid) {
		return;
	}
	if (resp.selection === undefined || resp.selection === 1) {
		if (onReject !== undefined) {
			system.run(() => {
				onReject(player);
			});
		}
	} else {
		onAccept(player);
	}
}

function container(
	player: Player,
	message: string,
	onAccept: (player: Player) => void,
	onReject?: (player: Player) => void,
): void {
	const ui = new ContainerUi();
	const acceptIndex = 15;
	const rejectIndex = 11;
	ui.beforeOpen = (event: ContainerUiBeforeOpenEvent): void => {
		const acceptItem = new ItemStack(MinecraftItemTypes.LimeConcrete);
		acceptItem.lockMode = ItemLockMode.inventory;
		acceptItem.nameTag = "§r§l§aConfirm";
		event.container.setItem(acceptIndex, acceptItem);

		const rejectItem = new ItemStack(MinecraftItemTypes.RedConcrete);
		rejectItem.lockMode = ItemLockMode.inventory;
		rejectItem.nameTag = "§r§l§cCancel";
		event.container.setItem(rejectIndex, rejectItem);
	};
	if (onReject !== undefined) {
		ui.onClose = (event: VirtualContainerCloseAfterEvent): void => {
			onReject(event.player);
		};
	}
	ui.onItemSelection = (event: ContainerUiItemSelectEvent): void => {
		if (event.slot === acceptIndex) {
			event.virtualContainer.close(event.player);
			onAccept(player);
		} else if (event.slot === rejectIndex) {
			ui.onClose = null;
			event.virtualContainer.close(event.player);
			if (onReject !== undefined) {
				onReject(event.player);
			}
		}
	};
	ui.open(player, 27, message);
}

export function uiConfirmation(
	player: Player,
	message: string,
	onAccept: (player: Player) => void,
	onReject?: (player: Player) => void,
): void {
	const guiPreference = getGuiPreference(player);
	if (guiPreference === GuiPreference.Container) {
		container(player, message, onAccept, onReject);
	} else {
		form(player, message, onAccept, onReject);
	}
}
