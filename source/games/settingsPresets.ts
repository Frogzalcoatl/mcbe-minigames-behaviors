import { type Player, system, world } from "@minecraft/server";
import { ActionFormData } from "@minecraft/server-ui";
import { showFormGameType } from "../gui/ui/gameType";
import { Game } from "../tools/game";
import { showFormSafeAction } from "../tools/shared/showFormSafe";
import { type GameType, getGameTypeInfo } from "./gameTypes";

export async function settingsFormResetButtons(viewer: Player, type: GameType): Promise<void> {
	const info = getGameTypeInfo(type);
	if (info === undefined) {
		viewer.sendMessage(`§cUnable to get ${type} info`);
		return;
	}
	const instances = Game.getByType(type);
	const form = new ActionFormData();
	form.title(`§0${info.displayName}`);
	form.body("Select an instance to reset");
	form.button("Back");
	const backButtonIndex = 0;
	form.divider();
	const allIndex = 1;
	form.button("Select All");
	const gamesStartingIndex = 2;
	for (const game of instances) {
		form.button(`${game.id}§r\nClick to reset!`);
	}
	const result = await showFormSafeAction(form, viewer);
	if (result.selection === undefined || result.selection === backButtonIndex) {
		system.run(() => {
			showFormGameType(viewer, type);
		});
		return;
	}
	if (result.selection === allIndex) {
		world.sendMessage(`§6 Resetting all ${info.displayName} instances!`);
		for (const game of instances) {
			game.reset();
		}
		world.sendMessage(`§aFinished resetting all ${info.displayName} instances!`);
		return;
	}
	const selectedGame = instances[result.selection - gamesStartingIndex];
	if (selectedGame === undefined) {
		viewer.sendMessage("§cNo valid instance selected");
	} else {
		world.sendMessage(`§6Resetting ${info.displayName} instance: §f"${selectedGame.id}"`);
		selectedGame.reset();
		world.sendMessage(`§aFinished resetting ${selectedGame.id}`);
	}
}
