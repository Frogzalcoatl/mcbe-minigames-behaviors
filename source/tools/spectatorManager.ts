import { type BlockVolume, GameMode, type Player, world } from "@minecraft/server";
import { getDimensionSafe } from "./helpers/getDimensionSafe";
import { InvisibleBounds, type OutOfBoundsTickEvent } from "./invisibleBounds";
import type { ReadonlyPlayerManager } from "./shared/playerManager";

export class SpectatorManager {
	public dimensionId: string;
	private readonly _bounds: InvisibleBounds;

	public constructor(area: BlockVolume, dimensionId: string) {
		this.dimensionId = dimensionId;
		this._bounds = new InvisibleBounds(area);
		this._bounds.outOfBoundsTick.subscribe(this.outOfBoundsTick);
	}

	public get players(): ReadonlyPlayerManager {
		return this._bounds.players;
	}

	public get area(): BlockVolume {
		return this._bounds.area;
	}

	public add(player: Player): boolean {
		const dimension = getDimensionSafe(this.dimensionId);
		if (dimension === undefined) {
			player.sendMessage(`§cUnable to spectate: Invalid dimension ID "${this.dimensionId}"`);
			return false;
		}
		this._bounds.addPlayer(player);
		player.setGameMode(GameMode.Spectator);
		player.teleport(this._bounds.getCenter(), { dimension: dimension });
		return true;
	}

	public remove(player: Player | string): void {
		this._bounds.removePlayer(player);
	}

	public init(): void {
		this._bounds.init();
	}

	public shutdown(): void {
		this._bounds.shutdown();
	}

	private outOfBoundsTick = (event: OutOfBoundsTickEvent): void => {
		const dimension = getDimensionSafe(this.dimensionId);
		if (dimension === undefined) {
			world.sendMessage(
				`§4SpectatorManager Error: §cInvalid dimension ID "${this.dimensionId}"`,
			);
			this._bounds.shutdown();
			return;
		}
		const center = this._bounds.getCenter();
		for (const p of event.players) {
			p.teleport(center, { dimension: dimension });
		}
	};
}
