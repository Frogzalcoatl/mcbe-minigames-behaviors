import {
	Player,
	type PlayerDimensionChangeAfterEvent,
	type ProjectileHitEntityAfterEvent,
	world,
} from "@minecraft/server";
import { MinecraftEntityTypes } from "@minecraft/vanilla-data";

world.afterEvents.projectileHitBlock.subscribe((event) => {
	if (event.projectile.isValid && event.projectile.typeId === MinecraftEntityTypes.Arrow) {
		event.projectile.remove();
	}
});

world.afterEvents.playerDimensionChange.subscribe(
	(event: PlayerDimensionChangeAfterEvent): void => {
		event.player.stopSound("portal.travel");
	},
);

world.afterEvents.projectileHitEntity.subscribe((event: ProjectileHitEntityAfterEvent): void => {
	if (
		event.projectile.isValid &&
		event.projectile.typeId !== MinecraftEntityTypes.FishingHook &&
		event.source instanceof Player
	) {
		event.source.playSound("random.orb");
	}
});
