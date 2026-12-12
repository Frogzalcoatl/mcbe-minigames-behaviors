import { type Player, PlayerPermissionLevel, system } from "@minecraft/server";
import { ActionFormData, type ActionFormResponse } from "@minecraft/server-ui";
import {
	GameType,
	type GameTypeInfo,
	gameTypeDummyInfo,
	gameTypeGetInfo,
} from "../games/gameTypes";
import { Game } from "../tools/game/game";
import { safeActionFormShow } from "../tools/shared/safeFormShow";

async function showGeneral(player: Player): Promise<void> {
	const form = new ActionFormData();
	form.title("§0Settings");
	form.button("Back");
	const backButtonIndex: number = 0;
	const resp: ActionFormResponse = await safeActionFormShow(form, player);
	if (!player.isValid) {
		return;
	}
	if (resp.selection === undefined || resp.selection === backButtonIndex) {
		system.run(() => {
			showFormSettings(player);
		});
		return;
	}
}

export async function showFormSettings(player: Player): Promise<void> {
	if (player.playerPermissionLevel !== PlayerPermissionLevel.Operator) {
		player.sendMessage(`§cOnly operators can view this menu`);
		return;
	}
	const form = new ActionFormData();
	form.title("§0Settings");
	form.button("General", "textures/ui/settings_glyph_color_2x.png");
	const generalButtonIndex: number = 0;
	const gameTypesStartingIndex: number = 1;
	const gameTypes = Object.values(GameType);
	for (const type of gameTypes) {
		const info: GameTypeInfo = gameTypeGetInfo(type) ?? gameTypeDummyInfo(type);
		const playerCount: number = Game.playerCountByType(type);
		form.button(
			`${info.displayName}§r\n${playerCount} Player${playerCount !== 1 ? "s" : ""}`,
			info.icon,
		);
	}
	const resp: ActionFormResponse = await safeActionFormShow(form, player);
	if (!player.isValid || resp.selection === undefined) {
		return;
	}
	if (resp.selection === generalButtonIndex) {
		system.run(() => {
			showGeneral(player);
		});
		return;
	}
	const selectedType: GameType | undefined = gameTypes[resp.selection - gameTypesStartingIndex];
	if (selectedType !== undefined) {
		const info: GameTypeInfo | undefined = gameTypeGetInfo(selectedType);
		if (info !== undefined && info.settingsForm !== undefined) {
			const form = info.settingsForm;
			system.run(() => {
				form(player);
			});
		} else {
			player.sendMessage(`§cNo available settings for: "${info?.displayName ?? selectedType}"`);
		}
	}
}
