import { world } from "@minecraft/server";
import { minigames } from "../config";
import { deathMessageFormat } from "../tools/helpers/textFormatting";
import type { HitterClearEvent, HitterSetEvent, KillTrackerDeathEvent } from "../tools/killTracker";

minigames.killTracker.onHitterClear.subscribe((event: HitterClearEvent): void => {
	const player = world.getEntity(event.playerId);
	const oldHitter = world.getEntity(event.oldHitterId);
	world.sendMessage(`Hitter Cleared: ${oldHitter?.nameTag} on ${player?.nameTag}`);
});

minigames.killTracker.onHitterSet.subscribe((event: HitterSetEvent): void => {
	world.sendMessage(`Hitter Set: ${event.hitter.nameTag} on ${event.player.nameTag}`);
});

minigames.killTracker.onDeath.subscribe((event: KillTrackerDeathEvent): void => {
	const deadName: string = world.getEntity(event.deadPlayerId)?.nameTag ?? event.deadPlayerName;
	let killerName: string | null = null;
	if (event.killerId !== undefined) {
		killerName = world.getEntity(event.killerId)?.nameTag ?? null;
	}
	world.sendMessage(deathMessageFormat(deadName, killerName, event.cause, "§7"));
});
