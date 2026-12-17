import { type Player, system, world } from "@minecraft/server";
import { ActionFormData, type ActionFormResponse } from "@minecraft/server-ui";
import { ContainerUi } from "../../tools/containerUi";
import { showFormSafeAction } from "../../tools/shared/showFormSafe";
import { uiPlayerProfile } from "./playerProfile";

async function form(player: Player): Promise<void> {
	const form = new ActionFormData();
	form.title(`§0Players`);
	const worldPlayers: Player[] = world.getAllPlayers();
	for (const p of worldPlayers) {
		form.button(p.name);
	}
	const resp: ActionFormResponse = await showFormSafeAction(form, player);
	if (!player.isValid || resp.selection === undefined) {
		return;
	}
	const selectedPlayer: Player | undefined = worldPlayers[resp.selection];
	if (selectedPlayer === undefined || !selectedPlayer.isValid) {
		player.sendMessage("§cPlayer not found");
		return;
	} else {
		system.run(() => {
			uiPlayerProfile(player, selectedPlayer, true);
		});
	}
}

const containerUi = new ContainerUi(27, "Profiles");
world.afterEvents.worldLoad.subscribe(() => {});

export function uiAllProfiles(player: Player): void {}
