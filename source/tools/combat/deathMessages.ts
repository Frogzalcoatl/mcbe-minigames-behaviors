import { type Entity, EntityDamageCause, Player, world } from "@minecraft/server";
import { ColorCode } from "../core/colorCodes";
import { getEntityName } from "../entities/entityName";
import type { KillTrackerDeathEvent } from "./killTracker";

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
	const deadPlayerName =
		deadPlayer !== undefined ? getEntityName(deadPlayer) : event.deadPlayerName;
	const killer: Entity | null =
		event.killerId !== undefined ? (world.getEntity(event.killerId) ?? null) : null;
	const killerName = killer !== null ? getEntityName(killer) : null;
	return {
		deadPlayer: deadPlayer instanceof Player ? deadPlayer : undefined,
		deadPlayerName: deadPlayerName,
		deathMessage: deathMessageFormat(deadPlayerName, killerName, event.cause),
		killer: killer,
		killerName: killerName,
	};
}
