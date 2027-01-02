import type { Player } from "@minecraft/server";
import { Game, GameJoinResult, GameState } from "../../tools/minigames/game";
import { getGameTypeData } from "./gameTypes";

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

export function queueWithPlayersWaiting<T extends Game>(
	player: Player,
	games: readonly T[],
	gameType: string,
): GameJoinResult {
	const currentGame = Game.findPlayer(player.id);
	const shouldIgnoreCurrentGame = currentGame !== undefined && currentGame.type === gameType;

	const waitingGames: Game[] = [];
	const emptyGames: Game[] = [];
	for (const game of games) {
		if (
			game.state !== GameState.Open ||
			game.canJoin(player) !== GameJoinResult.Success ||
			(shouldIgnoreCurrentGame && game.id === currentGame.id)
		) {
			continue;
		}
		const players = game.players;
		if (players.size > 0) {
			waitingGames.push(game);
		} else {
			emptyGames.push(game);
		}
	}
	// Sorts in descending order of player counts
	waitingGames.sort((a, b) => b.players.size - a.players.size);
	for (const game of waitingGames) {
		if (game.join(player) === GameJoinResult.Success) {
			return GameJoinResult.Success;
		}
	}
	const randomIndex = Math.floor(Math.random() * emptyGames.length);
	for (let i = 0; i < emptyGames.length; i++) {
		const current = emptyGames[(randomIndex + i) % emptyGames.length];
		if (current === undefined) {
			continue;
		}
		if (current.join(player) === GameJoinResult.Success) {
			return GameJoinResult.Success;
		}
	}
	player.sendMessage(`§cUnable to queue: ${getGameTypeData(gameType)?.displayName ?? gameType}`);
	return GameJoinResult.Failure;
}
