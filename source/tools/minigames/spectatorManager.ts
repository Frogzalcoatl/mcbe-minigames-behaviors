import { GameMode, type Player, type Vector3, world } from "@minecraft/server";
import type { ReadonlyPlayerManager } from "../core/playerManager";
import type { Bounds } from "../world/bounds/bounds";
import { BoundsTracker, type OutOfBoundsTickEvent } from "../world/bounds/boundsTracker";
import { getDimensionSafe } from "../world/getDimensionSafe";

export class SpectatorManager {
	public dimensionId: string;
	readonly #boundsTracker: BoundsTracker;

	public constructor(dimensionId: string, from: Vector3, to: Vector3) {
		this.dimensionId = dimensionId;
		this.#boundsTracker = new BoundsTracker(from, to);
		this.#boundsTracker.outOfBoundsTick.subscribe(this.#outOfBoundsTick);
	}

	public get players(): ReadonlyPlayerManager {
		return this.#boundsTracker.players;
	}

	public get bounds(): Bounds {
		return this.#boundsTracker.bounds;
	}

	public add(player: Player): boolean {
		const dimension = getDimensionSafe(this.dimensionId);
		if (dimension === undefined) {
			player.sendMessage(`§cUnable to spectate: Invalid dimension ID "${this.dimensionId}"`);
			return false;
		}
		this.#boundsTracker.addPlayer(player);
		player.setGameMode(GameMode.Spectator);
		if (
			player.dimension.id !== dimension.id ||
			!this.#boundsTracker.bounds.isInside(player.location)
		) {
			player.teleport(this.#boundsTracker.bounds.getCenter(), { dimension: dimension });
		}
		return true;
	}

	public remove(player: Player | string): void {
		this.#boundsTracker.removePlayer(player);
	}

	public init(): void {
		this.#boundsTracker.init();
	}

	public shutdown(): void {
		this.#boundsTracker.shutdown();
	}

	#outOfBoundsTick = (event: OutOfBoundsTickEvent): void => {
		const dimension = getDimensionSafe(this.dimensionId);
		if (dimension === undefined) {
			world.sendMessage(
				`§4SpectatorManager Error: §cInvalid dimension ID "${this.dimensionId}"`,
			);
			this.#boundsTracker.shutdown();
			return;
		}
		const center = this.#boundsTracker.bounds.getCenter();
		for (const p of event.players) {
			p.teleport(center, { dimension: dimension });
		}
	};
}
