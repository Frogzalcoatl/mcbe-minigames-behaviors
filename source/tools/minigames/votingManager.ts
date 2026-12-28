import { type Container, ItemLockMode, ItemStack, type Player, system } from "@minecraft/server";
import { ActionFormData } from "@minecraft/server-ui";
import { EventSignal } from "../core/eventSignal";
import {
	ContainerUi,
	type ContainerUiBeforeOpenEvent,
	type ContainerUiItemSelectEvent,
} from "../ui/containerUi";
import { showFormSafeAction } from "../ui/showFormSafe";

export interface VotingManagerValue<T> {
	readonly displayName: string;
	readonly iconForm?: string;
	readonly iconItemType: string;
	readonly value: T;
}

export interface VotingManagerSetEvent<T> {
	player: Player;
	voteIndex: number;
	voteValue: VotingManagerValue<T>;
}

export interface VotingManagerRemoveEvent<T> {
	oldVoteIndex: number;
	oldVoteValue: VotingManagerValue<T>;
	player: Player | string;
	triggeredByForm: boolean;
}

export interface VotingManagerWinnersResult<T> {
	votes: number;
	winners: VotingManagerValue<T>[];
}

export interface VotingManagerWinnerResult<T> {
	votes: number;
	winner: VotingManagerValue<T> | undefined;
}

export class VotingManager<T> {
	public readonly onVoteSet: EventSignal<VotingManagerSetEvent<T>>;
	public readonly onVoteRemove: EventSignal<VotingManagerRemoveEvent<T>>;
	private _displayName: string;
	private _containerUiSize: number;
	private _values: VotingManagerValue<T>[];
	private readonly _votes: Map<string, number>;
	private readonly _containerUi: ContainerUi;
	private readonly _containerUiItems: ItemStack[];

	public constructor(displayName: string, values: VotingManagerValue<T>[] = []) {
		this.onVoteSet = new EventSignal();
		this.onVoteRemove = new EventSignal();
		this._displayName = displayName;
		this._containerUiSize = 1;
		this._values = values;
		this._votes = new Map();
		this._containerUi = new ContainerUi();
		this._containerUi.beforeOpen = this.beforeOpen;
		this._containerUi.onItemSelection = this.onItemSelection;
		this._containerUiItems = [];
		system.run(() => {
			this.values = values;
		});
	}

	public get votes(): MapIterator<[string, number]> {
		return this._votes.entries();
	}

	public get values(): readonly VotingManagerValue<T>[] {
		return this._values;
	}

	public set values(values: VotingManagerValue<T>[]) {
		this._containerUi.closeAll();
		this._votes.clear();
		this._values = values;
		this.updateContainerUiItems();
		this._containerUiSize = Math.min(54, Math.max(9, Math.ceil(this._values.length / 9) * 9));
	}

	public get displayName(): string {
		return this._displayName;
	}

	public set displayName(val: string) {
		this._displayName = val;
		for (const viewer of this._containerUi.getViewers()) {
			this._containerUi.open(viewer.player, this._containerUiSize, this._displayName);
		}
	}

	public setVote(player: Player, valueIndex: number): void {
		this._votes.set(player.id, valueIndex);
		this.updateContainerUiItems();
		const value = this._values[valueIndex];
		if (value !== undefined) {
			this.onVoteSet.triggerEvent({
				player: player,
				voteIndex: valueIndex,
				voteValue: value,
			});
		}
	}

	// Returns oldVoteIndex or -1
	private removeVoteInternal(player: Player | string, triggeredByForm: boolean): boolean {
		const id = typeof player === "string" ? player : player.id;
		const oldVoteIndex = this._votes.get(id);
		if (oldVoteIndex === undefined) {
			return false;
		}
		this._votes.delete(id);
		this.updateContainerUiItems();
		const oldVoteValue = this._values[oldVoteIndex];
		if (oldVoteValue !== undefined) {
			this.onVoteRemove.triggerEvent({
				oldVoteIndex,
				oldVoteValue,
				player,
				triggeredByForm,
			});
		}
		return true;
	}

	public removeVote(player: Player | string): boolean {
		return this.removeVoteInternal(player, false);
	}

	public hasVote(player: Player | string): boolean {
		const id = typeof player === "string" ? player : player.id;
		return this._votes.has(id);
	}

	public getSelectedIndex(player: Player): number | undefined {
		return this._votes.get(player.id);
	}

	public clearVotes(): void {
		this._votes.clear();
		this._containerUi.closeAll();
		this.updateContainerUiItems();
	}

