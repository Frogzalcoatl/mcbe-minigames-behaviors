import {
	CommandPermissionLevel,
	type CustomCommandOrigin,
	CustomCommandParamType,
	type CustomCommandResult,
	CustomCommandStatus,
	GameMode,
	type Player,
	type StartupEvent,
	system,
} from "@minecraft/server";
import { frogland } from "../config";
import { uiPlayerProfile } from "../gui/ui/playerProfile";
import { getPlayerFromOrigin } from "../tools/commands/commandOrigin";

system.beforeEvents.startup.subscribe((event: StartupEvent): void => {
	event.customCommandRegistry.registerCommand(
		{
			description: "View a player profile.",
			name: `${frogland.namespace}:profile`,
			optionalParameters: [{ name: "player", type: CustomCommandParamType.PlayerSelector }],
			permissionLevel: CommandPermissionLevel.Any,
		},
		(origin: CustomCommandOrigin, players?: Player[]): CustomCommandResult | undefined => {
			const viewer: Player | null = getPlayerFromOrigin(origin);
			if (viewer === null) {
				return {
					message: "No valid player for form",
					status: CustomCommandStatus.Failure,
				};
			}
			if (players === undefined) {
				system.run(() => {
					if (viewer.getGameMode() === GameMode.Spectator) {
						return;
					}
					uiPlayerProfile(viewer, viewer, false);
				});
				return {
					status: CustomCommandStatus.Success,
				};
			} else if (players.length > 1) {
				return {
					message: "Cannot select more than one player",
					status: CustomCommandStatus.Failure,
				};
			}
			const player: Player | undefined = players[0];
			if (player === undefined) {
				return {
					message: "No valid player selected",
					status: CustomCommandStatus.Failure,
				};
			} else {
				system.run(() => {
					if (viewer.getGameMode() === GameMode.Spectator) {
						return;
					}
					uiPlayerProfile(viewer, player, false);
				});
				return {
					status: CustomCommandStatus.Success,
				};
			}
		},
	);
});
