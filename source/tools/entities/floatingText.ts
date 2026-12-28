/** biome-ignore-all lint/style/useExportsLast: Running init below export */
import {
	type Dimension,
	type EntityLoadAfterEvent,
	type EntityRemoveAfterEvent,
	type Vector3,
	world,
} from "@minecraft/server";
import { MinecraftEntityTypes } from "@minecraft/vanilla-data";
import { PersistantEntity } from "./persistantEntity";

export class FloatingText {
	private _persistantEntity: PersistantEntity;
	private _nameTag: string;

	public constructor(persistantEntityId: string, nameTag: string) {
		this._persistantEntity = new PersistantEntity(persistantEntityId);
		this._nameTag = nameTag;
	}

	public get nameTag(): string {
		return this._nameTag;
	}

	public set nameTag(val: string) {
		this._nameTag = val;
		this.updateNameTag();
	}

	public spawn(location: Vector3, dimension: Dimension): void {
		const entity = this._persistantEntity.spawn(
			MinecraftEntityTypes.ArmorStand,
			location,
			dimension,
			{
				spawnEvent: "mg:as_floating_text",
			},
		);
		if (entity !== undefined) {
			entity.nameTag = this._nameTag;
			FloatingText._entityIds.set(entity.id, this);
		}
	}

	public remove(): boolean {
		const entityId = this._persistantEntity.entity?.id;
		if (entityId === undefined || !this._persistantEntity.remove()) {
			return false;
		}
		FloatingText._entityIds.delete(entityId);
		return true;
	}

	private updateNameTag(): void {
		const entity = this._persistantEntity.entity;
		if (entity !== undefined) {
			entity.nameTag = this._nameTag;
		}
	}

	private static readonly _entityIds = new Map<string, FloatingText>();

	private static entityLoad = (event: EntityLoadAfterEvent): void => {
		const floatingText = this._entityIds.get(event.entity.id);
		if (floatingText !== undefined) {
			floatingText.updateNameTag();
		}
	};

	private static entityRemove = (event: EntityRemoveAfterEvent): void => {
		FloatingText._entityIds.delete(event.removedEntityId);
	};

	private static _isInitialized = false;

	public static init(): void {
		if (!FloatingText._isInitialized) {
			world.afterEvents.entityLoad.subscribe(FloatingText.entityLoad);
			world.afterEvents.entityRemove.subscribe(FloatingText.entityRemove);
			FloatingText._isInitialized = true;
		}
	}

	public static shutdown(): void {
		if (FloatingText._isInitialized) {
			world.afterEvents.entityLoad.unsubscribe(FloatingText.entityLoad);
			world.afterEvents.entityRemove.unsubscribe(FloatingText.entityRemove);
			FloatingText._isInitialized = false;
		}
	}
}
FloatingText.init();
