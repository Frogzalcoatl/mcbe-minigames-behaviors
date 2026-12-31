import {
	type Dimension,
	type Player,
	PlayerPermissionLevel,
	type PlayerSpawnAfterEvent,
	StructureAnimationMode,
	system,
	world,
} from "@minecraft/server";
import { MinecraftItemTypes } from "@minecraft/vanilla-data";
import { minigames } from "../../config";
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
import { GameMapManager } from "../../tools/minigames/gameMapManager";
import { spawnSetupForHub, spawnSetupForPvp } from "../../tools/minigames/spawnSetup";
import { SpectatorManager } from "../../tools/minigames/spectatorManager";
import { VotingManager } from "../../tools/minigames/votingManager";
import { WaitingRoom, WaitingRoomState } from "../../tools/minigames/waitingRoom";
import { formatTimeSeconds } from "../../tools/ui/textFormatting";
import { type TeleportLocation, teleportLocation } from "../../tools/world/locations";
import type { TickingAreaQueueLoadEvent } from "../../tools/world/tickingAreaQueue";
import { GameType, registerGameTypeInfo, sendToHub } from "../shared/gameTypes";
import { queueWithPlayersWaiting } from "../shared/queueHelpers";
import { settingsTemplateReset } from "../shared/settingsHelpers";
import { SpectatorHubManager } from "../shared/spectatorHub";
import type { DuelsMap, DuelsMapData } from "./maps";
import { DuelsMode, duelsModeVoteValues } from "./modes";

registerGameTypeInfo(GameType.Duels, {
	colorCode: "§c",
	displayName: "Duels",
	getPlayerCount(): number {
		return Game.playerCountByType(GameType.Duels);
	},
	icon: "textures/items/fishing_rod_uncast.png",
	iconItemType: MinecraftItemTypes.FishingRod,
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
	settingsUi(viewer: Player): void {
		settingsTemplateReset(viewer, GameType.Duels);
	},
});

export class Duels extends Game {
	public readonly mapManager: GameMapManager<DuelsMapData>;
	public mode: DuelsMode;
	public readonly mapVote: VotingManager<DuelsMap>;
	public readonly modeVote: VotingManager<DuelsMode>;
	public durationSeconds: number;
	readonly #tasks: TaskGroup;
	readonly #waitingRoom: WaitingRoom;
	readonly #timer: Timer;
	readonly #spectators: SpectatorManager;
	readonly #spectatorHubManager: SpectatorHubManager;
	readonly #eliminations: EliminationSession;
	#playerRepawnInitialized: boolean;

