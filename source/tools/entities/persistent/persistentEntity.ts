import {
	type Dimension,
	type Entity,
	EntityComponentTypes,
	type EntityLoadAfterEvent,
	type EntityRemoveBeforeEvent,
	type SpawnEntityOptions,
	system,
	type TeleportOptions,
	type VanillaEntityIdentifier,
	type Vector3,
	world,
} from "@minecraft/server";
import { isEntityValid } from "../../core/entityState";
import { EventSignal } from "../../core/eventSignal";

export interface PersistentEntitySpawnOptions {
	facingLocation?: Vector3;
	spawnEvent?: string;
}

export interface PersistentEntityLoadEvent {
	entity: Entity;
	persistentEntity: PersistentEntity;
}

// An entity that persists between world loads

export class PersistentEntity {
	public readonly uniqueId: string;
	public readonly onLoad: EventSignal<PersistentEntityLoadEvent>;

	public constructor(uniqueId: string) {
		this.uniqueId = uniqueId;
		this.onLoad = new EventSignal();
		PersistentEntity.#instances.set(uniqueId, this);
		PersistentEntity.init();
	}

	public get entityId(): string | undefined {
		return PersistentEntity.#getStoredEntityId(this.uniqueId);
	}

	public get entity(): Entity | undefined {
		const entityId = this.entityId;
		if (entityId === undefined) {
			return undefined;
		}
		try {
			return world.getEntity(entityId);
		} catch (_error) {
			return undefined;
		}
	}

	public get isSpawned(): boolean {
		return this.entityId !== undefined;
	}

	public get isLoaded(): boolean {
		return this.entity !== undefined;
	}

