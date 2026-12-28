import { type Player, system, type Vector3 } from "@minecraft/server";
import { EventSignal } from "../../core/eventSignal";
import {
	PlayerManager,
	type PlayerManagerDisconnectEvent,
	type ReadonlyPlayerManager,
} from "../../core/playerManager";
import { Bounds } from "./bounds";

export interface OutOfBoundsTickEvent {
	players: Player[];
}

export interface ReenterBoundsEvent {
	player: Player;
}

export class BoundsTracker {
	public readonly bounds: Bounds;
	public readonly outOfBoundsTick: EventSignal<OutOfBoundsTickEvent>;
	public readonly onReenter: EventSignal<ReenterBoundsEvent>;
	private readonly _players: PlayerManager;
	private _outsidePlayerIds: Set<string>;
	private _intervalTicks: number;
	private _intervalId: number | null;

	public constructor(from: Vector3, to: Vector3) {
		this.bounds = new Bounds(from.x, from.y, from.z, to.x, to.y, to.z);
		this._players = new PlayerManager();
		this._players.onDisconnect.subscribe(this.handleDisconnect);
		this.outOfBoundsTick = new EventSignal();
		this.onReenter = new EventSignal();
		this._outsidePlayerIds = new Set();
		this._intervalTicks = 20;
		this._intervalId = null;
	}

	public get intervalTicks(): number {
		return this._intervalTicks;
	}

	public set intervalTicks(val: number) {
		this._intervalTicks = val;
		if (this._intervalId !== null) {
			system.clearRun(this._intervalId);
			this._intervalId = system.runInterval(this.tick, this._intervalTicks);
		}
	}

	public get players(): ReadonlyPlayerManager {
		return this._players;
	}

	public addPlayer(player: Player): void {
		this._players.add(player);
		this.init();
	}

	public removePlayer(player: Player | string): void {
		this._players.remove(player);
		this._outsidePlayerIds.delete(typeof player === "string" ? player : player.id);
		if (this._players.size === 0) {
			this.shutdown();
		}
	}

	public clearPlayers(): void {
		for (const p of this._players.getPlayerIds()) {
			this.removePlayer(p);
		}
	}

	public init(): void {
		this._intervalId ??= system.runInterval(this.tick, this._intervalTicks);
	}

	public shutdown(): void {
		this.clearPlayers();
		this._players.shutdown();
		this._outsidePlayerIds.clear(); // Sanity check
		if (this._intervalId !== null) {
			system.clearRun(this._intervalId);
		}
		this._intervalId = null;
	}

	private tick = (): void => {
		const players: Player[] = [];
		for (const p of this._players.getAll()) {
			if (!this.bounds.isInside(p.location)) {
				players.push(p);
				this._outsidePlayerIds.add(p.id);
			} else if (this._outsidePlayerIds.delete(p.id)) {
				this.onReenter.triggerEvent({ player: p });
			}
		}
		this.outOfBoundsTick.triggerEvent({ players: players });
	};

	private handleDisconnect = (event: PlayerManagerDisconnectEvent): void => {
		this._outsidePlayerIds.delete(event.playerId);
	};
}
