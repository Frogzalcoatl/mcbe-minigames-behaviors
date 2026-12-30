export type HeapCompareFunc<T> = (a: T, b: T) => number;
// Return negative number if a has higher priority than b
// Min-Heap: (a, b) => a - b
// Max-Heap: (a, b) => b - a

export class Heap<T> {
	#data: T[];
	#compareFunc: HeapCompareFunc<T>;

	public constructor(compareFunc: HeapCompareFunc<T>) {
		this.#data = [];
		this.#compareFunc = compareFunc;
	}

	#parent(index: number): number {
		return Math.floor((index - 1) / 2);
	}

	#left(index: number): number {
		return 2 * index + 1;
	}

	#right(index: number): number {
		return 2 * index + 2;
	}

	#swap(i: number, j: number): void {
		const iValue = this.#data[i];
		const jValue = this.#data[j];
		if (iValue === undefined || jValue === undefined) {
			return;
		}
		this.#data[i] = jValue;
		this.#data[j] = iValue;
	}

	#heapifyUp(index: number): void {
		while (index > 0) {
			const parentIndex = this.#parent(index);
			const current = this.#data[index];
			if (current === undefined) {
				return;
			}
			const parent = this.#data[parentIndex];
			if (parent === undefined) {
				return;
			}
			if (this.#compareFunc(current, parent) >= 0) {
				break;
			}
			this.#swap(index, parentIndex);
			index = parentIndex;
		}
	}

	#heapifyDown(index: number): void {
		const length = this.#data.length;
		while (this.#left(index) < length) {
			let higherPriorityIndex = index;
			const leftIndex = this.#left(index);
			const rightIndex = this.#right(index);
			let higherPriorityValue = this.#data[higherPriorityIndex];
			const leftChild = this.#data[leftIndex];
			const rightChild = this.#data[rightIndex];
			if (higherPriorityValue === undefined) {
				return;
			}
			if (leftChild !== undefined && this.#compareFunc(leftChild, higherPriorityValue) < 0) {
				higherPriorityIndex = leftIndex;
				higherPriorityValue = leftChild;
			}
			if (rightChild !== undefined && this.#compareFunc(rightChild, higherPriorityValue) < 0) {
				higherPriorityIndex = rightIndex;
				higherPriorityValue = rightChild;
			}
			if (index === higherPriorityIndex) {
				break;
			} else {
				this.#swap(index, higherPriorityIndex);
				index = higherPriorityIndex;
			}
		}
	}

	public get size(): number {
		return this.#data.length;
	}

	public get isEmpty(): boolean {
		return this.#data.length === 0;
	}

	public top(): T | undefined {
		return this.#data[0];
	}

	public insert(val: T): void {
		this.#data.push(val);
		this.#heapifyUp(this.#data.length - 1);
	}

	public extract(): T | undefined {
		const val = this.#data[0];
		const lastValue = this.#data.pop();
		if (this.#data.length > 0 && lastValue !== undefined) {
			this.#data[0] = lastValue;
			this.#heapifyDown(0);
		}
		return val;
	}

	public build(newData: T[]): void {
		this.#data = [...newData];
		for (let i = this.#parent(this.#data.length - 1); i >= 0; i--) {
			this.#heapifyDown(i);
		}
	}

	public clear(): void {
		this.#data.length = 0;
	}
}
