import {
	CommandPermissionLevel,
	type CustomCommandOrigin,
	type CustomCommandResult,
	CustomCommandStatus,
	type StartupEvent,
	system,
} from "@minecraft/server";
import { minigames } from "../config";
import { uiAllProfiles } from "../gui/ui/allProfiles";
import { getPlayerFromOrigin } from "../tools/commands/commandOrigin";

system.beforeEvents.startup.subscribe((event: StartupEvent): void => {
	event.customCommandRegistry.registerCommand(
		{
			description: "View all player profiles.",
			name: `${minigames.namespace}:profiles`,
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
				uiAllProfiles(viewer);
			});
			return {
				status: CustomCommandStatus.Success,
			};
		},
	);
});
