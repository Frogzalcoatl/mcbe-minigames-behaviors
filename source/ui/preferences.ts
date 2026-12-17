import { ItemStack, type Player, system, type VirtualContainer } from "@minecraft/server";
import { ModalFormData } from "@minecraft/server-ui";
import { MinecraftItemTypes } from "@minecraft/vanilla-data";
import { showFormSafeModal } from "../tools/shared/showFormSafe";
import {
	ContainerUi,
	type ContainerUiItemSelectEvent,
	type ContainerUiOpenEvent,
} from "../tools/ui/container";
import { DualUi } from "../tools/ui/dualUi";
import { DualUiPreference, dualUiPreferenceToString } from "../tools/ui/dualUiPreference";

async function form(player: Player): Promise<void> {
	player.playSound("random.pop", { pitch: 0.5, volume: 0.5 });
	const form = new ModalFormData();
	form.title("§0Preferences");
	form.submitButton("Submit");
	const formPreference = DualUi.getPreference(player);
	const uiDropdown: string[] = Object.values(DualUiPreference).map((v) =>
		dualUiPreferenceToString(v),
	);
	form.dropdown("GUI Preference", uiDropdown, { defaultValueIndex: formPreference });
	const resp = await showFormSafeModal(form, player);
	if (resp.formValues === undefined || !player.isValid || typeof resp.formValues[0] !== "number") {
		return;
	}
	DualUi.setPreference(player, resp.formValues[0]);
}

const guiPreferenceSlot = 13;

function updateContainer(player: Player, container: VirtualContainer): void {
	const preference = DualUi.getPreference(player);
	const guiPreferenceItem = new ItemStack(
		preference === DualUiPreference.Container
			? MinecraftItemTypes.Chest
			: MinecraftItemTypes.Paper,
	);
	guiPreferenceItem.nameTag = `§rGUI Preference (${dualUiPreferenceToString(preference)})`;
	container.setItem(guiPreferenceSlot, guiPreferenceItem);
}

system.runTimeout(() => {
	const ui = uiPreferences.containerUi;

	ui.onOpen = (event: ContainerUiOpenEvent): void => {
		event.player.playSound("random.pop", { pitch: 0.5, volume: 0.5 });
		updateContainer(event.player, event.virtualContainer);
	};

	ui.onItemSelection = (event: ContainerUiItemSelectEvent): void => {
		event.player.playSound("note.pling", { pitch: 2, volume: 0.5 });
		if (event.slot === guiPreferenceSlot) {
			const swappedPreference =
				DualUi.getPreference(event.player) === DualUiPreference.Form
					? DualUiPreference.Container
					: DualUiPreference.Form;
			DualUi.setPreference(event.player, swappedPreference);
			event.player.sendMessage(
				`§aGUI Preference set to: §e${dualUiPreferenceToString(swappedPreference)}`,
			);
		}
		updateContainer(event.player, event.virtualContainer);
	};
}, 1);

export const uiPreferences = new DualUi(form, new ContainerUi(27, "Preferences"));
