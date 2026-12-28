import {
	type Dimension,
	type Entity,
	type PlayerDimensionChangeAfterEvent,
	type TeleportOptions,
	type Vector3,
	world,
} from "@minecraft/server";

export function vector3ToString(v: Vector3): string {
	return `${v.x} ${v.y} ${v.z}`;
}

export function vector3Distance(from: Vector3, to: Vector3): number {
	const dx: number = from.x - to.x;
	const dy: number = from.y - to.y;
	const dz: number = from.z - to.z;
	return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

export function vector3Center(min: Vector3, max: Vector3): Vector3 {
	return {
		x: (max.x - min.x) / 2 + min.x,
		y: (max.y - min.y) / 2 + min.y,
		z: (max.z - min.z) / 2 + min.z,
	};
}

export interface TeleportLocation {
	facing: Vector3;
	pos: Vector3;
}

export function teleportLocationToString(l: TeleportLocation): string {
	return `${vector3ToString(l.pos)} (Facing ${vector3ToString(l.facing)})`;
}

export function teleportLocationDefault(): TeleportLocation {
	return {
		facing: { x: 0.5, y: 0, z: 0.5 },
		pos: { x: 0.5, y: 0, z: 0.5 },
	};
}

export function teleportLocation(
	entity: Entity,
	loc: TeleportLocation,
	dimension?: Dimension,
): void {
	const options: TeleportOptions = {
		facingLocation: loc.facing,
	};
	if (dimension !== undefined) {
		options.dimension = dimension;
		if (dimension.id !== entity.dimension.id) {
			// facingLocation is not properly set on dimension transfer, so tp again after they have loaded into new dimension.
			const definedDimension = dimension;
			world.afterEvents.playerDimensionChange.subscribe(function dimensionTransferCallback(
				event: PlayerDimensionChangeAfterEvent,
			): void {
				if (event.toDimension.id === definedDimension.id) {
					entity.teleport(loc.pos, options);
				}
				world.afterEvents.playerDimensionChange.unsubscribe(dimensionTransferCallback);
			});
		}
	}
	entity.teleport(loc.pos, options);
}
