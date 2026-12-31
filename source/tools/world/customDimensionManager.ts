import { type StartupEvent, system } from "@minecraft/server";

export class CustomDimensionManager {
	public readonly namespace: string;
	readonly #dimensionIds: Set<string>;
	#isInitialized: boolean;

	public constructor(namespace: string) {
		this.namespace = namespace;
		this.#dimensionIds = new Set();
		this.#isInitialized = false;
	}

	public getAll(): SetIterator<string> {
		return this.#dimensionIds.values();
	}

	// Returns full dimenison id
	public register(id: string): string {
		const fullId = id.includes(":") ? id : `${this.namespace}:${id}`;
		this.#dimensionIds.add(fullId);
		return fullId;
	}

	#startup = (event: StartupEvent): void => {
		for (const id of this.#dimensionIds) {
			event.dimensionRegistry.registerCustomDimension(id);
		}
	};

	public init(): void {
		if (!this.#isInitialized) {
			system.beforeEvents.startup.subscribe(this.#startup);
			this.#isInitialized = true;
		}
	}
}
