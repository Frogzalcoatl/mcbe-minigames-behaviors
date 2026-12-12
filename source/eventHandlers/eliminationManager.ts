import { GameMode, Player, world } from "@minecraft/server";
import { minigames } from "../config";
import { deathLocationTeleport } from "../tools/deathLocationTracker";
import type {
	EliminationEvent,
	EliminationManager,
	EliminationSpawnEvent,
	PlayerRespawnTickEvent,
} from "../tools/teams/eliminationManager";
import type { Team } from "../tools/teams/team";

function onRespawnTick(event: PlayerRespawnTickEvent): void {
	if (event.isInitialTick) {
		event.player.setGameMode(GameMode.Spectator);
		const deathLocation = minigames.deathLocations.getDeathLocation(event.player.id);
		if (deathLocation !== undefined) {
			deathLocationTeleport(event.player, deathLocation);
		}
		event.player.onScreenDisplay.setTitle("§cYOU DIED!");
	}
	const secondsRemaining: number = Math.ceil(event.ticksRemaining / 2) / 10;
	event.player.onScreenDisplay.setActionBar(
		`§eYou will respawn in §c${secondsRemaining}§e seconds!`,
	);
}

function onSpawn(event: EliminationSpawnEvent): void {
	if (!event.initialSpawn) {
		event.player.onScreenDisplay.setTitle("§aRESPAWNED!");
	}
	event.player.setGameMode(GameMode.Survival);
}

function onPlayerElimination(event: EliminationEvent): void {
	world.sendMessage(`${event.team.colorCode}${event.playerName}§r has been eliminated!`);
	const player = world.getEntity(event.playerId);
	if (player instanceof Player) {
		player.setGameMode(GameMode.Spectator);
	}
}

function onTeamElimination(team: Team): void {
	world.sendMessage(`${team.displayName} ${team.colorCode}Team§r has been eliminated!`);
}

export function eliminationManagerDefault(manager: EliminationManager): void {
	manager.onRespawnTick.subscribe(onRespawnTick);
	manager.onSpawn.subscribe(onSpawn);
	manager.onPlayerElimination.subscribe(onPlayerElimination);
	manager.onTeamElimination.subscribe(onTeamElimination);
}

export function eliminationManagerDefaultUnsubscribe(manager: EliminationManager): void {
	manager.onRespawnTick.unsubscribe(onRespawnTick);
	manager.onSpawn.unsubscribe(onSpawn);
	manager.onPlayerElimination.unsubscribe(onPlayerElimination);
	manager.onTeamElimination.unsubscribe(onTeamElimination);
}
