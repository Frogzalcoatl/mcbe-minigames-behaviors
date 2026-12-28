import { type StartupEvent, system } from "@minecraft/server";

export class CustomDimensionManager {
	public readonly namespace: string;
	private readonly _dimensionIds: Set<string>;
	private _isInitialized: boolean;

	public constructor(namespace: string) {
		this.namespace = namespace;
		this._dimensionIds = new Set();
		this._isInitialized = false;
	}

	// Returns full dimenison id
	public register(id: string): string {
		const fullId = id.includes(":") ? id : `${this.namespace}:${id}`;
		this._dimensionIds.add(fullId);
		return fullId;
	}

	private startup = (event: StartupEvent): void => {
		for (const id of this._dimensionIds) {
			event.dimensionRegistry.registerCustomDimension(id);
		}
		this._dimensionIds.clear(); // ids are no longer needed
	};

	public init(): void {
		if (!this._isInitialized) {
			system.beforeEvents.startup.subscribe(this.startup);
			this._isInitialized = true;
		}
	}
}
