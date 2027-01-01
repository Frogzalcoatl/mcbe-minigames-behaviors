/** biome-ignore-all lint/style/useNamingConvention: enum style */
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

export const NpcRemovalResult = {
	Failure: 0,
	FloatingTextFailure: 1,
	Success: 2,
} as const;
export type NpcRemovalResult = (typeof NpcRemovalResult)[keyof typeof NpcRemovalResult];

// biome-ignore lint/style/useExportsLast: Running init below
export class Npc {
	public onInteract: ((event: NpcInteractEvent) => void) | null;
	#skinIndex: number;
	#npc: PersistentEntity;
	#floatingText: FloatingText;

	public constructor(uniqueId: string, options?: NpcCreationOptions) {
		this.onInteract = null;
		this.#npc = new PersistentEntity(uniqueId);
		this.#npc.onLoad.subscribe(this.#onLoad);
		this.#floatingText = new FloatingText(
			options?.uniqueIdFloatingText ?? `${uniqueId}_text`,
			options?.nameTag ?? "",
		);
		this.#skinIndex = options?.skinIndex ?? 0;
	}

	public get nameTag(): string {
		return this.#floatingText.nameTag;
	}

	public set nameTag(val: string) {
		this.#floatingText.nameTag = val;
	}

	public get skinIndex(): number | undefined {
		return this.#skinIndex;
	}

	public set skinIndex(val: number) {
		const oldIndex = this.#skinIndex;
		this.#skinIndex = val;
		if (this.#npc.entity !== undefined && !this.#attemptSkinIndexUpdate()) {
			this.#skinIndex = oldIndex;
		}
	}

	public get isSpawned(): boolean {
		return this.#npc.isSpawned;
	}

	public get isLoaded(): boolean {
		return this.#npc.isLoaded;
	}

	#attemptSkinIndexUpdate(): boolean {
		const entity = this.#npc.entity;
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
	): void {
		const npc = this.#npc.spawn(MinecraftEntityTypes.Npc, location, dimension, options);
		if (npc === undefined) {
			return;
		}
		Npc.#npcIds.set(npc.id, this);
		this.#attemptSkinIndexUpdate();
		const textLocation = { ...location };
		textLocation.y += 2;
		this.#floatingText.spawn(textLocation, dimension);
		return;
	}

	public forceRemove(): void {
		const npcId = this.#npc.entityId;
		this.#npc.forceRemove();
		if (npcId !== undefined) {
			Npc.#npcIds.delete(npcId);
		}
		this.#floatingText.forceRemove();
	}

	public attemptRemove(): NpcRemovalResult {
		const npcId = this.#npc.entityId;
		if (!this.#npc.attemptRemove()) {
			return NpcRemovalResult.Failure;
		}
		if (npcId !== undefined) {
			Npc.#npcIds.delete(npcId);
		}
		if (!this.#floatingText.attemptRemove()) {
			return NpcRemovalResult.FloatingTextFailure;
		}
		return NpcRemovalResult.Success;
	}

	#onLoad = (event: PersistentEntityLoadEvent): void => {
		Npc.#npcIds.set(event.entity.id, this);
	};

	static #npcIds = new Map<string, Npc>();

	static #entityHitEntity = (event: EntityHitEntityAfterEvent): void => {
		const npc = Npc.#npcIds.get(event.hitEntity.id);
		if (npc !== undefined && npc.onInteract !== null && event.damagingEntity instanceof Player) {
			npc.onInteract({ npc: npc, player: event.damagingEntity });
		}
	};

	static #playerInteractWithEntity = (event: PlayerInteractWithEntityBeforeEvent): void => {
		const npc = Npc.#npcIds.get(event.target.id);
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

	static #entityDie = (event: EntityDieAfterEvent): void => {
		Npc.#npcIds.delete(event.deadEntity.id);
	};

	static #isInitialized = false;

	public static init(): void {
		if (!Npc.#isInitialized) {
			world.afterEvents.entityHitEntity.subscribe(Npc.#entityHitEntity);
			world.beforeEvents.playerInteractWithEntity.subscribe(Npc.#playerInteractWithEntity);
			world.afterEvents.entityDie.subscribe(Npc.#entityDie);
			Npc.#isInitialized = true;
		}
	}

	public static shutdown(): void {
		if (Npc.#isInitialized) {
			world.afterEvents.entityHitEntity.unsubscribe(Npc.#entityHitEntity);
			world.beforeEvents.playerInteractWithEntity.unsubscribe(Npc.#playerInteractWithEntity);
			world.afterEvents.entityDie.unsubscribe(Npc.#entityDie);
			Npc.#isInitialized = false;
		}
	}
}
Npc.init();
