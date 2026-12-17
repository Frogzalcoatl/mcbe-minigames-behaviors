import type { Player } from "@minecraft/server";
import type { ActionFormData, MessageFormData, ModalFormData } from "@minecraft/server-ui";
import type { ContainerUi } from "./container";
import { UiPreferenceType } from "./uiPreference";

export type NormalForm = ActionFormData | ModalFormData | MessageFormData;

export class DualUi {
	public formCallback: (viewer: Player) => void;
	public containerUi: ContainerUi | null;

	public constructor(formCallback: (viewer: Player) => void | Promise<void>, chest?: ContainerUi) {
		this.formCallback = formCallback;
		this.containerUi = chest ?? null;
	}

	public open(player: Player): void {
		if (this.containerUi === null) {
			this.formCallback(player);
			return;
		}
		const preference = DualUi.getPreference(player);
		if (preference === UiPreferenceType.Container) {
			this.containerUi.open(player);
		} else {
			this.formCallback(player);
		}
	}

	public static defaultPreference: UiPreferenceType = UiPreferenceType.Form;
	private static _preferencePropertyId = "frogzalcoatl:dual_form_preference";

	public static setPreference(player: Player, preference: UiPreferenceType | number): void {
		player.setDynamicProperty(DualUi._preferencePropertyId, preference);
	}

	public static getPreference(player: Player): UiPreferenceType {
		const value = player.getDynamicProperty(DualUi._preferencePropertyId);
		if (value === UiPreferenceType.Container || value === UiPreferenceType.Form) {
			return value;
		} else {
			return DualUi.defaultPreference;
		}
	}

	public static hasPreference(player: Player): boolean {
		const value = player.getDynamicProperty(DualUi._preferencePropertyId);
		return value === UiPreferenceType.Container || value === UiPreferenceType.Form;
	}

	public static removePreference(player: Player): boolean {
		const returnVal = DualUi.hasPreference(player);
		player.setDynamicProperty(DualUi._preferencePropertyId);
		return returnVal;
	}
}
