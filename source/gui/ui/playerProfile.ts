import { type Player, system } from "@minecraft/server";
import { ActionFormData, type ActionFormResponse } from "@minecraft/server-ui";
import { Game } from "../../tools/game";
import { showFormSafeAction } from "../../tools/shared/showFormSafe";
import { uiAllProfiles } from "./allProfiles";

async function form(
	viewer: Player,
	playerToView: Player,
	allProfilesOnCancel: boolean,
): Promise<void> {
	const form = new ActionFormData();
	form.title(`§0${playerToView.name}`);
	let game: Game | undefined = Game.findPlayer(playerToView.id);
	let currentButtonIndex = 0;
	let joinButtonIndex: number | undefined;
	if (viewer.id !== playerToView.id && game !== undefined) {
		form.button(`>> Join <<\nCurrently On: ${game.id}`);
		joinButtonIndex = currentButtonIndex;
		currentButtonIndex++;
	}
	const resp: ActionFormResponse = await showFormSafeAction(form, viewer);
	if (!(viewer.isValid && playerToView.isValid)) {
		return;
	}
	if (resp.selection === undefined) {
		if (allProfilesOnCancel) {
			system.run(() => {
				uiAllProfiles(viewer);
			});
		}
	} else if (resp.selection === joinButtonIndex) {
		game = Game.findPlayer(playerToView.id);
		if (game !== undefined) {
			game.join(viewer);
		}
	}
}

export function uiPlayerProfile(
	viewer: Player,
	playerToView: Player,
	allProfilesOnCancel: boolean,
): void {}
