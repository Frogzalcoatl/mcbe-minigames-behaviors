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
import { uiDimensions } from "../gui/ui/dimensions";
import { getPlayerFromOrigin } from "../tools/commands/commandOrigin";
import { getDimensionSafe } from "../tools/world/getDimensionSafe";

system.beforeEvents.startup.subscribe((event: StartupEvent): void => {
	event.customCommandRegistry.registerCommand(
		{
			description: "Switch to a different dimension.",
			name: `${minigames.namespace}:dimensions`,
			optionalParameters: [{ name: "id", type: CustomCommandParamType.String }],
			permissionLevel: CommandPermissionLevel.Any,
		},
		(origin: CustomCommandOrigin, id?: string): CustomCommandResult | undefined => {
			const player: Player | null = getPlayerFromOrigin(origin);
			if (player === null) {
				return {
					message: "No valid player for dimension transfer",
					status: CustomCommandStatus.Failure,
				};
			}
			if (id === undefined) {
				system.run(() => {
					uiDimensions(player);
				});
				return {
					status: CustomCommandStatus.Success,
				};
			}
			system.run(() => {
				const dimension = getDimensionSafe(id);
				if (dimension === undefined) {
					player.sendMessage(`§cDimension ID "${id}§r§c" is invalid`);
					return;
				}
				player.teleport(player.location, { dimension });
			});
			return {
				status: CustomCommandStatus.Success,
			};
		},
	);
});
