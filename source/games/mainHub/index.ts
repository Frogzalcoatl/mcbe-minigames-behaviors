import {
	type Dimension,
	EntityComponentTypes,
	type EntityInventoryComponent,
	GameMode,
	type Player,
	type Vector3,
} from "@minecraft/server";
import { minigames } from "../..";
import { Game, GameJoinResult, type GameSpawn } from "../../tools/game/game";
import { clearEntityEquippable, hubEffectHelper } from "../../tools/shared/componentUtils";
import type { PlayerManagerDisconnectEvent } from "../../tools/shared/playerManager";

export class MainHub extends Game {
	public constructor(id: string, spawn: GameSpawn, dimension: Dimension) {
		super(id, spawn, dimension);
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

	protected handleDisconnect = (event: PlayerManagerDisconnectEvent): void => {
		this.leave(event.playerId);
	};

	public reset(): void {
		const loadPos: Vector3 = {
			x: this.spawn.pos.x - 55,
			y: this.spawn.pos.y - 11,
			z: this.spawn.pos.z - 59,
		};
		minigames.structures.load("ghostly/spawn", loadPos, this.dimension);
	}

	public shutdown(): void {
		this.shutdownPlayerManager();
	}
}
