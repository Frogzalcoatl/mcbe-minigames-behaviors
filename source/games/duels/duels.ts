import {
	type Dimension,
	EntityComponentTypes,
	type Player,
	PlayerPermissionLevel,
	type PlayerSpawnAfterEvent,
	world,
} from "@minecraft/server";
import { MinecraftItemTypes } from "@minecraft/vanilla-data";
import { minigames } from "../../config";
import { sessionManagerPlacementMessage } from "../../eventHandlers/eliminationSession";
import {
	onVoteRemoveDefault,
	onVoteSetDefault,
	openVoteUi,
} from "../../eventHandlers/votingManager";
import { defaultWaitingRoomSubscribe } from "../../eventHandlers/waitingRoom";
import { itemLeaveGame } from "../../items/misc/leaveGame";
import { itemMapVote } from "../../items/misc/mapVote";
import { itemModeVote } from "../../items/misc/modeVote";
import { itemSettings } from "../../items/misc/worldSettings";
import { deathLocationTeleport } from "../../tools/combat/deathLocationTracker";
import { deathMessageFromEvent } from "../../tools/combat/deathMessages";
import type { KillTrackerDeathEvent } from "../../tools/combat/killTracker";
import type { Kit } from "../../tools/combat/kitManager";
import type { ReadonlyPlayerManager } from "../../tools/core/playerManager";
import { TaskGroup } from "../../tools/core/taskGroup";
import { Timer } from "../../tools/core/timer";
import {
	clearEntityEffects,
	clearEntityEquippable,
	clearEntityInventory,
} from "../../tools/entities/componentUtils";
import {
	EliminationSession,
	type EliminationSessionEndEvent,
} from "../../tools/minigames/eliminationSession";
import { Game, GameJoinResult, GameState, gameStateToString } from "../../tools/minigames/game";
import { spawnSetupForHub, spawnSetupForPvp } from "../../tools/minigames/spawnSetup";
import { SpectatorManager } from "../../tools/minigames/spectatorManager";
import { VotingManager } from "../../tools/minigames/votingManager";
import { WaitingRoom, WaitingRoomState } from "../../tools/minigames/waitingRoom";
import { formatTimeSeconds } from "../../tools/ui/textFormatting";
import { type TeleportLocation, teleportLocation } from "../../tools/world/locations";
import { GameType, registerGameTypeInfo, sendToHub } from "../shared/gameTypes";
import { queueWithPlayersWaiting } from "../shared/queueHelpers";
import { settingsTemplateReset } from "../shared/settingsHelpers";
import type { DuelsMap, DuelsMapInfo } from "./maps";
import { DuelsMode, duelsModeVoteValues } from "./modes";

registerGameTypeInfo(GameType.Duels, {
	colorCode: "§c",
	displayName: "Duels",
	getPlayerCount(): number {
		return Game.playerCountByType(GameType.Duels);
	},
	icon: "textures/items/iron_sword.png",
	iconItemType: MinecraftItemTypes.IronSword,
	isPublic: true,
	mapVote(player: Player, game: Game): void {
		if (game instanceof Duels === false) {
			return;
		}
		openVoteUi(player, game.mapVote);
	},
	modeVote(player: Player, game: Game): void {
		if (game instanceof Duels === false) {
			return;
		}
		openVoteUi(player, game.modeVote);
	},
	queue: function queue(player: Player, games: readonly Game[]): GameJoinResult {
		return queueWithPlayersWaiting(player, games, GameType.Duels);
	},
	async settingsUi(viewer: Player): Promise<void> {
		settingsTemplateReset(viewer, GameType.Duels);
	},
});

export class Duels extends Game {
	public map: DuelsMapInfo;
	public mode: DuelsMode;
	public readonly mapVote: VotingManager<DuelsMap>;
	public readonly modeVote: VotingManager<DuelsMode>;
	private readonly _tasks: TaskGroup;
	private readonly _waitingRoom: WaitingRoom;
	private readonly _timer: Timer;
	private readonly _spectators: SpectatorManager;
	private readonly _eliminations: EliminationSession;
	private _playerRepawnInitialized: boolean;

