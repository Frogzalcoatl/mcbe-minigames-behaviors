import type { Dimension, Vector3 } from "@minecraft/server";
import { MinecraftEntityTypes } from "@minecraft/vanilla-data";
import { PersistentEntity, type PersistentEntityLoadEvent } from "./persistantEntity";

export class FloatingText {
	private _persistantEntity: PersistentEntity;
	private _nameTag: string;

	public constructor(persistantEntityId: string, nameTag: string) {
		this._persistantEntity = new PersistentEntity(persistantEntityId);
		this._persistantEntity.onLoad.subscribe(this.onLoad);
		this._nameTag = nameTag;
	}

	public get nameTag(): string {
		return this._nameTag;
	}

	public set nameTag(val: string) {
		this._nameTag = val;
		const entity = this._persistantEntity.entity;
		if (entity !== undefined) {
			entity.nameTag = val;
		}
	}

	public get isSpawned(): boolean {
		return this._persistantEntity.isSpawned;
	}

	public spawn(location: Vector3, dimension: Dimension): void {
		const entity = this._persistantEntity.spawn(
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
		return this._persistantEntity.remove();
	}

	private onLoad = (event: PersistentEntityLoadEvent): void => {
		event.entity.nameTag = this._nameTag;
	};
}
