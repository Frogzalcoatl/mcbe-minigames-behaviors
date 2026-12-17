import type { Player } from "@minecraft/server";
import { ModalFormData } from "@minecraft/server-ui";
import { showFormSafeModal } from "../tools/shared/showFormSafe";
import { DualUi } from "../tools/ui/dualUi";
import { UiPreferenceType, uiPreferenceToString } from "../tools/ui/uiPreference";

async function normalForm(player: Player): Promise<void> {
	player.playSound("random.pop", { pitch: 0.5, volume: 0.5 });
	const form = new ModalFormData();
	form.title("§0Preferences");
	form.submitButton("Submit");
	const formPreference = DualUi.getPreference(player);
	const uiDropdown: string[] = Object.values(UiPreferenceType).map((v) => uiPreferenceToString(v));
	form.dropdown("GUI Preference", uiDropdown, { defaultValueIndex: formPreference });
	const resp = await showFormSafeModal(form, player);
	if (resp.formValues === undefined || !player.isValid || typeof resp.formValues[0] !== "number") {
		return;
	}
	DualUi.setPreference(player, resp.formValues[0]);
}

export const formPreferences = new DualUi(normalForm);
