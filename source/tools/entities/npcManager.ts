/** biome-ignore-all lint/style/useExportsLast: Running init below export */
import {
	type Dimension,
	EntityComponentTypes,
	type EntityHitEntityAfterEvent,
	type EntityRemoveAfterEvent,
	Player,
	type PlayerInteractWithEntityBeforeEvent,
	system,
	type Vector3,
	world,
} from "@minecraft/server";
import { MinecraftEntityTypes } from "@minecraft/vanilla-data";
import { EventSignal } from "../core/eventSignal";
import { FloatingText } from "./floatingText";
import { PersistantEntity, type PersistantEntitySpawnOptions } from "./persistantEntity";

export interface NpcInteractEvent {
	npc: Npc;
	player: Player;
}

export class Npc {
	public readonly onInteract: EventSignal<NpcInteractEvent>;
	private _skinIndex: number;
	private _npc: PersistantEntity;
	private _floatingText: FloatingText;

	public constructor(
		uniqueIdNpc: string,
		uniqueIdFloatingText: string,
		nameTag: string,
		skinIndex = 0,
	) {
		this.onInteract = new EventSignal();
		this._npc = new PersistantEntity(uniqueIdNpc);
		this._floatingText = new FloatingText(uniqueIdFloatingText, nameTag);
		this._skinIndex = skinIndex;
	}

	public get nameTag(): string {
		return this._floatingText.nameTag;
	}

	public set nameTag(val: string) {
		this._floatingText.nameTag = val;
	}

	public get skinIndex(): number | undefined {
		return this._skinIndex;
	}

	public set skinIndex(val: number) {
		const oldIndex = this._skinIndex;
		this._skinIndex = val;
		if (this._npc.entity !== undefined && !this.updateSkinIndex()) {
			this._skinIndex = oldIndex;
		}
	}

	public get isSpawned(): boolean {
		return this._npc.isSpawned;
	}

	private updateSkinIndex(): boolean {
		const entity = this._npc.entity;
		if (entity === undefined) {
			return false;
		}
		const npc = entity.getComponent(EntityComponentTypes.Npc);
		if (npc === undefined) {
			return false;
		}
		npc.name = "";
		// skinIndex unexplainably throws errors right now, will try again in future
		// npc.skinIndex = this._skinIndex;
		return true;
	}

	public spawn(
		location: Vector3,
		dimension: Dimension,
		options?: PersistantEntitySpawnOptions,
	): boolean {
		const npc = this._npc.spawn(MinecraftEntityTypes.Npc, location, dimension, options);
		if (npc === undefined) {
			return false;
		}
		Npc._npcIds.set(npc.id, this);
		this.updateSkinIndex();
		location.y += 1.5;
		this._floatingText.spawn(location, dimension);
		return true;
	}

	public remove(): boolean {
		const npcId = this._npc.entity?.id;
		const npcResult = this._npc.remove();
		if (npcId !== undefined && npcResult) {
			Npc._npcIds.delete(npcId);
		}
		const textResult = this._floatingText.remove();
		return npcResult || textResult;
	}

	private static _npcIds = new Map<string, Npc>();

	private static entityHitEntity = (event: EntityHitEntityAfterEvent): void => {
		const npc = Npc._npcIds.get(event.hitEntity.id);
		if (npc !== undefined && event.damagingEntity instanceof Player) {
			npc.onInteract.triggerEvent({ npc: npc, player: event.damagingEntity });
		}
	};

	private static playerInteractWithEntity = (event: PlayerInteractWithEntityBeforeEvent): void => {
		const npc = Npc._npcIds.get(event.target.id);
		if (npc !== undefined) {
			event.cancel = true;
			system.run(() => {
				npc.onInteract.triggerEvent({ npc: npc, player: event.player });
			});
		}
	};

	private static entityRemove = (event: EntityRemoveAfterEvent): void => {
		Npc._npcIds.delete(event.removedEntityId);
	};

	private static _isInitialized = false;

	public static init(): void {
		if (!Npc._isInitialized) {
			world.afterEvents.entityHitEntity.subscribe(Npc.entityHitEntity);
			world.beforeEvents.playerInteractWithEntity.subscribe(Npc.playerInteractWithEntity);
			world.afterEvents.entityRemove.subscribe(Npc.entityRemove);
			Npc._isInitialized = true;
		}
	}

	public static shutdown(): void {
		if (Npc._isInitialized) {
			world.afterEvents.entityHitEntity.unsubscribe(Npc.entityHitEntity);
			world.beforeEvents.playerInteractWithEntity.unsubscribe(Npc.playerInteractWithEntity);
			world.afterEvents.entityRemove.unsubscribe(Npc.entityRemove);
			Npc._isInitialized = false;
		}
	}
}
Npc.init();
