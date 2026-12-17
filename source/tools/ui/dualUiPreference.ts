/** biome-ignore-all lint/style/useNamingConvention: enum style */
/** biome-ignore-all lint/style/useExportsLast: Exported type declared at top and used below */
/** biome-ignore-all assist/source/useSortedKeys: enum style */

export const DualUiPreference = {
	Form: 0,
	Container: 1,
} as const;
export type DualUiPreference = (typeof DualUiPreference)[keyof typeof DualUiPreference];

export function dualUiPreferenceToString(preference: DualUiPreference): string {
	switch (preference) {
		case DualUiPreference.Form:
			return "Form";
		case DualUiPreference.Container:
			return "Container";
		default:
			return "Unknown";
	}
}
