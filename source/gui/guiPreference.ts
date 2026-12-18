/** biome-ignore-all lint/style/useNamingConvention: enum style */
/** biome-ignore-all lint/style/useExportsLast: Exported type declared at top and used below */
/** biome-ignore-all assist/source/useSortedKeys: enum style */

import { InputMode, type Player } from "@minecraft/server";

export const GuiPreference = {
	Form: 0,
	Container: 1,
} as const;
export type GuiPreference = (typeof GuiPreference)[keyof typeof GuiPreference];

export function guiPreferenceToString(preference: GuiPreference): string {
	switch (preference) {
		case GuiPreference.Form:
			return "Form";
		case GuiPreference.Container:
			return "Container";
		default:
			return "Unknown";
	}
}

const propertyId = "frogzalcoatl:gui_preference";

export function getGuiPreference(player: Player): GuiPreference {
	const value = player.getDynamicProperty(propertyId);
	if (value === GuiPreference.Container || value === GuiPreference.Form) {
		return value;
	}
	// Set default based on platform
	switch (player.inputInfo.lastInputModeUsed) {
		case InputMode.KeyboardAndMouse:
		case InputMode.GamepadAndMouse:
			return GuiPreference.Container;
		default:
			return GuiPreference.Form;
	}
}

export function hasGuiPreference(player: Player): boolean {
	const value = player.getDynamicProperty(propertyId);
	return value === GuiPreference.Container || value === GuiPreference.Form;
}

export function removeGuiPreference(player: Player): boolean {
	const returnVal = hasGuiPreference(player);
	player.setDynamicProperty(propertyId);
	return returnVal;
}

export function setGuiPreference(player: Player, preference: GuiPreference | number): void {
	player.setDynamicProperty(propertyId, preference);
}
