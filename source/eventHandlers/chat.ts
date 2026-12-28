import { type Player, PlayerPermissionLevel, world } from "@minecraft/server";
import { minigames } from "../config";
import type { ChatCooldownAcceptEvent, ChatCooldownRejectEvent } from "../tools/ui/chatCooldown";

minigames.chat.onChatAccept.subscribe((event: ChatCooldownAcceptEvent): void => {
	event.cancelVanillaEvent = true;
	world.sendMessage(
		`${event.sender.chatNamePrefix ?? "§7"}${event.sender.name} §r§l§7»§r ${event.message}`,
	);
});

minigames.chat.onChatReject.subscribe(function onChatReject(event: ChatCooldownRejectEvent): void {
	event.sender.sendMessage(`§cPlease wait ${(event.ticksRemaining / 20).toFixed(1)}s`);
});

minigames.chat.isBypassed = function isBypassed(player: Player): boolean {
	return player.playerPermissionLevel === PlayerPermissionLevel.Operator;
};
