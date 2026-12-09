import { CommandPermissionLevel } from "@minecraft/server";
import { ChatCooldownManager } from "./tools/chatCooldown";
import { DeathLocationTracker } from "./tools/deathLocationTracker";
import { DeathTimeTracker } from "./tools/deathTimeTracker";
import { ItemEventManager } from "./tools/itemEventManager";
import { JavaGoldenApple } from "./tools/javaGoldenApple";
import { KillTracker } from "./tools/killTracker";
import { KitManager } from "./tools/kits/manager";
import { ProjectileTracker } from "./tools/projectileTracker";
import { registerSimulatedPlayerCommands } from "./tools/simulatedPlayers/commands";
import { SimulatedPlayerManager } from "./tools/simulatedPlayers/manager";
import { registerStructureCommands } from "./tools/structureSchemas/commands";
import { StructureSchemaManager } from "./tools/structureSchemas/manager";
import { EliminationManagerAutoRespawn } from "./tools/teams/autoRespawn";
import { TemporaryMountManager } from "./tools/temporaryMountManager";

export interface MinigamesConfig {
	chatCooldownTicks: number;
	combatCooldownTicks: number;
	namespace: string;
}

export class Minigames {
	public readonly namespace: string;

	public readonly structures: StructureSchemaManager;

	public readonly items: ItemEventManager;

	public readonly chat: ChatCooldownManager;

	public readonly killTracker: KillTracker;

	public readonly simulatedPlayers: SimulatedPlayerManager;

	public readonly javaGoldenApple: JavaGoldenApple;

	public readonly deathLocations: DeathLocationTracker;

	public readonly deathTimes: DeathTimeTracker;

	public readonly autoRespawns: EliminationManagerAutoRespawn;

	public readonly kits: KitManager;

	public readonly projectileTracker: ProjectileTracker;

	public readonly mounts: TemporaryMountManager;

	public constructor(config: MinigamesConfig) {
		this.namespace = config.namespace;

		this.structures = new StructureSchemaManager(config.namespace);
		registerStructureCommands(this.structures);

		this.items = new ItemEventManager();

		this.chat = new ChatCooldownManager(config.chatCooldownTicks);

		this.killTracker = new KillTracker(config.combatCooldownTicks);

		this.simulatedPlayers = new SimulatedPlayerManager(this.namespace, true);
		registerSimulatedPlayerCommands(this.simulatedPlayers, CommandPermissionLevel.Admin);

		this.javaGoldenApple = new JavaGoldenApple();

		this.deathLocations = new DeathLocationTracker();

		this.deathTimes = new DeathTimeTracker();

		this.autoRespawns = new EliminationManagerAutoRespawn(this.deathTimes);

		this.kits = new KitManager();

		this.projectileTracker = new ProjectileTracker([]);

		this.mounts = new TemporaryMountManager();
	}

	public init(): void {
		this.items.init();
		this.chat.init();
		this.killTracker.init();
		this.javaGoldenApple.init();
		this.deathLocations.init();
		this.deathTimes.init();
		this.autoRespawns.init();
		this.kits.init();
		this.projectileTracker.init();
		this.mounts.init();
	}

	public shutdown(): void {
		this.items.shutdown();
		this.chat.shutdown();
		this.killTracker.shutdown();
		this.javaGoldenApple.shutdown();
		this.deathLocations.shutdown();
		this.deathTimes.shutdown();
		this.autoRespawns.shutdown(false);
		this.kits.shutdown();
		this.projectileTracker.shutdown();
		this.mounts.shutdown();
	}
}
