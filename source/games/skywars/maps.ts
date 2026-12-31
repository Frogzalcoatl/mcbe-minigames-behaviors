/** biome-ignore-all lint/style/useNamingConvention: enum style */
/** biome-ignore-all lint/style/useExportsLast: Exported type declared at top and used below */
/** biome-ignore-all assist/source/useSortedKeys: enum style */

import type { Vector3 } from "@minecraft/server";
import type { GameMapData } from "../../tools/minigames/gameMapManager";
import type { TeleportLocation } from "../../tools/world/locations";
import { SkyWars } from "./skywars";

export const SkyWarsMap = {
	Exotic: 0,
} as const;
export type SkyWarsMap = (typeof SkyWarsMap)[keyof typeof SkyWarsMap];

export interface SkyWarsMapData extends GameMapData {
	readonly spawnPoints: Vector3[];
	readonly waitingRoomSpawn: TeleportLocation;
}

SkyWars.maps = [
	{
		builders: ["Frogzalcoatl"],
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
			{
				id: "frogzalcoatl:skywars/waitingArea",
				relativePos: { x: -9, y: -2, z: -9 },
			},
		],
		waitingRoomSpawn: { pos: { x: 0.5, y: 0, z: 0.5 }, facing: { x: 1.5, y: 0, z: 0.5 } },
		pos: { x: 0, y: 0, z: 0 },
	},
];
