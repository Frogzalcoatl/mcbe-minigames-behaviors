import { Player, world } from "@minecraft/server";
import { GuiPreference, getGuiPreference } from "../gui/guiPreference";
import type {
	VotingManager,
	VotingManagerRemoveEvent,
	VotingManagerSetEvent,
} from "../tools/minigames/votingManager";

export function onVoteSetDefault<T>(event: VotingManagerSetEvent<T>): void {
	event.player.sendMessage(`§7Voted for: §e${event.voteValue.displayName}`);
	event.player.playSound("note.pling", { pitch: 2, volume: 0.5 });
}

export function onVoteRemoveDefault<T>(event: VotingManagerRemoveEvent<T>): void {
	if (!event.triggeredByForm) {
		return;
	}
	let player: Player | undefined;
	if (typeof event.player !== "string") {
		player = event.player;
	} else {
		const entity = world.getEntity(event.player);
		if (entity instanceof Player) {
			player = entity;
		}
	}
	if (player !== undefined) {
		player.sendMessage(`§cRemoved vote for: §e${event.oldVoteValue.displayName}`);
		player.playSound("mob.enderman.portal", { pitch: 0.5, volume: 0.5 });
	}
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
