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

	private readonly _players: PlayerManager;

	private _isDecrementing: boolean;

	private _intervalId: number | null;

	private _state: WaitingRoomState;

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
		this._players = new PlayerManager();
		this._players.onDisconnect.subscribe(this.handleDisconnect);
		this._isDecrementing = false;
		this._intervalId = null;
		this._state = WaitingRoomState.Open;
	}

	public get state(): WaitingRoomState {
		return this._state;
	}

	public get players(): ReadonlyPlayerManager {
		return this._players;
	}

	private handleDisconnect = (event: PlayerManagerDisconnectEvent): void => {
		if (this._players.size === 0) {
			this.stopTick();
			this.secondsRemaining = this.countdownDurationSeconds;
		}
		this.updateFullState();
		this.onPlayerLeave.triggerEvent({
			playerId: event.playerId,
			playerName: event.playerName,
			room: this,
		});
	};

	private updateFullState(): void {
		if (this._state === WaitingRoomState.Closed) {
			return;
		}
		this._state =
			this._players.size >= this.maxPlayers ? WaitingRoomState.Full : WaitingRoomState.Open;
	}

	private tick = (): void => {
		this.updateFullState();
		if (!this._isDecrementing) {
			if (this._players.size < this.minPlayers) {
				this.onWaitingTick.triggerEvent(this);
				return;
			} else {
				this._isDecrementing = true;
			}
		}
		if (this._players.size < this.minPlayers) {
			this._isDecrementing = false;
			this.onCountdownCancelled.triggerEvent(this);
			return;
		}
		if (this.secondsRemaining <= 0) {
			this.stopTick();
			this._isDecrementing = false;
			this._state = WaitingRoomState.Closed;
			this.onCountdownComplete.triggerEvent(this);
			this.reset();
			return;
		}
		this.onCountdownTick.triggerEvent(this);
		this.secondsRemaining--;
	};

	private startTick(): void {
		if (this._intervalId === null) {
			this.tick();
			this._intervalId = system.runInterval(this.tick, 20);
		}
	}

	private stopTick(): void {
		if (this._intervalId !== null) {
			system.clearRun(this._intervalId);
			this._intervalId = null;
		}
	}

	public join(player: Player): boolean {
		if (this._state !== WaitingRoomState.Open || this._players.has(player)) {
			return false;
		}
		this._players.add(player);
		this.updateFullState();
		this.onPlayerJoin.triggerEvent({ player: player, room: this });
		if (this._intervalId === null) {
			this.startTick();
		}
		return true;
	}

	public leave(playerId: string, playerName: string): void {
		if (!this._players.remove(playerId)) {
			return;
		}
		if (this._players.size === 0) {
			this.stopTick();
			this.secondsRemaining = this.countdownDurationSeconds;
		}
		this.updateFullState();
		this.onPlayerLeave.triggerEvent({
			playerId: playerId,
			playerName: playerName,
			room: this,
		});
	}

	public shutdown(): void {
		this.stopTick();
		this.secondsRemaining = this.countdownDurationSeconds;
		this._players.shutdown();
	}

	public reset(): void {
		this.shutdown();
		this._state = WaitingRoomState.Open;
	}
}
