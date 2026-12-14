import type { Vector3 } from "@minecraft/server";
import type { TeleportLocation } from "../../tools/shared/locations";

export interface DuelsMap {
	area: {
		from: Vector3;
		to: Vector3;
	};
	builders: string[];
	name: string;
	spawnPoints: {
		player1: TeleportLocation;
		player2: TeleportLocation;
		waitingRoom: TeleportLocation;
	};
	structure: {
		id: string;
		location: Vector3;
	};
}

export const duelsMapMangrove: DuelsMap = {
	area: {
		from: { x: -100, y: -64, z: -100 },
		to: { x: 100, y: 64, z: 100 },
	},
	builders: ["Frogzalcoatl"],
	name: "Mangrove",
	spawnPoints: {
		player1: {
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
		player2: {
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
		waitingRoom: {
			facing: { x: 0.5, y: 0, z: 1 },
			pos: { x: 0.5, y: 0, z: 0.5 },
		},
	},
	structure: {
		id: "frogzalcoatl/duels/mangrove",
		location: { x: -133, y: -3, z: -68 },
	},
};
