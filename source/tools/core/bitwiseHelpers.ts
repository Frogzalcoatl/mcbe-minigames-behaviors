export function isBitSet(num: number, bit: number): boolean {
	return (num >> bit) % 2 !== 0;
}

export function bitSet(num: number, bit: number): number {
	return num | (1 << bit);
}

export function bitClear(num: number, bit: number): number {
	return num & ~(1 << bit);
}

export function bitToggle(num: number, bit: number): number {
	return isBitSet(num, bit) ? bitClear(num, bit) : bitSet(num, bit);
}
