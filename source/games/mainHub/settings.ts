import { type Player, system, world } from "@minecraft/server";
import { ActionFormData } from "@minecraft/server-ui";
import { showFormSettings } from "../../forms/settings";
import { Game } from "../../tools/game/game";
import { safeActionFormShow } from "../../tools/shared/safeFormShow";
import { GameType } from "../gameTypes";

export async function mainHubSettingsForm(viewer: Player): Promise<void> {
	const info = Game.getTypeInfo(GameType.MainHub);
	if (info === undefined) {
		viewer.sendMessage("§cUnable to get MainHub info");
		return;
	}
	const games = Game.getByType(GameType.MainHub);
	const form = new ActionFormData();
	form.title(`§0${info.displayName}`);
	form.body("Select an instance to load its lobby structure");
	form.button("Back");
	const backButtonIndex = 0;
	form.divider();
	const allIndex = 1;
	form.button("Select All");
	const gamesStartingIndex = 2;
	for (const game of games) {
		form.button(`${game.id}§r\nClick to load structure!`);
	}
	const result = await safeActionFormShow(form, viewer);
	if (result.selection === undefined || result.selection === backButtonIndex) {
		system.run(() => {
			showFormSettings(viewer);
		});
		return;
	}
	if (result.selection === allIndex) {
		world.sendMessage(`§6Queuing structure loads for all ${info.displayName} structures!`);
		for (const game of games) {
			game.reset();
		}
		world.sendMessage(`§aFinished queueing ${info.displayName} structures!`);
		return;
	}
	const selectedGame = games[result.selection - gamesStartingIndex];
	if (selectedGame === undefined) {
		viewer.sendMessage("§cNo valid game selected");
	} else {
		world.sendMessage(
			`§6Queuing structure loads for ${info.displayName}: §f"${selectedGame.id}"`,
		);
		selectedGame.reset();
		world.sendMessage(`§aFinished queuing ${selectedGame.id} structures!`);
	}
}
