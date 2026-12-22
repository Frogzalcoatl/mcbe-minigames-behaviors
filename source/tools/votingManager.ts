import type { Player } from "@minecraft/server";

export interface VotingManagerValue<T> {
	displayName: string;
	icon?: string;
	iconItem: string;
	value: T;
}

export class VotingManager<T> {
	public values: VotingManagerValue<T>[];
	private readonly _votes: Map<string, number>;

	public constructor(values?: VotingManagerValue<T>[]) {
		this.values = values ?? [];
		this._votes = new Map();
	}

	// Returns true if player successfully votes
	public async addVote(player: Player): Promise<boolean> {
		return false;
	}

	public removeVote(player: Player | string): boolean {
		const id = typeof player === "string" ? player : player.id;
		return this._votes.delete(id);
	}

	public hasVote(player: Player | string): boolean {
		const id = typeof player === "string" ? player : player.id;
		return this._votes.delete(id);
	}

	public clearVotes(): void {
		this._votes.clear();
	}
}
