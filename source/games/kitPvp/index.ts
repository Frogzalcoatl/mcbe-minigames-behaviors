import { type Player, world } from "@minecraft/server";
import { GameType, gameTypeRegisterInfo } from "../gameTypes";
import { queueRandomSkipCanJoin } from "../queuePresets";
import { settingsFormResetButtons } from "../settingsPresets";
import { KitPvpArena } from "./arena";
import { KitPvpHub } from "./hub";
import { getKitBlaze } from "./kits/blaze";
import { getKitBreeze } from "./kits/breeze";
import { getKitFisherman } from "./kits/fisherman";
import { getKitLancer } from "./kits/lancer";
import { getKitPoseidon } from "./kits/poseidon";
import { getKitRabbit } from "./kits/rabbit";
import { getKitSkirmisher } from "./kits/skirmisher";
import { getKitSnowman } from "./kits/snowman";

gameTypeRegisterInfo(GameType.KitPvpHub, {
	displayName: "KitPvp",
	icon: "textures/items/blaze_powder.png",
	isPublic: true,
	queue: queueRandomSkipCanJoin,
	async settingsForm(viewer: Player): Promise<void> {
		settingsFormResetButtons(viewer, GameType.KitPvpHub);
	},
});

const hub = new KitPvpHub("kit_1", "kit_arena_1");
const arena = new KitPvpArena("kit_arena_1", "kit_1");
arena.spawnPoints.push({ facing: { x: 323, y: 9, z: 204 }, pos: { x: 323, y: 9, z: 204 } });

world.afterEvents.worldLoad.subscribe(() => {
	hub.kits.push(
		getKitBlaze(),
		getKitBreeze(),
		getKitFisherman(),
		getKitLancer(),
		getKitPoseidon(),
		getKitRabbit(),
		getKitSkirmisher(),
		getKitSnowman(),
	);
});
