import type { Player } from "@minecraft/server";
import { Game, GameJoinResult } from "../../tools/minigames/game";

export function playerGameWarp(player: Player, toPlayer: Player): void {
	const game = Game.findPlayer(toPlayer.id);
	if (
		game === undefined ||
		game.canJoin(player) === GameJoinResult.Failure ||
		game.join(player) === GameJoinResult.Failure
	) {
		player.sendMessage(`§cUnable to warp to ${toPlayer.name}`);
	} else {
		player.sendMessage(`§bWarped to §d${toPlayer.name}`);
		toPlayer.sendMessage(`§d${player.name}§r§b warped to your game!`);
	}
}
