import {
	type Dimension,
	type Entity,
	type EntityDieAfterEvent,
	type EntityLoadAfterEvent,
	type SpawnEntityOptions,
	type VanillaEntityIdentifier,
	type Vector3,
	world,
} from "@minecraft/server";
import { isEntityValid } from "../../core/entityState";
import { EventSignal } from "../../core/eventSignal";
import { teleportLocation } from "../../world/locations";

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
		PersistentEntity.#dyanamicPropertyIds.add(PersistentEntity.#getDynamicPropertyKey(uniqueId));
		PersistentEntity.#instances.set(uniqueId, this);
		PersistentEntity.init();
	}

	public get entityId(): string | null {
		return PersistentEntity.#getStoredEntityId(this.uniqueId);
	}

	public get entity(): Entity | undefined {
		const entityId = this.entityId;
		if (entityId === null) {
			return undefined;
		}
		try {
			return world.getEntity(entityId);
		} catch (_error) {
			return undefined;
		}
	}

	public get isSpawned(): boolean {
		return this.entityId !== null;
	}

	public get isLoaded(): boolean {
		return this.entity !== undefined;
	}

	public spawn(
		typeId: VanillaEntityIdentifier,
		location: Vector3,
		dimension: Dimension,
		options?: PersistentEntitySpawnOptions,
	): Entity | undefined {
		const existingEntity = this.entity;
		if (existingEntity !== undefined) {
			if (existingEntity.typeId !== typeId) {
				existingEntity.remove();
				PersistentEntity.#setStoredEntityId(this.uniqueId, null);
			} else {
				if (options?.facingLocation === undefined) {
					existingEntity.teleport(location, { dimension });
				} else {
					teleportLocation(
						existingEntity,
						{ facing: options.facingLocation, pos: location },
						dimension,
					);
				}
				return existingEntity;
			}
		}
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

	public remove(): boolean {
		const entity = this.entity;
		if (entity === undefined) {
			return false;
		}
		try {
			entity.remove();
		} catch (_error) {
			return false;
		}
		PersistentEntity.#setStoredEntityId(this.uniqueId, null);
		return true;
	}

	static readonly #dynamicPropertyPrefix = "frogzalcoatl:presistant_entity_id_";
	static readonly #entityUniqueIdProperty = "frogzalcoatl:prsistent_entity_unique_id";
	static readonly #dyanamicPropertyIds = new Set<string>();
	static readonly #entityIds = new Map<string, string | null>(); // [uniqueId, entityId]
	static readonly #instances = new Map<string, PersistentEntity>();

	// Returns amount of removed properties
	public static cleanupDynamicProperties(): number {
		let removed = 0;
		const propertyIds = world.getDynamicPropertyIds();
		for (const id of propertyIds) {
			if (
				id.startsWith(PersistentEntity.#dynamicPropertyPrefix) &&
				!PersistentEntity.#dyanamicPropertyIds.has(id)
			) {
				world.setDynamicProperty(id, undefined);
				const uniqueId = id.slice(PersistentEntity.#dynamicPropertyPrefix.length);
				PersistentEntity.#entityIds.delete(uniqueId);
				removed++;
			}
		}
		return removed;
	}

	static #getDynamicPropertyKey(uniqueId: string): string {
		return `${PersistentEntity.#dynamicPropertyPrefix}${uniqueId}`;
	}

	static #getStoredEntityId(uniqueId: string): string | null {
		if (PersistentEntity.#entityIds.has(uniqueId)) {
			return PersistentEntity.#entityIds.get(uniqueId) ?? null;
		}
		const result = world.getDynamicProperty(PersistentEntity.#getDynamicPropertyKey(uniqueId));
		const entityId = typeof result === "string" ? result : null;
		PersistentEntity.#entityIds.set(uniqueId, entityId);
		return entityId;
	}

	static #setStoredEntityId(uniqueId: string, entityId: string | null): void {
		PersistentEntity.#entityIds.set(uniqueId, entityId);
		world.setDynamicProperty(
			PersistentEntity.#getDynamicPropertyKey(uniqueId),
			entityId ?? undefined,
		);
	}

	static #entityDie = (event: EntityDieAfterEvent): void => {
		if (!isEntityValid(event.deadEntity)) {
			return;
		}
		const uniqueId = event.deadEntity.getDynamicProperty(
			PersistentEntity.#entityUniqueIdProperty,
		);
		if (typeof uniqueId !== "string") {
			return;
		}
		if (PersistentEntity.#getStoredEntityId(uniqueId) === event.deadEntity.id) {
			PersistentEntity.#setStoredEntityId(uniqueId, null);
		}
	};

	static #entityLoad = (event: EntityLoadAfterEvent): void => {
		const uniqueId = event.entity.getDynamicProperty(PersistentEntity.#entityUniqueIdProperty);
		if (typeof uniqueId !== "string") {
			return;
		}
		const savedId = PersistentEntity.#getStoredEntityId(uniqueId);
		if (savedId !== null && savedId !== event.entity.id) {
			try {
				event.entity.remove();
			} catch (_error) {}
		} else {
			const persistentEntity = PersistentEntity.#instances.get(uniqueId);
			if (persistentEntity !== undefined) {
				persistentEntity.onLoad.triggerEvent({
					entity: event.entity,
					persistentEntity: persistentEntity,
				});
			}
		}
	};

	static #isInitialized = false;

	public static init(): void {
		if (!PersistentEntity.#isInitialized) {
			world.afterEvents.entityDie.subscribe(PersistentEntity.#entityDie);
			world.afterEvents.entityLoad.subscribe(PersistentEntity.#entityLoad);
			PersistentEntity.#isInitialized = true;
		}
	}

	public static shutdown(): void {
		if (PersistentEntity.#isInitialized) {
			world.afterEvents.entityDie.unsubscribe(PersistentEntity.#entityDie);
			world.afterEvents.entityLoad.unsubscribe(PersistentEntity.#entityLoad);
			PersistentEntity.#isInitialized = false;
		}
	}
}
