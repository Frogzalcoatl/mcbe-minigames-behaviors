import {
	type Entity,
	EntityDamageCause,
	type EntityDieAfterEvent,
	type EntityHurtAfterEvent,
	Player,
	type PlayerSpawnAfterEvent,
	system,
	world,
} from "@minecraft/server";
import { isEntityValid } from "../core/entityState";
import { EventSignal } from "../core/eventSignal";
import {
	PlayerManager,
	type PlayerManagerDisconnectEvent,
	type ReadonlyPlayerManager,
} from "../core/playerManager";

interface KillTrackerValue {
	expireTick: number;
	hitterId: string;
	timeoutId: number;
}

export interface KillTrackerDeathEvent {
	cause: EntityDamageCause;
	deadPlayerId: string;
	deadPlayerName: string;
	killerId?: string;
}

export interface KillTrackerSetEvent {
	hitter: Entity;
	player: Player;
}

export interface KillTrackerClearEvent {
	oldHitterId: string;
	playerId: string;
}

export interface KillTrackerRespawnEvent {
	player: Player;
}

export class KillTracker {
	public hitCooldownTicks: number;
	public readonly onDeath: EventSignal<KillTrackerDeathEvent>;
	public readonly onHitterSet: EventSignal<KillTrackerSetEvent>;
	public readonly onHitterClear: EventSignal<KillTrackerClearEvent>;
	public readonly onRespawn: EventSignal<KillTrackerRespawnEvent>;
	readonly #hitMap: Map<string, KillTrackerValue>; // key is entityId
	#isInitialized: boolean;
	readonly #players: PlayerManager;

	public constructor(hitCooldownTicks: number) {
		this.hitCooldownTicks = hitCooldownTicks;
		this.onDeath = new EventSignal();
		this.onHitterSet = new EventSignal();
		this.onHitterClear = new EventSignal();
		this.onRespawn = new EventSignal();
		this.#hitMap = new Map();
		this.#isInitialized = false;
		this.#players = new PlayerManager();
		this.#players.onDisconnect.subscribe(this.#handleDisconnect);
	}

	public get players(): ReadonlyPlayerManager {
		return this.#players;
	}

	public addPlayer(player: Player): void {
		const oldTracker = KillTracker.#globalPlayers.get(player.id);
		if (oldTracker !== undefined && oldTracker !== this) {
			oldTracker.attemptPlayerRemove(player);
		}
		this.#players.add(player);
		KillTracker.#globalPlayers.set(player.id, this);
		this.init();
	}

	public attemptPlayerRemove(player: Player | string): boolean {
		if (!this.#players.has(player)) {
			return false;
		}
		this.#players.attemptRemove(player);
		const id = typeof player === "string" ? player : player.id;
		KillTracker.#globalPlayers.delete(id);
		const hitMapValue = this.#hitMap.get(id);
		if (hitMapValue !== undefined) {
			system.clearRun(hitMapValue.timeoutId);
		}
		this.#hitMap.delete(id);
		if (this.#players.isEmpty) {
			this.shutdown();
		}
		return true;
	}

	public clearPlayers(): void {
		for (const p of this.#players.getPlayerIds()) {
			this.attemptPlayerRemove(p);
		}
		this.#players.shutdown();
		for (const value of this.#hitMap.values()) {
			// Sanity check
			system.clearRun(value.timeoutId);
		}
		this.#hitMap.clear();
	}

