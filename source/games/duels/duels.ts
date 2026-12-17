import {
	type Dimension,
	EntityComponentTypes,
	type EntityDieAfterEvent,
	GameMode,
	ItemStack,
	type Player,
	PlayerPermissionLevel,
	system,
	world,
} from "@minecraft/server";
import { MinecraftEffectTypes, MinecraftItemTypes } from "@minecraft/vanilla-data";
import { minigames } from "../../config";
import { defaultWaitingRoomSubscribe } from "../../eventHandlers/waitingRoom";
import { itemLeaveGame } from "../../items/misc/leaveGame";
import { itemSettings } from "../../items/misc/settings";
import { Game, GameJoinResult, GameState, gameStateToString } from "../../tools/game";
import type { Kit } from "../../tools/kits/manager";
import {
	clearEntityEffects,
	clearEntityEquippable,
	clearEntityInventory,
	hubEffectHelper,
	MAX_EFFECT_DURATION,
} from "../../tools/shared/componentUtils";
import type { TeleportLocation } from "../../tools/shared/locations";
import type {
	PlayerManagerDisconnectEvent,
	ReadonlyPlayerManager,
} from "../../tools/shared/playerManager";
import { SpectatorManager } from "../../tools/spectatorManager";
import { VotingManager } from "../../tools/votingManager";
import { WaitingRoom, WaitingRoomState } from "../../tools/waitingRoom";
import { GameType, gameTypeRegisterInfo, sendToHub } from "../gameTypes";
import { queueWithPlayersWaiting } from "../queuePresets";
import { settingsFormResetButtons } from "../settingsPresets";
import type { DuelsMap, DuelsMapInfo } from "./maps";
import { DuelsMode } from "./modes";

world.afterEvents.worldLoad.subscribe(() => {
	const itemIcon = new ItemStack(MinecraftItemTypes.IronSword);
	itemIcon.nameTag = "§rDuels";
	gameTypeRegisterInfo(GameType.Duels, {
		displayName: "Duels",
		icon: "textures/items/iron_sword.png",
		isPublic: true,
		itemIcon: itemIcon,
		queue: queueWithPlayersWaiting,
		async settingsForm(viewer: Player): Promise<void> {
			settingsFormResetButtons(viewer, GameType.Duels);
		},
	});
});

export class Duels extends Game {
	public map: DuelsMapInfo;
	public mode: DuelsMode;
	public readonly mapVote: VotingManager<DuelsMap>;
	public readonly modeVote: VotingManager<DuelsMode>;
	private readonly _waitingRoom: WaitingRoom;
	private readonly _spectators: SpectatorManager;

	public constructor(id: string, map: DuelsMap) {
		super(id, GameType.Duels, minigames.dimensions.register(id));
		this.map = Duels.maps[map];
		this.mode = DuelsMode.Normal;
		this.mapVote = new VotingManager();
		this.modeVote = new VotingManager();
		this._waitingRoom = new WaitingRoom({
			countdownDurationSeconds: 15,
			maxPlayers: 2,
			playersToStartCountdown: 2,
		});
		defaultWaitingRoomSubscribe(this._waitingRoom);
		this._waitingRoom.onCountdownComplete.subscribe(this.onCountdownComplete);
		this._spectators = new SpectatorManager(
			this.dimensionId,
			this.map.area.from,
			this.map.area.to,
		);
		this._state = GameState.Open;
	}

	public get spectators(): ReadonlyPlayerManager {
		return this._spectators.players;
	}

	public get maxPlayers(): number {
		return this._waitingRoom.maxPlayers;
	}

	public canJoin(_player: Player): GameJoinResult {
		if (this.dimension === undefined) {
			return GameJoinResult.Failure;
		}
		switch (this._state) {
			case GameState.Open:
				return GameJoinResult.Success;
			case GameState.Active:
				return GameJoinResult.Spectate;
			default:
				return GameJoinResult.Failure;
		}
	}

	private updateState(): void {
		if (this._waitingRoom.state !== WaitingRoomState.Closed) {
			this._state =
				this._waitingRoom.state === WaitingRoomState.Open ? GameState.Open : GameState.Full;
		}
	}

