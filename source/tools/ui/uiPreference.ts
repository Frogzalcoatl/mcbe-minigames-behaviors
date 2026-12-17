/** biome-ignore-all lint/style/useNamingConvention: enum style */
/** biome-ignore-all lint/style/useExportsLast: Exported type declared at top and used below */
/** biome-ignore-all assist/source/useSortedKeys: enum style */

export const UiPreferenceType = {
	Form: 0,
	Container: 1,
} as const;
export type UiPreferenceType = (typeof UiPreferenceType)[keyof typeof UiPreferenceType];

export function uiPreferenceToString(preference: UiPreferenceType): string {
	switch (preference) {
		case UiPreferenceType.Form:
			return "Form";
		case UiPreferenceType.Container:
			return "Container";
		default:
			return "Unknown";
	}
}
