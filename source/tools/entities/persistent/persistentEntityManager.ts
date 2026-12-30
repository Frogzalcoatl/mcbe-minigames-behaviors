import { type Dimension, system } from "@minecraft/server";

interface ManagedEntity {
	readonly isLoaded: boolean;
	remove(): boolean;
}

export interface EntityEntry {
	isLoaded: () => boolean;
	onUpdate: (() => void) | null;
	remove: () => void;
	spawn: (dimension: Dimension) => void;
}

export class PersistentEntityManager {
	readonly #entries: EntityEntry[];
	readonly #getDimension: () => Dimension | undefined; // Since Game.dimension is public
	#intervalId: number | null;

	public constructor(getDimension: () => Dimension | undefined) {
		this.#entries = [];
		this.#getDimension = getDimension;
		this.#intervalId = null;
	}

	public get isActive(): boolean {
		return this.#intervalId !== null;
	}

	public register<T extends ManagedEntity>(
		entity: T,
		spawn: (dimension: Dimension) => void,
		onUpdate?: (entity: T) => void,
	): T {
		this.#entries.push({
			isLoaded: () => entity.isLoaded,
			onUpdate: onUpdate !== undefined ? () => onUpdate(entity) : null,
			remove: () => {
				entity.remove();
			},
			spawn,
		});
		return entity;
	}

	public start(intervalTicks = 20): void {
		if (this.#intervalId !== null) {
			return;
		}
		this.spawnAll();
		this.#tick();
		this.#intervalId = system.runInterval(this.#tick, intervalTicks);
	}

	public stop(): void {
		if (this.#intervalId !== null) {
			system.clearRun(this.#intervalId);
			this.#intervalId = null;
		}
	}

	public spawnAll(): void {
		const dimension = this.#getDimension();
		if (dimension === undefined) {
			return;
		}
		for (const entry of this.#entries) {
			entry.spawn(dimension);
		}
	}

	public removeAll(): void {
		this.stop();
		for (const entry of this.#entries) {
			entry.remove();
		}
	}

	#tick = (): void => {
		const dimension = this.#getDimension();
		for (const entry of this.#entries) {
			if (dimension !== undefined && !entry.isLoaded()) {
				entry.spawn(dimension);
			}
			entry.onUpdate?.();
		}
	};
}
