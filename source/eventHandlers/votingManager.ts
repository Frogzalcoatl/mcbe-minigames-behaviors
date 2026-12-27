import type { VotingManagerEvent } from "../tools/votingManager";

export function onVoteDefault<T>(event: VotingManagerEvent<T>): void {
	event.player.sendMessage(`§7Voted for: §e${event.voteValue.displayName}`);
	event.player.playSound("note.pling", { pitch: 2, volume: 0.5 });
}