	public constructor(id: string, map: DuelsMap) {
		super(id, GameType.Duels, minigames.dimensions.register(id));
		this.map = Duels.maps[map];
		this.mode = DuelsMode.Normal;
		this.mapVote = new VotingManager("Map Vote");
		this.mapVote.onVoteSet.subscribe(onVoteSetDefault);
		this.mapVote.onVoteRemove.subscribe(onVoteRemoveDefault);
		this.modeVote = new VotingManager("Mode Vote", duelsModeVoteValues);
		this.modeVote.onVoteSet.subscribe(onVoteSetDefault);
		this.modeVote.onVoteRemove.subscribe(onVoteRemoveDefault);
		this._tasks = new TaskGroup();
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
		this._eliminations = new EliminationSession(this._tasks);
		this._eliminations.killTracker.onDeath.subscribe(this.onDeath);
		this._eliminations.onMatchEnd.subscribe(this.onMatchEnd);
		this._state = GameState.Open;
		this._playerRepawnInitialized = false;
	}

	public get spectators(): ReadonlyPlayerManager {
		return this._spectators.players;
	}

	public get maxPlayers(): number {
		return this._waitingRoom.maxPlayers;
	}

	private addSpectator(player: Player): void {
		clearEntityInventory(player);
		clearEntityEquippable(player);
		clearEntityEffects(player);
		this._spectators.add(player);
	}

