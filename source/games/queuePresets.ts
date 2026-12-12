import type { Player } from "@minecraft/server";
import { Game, GameJoinResult } from "../tools/game";

// Queues a random game if player is currently in a different type.
// If player is in the same game type they simply rejoin their current instance.
export function queueRandomFromDiffGameType(
	player: Player,
	games: readonly Game[],
): GameJoinResult {
	let type: string | undefined;
	for (const game of games) {
		type = game.type;
		break;
	}
	if (type !== undefined) {
		const playerGame = Game.findPlayer(player.id);
		if (playerGame !== undefined && playerGame.type === type) {
			return playerGame.join(player);
		}
	}
	const randomIndex = Math.floor(Math.random() * games.length);
	for (let i = 0; i < games.length; i++) {
		// Loop through all of them in case player cannot join randomIndex for some reason
		const current = games[(i + randomIndex) % games.length];
		if (current === undefined) {
			continue;
		}
		if (current.join(player) === GameJoinResult.Success) {
			return GameJoinResult.Success;
		}
	}
	return GameJoinResult.Failure;
}
