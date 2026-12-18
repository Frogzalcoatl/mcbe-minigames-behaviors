import { type Dimension, world } from "@minecraft/server";

export function getDimensionSafe(dimensionId: string): Dimension | undefined {
	try {
		return world.getDimension(dimensionId);
	} catch (_error) {
		return undefined;
	}
}
