/** biome-ignore-all lint/style/useNamingConvention: using enum title casing in an object */

import { type Player, system } from "@minecraft/server";
import { EventSignal } from "../core/eventSignal";
import {
	PlayerManager,
	type PlayerManagerDisconnectEvent,
	type ReadonlyPlayerManager,
} from "../core/playerManager";

// biome-ignore assist/source/useSortedKeys: Maintaining order since this is an enum
export const WaitingRoomState = {
	Closed: 0,
	Open: 1,
	Full: 2,
} as const;
export type WaitingRoomState = (typeof WaitingRoomState)[keyof typeof WaitingRoomState];

export function waitingRoomStateToString(state: WaitingRoomState): string {
	switch (state) {
		case WaitingRoomState.Closed:
			return "Closed";
		case WaitingRoomState.Open:
			return "Open";
		case WaitingRoomState.Full:
			return "Full";
		default:
			return "Unknown";
	}
}

export interface WaitingRoomJoinEvent {
	player: Player;
	room: WaitingRoom;
}

export interface WaitingRoomLeaveEvent {
	playerId: string;
	playerName: string;
	room: WaitingRoom;
}

export interface WaitingRoomConfig {
	countdownDurationSeconds: number;
	maxPlayers: number;
	minPlayers: number;
}

export class WaitingRoom {
	public minPlayers: number;

	public maxPlayers: number;

	public countdownDurationSeconds: number;

	public secondsRemaining: number;

	public readonly onPlayerJoin: EventSignal<WaitingRoomJoinEvent>;

	public readonly onPlayerLeave: EventSignal<WaitingRoomLeaveEvent>;

	public readonly onWaitingTick: EventSignal<WaitingRoom>;

	public readonly onCountdownTick: EventSignal<WaitingRoom>;

	public readonly onCountdownCancelled: EventSignal<WaitingRoom>;

	public readonly onCountdownComplete: EventSignal<WaitingRoom>;

	readonly #players: PlayerManager;

	#isDecrementing: boolean;

	#intervalId: number | null;

	#state: WaitingRoomState;

	public constructor(config: WaitingRoomConfig) {
		this.minPlayers = config.minPlayers;
		this.maxPlayers = config.maxPlayers;
		this.countdownDurationSeconds = config.countdownDurationSeconds;
		this.secondsRemaining = config.countdownDurationSeconds;
		this.onPlayerJoin = new EventSignal();
		this.onPlayerLeave = new EventSignal();
		this.onWaitingTick = new EventSignal();
		this.onCountdownTick = new EventSignal();
		this.onCountdownCancelled = new EventSignal();
		this.onCountdownComplete = new EventSignal();
		this.#players = new PlayerManager();
		this.#players.onDisconnect.subscribe(this.#handleDisconnect);
		this.#isDecrementing = false;
		this.#intervalId = null;
		this.#state = WaitingRoomState.Open;
	}

	public get state(): WaitingRoomState {
		return this.#state;
	}

	public get players(): ReadonlyPlayerManager {
		return this.#players;
	}

	#handleDisconnect = (event: PlayerManagerDisconnectEvent): void => {
		if (this.#players.size === 0) {
			this.#stopTick();
			this.secondsRemaining = this.countdownDurationSeconds;
		}
		this.#updateFullState();
		this.onPlayerLeave.triggerEvent({
			playerId: event.playerId,
			playerName: event.playerName,
			room: this,
		});
	};

	#updateFullState(): void {
		if (this.#state === WaitingRoomState.Closed) {
			return;
		}
		this.#state =
			this.#players.size >= this.maxPlayers ? WaitingRoomState.Full : WaitingRoomState.Open;
	}

	#tick = (): void => {
		this.#updateFullState();
		if (!this.#isDecrementing) {
			if (this.#players.size < this.minPlayers) {
				this.onWaitingTick.triggerEvent(this);
				return;
			} else {
				this.#isDecrementing = true;
			}
		}
		if (this.#players.size < this.minPlayers) {
			this.#isDecrementing = false;
			this.onCountdownCancelled.triggerEvent(this);
			this.secondsRemaining = this.countdownDurationSeconds;
			return;
		}
		if (this.secondsRemaining <= 0) {
			this.#stopTick();
			this.#isDecrementing = false;
			this.#state = WaitingRoomState.Closed;
			this.onCountdownComplete.triggerEvent(this);
			this.shutdown();
			return;
		}
		this.onCountdownTick.triggerEvent(this);
		this.secondsRemaining--;
	};

	#startTick(): void {
		if (this.#intervalId === null) {
			this.#tick();
			this.#intervalId = system.runInterval(this.#tick, 20);
		}
	}

	#stopTick(): void {
		if (this.#intervalId !== null) {
			system.clearRun(this.#intervalId);
			this.#intervalId = null;
		}
	}

	public join(player: Player): void {
		if (this.#state !== WaitingRoomState.Open || this.#players.has(player)) {
		}
		this.#players.add(player);
		this.#updateFullState();
		this.onPlayerJoin.triggerEvent({ player: player, room: this });
		if (this.#intervalId === null) {
			this.#startTick();
		}
	}

	public leave(playerId: string, playerName: string): void {
		if (!this.#players.has(playerId)) {
			return;
		}
		this.#players.attemptRemove(playerId);
		if (this.#players.size === 0) {
			this.#stopTick();
			this.#isDecrementing = false;
			this.secondsRemaining = this.countdownDurationSeconds;
		}
		this.#updateFullState();
		this.onPlayerLeave.triggerEvent({
			playerId: playerId,
			playerName: playerName,
			room: this,
		});
	}

	public shutdown(): void {
		this.#stopTick();
		this.secondsRemaining = this.countdownDurationSeconds;
		this.#players.shutdown();
	}

	public reset(): void {
		this.shutdown();
		this.#state = WaitingRoomState.Open;
	}
}
