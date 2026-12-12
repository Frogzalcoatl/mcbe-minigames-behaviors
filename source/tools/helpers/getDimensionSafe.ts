import { type Dimension, world } from "@minecraft/server";

export function getDimensionSafe(dimensionId: string): Dimension | undefined {
	try {
		return world.getDimension(dimensionId);
	} catch (error) {
		world.sendMessage(`§cFailed to get Dimension: §c"${dimensionId}": ${error}`);
		return undefined;
	}
}
