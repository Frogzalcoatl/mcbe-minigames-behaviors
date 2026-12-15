import { type Player, system } from "@minecraft/server";
import { ActionFormData } from "@minecraft/server-ui";
import type { GameTypeInfo } from "../games/gameTypes";
import { showFormSafeAction } from "../tools/shared/showFormSafe";
import { showFormSettings } from "./settings";

export async function showFormGameInfo(player: Player, info: GameTypeInfo): Promise<void> {
	const form = new ActionFormData();
	form.title(`§0${info.displayName}`);
	let body = "";
	for (const [key, value] of Object.entries(info)) {
		body += `${key}: §e${value}§r\n`;
	}
	form.body(body);
	form.divider();
	form.button("View Instances", info.icon);
	if (info.settingsForm !== undefined) {
		form.button("Settings", "textures/ui/settings_glyph_color_2x.png");
	}
	form.button("Back");
	const resp = await showFormSafeAction(form, player);
	if (resp.selection === undefined) {
		system.run(() => {
			showFormSettings(player);
		});
		return;
	}
}
