import { minigames } from "../config";
import type { ItemCooldownCompleteEvent, ItemUseRejectEvent } from "../tools/itemEventManager";

minigames.items.onUseReject.subscribe((event: ItemUseRejectEvent): void => {
	const seconds: number = Math.ceil(event.ticksRemaining / 2) / 10;
	event.player.sendMessage(`§cPlease wait ${seconds}s before using this again.`);
});

minigames.items.onCooldownComplete.subscribe((event: ItemCooldownCompleteEvent): void => {
	event.player.sendMessage(`Cooldown complete for ${event.item.nameTag ?? event.item.typeId}`);
});
