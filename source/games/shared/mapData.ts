import type { GameMapData } from "../../tools/minigames/gameMapManager";

export interface FrogLandMapData extends GameMapData {
	readonly builders: string[];
	readonly name: string;
}

export function froglandMapMessage(map: FrogLandMapData): string {
	return `Map: §e${map.name} §7(Built by ${map.builders.join(", ")})`;
}
