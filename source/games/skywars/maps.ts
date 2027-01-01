/** biome-ignore-all lint/style/useNamingConvention: enum style */
/** biome-ignore-all lint/style/useExportsLast: Exported type declared at top and used below */
/** biome-ignore-all assist/source/useSortedKeys: enum style */

import type { Vector3 } from "@minecraft/server";
import type { GameMapData } from "../../tools/minigames/gameMapManager";
import { SkyWars } from "./skywars";

export const SkyWarsMap = {
	Exotic: 0,
} as const;
export type SkyWarsMap = (typeof SkyWarsMap)[keyof typeof SkyWarsMap];

export interface SkyWarsMapData extends GameMapData {
	readonly facingLocation: Vector3;
	readonly spawnPoints: Vector3[];
}

SkyWars.maps = [
	{
		builders: ["Frogzalcoatl"],
		facingLocation: { x: 0, y: -55, z: 0 },
		spawnPoints: [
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
		structures: [
			{
				id: "frogzalcoatl:skywars/exotic",
				relativePos: { x: -63, y: -64, z: -63 },
			},
		],
		pos: { x: 10000, y: 0, z: 10000 },
	},
];
