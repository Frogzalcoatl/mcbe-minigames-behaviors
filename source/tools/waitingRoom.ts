/** biome-ignore-all lint/style/useNamingConvention: using enum title casing in an object */

import { Player, system } from "@minecraft/server";
import { EventSignal } from "./utils/eventSignal";
import {
	PlayerManager,
	type PlayerManagerDisconnectEvent,
	type ReadonlyPlayerManager,
} from "./utils/playerManager";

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

	private _waitingIntervalId: number | null;

	private _countdownIntervalId: number | null;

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
		this._waitingIntervalId = null;
		this._countdownIntervalId = null;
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
			this.stopCountdownTick();
			this.stopWaitingTick();
			this.secondsRemaining = this.countdownDurationSeconds;
		}
		this.updateFullState();
		this.onPlayerLeave.triggerEvent({
			playerId: event.playerId,
			playerName: event.playerName,
			room: this,
		});
	};

	private stopWaitingTick(): void {
		if (this._waitingIntervalId !== null) {
			system.clearRun(this._waitingIntervalId);
			this._waitingIntervalId = null;
		}
	}

	private startWaitingTick(): void {
		this.stopWaitingTick();
		this._waitingIntervalId = system.runInterval(this.waitingTick, 20);
	}

	private stopCountdownTick(): void {
		if (this._countdownIntervalId !== null) {
			system.clearRun(this._countdownIntervalId);
			this._countdownIntervalId = null;
		}
	}

	private startCountdownTick(): void {
		this.stopCountdownTick();
		this._countdownIntervalId = system.runInterval(this.countdownTick, 20);
	}

	private updateFullState(): void {
		if (this._state === WaitingRoomState.Closed) {
			return;
		}
		this._state =
			this._players.size >= this.maxPlayers ? WaitingRoomState.Full : WaitingRoomState.Open;
	}

	private waitingTick = (): void => {
		this.updateFullState();
		if (this._players.size >= this.minPlayers) {
			this.stopWaitingTick();
			this.startCountdownTick();
		} else {
			this.onWaitingTick.triggerEvent(this);
		}
	};

	private countdownTick = (): void => {
		this.updateFullState();
		if (this._players.size < this.minPlayers) {
			this.secondsRemaining = this.countdownDurationSeconds;
			this.stopCountdownTick();
			this.onCountdownCancelled.triggerEvent(this);
			if (this._players.size > 0) {
				this.startWaitingTick();
			}
			return;
		}
		if (this.secondsRemaining <= 0) {
			this.stopCountdownTick();
			this._state = WaitingRoomState.Closed;
			this.onCountdownComplete.triggerEvent(this);
			return;
		}
		this.onCountdownTick.triggerEvent(this);
		this.secondsRemaining--;
	};

	public join(player: Player): boolean {
		if (this._state !== WaitingRoomState.Open || this._players.has(player)) {
			return false;
		}
		this._players.add(player);
		this.updateFullState();
		this.onPlayerJoin.triggerEvent({ player: player, room: this });
		if (this._waitingIntervalId === null && this._countdownIntervalId === null) {
			this.startWaitingTick();
		}
		return true;
	}

	public leave(player: Player | { playerId: string; playerName: string }): void {
		let playerId: string;
		let playerName: string;
		if (player instanceof Player) {
			playerId = player.id;
			playerName = player.name;
		} else {
			playerId = player.playerId;
			playerName = player.playerName;
		}
		if (!this._players.remove(playerId)) {
			return;
		}
		if (this._players.size === 0) {
			this.stopCountdownTick();
			this.stopWaitingTick();
			this.secondsRemaining = this.countdownDurationSeconds;
		}
		this.updateFullState();
		this.onPlayerLeave.triggerEvent({
			playerId: playerId,
			playerName: playerName,
			room: this,
		});
	}

	public reset(): void {
		this.stopCountdownTick();
		this.stopWaitingTick();
		this.secondsRemaining = this.countdownDurationSeconds;
		this._players.shutdown();
		this._state = WaitingRoomState.Open;
	}

	public shutdown(): void {
		if (this._waitingIntervalId !== null) {
			system.clearRun(this._waitingIntervalId);
			this._waitingIntervalId = null;
		}
		if (this._countdownIntervalId !== null) {
			system.clearRun(this._countdownIntervalId);
			this._countdownIntervalId = null;
		}
		this._players.shutdown();
		this.secondsRemaining = 0;
	}
}