	public join(player: Player): GameJoinResult {
		const dimension: Dimension | undefined = this.dimension;
		if (dimension === undefined) {
			player.sendMessage(`§4Unable to join: §cInvalid dimension ID "${this.dimensionId}"`);
			return GameJoinResult.Failure;
		}
		const canJoinResult = this.canJoin(player);
		if (canJoinResult === GameJoinResult.Failure) {
			player.sendMessage(`§cUnable to join (Game ${gameStateToString(this._state)})`);
			return GameJoinResult.Failure;
		}
		this.addPlayer(player);

		if (canJoinResult === GameJoinResult.Spectate) {
			this.addSpectator(player);
			return GameJoinResult.Spectate;
		}

		spawnSetupForHub(player);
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
		this.updateStateBasedOnWaitingRoom();

		const spawn: TeleportLocation = this.map.spawnPoints.waitingRoom;
		teleportLocation(player, spawn, dimension);
		player.setSpawnPoint({
			dimension: dimension,
			x: spawn.pos.x,
			y: spawn.pos.y,
			z: spawn.pos.z,
		});
		return GameJoinResult.Success;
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

	private updateStateBasedOnWaitingRoom(): void {
		if (this._waitingRoom.state !== WaitingRoomState.Closed) {
			this._state =
				this._waitingRoom.state === WaitingRoomState.Open ? GameState.Open : GameState.Full;
		}
	}

	protected override onLeave(playerId: string, playerName: string, disconnected: boolean): void {
		if (
			disconnected &&
			this._state === GameState.Active &&
			this._eliminations.players.has(playerId)
		) {
			this.sendMessage(`§7${playerName}§r§7 disconnected`);
		}
		this.mapVote.removeVote(playerId);
		this.modeVote.removeVote(playerId);
		this._waitingRoom.leave(playerId, playerName);
		this._spectators.remove(playerId);
		this._eliminations.removePlayer(playerId, playerName, true);
		this.updateStateBasedOnWaitingRoom();
	}

	protected override onShutdown(): void {
		this.mapVote.clearVotes();
		this.modeVote.clearVotes();
		this._tasks.clearAll();
		this._waitingRoom.shutdown();
		this._timer.shutdown();
		this._spectators.shutdown();
		this._eliminations.shutdown();
		this.shutdownPlayerRespawn();
	}

	public reset = (): void => {
		for (const p of this.players.getAll()) {
			sendToHub(p);
		}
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
		this._state = GameState.Open;
	};

	private outOfTime = (): void => {
		const message = `§cGame has run out of time and ended`;
		for (const p of this.players.getAll()) {
			p.sendMessage(message);
			if (!this._spectators.players.has(p)) {
				this.addSpectator(p);
			}
		}
		this._tasks.timeout(this.reset, 200);
	};

	private timerTick = (): void => {
		const ticksRemaining = 300 * 20 - this._timer.timestampTicks;
		const actionbar = `§7Time Remaining: §b${formatTimeSeconds(ticksRemaining / 20)}`;
		for (const p of this.players.getAll()) {
			p.onScreenDisplay.setActionBar(actionbar);
		}
	};

	private onCountdownComplete = (_waitingRoom: WaitingRoom): void => {
		const players = this.players.getAll();

		const dimension = this.dimension;
		if (dimension === undefined) {
			this.sendMessage(`§cUnable to start game: Dimension ID ${this.dimensionId} is invalid`);
			this.reset();
			return;
		}
		if (players.length < this._waitingRoom.minPlayers) {
			this.sendMessage(`§cUnable to start game: Not enough players`);
			this.reset();
			return;
		}

		const modeVoteResult = this.modeVote.getWinner();
		this.mode = modeVoteResult.winner?.value ?? DuelsMode.Normal;
		this.sendMessage(
			`Mode: §e${duelsModeVoteValues[this.mode]?.displayName} §r§7(${modeVoteResult.votes} Vote${modeVoteResult.votes !== 1 ? "s" : ""})`,
		);
		const kit = Duels.kits.get(this.mode);
		const actionbar = "§cFight!";
		for (const p of players) {
			p.onScreenDisplay.setActionBar(actionbar);
			spawnSetupForPvp(p);
			clearEntityInventory(p);
			clearEntityEquippable(p);
			if (kit !== undefined) {
				minigames.kits.applyKit(p, kit);
			}
		}

		const spawnPoints: TeleportLocation[] = [
			this.map.spawnPoints.player1,
			this.map.spawnPoints.player2,
		];
		for (let i = 0; i < players.length; i++) {
			const player = players[i];
			const spawnPoint = spawnPoints[i % spawnPoints.length];
			if (player === undefined) {
				continue;
			}
			if (spawnPoint === undefined) {
				player.sendMessage(
					`§cUnable to spawn in game: Invalid spawn point at index ${i % spawnPoints.length}`,
				);
				this.addSpectator(player);
				continue;
			}
			this._eliminations.addPlayer(player);
			teleportLocation(player, spawnPoint, dimension);
		}

		if (this._eliminations.players.size <= 1) {
			this.sendMessage("§cUnable to start game: Not enough players");
			this.reset();
			return;
		}

		this._timer.reset();
		this._timer.start();
		this._timer.addAction({ callback: this.outOfTime, timestampTicks: 300 * 20 });
		this.initPlayerRespawn();
		this._state = GameState.Active;

		this._tasks.timeout(() => {
			// Playing sound at spawnPoint.pos did not work
			// Simply using 1 tick delay instead
			for (const p of players) {
				p.playSound("note.chime");
			}
		}, 1);
	};

	private onDeath = (event: KillTrackerDeathEvent): void => {
		const result = deathMessageFromEvent(event);
		this.sendMessage(result.deathMessage);
		minigames.kits.handleDeath(result.deadPlayer ?? null, result.killer);
	};

	private playerRespawn = (event: PlayerSpawnAfterEvent): void => {
		if (!event.initialSpawn && this.players.has(event.player)) {
			this.addSpectator(event.player);
			const deathLocation = minigames.deathLocations.getDeathLocation(event.player.id);
			if (deathLocation !== undefined) {
				deathLocationTeleport(event.player, deathLocation);
			}
		}
	};

	private initPlayerRespawn(): void {
		if (!this._playerRepawnInitialized) {
			world.afterEvents.playerSpawn.subscribe(this.playerRespawn);
			this._playerRepawnInitialized = true;
		}
	}

	private shutdownPlayerRespawn(): void {
		if (this._playerRepawnInitialized) {
			world.afterEvents.playerSpawn.unsubscribe(this.playerRespawn);
			this._playerRepawnInitialized = false;
		}
	}

	private onMatchEnd = (event: EliminationSessionEndEvent): void => {
		this._timer.pause();
		const message = sessionManagerPlacementMessage(event);
		this.sendMessage(message);
		for (const p of this.players.getAll()) {
			if (!this._spectators.players.has(p)) {
				this.addSpectator(p);
			}
		}
		this.sendMessage("§cReturning to hub in 10 seconds...");
		this._tasks.timeout(this.reset, 200);
	};

	public static maps: Record<DuelsMap, DuelsMapInfo>;
	public static readonly kits = new Map<DuelsMode, Kit>();
}
