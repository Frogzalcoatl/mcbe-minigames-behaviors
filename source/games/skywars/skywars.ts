import {
	type Dimension,
	GameMode,
	type Player,
	PlayerPermissionLevel,
	type PlayerSpawnAfterEvent,
	StructureAnimationMode,
	system,
	type Vector3,
	world,
} from "@minecraft/server";
import { MinecraftEntityTypes, MinecraftItemTypes } from "@minecraft/vanilla-data";
import { minigames } from "../../config";
import { eliminationSessionPlacementMessage } from "../../eventHandlers/eliminationSession";
import { defaultWaitingRoomSubscribe } from "../../eventHandlers/waitingRoom";
import { itemLeaveGame } from "../../items/misc/leaveGame";
import { itemSettings } from "../../items/misc/worldSettings";
import { deathLocationTeleport } from "../../tools/combat/deathLocationTracker";
import { deathMessageFromEvent } from "../../tools/combat/deathMessages";
import type { KillTrackerDeathEvent } from "../../tools/combat/killTracker";
import { TaskGroup } from "../../tools/core/taskGroup";
import { Timer } from "../../tools/core/timer";
import {
	clearEntityEffects,
	clearEntityEquippable,
	clearEntityInventory,
} from "../../tools/entities/componentUtils";
import { Npc } from "../../tools/entities/persistent/npc";
import {
	EliminationSession,
	type EliminationSessionEndEvent,
} from "../../tools/minigames/eliminationSession";
import { Game, GameJoinResult, GameState, gameStateToString } from "../../tools/minigames/game";
import { GameMapManager } from "../../tools/minigames/gameMapManager";
import { spawnSetupForHub, spawnSetupForPvp } from "../../tools/minigames/spawnSetup";
import { SpectatorManager } from "../../tools/minigames/spectatorManager";
import { WaitingRoom, WaitingRoomState } from "../../tools/minigames/waitingRoom";
import { formatTimeSeconds } from "../../tools/ui/textFormatting";
import { teleportLocation } from "../../tools/world/locations";
import type { TickingAreaQueueLoadEvent } from "../../tools/world/tickingAreaQueue";
import { GameType, registerGameTypeInfo, sendToHub } from "../shared/gameTypes";
import { queueWithPlayersWaiting } from "../shared/queueHelpers";
import { settingsTemplateReset } from "../shared/settingsHelpers";
import { SpectatorHubManager } from "../shared/spectatorHub";
import type { SkyWarsMapData } from "./maps";

registerGameTypeInfo(GameType.SkyWars, {
	colorCode: "§b",
	displayName: "SkyWars",
	getPlayerCount(): number {
		return Game.playerCountByType(GameType.SkyWars);
	},
	icon: "textures/items/ender_eye.png",
	iconItemType: MinecraftItemTypes.EnderEye,
	isPublic: true,
	queue: (player: Player, games: readonly Game[]): GameJoinResult => {
		return queueWithPlayersWaiting(player, games, GameType.SkyWars);
	},
	settingsUi(viewer: Player): void {
		settingsTemplateReset(viewer, GameType.SkyWars);
	},
});

export class SkyWars extends Game {
	public readonly mapManager: GameMapManager<SkyWarsMapData>;
	public durationSeconds: number;
	readonly #tasks: TaskGroup;
	readonly #waitingRoom: WaitingRoom;
	readonly #timer: Timer;
	readonly #spectators: SpectatorManager;
	readonly #spectatorHubManager: SpectatorHubManager;
	readonly #eliminations: EliminationSession;
	#playerRepawnInitialized: boolean;
	readonly #hubNpc: Npc;

