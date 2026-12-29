import { type Dimension, system } from "@minecraft/server";

interface ManagedEntity {
	readonly isSpawned: boolean;
	remove(): boolean;
}

export interface EntityEntry {
	isSpawned: () => boolean;
	onUpdate: (() => void) | null;
	remove: () => void;
	spawn: (dimension: Dimension) => void;
}

export class PersistentEntityManager {
	private readonly _entries: EntityEntry[];
	private readonly _getDimension: () => Dimension | undefined; // Since Game.dimension is public
	private _intervalId: number | null;

	public constructor(getDimension: () => Dimension | undefined) {
		this._entries = [];
		this._getDimension = getDimension;
		this._intervalId = null;
	}

	public get isActive(): boolean {
		return this._intervalId !== null;
	}

	public register<T extends ManagedEntity>(
		entity: T,
		spawn: (dimension: Dimension) => void,
		onUpdate?: (entity: T) => void,
	): T {
		this._entries.push({
			isSpawned: () => entity.isSpawned,
			onUpdate: onUpdate !== undefined ? () => onUpdate(entity) : null,
			remove: () => {
				entity.remove();
			},
			spawn,
		});
		return entity;
	}

	public start(intervalTicks = 20): void {
		if (this._intervalId !== null) {
			return;
		}
		this.spawnAll();
		this.tick();
		this._intervalId = system.runInterval(this.tick, intervalTicks);
	}

	public stop(): void {
		if (this._intervalId !== null) {
			system.clearRun(this._intervalId);
			this._intervalId = null;
		}
	}

	public spawnAll(): void {
		const dimension = this._getDimension();
		if (dimension === undefined) {
			return;
		}
		for (const entry of this._entries) {
			entry.spawn(dimension);
		}
	}

	public removeAll(): void {
		this.stop();
		for (const entry of this._entries) {
			entry.remove();
		}
	}

	private tick = (): void => {
		const dimension = this._getDimension();
		for (const entry of this._entries) {
			if (dimension !== undefined && !entry.isSpawned()) {
				entry.spawn(dimension);
			}
			entry.onUpdate?.();
		}
	};
}
