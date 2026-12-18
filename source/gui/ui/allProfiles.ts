import {
	ItemStack,
	type Player,
	type PlayerJoinAfterEvent,
	type PlayerLeaveAfterEvent,
	system,
	world,
} from "@minecraft/server";
import { ActionFormData, type ActionFormResponse } from "@minecraft/server-ui";
import { MinecraftItemTypes } from "@minecraft/vanilla-data";
import { ContainerUi, type ContainerUiBeforeOpenEvent } from "../../tools/containerUi";
import { showFormSafeAction } from "../../tools/shared/showFormSafe";
import { GuiPreference, getGuiPreference } from "../guiPreference";
import { uiPlayerProfile } from "./playerProfile";

async function form(player: Player): Promise<void> {
	const form = new ActionFormData();
	form.title(`§0Players`);
	const worldPlayers: Player[] = world.getAllPlayers();
	for (const p of worldPlayers) {
		form.button(p.name);
	}
	const resp: ActionFormResponse = await showFormSafeAction(form, player);
	if (!player.isValid || resp.selection === undefined) {
		return;
	}
	const selectedPlayer: Player | undefined = worldPlayers[resp.selection];
	if (selectedPlayer === undefined || !selectedPlayer.isValid) {
		player.sendMessage("§cPlayer not found");
		return;
	} else {
		system.run(() => {
			uiPlayerProfile(player, selectedPlayer, true);
		});
	}
}

const containerUi = new ContainerUi();
const playerHeads: ItemStack[] = [];
let containerSize = 9;

function updatePlayerHeads(): void {
	playerHeads.length = 0;
	for (const p of world.getAllPlayers()) {
		const item = new ItemStack(MinecraftItemTypes.PlayerHead);
		item.nameTag = `§r§3${p.name}`;
		item.setLore(["", "§r§8Click to view Profile!"]);
		playerHeads.push(item);
	}
	containerSize =
		playerHeads.length % 9 === 0
			? playerHeads.length
			: playerHeads.length + (9 - (playerHeads.length % 9));
}

function openContainerUi(player: Player): void {
	containerUi.open(player, containerSize, "All Profiles");
}

containerUi.beforeOpen = function beforeOpen(event: ContainerUiBeforeOpenEvent): void {
	for (const head of playerHeads) {
		event.container.addItem(head);
	}
};

function updateAllViewers(): void {
	const viewers = containerUi.getViewers();
	world.sendMessage(`viewers: ${viewers.length}`);
	if (viewers.length === 0) {
		return;
	}
	for (const viewer of viewers) {
		viewer.container.clearAll();
		for (const head of playerHeads) {
			viewer.container.addItem(head);
		}
	}
}

world.afterEvents.playerLeave.subscribe((_event: PlayerLeaveAfterEvent) => {
	updatePlayerHeads();
	updateAllViewers();
});

world.afterEvents.playerJoin.subscribe((_event: PlayerJoinAfterEvent) => {
	updatePlayerHeads();
	updateAllViewers();
});

world.afterEvents.worldLoad.subscribe(() => {
	updatePlayerHeads();
});

export function uiAllProfiles(player: Player): void {
	player.playSound("random.pop", { pitch: 0.5, volume: 0.5 });
	const preference = getGuiPreference(player);
	if (preference === GuiPreference.Container) {
		openContainerUi(player);
	} else {
		form(player);
	}
}
