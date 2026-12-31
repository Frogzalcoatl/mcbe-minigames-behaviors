import { system, type TickingAreaOptions, type VectorXZ, world } from "@minecraft/server";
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
	endTick: number;
	onLoad: (event: TickingAreaLoadEvent) => void;
	onRemove: () => void;
	tickingAreas: { id: string; chunkCount: number }[];
}

interface QueuedTickingAreaJob {
	chunkCountTotal: number;
	durationTicks: number;
	onLoad: (event: TickingAreaLoadEvent) => void;
	onRemove: () => void;
	tickingAreas: { options: TickingAreaOptions; chunkCount: number }[];
}

export interface TickingAreaLoadEvent {
	cancel: boolean;
}

export class TickingAreaQueue {
	#intervalId: number | null;
	readonly #activeJobs: Heap<TickingAreaJob>;
	readonly #queuedJobs: QueuedTickingAreaJob[];
	#chunkCount: number;

	public constructor() {
		this.#intervalId = null;
		this.#activeJobs = new Heap(tickingAreaJobCompare);
		this.#queuedJobs = [];
		this.#chunkCount = 0;
	}

	public get chunkCount(): number {
		return this.#chunkCount;
	}

	#updateActiveJobs(): void {
		let job = this.#activeJobs.top();
		while (job !== undefined && job.endTick <= system.currentTick) {
			for (const tickingArea of job.tickingAreas) {
				this.#removeTickingArea(tickingArea.id, tickingArea.chunkCount);
			}
			this.#activeJobs.extract();
			job.onRemove();
			job = this.#activeJobs.top();
		}
		if (this.#activeJobs.size === 0 && this.#queuedJobs.length === 0) {
			this.shutdown();
		}
	}

	#getNextJob(): QueuedTickingAreaJob | undefined {
		for (const job of this.#queuedJobs) {
			if (job.chunkCountTotal > world.tickingAreaManager.maxChunkCount - this.#chunkCount) {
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

	#runJob(queuedJob: QueuedTickingAreaJob): void {
		this.#chunkCount += queuedJob.chunkCountTotal;
		const activeJob: TickingAreaJob = {
			endTick: 0,
			onLoad: queuedJob.onLoad,
			onRemove: queuedJob.onRemove,
			tickingAreas: [],
		};
		let callbacksCompleted = 0;
		for (const tickingArea of queuedJob.tickingAreas) {
			// biome-ignore lint/nursery/noMisusedPromises: dih
			system.run(async () => {
				const id = this.#randomId();
				await world.tickingAreaManager.createTickingArea(id, tickingArea.options);
				callbacksCompleted++;
				completionCheck(id, tickingArea.chunkCount);
			});
		}
		let shouldCancel = false;
		const completionCheck = (id: string, chunkCount: number): void => {
			if (world.tickingAreaManager.hasTickingArea(id)) {
				activeJob.tickingAreas.push({ chunkCount, id });
			} else {
				shouldCancel = true;
			}
			if (callbacksCompleted !== queuedJob.tickingAreas.length) {
				return;
			}
			if (shouldCancel) {
				for (const tickingArea of activeJob.tickingAreas) {
					this.#removeTickingArea(tickingArea.id, tickingArea.chunkCount);
				}
				return;
			}
			activeJob.endTick = system.currentTick + queuedJob.durationTicks;
			const event: TickingAreaLoadEvent = {
				cancel: false,
			};
			activeJob.onLoad(event);
			if (event.cancel) {
				for (const tickingArea of activeJob.tickingAreas) {
					this.#removeTickingArea(tickingArea.id, tickingArea.chunkCount);
				}
				return;
			}
			this.#activeJobs.insert(activeJob);
		};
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
		onLoad: (event: TickingAreaLoadEvent) => void,
		onRemove: () => void,
		tickingAreas: TickingAreaOptions[],
		durationTicks: number,
	): void {
		const queuedJob: QueuedTickingAreaJob = {
			chunkCountTotal: 0,
			durationTicks,
			onLoad,
			onRemove,
			tickingAreas: [],
		};
		for (const options of tickingAreas) {
			queuedJob.tickingAreas.push({
				chunkCount: tickingAreaChunkCount(options.from, options.to),
				options,
			});
		}
		queuedJob.chunkCountTotal = queuedJob.tickingAreas.reduce((pv, cv) => pv + cv.chunkCount, 0);
		if (queuedJob.chunkCountTotal > world.tickingAreaManager.maxChunkCount) {
			world.sendMessage(
				`§4Invalid Ticking Area Job:§c ${queuedJob.chunkCountTotal} chunks exceeds max (${world.tickingAreaManager.maxChunkCount})`,
			);
			return;
		}
		this.#queuedJobs.push(queuedJob);
		this.init();
	}
}