	#spawnNewEntity(
		typeId: VanillaEntityIdentifier,
		location: Vector3,
		dimension: Dimension,
		options?: PersistentEntitySpawnOptions,
	): Entity | undefined {
		try {
			const spawnOptions: SpawnEntityOptions = {
				initialPersistence: true,
			};
			if (options?.spawnEvent !== undefined) {
				spawnOptions.spawnEvent = options.spawnEvent;
			}
			const newEntity = dimension.spawnEntity(typeId, location, spawnOptions);
			newEntity.setDynamicProperty(PersistentEntity.#entityUniqueIdProperty, this.uniqueId);
			PersistentEntity.#setStoredEntityId(this.uniqueId, newEntity.id);
			if (options?.facingLocation !== undefined) {
				newEntity.teleport(location, { facingLocation: options.facingLocation });
			}
			return newEntity;
		} catch (_error) {
			return undefined;
		}
	}

	public spawn(
		typeId: VanillaEntityIdentifier,
		location: Vector3,
		dimension: Dimension,
		options?: PersistentEntitySpawnOptions,
	): Entity | undefined {
		try {
			const entityId = this.entityId;
			if (entityId === undefined) {
				return this.#spawnNewEntity(typeId, location, dimension, options);
			}
			const existingEntity = world.getEntity(entityId);
			if (existingEntity === undefined) {
				return undefined;
			}
			if (existingEntity.typeId !== typeId) {
				existingEntity.remove();
				PersistentEntity.#setStoredEntityId(this.uniqueId, undefined);
				return this.#spawnNewEntity(typeId, location, dimension, options);
			}
			const teleportOptions: TeleportOptions = {
				dimension: dimension,
			};
			if (options?.facingLocation !== undefined) {
				teleportOptions.facingLocation = options.facingLocation;
			}
			existingEntity.teleport(location, teleportOptions);
			return existingEntity;
		} catch (_error) {
			return undefined;
		}
	}

	// Removes saved entity id regardless of whether the entity can actually be removed from world
	public forceRemove(): void {
		const entityId = this.entityId;
		if (entityId === undefined) {
			return;
		}
		try {
			const entity = world.getEntity(entityId);
			if (entity !== undefined) {
				entity.remove();
			}
		} catch (_error) {}
		PersistentEntity.#setStoredEntityId(this.uniqueId, undefined);
	}

	public attemptRemove(): boolean {
		const entity = this.entity;
		if (entity === undefined) {
			return false;
		}
		try {
			entity.remove();
		} catch (_error) {
			return false;
		}
		PersistentEntity.#setStoredEntityId(this.uniqueId, undefined);
		return true;
	}

	static readonly #dynamicPropertyPrefix = "frogzalcoatl:persistent_entity_id_";
	static readonly #entityUniqueIdProperty = "frogzalcoatl:persistent_entity_unique_id";
	static readonly #entityIds = new Map<string, string>(); // [uniqueId, entityId]
	static readonly #instances = new Map<string, PersistentEntity>(); // [uniqueId, PersistentEntity]

	// Returns amount of removed properties
	public static cleanupDynamicProperties(): number {
		let removed = 0;
		const propertyIds = world.getDynamicPropertyIds();
		for (const id of propertyIds) {
			if (id.startsWith(PersistentEntity.#dynamicPropertyPrefix)) {
				const uniqueId = id.slice(PersistentEntity.#dynamicPropertyPrefix.length);
				if (!PersistentEntity.#instances.has(uniqueId)) {
					world.setDynamicProperty(id, undefined);
					removed++;
				}
			}
		}
		return removed;
	}

	public static get size(): number {
		return PersistentEntity.#instances.size;
	}

	public static getId(uniqueId: string): PersistentEntity | undefined {
		return PersistentEntity.#instances.get(uniqueId);
	}

	public static getAll(): MapIterator<PersistentEntity> {
		return PersistentEntity.#instances.values();
	}

	static #getDynamicPropertyKey(uniqueId: string): string {
		return `${PersistentEntity.#dynamicPropertyPrefix}${uniqueId}`;
	}

	static #getStoredEntityId(uniqueId: string): string | undefined {
		if (PersistentEntity.#entityIds.has(uniqueId)) {
			return PersistentEntity.#entityIds.get(uniqueId);
		}
		const result = world.getDynamicProperty(PersistentEntity.#getDynamicPropertyKey(uniqueId));
		const entityId = typeof result === "string" ? result : undefined;
		if (entityId === undefined) {
			PersistentEntity.#entityIds.delete(uniqueId);
		} else {
			PersistentEntity.#entityIds.set(uniqueId, entityId);
		}
		return entityId;
	}

	static #setStoredEntityId(uniqueId: string, entityId?: string): void {
		if (entityId === undefined) {
			PersistentEntity.#entityIds.delete(uniqueId);
		} else {
			PersistentEntity.#entityIds.set(uniqueId, entityId);
		}
		world.setDynamicProperty(PersistentEntity.#getDynamicPropertyKey(uniqueId), entityId);
	}

	static #entityRemove = (event: EntityRemoveBeforeEvent): void => {
		if (!isEntityValid(event.removedEntity)) {
			return;
		}
		const uniqueId = event.removedEntity.getDynamicProperty(
			PersistentEntity.#entityUniqueIdProperty,
		);
		if (typeof uniqueId !== "string") {
			return;
		}
		const entityId = event.removedEntity.id;
		const dimension = event.removedEntity.dimension;
		const location = event.removedEntity.location;
		const health = event.removedEntity.getComponent(EntityComponentTypes.Health);
		const isDead = health !== undefined && health.currentValue <= 0;
		system.run(() => {
			if (PersistentEntity.#getStoredEntityId(uniqueId) !== entityId) {
				return;
			}
			try {
				if (world.getEntity(entityId) !== undefined) {
					return;
				}
			} catch (_error) {}
			if (isDead) {
				PersistentEntity.#setStoredEntityId(uniqueId, undefined);
				return;
			}
			let chunkLoaded = false;
			try {
				chunkLoaded = dimension.isChunkLoaded(location);
			} catch (_error) {
				return;
			}
			if (chunkLoaded) {
				PersistentEntity.#setStoredEntityId(uniqueId, undefined);
			}
		});
	};

	static #entityLoad = (event: EntityLoadAfterEvent): void => {
		const uniqueId = event.entity.getDynamicProperty(PersistentEntity.#entityUniqueIdProperty);
		if (typeof uniqueId !== "string") {
			return;
		}
		const savedId = PersistentEntity.#getStoredEntityId(uniqueId);
		if (savedId !== undefined && savedId !== event.entity.id) {
			try {
				event.entity.remove();
			} catch (_error) {}
			return;
		}
		if (savedId === undefined) {
			PersistentEntity.#setStoredEntityId(uniqueId, event.entity.id);
		}
		const persistentEntity = PersistentEntity.#instances.get(uniqueId);
		if (persistentEntity !== undefined) {
			persistentEntity.onLoad.triggerEvent({
				entity: event.entity,
				persistentEntity: persistentEntity,
			});
		}
	};

	static #isInitialized = false;

	public static init(): void {
		if (!PersistentEntity.#isInitialized) {
			world.beforeEvents.entityRemove.subscribe(PersistentEntity.#entityRemove);
			world.afterEvents.entityLoad.subscribe(PersistentEntity.#entityLoad);
			PersistentEntity.#isInitialized = true;
		}
	}

	public static shutdown(): void {
		if (PersistentEntity.#isInitialized) {
			world.beforeEvents.entityRemove.unsubscribe(PersistentEntity.#entityRemove);
			world.afterEvents.entityLoad.unsubscribe(PersistentEntity.#entityLoad);
			PersistentEntity.#isInitialized = false;
		}
	}
}
