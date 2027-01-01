import { frogland } from "../config";
import type {
	ItemCooldownCompleteEvent,
	ItemUseRejectEvent,
} from "../tools/items/itemEventManager";

frogland.items.events.onUseReject.subscribe((event: ItemUseRejectEvent): void => {
	event.player.sendMessage(
		`§cPlease wait ${(event.ticksRemaining / 20).toFixed(1)}s before using this again.`,
	);
});

frogland.items.events.onCooldownComplete.subscribe((event: ItemCooldownCompleteEvent): void => {
	event.player.sendMessage(`Cooldown complete for ${event.item.nameTag ?? event.item.typeId}`);
});
