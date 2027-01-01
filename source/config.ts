import { CommandPermissionLevel } from "@minecraft/server";
import { FrogLand } from "./frogland";

// biome-ignore lint/style/useExportsLast: Non export line "frogland.init()" is needed
export const frogland = new FrogLand({
	chatCooldownTicks: 10,
	commandPermissions: {
		simulatedPlayers: CommandPermissionLevel.Admin,
		structures: CommandPermissionLevel.Admin,
	},
	debugMode: true,
	namespace: "fl",
});
frogland.init();
