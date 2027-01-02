import {
	CommandPermissionLevel,
	type CustomCommandOrigin,
	CustomCommandParamType,
	type CustomCommandResult,
	CustomCommandStatus,
	type Player,
	type StartupEvent,
	system,
} from "@minecraft/server";
import { frogland } from "../config";
import { playerGameWarp } from "../games/shared/warp";
import { getPlayerFromOrigin } from "../tools/commands/commandOrigin";

system.beforeEvents.startup.subscribe((event: StartupEvent): void => {
	event.customCommandRegistry.registerCommand(
		{
			description: "Warp to another player.",
			mandatoryParameters: [{ name: "player", type: CustomCommandParamType.PlayerSelector }],
			name: `${frogland.namespace}:warp`,
			permissionLevel: CommandPermissionLevel.Any,
		},
		(origin: CustomCommandOrigin, players: Player[]): CustomCommandResult => {
			const player = getPlayerFromOrigin(origin);
			if (player === null) {
				return {
					message: "No valid player to warp",
					status: CustomCommandStatus.Failure,
				};
			}
			if (players.length > 1) {
				return {
					message: "You can only select one player",
					status: CustomCommandStatus.Failure,
				};
			}
			const firstPlayer = players[0];
			if (firstPlayer === undefined) {
				return {
					message: "No valid player to warp to",
					status: CustomCommandStatus.Failure,
				};
			}
			const warpPlayer = firstPlayer;
			if (warpPlayer.id === player.id) {
				return {
					message: "You cannot warp to yourself",
					status: CustomCommandStatus.Failure,
				};
			}
			system.run(() => {
				playerGameWarp(player, warpPlayer);
			});
			return {
				status: CustomCommandStatus.Success,
			};
		},
	);
});
