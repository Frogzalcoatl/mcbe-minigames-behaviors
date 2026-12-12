import type { Player } from "@minecraft/server";
import { ActionFormData, type ActionFormResponse } from "@minecraft/server-ui";
import { dummyGameTypeInfo, GameType } from "../games/gameTypes";
import { Game, type GameTypeInfo } from "../tools/game/game";
import { safeActionFormShow } from "../tools/shared/safeFormShow";

export async function showFormTeleporter(player: Player): Promise<void> {
	const form = new ActionFormData();
	form.title("§0Teleporter");
	const gameTypes = Object.values(GameType);
	for (const type of gameTypes) {
		const info: GameTypeInfo | undefined = Game.getTypeInfo(type) ?? dummyGameTypeInfo(type);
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
	const info: GameTypeInfo | undefined = Game.getTypeInfo(selectedType);
	if (info !== undefined) {
		info.queue(player, Game.getByType(selectedType));
	}
}
