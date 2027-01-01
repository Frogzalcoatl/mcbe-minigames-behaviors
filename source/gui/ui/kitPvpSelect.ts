import { ItemLockMode, ItemStack, type Player } from "@minecraft/server";
import { ActionFormData, type ActionFormResponse } from "@minecraft/server-ui";
import { MinecraftItemTypes } from "@minecraft/vanilla-data";
import { minigames } from "../../config";
import { KitPvpArena } from "../../games/kitPvp/arena";
import { KitPvpHub } from "../../games/kitPvp/hub";
import type { Kit } from "../../tools/combat/kitManager";
import { clearEntityEquippable, clearEntityInventory } from "../../tools/entities/componentUtils";
import { Game, GameJoinResult } from "../../tools/minigames/game";
import {
	ContainerUi,
	type ContainerUiBeforeOpenEvent,
	type ContainerUiItemSelectEvent,
} from "../../tools/ui/containerUi";
import { showFormSafeAction } from "../../tools/ui/showFormSafe";
import { GuiPreference, getGuiPreference } from "../guiPreference";

function joinArena(player: Player, arena: KitPvpArena, selectedKit?: Kit): GameJoinResult {
	if (selectedKit === undefined) {
		return GameJoinResult.Failure;
	}
	if (arena.join(player) !== GameJoinResult.Success) {
		return GameJoinResult.Failure;
	}
	clearEntityInventory(player);
	clearEntityEquippable(player);
	minigames.kits.applyKit(player, selectedKit);
	return GameJoinResult.Success;
}

async function form(player: Player, arena: KitPvpArena, kits: readonly Kit[]): Promise<void> {
	const form = new ActionFormData();
	form.title("§0Kit Selection");
	for (const kit of kits) {
		form.button(kit.name, kit.icon);
	}
	player.playSound("random.pop", { pitch: 0.5, volume: 0.5 });
	const resp: ActionFormResponse = await showFormSafeAction(form, player);
	if (!player.isValid || resp.selection === undefined) {
		return;
	}
	joinArena(player, arena, kits[resp.selection]);
}

function container(player: Player, arena: KitPvpArena, kits: readonly Kit[]): void {
	const ui = new ContainerUi();
	const startingSlot = 9;
	ui.beforeOpen = function beforeOpen(event: ContainerUiBeforeOpenEvent): void {
		for (let i = 0; i < kits.length; i++) {
			const item = new ItemStack(kits[i]?.iconItemType ?? MinecraftItemTypes.DiamondSword);
			item.lockMode = ItemLockMode.inventory;
			item.nameTag = `§r${kits[i]?.name ?? "Unknown Kit"}`;
			item.setLore(["", "§r§7Click to Select!"]);
			event.container.setItem(i + startingSlot, item);
		}
	};
	ui.onItemSelection = function onItemSelection(event: ContainerUiItemSelectEvent): void {
		if (joinArena(player, arena, kits[event.slot - startingSlot]) === GameJoinResult.Success) {
			event.virtualContainer.close(event.player);
		}
	};
	ui.open(player, 27, "Kit Select");
}

export function uiKitPvpSelect(player: Player): void {
	const hub = Game.findPlayer(player.id);
	if (hub === undefined || hub instanceof KitPvpHub === false) {
		player.sendMessage("§cNo kits to select");
		return;
	}
	const arena = Game.getId(hub.arenaId);
	if (arena === undefined || arena instanceof KitPvpArena === false) {
		player.sendMessage("§cNo Kit Pvp arena to join");
		return;
	}
	player.playSound("random.pop", { pitch: 0.5, volume: 0.5 });
	const preference = getGuiPreference(player);
	if (preference === GuiPreference.Container) {
		container(player, arena, [...hub.kits]);
	} else {
		form(player, arena, [...hub.kits]);
	}
}
