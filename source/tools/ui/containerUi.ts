/** biome-ignore-all lint/style/useNamingConvention: enum style */
/** biome-ignore-all assist/source/useSortedKeys: enum style */

import {
	type Container,
	EntityComponentTypes,
	type ItemStack,
	Player,
	type VirtualContainer,
	type VirtualContainerCloseAfterEvent,
	VirtualContainerCloseReason,
	type VirtualContainerItemChangeAfterEvent,
	type VirtualContainerOptions,
	world,
} from "@minecraft/server";
import { removeItem } from "../items/componentUtils";

interface NextContainerUiData {
	readonly size: number;
	readonly title: string | undefined;
	readonly ui: ContainerUi;
}

interface ContainerUiData {
	readonly ui: ContainerUi;
	readonly virtualContainer: VirtualContainer;
}

export interface ContainerUiItemSelectEvent {
	readonly item: ItemStack;
	readonly player: Player;
	readonly slot: number;
	readonly virtualContainer: VirtualContainer;
}

export interface ContainerUiBeforeOpenEvent {
	readonly container: Container;
	readonly player: Player;
}

export interface ContainerUiViewer {
	readonly container: Container;
	readonly player: Player;
}

export const ContainerUiViewState = {
	None: 0,
	Open: 1,
	AwaitingOpen: 2,
} as const;
export type ContainerUiViewState = (typeof ContainerUiViewState)[keyof typeof ContainerUiViewState];

export class ContainerUi {
	public beforeOpen: ((event: ContainerUiBeforeOpenEvent) => void) | null;
	public onClose: ((event: VirtualContainerCloseAfterEvent) => void) | null;
	public onItemSelection: ((event: ContainerUiItemSelectEvent) => void) | null;
	readonly #viewerIds: Set<string>;

	public constructor() {
		this.beforeOpen = null;
		this.onClose = null;
		this.onItemSelection = null;
		this.#viewerIds = new Set();
	}

	public get viewerIds(): SetIterator<string> {
		return this.#viewerIds.values();
	}

	public get viewerCount(): number {
		return this.#viewerIds.size;
	}

	public open(player: Player, size: number, title?: string): void {
		if (!ContainerUi.#isInitialized) {
			ContainerUi.init();
		}
		const previousUiData = ContainerUi.#currentPlayerUi.get(player.id);
		if (previousUiData !== undefined) {
			// Must wait for previous to close before opening
			previousUiData.ui.close(player);
			ContainerUi.#nextPlayerUi.set(player.id, { ui: this, size: size, title: title });
			return;
		}
		const options: VirtualContainerOptions = {
			size: size,
		};
		if (title !== undefined) {
			options.title = title;
		}
		const virtualContainer = world.virtualContainerManager.create(options);
		if (this.beforeOpen !== null) {
			this.beforeOpen({ container: virtualContainer, player: player });
		}
		try {
			virtualContainer.open(player);
		} catch {
			return;
		}
		ContainerUi.#currentPlayerUi.set(player.id, { ui: this, virtualContainer: virtualContainer });
		this.#viewerIds.add(player.id);
	}

	public close(player: Player): void {
		const uiData = ContainerUi.#currentPlayerUi.get(player.id);
		if (uiData === undefined || uiData.ui !== this) {
			return;
		}
		uiData.virtualContainer.close(player);
	}

	public hasViewer(player: Player): ContainerUiViewState {
		if (this.#viewerIds.has(player.id)) {
			return ContainerUiViewState.Open;
		} else if (ContainerUi.#nextPlayerUi.get(player.id)?.ui === this) {
			return ContainerUiViewState.AwaitingOpen;
		} else {
			return ContainerUiViewState.None;
		}
	}

	public getViewer(player: Player): ContainerUiViewer | undefined {
		if (!this.#viewerIds.has(player.id)) {
			return undefined;
		}
		const uiData = ContainerUi.#currentPlayerUi.get(player.id);
		if (uiData === undefined) {
			return undefined;
		}
		return { player: player, container: uiData.virtualContainer };
	}

	public getViewers(): ContainerUiViewer[] {
		const players: ContainerUiViewer[] = [];
		for (const playerId of this.#viewerIds) {
			const player = world.getEntity(playerId);
			if (player instanceof Player === false) {
				continue;
			}
			const uiData = ContainerUi.#currentPlayerUi.get(player.id);
			if (uiData === undefined) {
				continue;
			}
			players.push({ player: player, container: uiData.virtualContainer });
		}
		return players;
	}

