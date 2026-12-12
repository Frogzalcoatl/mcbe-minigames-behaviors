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
import { type GameType, gameTypeQueue, gameTypesArrFilterPublicity } from "../games/gameTypes";
import { getPlayerFromOrigin } from "../tools/shared/commandOrigin";

system.beforeEvents.startup.subscribe((event: StartupEvent): void => {
	const enumName = `${minigames.namespace}:game_types`;
	event.customCommandRegistry.registerEnum(enumName, gameTypesArrFilterPublicity(true));
	event.customCommandRegistry.registerCommand(
		{
			description: "Join a game queue.",
			mandatoryParameters: [{ name: enumName, type: CustomCommandParamType.Enum }],
			name: `${minigames.namespace}:q`,
			permissionLevel: CommandPermissionLevel.Any,
		},
		(origin: CustomCommandOrigin, gameType: GameType): CustomCommandResult | undefined => {
			const player: Player | null = getPlayerFromOrigin(origin);
			if (player === null) {
				return {
					message: "No valid player to queue",
					status: CustomCommandStatus.Failure,
				};
			}
			if (!gameTypesArrFilterPublicity(true).includes(gameType)) {
				return {
					message: `Invalid game type "${gameType}"`,
					status: CustomCommandStatus.Failure,
				};
			}
			system.run(() => {
				gameTypeQueue(gameType, player);
			});
			return {
				status: CustomCommandStatus.Success,
			};
		},
	);
});
