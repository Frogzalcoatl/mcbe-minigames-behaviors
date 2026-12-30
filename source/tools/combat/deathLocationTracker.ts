import {
	type Dimension,
	type Entity,
	type EntityDieAfterEvent,
	Player,
	type PlayerLeaveAfterEvent,
	type Vector3,
	world,
} from "@minecraft/server";
import { isEntityValid } from "../core/entityState";

export interface DeathLocation {
	dimension: Dimension;
	pos: Vector3;
}

export class DeathLocationTracker {
	readonly #locations: Map<string, DeathLocation>;
	#isInitialized: boolean;

	public constructor() {
		this.#locations = new Map();
		this.#isInitialized = false;
	}

	#entityDie = (event: EntityDieAfterEvent): void => {
		if (event.deadEntity instanceof Player === false || !isEntityValid(event.deadEntity)) {
			return;
		}
		this.#locations.set(event.deadEntity.id, {
			dimension: event.deadEntity.dimension,
			pos: event.deadEntity.location,
		});
	};

	#playerLeave = (event: PlayerLeaveAfterEvent): void => {
		this.#locations.delete(event.playerId);
	};

	public init(): void {
		if (!this.#isInitialized) {
			world.afterEvents.entityDie.subscribe(this.#entityDie);
			world.afterEvents.playerLeave.subscribe(this.#playerLeave);
			this.#isInitialized = true;
		}
	}

	public shutdown(): void {
		if (this.#isInitialized) {
			world.afterEvents.entityDie.unsubscribe(this.#entityDie);
			world.afterEvents.playerLeave.unsubscribe(this.#playerLeave);
			this.#locations.clear();
			this.#isInitialized = false;
		}
	}

	public getDeathLocation(playerId: string): DeathLocation | undefined {
		return this.#locations.get(playerId);
	}
}

export function deathLocationTeleport(entity: Entity, location: DeathLocation): void {
	entity.teleport(location.pos, { dimension: location.dimension });
}
