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
import { isEntityValid } from "./shared/entityState";
import { EventSignal } from "./shared/eventSignal";
import { PlayerManager, type PlayerManagerDisconnectEvent } from "./shared/playerManager";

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
	private readonly _hitMap: Map<string, KillTrackerValue>; // key is entityId
	private _isInitialized: boolean;
	private readonly _players: PlayerManager;

	public constructor(hitCooldownTicks: number) {
		this.hitCooldownTicks = hitCooldownTicks;
		this.onDeath = new EventSignal();
		this.onHitterSet = new EventSignal();
		this.onHitterClear = new EventSignal();
		this.onRespawn = new EventSignal();
		this._hitMap = new Map();
		this._isInitialized = false;
		this._players = new PlayerManager();
		this._players.onDisconnect.subscribe(this.handleDisconnect);
	}

	public get size(): number {
		return this._players.size;
	}

	public get isEmpty(): boolean {
		return this._players.isEmpty;
	}

	public addPlayer(player: Player): void {
		const oldTracker = KillTracker._globalPlayers.get(player.id);
		if (oldTracker !== undefined && oldTracker !== this) {
			oldTracker.removePlayer(player);
		}
		this._players.add(player);
		KillTracker._globalPlayers.set(player.id, this);
		this.init();
	}

	public removePlayer(player: Player | string): void {
		this._players.remove(player);
		const id = typeof player === "string" ? player : player.id;
		KillTracker._globalPlayers.delete(id);
		const hitMapValue = this._hitMap.get(id);
		if (hitMapValue !== undefined) {
			system.clearRun(hitMapValue.timeoutId);
		}
		this._hitMap.delete(id);
		if (this._players.isEmpty) {
			this.shutdown();
		}
	}

	public hasPlayer(player: Player | string): boolean {
		return this._players.has(player);
	}

	public clearPlayers(): void {
		for (const p of this._players.getPlayerIds()) {
			this.removePlayer(p);
		}
		this._players.shutdown();
		for (const value of this._hitMap.values()) {
			// Sanity check
			system.clearRun(value.timeoutId);
		}
		this._hitMap.clear();
	}

	public getPlayers(): Player[] {
		return this._players.getAll();
	}

	public getPlayerIds(): SetIterator<string> {
		return this._players.getPlayerIds();
	}

	private onTimeoutExpire(playerId: string, expectedExpireTick: number): void {
		if (!this._players.has(playerId)) {
			return;
		}
		const value = this._hitMap.get(playerId);
		if (value === undefined || value.expireTick !== expectedExpireTick) {
			return;
		}
		this._hitMap.delete(playerId);
		this.onHitterClear.triggerEvent({
			oldHitterId: value.hitterId,
			playerId,
		});
	}

	public setHitter(player: Player, hitter: Entity): void {
		if (!this._players.has(player)) {
			return;
		}
		const oldValue = this._hitMap.get(player.id);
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
		this._hitMap.set(player.id, {
			expireTick: expireTick,
			hitterId: hitter.id,
			timeoutId: system.runTimeout(
				() => this.onTimeoutExpire(player.id, expireTick),
				this.hitCooldownTicks,
			),
		});
		this.onHitterSet.triggerEvent({ hitter: hitter, player: player });
	}

	public getHitter(playerId: string): Entity | undefined {
		if (!this._players.has(playerId)) {
			return undefined;
		}
		const value = this._hitMap.get(playerId);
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
		if (!this._players.has(playerId)) {
			return false;
		}
		const value: KillTrackerValue | undefined = this._hitMap.get(playerId);
		if (value === undefined) {
			return false;
		}
		return system.currentTick < value.expireTick;
	}

	public hitterTicksRemaining(playerId: string): number {
		if (!this._players.has(playerId)) {
			return 0;
		}
		const value = this._hitMap.get(playerId);
		if (!value) {
			return 0;
		}
		return Math.max(0, value.expireTick - system.currentTick);
	}

	public simulateDeath(player: Player): void {
		if (!this._players.has(player)) {
			return;
		}
		this.simulateDeathInternal(player.id, player.name);
	}

	private simulateDeathInternal(playerId: string, playerName: string): void {
		const oldValue = this._hitMap.get(playerId);
		if (oldValue !== undefined) {
			system.clearRun(oldValue.timeoutId);
			this._hitMap.delete(playerId);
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

	private handleDisconnect = (event: PlayerManagerDisconnectEvent): void => {
		this.simulateDeathInternal(event.playerId, event.playerName);
		this.removePlayer(event.playerId);
	};

	private entityHurt = (event: EntityHurtAfterEvent): void => {
		if (
			event.hurtEntity instanceof Player &&
			this._players.has(event.hurtEntity) &&
			event.damageSource.damagingEntity !== undefined &&
			event.damageSource.damagingEntity.id !== event.hurtEntity.id &&
			isEntityValid(event.damageSource.damagingEntity)
		) {
			this.setHitter(event.hurtEntity, event.damageSource.damagingEntity);
		}
	};

	private entityDie = (event: EntityDieAfterEvent): void => {
		if (
			event.deadEntity instanceof Player === false ||
			!this._players.has(event.deadEntity) ||
			!isEntityValid(event.deadEntity)
		) {
			return;
		}
		let lastHitterId: string | undefined;
		const value = this._hitMap.get(event.deadEntity.id);
		if (value !== undefined) {
			if (system.currentTick < value.expireTick) {
				lastHitterId = value.hitterId;
			}
			system.clearRun(value.timeoutId);
			this._hitMap.delete(event.deadEntity.id);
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

	private playerSpawn = (event: PlayerSpawnAfterEvent): void => {
		if (this._players.has(event.player)) {
			this.onRespawn.triggerEvent({ player: event.player });
		}
	};

	public init(): void {
		if (!this._isInitialized) {
			world.afterEvents.entityHurt.subscribe(this.entityHurt);
			world.afterEvents.entityDie.subscribe(this.entityDie);
			world.afterEvents.playerSpawn.subscribe(this.playerSpawn);
			this._players.init();
			this._isInitialized = true;
		}
	}

	public shutdown(): void {
		if (this._isInitialized) {
			this._isInitialized = false;
			world.afterEvents.entityHurt.unsubscribe(this.entityHurt);
			world.afterEvents.entityDie.unsubscribe(this.entityDie);
			world.afterEvents.playerSpawn.unsubscribe(this.playerSpawn);
			this.clearPlayers();
		}
	}

	private static _globalPlayers = new Map<string, KillTracker>();

	public static findPlayer(playerId: string): KillTracker | undefined {
		return KillTracker._globalPlayers.get(playerId);
	}
}
