import { GameMode, type Player, type Vector3, world } from "@minecraft/server";
import type { ReadonlyPlayerManager } from "../core/playerManager";
import type { Bounds } from "../world/bounds/bounds";
import { BoundsTracker, type OutOfBoundsTickEvent } from "../world/bounds/boundsTracker";
import { getDimensionSafe } from "../world/getDimensionSafe";

export class SpectatorManager {
	public dimensionId: string;
	private readonly _boundsTracker: BoundsTracker;

	public constructor(dimensionId: string, from: Vector3, to: Vector3) {
		this.dimensionId = dimensionId;
		this._boundsTracker = new BoundsTracker(from, to);
		this._boundsTracker.outOfBoundsTick.subscribe(this.outOfBoundsTick);
	}

	public get players(): ReadonlyPlayerManager {
		return this._boundsTracker.players;
	}

	public get bounds(): Bounds {
		return this._boundsTracker.bounds;
	}

	public add(player: Player): boolean {
		const dimension = getDimensionSafe(this.dimensionId);
		if (dimension === undefined) {
			player.sendMessage(`§cUnable to spectate: Invalid dimension ID "${this.dimensionId}"`);
			return false;
		}
		this._boundsTracker.addPlayer(player);
		player.setGameMode(GameMode.Spectator);
		if (
			player.dimension.id !== dimension.id ||
			!this._boundsTracker.bounds.isInside(player.location)
		) {
			player.teleport(this._boundsTracker.bounds.getCenter(), { dimension: dimension });
		}
		return true;
	}

	public remove(player: Player | string): void {
		this._boundsTracker.removePlayer(player);
	}

	public init(): void {
		this._boundsTracker.init();
	}

	public shutdown(): void {
		this._boundsTracker.shutdown();
	}

	private outOfBoundsTick = (event: OutOfBoundsTickEvent): void => {
		const dimension = getDimensionSafe(this.dimensionId);
		if (dimension === undefined) {
			world.sendMessage(
				`§4SpectatorManager Error: §cInvalid dimension ID "${this.dimensionId}"`,
			);
			this._boundsTracker.shutdown();
			return;
		}
		const center = this._boundsTracker.bounds.getCenter();
		for (const p of event.players) {
			p.teleport(center, { dimension: dimension });
		}
	};
}
