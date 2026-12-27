import {
	type Dimension,
	EntityComponentTypes,
	GameMode,
	type Player,
	PlayerPermissionLevel,
	system,
	world,
} from "@minecraft/server";
import { MinecraftEffectTypes, MinecraftItemTypes } from "@minecraft/vanilla-data";
import { minigames } from "../../config";
import { onVoteDefault } from "../../eventHandlers/votingManager";
import { defaultWaitingRoomSubscribe } from "../../eventHandlers/waitingRoom";
import { GuiPreference, getGuiPreference } from "../../gui/guiPreference";
import { itemLeaveGame } from "../../items/misc/leaveGame";
import { itemMapVote } from "../../items/misc/mapVote";
import { itemModeVote } from "../../items/misc/modeVote";
import { itemSettings } from "../../items/misc/worldSettings";
import { Game, GameJoinResult, GameState, gameStateToString } from "../../tools/game";
import {
	KillTracker,
	type KillTrackerDeathEvent,
	type KillTrackerRespawnEvent,
} from "../../tools/killTracker";
import type { Kit } from "../../tools/kitManager";
import { SpectatorManager } from "../../tools/spectatorManager";
import { Timer } from "../../tools/timer";
import {
	clearEntityEffects,
	clearEntityEquippable,
	clearEntityInventory,
	hubEffectHelper,
	MAX_EFFECT_DURATION,
} from "../../tools/utils/componentUtils";
import type { TeleportLocation } from "../../tools/utils/locations";
import type {
	PlayerManagerDisconnectEvent,
	ReadonlyPlayerManager,
} from "../../tools/utils/playerManager";
import { deathMessageFromEvent, formatTimeSeconds } from "../../tools/utils/textFormatting";
import { VotingManager } from "../../tools/votingManager";
import { WaitingRoom, WaitingRoomState } from "../../tools/waitingRoom";
import { GameType, registerGameTypeInfo, sendToHub } from "../misc/gameTypes";
import { queueWithPlayersWaiting } from "../misc/queuePresets";
import { settingsTemplateReset } from "../misc/settingsPresets";
import type { DuelsMap, DuelsMapInfo } from "./maps";
import { DuelsMode, duelsModeVoteValues } from "./modes";

registerGameTypeInfo(GameType.Duels, {
	displayName: "Duels",
	icon: "textures/items/iron_sword.png",
	iconItemType: MinecraftItemTypes.IronSword,
	isPublic: true,
	mapVote(player: Player, game: Game): void {
		if (game instanceof Duels === false) {
			return;
		}
		player.playSound("random.pop", { pitch: 0.5, volume: 0.5 });
		const preference = getGuiPreference(player);
		if (preference === GuiPreference.Container) {
			game.mapVote.openContainerUi(player);
		} else {
			game.mapVote.openForm(player);
		}
	},
	modeVote(player: Player, game: Game): void {
		if (game instanceof Duels === false) {
			return;
		}
		player.playSound("random.pop", { pitch: 0.5, volume: 0.5 });
		const preference = getGuiPreference(player);
		if (preference === GuiPreference.Container) {
			game.modeVote.openContainerUi(player);
		} else {
			game.modeVote.openForm(player);
		}
	},
	queue: queueWithPlayersWaiting,
	async settingsUi(viewer: Player): Promise<void> {
		settingsTemplateReset(viewer, GameType.Duels);
	},
});

export class Duels extends Game {
	public map: DuelsMapInfo;
	public mode: DuelsMode;
	public readonly mapVote: VotingManager<DuelsMap>;
	public readonly modeVote: VotingManager<DuelsMode>;
	private readonly _durationSeconds: number;
	private readonly _waitingRoom: WaitingRoom;
	private readonly _timer: Timer;
	private readonly _spectators: SpectatorManager;
	private readonly _killTracker: KillTracker;
	private readonly _placements: { playerId: string; name: string; eliminationTimestamp: number }[];
	private _endGameTriggered: boolean;

	public constructor(id: string, map: DuelsMap, durationSeconds = 300) {
		super(id, GameType.Duels, minigames.dimensions.register(id));
		this.map = Duels.maps[map];
		this.mode = DuelsMode.Normal;
		this.mapVote = new VotingManager("Map Vote");
		this.mapVote.onVote.subscribe(onVoteDefault);
		this.modeVote = new VotingManager("Mode Vote", duelsModeVoteValues);
		this.modeVote.onVote.subscribe(onVoteDefault);
		this._durationSeconds = durationSeconds;
		this._waitingRoom = new WaitingRoom({
			countdownDurationSeconds: 15,
			maxPlayers: 2,
			minPlayers: 2,
		});
		defaultWaitingRoomSubscribe(this._waitingRoom);
		this._waitingRoom.onCountdownComplete.subscribe(this.onCountdownComplete);
		this._timer = new Timer(20);
		this._timer.onTick.subscribe(this.timerTick);
		this._spectators = new SpectatorManager(
			this.dimensionId,
			this.map.area.from,
			this.map.area.to,
		);
		this._killTracker = new KillTracker(140);
		this._killTracker.onDeath.subscribe(this.onDeath);
		this._killTracker.onRespawn.subscribe(this.onRespawn);
		this._placements = [];
		this._endGameTriggered = false;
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
			player.sendMessage(`§cUnable to join (Game ${gameStateToString(this._state)})`);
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
			return GameJoinResult.Spectate;
		}