	public constructor(id: string) {
		super(id, GameType.SkyWars, minigames.dimensions.register(id));
		this.mapManager = new GameMapManager(
			this,
			SkyWars.maps,
			minigames.tickingAreas,
			minigames.structures,
		);
		this.durationSeconds = 600;
		this.#tasks = new TaskGroup();
		this.#waitingRoom = new WaitingRoom({
			countdownDurationSeconds: 20,
			maxPlayers: 16,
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
		this.#spectatorHubManager = new SpectatorHubManager(this.players);
		this.#eliminations = new EliminationSession(this.#tasks);
		this.#eliminations.killTracker.onDeath.subscribe(this.#onDeath);
		this.#eliminations.onMatchEnd.subscribe(this.#onMatchEnd);
		this.#playerRepawnInitialized = false;
		this.#hubNpc = new Npc(`${this.id}_hub`, { skinIndex: 32 });
		this._state = GameState.Inactive;
		system.run(() => {
			this.reset();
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
		const map = SkyWars.maps[this.mapIndex];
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
			if (player.playerPermissionLevel === PlayerPermissionLevel.Operator) {
				components.inventory.container.setItem(0, minigames.items.cache.get(itemSettings));
			}
		}

		this.#waitingRoom.join(player);
		this.#updateStateBasedOnWaitingRoom();

		const spawn = map.waitingRoomSpawn;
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
		this.#waitingRoom.leave(playerId, playerName);
		this.#spectators.remove(playerId);
		this.#spectatorHubManager.clearPlayerData(playerId);
		if (this.#spectatorHubManager.players.size === 0) {
			this.#spectatorHubManager.shutdown();
		}
		this.#eliminations.removePlayer(playerId, playerName, true);
		this.#updateStateBasedOnWaitingRoom();
	}

	protected override onShutdown(): void {
		this.#tasks.clearAll();
		this.#waitingRoom.shutdown();
		this.#timer.shutdown();
		this.#spectators.shutdown();
		this.#spectatorHubManager.shutdown();
		this.#eliminations.shutdown();
		this.#shutdownPlayerRespawn();
	}

	#tickingAreaOnLoad = (event: TickingAreaQueueLoadEvent): void => {
		const dimension = this.dimension;
		const map = SkyWars.maps[this.mapIndex];
		if (dimension === undefined || map === undefined) {
			event.cancel = true;
			return;
		}
		const entities = dimension.getEntities();
		for (const e of entities) {
			if (e.typeId !== MinecraftEntityTypes.Player) {
				e.remove();
			}
		}
		setPreviousMapIndex(this.id, this.mapIndex);
		minigames.structures.load(
			map.waitingRoomStructure.id,
			map.waitingRoomStructure.relativeLocation,
			dimension,
		);
		minigames.structures.load(
			map.mapStructure.id,
			map.mapStructure.relativeLocation,
			dimension,
			StructureAnimationMode.Blocks,
			10,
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
				`§4Unable to reset SkyWars "${this.id}": §cInvalid dimension ID "${this.dimensionId}"`,
			);
			return;
		}
		const map = SkyWars.maps[this.mapIndex];
		if (map === undefined) {
			world.sendMessage(
				`§4Unable to reset SkyWars "${this.id}": §cMap index ${this.mapIndex} is undefined`,
			);
			return;
		}
		this._state = GameState.Resetting;
		setPreviousMapIndex(this.id, this.mapIndex);
		minigames.tickingAreas.queue(
			this.#tickingAreaOnLoad,
			this.#tickingAreaOnRemove,
			[{ dimension, from: map.area.from, to: map.area.to }],
			600,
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
		const map = SkyWars.maps[this.mapIndex];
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

		const actionbar = "§cFight!";
		for (const p of players) {
			p.onScreenDisplay.setActionBar(actionbar);
			spawnSetupForPvp(p);
			clearEntityInventory(p);
			clearEntityEquippable(p);
		}

		const spawnPoints = map.spawnPoints;
		const randomSpawnpointIndex = Math.floor(Math.random() * spawnPoints.length);
		const facingLocation: Vector3 = { x: 0, y: -55, z: 0 };
		for (let i = 0; i < players.length; i++) {
			const player = players[i];
			if (player === undefined) {
				continue;
			}
			const spawnPointIndex = (randomSpawnpointIndex + i) % spawnPoints.length;
			const currentSpawn = map.spawnPoints[spawnPointIndex];
			if (currentSpawn === undefined) {
				this.#addSpectator(player);
				player.sendMessage(
					`§cUnable to spawn in game: Invalid spawn point at index ${spawnPointIndex}`,
				);
				continue;
			}
			this.#eliminations.addPlayer(player);
			player.teleport(currentSpawn, { dimension, facingLocation });
			player.setGameMode(GameMode.Survival);
		}

		if (this.#eliminations.players.size < this.#waitingRoom.minPlayers) {
			this.sendMessage("§cUnable to start game: Not enough players");
			this.reset();
			return;
		}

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
			const sound = "note.chime";
			for (const p of players) {
				p.playSound(sound);
			}
		}, 2);
	};

	#onDeath = (event: KillTrackerDeathEvent): void => {
		this.sendMessage(deathMessageFromEvent(event).deathMessage);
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
		const winMessage = eliminationSessionPlacementMessage(event);
		const returnMessage = "§cReturning to hub in 10 seconds...";
		for (const p of players) {
			p.sendMessage(winMessage);
			p.sendMessage(returnMessage);
		}
	};

	public static maps: SkyWarsMapData[];
}
