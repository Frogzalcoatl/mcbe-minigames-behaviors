import type { Player } from "@minecraft/server";
import { type Game, GameJoinResult } from "../tools/game/game";

export function queueRandomSkipCanJoin(player: Player, games: readonly Game[]): GameJoinResult {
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
