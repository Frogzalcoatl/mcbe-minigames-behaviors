import { type PlayerSpawnAfterEvent, world } from "@minecraft/server";
import { GameType, queueGameType } from "../shared/gameTypes";
import { MainHub } from "./mainHub";

const hubCount = 1;

for (let i = 1; i <= hubCount; i++) {
	new MainHub(`main_hub_${i}`, { x: 0.5, y: 0, z: 0.5 });
}

world.afterEvents.playerSpawn.subscribe((event: PlayerSpawnAfterEvent) => {
	if (!event.initialSpawn) {
		return;
	}
	queueGameType(GameType.MainHub, event.player);
});

world.afterEvents.worldLoad.subscribe(() => {
	for (const p of world.getAllPlayers()) {
		queueGameType(GameType.MainHub, p);
	}
});