	public closeAll(): void {
		for (const playerId of this.#viewerIds) {
			const player = world.getEntity(playerId);
			if (player instanceof Player === false) {
				continue;
			}
			const uiData = ContainerUi.#currentPlayerUi.get(player.id);
			if (uiData === undefined) {
				continue;
			}
			uiData.virtualContainer.close(player);
		}
	}

	static #isInitialized = false;
	static readonly #currentPlayerUi = new Map<string, ContainerUiData>();
	static readonly #nextPlayerUi = new Map<string, NextContainerUiData>();

	static #virtualContainerClose = (event: VirtualContainerCloseAfterEvent): void => {
		const currentUiData = ContainerUi.#currentPlayerUi.get(event.player.id);
		if (currentUiData !== undefined) {
			currentUiData.ui.#viewerIds.delete(event.player.id);
			ContainerUi.#currentPlayerUi.delete(event.player.id);
			if (currentUiData.ui.onClose !== null) {
				currentUiData.ui.onClose(event);
			}
		}
		const nextUiData = ContainerUi.#nextPlayerUi.get(event.player.id);
		if (nextUiData !== undefined) {
			ContainerUi.#nextPlayerUi.delete(event.player.id);
			if (event.player.isValid && event.reason !== VirtualContainerCloseReason.PlayerLeft) {
				nextUiData.ui.open(event.player, nextUiData.size, nextUiData.title);
			}
		}
	};

	static #virtualContainerItemChange = (event: VirtualContainerItemChangeAfterEvent): void => {
		const currentUiData = ContainerUi.#currentPlayerUi.get(event.player.id);
		if (currentUiData === undefined) {
			return;
		}
		const cursor = event.player.getComponent(EntityComponentTypes.CursorInventory);
		const inventory = event.player.getComponent(EntityComponentTypes.Inventory);
		if (event.itemStack !== undefined) {
			// Player put item from their inventory into the container
			// Remove from virtual container and add back to inventory
			event.container.setItem(event.slot, event.beforeItemStack);
			if (inventory !== undefined) {
				inventory.container.addItem(event.itemStack);
			}
		}
		if (event.beforeItemStack !== undefined) {
			if (
				cursor !== undefined &&
				cursor.item !== undefined &&
				cursor.item.typeId === event.beforeItemStack.typeId &&
				cursor.item.nameTag === event.beforeItemStack.nameTag
			) {
				// Player put item from virtual container in their cursor
				// Remove and reset item in virtual container
				cursor.clear();
				event.container.setItem(event.slot, event.beforeItemStack);
			} else if (inventory !== undefined) {
				// Player shift clicked item from virtual container to their inventory
				// Remove and reset item in virtual container
				removeItem(inventory.container, event.beforeItemStack, event.beforeItemStack.amount);
				event.container.setItem(event.slot, event.beforeItemStack);
			}
			if (currentUiData.ui.onItemSelection !== null) {
				currentUiData.ui.onItemSelection({
					item: event.beforeItemStack,
					player: event.player,
					slot: event.slot,
					virtualContainer: event.container,
				});
			}
		}
	};

	public static closeAll(): void {
		ContainerUi.#nextPlayerUi.clear();
		for (const [playerId, uiData] of ContainerUi.#currentPlayerUi) {
			uiData.ui.#viewerIds.delete(playerId);
			uiData.virtualContainer.close();
		}
		ContainerUi.#currentPlayerUi.clear();
	}

	public static init(): void {
		if (!ContainerUi.#isInitialized) {
			world.afterEvents.virtualContainerClose.subscribe(ContainerUi.#virtualContainerClose);
			world.afterEvents.virtualContainerItemChange.subscribe(
				ContainerUi.#virtualContainerItemChange,
			);
			ContainerUi.#isInitialized = true;
		}
	}

	public static shutdown(): void {
		if (ContainerUi.#isInitialized) {
			ContainerUi.closeAll();
			world.afterEvents.virtualContainerClose.unsubscribe(ContainerUi.#virtualContainerClose);
			world.afterEvents.virtualContainerItemChange.unsubscribe(
				ContainerUi.#virtualContainerItemChange,
			);
			ContainerUi.#isInitialized = false;
		}
	}
}
