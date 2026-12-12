import { type Player, type PlayerSpawnAfterEvent, world } from "@minecraft/server";
import { teleportLocationDefault } from "../../tools/shared/locations";
import { GameType, gameTypeRegisterInfo } from "../gameTypes";
import { queueRandomSkipCanJoin } from "../queuePresets";
import { settingsFormResetButtons } from "../settingsPresets";
import { MainHub } from "./mainHub";

gameTypeRegisterInfo(GameType.MainHub, {
	displayName: "Main Hub",
	icon: "textures/items/ender_eye.png",
	isPublic: true,
	queue: queueRandomSkipCanJoin,
	async settingsForm(viewer: Player): Promise<void> {
		settingsFormResetButtons(viewer, GameType.MainHub);
	},
});

const mainHub = new MainHub("main_hub_1", teleportLocationDefault());

for (let i = 2; i <= 5; i++) {
	new MainHub(`main_hub_${i}`, teleportLocationDefault());
}

world.afterEvents.playerSpawn.subscribe((event: PlayerSpawnAfterEvent) => {
	if (!event.initialSpawn) {
		return;
	}
	mainHub.join(event.player);
});

world.afterEvents.worldLoad.subscribe(() => {
	for (const p of world.getAllPlayers()) {
		mainHub.join(p);
	}
});
