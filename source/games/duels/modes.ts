/** biome-ignore-all lint/style/useNamingConvention: enum style */
/** biome-ignore-all assist/source/useSortedKeys: enum style */

export const DuelsMode = {
	Normal: 1,
	Bow: 2,
} as const;
export type DuelsMode = (typeof DuelsMode)[keyof typeof DuelsMode];