	public constructor(id: string) {
		super(id, GameType.Duels, minigames.dimensions.register(id));
		this.mapManager = new GameMapManager(
			this,
			Duels.maps,
			minigames.tickingAreas,
			minigames.structures,
		);
		this.mode = DuelsMode.Normal;
		this.mapVote = new VotingManager("Map Vote");
		this.mapVote.onVoteSet.subscribe(onVoteSetDefault);
		this.mapVote.onVoteRemove.subscribe(onVoteRemoveDefault);
		this.modeVote = new VotingManager("Mode Vote", duelsModeVoteValues);
		this.modeVote.onVoteSet.subscribe(onVoteSetDefault);
		this.modeVote.onVoteRemove.subscribe(onVoteRemoveDefault);
		this.durationSeconds = 300;
		this.#tasks = new TaskGroup();
		this.#waitingRoom = new WaitingRoom({
			countdownDurationSeconds: 15,
			maxPlayers: 2,
			minPlayers: 2,
		});
		defaultWaitingRoomSubscribe(this.#waitingRoom);
		this.#waitingRoom.onCountdownComplete.subscribe(this.#onCountdownComplete);
		this.#timer = new Timer();
		this.#timer.onTick.subscribe(this.#timerTick);
		this.#spectators = new SpectatorManager(
			this.dimensionId,
			{ x: 0, y: 0, z: 0 },
			{ x: 0, y: 0, z: 0 },
		);
		this.#spectatorHubManager = new SpectatorHubManager(this.#spectators.players);
		this.#eliminations = new EliminationSession(this.#tasks);
		this.#eliminations.killTracker.onDeath.subscribe(this.#onDeath);
		this.#eliminations.onMatchEnd.subscribe(this.#onMatchEnd);
		this.#playerRepawnInitialized = false;
		this._state = GameState.Inactive;
		system.run(() => {
			const previousMapIndex = getPreviousMapIndex(this.id);
			if (previousMapIndex === undefined) {
				this._state = GameState.Open;
			} else {
				this.mapIndex = previousMapIndex;
				this.reset();
			}
		});
	}

	#addSpectator(player: Player): void {
		clearEntityInventory(player);
		clearEntityEquippable(player);
		clearEntityEffects(player);
		this.#spectators.add(player);
		this.#spectatorHubManager.init();
	}

	#updateStateBasedOnWaitingRoom(): void {
		if (this.#waitingRoom.state === WaitingRoomState.Closed) {
			return;
		}
		this._state =
			this.#waitingRoom.state === WaitingRoomState.Open ? GameState.Open : GameState.Full;
	}

	public join(player: Player): GameJoinResult {
		if (this.#eliminations.players.has(player)) {
			player.sendMessage("§cAlready in game!");
			return GameJoinResult.Failure;
		}
		const dimension: Dimension | undefined = this.dimension;
		if (dimension === undefined) {
			player.sendMessage(`§4Unable to join: §cInvalid dimension ID "${this.dimensionId}"`);
			return GameJoinResult.Failure;
		}
		const canJoinResult = this.canJoin(player);
		if (canJoinResult === GameJoinResult.Failure) {
			player.sendMessage(`§cUnable to join: Game ${gameStateToString(this._state)}`);
			return GameJoinResult.Failure;
		}
		const map = Duels.maps[this.mapIndex];
		if (map === undefined) {
			player.sendMessage(`§cUnable to join: Map index ${this.mapIndex} undefined`);
			return GameJoinResult.Failure;
		}
		this.addPlayer(player);

		if (canJoinResult === GameJoinResult.Spectate) {
			this.#addSpectator(player);
			return GameJoinResult.Spectate;
		}

		const components = spawnSetupForHub(player);
		if (components.inventory !== undefined) {
			components.inventory.container.setItem(8, minigames.items.cache.get(itemLeaveGame));
			components.inventory.container.setItem(3, minigames.items.cache.get(itemModeVote));
			components.inventory.container.setItem(5, minigames.items.cache.get(itemMapVote));
			if (player.playerPermissionLevel === PlayerPermissionLevel.Operator) {
				components.inventory.container.setItem(0, minigames.items.cache.get(itemSettings));
			}
		}

		this.#waitingRoom.join(player);
		this.#updateStateBasedOnWaitingRoom();

		const spawn: TeleportLocation = map.spawnPoints.waitingRoom;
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

	protected override onLeave(playerId: string, playerName: string, disconnected: boolean): void {
		if (
			!disconnected &&
			this._state === GameState.Active &&
			this.#eliminations.players.has(playerId)
		) {
			// !disconnected since its not guaranteed that eliminations.players hasnt already had its playerLeave event signal triggered.
			// Players would see the yellow leave message sent by the world anyways
			this.sendMessage(`§7${playerName}§r§7 left the game`);
		}
		this.mapVote.removeVote(playerId);
		this.modeVote.removeVote(playerId);
		this.#waitingRoom.leave(playerId, playerName);
		this.#spectators.remove(playerId);
		this.#spectatorHubManager.clearPlayerData(playerId);
		if (this.#spectatorHubManager.players.size === 0) {
			this.#spectatorHubManager.shutdown();
		}
		this.#eliminations.removePlayer(playerId, playerName, true);
		minigames.kits.untrackEntity(playerId);
		this.#updateStateBasedOnWaitingRoom();
	}

	protected override onShutdown(): void {
		this.mapVote.clearVotes();
		this.modeVote.clearVotes();
		this.#tasks.clearAll();
		this.#waitingRoom.shutdown();
		this.#timer.shutdown();
		this.#spectators.shutdown();
		this.#spectatorHubManager.shutdown();
		this.#eliminations.shutdown();
		this.#shutdownPlayerRespawn();
	}

	#tickingAreaLoad = (event: TickingAreaQueueLoadEvent): void => {
		const dimension = this.dimension;
		const map = Duels.maps[this.mapIndex];
		if (dimension === undefined || map === undefined) {
			event.cancel = true;
			return;
		}
		setPreviousMapIndex(this.id, this.mapIndex);
		minigames.structures.load(
			map.structure.id,
			map.structure.relativeLocation,
			dimension,
			StructureAnimationMode.Blocks,
			5,
		);
	};

	#tickingAreaOnRemove = (): void => {
		this._state = GameState.Open;
		setPreviousMapIndex(this.id, undefined);
	};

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
		const map = Duels.maps[this.mapIndex];
		if (map === undefined) {
			world.sendMessage(
				`§4Unable to reset Duels "${this.id}": §cMap index ${this.mapIndex} is undefined`,
			);
			return;
		}
		this._state = GameState.Resetting;
		setPreviousMapIndex(this.id, this.mapIndex);
		minigames.tickingAreas.queue(
			this.#tickingAreaLoad,
			this.#tickingAreaOnRemove,
			[{ dimension, from: map.area.from, to: map.area.to }],
			100,
		);
	};

	#outOfTime = (): void => {
		this._state = GameState.Inactive;
		const message = `§cGame has run out of time and ended`;
		for (const p of this.players.getAll()) {
			p.sendMessage(message);
			if (!this.#spectators.players.has(p)) {
				this.#addSpectator(p);
			}
		}
		this.#tasks.timeout(() => {
			const hubMessage = "§cReturning to hub in 10 seconds";
			for (const p of this.players.getAll()) {
				p.sendMessage(hubMessage);
			}
		}, 5);
		this.#tasks.timeout(this.reset, 200);
	};

	#timerTick = (): void => {
		const ticksRemaining = this.durationSeconds * 20 - this.#timer.timestampTicks;
		let actionbar = `§7Time Remaining: §b${formatTimeSeconds(ticksRemaining / 20)}`;
		for (const p of this.#eliminations.players.getAll()) {
			p.onScreenDisplay.setActionBar(actionbar);
		}
		actionbar = `§eLook up to Return to Hub!§r\n${actionbar}`;
		for (const p of this.#spectators.players.getAll()) {
			p.onScreenDisplay.setActionBar(actionbar);
		}
	};

	#onCountdownComplete = (_waitingRoom: WaitingRoom): void => {
		const players = this.players.getAll();

		const dimension = this.dimension;
		if (dimension === undefined) {
			this.sendMessage(`§cUnable to start game: Dimension ID ${this.dimensionId} is invalid`);
			this.reset();
			return;
		}
		const map = Duels.maps[this.mapIndex];
		if (map === undefined) {
			this.sendMessage(`§cUnable to start game: mapIndex ${this.mapIndex} is undefined`);
			this.reset();
			return;
		}
		if (players.length < this.#waitingRoom.minPlayers) {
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

		const spawnPoints: TeleportLocation[] = [map.spawnPoints.player1, map.spawnPoints.player2];
		for (let i = 0; i < players.length; i++) {
			const player = players[i];
			const spawnPoint = spawnPoints[i % spawnPoints.length];
			if (player === undefined) {
				continue;
			}
			if (spawnPoint === undefined) {
				this.#addSpectator(player);
				player.sendMessage(
					`§cUnable to spawn in game: Invalid spawn point at index ${i % spawnPoints.length}`,
				);
				continue;
			}
			this.#eliminations.addPlayer(player);
			teleportLocation(player, spawnPoint, dimension);
		}

		if (this.#eliminations.players.size < this.#waitingRoom.minPlayers) {
			this.sendMessage("§cUnable to start game: Not enough players");
			this.reset();
			return;
		}

		this.#spectators.bounds.from = map.area.from;
		this.#spectators.bounds.to = map.area.to;

		this.#timer.reset();
		this.#timer.start();
		this.#timer.addAction({
			callback: this.#outOfTime,
			timestampTicks: this.durationSeconds * 20,
		});
		this.#initPlayerRespawn();
		this._state = GameState.Active;
		setPreviousMapIndex(this.id, this.mapIndex);

		this.#tasks.timeout(() => {
			// Playing sound at spawnPoint.pos did not work
			// Simply using 1 tick delay instead
			const sound = "note.chime";
			for (const p of players) {
				p.playSound(sound);
			}
		}, 1);
	};

	#onDeath = (event: KillTrackerDeathEvent): void => {
		const result = deathMessageFromEvent(event);
		this.sendMessage(result.deathMessage);
		minigames.kits.handleDeath(result.deadPlayer ?? null, result.killer);
		minigames.kits.untrackEntity(event.deadPlayerId);
	};

	#playerRespawn = (event: PlayerSpawnAfterEvent): void => {
		if (!event.initialSpawn && this.players.has(event.player)) {
			this.#addSpectator(event.player);
			const deathLocation = minigames.deathLocations.getDeathLocation(event.player.id);
			if (deathLocation !== undefined) {
				deathLocationTeleport(event.player, deathLocation);
			}
		}
	};

	#initPlayerRespawn(): void {
		if (!this.#playerRepawnInitialized) {
			world.afterEvents.playerSpawn.subscribe(this.#playerRespawn);
			this.#playerRepawnInitialized = true;
		}
	}

	#shutdownPlayerRespawn(): void {
		if (this.#playerRepawnInitialized) {
			world.afterEvents.playerSpawn.unsubscribe(this.#playerRespawn);
			this.#playerRepawnInitialized = false;
		}
	}

	#onMatchEnd = (event: EliminationSessionEndEvent): void => {
		this._state = GameState.Ending;
		this.#timer.pause();
		this.#tasks.timeout(this.reset, 200);
		this.#tasks.timeout(() => {
			// timeout for any players teleported due to death
			const sound = "firework.launch";
			for (const p of this.players.getAll()) {
				p.playSound(sound);
			}
		}, 5);

		const players = this.players.getAll();

		for (const p of players) {
			if (event.winners.findIndex((w) => w.id === p.id) === -1) {
				p.onScreenDisplay.setTitle("§c§lGAME OVER!");
			}
		}
		for (const winner of event.winners) {
			winner.onScreenDisplay.setTitle("§l§gVICTORY!");
		}

		for (const p of players) {
			if (!this.#spectators.players.has(p)) {
				this.#addSpectator(p);
			}
		}

		let winMessage: string;
		if (event.winners.length === 0) {
			winMessage = `§aThe match was a tie!`;
		} else {
			winMessage = `§e${event.winners[0]?.name}§r§a won the game!`;
		}
		const returnMessage = "§cReturning to hub in 10 seconds...";
		for (const p of players) {
			p.sendMessage(winMessage);
			p.sendMessage(returnMessage);
		}
	};

	public static maps: DuelsMapData[];
	public static readonly kits = new Map<DuelsMode, Kit>();
}
