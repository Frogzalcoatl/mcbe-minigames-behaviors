import { ItemStack, type Player, type VirtualContainer, world } from "@minecraft/server";
import { ModalFormData } from "@minecraft/server-ui";
import { MinecraftItemTypes } from "@minecraft/vanilla-data";
import {
	ContainerUi,
	type ContainerUiItemSelectEvent,
	type ContainerUiOpenEvent,
} from "../../tools/containerUi";
import { showFormSafeModal } from "../../tools/shared/showFormSafe";
import {
	GuiPreference,
	getGuiPreference,
	guiPreferenceToString,
	setGuiPreference,
} from "../guiPreference";

async function form(player: Player): Promise<void> {
	player.playSound("random.pop", { pitch: 0.5, volume: 0.5 });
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

const guiPreferenceSlot = 13;

function updateContainer(player: Player, container: VirtualContainer): void {
	const preference = getGuiPreference(player);
	const guiPreferenceItem = new ItemStack(
		preference === GuiPreference.Container ? MinecraftItemTypes.Chest : MinecraftItemTypes.Paper,
	);
	guiPreferenceItem.nameTag = `§rGUI Preference (${guiPreferenceToString(preference)})`;
	container.setItem(guiPreferenceSlot, guiPreferenceItem);
}

const containerUi = new ContainerUi(27, "Preferences");
world.afterEvents.worldLoad.subscribe(() => {
	containerUi.onOpen = (event: ContainerUiOpenEvent): void => {
		event.player.playSound("random.pop", { pitch: 0.5, volume: 0.5 });
		updateContainer(event.player, event.virtualContainer);
	};

	containerUi.onItemSelection = (event: ContainerUiItemSelectEvent): void => {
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
});

export function uiPreferences(player: Player): void {
	const preference = getGuiPreference(player);
	if (preference === GuiPreference.Container) {
		containerUi.open(player);
	} else {
		form(player);
	}
}
