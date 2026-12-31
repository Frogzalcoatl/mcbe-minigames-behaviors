import { SkyWarsMap } from "./maps";
import { SkyWars } from "./skywars";

let gameCount = 1;

if (gameCount < 1) {
	gameCount = 1;
}

for (let i = 1; i <= gameCount; i++) {
	new SkyWars(`sky_${i}`, SkyWarsMap.Exotic);
}
