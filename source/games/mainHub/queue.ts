import type { Player } from "@minecraft/server";
import { type Game, GameJoinResult } from "../../tools/game/game";

export function mainHubQueue(player: Player, games: readonly Game[]): GameJoinResult {
	const randomIndex = Math.floor(Math.random() * games.length);
	for (let i = 0; i < games.length; i++) {
		// Loop through all of them in case player cannot join randomIndex for some reason
		const current = games[(i + randomIndex) % games.length];
		if (current === undefined) {
			continue;
		}
		if (current.join(player) === GameJoinResult.Success) {
			// Not checking current.canJoin() for MainHubs because players should theoretically
			// always be able to join a hub
			return GameJoinResult.Success;
		}
	}
	return GameJoinResult.Failure;
}
