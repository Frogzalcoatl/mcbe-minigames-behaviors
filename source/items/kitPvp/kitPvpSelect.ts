import {
	ItemLockMode,
	ItemStack,
	type ItemUseAfterEvent,
	type Player,
	type PlayerSwingStartAfterEvent,
} from "@minecraft/server";
import { MinecraftItemTypes } from "@minecraft/vanilla-data";
import { minigames } from "../../config";
import { GameType } from "../../games/gameTypes";
import { KitPvpHub } from "../../games/kitPvp/hub";
import { Game, GameJoinResult } from "../../tools/game";
import { kitSelectionForm } from "../../tools/kits/form";
import type { Kit } from "../../tools/kits/manager";
import { clearEntityEquippable, clearEntityInventory } from "../../tools/shared/componentUtils";

const typeId: string = MinecraftItemTypes.TotemOfUndying;
const nameTag: string = "§r§eKit Select §7(Use)";

async function callback(player: Player): Promise<void> {
	const currentGame = Game.findPlayer(player.id);
	if (currentGame instanceof KitPvpHub === false) {
		player.sendMessage(`§cYou must be in a ${GameType.KitPvpHub} to use this item`);
		return;
	}
	const arena = Game.getId(currentGame.arenaId);
	if (arena === undefined) {
		player.sendMessage(`§cUnable to get kit pvp arena "${currentGame.arenaId}"`);
		return;
	}
	player.playSound("random.pop", { pitch: 0.5, volume: 0.5 });
	const selectedKit: Kit | undefined = await kitSelectionForm(currentGame.kits, player);
	if (selectedKit === undefined) {
		return;
	}
	if (arena.join(player) !== GameJoinResult.Success) {
		return;
	}
	clearEntityInventory(player);
	clearEntityEquippable(player);
	minigames.kits.applyKit(player, selectedKit);
}
minigames.items.registerItemUse(typeId, nameTag, 0, (event: ItemUseAfterEvent): void => {
	callback(event.source);
});

minigames.items.registerItemSwing(typeId, nameTag, (event: PlayerSwingStartAfterEvent): void => {
	callback(event.player);
});

export function itemKitPvpSelect(): ItemStack {
	const item = new ItemStack(typeId);
	item.nameTag = nameTag;
	item.lockMode = ItemLockMode.inventory;
	return item;
}
