import type { Player } from "@minecraft/server";
import { GuiPreference, getGuiPreference } from "../gui/guiPreference";
import type { VotingManager, VotingManagerEvent } from "../tools/minigames/votingManager";

export function onVoteDefault<T>(event: VotingManagerEvent<T>): void {
	event.player.sendMessage(`§7Voted for: §e${event.voteValue.displayName}`);
	event.player.playSound("note.pling", { pitch: 2, volume: 0.5 });
}

export function openVoteUi<T>(player: Player, votingManager: VotingManager<T>): void {
	player.playSound("random.pop", { pitch: 0.5, volume: 0.5 });
	const preference = getGuiPreference(player);
	if (preference === GuiPreference.Container) {
		votingManager.openContainerUi(player);
	} else {
		votingManager.openForm(player);
	}
}
