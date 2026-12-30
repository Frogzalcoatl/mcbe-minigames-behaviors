import {
	type EntityDieAfterEvent,
	Player,
	type PlayerLeaveAfterEvent,
	system,
	world,
} from "@minecraft/server";
import { isEntityValid } from "../core/entityState";

export class DeathTimeTracker {
	readonly #deathTimes: Map<string, number>;
	#isInitialized: boolean;

	public constructor() {
		this.#deathTimes = new Map();
		this.#isInitialized = false;
	}

	#entityDie = (event: EntityDieAfterEvent): void => {
		if (event.deadEntity instanceof Player === false || !isEntityValid(event.deadEntity)) {
			return;
		}
		this.#deathTimes.set(event.deadEntity.id, system.currentTick);
	};

	#playerLeave = (event: PlayerLeaveAfterEvent): void => {
		this.#deathTimes.delete(event.playerId);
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
			this.#deathTimes.clear();
			this.#isInitialized = false;
		}
	}

	public ticksSinceDeath(playerId: string): number | undefined {
		const timestamp: number | undefined = this.#deathTimes.get(playerId);
		if (timestamp === undefined) {
			return undefined;
		}
		return system.currentTick - timestamp;
	}
}
