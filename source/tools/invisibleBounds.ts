import { type BlockVolume, type Player, system, type Vector3 } from "@minecraft/server";
import { EventSignal } from "./shared/eventSignal";
import { vector3Center } from "./shared/locations";
import {
	PlayerManager,
	type PlayerManagerDisconnectEvent,
	type ReadonlyPlayerManager,
} from "./shared/playerManager";

export interface OutOfBoundsTickEvent {
	players: Player[];
}

export interface ReenterBoundsEvent {
	player: Player;
}

export class InvisibleBounds {
	public readonly area: BlockVolume;
	public readonly outOfBoundsTick: EventSignal<OutOfBoundsTickEvent>;
	public readonly onReenter: EventSignal<ReenterBoundsEvent>;
	private readonly _players: PlayerManager;
	private _outsidePlayerIds: Set<string>;
	private _intervalTicks: number;
	private _intervalId: number | null;

	public constructor(area: BlockVolume) {
		this._players = new PlayerManager();
		this._players.onDisconnect.subscribe(this.handleDisconnect);
		this.area = area;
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
		}
		this._intervalId = system.runInterval(this.tick, this._intervalTicks);
	}

	public get players(): ReadonlyPlayerManager {
		return this._players;
	}

	public getCenter(): Vector3 {
		return vector3Center(this.area.getMin(), this.area.getMax());
	}

	public addPlayer(player: Player): void {
		this._players.add(player);
	}

	public removePlayer(player: Player | string): void {
		this._players.remove(player);
		this._outsidePlayerIds.delete(typeof player === "string" ? player : player.id);
	}

	public clearPlayers(): void {
		for (const p of this._players.getPlayerIds()) {
			this.removePlayer(p);
		}
	}

	public init(): void {
		if (!this._players.isEmpty) {
			this._players.init();
		}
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
			if (!this.area.isInside(p.location)) {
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
