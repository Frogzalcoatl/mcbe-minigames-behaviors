import { type Player, world } from "@minecraft/server";
import { minigames } from "../../config";
import { Game, GameJoinResult } from "../../tools/game/game";
import { KillTracker } from "../../tools/killTracker";
import type { TeleportLocation } from "../../tools/shared/locations";
import type { PlayerManagerDisconnectEvent } from "../../tools/shared/playerManager";
import { GameType, gameTypeInfoRegister } from "../gameTypes";
import type { KitPvpHub } from "./hub";

gameTypeInfoRegister(GameType.KitPvpArena, {
	displayName: "KitPvp Arena",
	icon: "textures/items/blaze_powder.png",
	isPublic: false,
	queue(_player: Player, _games: readonly Game[]): GameJoinResult {
		return GameJoinResult.Success;
	},
});

export class KitPvpArena extends Game {
	public spawnPoints: TeleportLocation[];
	public hubId: string;
	public readonly killTracker: KillTracker;

	public constructor(id: string, hubId: string, hitCooldownTicks: number) {
		super(id, GameType.KitPvpArena, minigames.dimensions.register(hubId));
		this.spawnPoints = [];
		this.hubId = hubId;
		this.killTracker = new KillTracker(hitCooldownTicks);
	}

	public canJoin(_player: Player): GameJoinResult {
		return GameJoinResult.Success;
	}

	public join(player: Player): GameJoinResult {
		this.addPlayer(player);
		this.killTracker.init();
		return GameJoinResult.Success;
	}

	public leave(player: Player): void {
		this.removePlayer(player);
		if (this.playerCount === 0) {
			this.killTracker.shutdown();
		}
	}

	protected handleDisconnect = (_event: PlayerManagerDisconnectEvent): void => {};

	public reset(): void {
		const dimension = this.dimension;
		if (dimension === undefined) {
			world.sendMessage(
				`§4Unable to reset Kit Pvp Arena "${this.id}": Invalid dimension ID "${this.dimensionId}"`,
			);
			return;
		}
		minigames.structures.load("ghostly/kitPvp", { x: 128, y: 0, z: 128 }, dimension);
	}

	public shutdown(): void {
		this.shutdownPlayerManager();
	}
}
