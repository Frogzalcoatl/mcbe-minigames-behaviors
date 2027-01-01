import { type Player, world } from "@minecraft/server";
import { Game } from "../../tools/minigames/game";
import { uiConfirmation } from "./confirmation";

function onAccept(player: Player): void {
	world.sendMessage(`§e${player.name}: §6Resetting all games...`);
	for (const game of Game.getAll()) {
		game.reset(true);
	}
}

export function uiResetAllGames(player: Player, onClose?: (player: Player) => void): void {
	uiConfirmation(player, "Reset all games?", onAccept, onClose);
}
