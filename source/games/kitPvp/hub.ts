import { type Player, world } from "@minecraft/server";
import { minigames } from "../../config";
import { Game, GameJoinResult } from "../../tools/game/game";
import type { TeleportLocation } from "../../tools/shared/locations";
import type { PlayerManagerDisconnectEvent } from "../../tools/shared/playerManager";
import { GameType, gameTypeInfoRegister } from "../gameTypes";

gameTypeInfoRegister(GameType.KitPvpHub, {
	displayName: "KitPvp",
	icon: "textures/items/blaze_powder.png",
	isPublic: true,
	queue(_player: Player, _games: readonly Game[]): GameJoinResult {
		return GameJoinResult.Success;
	},
});

export class KitPvpHub extends Game {
	public spawn: TeleportLocation;

	public constructor(id: string, spawn: TeleportLocation) {
		super(id, GameType.KitPvpHub, minigames.dimensions.register(id));
		this.spawn = spawn;
	}

	public canJoin(_player: Player): GameJoinResult {
		return GameJoinResult.Success;
	}

	public join(player: Player): GameJoinResult {
		this.addPlayer(player);
		return GameJoinResult.Success;
	}

	public leave(player: Player): void {
		this.removePlayer(player);
	}

	protected handleDisconnect = (_event: PlayerManagerDisconnectEvent): void => {};

	public reset(): void {
		const dimension = this.dimension;
		if (dimension === undefined) {
			world.sendMessage(
				`§4Unable to reset Kit Pvp Hub "${this.id}": Invalid dimension ID "${this.dimensionId}"`,
			);
			return;
		}
		minigames.structures.load("ghostly/shopNoChests", { x: -33, y: -3, z: -41 }, dimension);
	}

	public shutdown(): void {
		this.shutdownPlayerManager();
	}
}
