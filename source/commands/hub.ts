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
import { sendToHub } from "../games/shared/gameTypes";
import { getPlayerFromOrigin } from "../tools/commands/commandOrigin";

system.beforeEvents.startup.subscribe((event: StartupEvent): void => {
	event.customCommandRegistry.registerCommand(
		{
			description: "Transfer to hub.",
			name: `${minigames.namespace}:hub`,
			optionalParameters: [{ name: "id", type: CustomCommandParamType.Integer }],
			permissionLevel: CommandPermissionLevel.Any,
		},
		(origin: CustomCommandOrigin, displayIndex?: number): CustomCommandResult | undefined => {
			const player: Player | null = getPlayerFromOrigin(origin);
			if (player === null) {
				return {
					message: "No valid player for hub transfer",
					status: CustomCommandStatus.Failure,
				};
			}
			system.run(() => {
				sendToHub(player, displayIndex);
			});
			return {
				status: CustomCommandStatus.Success,
			};
		},
	);
});
