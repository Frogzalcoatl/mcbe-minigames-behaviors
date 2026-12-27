import { system } from "@minecraft/server";

export class TaskGroup {
	private readonly _ids: Set<number>;

	public constructor() {
		this._ids = new Set();
	}

	public timeout(callback: () => void, ticks: number): number {
		const id = system.runTimeout(() => {
			this._ids.delete(id);
			callback();
		}, ticks);
		this._ids.add(id);
		return id;
	}

	public interval(callback: () => void, ticks?: number): number {
		const id = system.runInterval(callback, ticks);
		this._ids.add(id);
		return id;
	}

	public clearAll(): void {
		for (const id of this._ids) {
			system.clearRun(id);
		}
		this._ids.clear();
	}
}
