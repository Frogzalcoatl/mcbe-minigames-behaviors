import { type Container, ItemLockMode, ItemStack, type Player } from "@minecraft/server";
import { ModalFormData } from "@minecraft/server-ui";
import { MinecraftItemTypes } from "@minecraft/vanilla-data";
import {
	ContainerUi,
	type ContainerUiBeforeOpenEvent,
	type ContainerUiItemSelectEvent,
} from "../../tools/containerUi/containerUi";
import { showFormSafeModal } from "../../tools/utils/showFormSafe";
import {
	GuiPreference,
	getGuiPreference,
	guiPreferenceToString,
	setGuiPreference,
} from "../guiPreference";

async function form(player: Player): Promise<void> {
	const form = new ModalFormData();
	form.title("§0Preferences");
	form.submitButton("Submit");
	const guiPreference = getGuiPreference(player);
	const uiDropdown: string[] = Object.values(GuiPreference).map((v) => guiPreferenceToString(v));
	form.dropdown("GUI Preference", uiDropdown, { defaultValueIndex: guiPreference });
	const resp = await showFormSafeModal(form, player);
	if (resp.formValues === undefined || !player.isValid || typeof resp.formValues[0] !== "number") {
		return;
	}
	setGuiPreference(player, resp.formValues[0]);
}

const containerUi = new ContainerUi();
const guiPreferenceSlot = 13;

function updateContainer(player: Player, container: Container): void {
	const preference = getGuiPreference(player);
	const item = new ItemStack(
		preference === GuiPreference.Container ? MinecraftItemTypes.Chest : MinecraftItemTypes.Paper,
	);
	item.lockMode = ItemLockMode.inventory;
	item.nameTag = `§rGUI Preference (${guiPreferenceToString(preference)})`;
	item.setLore(["", "§r§7Click to toggle!"]);
	container.setItem(guiPreferenceSlot, item);
}

containerUi.beforeOpen = function beforeOpen(event: ContainerUiBeforeOpenEvent): void {
	updateContainer(event.player, event.container);
};

containerUi.onItemSelection = function onItemSelection(event: ContainerUiItemSelectEvent): void {
	event.player.playSound("note.pling", { pitch: 2, volume: 0.5 });
	if (event.slot === guiPreferenceSlot) {
		const swappedPreference =
			getGuiPreference(event.player) === GuiPreference.Form
				? GuiPreference.Container
				: GuiPreference.Form;
		setGuiPreference(event.player, swappedPreference);
		event.player.sendMessage(
			`§aGUI Preference set to: §e${guiPreferenceToString(swappedPreference)}`,
		);
	}
	updateContainer(event.player, event.virtualContainer);
};

export function uiPreferences(player: Player): void {
	player.playSound("random.pop", { pitch: 0.5, volume: 0.5 });
	const preference = getGuiPreference(player);
	if (preference === GuiPreference.Container) {
		containerUi.open(player, 27, "Preferences");
	} else {
		form(player);
	}
}
