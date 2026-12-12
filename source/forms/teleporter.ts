import type { Player } from "@minecraft/server";
import { ActionFormData, type ActionFormResponse } from "@minecraft/server-ui";
import {
	type GameType,
	type GameTypeInfo,
	gameTypeDummyInfo,
	gameTypeGetInfo,
	gameTypesArrFilterPublicity,
} from "../games/gameTypes";
import { Game } from "../tools/game";
import { safeActionFormShow } from "../tools/shared/safeFormShow";

export async function showFormTeleporter(player: Player): Promise<void> {
	player.playSound("random.pop", { pitch: 0.5, volume: 0.5 });
	const form = new ActionFormData();
	form.title("§0Teleporter");
	const gameTypes = gameTypesArrFilterPublicity(true);
	for (const type of gameTypes) {
		const info: GameTypeInfo | undefined = gameTypeGetInfo(type) ?? gameTypeDummyInfo(type);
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
	const selectedType: GameType | undefined = gameTypes[resp.selection];
	if (selectedType === undefined) {
		player.sendMessage(`§cUnable to get selected game type at index ${resp.selection}`);
		return;
	}
	const info: GameTypeInfo | undefined = gameTypeGetInfo(selectedType);
	if (info !== undefined) {
		info.queue(player, Game.getByType(selectedType));
	}
}
