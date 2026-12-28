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
import { minigames } from "../config";
import { getPlayerFromOrigin } from "../tools/commands/commandOrigin";
import { Game, GameJoinResult } from "../tools/minigames/game";

system.beforeEvents.startup.subscribe((event: StartupEvent): void => {
	event.customCommandRegistry.registerCommand(
		{
			description: "Warp to another player.",
			mandatoryParameters: [{ name: "player", type: CustomCommandParamType.PlayerSelector }],
			name: `${minigames.namespace}:warp`,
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
				player.sendMessage(`§dWarping to §e${warpPlayer.name}`);
				const game = Game.findPlayer(warpPlayer.id);
				if (game === undefined || game.canJoin(player) === GameJoinResult.Failure) {
					player.sendMessage(`§cUnable to join ${warpPlayer.name}`);
					return;
				}
				game.join(player);
			});
			return {
				status: CustomCommandStatus.Success,
			};
		},
	);
});
