import {
	type EntityDieAfterEvent,
	Player,
	type PlayerSpawnAfterEvent,
	world,
} from "@minecraft/server";
import type { DeathTimeTracker } from "../../combat/deathTimeTracker";
import { isEntityValid } from "../../core/entityState";
import { EliminationManager } from "./eliminationManager";

export class EliminationManagerAutoRespawn {
	#isInitialized: boolean;
	public readonly deathTimeTracker: DeathTimeTracker;

	public constructor(deathTimeTracker: DeathTimeTracker) {
		this.#isInitialized = false;
		this.deathTimeTracker = deathTimeTracker;
	}

	#entityDie = (event: EntityDieAfterEvent): void => {
		if (!isEntityValid(event.deadEntity) || event.deadEntity instanceof Player === false) {
			return;
		}
		const manager = EliminationManager.findPlayer(event.deadEntity.id);
		if (manager !== undefined && !manager.canRespawn) {
			manager.eliminate(event.deadEntity);
		}
	};

	#playerSpawn = (event: PlayerSpawnAfterEvent): void => {
		if (event.initialSpawn) {
			return;
		}
		const manager = EliminationManager.findPlayer(event.player.id);
		if (manager === undefined) {
			return;
		}
		const ticksSinceDeath: number = this.deathTimeTracker.ticksSinceDeath(event.player.id) ?? 0;
		manager.respawn(event.player, ticksSinceDeath);
	};

	public init(): void {
		this.deathTimeTracker.init();
		if (!this.#isInitialized) {
			world.afterEvents.entityDie.subscribe(this.#entityDie);
			world.afterEvents.playerSpawn.subscribe(this.#playerSpawn);
			this.#isInitialized = true;
		}
	}

	public shutdown(shutdownDeathTimeTracker: boolean): void {
		if (shutdownDeathTimeTracker) {
			this.deathTimeTracker.shutdown();
		}
		if (this.#isInitialized) {
			world.afterEvents.entityDie.unsubscribe(this.#entityDie);
			world.afterEvents.playerSpawn.unsubscribe(this.#playerSpawn);
			this.#isInitialized = false;
		}
	}
}
