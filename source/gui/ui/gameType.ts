import { type Player, system } from "@minecraft/server";
import { ActionFormData } from "@minecraft/server-ui";
import { type GameType, gameTypeInfoKeys, getGameTypeInfo } from "../../games/gameTypes";
import { Game, gameStateToString } from "../../tools/game";
import { showFormSafeAction } from "../../tools/shared/showFormSafe";
import { uiWorldSettings } from "./worldSettings";

export async function showFormGameTypeInstances(player: Player, type: GameType): Promise<void> {
	const form = new ActionFormData();
	const info = getGameTypeInfo(type);
	if (info === undefined) {
		player.sendMessage(`§cUnable to get info for type ${type}`);
		return;
	}
	form.title(`§0${info.displayName}`);
	form.button("Back");
	form.divider();
	const games = Game.getByType(type);
	for (const game of games) {
		const players = game.players.size;
		form.button(
			`${game.id}§r - ${gameStateToString(game.state)}\n${players} Player${players !== 1 ? "s" : ""}`,
			info.icon,
		);
	}
	const resp = await showFormSafeAction(form, player);
	if (!player.isValid) {
		return;
	}
	if (resp.selection === undefined || resp.selection === 0) {
		system.run(() => {
			showFormGameType(player, type);
		});
		return;
	}
	const selectedGame = games[resp.selection - 1];
	if (selectedGame === undefined) {
		player.sendMessage(`§cNo valid game at index: ${resp.selection - 1}`);
		return;
	}
	selectedGame.join(player);
}

export async function showFormGameType(player: Player, type: GameType): Promise<void> {
	const form = new ActionFormData();
	const info = getGameTypeInfo(type);
	if (info === undefined) {
		form.title(`§0${type}`);
		form.body("No available info");
		form.divider();
		form.button("Back");
		await showFormSafeAction(form, player);
		if (!player.isValid) {
			return;
		}
		system.run(() => {
			uiWorldSettings(player);
		});
		return;
	}
	form.title(`§0${info.displayName}`);
	let body = "";
	for (const key of gameTypeInfoKeys) {
		body += `${key}: §e`;
		const value = info[key];
		const type = typeof value;
		if (type === "function" || type === "object" || type === "symbol") {
			body += `${value !== undefined ? "defined" : "undefined"}`;
		} else {
			body += `${value}`;
		}
		body += "§r\n";
	}
	form.body(body);
	form.divider();
	form.button("View Instances", info.icon);
	const viewInstances = 0;
	let settings = -1;
	if (info.settingsForm !== undefined) {
		form.button("Settings", "textures/ui/settings_glyph_color_2x.png");
		settings = 1;
	}
	form.button("Back");
	const resp = await showFormSafeAction(form, player);
	if (!player.isValid) {
		return;
	}
	system.run(() => {
		switch (resp.selection) {
			case viewInstances:
				showFormGameTypeInstances(player, type);
				break;
			case settings:
				if (info.settingsForm === undefined) {
					player.sendMessage(`§cNo valid settings for game type ${info.displayName}`);
				} else {
					info.settingsForm(player);
				}
				break;
			default:
				uiWorldSettings(player);
		}
	});
}
