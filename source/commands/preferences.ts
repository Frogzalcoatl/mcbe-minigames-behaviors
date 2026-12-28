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
import { uiPreferences } from "../gui/ui/preferences";
import { getPlayerFromOrigin } from "../tools/commands/commandOrigin";

system.beforeEvents.startup.subscribe((event: StartupEvent): void => {
	event.customCommandRegistry.registerCommand(
		{
			description: "View your preferences.",
			name: `${minigames.namespace}:preferences`,
			permissionLevel: CommandPermissionLevel.Any,
		},
		(origin: CustomCommandOrigin): CustomCommandResult | undefined => {
			const viewer: Player | null = getPlayerFromOrigin(origin);
			if (viewer === null) {
				return {
					message: "No valid player for form",
					status: CustomCommandStatus.Failure,
				};
			}
			system.run(() => {
				uiPreferences(viewer);
			});
			return {
				status: CustomCommandStatus.Success,
			};
		},
	);
});
