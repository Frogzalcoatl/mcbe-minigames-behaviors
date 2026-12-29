import {
	type Dimension,
	EntityComponentTypes,
	type EntityDieAfterEvent,
	type EntityHitEntityAfterEvent,
	GameMode,
	Player,
	type PlayerInteractWithEntityBeforeEvent,
	PlayerPermissionLevel,
	system,
	type Vector3,
	world,
} from "@minecraft/server";
import { MinecraftEntityTypes } from "@minecraft/vanilla-data";
import { FloatingText } from "./floatingText";
import {
	PersistentEntity,
	type PersistentEntityLoadEvent,
	type PersistentEntitySpawnOptions,
} from "./persistentEntity";

export interface NpcInteractEvent {
	npc: Npc;
	player: Player;
}

export interface NpcCreationOptions {
	nameTag?: string;
	skinIndex?: number;
	uniqueIdFloatingText?: string;
}

// biome-ignore lint/style/useExportsLast: Running init below
export class Npc {
	public onInteract: ((event: NpcInteractEvent) => void) | null;
	private _skinIndex: number;
	private _npc: PersistentEntity;
	private _floatingText: FloatingText;

	public constructor(uniqueId: string, options?: NpcCreationOptions) {
		this.onInteract = null;
		this._npc = new PersistentEntity(uniqueId);
		this._npc.onLoad.subscribe(this.onLoad);
		this._floatingText = new FloatingText(
			options?.uniqueIdFloatingText ?? `${uniqueId}_text`,
			options?.nameTag ?? "",
		);
		this._skinIndex = options?.skinIndex ?? 0;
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

	public get isLoaded(): boolean {
		return this._npc.isLoaded;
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
		options?: PersistentEntitySpawnOptions,
	): boolean {
		const npc = this._npc.spawn(MinecraftEntityTypes.Npc, location, dimension, options);
		if (npc === undefined) {
			return false;
		}
		Npc._npcIds.set(npc.id, this);
		this.updateSkinIndex();
		const textLocation = { ...location };
		textLocation.y += 2;
		this._floatingText.spawn(textLocation, dimension);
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

	private onLoad = (event: PersistentEntityLoadEvent): void => {
		Npc._npcIds.set(event.entity.id, this);
	};

	private static _npcIds = new Map<string, Npc>();

	private static entityHitEntity = (event: EntityHitEntityAfterEvent): void => {
		const npc = Npc._npcIds.get(event.hitEntity.id);
		if (npc !== undefined && npc.onInteract !== null && event.damagingEntity instanceof Player) {
			npc.onInteract({ npc: npc, player: event.damagingEntity });
		}
	};

	private static playerInteractWithEntity = (event: PlayerInteractWithEntityBeforeEvent): void => {
		const npc = Npc._npcIds.get(event.target.id);
		if (npc !== undefined) {
			if (
				event.player.isSneaking &&
				event.player.playerPermissionLevel === PlayerPermissionLevel.Operator &&
				event.player.getGameMode() === GameMode.Creative
			) {
				return;
			}
			event.cancel = true;
			system.run(() => {
				if (npc.onInteract !== null) {
					npc.onInteract({ npc: npc, player: event.player });
				}
			});
		}
	};

	private static entityDie = (event: EntityDieAfterEvent): void => {
		Npc._npcIds.delete(event.deadEntity.id);
	};

	private static _isInitialized = false;

	public static init(): void {
		if (!Npc._isInitialized) {
			world.afterEvents.entityHitEntity.subscribe(Npc.entityHitEntity);
			world.beforeEvents.playerInteractWithEntity.subscribe(Npc.playerInteractWithEntity);
			world.afterEvents.entityDie.subscribe(Npc.entityDie);
			Npc._isInitialized = true;
		}
	}

	public static shutdown(): void {
		if (Npc._isInitialized) {
			world.afterEvents.entityHitEntity.unsubscribe(Npc.entityHitEntity);
			world.beforeEvents.playerInteractWithEntity.unsubscribe(Npc.playerInteractWithEntity);
			world.afterEvents.entityDie.unsubscribe(Npc.entityDie);
			Npc._isInitialized = false;
		}
	}
}
Npc.init();
