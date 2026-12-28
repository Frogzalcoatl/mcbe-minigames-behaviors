import type { DimensionLocation } from "@minecraft/server";
import { minigames } from "../config";
import { spreadParticles } from "../tools/entities/particles";
import type { MountDespawnBeforeEvent } from "../tools/entities/temporaryMountManager";

minigames.temporaryMounts.despawnBeforeEvent.subscribe((event: MountDespawnBeforeEvent): void => {
	if (event.fromWorldRestart) {
		return;
	}
	const location: DimensionLocation = {
		dimension: event.mount.dimension,
		x: event.mount.location.x,
		y: event.mount.location.y,
		z: event.mount.location.z,
	};
	location.dimension.playSound("random.fizz", event.mount.location);
	spreadParticles("minecraft:dust_plume", location.dimension, location, 1, 1, 20);
});
