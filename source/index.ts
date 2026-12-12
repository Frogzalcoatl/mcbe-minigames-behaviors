import "./structures/index";
import "./items";

import { type PlayerSpawnAfterEvent, world } from "@minecraft/server";
import { MainHub } from "./games/mainHub";
import { teleportLocationDefault } from "./tools/shared/locations";

const mainHub = new MainHub("main_hub_1", teleportLocationDefault());

world.afterEvents.playerSpawn.subscribe((event: PlayerSpawnAfterEvent) => {
	if (!event.initialSpawn) {
		return;
	}
	mainHub.join(event.player);
});

world.afterEvents.worldLoad.subscribe(() => {
	// mainHub.reset();
	for (const p of world.getAllPlayers()) {
		mainHub.join(p);
	}
});
