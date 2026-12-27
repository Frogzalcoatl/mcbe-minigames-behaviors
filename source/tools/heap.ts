export type HeapCompareFunc<T> = (a: T, b: T) => number;
// Return negative number if a has higher priority than b
// Min-Heap: (a, b) => a - b
// Max-Heap: (a, b) => b - a

export class Heap<T> {
	private _data: T[];
	private _compareFunc: HeapCompareFunc<T>;

	public constructor(compareFunc: HeapCompareFunc<T>) {
		this._data = [];
		this._compareFunc = compareFunc;
	}

	private parent(index: number): number {
		return Math.floor((index - 1) / 2);
	}

	private left(index: number): number {
		return 2 * index + 1;
	}

	private right(index: number): number {
		return 2 * index + 2;
	}

	private swap(i: number, j: number): void {
		const iValue = this._data[i];
		const jValue = this._data[j];
		if (iValue === undefined || jValue === undefined) {
			return;
		}
		this._data[i] = jValue;
		this._data[j] = iValue;
	}

	private heapifyUp(index: number): void {
		while (index > 0) {
			const parentIndex = this.parent(index);
			const current = this._data[index];
			if (current === undefined) {
				return;
			}
			const parent = this._data[parentIndex];
			if (parent === undefined) {
				return;
			}
			if (this._compareFunc(current, parent) >= 0) {
				break;
			}
			this.swap(index, parentIndex);
			index = parentIndex;
		}
	}

	private heapifyDown(index: number): void {
		const length = this._data.length;
		while (this.left(index) < length) {
			let higherPriorityIndex = index;
			const leftIndex = this.left(index);
			const rightIndex = this.right(index);
			let higherPriorityValue = this._data[higherPriorityIndex];
			const leftChild = this._data[leftIndex];
			const rightChild = this._data[rightIndex];
			if (higherPriorityValue === undefined) {
				return;
			}
			if (leftChild !== undefined && this._compareFunc(leftChild, higherPriorityValue) < 0) {
				higherPriorityIndex = leftIndex;
				higherPriorityValue = leftChild;
			}
			if (rightChild !== undefined && this._compareFunc(rightChild, higherPriorityValue) < 0) {
				higherPriorityIndex = rightIndex;
				higherPriorityValue = rightChild;
			}
			if (index === higherPriorityIndex) {
				break;
			} else {
				this.swap(index, higherPriorityIndex);
				index = higherPriorityIndex;
			}
		}
	}

	public get size(): number {
		return this._data.length;
	}

	public get isEmpty(): boolean {
		return this._data.length === 0;
	}

	public top(): T | undefined {
		return this._data[0];
	}

	public insert(val: T): void {
		this._data.push(val);
		this.heapifyUp(this._data.length - 1);
	}

	public extract(): T | undefined {
		const val = this._data[0];
		const lastValue = this._data.pop();
		if (this._data.length > 0 && lastValue !== undefined) {
			this._data[0] = lastValue;
			this.heapifyDown(0);
		}
		return val;
	}

	public build(newData: T[]): void {
		this._data = [...newData];
		for (let i = this.parent(this._data.length - 1); i >= 0; i--) {
			this.heapifyDown(i);
		}
	}

	public clear(): void {
		this._data.length = 0;
	}
}
