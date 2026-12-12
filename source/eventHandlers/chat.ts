import { type Player, PlayerPermissionLevel, world } from "@minecraft/server";
import { minigames } from "../config";
import type { ChatCooldownAcceptEvent, ChatCooldownRejectEvent } from "../tools/chatCooldown";

minigames.chat.onChatAccept.subscribe((event: ChatCooldownAcceptEvent): void => {
	event.cancelVanillaEvent = true;
	world.sendMessage(
		`${event.sender.chatNamePrefix ?? "§7"}${event.sender.name} §r§l§7»§r ${event.message}`,
	);
});

minigames.chat.onChatReject.subscribe(function onChatReject(event: ChatCooldownRejectEvent): void {
	const secondsRemaining: number = Math.ceil(event.ticksRemaining / 2) / 10;
	event.sender.sendMessage(
		`§cPlease wait ${secondsRemaining} second${secondsRemaining !== 1 ? "s" : ""}`,
	);
});

minigames.chat.isBypassed = function isBypassed(player: Player): boolean {
	return player.playerPermissionLevel === PlayerPermissionLevel.Operator;
};
