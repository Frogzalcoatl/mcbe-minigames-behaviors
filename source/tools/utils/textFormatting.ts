import { type Entity, EntityDamageCause, Player, world } from "@minecraft/server";
import type { KillTrackerDeathEvent } from "../killTracker";
import { ColorCode } from "./colorCodes";
import { getEntityName } from "./entityName";

export function formatTimeSeconds(seconds: number): string {
	seconds = Math.max(0, Math.floor(seconds));
	const hours: number = Math.floor(seconds / 3600);
	const remainingMinutes: number = Math.floor(seconds / 60) % 60;
	const remainingSeconds: number = seconds % 60;
	let output = "";
	if (hours > 0) {
		output += `${hours < 10 ? "0" : ""}${hours}:`;
	}
	if (remainingMinutes > 0 || hours > 0) {
		output += `${remainingMinutes < 10 ? "0" : ""}${remainingMinutes}:`;
	}
	output += `${remainingSeconds < 10 ? "0" : ""}${remainingSeconds}`;
	return output;
}

// Will eventually use EntityDamageCause to return unique death messages
export function deathMessageFormat(
	deadName: string,
	killerName: string | null,
	_cause: EntityDamageCause = EntityDamageCause.void,
	colorCode = ColorCode.Gray,
): string {
	if (killerName === null) {
		return `${colorCode}${deadName}§r${colorCode} died`;
	} else {
		return `${colorCode}${killerName}§r${colorCode} killed ${deadName}`;
	}
}

export interface DeathMessageFromEventValue {
	deadPlayer: Player | undefined;
	deadPlayerName: string;
	deathMessage: string;
	killer: Entity | null;
	killerName: string | null;
}

export function deathMessageFromEvent(event: KillTrackerDeathEvent): DeathMessageFromEventValue {
	const deadPlayer = world.getEntity(event.deadPlayerId);
	const deadPlayerName = deadPlayer?.nameTag ?? event.deadPlayerName;
	const killer: Entity | null =
		event.killerId !== undefined ? (world.getEntity(event.killerId) ?? null) : null;
	let killerName: string | null = null;
	if (killer !== null) {
		killerName = getEntityName(killer);
	}
	return {
		deadPlayer: deadPlayer instanceof Player ? deadPlayer : undefined,
		deadPlayerName: deadPlayerName,
		deathMessage: deathMessageFormat(deadPlayerName, killerName, event.cause),
		killer: killer,
		killerName: killerName,
	};
}
