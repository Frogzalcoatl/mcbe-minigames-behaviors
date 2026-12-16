import "./kits";
import "./maps";

import { Duels } from "./duels";
import { DuelsMap } from "./maps";

let gameCount = 5;

if (gameCount < 1) {
	gameCount = 1;
}

for (let i = 1; i <= gameCount; i++) {
	new Duels(`duels_${i}`, DuelsMap.Mangrove);
}
