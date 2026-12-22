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
import { removeItem } from "../utils/componentUtils";

interface NextContainerUiInfo {
	readonly size: number;
	readonly title: string | undefined;
	readonly ui: ContainerUi;
}

interface ContainerUiInfo {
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
	private readonly _viewerIds: Set<string>;

	public constructor() {
		this.beforeOpen = null;
		this.onClose = null;
		this.onItemSelection = null;
		this._viewerIds = new Set();
	}

	public get viewerIds(): SetIterator<string> {
		return this._viewerIds.values();
	}

	public get viewerCount(): number {
		return this._viewerIds.size;
	}

	public open(player: Player, size: number, title?: string): void {
		if (!ContainerUi._isInitialized) {
			ContainerUi.init();
		}
		const previousUiInfo = ContainerUi._currentPlayerUi.get(player.id);
		if (previousUiInfo !== undefined) {
			// Must wait for previous to close before opening
			previousUiInfo.ui.close(player);
			ContainerUi._nextPlayerUi.set(player.id, { ui: this, size: size, title: title });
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
		} catch (_error) {
			return;
		}
		ContainerUi._currentPlayerUi.set(player.id, { ui: this, virtualContainer: virtualContainer });
		this._viewerIds.add(player.id);
	}

	public close(player: Player): boolean {
		const uiInfo = ContainerUi._currentPlayerUi.get(player.id);
		if (uiInfo === undefined || uiInfo.ui !== this) {
			return false;
		}
		return uiInfo.virtualContainer.close(player) === 1;
	}

	public hasViewer(player: Player): ContainerUiViewState {
		if (this._viewerIds.has(player.id)) {
			return ContainerUiViewState.Open;
		} else if (ContainerUi._nextPlayerUi.get(player.id)?.ui === this) {
			return ContainerUiViewState.AwaitingOpen;
		} else {
			return ContainerUiViewState.None;
		}
	}

	public getViewer(player: Player): ContainerUiViewer | undefined {
		if (!this._viewerIds.has(player.id)) {
			return undefined;
		}
		const uiInfo = ContainerUi._currentPlayerUi.get(player.id);
		if (uiInfo === undefined) {
			return undefined;
		}
		return { player: player, container: uiInfo.virtualContainer };
	}

	public getViewers(): ContainerUiViewer[] {
		const players: ContainerUiViewer[] = [];
		for (const playerId of this._viewerIds) {
			const player = world.getEntity(playerId);
			if (player instanceof Player === false) {
				continue;
			}
			const uiInfo = ContainerUi._currentPlayerUi.get(player.id);
			if (uiInfo === undefined) {
				continue;
			}
			players.push({ player: player, container: uiInfo.virtualContainer });
		}
		return players;
	}

	public closeAll(): void {
		for (const playerId of this._viewerIds) {
			const player = world.getEntity(playerId);
			if (player instanceof Player === false) {
				continue;
			}
			const uiInfo = ContainerUi._currentPlayerUi.get(player.id);
			if (uiInfo === undefined) {
				continue;
			}
			uiInfo.virtualContainer.close(player);
		}
	}

	private static _isInitialized = false;
	private static readonly _currentPlayerUi = new Map<string, ContainerUiInfo>();
	private static readonly _nextPlayerUi = new Map<string, NextContainerUiInfo>();

	private static virtualContainerClose = (event: VirtualContainerCloseAfterEvent): void => {
		const currentUiInfo = ContainerUi._currentPlayerUi.get(event.player.id);
		if (currentUiInfo !== undefined) {
			currentUiInfo.ui._viewerIds.delete(event.player.id);
			ContainerUi._currentPlayerUi.delete(event.player.id);
			currentUiInfo.ui._viewerIds.delete(event.player.id);
			if (currentUiInfo.ui.onClose !== null) {
				currentUiInfo.ui.onClose(event);
			}
		}
		const nextUiInfo = ContainerUi._nextPlayerUi.get(event.player.id);
		if (nextUiInfo !== undefined) {
			ContainerUi._nextPlayerUi.delete(event.player.id);
			if (event.player.isValid && event.reason !== VirtualContainerCloseReason.PlayerLeft) {
				nextUiInfo.ui.open(event.player, nextUiInfo.size, nextUiInfo.title);
			}
		}
	};

	private static virtualContainerItemChange = (
		event: VirtualContainerItemChangeAfterEvent,
	): void => {
		const currentUiInfo = ContainerUi._currentPlayerUi.get(event.player.id);
		if (currentUiInfo === undefined) {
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
			if (currentUiInfo !== undefined && currentUiInfo.ui.onItemSelection !== null) {
				currentUiInfo.ui.onItemSelection({
					item: event.beforeItemStack,
					player: event.player,
					slot: event.slot,
					virtualContainer: event.container,
				});
			}
		}
	};

	public static closeAll(): void {
		ContainerUi._nextPlayerUi.clear();
		for (const [playerId, uiInfo] of ContainerUi._currentPlayerUi) {
			uiInfo.ui._viewerIds.delete(playerId);
			uiInfo.virtualContainer.close();
		}
		ContainerUi._currentPlayerUi.clear();
	}

	public static init(): void {
		if (!ContainerUi._isInitialized) {
			world.afterEvents.virtualContainerClose.subscribe(ContainerUi.virtualContainerClose);
			world.afterEvents.virtualContainerItemChange.subscribe(
				ContainerUi.virtualContainerItemChange,
			);
			ContainerUi._isInitialized = true;
		}
	}

	public static shutdown(): void {
		if (ContainerUi._isInitialized) {
			ContainerUi.closeAll();
			world.afterEvents.virtualContainerClose.unsubscribe(ContainerUi.virtualContainerClose);
			world.afterEvents.virtualContainerItemChange.unsubscribe(
				ContainerUi.virtualContainerItemChange,
			);
			ContainerUi._isInitialized = false;
		}
	}
}
