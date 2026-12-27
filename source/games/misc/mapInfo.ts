import type { StructurePlaceOptions, Vector3 } from "@minecraft/server";
import type { TeleportLocation } from "../../tools/utils/locations";

export interface MinigamesMapInfo {
	readonly area: {
		readonly from: Vector3;
		readonly to: Vector3;
	};
	readonly builders: string[];
	readonly name: string;
	readonly spawnPoints: TeleportLocation[];
	readonly structures: { id: string; location: Vector3; options: StructurePlaceOptions }[];
	readonly waitingRoomSpawn: TeleportLocation;
}
