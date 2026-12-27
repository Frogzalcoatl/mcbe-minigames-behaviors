import type {
	EliminationSessionEndEvent,
	EliminationSessionPlacement,
} from "../tools/eliminationSession";

function getPlacementList(
	placement: number,
	placements: readonly EliminationSessionPlacement[],
	maxCharacters = 100,
): string {
	const requestedPlacements = sessionManagerGetPlacement(placement, placements);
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

export function sessionManagerGetPlacement(
	placement: number,
	event: EliminationSessionEndEvent
): EliminationSessionPlacement[] {
	if (placement === 1 && event.winners.length > 0) {
		const placements: EliminationSessionPlacement[] = event.winners.map((v) => return { playerName: v.name, playerId: v.id, eliminationTimestamp: Infinity});
	}
	let currentPlacement = 1;
	let currentDeathTimestamp = Infinity;
	let i = 0;
	for (i = event.placements.length - 1; i >= 0; i--) {
		if (currentPlacement === placement) {
			break;
		}
		const current = event.placements[i];
		if (current === undefined) {
			continue;
		}
		if (current.eliminationTimestamp < currentDeathTimestamp) {
			currentPlacement++;
			currentDeathTimestamp = current.eliminationTimestamp;
		}
	}
	if (currentPlacement !== placement) {
		return [];
	}
	const requestedPlacements: EliminationSessionPlacement[] = [];
	for (i; i >= 0; i--) {
		const current = event.placements[i];
		if (current === undefined) {
			continue;
		}
		if (current.eliminationTimestamp === currentDeathTimestamp) {
			requestedPlacements.push(current);
		} else {
			break;
		}
	}
	return requestedPlacements;
}

export function sessionManagerPlacementMessage(event: EliminationSessionEndEvent): string {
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
		firstPlace = getPlacementList(1, event.placements);
	}
	secondPlace = getPlacementList(2, event.placements);
	thirdPlace = getPlacementList(3, event.placements);
	message += `\n§l§e1st§r§7 - §r${firstPlace}\n`;
	message += `\n§l§g2nd§r§7 - §r${secondPlace}\n`;
	message += `\n§l§61st§r§7 - §r${thirdPlace}\n`;
	message += "§a==============================";
	return message;
}
