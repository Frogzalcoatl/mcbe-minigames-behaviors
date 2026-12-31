import {
	EntitySwingSource,
	HeldItemOption,
	type ItemStack,
	type ItemUseAfterEvent,
	type Player,
	type PlayerSwingStartAfterEvent,
	system,
	world,
} from "@minecraft/server";
import { EventSignal } from "../core/eventSignal";

interface ItemUseEntry {
	callback: (event: ItemUseAfterEvent) => void;
	cooldownTicks: number;
}

type ItemSwingHandler = (event: PlayerSwingStartAfterEvent) => void;

export interface ItemUseRejectEvent {
	item: ItemStack;
	player: Player;
	ticksRemaining: number;
}

export interface ItemCooldownCompleteEvent {
	item: ItemStack;
	player: Player;
}

export class ItemEventManager {
	public readonly onUseReject: EventSignal<ItemUseRejectEvent>;
	public readonly onCooldownComplete: EventSignal<ItemCooldownCompleteEvent>;
	readonly #itemUse: Map<string, ItemUseEntry>;
	readonly #itemSwing: Map<string, ItemSwingHandler>;
	readonly #cooldownCompleteIds: Set<number>;
	#isInitialized: boolean;

	public constructor() {
		this.onUseReject = new EventSignal();
		this.onCooldownComplete = new EventSignal();
		this.#itemUse = new Map();
		this.#itemSwing = new Map();
		this.#cooldownCompleteIds = new Set();
		this.#isInitialized = false;
	}

	public registerItemUse(
		typeId: string,
		nameTag: string | null,
		cooldownTicks: number,
		callback: (event: ItemUseAfterEvent) => void,
	): void {
		this.#itemUse.set(ItemEventManager.cooldownCategory(typeId, nameTag ?? undefined), {
			callback: callback,
			cooldownTicks: cooldownTicks,
		});
	}

	public unregisterItemUse(typeId: string, nameTag: string | null): boolean {
		return this.#itemUse.delete(ItemEventManager.cooldownCategory(typeId, nameTag ?? undefined));
	}

	public registerItemSwing(
		typeId: string,
		nameTag: string | null,
		callback: (event: PlayerSwingStartAfterEvent) => void,
	): void {
		this.#itemSwing.set(
			ItemEventManager.cooldownCategory(typeId, nameTag ?? undefined),
			callback,
		);
	}

	public unregisterItemSwing(typeId: string, nameTag: string | null): boolean {
		return this.#itemSwing.delete(
			ItemEventManager.cooldownCategory(typeId, nameTag ?? undefined),
		);
	}

	#itemUseCallback = (event: ItemUseAfterEvent): void => {
		const category: string = ItemEventManager.cooldownCategory(
			event.itemStack.typeId,
			event.itemStack.nameTag,
		);
		const entry: ItemUseEntry | undefined = this.#itemUse.get(category);
		if (entry === undefined) {
			return;
		}
		if (entry.cooldownTicks <= 0) {
			entry.callback(event);
			return;
		}
		if (event.source.getItemCooldown(category) <= 0) {
			entry.callback(event);
			event.source.startItemCooldown(category, entry.cooldownTicks);
			const runId: number = system.runTimeout(() => {
				if (event.source.isValid) {
					this.onCooldownComplete.triggerEvent({
						item: event.itemStack,
						player: event.source,
					});
				}
				this.#cooldownCompleteIds.delete(runId);
			}, entry.cooldownTicks);
			this.#cooldownCompleteIds.add(runId);
		} else {
			const rejectEvent: ItemUseRejectEvent = {
				item: event.itemStack,
				player: event.source,
				ticksRemaining: event.source.getItemCooldown(category),
			};
			this.onUseReject.triggerEvent(rejectEvent);
		}
	};

	#playerSwingCallback = (event: PlayerSwingStartAfterEvent): void => {
		if (event.heldItemStack === undefined) {
			return;
		}
		const callback: ItemSwingHandler | undefined = this.#itemSwing.get(
			ItemEventManager.cooldownCategory(event.heldItemStack.typeId, event.heldItemStack.nameTag),
		);
		if (callback !== undefined) {
			callback(event);
		}
	};

	public init(): void {
		if (!this.#isInitialized) {
			world.afterEvents.itemUse.subscribe(this.#itemUseCallback);
			world.afterEvents.playerSwingStart.subscribe(this.#playerSwingCallback, {
				heldItemOption: HeldItemOption.AnyItem,
				swingSource: EntitySwingSource.Attack,
			});
			this.#isInitialized = true;
		}
	}

	public shutdown(): void {
		if (this.#isInitialized) {
			world.afterEvents.itemUse.unsubscribe(this.#itemUseCallback);
			world.afterEvents.playerSwingStart.unsubscribe(this.#playerSwingCallback);
			for (const id of this.#cooldownCompleteIds) {
				system.clearRun(id);
			}
			this.#cooldownCompleteIds.clear();
			this.#isInitialized = false;
		}
	}

	public static cooldownCategory(typeId: string, nameTag?: string): string {
		return `${typeId}:${nameTag ?? "default"}`;
	}
}
