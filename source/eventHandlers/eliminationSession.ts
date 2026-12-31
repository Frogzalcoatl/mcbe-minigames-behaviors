import {
	EliminationSession,
	type EliminationSessionEndEvent,
} from "../tools/minigames/eliminationSession";

function getPositionList(
	event: EliminationSessionEndEvent,
	position: number,
	maxCharacters = 100,
): string {
	const requestedPlacements = EliminationSession.getPositionFromEvent(event, position);
	let list = "";
	for (const p of requestedPlacements) {
		if (list.length + p.playerName.length > maxCharacters) {
			list = list.slice(0, list.length - 2);
			list += "...";
			return list;
		}
		list += `${p.playerName}, `;
	}
	return list.slice(0, list.length - 2);
}

export function eliminationSessionPlacementMessage(event: EliminationSessionEndEvent): string {
	let message = "§a==============================";
	let firstPlace = "";
	let secondPlace = "";
	let thirdPlace = "";
	if (event.winners.length >= 1) {
		for (const winner of event.winners) {
			firstPlace += `${winner.name}, `;
		}
		firstPlace = firstPlace.slice(0, firstPlace.length - 2);
	} else {
		firstPlace = getPositionList(event, 1);
	}
	secondPlace = getPositionList(event, 2);
	thirdPlace = getPositionList(event, 3);
	message += `\n§l§e1st§r§7 - §r${firstPlace}\n`;
	message += `\n§l§g2nd§r§7 - §r${secondPlace}\n`;
	if (thirdPlace.length > 0) {
		message += `\n§l§63rd§r§7 - §r${thirdPlace}\n`;
	}
	message += "§a==============================";
	return message;
}