	public getVotesForIndex(index: number): number {
		let amount = 0;
		for (const [, voteIndex] of this._votes) {
			if (voteIndex === index) {
				amount++;
			}
		}
		return amount;
	}

	public getWinners(): VotingManagerWinnersResult<T> {
		const votes: number[] = [];
		let highest = 0;
		for (const [, voteIndex] of this._votes) {
			votes[voteIndex] = (votes[voteIndex] ?? 0) + 1;
			highest = Math.max(votes[voteIndex], highest);
		}
		const winners: VotingManagerValue<T>[] = [];
		for (let i = 0; i < votes.length; i++) {
			const current = votes[i];
			if (current !== undefined && current >= highest) {
				const voteValue = this._values[i];
				if (voteValue !== undefined) {
					winners.push(voteValue);
				}
			}
		}
		return { votes: highest, winners };
	}

	// Returns a random winner from this.getWinners
	public getWinner(): VotingManagerWinnerResult<T> {
		const result = this.getWinners();
		const randomIndex = Math.floor(Math.random() * result.winners.length);
		for (let i = 0; i < result.winners.length; i++) {
			const current = result.winners[(i + randomIndex) % result.winners.length];
			if (current !== undefined) {
				return {
					votes: result.votes,
					winner: current,
				};
			}
		}
		return { votes: 0, winner: undefined };
	}

	private beforeOpen = (event: ContainerUiBeforeOpenEvent): void => {
		this.updatePlayerContainerUi(event.player, event.container);
	};

	private onItemSelection = (event: ContainerUiItemSelectEvent): void => {
		const currentVote = this._votes.get(event.player.id);
		if (currentVote !== undefined && currentVote === event.slot) {
			this.removeVoteInternal(event.player, true);
		} else {
			this.setVote(event.player, event.slot);
		}
		this.updatePlayerContainerUi(event.player, event.virtualContainer);
	};

	private updateContainerUiItems(): void {
		this._containerUiItems.length = 0;
		for (let i = 0; i < this._values.length; i++) {
			const value = this._values[i];
			if (value === undefined) {
				continue;
			}
			const item = new ItemStack(value.iconItemType);
			item.lockMode = ItemLockMode.inventory;
			const votes = this.getVotesForIndex(i);
			item.setLore(["", `§r§7Votes: §e${votes}`, "", "§r§7Click to Vote!"]);
			item.nameTag = `§r${value.displayName}`;
			this._containerUiItems.push(item);
		}
		const viewers = this._containerUi.getViewers();
		for (const viewer of viewers) {
			this.updatePlayerContainerUi(viewer.player, viewer.container);
		}
	}

	private updatePlayerContainerUi(player: Player, container: Container): void {
		container.clearAll();
		for (let i = 0; i < this._containerUiItems.length; i++) {
			container.setItem(i, this._containerUiItems[i]);
		}
		const voteIndex = this._votes.get(player.id);
		if (voteIndex === undefined) {
			return;
		}
		const item = container.getItem(voteIndex);
		if (item !== undefined) {
			item.nameTag += " §r§a(Selected)";
			const lore = item.getLore();
			lore[lore.length - 1] = "§r§7Click to remove Vote!";
			item.setLore(lore);
			container.setItem(voteIndex, item);
		}
	}

	public openContainerUi(player: Player): void {
		this._containerUi.open(player, this._containerUiSize, this._displayName);
	}

	public async openForm(player: Player): Promise<void> {
		const form = new ActionFormData();
		form.title(`§0${this.displayName}`);
		const selectedIndex = this._votes.get(player.id);
		for (let i = 0; i < this._values.length; i++) {
			const value = this._values[i];
			if (value === undefined) {
				let text = "Unknown Value\n0 Votes";
				if (selectedIndex === i) {
					text += " §a(Selected)";
				}
				form.button(text);
				continue;
			}
			const votes = this.getVotesForIndex(i);
			let text = `${value.displayName}`;
			if (selectedIndex === i) {
				text += " §a(Selected)";
			}
			text += `\n§r${votes} Vote${votes !== 1 ? "s" : ""}`;
			form.button(text, value.iconForm);
		}
		const resp = await showFormSafeAction(form, player);
		if (!player.isValid || resp.selection === undefined) {
			return;
		}
		const currentVote = this._votes.get(player.id);
		if (currentVote !== undefined && currentVote === resp.selection) {
			this.removeVoteInternal(player, true);
		} else {
			this.setVote(player, resp.selection);
		}
	}
}
