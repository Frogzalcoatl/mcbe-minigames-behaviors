import {
	type Container,
	EntityComponentTypes,
	type ItemStack,
	type Player,
	type VirtualContainer,
	type VirtualContainerCloseAfterEvent,
	type VirtualContainerItemChangeAfterEvent,
	type VirtualContainerOptions,
	world,
} from "@minecraft/server";
import { removeItem } from "./shared/componentUtils";

export interface ContainerUiItemSelectEvent {
	readonly item: ItemStack;
	readonly player: Player;
	readonly slot: number;
	readonly virtualContainer: VirtualContainer;
}

export interface ContainerUiOpenEvent {
	container: Container;
	player: Player;
}

export class ContainerUi {
	public onItemSelection: ((event: ContainerUiItemSelectEvent) => void) | null;
	public beforeOpen: ((event: ContainerUiOpenEvent) => void) | null;
	public onClose: ((event: VirtualContainerCloseAfterEvent) => void) | null;
	private _players: Map<string, VirtualContainer>;
	private _isInitialized: boolean;

	public constructor() {
		this.onItemSelection = null;
		this.beforeOpen = null;
		this.onClose = null;
		this._players = new Map();
		this._isInitialized = false;
	}

	private virtualContainerClose = (event: VirtualContainerCloseAfterEvent): void => {
		this.removeVirtualContainer(event.player);
		if (this.onClose !== null) {
			this.onClose(event);
		}
	};

	private virtualContainerItemChange = (event: VirtualContainerItemChangeAfterEvent): void => {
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
				removeItem(inventory.container, event.beforeItemStack, 1);
				event.container.setItem(event.slot, event.beforeItemStack);
			}
			if (this.onItemSelection !== null) {
				this.onItemSelection({
					item: event.beforeItemStack,
					player: event.player,
					slot: event.slot,
					virtualContainer: event.container,
				});
			}
		}
	};

	private subscribe(): void {
		if (!this._isInitialized) {
			const containers = [...this._players.values()];
			world.afterEvents.virtualContainerClose.subscribe(this.virtualContainerClose, {
				containers: containers,
			});
			world.afterEvents.virtualContainerItemChange.subscribe(this.virtualContainerItemChange, {
				containers: containers,
			});
			this._isInitialized = true;
		}
	}

	private unsubscribe(): void {
		if (this._isInitialized) {
			world.afterEvents.virtualContainerClose.unsubscribe(this.virtualContainerClose);
			world.afterEvents.virtualContainerItemChange.unsubscribe(this.virtualContainerItemChange);
			this._isInitialized = false;
		}
	}

	private removeVirtualContainer(player: Player): boolean {
		if (!this._players.delete(player.id)) {
			return false;
		}
		ContainerUi._playerUiMap.delete(player.id);
		this.unsubscribe();
		if (this._players.size > 0) {
			this.subscribe();
		}
		return true;
	}

	public open(player: Player, size: number, title?: string): VirtualContainer {
		const oldContainerUi = ContainerUi._playerUiMap.get(player.id);
		if (oldContainerUi !== undefined) {
			oldContainerUi.close(player);
		}
		const options: VirtualContainerOptions = {
			size: size,
		};
		if (title !== undefined) {
			options.title = title;
		}
		const virtualContainer = world.virtualContainerManager.create(options);
		this._players.set(player.id, virtualContainer);
		ContainerUi._playerUiMap.set(player.id, this);
		this.unsubscribe();
		this.subscribe();
		if (this.beforeOpen !== null) {
			this.beforeOpen({ container: virtualContainer, player: player });
		}
		virtualContainer.open(player);
		return virtualContainer;
	}

	public close(player: Player): boolean {
		const virtualContainer = this._players.get(player.id);
		if (virtualContainer === undefined) {
			return false;
		}
		const result = virtualContainer.close(player);
		return result === 1;
	}

	public shutdown(): void {
		this.unsubscribe();
		for (const [playerId, virtualContainer] of this._players) {
			virtualContainer.close();
			ContainerUi._playerUiMap.delete(playerId);
		}
		this._players.clear();
	}

	private static _playerUiMap = new Map<string, ContainerUi>();
}
