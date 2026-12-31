/** biome-ignore-all lint/style/useNamingConvention: enum style */
/** biome-ignore-all lint/style/useExportsLast: Exported type declared at top and used below */
/** biome-ignore-all assist/source/useSortedKeys: enum style */

import type { Vector3 } from "@minecraft/server";
import type { TeleportLocation } from "../../tools/world/locations";
import type { MinigamesMapInfo } from "../shared/mapInfo";
import { SkyWars } from "./skywars";

export const SkyWarsMap = {
	Exotic: 1,
} as const;
export type SkyWarsMap = (typeof SkyWarsMap)[keyof typeof SkyWarsMap];

export interface SkyWarsMapInfo extends MinigamesMapInfo {
	mapSpawnpoints: Vector3[];
	mapStructure: {
		id: string;
		relativeLocation: Vector3;
	};
	waitingRoomSpawn: TeleportLocation;
	waitingRoomStructure: {
		id: string;
		relativeLocation: Vector3;
	};
}

SkyWars.maps = {
	[SkyWarsMap.Exotic]: {
		area: {
			from: { x: 96, y: 128, z: 96 },
			to: { x: -96, y: -96, z: -96 },
		},
		builders: ["Frogzalcoatl"],
		mapSpawnpoints: [
			{ x: 10, y: -55, z: 46 },
			{ x: -10, y: -55, z: -46 },
			{ x: -10, y: -55, z: 46 },
			{ x: 10, y: -55, z: -46 },
			{ x: -29, y: -55, z: 43 },
			{ x: 29, y: -55, z: -43 },
			{ x: -43, y: -55, z: 29 },
			{ x: 43, y: -55, z: -29 },
			{ x: -46, y: -55, z: 10 },
			{ x: 46, y: -55, z: -10 },
			{ x: -46, y: -55, z: -10 },
			{ x: 46, y: -55, z: 10 },
			{ x: -43, y: -55, z: -29 },
			{ x: 43, y: -55, z: 29 },
			{ x: -29, y: -55, z: -43 },
			{ x: 29, y: -55, z: 43 },
		],
		name: "Exotic",
		mapStructure: {
			id: "frogzalcoatl:skywars/exotic",
			relativeLocation: { x: -63, y: -64, z: -63 },
		},
		waitingRoomSpawn: { pos: { x: 0.5, y: 0, z: 0.5 }, facing: { x: 1.5, y: 0, z: 0.5 } },
		waitingRoomStructure: {
			id: "frogzalcoatl:skywars/waitingArea",
			relativeLocation: { x: -9, y: -2, z: -9 },
		},
	},
};
