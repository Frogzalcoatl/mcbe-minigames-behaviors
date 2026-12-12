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
import { gameTypesRunHub } from "../games/gameTypes";
import { getPlayerFromOrigin } from "../tools/shared/commandOrigin";

system.beforeEvents.startup.subscribe((event: StartupEvent): void => {
	event.customCommandRegistry.registerCommand(
		{
			description: "Transfer to hub.",
			name: `${minigames.namespace}:hub`,
			optionalParameters: [{ name: "id", type: CustomCommandParamType.Integer }],
			permissionLevel: CommandPermissionLevel.Any,
		},
		(origin: CustomCommandOrigin, displayIndex = 1): CustomCommandResult | undefined => {
			const player: Player | null = getPlayerFromOrigin(origin);
			if (player === null) {
				return {
					message: "No valid player for hub transfer",
					status: CustomCommandStatus.Failure,
				};
			}
			system.run(() => {
				gameTypesRunHub(player, displayIndex);
			});
			return {
				status: CustomCommandStatus.Success,
			};
		},
	);
});
