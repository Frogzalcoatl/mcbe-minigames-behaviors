import type { Dimension, Vector3 } from "@minecraft/server";
import { MinecraftEntityTypes } from "@minecraft/vanilla-data";
import { PersistentEntity, type PersistentEntityLoadEvent } from "./persistentEntity";

export class FloatingText {
	private _persistentEntity: PersistentEntity;
	private _nameTag: string;

	public constructor(persistentEntityId: string, nameTag: string) {
		this._persistentEntity = new PersistentEntity(persistentEntityId);
		this._persistentEntity.onLoad.subscribe(this.onLoad);
		this._nameTag = nameTag;
	}

	public get nameTag(): string {
		return this._nameTag;
	}

	public set nameTag(val: string) {
		this._nameTag = val;
		const entity = this._persistentEntity.entity;
		if (entity !== undefined) {
			entity.nameTag = val;
		}
	}

	public get isSpawned(): boolean {
		return this._persistentEntity.isSpawned;
	}

	public get isLoaded(): boolean {
		return this._persistentEntity.isLoaded;
	}

	public spawn(location: Vector3, dimension: Dimension): void {
		const entity = this._persistentEntity.spawn(
			MinecraftEntityTypes.ArmorStand,
			location,
			dimension,
			{
				spawnEvent: "frogzalcoatl:as_floating_text",
			},
		);
		if (entity !== undefined) {
			entity.nameTag = this._nameTag;
		}
	}

	public remove(): boolean {
		return this._persistentEntity.remove();
	}

	private onLoad = (event: PersistentEntityLoadEvent): void => {
		event.entity.nameTag = this._nameTag;
	};
}
