/** biome-ignore-all lint/style/useNamingConvention: enum style */
import { system, type TickingAreaOptions, type VectorXZ, world } from "@minecraft/server";
import { Heap } from "../core/heap";

function tickingAreaJobCompare(a: TickingAreaJob, b: TickingAreaJob): number {
	return a.endTick - b.endTick;
}

function tickingAreaChunkCount(from: VectorXZ, to: VectorXZ): number {
	const minX = Math.floor(Math.min(from.x, to.x) / 16);
	const minZ = Math.floor(Math.min(from.z, to.z) / 16);
	const maxX = Math.floor(Math.max(from.x, to.x) / 16);
	const maxZ = Math.floor(Math.max(from.z, to.z) / 16);
	return (maxX - minX + 1) * (maxZ - minZ + 1);
}

interface TickingAreaJob {
	attemptId: number;
	callbacks: TickingAreaQueueCallbacks;
	chunkCount: number;
	durationTicks: number;
	endTick: number;
	loadDeadlineTick: number;
	retriesLeft: number;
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
	static readonly #LOAD_TIMEOUT_TICKS = 100;
	static readonly #MAX_RETRIES = 2;

	#intervalId: number | null;
	#isWorldReady: boolean;
	readonly #activeJobs: Heap<TickingAreaJob>;
	readonly #loadingJobs: Set<TickingAreaJob>;
	readonly #queuedJobs: TickingAreaJob[];
	#chunkCount: number;

	public constructor() {
		this.#intervalId = null;
		this.#isWorldReady = false;
		this.#activeJobs = new Heap(tickingAreaJobCompare);
		this.#loadingJobs = new Set();
		this.#queuedJobs = [];
		this.#chunkCount = 0;
		this.#registerReadinessChecks();
	}

	#registerReadinessChecks(): void {
		world.afterEvents.worldLoad.subscribe(() => {
			world.tickingAreaManager.removeAllTickingAreas();
			if (world.getAllPlayers().length > 0) {
				system.runTimeout(() => {
					this.#isWorldReady = true;
				}, 20);
				return;
			}
			const playerSpawn = world.afterEvents.playerSpawn.subscribe((event) => {
				if (!event.initialSpawn) {
					return;
				}
				world.afterEvents.playerSpawn.unsubscribe(playerSpawn);
				system.runTimeout(() => {
					this.#isWorldReady = true;
				}, 20);
			});
		});
	}

	public get chunkCount(): number {
		return this.#chunkCount;
	}

	public debugInfo(): string {
		return `active: ${this.#activeJobs.size}\nloading: ${this.#loadingJobs.size}\nqueued: ${this.#queuedJobs.length}\ntrackedChunks: ${this.#chunkCount}/${world.tickingAreaManager.maxChunkCount}\nworldChunks: ${world.tickingAreaManager.chunkCount}\nticksRemaining: ${(this.#activeJobs.top()?.endTick ?? system.currentTick) - system.currentTick}`;
	}

	#updateActiveJobs(): void {
		let job = this.#activeJobs.top();
		while (job !== undefined && job.endTick <= system.currentTick) {
			this.#activeJobs.extract();
			try {
				job.callbacks.onCompletion?.();
			} catch (_error) {}
			this.#tickingAreaRemove(job.tickingAreaId, job.chunkCount);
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

	#updateLoadingJobs(): void {
		for (const job of this.#loadingJobs) {
			if (system.currentTick < job.loadDeadlineTick) {
				continue;
			}
			job.attemptId++;
			this.#loadingJobs.delete(job);
			this.#chunkCount -= job.chunkCount;
			if (world.tickingAreaManager.hasTickingArea(job.tickingAreaId)) {
				world.tickingAreaManager.removeTickingArea(job.tickingAreaId);
			}
			if (job.retriesLeft > 0) {
				job.retriesLeft--;
				this.#queuedJobs.push(job);
			} else {
				job.callbacks.onFailure?.({
					chunkCount: job.chunkCount,
					reason: TickingAreaQueueFailureReason.LoadFailure,
					tickingAreaId: job.tickingAreaId,
				});
			}
		}
	}

	#takeNextJob(): TickingAreaJob | undefined {
		for (let i = 0; i < this.#queuedJobs.length; i++) {
			const job = this.#queuedJobs[i];
			if (
				job === undefined ||
				job.chunkCount > world.tickingAreaManager.maxChunkCount - this.#chunkCount
			) {
				continue;
			}
			this.#queuedJobs.splice(i, 1);
			return job;
		}
		return undefined;
	}

	#randomId(): string {
		return `queue:${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
	}

	#tickingAreaRemove(id: string, chunkCount: number): void {
		if (world.tickingAreaManager.hasTickingArea(id)) {
			world.tickingAreaManager.removeTickingArea(id);
		}
		this.#chunkCount -= chunkCount;
	}

	async #runJob(job: TickingAreaJob): Promise<void> {
		const attemptId = ++job.attemptId;
		const tickingAreaId = this.#randomId();
		job.tickingAreaId = tickingAreaId;
		job.loadDeadlineTick = system.currentTick + TickingAreaQueue.#LOAD_TIMEOUT_TICKS;
		this.#chunkCount += job.chunkCount;
		this.#loadingJobs.add(job);
		try {
			await world.tickingAreaManager.createTickingArea(tickingAreaId, job.tickingAreaOptions);
		} catch {
			if (job.attemptId !== attemptId) {
				return;
			}
			this.#loadingJobs.delete(job);
			this.#chunkCount -= job.chunkCount;
			job.callbacks.onFailure?.({
				chunkCount: job.chunkCount,
				reason: TickingAreaQueueFailureReason.LoadFailure,
				tickingAreaId,
			});
			return;
		}
		if (job.attemptId !== attemptId) {
			if (world.tickingAreaManager.hasTickingArea(tickingAreaId)) {
				world.tickingAreaManager.removeTickingArea(tickingAreaId);
			}
			return;
		}
		if (!world.tickingAreaManager.hasTickingArea(tickingAreaId)) {
			this.#chunkCount -= job.chunkCount;
			this.#loadingJobs.delete(job);
			if (job.callbacks.onFailure !== undefined) {
				job.callbacks.onFailure({
					chunkCount: job.chunkCount,
					reason: TickingAreaQueueFailureReason.LoadFailure,
					tickingAreaId: tickingAreaId,
				});
			}
			return;
		}
		job.endTick = system.currentTick + job.durationTicks;
		const event: TickingAreaQueueLoadEvent = {
			cancel: false,
		};
		try {
			job.callbacks.onLoad(event);
		} catch {
			event.cancel = true;
		}
		this.#loadingJobs.delete(job);
		if (event.cancel) {
			this.#tickingAreaRemove(tickingAreaId, job.chunkCount);
			return;
		}
		this.#activeJobs.insert(job);
	}

	#updateQueuedJobs(): void {
		if (!this.#isWorldReady) {
			return;
		}
		let nextJob = this.#takeNextJob();
		while (nextJob !== undefined) {
			this.#runJob(nextJob);
			nextJob = this.#takeNextJob();
		}
	}

	#tick = (): void => {
		this.#updateLoadingJobs();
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
	): void {
		const job: TickingAreaJob = {
			attemptId: 0,
			callbacks,
			chunkCount: tickingAreaChunkCount(tickingAreaOptions.from, tickingAreaOptions.to),
			durationTicks,
			endTick: 0,
			loadDeadlineTick: 0,
			retriesLeft: TickingAreaQueue.#MAX_RETRIES,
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
			return;
		}
		this.#queuedJobs.push(job);
		this.init();
	}
}
