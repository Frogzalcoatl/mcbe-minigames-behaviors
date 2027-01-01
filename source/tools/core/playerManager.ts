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
	readonly #playerIds: Set<string>;
	#isInitialized: boolean;

	public constructor() {
		this.onDisconnect = new EventSignal();
		this.#playerIds = new Set();
		this.#isInitialized = false;
	}

	public get size(): number {
		return this.#playerIds.size;
	}

	public get isEmpty(): boolean {
		return this.#playerIds.size === 0;
	}

	public add(player: Player): void {
		this.#playerIds.add(player.id);
		if (!this.#isInitialized) {
			this.init();
		}
	}

	public attemptRemove(player: Player | string): boolean {
		const id: string = typeof player === "string" ? player : player.id;
		if (!this.#playerIds.delete(id)) {
			return false;
		}
		if (this.#playerIds.size === 0) {
			this.shutdown();
		}
		return true;
	}

	public has(player: Player | string): boolean {
		const id: string = typeof player === "string" ? player : player.id;
		return this.#playerIds.has(id);
	}

	public clear(): void {
		this.shutdown();
	}

	public getAll(): Player[] {
		const players: Player[] = [];
		for (const id of this.#playerIds) {
			const entity: Entity | undefined = world.getEntity(id);
			if (entity instanceof Player && isEntityValid(entity)) {
				players.push(entity);
			} // If false, player is in the process of being cleaned up by the PlayerLeaveAfterEvent
		}
		return players;
	}

	public getPlayerIds(): SetIterator<string> {
		return this.#playerIds.values();
	}

	#handleDisconnect = (event: PlayerLeaveAfterEvent): void => {
		if (!this.#playerIds.delete(event.playerId)) {
			return;
		}
		if (this.#playerIds.size === 0) {
			this.shutdown();
		}
		this.onDisconnect.triggerEvent({ playerId: event.playerId, playerName: event.playerName });
	};

	// init is run automatically when first player is added, but still public in case caller needs to run it manually for whatever reason.
	public init(): void {
		if (!this.#isInitialized) {
			world.afterEvents.playerLeave.subscribe(this.#handleDisconnect);
			this.#isInitialized = true;
		}
	}

	// shutdown is run automatically when final player is removed, but still public in case caller wants to run it manually for whatever reason.
	public shutdown(): void {
		this.#playerIds.clear();
		if (this.#isInitialized) {
			world.afterEvents.playerLeave.unsubscribe(this.#handleDisconnect);
			this.#isInitialized = false;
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
