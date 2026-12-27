import { type Entity, Player, type PlayerLeaveAfterEvent, world } from "@minecraft/server";
import { isEntityValid } from "./entityState";
import { EventSignal } from "./eventSignal";

// Add and remove players to a Set, with autromatic removals on disconnect.
// Automatically shuts down when last player is removed.
// Automatically inits when first player is added.

export interface PlayerManagerDisconnectEvent {
	playerId: string;
	playerName: string;
}

export class PlayerManager {
	public readonly onDisconnect: EventSignal<PlayerManagerDisconnectEvent>;
	private readonly _playerIds: Set<string>;
	private _isInitialized: boolean;

	public constructor() {
		this.onDisconnect = new EventSignal();
		this._playerIds = new Set();
		this._isInitialized = false;
	}

	public get size(): number {
		return this._playerIds.size;
	}

	public get isEmpty(): boolean {
		return this._playerIds.size === 0;
	}

	public add(player: Player): void {
		this._playerIds.add(player.id);
		if (!this._isInitialized) {
			this.init();
		}
	}

	public remove(player: Player | string): boolean {
		const id: string = typeof player === "string" ? player : player.id;
		if (!this._playerIds.delete(id)) {
			return false;
		}
		if (this._playerIds.size === 0) {
			this.shutdown();
		}
		return true;
	}

	public has(player: Player | string): boolean {
		const id: string = typeof player === "string" ? player : player.id;
		return this._playerIds.has(id);
	}

	public clear(): void {
		this.shutdown();
	}

	public getAll(): Player[] {
		const players: Player[] = [];
		for (const id of this._playerIds) {
			const entity: Entity | undefined = world.getEntity(id);
			if (entity instanceof Player && isEntityValid(entity)) {
				players.push(entity);
			} // If false, player is in the process of being cleaned up by the PlayerLeaveAfterEvent
		}
		return players;
	}

	public getPlayerIds(): SetIterator<string> {
		return this._playerIds.values();
	}

	private handleDisconnect = (event: PlayerLeaveAfterEvent): void => {
		if (!this._playerIds.delete(event.playerId)) {
			return;
		}
		if (this._playerIds.size === 0) {
			this.shutdown();
		}
		this.onDisconnect.triggerEvent({ playerId: event.playerId, playerName: event.playerName });
	};

	// init is run automatically when first player is added, but still public in case caller needs to run it manually for whatever reason.
	public init(): void {
		if (!this._isInitialized) {
			world.afterEvents.playerLeave.subscribe(this.handleDisconnect);
			this._isInitialized = true;
		}
	}

	// shutdown is run automatically when final player is removed, but still public in case caller wants to run it manually for whatever reason.
	public shutdown(): void {
		this._playerIds.clear();
		if (this._isInitialized) {
			world.afterEvents.playerLeave.unsubscribe(this.handleDisconnect);
			this._isInitialized = false;
		}
	}
}

export interface ReadonlyPlayerManager {
	getAll(): Player[];
	getPlayerIds(): SetIterator<string>;
	has(player: Player | string): boolean;
	readonly isEmpty: boolean;
	readonly size: number;
}
