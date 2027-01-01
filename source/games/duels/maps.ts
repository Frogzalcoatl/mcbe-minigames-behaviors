/** biome-ignore-all lint/style/useNamingConvention: enum style */
/** biome-ignore-all lint/style/useExportsLast: Exported type declared at top and used below */
/** biome-ignore-all assist/source/useSortedKeys: enum style */

import type { GameMapData } from "../../tools/minigames/gameMapManager";
import type { TeleportLocation } from "../../tools/world/locations";
import { Duels } from "./duels";

export const DuelsMap = {
	Mangrove: 0,
} as const;
export type DuelsMap = (typeof DuelsMap)[keyof typeof DuelsMap];

export interface DuelsMapData extends GameMapData {
	readonly spawnPoints: TeleportLocation[];
}

Duels.maps = [
	{
		builders: ["Frogzalcoatl"],
		name: "Mangrove",
		spawnPoints: [
			{
				facing: {
					x: -59.5,
					y: -1,
					z: 29.5,
				},
				pos: {
					x: -59.5,
					y: -1,
					z: 30.5,
				},
			},
			{
				facing: {
					x: -59.5,
					y: -1,
					z: -21.5,
				},
				pos: {
					x: -59.5,
					y: -1,
					z: -22.5,
				},
			},
		],
		structures: [
			{
				id: "frogzalcoatl:duels/mangrove",
				relativePos: { x: -133, y: -3, z: -68 },
			},
		],
		pos: { x: 10000, y: 0, z: 10000 },
	},
];
