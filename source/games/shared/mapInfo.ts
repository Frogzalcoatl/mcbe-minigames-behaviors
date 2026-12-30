import type { Vector3 } from "@minecraft/server";

export interface MinigamesMapInfo {
	readonly area: {
		readonly from: Vector3;
		readonly to: Vector3;
	};
	readonly builders: string[];
	readonly name: string;
}
