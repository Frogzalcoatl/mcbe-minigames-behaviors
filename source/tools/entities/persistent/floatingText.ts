import type { Dimension, Vector3 } from "@minecraft/server";
import { MinecraftEntityTypes } from "@minecraft/vanilla-data";
import { PersistentEntity, type PersistentEntityLoadEvent } from "./persistentEntity";

export class FloatingText {
	#persistentEntity: PersistentEntity;
	#nameTag: string;

	public constructor(persistentEntityId: string, nameTag: string) {
		this.#persistentEntity = new PersistentEntity(persistentEntityId);
		this.#persistentEntity.onLoad.subscribe(this.#onLoad);
		this.#nameTag = nameTag;
	}

	public get nameTag(): string {
		return this.#nameTag;
	}

	public set nameTag(val: string) {
		this.#nameTag = val;
		const entity = this.#persistentEntity.entity;
		if (entity !== undefined) {
			entity.nameTag = val;
		}
	}

	public get isSpawned(): boolean {
		return this.#persistentEntity.isSpawned;
	}

	public get isLoaded(): boolean {
		return this.#persistentEntity.isLoaded;
	}

	public spawn(location: Vector3, dimension: Dimension): void {
		const entity = this.#persistentEntity.spawn(
			MinecraftEntityTypes.ArmorStand,
			location,
			dimension,
			{
				spawnEvent: "frogzalcoatl:as_floating_text",
			},
		);
		if (entity !== undefined) {
			entity.nameTag = this.#nameTag;
		}
	}

	public attemptRemove(): boolean {
		return this.#persistentEntity.attemptRemove();
	}

	public forceRemove(): void {
		this.#persistentEntity.forceRemove();
	}

	#onLoad = (event: PersistentEntityLoadEvent): void => {
		event.entity.nameTag = this.#nameTag;
	};
}
