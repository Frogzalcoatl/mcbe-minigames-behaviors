import { system } from "@minecraft/server";
import { EventSignal } from "./eventSignal";
import { Heap } from "./heap";

function timerActionCompare(a: TimerAction, b: TimerAction): number {
	return a.timestampTicks - b.timestampTicks;
}

export interface TimerAction {
	callback: (timer: Timer) => void;
	timestampTicks: number;
}

export interface TimerTickEvent {
	timestampTicks: number;
}

export class Timer {
	public readonly onTick: EventSignal<TimerTickEvent>;
	#timestampTicks: number;
	#intervalTicks: number;
	#actions: Heap<TimerAction>;
	#intervalId: number | null;

	public constructor(intervalTicks = 20) {
		this.onTick = new EventSignal();
		this.#timestampTicks = 0;
		this.#intervalTicks = intervalTicks;
		this.#actions = new Heap(timerActionCompare);
		this.#intervalId = null;
	}

	#tick = (): void => {
		this.#timestampTicks += this.#intervalTicks;
		this.onTick.triggerEvent({ timestampTicks: this.#timestampTicks });
		let currentAction = this.#actions.top();
		while (currentAction !== undefined && currentAction.timestampTicks <= this.#timestampTicks) {
			this.#actions.extract();
			if (currentAction.timestampTicks === this.#timestampTicks) {
				currentAction.callback(this);
			}
			currentAction = this.#actions.top();
		}
	};

	public start(): void {
		this.pause();
		this.#intervalId = system.runInterval(this.#tick, this.#intervalTicks);
	}

	public pause(): void {
		if (this.#intervalId !== null) {
			system.clearRun(this.#intervalId);
			this.#intervalId = null;
		}
	}

	public reset(): void {
		this.clearActions();
		this.#timestampTicks = 0;
	}

	public shutdown(): void {
		this.pause();
		this.reset();
	}

	public skipTo(timstampTicks: number): void {
		let currentAction = this.#actions.top();
		while (currentAction !== undefined && currentAction.timestampTicks <= timstampTicks) {
			this.#actions.extract();
			currentAction = this.#actions.top();
		}
		this.#timestampTicks = timstampTicks;
	}

	public get intervalTicks(): number {
		return this.#intervalTicks;
	}

	public set intervalTicks(val: number) {
		const shouldStart = this.#intervalId !== null;
		this.pause();
		this.#intervalTicks = val;
		if (shouldStart) {
			this.start();
		}
	}

	public get timestampTicks(): number {
		return this.#timestampTicks;
	}

	public addAction(action: TimerAction): void {
		this.#actions.insert(action);
	}

	public addActions(...actions: TimerAction[]): void {
		if (this.#actions.size === 0) {
			this.#actions.build(actions); // More efficient
		} else {
			for (const action of actions) {
				this.#actions.insert(action);
			}
		}
	}

	public clearActions(): void {
		this.#actions.clear();
	}
}

export interface ReadonlyTimer {
	readonly intervalTicks: number;
	readonly timestampTicks: number;
}
