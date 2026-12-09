import { type PlayerSpawnAfterEvent, world } from "@minecraft/server";
import { mainHub } from "./games/mainHub";
import { Minigames } from "./minigames";

// biome-ignore lint/style/useExportsLast: Need to run init() below
export const minigames = new Minigames({
	chatCooldownTicks: 10,
	combatCooldownTicks: 140,
	namespace: "mg",
});
minigames.init();

world.afterEvents.playerSpawn.subscribe((event: PlayerSpawnAfterEvent): void => {
	if (event.initialSpawn) {
		mainHub.queue(event.player);
	}
});

world.afterEvents.worldLoad.subscribe(() => {
	for (const p of world.getAllPlayers()) {
		mainHub.queue(p);
	}
});
