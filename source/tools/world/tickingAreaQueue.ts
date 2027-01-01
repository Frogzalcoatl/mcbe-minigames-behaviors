/** biome-ignore-all lint/style/useNamingConvention: enum style */
import {
	PlayerPermissionLevel,
	system,
	type TickingAreaOptions,
	type VectorXZ,
	world,
} from "@minecraft/server";
import { Heap } from "../core/heap";

function tickingAreaJobCompare(a: TickingAreaJob, b: TickingAreaJob): number {
	return a.endTick - b.endTick;
}

function tickingAreaChunkCount(from: VectorXZ, to: VectorXZ): number {
	const minX = Math.floor(Math.min(from.x, to.x) / 16);
	const minZ = Math.floor(Math.min(from.z, to.z) / 16);
	const maxX = Math.ceil(Math.max(from.x, to.x) / 16);
	const maxZ = Math.ceil(Math.max(from.z, to.z) / 16);
	return (maxX - minX + 1) * (maxZ - minZ + 1);
}

interface TickingAreaJob {
	callbacks: TickingAreaQueueCallbacks;
	chunkCount: number;
	durationTicks: number;
	endTick: number;
	tickingAreaId: string;
	tickingAreaOptions: TickingAreaOptions;
}

export const TickingAreaQueueFailureReason = {
	InvalidChunkCount: 0,
	LoadFailure: 1,
} as const;
export type TickingAreaQueueFailureReason =
	(typeof TickingAreaQueueFailureReason)[keyof typeof TickingAreaQueueFailureReason];

export interface TickingAreaQueueLoadEvent {
	cancel: boolean;
}

export interface TickingAreaQueueFailureEvent {
	chunkCount: number;
	reason: TickingAreaQueueFailureReason;
	tickingAreaId?: string;
}

export interface TickingAreaQueueCallbacks {
	onCompletion?: () => void;
	onFailure?: (event: TickingAreaQueueFailureEvent) => void;
	onLoad: (event: TickingAreaQueueLoadEvent) => void;
}

export class TickingAreaQueue {
	public debugInfo: boolean;
	#intervalId: number | null;
	readonly #activeJobs: Heap<TickingAreaJob>;
	readonly #loadingJobs: Set<TickingAreaJob>;
	readonly #queuedJobs: TickingAreaJob[];
	#chunkCount: number;

	public constructor(debugInfo = false) {
		this.debugInfo = debugInfo;
		this.#intervalId = null;
		this.#activeJobs = new Heap(tickingAreaJobCompare);
		this.#loadingJobs = new Set();
		this.#queuedJobs = [];
		this.#chunkCount = 0;
	}

	public get chunkCount(): number {
		return this.#chunkCount;
	}

	#updateActiveJobs(): void {
		let job = this.#activeJobs.top();
		if (this.debugInfo) {
			const actionbar = `active: ${this.#activeJobs.size}\nloading: ${this.#loadingJobs.size}\nqueued: ${this.#queuedJobs.length}\nchunks: ${this.#chunkCount}/${world.tickingAreaManager.maxChunkCount}\nticksRemaining: ${(job?.endTick ?? system.currentTick) - system.currentTick}`;
			for (const p of world.getAllPlayers()) {
				if (p.playerPermissionLevel === PlayerPermissionLevel.Operator) {
					p.onScreenDisplay.setActionBar(actionbar);
				}
			}
		}
		while (job !== undefined && job.endTick <= system.currentTick) {
			if (job.callbacks.onCompletion !== undefined) {
				job.callbacks.onCompletion();
			}
			this.#removeTickingArea(job.tickingAreaId, job.chunkCount);
			this.#activeJobs.extract();
			job = this.#activeJobs.top();
		}
		if (
			this.#activeJobs.size === 0 &&
			this.#loadingJobs.size === 0 &&
			this.#queuedJobs.length === 0
		) {
			this.shutdown();
		}
	}

	#getNextJob(): TickingAreaJob | undefined {
		for (const job of this.#queuedJobs) {
			if (job.chunkCount > world.tickingAreaManager.maxChunkCount - this.#chunkCount) {
				continue;
			}
			return job;
		}
		return undefined;
	}

	#randomId(): string {
		return `queue:${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
	}

	#removeTickingArea(id: string, chunkCount: number): boolean {
		if (!world.tickingAreaManager.hasTickingArea(id)) {
			return false;
		}
		world.tickingAreaManager.removeTickingArea(id);
		this.#chunkCount -= chunkCount;
		return true;
	}

	async #runJob(job: TickingAreaJob): Promise<void> {
		this.#chunkCount += job.chunkCount;
		job.tickingAreaId = this.#randomId();
		this.#loadingJobs.add(job);
		await world.tickingAreaManager.createTickingArea(job.tickingAreaId, job.tickingAreaOptions);
		if (!world.tickingAreaManager.hasTickingArea(job.tickingAreaId)) {
			this.#chunkCount -= job.chunkCount;
			if (job.callbacks.onFailure !== undefined) {
				job.callbacks.onFailure({
					chunkCount: job.chunkCount,
					reason: TickingAreaQueueFailureReason.LoadFailure,
					tickingAreaId: job.tickingAreaId,
				});
			}
			this.#loadingJobs.delete(job);
			return;
		}
		job.endTick = system.currentTick + job.durationTicks;
		const event: TickingAreaQueueLoadEvent = {
			cancel: false,
		};
		job.callbacks.onLoad(event);
		if (event.cancel) {
			this.#removeTickingArea(job.tickingAreaId, job.chunkCount);
			this.#loadingJobs.delete(job);
			return;
		}
		this.#loadingJobs.delete(job);
		this.#activeJobs.insert(job);
	}

	#updateQueuedJobs(): void {
		let nextJob = this.#getNextJob();
		while (nextJob !== undefined) {
			this.#queuedJobs.shift();
			this.#runJob(nextJob);
			nextJob = this.#getNextJob();
		}
	}

	#tick = (): void => {
		this.#updateQueuedJobs();
		this.#updateActiveJobs();
	};

	public init(): void {
		this.#intervalId ??= system.runInterval(this.#tick);
	}

	public shutdown(): void {
		if (this.#intervalId !== null) {
			system.clearRun(this.#intervalId);
			this.#intervalId = null;
		}
	}

	public queue(
		tickingAreaOptions: TickingAreaOptions,
		durationTicks: number,
		callbacks: TickingAreaQueueCallbacks,
	): boolean {
		const job: TickingAreaJob = {
			callbacks,
			chunkCount: tickingAreaChunkCount(tickingAreaOptions.from, tickingAreaOptions.to),
			durationTicks,
			endTick: 0,
			tickingAreaId: "",
			tickingAreaOptions,
		};
		if (job.chunkCount > world.tickingAreaManager.maxChunkCount) {
			if (job.callbacks.onFailure !== undefined) {
				job.callbacks.onFailure({
					chunkCount: job.chunkCount,
					reason: TickingAreaQueueFailureReason.InvalidChunkCount,
				});
			}
			return false;
		}
		this.#queuedJobs.push(job);
		this.init();
		return true;
	}
}
