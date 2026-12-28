/** biome-ignore-all lint/style/useNamingConvention: enum style */
/** biome-ignore-all assist/source/useSortedKeys: enum style */

import { MinecraftItemTypes } from "@minecraft/vanilla-data";
import type { VotingManagerValue } from "../../tools/minigames/votingManager";

export const DuelsMode = {
	Normal: 0,
	Bow: 1,
} as const;
export type DuelsMode = (typeof DuelsMode)[keyof typeof DuelsMode];

export const duelsModeVoteValues: VotingManagerValue<DuelsMode>[] = [
	{
		displayName: "Normal",
		iconForm: "textures/items/iron_chestplate.png",
		iconItemType: MinecraftItemTypes.IronChestplate,
		value: DuelsMode.Normal,
	},
	{
		displayName: "Bow",
		iconForm: "textures/items/bow_standby.png",
		iconItemType: MinecraftItemTypes.Bow,
		value: DuelsMode.Normal,
	},
];
