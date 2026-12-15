import type { Player } from "@minecraft/server";
import type {
	WaitingRoom,
	WaitingRoomJoinEvent,
	WaitingRoomLeaveEvent,
} from "../tools/waitingRoom";

function onWaitingTick(room: WaitingRoom): void {
	const players: Player[] = room.players.getAll();
	const playersNeeded: number = room.playersToStartCountdown - players.length;
	const actionbar: string = `§cWaiting for ${playersNeeded} more player${playersNeeded !== 1 ? "s" : ""}...`;
	for (const p of players) {
		p.onScreenDisplay.setActionBar(actionbar);
	}
}

function onCountdownTick(room: WaitingRoom): void {
	const players: Player[] = room.players.getAll();
	const actionbar: string = `Starting in §l${room.secondsRemaining}§r second${room.secondsRemaining !== 1 ? "s" : ""}`;
	for (const p of players) {
		p.onScreenDisplay.setActionBar(actionbar);
	}
	const playSound: boolean = [1, 2, 3, 4, 5, 10, 15].includes(room.secondsRemaining);
	if (playSound) {
		const sound: string = "random.click";
		for (const p of players) {
			p.playSound(sound);
		}
	}
}

function onPlayerJoin(event: WaitingRoomJoinEvent): void {
	const players: Player[] = event.room.players.getAll();
	const message: string = `§7${event.player.name} joined the game [${players.length}/${event.room.maxPlayers}]`;
	for (const p of players) {
		p.sendMessage(message);
	}
}

function onPlayerLeave(event: WaitingRoomLeaveEvent): void {
	const players: Player[] = event.room.players.getAll();
	const message: string = `§7${event.playerName} left the game [${players.length}/${event.room.maxPlayers}]`;
	for (const p of players) {
		p.sendMessage(message);
	}
}

function onCountdownCancelled(room: WaitingRoom): void {
	const players: Player[] = room.players.getAll();
	const playersNeeded: number = room.playersToStartCountdown - players.length;
	const message: string = `§cCountdown canceled! Waiting for ${playersNeeded} more player${playersNeeded !== 1 ? "s" : ""}...`;
	const actionbar: string = "§cCancelled!";
	const sound: string = "note.bass";
	for (const p of players) {
		p.sendMessage(message);
		p.onScreenDisplay.setActionBar(actionbar);
		p.playSound(sound);
	}
}

export function defaultWaitingRoomSubscribe(room: WaitingRoom): void {
	room.onWaitingTick.subscribe(onWaitingTick);
	room.onCountdownTick.subscribe(onCountdownTick);
	room.onPlayerJoin.subscribe(onPlayerJoin);
	room.onPlayerLeave.subscribe(onPlayerLeave);
	room.onCountdownCancelled.subscribe(onCountdownCancelled);
}

export function defaultWaitingRoomUnsubscribe(room: WaitingRoom): void {
	room.onWaitingTick.unsubscribe(onWaitingTick);
	room.onCountdownTick.unsubscribe(onCountdownTick);
	room.onPlayerJoin.unsubscribe(onPlayerJoin);
	room.onPlayerLeave.unsubscribe(onPlayerLeave);
	room.onCountdownCancelled.unsubscribe(onCountdownCancelled);
}