	public join(player: Player): GameJoinResult {
		const canJoinResult = this.canJoin(player);
		if (canJoinResult === GameJoinResult.Failure) {
			player.sendMessage(`§cUnable to join (Game ${gameStateToString(canJoinResult)})`);
			return GameJoinResult.Failure;
		}

		const dimension: Dimension | undefined = this.dimension;
		if (dimension === undefined) {
			player.sendMessage(`§4Unable to join: §cInvalid dimension ID "${this.dimensionId}"`);
			return GameJoinResult.Failure;
		}

		this.addPlayer(player);
		clearEntityInventory(player);
		clearEntityEquippable(player);
		clearEntityEffects(player);

		if (canJoinResult === GameJoinResult.Spectate) {
			this._spectators.add(player);
			player.teleport(this._spectators.bounds.getCenter(), { dimension: dimension });
			return GameJoinResult.Spectate;
		}

		player.setGameMode(GameMode.Adventure);
		hubEffectHelper(player);
		const inventory = player.getComponent(EntityComponentTypes.Inventory);
		if (inventory !== undefined) {
			inventory.container.clearAll();
			inventory.container.setItem(8, itemLeaveGame());
			if (player.playerPermissionLevel === PlayerPermissionLevel.Operator) {
				inventory.container.setItem(0, itemSettings());
			}
		}

		this._waitingRoom.join(player);
		this.updateState();

		const spawn: TeleportLocation = this.map.spawnPoints.waitingRoom;
		player.teleport(spawn.pos, { dimension: dimension, facingLocation: spawn.facing });
		return GameJoinResult.Success;
	}

	public leave(player: Player): void {
		this.removePlayer(player);
		this._spectators.remove(player);
		this._waitingRoom.leave(player);
		this.updateState();
	}

	protected handleDisconnect = (_event: PlayerManagerDisconnectEvent): void => {};

	public shutdown(): void {
		this.shutdownPlayerManager();
		this._spectators.shutdown();
		this._waitingRoom.shutdown();
	}

	public reset(): void {
		const dimension = this.dimension;
		if (dimension === undefined) {
			world.sendMessage(
				`§4Unable to reset Duels "${this.id}": §cInvalid dimension ID "${this.dimensionId}"`,
			);
			return;
		}
		minigames.structures.load(this.map.structure.id, this.map.structure.location, dimension);
	}

	private onCountdownComplete = (waitingRoom: WaitingRoom): void => {
		waitingRoom.shutdown();

		const players = this.players.getAll();

		const dimension = this.dimension;
		if (dimension === undefined) {
			for (const p of players) {
				p.sendMessage(`§cUnable to start game: Dimension ID ${this.dimensionId} is invalid`);
				sendToHub(p);
			}
			return;
		}

		const kit = Duels.kits.get(this.mode);
		const actionbar = "§cFight!";
		for (const p of players) {
			clearEntityEffects(p);
			p.addEffect(MinecraftEffectTypes.Saturation, MAX_EFFECT_DURATION, {
				amplifier: 255,
				showParticles: false,
			});

			clearEntityEquippable(p);

			const inventory = p.getComponent(EntityComponentTypes.Inventory);
			if (inventory !== undefined) {
				inventory.container.clearAll();
				if (kit !== undefined) {
					minigames.kits.applyKit(p, kit);
				}
			}
			p.onScreenDisplay.setActionBar(actionbar);
		}

		const spawnPoints: TeleportLocation[] = [
			this.map.spawnPoints.player1,
			this.map.spawnPoints.player2,
		];
		for (let i = 0; i < players.length; i++) {
			const player = players[i];
			const spawnPoint = spawnPoints[i % spawnPoints.length];
			if (player === undefined || spawnPoint === undefined) {
				continue;
			}
			player.teleport(spawnPoint.pos, {
				dimension: dimension,
				facingLocation: spawnPoint.facing,
			});
		}
		system.runTimeout(() => {
			// Playing sound at spawnPoint.pos did not work
			// Simply using 1 tick delay instead
			for (const p of players) {
				p.playSound("note.chime");
			}
		}, 1);
	};

	private entityDie = (event: EntityDieAfterEvent): void => {
		if (this.players.has(event.deadEntity.id)) {
		}
	};

	private endGame(winnerId: string | undefined): void {}

	public static maps: Record<DuelsMap, DuelsMapInfo>;

	public static readonly kits = new Map<DuelsMode, Kit>();
}
