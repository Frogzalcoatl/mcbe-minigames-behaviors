import {
	type Dimension,
	type Entity,
	type PlayerDimensionChangeAfterEvent,
	type PlayerLeaveAfterEvent,
	type TeleportOptions,
	type Vector3,
	world,
} from "@minecraft/server";
import { MinecraftEntityTypes } from "@minecraft/vanilla-data";

export interface TeleportLocation {
	facing: Vector3;
	pos: Vector3;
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
	}
	if (entity.typeId !== MinecraftEntityTypes.Player || dimension === undefined) {
		entity.teleport(loc.pos, options);
		return;
	}
	// facingLocation is not properly set on dimension transfer, so tp players again after they have loaded into new dimension
	const dimensionChange = (event: PlayerDimensionChangeAfterEvent): void => {
		if (event.player.id === entity.id) {
			if (event.toDimension.id === dimension.id) {
				entity.teleport(loc.pos, options);
			}
			world.afterEvents.playerDimensionChange.unsubscribe(dimensionChange);
			world.afterEvents.playerLeave.unsubscribe(playerLeave);
		}
	};
	const playerLeave = (event: PlayerLeaveAfterEvent): void => {
		// Cancel second teleport on dimension change if player leaves before transferring dimensions
		if (event.playerId === entity.id) {
			world.afterEvents.playerDimensionChange.unsubscribe(dimensionChange);
			world.afterEvents.playerLeave.unsubscribe(playerLeave);
		}
	};
	world.afterEvents.playerDimensionChange.subscribe(dimensionChange);
	world.afterEvents.playerLeave.subscribe(playerLeave);
	entity.teleport(loc.pos, options);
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
