import type { Player } from "@minecraft/server";
import type { ActionFormData, MessageFormData, ModalFormData } from "@minecraft/server-ui";
import type { ContainerUi } from "./container";
import { DualUiPreference } from "./dualUiPreference";

export type NormalForm = ActionFormData | ModalFormData | MessageFormData;

export class DualUi {
	public formCallback: (viewer: Player) => void;
	public containerUi: ContainerUi;

	public constructor(
		formCallback: (viewer: Player) => void | Promise<void>,
		container: ContainerUi,
	) {
		this.formCallback = formCallback;
		this.containerUi = container ?? null;
	}

	public open(player: Player): void {
		const preference = DualUi.getPreference(player);
		if (preference === DualUiPreference.Container) {
			this.containerUi.open(player);
		} else {
			this.formCallback(player);
		}
	}

	public static defaultPreference: DualUiPreference = DualUiPreference.Form;
	private static _preferencePropertyId = "frogzalcoatl:dual_form_preference";

	public static setPreference(player: Player, preference: DualUiPreference | number): void {
		player.setDynamicProperty(DualUi._preferencePropertyId, preference);
	}

	public static getPreference(player: Player): DualUiPreference {
		const value = player.getDynamicProperty(DualUi._preferencePropertyId);
		if (value === DualUiPreference.Container || value === DualUiPreference.Form) {
			return value;
		} else {
			return DualUi.defaultPreference;
		}
	}

	public static hasPreference(player: Player): boolean {
		const value = player.getDynamicProperty(DualUi._preferencePropertyId);
		return value === DualUiPreference.Container || value === DualUiPreference.Form;
	}

	public static removePreference(player: Player): boolean {
		const returnVal = DualUi.hasPreference(player);
		player.setDynamicProperty(DualUi._preferencePropertyId);
		return returnVal;
	}
}