	#onTimeoutExpire(playerId: string, expectedExpireTick: number): void {
		if (!this.#players.has(playerId)) {
			return;
		}
		const value = this.#hitMap.get(playerId);
		if (value === undefined || value.expireTick !== expectedExpireTick) {
			return;
		}
		this.#hitMap.delete(playerId);
		this.onHitterClear.triggerEvent({
			oldHitterId: value.hitterId,
			playerId,
		});
	}

	public setHitter(player: Player, hitter: Entity): void {
		if (!this.#players.has(player)) {
			return;
		}
		const oldValue = this.#hitMap.get(player.id);
		if (oldValue !== undefined) {
			system.clearRun(oldValue.timeoutId);
			if (system.currentTick < oldValue.expireTick && oldValue.hitterId !== hitter.id) {
				this.onHitterClear.triggerEvent({
					oldHitterId: oldValue.hitterId,
					playerId: player.id,
				});
			}
		}
		const expireTick: number = system.currentTick + this.hitCooldownTicks;
		this.#hitMap.set(player.id, {
			expireTick: expireTick,
			hitterId: hitter.id,
			timeoutId: system.runTimeout(
				() => this.#onTimeoutExpire(player.id, expireTick),
				this.hitCooldownTicks,
			),
		});
		this.onHitterSet.triggerEvent({ hitter: hitter, player: player });
	}

	public getHitter(playerId: string): Entity | undefined {
		if (!this.#players.has(playerId)) {
			return undefined;
		}
		const value = this.#hitMap.get(playerId);
		if (value === undefined || system.currentTick >= value.expireTick) {
			return undefined;
		}
		const hitter: Entity | undefined = world.getEntity(value.hitterId);
		if (hitter === undefined) {
			return undefined;
		} else {
			return isEntityValid(hitter) ? hitter : undefined;
		}
	}

	public hasValidHitter(playerId: string): boolean {
		if (!this.#players.has(playerId)) {
			return false;
		}
		const value: KillTrackerValue | undefined = this.#hitMap.get(playerId);
		if (value === undefined) {
			return false;
		}
		return system.currentTick < value.expireTick;
	}

	public hitterTicksRemaining(playerId: string): number {
		if (!this.#players.has(playerId)) {
			return 0;
		}
		const value = this.#hitMap.get(playerId);
		if (!value) {
			return 0;
		}
		return Math.max(0, value.expireTick - system.currentTick);
	}

	public simulateDeath(player: Player): void {
		if (!this.#players.has(player)) {
			return;
		}
		this.#simulateDeathInternal(player.id, player.name);
	}

	#simulateDeathInternal(playerId: string, playerName: string): void {
		const oldValue = this.#hitMap.get(playerId);
		if (oldValue !== undefined) {
			system.clearRun(oldValue.timeoutId);
			this.#hitMap.delete(playerId);
			if (system.currentTick < oldValue.expireTick) {
				this.onHitterClear.triggerEvent({ oldHitterId: oldValue.hitterId, playerId: playerId });
			}
		}
		if (oldValue !== undefined && system.currentTick < oldValue.expireTick) {
			const deathEvent: KillTrackerDeathEvent = {
				cause: EntityDamageCause.override,
				deadPlayerId: playerId,
				deadPlayerName: playerName,
				killerId: oldValue.hitterId,
			};
			this.onDeath.triggerEvent(deathEvent);
		}
	}

	#handleDisconnect = (event: PlayerManagerDisconnectEvent): void => {
		this.#simulateDeathInternal(event.playerId, event.playerName);
		this.attemptPlayerRemove(event.playerId);
	};

	#entityHurt = (event: EntityHurtAfterEvent): void => {
		if (
			event.hurtEntity instanceof Player &&
			this.#players.has(event.hurtEntity) &&
			event.damageSource.damagingEntity !== undefined &&
			event.damageSource.damagingEntity.id !== event.hurtEntity.id &&
			isEntityValid(event.damageSource.damagingEntity)
		) {
			this.setHitter(event.hurtEntity, event.damageSource.damagingEntity);
		}
	};

	#entityDie = (event: EntityDieAfterEvent): void => {
		if (
			event.deadEntity instanceof Player === false ||
			!this.#players.has(event.deadEntity) ||
			!isEntityValid(event.deadEntity)
		) {
			return;
		}
		let lastHitterId: string | undefined;
		const value = this.#hitMap.get(event.deadEntity.id);
		if (value !== undefined) {
			if (system.currentTick < value.expireTick) {
				lastHitterId = value.hitterId;
			}
			system.clearRun(value.timeoutId);
			this.#hitMap.delete(event.deadEntity.id);
		}
		if (lastHitterId !== undefined) {
			this.onHitterClear.triggerEvent({
				oldHitterId: lastHitterId,
				playerId: event.deadEntity.id,
			});
		}
		const deathEvent: KillTrackerDeathEvent = {
			cause: event.damageSource.cause,
			deadPlayerId: event.deadEntity.id,
			deadPlayerName: event.deadEntity.name,
		};
		if (
			event.damageSource.damagingEntity !== undefined &&
			isEntityValid(event.damageSource.damagingEntity) &&
			event.damageSource.damagingEntity.id !== event.deadEntity.id
		) {
			deathEvent.killerId = event.damageSource.damagingEntity.id;
		} else if (lastHitterId !== undefined) {
			deathEvent.killerId = lastHitterId;
		}
		this.onDeath.triggerEvent(deathEvent);
	};

	#playerSpawn = (event: PlayerSpawnAfterEvent): void => {
		if (!event.initialSpawn && this.#players.has(event.player)) {
			this.onRespawn.triggerEvent({ player: event.player });
		}
	};

	public init(): void {
		if (!this.#isInitialized) {
			world.afterEvents.entityHurt.subscribe(this.#entityHurt);
			world.afterEvents.entityDie.subscribe(this.#entityDie);
			world.afterEvents.playerSpawn.subscribe(this.#playerSpawn);
			if (!this.#players.isEmpty) {
				this.#players.init();
			}
			this.#isInitialized = true;
		}
	}

	public shutdown(): void {
		if (this.#isInitialized) {
			this.#isInitialized = false;
			world.afterEvents.entityHurt.unsubscribe(this.#entityHurt);
			world.afterEvents.entityDie.unsubscribe(this.#entityDie);
			world.afterEvents.playerSpawn.unsubscribe(this.#playerSpawn);
			this.clearPlayers();
		}
	}

	static #globalPlayers = new Map<string, KillTracker>();

	public static findPlayer(playerId: string): KillTracker | undefined {
		return KillTracker.#globalPlayers.get(playerId);
	}
}
