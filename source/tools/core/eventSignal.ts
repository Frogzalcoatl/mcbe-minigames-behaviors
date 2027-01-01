import { world } from "@minecraft/server";

// Mirrors behavior of EventSignals in @minecraft/server events, with an added triggerEvent func

export class EventSignal<T> {
	#callbacks: ((event: T) => void)[];

	public constructor() {
		this.#callbacks = [];
	}

	public subscribe(callback: (event: T) => void): void {
		if (!this.#callbacks.includes(callback)) {
			this.#callbacks.push(callback);
		}
	}

	public unsubscribe(callback: (event: T) => void): void {
		const i = this.#callbacks.indexOf(callback);
		if (i !== -1 && i < this.#callbacks.length - 1) {
			this.#callbacks.copyWithin(i, this.#callbacks.length - 1);
		}
		this.#callbacks.pop();
	}

	public triggerEvent(event: T): void {
		// Copy this._callbacks in case caller unsubscribes during this loop
		for (const callback of [...this.#callbacks]) {
			try {
				callback(event);
			} catch (error) {
				if (error instanceof Error) {
					world.sendMessage(
						`§4EventSignal Error:\n§c${error.name} - ${error.message}\n§6${error.stack}`,
					);
				}
			}
		}
	}
}