		player.setGameMode(GameMode.Adventure);
		hubEffectHelper(player);
		const inventory = player.getComponent(EntityComponentTypes.Inventory);
		if (inventory !== undefined) {
			inventory.container.setItem(8, itemLeaveGame());
			inventory.container.setItem(3, itemModeVote());
			inventory.container.setItem(5, itemMapVote());
			if (player.playerPermissionLevel === PlayerPermissionLevel.Operator) {
				inventory.container.setItem(0, itemSettings());
			}
		}

		this._waitingRoom.join(player);
		this.updateState();

		const spawn: TeleportLocation = this.map.spawnPoints.waitingRoom;
		player.teleport(spawn.pos, { dimension: dimension, facingLocation: spawn.facing });
		player.setSpawnPoint({
			dimension: dimension,
			x: spawn.pos.x,
			y: spawn.pos.y,
			z: spawn.pos.z,
		});
		return GameJoinResult.Success;
	}

	public leave(player: Player): void {
		this.removePlayer(player);
		this._waitingRoom.leave(player);
		this._spectators.remove(player);
		this.mapVote.removeVote(player);
		this.modeVote.removeVote(player);
		this._killTracker.simulateDeath(player);
		this._killTracker.removePlayer(player);
		this.updateState();
	}

	protected handleDisconnect = (event: PlayerManagerDisconnectEvent): void => {
		this.mapVote.removeVote(event.playerId);
		this.modeVote.removeVote(event.playerId);

		if (this._state === GameState.Active && !this._killTracker.hasValidHitter(event.playerId)) {
			this.eliminate(event.playerId, event.playerName);
			const message = `§7${event.playerName}§r§7 disconnected`;
			for (const p of this.players.getAll()) {
				p.sendMessage(message);
			}
		}

		this.updateState();
	};

	public shutdown(): void {
		this.shutdownPlayerManager();
		this._waitingRoom.shutdown();
		this._spectators.shutdown();
		this.mapVote.clearVotes();
		this.modeVote.clearVotes();
		this._killTracker.shutdown();
		this._timer.shutdown();
		this._placements.length = 0;
	}

	public reset(): void {
		this.shutdown();
		const dimension = this.dimension;
		if (dimension === undefined) {
			world.sendMessage(
				`§4Unable to reset Duels "${this.id}": §cInvalid dimension ID "${this.dimensionId}"`,
			);
			return;
		}
		this._state = GameState.Resetting;
		minigames.structures.load(this.map.structure.id, this.map.structure.location, dimension);
	}

	private outOfTime = (): void => {
		const message = `§cGame has run out of time and ended`;
		for (const p of this.players.getAll()) {
			p.sendMessage(message);
			if (!this._spectators.players.has(p)) {
				this._spectators.add(p);
			}
		}
		system.runTimeout(() => {
			for (const p of this.players.getAll()) {
				sendToHub(p);
			}
		}, 200);
	};

	private timerTick = (): void => {
		const actionbar = `§7Time Remaining: §b${formatTimeSeconds(
			this._durationSeconds - this._timer.timestampTicks / 20,
		)}`;
		for (const p of this.players.getAll()) {
			p.onScreenDisplay.setActionBar(actionbar);
		}
	};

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

		if (players.length < this._waitingRoom.minPlayers) {
			for (const p of players) {
				p.sendMessage(`§cUnable to start game: Not enough players`);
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
			this._killTracker.addPlayer(player);
			player.teleport(spawnPoint.pos, {
				dimension: dimension,
				facingLocation: spawnPoint.facing,
			});
		}

		this._timer.start();
		this._state = GameState.Active;
		this._spectators.init();

		system.runTimeout(() => {
			// Playing sound at spawnPoint.pos did not work
			// Simply using 1 tick delay instead
			for (const p of players) {
				p.playSound("note.chime");
			}
		}, 1);
	};

	private eliminate(playerId: string, playerName: string): void {
		if (!this._killTracker.removePlayer(playerId)) {
			return;
		}
		this._placements.push({
			eliminationTimestamp: system.currentTick,
			name: playerName,
			playerId: playerId,
		});
		if (!this._endGameTriggered && this._killTracker.players.size <= 1) {
			this._endGameTriggered = true;
			system.runTimeout(this.endGame, 1); // Delay in case other players died on same tick
		}
	}

	private endGame = (): void => {
		this._endGameTriggered = false;
		const alivePlayers = this._killTracker.players.getAll();
		this._killTracker.clearPlayers();
		if (alivePlayers.length === 1) {
		}
	};

	private onDeath = (event: KillTrackerDeathEvent): void => {
		this.eliminate(event.deadPlayerId, event.deadPlayerName);
		const result = deathMessageFromEvent(event);
		for (const p of this.players.getAll()) {
			p.sendMessage(result.deathMessage);
		}
		minigames.kits.handleDeath(result.deadPlayer ?? null, result.killer);
	};

	private onRespawn = (event: KillTrackerRespawnEvent): void => {
		clearEntityInventory(event.player);
		clearEntityEquippable(event.player);
		clearEntityEffects(event.player);
		this._spectators.add(event.player);
	};

	public static maps: Record<DuelsMap, DuelsMapInfo>;
	public static readonly kits = new Map<DuelsMode, Kit>();
}
