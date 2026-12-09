import {
	EntityComponentTypes,
	type EntityInventoryComponent,
	GameMode,
	type Player,
	system,
	type Vector3,
	world,
} from "@minecraft/server";
import { minigames } from "../..";
import { Game, GameJoinResult } from "../../tools/game/game";
import { GameType, QueueMode } from "../../tools/game/gameType";
import { clearEntityEquippable, hubEffectHelper } from "../../tools/shared/componentUtils";
import { type TeleportLocation, teleportLocationDefault } from "../../tools/shared/locations";

const HUB_COUNT = 3;

// biome-ignore lint/style/useExportsLast: Makes more sense here
export const mainHub = new GameType(
	"hub",
	"textures/items/ender_eye.png",
	"Hub",
	QueueMode.FullyRandom,
);
mainHub.hub = mainHub;

class MainHub extends Game {
	public constructor(id: string, spawn: TeleportLocation = teleportLocationDefault()) {
		super(id, spawn);
	}

	public canJoin(): GameJoinResult {
		return GameJoinResult.Success;
	}

	public join(player: Player): GameJoinResult {
		this.addPlayer(player);
		player.setGameMode(GameMode.Adventure);
		hubEffectHelper(player);
		clearEntityEquippable(player);
		const inventory: EntityInventoryComponent | undefined = player.getComponent(
			EntityComponentTypes.Inventory,
		);
		if (inventory !== undefined) {
			inventory.container.clearAll();
		}
		return GameJoinResult.Success;
	}

	public leave(player: Player | string): void {
		this.removePlayer(player);
	}

	public reset(): void {
		const loadPos: Vector3 = {
			x: this.spawn.pos.x - 55,
			y: this.spawn.pos.y - 11,
			z: this.spawn.pos.z - 59,
		};
		minigames.structures.load("ghostly/spawn", loadPos, this.spawn.dimension);
	}

	public shutdown(): void {
		this.shutdownPlayerManager();
	}
}

system.beforeEvents.startup.subscribe((event): void => {
	for (let i = 2; i <= HUB_COUNT; i++) {
		event.dimensionRegistry.registerCustomDimension(`${minigames.namespace}:main_hub_${i}`);
	}
});

world.afterEvents.worldLoad.subscribe(() => {
	mainHub.instances.push(new MainHub("hub-1", teleportLocationDefault()));
	for (let i = 2; i <= HUB_COUNT; i++) {
		const location = teleportLocationDefault();
		location.dimension = world.getDimension(`${minigames.namespace}:main_hub`);
		mainHub.instances.push(new MainHub(`hub-${i}`, location));
	}
	for (const h of mainHub.instances) {
		h.reset();
	}
});
