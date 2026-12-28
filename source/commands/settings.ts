import {
	CommandPermissionLevel,
	type CustomCommandOrigin,
	type CustomCommandResult,
	CustomCommandStatus,
	type Player,
	type StartupEvent,
	system,
} from "@minecraft/server";
import { minigames } from "../config";
import { uiWorldSettings } from "../gui/ui/worldSettings";
import { getPlayerFromOrigin } from "../tools/commands/commandOrigin";

system.beforeEvents.startup.subscribe((event: StartupEvent): void => {
	event.customCommandRegistry.registerCommand(
		{
			description: "Manage world settings.",
			name: `${minigames.namespace}:settings`,
			permissionLevel: CommandPermissionLevel.Admin,
		},
		(origin: CustomCommandOrigin): CustomCommandResult | undefined => {
			const player: Player | null = getPlayerFromOrigin(origin);
			if (player === null) {
				return {
					message: "No valid player for ui",
					status: CustomCommandStatus.Failure,
				};
			}
			system.run(() => {
				uiWorldSettings(player);
			});
			return { status: CustomCommandStatus.Success };
		},
	);
});
