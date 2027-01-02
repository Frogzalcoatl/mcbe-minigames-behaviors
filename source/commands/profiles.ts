import {
	CommandPermissionLevel,
	type CustomCommandOrigin,
	type CustomCommandResult,
	CustomCommandStatus,
	GameMode,
	type StartupEvent,
	system,
} from "@minecraft/server";
import { frogland } from "../config";
import { uiAllProfiles } from "../gui/ui/allProfiles";
import { getPlayerFromOrigin } from "../tools/commands/commandOrigin";

system.beforeEvents.startup.subscribe((event: StartupEvent): void => {
	event.customCommandRegistry.registerCommand(
		{
			description: "View all player profiles.",
			name: `${frogland.namespace}:profiles`,
			permissionLevel: CommandPermissionLevel.Any,
		},
		(origin: CustomCommandOrigin): CustomCommandResult | undefined => {
			const viewer = getPlayerFromOrigin(origin);
			if (viewer === null) {
				return {
					message: "No valid player for form",
					status: CustomCommandStatus.Failure,
				};
			}
			system.run(() => {
				if (viewer.getGameMode() === GameMode.Spectator) {
					return;
				}
				uiAllProfiles(viewer);
			});
			return {
				status: CustomCommandStatus.Success,
			};
		},
	);
});
