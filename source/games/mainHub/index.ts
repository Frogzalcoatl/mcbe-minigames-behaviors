import { type PlayerSpawnAfterEvent, world } from "@minecraft/server";
import { teleportLocationDefault } from "../../tools/shared/locations";
import { GameType, queueGameType } from "../gameTypes";
import { MainHub } from "./mainHub";

let hubCount = 5;

if (hubCount < 1) {
	hubCount = 1;
}

for (let i = 1; i <= hubCount; i++) {
	new MainHub(`main_hub_${i}`, teleportLocationDefault());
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
