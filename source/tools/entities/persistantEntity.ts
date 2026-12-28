/** biome-ignore-all lint/style/useExportsLast: Init run below class declaration */
import {
	type Dimension,
	type Entity,
	type SpawnEntityOptions,
	type VanillaEntityIdentifier,
	type Vector3,
	world,
} from "@minecraft/server";
import { teleportLocation } from "../world/locations";

export interface PersistantEntitySpawnOptions {
	facingLocation?: Vector3;
	spawnEvent?: string;
}

// An entity that persists between world loads

export class PersistantEntity {
	public readonly uniqueId: string;
	private _entityId: string | null;

	public constructor(uniqueId: string) {
		this.uniqueId = uniqueId;
		this._entityId = null;
	}

	public get entityId(): string | null {
		return this._entityId;
	}

	public get entity(): Entity | undefined {
		if (this._entityId === null) {
			this._entityId = this.getEntityIdFromWorld();
			if (this._entityId === null) {
				return undefined;
			}
		}
		try {
			return world.getEntity(this._entityId);
		} catch (_error) {
			this._entityId = null;
			this.saveEntityIdToWorld();
			return undefined;
		}
	}

	public get isSpawned(): boolean {
		return this._entityId !== null;
	}

	public spawn(
		typeId: VanillaEntityIdentifier,
		location: Vector3,
		dimension: Dimension,
		options?: PersistantEntitySpawnOptions,
	): Entity | undefined {
		const entity = this.entity;
		if (entity !== undefined) {
			if (entity.typeId === typeId) {
				teleportLocation(
					entity,
					{ facing: options?.facingLocation ?? location, pos: location },
					dimension,
				);
				return entity;
			} else {
				entity.remove();
				this._entityId = null;
				this.saveEntityIdToWorld();
			}
		}
		try {
			const spawnOptions: SpawnEntityOptions = {
				initialPersistence: true,
			};
			if (options?.spawnEvent !== undefined) {
				spawnOptions.spawnEvent = options.spawnEvent;
			}
			const newEntity = dimension.spawnEntity(typeId, location, options);
			if (options?.facingLocation !== undefined) {
				newEntity.teleport(location, { facingLocation: options.facingLocation });
			}
			this._entityId = newEntity.id;
			this.saveEntityIdToWorld();
			return newEntity;
		} catch (_error) {
			this._entityId = null;
			this.saveEntityIdToWorld();
			return undefined;
		}
	}

	public remove(): boolean {
		const entity = this.entity;
		if (entity !== undefined) {
			entity.remove();
			this._entityId = null;
			this.saveEntityIdToWorld();
			return true;
		}
		return false;
	}

	private getWorldDynamicProperty(): string {
		return `${PersistantEntity._dynamicPropertyPrefix}${this.uniqueId}`;
	}

	private getEntityIdFromWorld(): string | null {
		const result = world.getDynamicProperty(this.getWorldDynamicProperty());
		return typeof result === "string" ? result : null;
	}

	private saveEntityIdToWorld(): void {
		world.setDynamicProperty(this.getWorldDynamicProperty(), this._entityId ?? undefined);
	}

	private static _dyanamicPropertyIds = new Set<string>();

	private static readonly _dynamicPropertyPrefix = "frogzalcoatl:presistant_entity_id_";

	// Returns amount of removed properties
	public static cleanupDynamicProperties(): number {
		let removed = 0;
		const propertyIds = world.getDynamicPropertyIds();
		for (const id of propertyIds) {
			if (
				id.startsWith(PersistantEntity._dynamicPropertyPrefix) &&
				!PersistantEntity._dyanamicPropertyIds.has(id)
			) {
				world.setDynamicProperty(id, undefined);
				removed++;
			}
		}
		return removed;
	}
}
