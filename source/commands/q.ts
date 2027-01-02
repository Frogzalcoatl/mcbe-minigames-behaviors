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
import { type GameType, gameTypesArrByPublicity, queueGameType } from "../games/shared/gameTypes";
import { uiTeleporter } from "../gui/ui/teleporter";
import { getPlayerFromOrigin } from "../tools/commands/commandOrigin";

system.beforeEvents.startup.subscribe((event: StartupEvent): void => {
	const enumName = `${frogland.namespace}:game_types`;
	event.customCommandRegistry.registerEnum(enumName, gameTypesArrByPublicity(true));
	event.customCommandRegistry.registerCommand(
		{
			description: "Join a game queue.",
			name: `${frogland.namespace}:q`,
			optionalParameters: [{ name: enumName, type: CustomCommandParamType.Enum }],
			permissionLevel: CommandPermissionLevel.Any,
		},
		(origin: CustomCommandOrigin, gameType?: GameType): CustomCommandResult | undefined => {
			const player: Player | null = getPlayerFromOrigin(origin);
			if (player === null) {
				return {
					message: "No valid player to queue",
					status: CustomCommandStatus.Failure,
				};
			}
			if (gameType === undefined) {
				system.run(() => {
					if (player.getGameMode() === GameMode.Spectator) {
						return;
					}
					uiTeleporter(player);
				});
				return {
					status: CustomCommandStatus.Success,
				};
			}
			if (!gameTypesArrByPublicity(true).includes(gameType)) {
				return {
					message: `Invalid game type "${gameType}"`,
					status: CustomCommandStatus.Failure,
				};
			}
			system.run(() => {
				queueGameType(gameType, player);
			});
			return {
				status: CustomCommandStatus.Success,
			};
		},
	);
});
