import { system } from "@minecraft/server";

export class TaskGroup {
	readonly #ids: Set<number>;

	public constructor() {
		this.#ids = new Set();
	}

	public timeout(callback: () => void, ticks: number): number {
		const id = system.runTimeout(() => {
			this.#ids.delete(id);
			callback();
		}, ticks);
		this.#ids.add(id);
		return id;
	}

	public interval(callback: () => void, ticks?: number): number {
		const id = system.runInterval(callback, ticks);
		this.#ids.add(id);
		return id;
	}

	public clearAll(): void {
		for (const id of this.#ids) {
			system.clearRun(id);
		}
		this.#ids.clear();
	}
}
