import { type Entity, EntityComponentTypes, type Vector3 } from "@minecraft/server";
import type { MinecraftEntityTypes } from "@minecraft/vanilla-data";

export function throwFireballFromEntity(
	entity: Entity,
	fireballTypeId:
		| MinecraftEntityTypes.SmallFireball
		| MinecraftEntityTypes.DragonFireball
		| MinecraftEntityTypes.Fireball,
	speed: number,
): void {
	const headLocation: Vector3 = entity.getHeadLocation();
	const fireballEntity: Entity = entity.dimension.spawnEntity(fireballTypeId, {
		x: headLocation.x,
		y: headLocation.y,
		z: headLocation.z,
	});
	const projectile = fireballEntity.getComponent(EntityComponentTypes.Projectile);
	if (projectile !== undefined) {
		projectile.owner = entity;
		const viewDirection: Vector3 = entity.getViewDirection();
		projectile.shoot({
			x: viewDirection.x * speed,
			y: viewDirection.y * speed,
			z: viewDirection.z * speed,
		});
	}
}
