import { system } from "@minecraft/server";
import type { ReadonlyPlayerManager } from "../../tools/core/playerManager";
import { sendToHub } from "./gameTypes";

export class SpectatorHubManager {
	public players: ReadonlyPlayerManager;
	public secondsUntilHub: number;
	#lookUpDuration: Map<string, number>;
	#intervalId: number | null;

	public constructor(players: ReadonlyPlayerManager, secondsUntilHub = 3) {
		this.players = players;
		this.secondsUntilHub = secondsUntilHub;
		this.#lookUpDuration = new Map();
		this.#intervalId = null;
	}

	public clearPlayerData(playerId: string): void {
		this.#lookUpDuration.delete(playerId);
	}

	public tick = (): void => {
		const sound = "note.cow_bell";
		for (const p of this.players.getAll()) {
			const viewDirection = p.getViewDirection();
			if (viewDirection.y < 0.99) {
				if (this.#lookUpDuration.has(p.id)) {
					p.sendMessage("§aCancelled hub transfer!");
				}
				this.#lookUpDuration.delete(p.id);
				continue;
			}
			let lookUpDuration = this.#lookUpDuration.get(p.id) ?? -1;
			lookUpDuration++;
			if (lookUpDuration >= this.secondsUntilHub) {
				this.#lookUpDuration.delete(p.id);
				sendToHub(p);
				continue;
			}
			p.playSound(sound, { volume: 0.5 });
			p.sendMessage(
				`§eYou are looking up! §cReturning to hub in ${this.secondsUntilHub - lookUpDuration} seconds...`,
			);
			this.#lookUpDuration.set(p.id, lookUpDuration);
		}
	};

	public init(): void {
		this.#intervalId ??= system.runInterval(this.tick, 20);
	}

	public shutdown(): void {
		if (this.#intervalId !== null) {
			system.clearRun(this.#intervalId);
			this.#intervalId = null;
		}
	}

	public static readonly ACTIONBAR = "§eLook up to Return to Hub!";
}
