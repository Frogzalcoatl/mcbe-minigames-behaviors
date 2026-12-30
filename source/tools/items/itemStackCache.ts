import type { ItemStack } from "@minecraft/server";

export class ItemStackCache {
	readonly #data: Map<string, ItemStack>;

	public constructor() {
		this.#data = new Map();
	}

	public add(uniqueId: string, item: ItemStack): void {
		this.#data.set(uniqueId, item);
	}

	public has(uniqueId: string): boolean {
		return this.#data.has(uniqueId);
	}

	public remove(uniqueId: string): boolean {
		return this.#data.delete(uniqueId);
	}

	public get(uniqueId: string): ItemStack | undefined {
		return this.#data.get(uniqueId);
	}
}
