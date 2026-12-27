import { system } from "@minecraft/server";
import { Heap } from "./heap";
import { EventSignal } from "./utils/eventSignal";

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
	private _timestampTicks: number;
	private _intervalTicks: number;
	private _actions: Heap<TimerAction>;
	private _intervalId: number | null;

	public constructor(intervalTicks = 20) {
		this.onTick = new EventSignal();
		this._timestampTicks = 0;
		this._intervalTicks = intervalTicks;
		this._actions = new Heap(timerActionCompare);
		this._intervalId = null;
	}

	private tick = (): void => {
		this._timestampTicks += this._intervalTicks;
		this.onTick.triggerEvent({ timestampTicks: this._timestampTicks });
		let currentAction = this._actions.top();
		while (currentAction !== undefined && currentAction.timestampTicks <= this._timestampTicks) {
			this._actions.extract();
			currentAction.callback(this);
			currentAction = this._actions.top();
		}
	};

	public start(): void {
		this.pause();
		this._intervalId = system.runInterval(this.tick, this._intervalTicks);
	}

	public pause(): void {
		if (this._intervalId !== null) {
			system.clearRun(this._intervalId);
			this._intervalId = null;
		}
	}

	public reset(): void {
		this.clearActions();
		this._timestampTicks = 0;
	}

	public shutdown(): void {
		this.pause();
		this.reset();
	}

	public skipTo(timstampTicks: number): void {
		let currentAction = this._actions.top();
		while (currentAction !== undefined && currentAction.timestampTicks <= timstampTicks) {
			this._actions.extract();
			currentAction = this._actions.top();
		}
		this._timestampTicks = timstampTicks;
	}

	public get intervalTicks(): number {
		return this._intervalTicks;
	}

	public set intervalTicks(val: number) {
		const shouldStart = this._intervalId !== null;
		this.pause();
		this._intervalTicks = val;
		if (shouldStart) {
			this.start();
		}
	}

	public get timestampTicks(): number {
		return this._timestampTicks;
	}

	public addAction(action: TimerAction): void {
		this._actions.insert(action);
	}

	public addActions(...actions: TimerAction[]): void {
		if (this._actions.size === 0) {
			this._actions.build(actions); // More efficient
		} else {
			for (const action of actions) {
				this._actions.insert(action);
			}
		}
	}

	public clearActions(): void {
		this._actions.clear();
	}
}

export interface ReadonlyTimer {
	readonly intervalTicks: number;
	readonly timestampTicks: number;
}
