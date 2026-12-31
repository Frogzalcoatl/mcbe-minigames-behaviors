import { CommandPermissionLevel } from "@minecraft/server";
import { Minigames } from "./minigames";

// biome-ignore lint/style/useExportsLast: Non export line "minigames.init()" is needed
export const minigames = new Minigames({
	chatCooldownTicks: 10,
	commandPermissions: {
		simulatedPlayers: CommandPermissionLevel.Admin,
		structures: CommandPermissionLevel.Admin,
	},
	debugMode: true,
	namespace: "mg",
});
minigames.init();
