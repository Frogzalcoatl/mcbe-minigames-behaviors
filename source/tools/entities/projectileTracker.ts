import {
	type Entity,
	EntityComponentTypes,
	type EntityLoadAfterEvent,
	type EntityProjectileComponent,
	type EntityRemoveBeforeEvent,
	type EntitySpawnAfterEvent,
	Player,
	type PlayerLeaveAfterEvent,
	world,
} from "@minecraft/server";
import { PlayerManager, type ReadonlyPlayerManager } from "../core/playerManager";

/*
Maps projectile entities to player ids to remove them when the player disconnects, or at will by
the caller.
*/

const TRACKED_PROPERTY_ID: string = "frogzalcoatl:tracked_projectile";

export class ProjectileTracker {
	public readonly projectileTypeIds: Set<string>; // entity type ids
	readonly #trackedPlayers: PlayerManager;
	readonly #projectiles: Map<string, string>; // [projectileId, playerId]
	readonly #sessionId: string;
	#isInitialized: boolean;

	public constructor(projectileTypeIds: string[]) {
		this.#trackedPlayers = new PlayerManager();
		this.projectileTypeIds = new Set(projectileTypeIds);
		this.#projectiles = new Map<string, string>();
		this.#sessionId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
		this.#isInitialized = false;
	}

	public get players(): ReadonlyPlayerManager {
		return this.#trackedPlayers;
	}

	public trackPlayer(player: Player): void {
		this.#trackedPlayers.add(player);
	}

	public untrackPlayer(player: Player | string): void {
		this.#trackedPlayers.attemptRemove(player);
	}

	public removePlayerProjectiles(playerId: string): number {
		let removed = 0;
		for (const [projectileId, ownerId] of this.#projectiles) {
			if (ownerId !== playerId) {
				continue;
			}
			this.#projectiles.delete(projectileId);
			const entity: Entity | undefined = world.getEntity(projectileId);
			if (entity?.isValid) {
				entity.remove();
				removed++;
			}
		}
		return removed;
	}

	public removeTrackedProjectiles(): number {
		let removed = 0;
		for (const [projectileId] of this.#projectiles) {
			const entity: Entity | undefined = world.getEntity(projectileId);
			if (entity?.isValid) {
				entity.remove();
				removed++;
			}
		}
		this.#projectiles.clear();
		return removed;
	}

	#entityRemove = (event: EntityRemoveBeforeEvent): void => {
		this.#projectiles.delete(event.removedEntity.id);
	};

	#entitySpawn = (event: EntitySpawnAfterEvent): void => {
		if (!(event.entity.isValid && this.projectileTypeIds.has(event.entity.typeId))) {
			return;
		}
		const projectileComponent: EntityProjectileComponent | undefined = event.entity.getComponent(
			EntityComponentTypes.Projectile,
		);
		if (
			projectileComponent?.owner instanceof Player &&
			this.#trackedPlayers.has(projectileComponent.owner)
		) {
			this.#projectiles.set(event.entity.id, projectileComponent.owner.id);
			event.entity.setDynamicProperty(TRACKED_PROPERTY_ID, this.#sessionId);
		}
	};

	#entityLoad = (event: EntityLoadAfterEvent): void => {
		if (
			event.entity.isValid &&
			this.projectileTypeIds.has(event.entity.typeId) &&
			event.entity.getDynamicProperty(TRACKED_PROPERTY_ID) !== this.#sessionId
		) {
			event.entity.remove();
		}
	};

	#playerLeave = (event: PlayerLeaveAfterEvent): void => {
		this.untrackPlayer(event.playerId);
		this.removePlayerProjectiles(event.playerId);
	};

	public init(): void {
		if (!this.#isInitialized) {
			world.beforeEvents.entityRemove.subscribe(this.#entityRemove);
			world.afterEvents.entitySpawn.subscribe(this.#entitySpawn);
			world.afterEvents.entityLoad.subscribe(this.#entityLoad);
			world.afterEvents.playerLeave.subscribe(this.#playerLeave);
			if (!this.#trackedPlayers.isEmpty) {
				this.#trackedPlayers.init();
			}
			this.#isInitialized = true;
		}
	}

	public shutdown(): void {
		if (this.#isInitialized) {
			world.beforeEvents.entityRemove.unsubscribe(this.#entityRemove);
			world.afterEvents.entitySpawn.unsubscribe(this.#entitySpawn);
			world.afterEvents.entityLoad.unsubscribe(this.#entityLoad);
			world.afterEvents.playerLeave.unsubscribe(this.#playerLeave);
			this.#projectiles.clear();
			this.#trackedPlayers.shutdown();
			this.#isInitialized = false;
		}
	}
}
