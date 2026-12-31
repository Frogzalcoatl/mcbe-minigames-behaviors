import {
	ItemLockMode,
	ItemStack,
	Player,
	type PlayerLeaveAfterEvent,
	type PlayerSpawnAfterEvent,
	system,
	world,
} from "@minecraft/server";
import { ActionFormData, type ActionFormResponse } from "@minecraft/server-ui";
import { MinecraftItemTypes } from "@minecraft/vanilla-data";
import {
	ContainerUi,
	type ContainerUiBeforeOpenEvent,
	type ContainerUiItemSelectEvent,
} from "../../tools/ui/containerUi";
import { showFormSafeAction } from "../../tools/ui/showFormSafe";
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
const playerIds: string[] = [];
const containerSize = 54;
const title = "All Profiles";
let updateFlagged = false;

function updatePlayerHeads(): void {
	playerHeads.length = 0;
	playerIds.length = 0;
	const players = world.getAllPlayers();
	for (let i = 0; i < Math.min(54, players.length); i++) {
		const player = players[i];
		if (player === undefined) {
			continue;
		}
		const item = new ItemStack(MinecraftItemTypes.PlayerHead);
		item.lockMode = ItemLockMode.inventory;
		item.nameTag = `§r§3${player.name.slice(0, 255)}`;
		item.setLore(["", "§r§7Click to view Profile!"]);
		playerHeads.push(item);
		playerIds.push(player.id);
	}
	// containerSize = Math.min(54, Math.max(9, Math.ceil(playerHeads.length / 9) * 9));
}

containerUi.beforeOpen = function beforeOpen(event: ContainerUiBeforeOpenEvent): void {
	event.container.clearAll();
	for (let i = 0; i < playerHeads.length; i++) {
		event.container.setItem(i, playerHeads[i]);
	}
};

containerUi.onItemSelection = function onItemSelection(event: ContainerUiItemSelectEvent): void {
	const playerId = playerIds[event.slot];
	if (playerId === undefined) {
		return;
	}
	const player = world.getEntity(playerId);
	if (player instanceof Player) {
		uiPlayerProfile(event.player, player, true);
	}
};

function updateAllViewers(): void {
	const viewers = containerUi.getViewers();
	if (viewers.length === 0) {
		return;
	}
	for (const viewer of viewers) {
		viewer.container.clearAll();
		for (let i = 0; i < playerHeads.length; i++) {
			viewer.container.setItem(i, playerHeads[i]);
		}
	}
}

function flagUpdate(): void {
	if (!updateFlagged) {
		system.run(() => {
			updatePlayerHeads();
			updateAllViewers();
			updateFlagged = false;
		});
		updateFlagged = true;
	}
}

world.afterEvents.playerLeave.subscribe((_event: PlayerLeaveAfterEvent) => {
	flagUpdate();
});

/*
Switching to playerSpawn because playerJoin is not reliable on world startup

world.afterEvents.playerJoin.subscribe((_event: PlayerJoinAfterEvent) => {
	updatePlayerHeads();
	updateAllViewers();
});
*/

world.afterEvents.playerSpawn.subscribe((event: PlayerSpawnAfterEvent) => {
	if (event.initialSpawn) {
		flagUpdate();
	}
});

world.afterEvents.worldLoad.subscribe(() => {
	updatePlayerHeads();
});

export function uiAllProfiles(player: Player, playSound = true): void {
	if (playSound) {
		player.playSound("random.pop", { pitch: 0.5, volume: 0.5 });
	}
	const preference = getGuiPreference(player);
	if (preference === GuiPreference.Container) {
		containerUi.open(player, containerSize, title);
	} else {
		form(player);
	}
}
