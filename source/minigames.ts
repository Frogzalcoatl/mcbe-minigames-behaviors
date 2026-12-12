import type { CommandPermissionLevel } from "@minecraft/server";
import { ChatCooldownManager } from "./tools/chatCooldown";
import { CustomDimensionManager } from "./tools/customDimensionManager";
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
	commandPermissions: {
		structures: CommandPermissionLevel;
		simulatedPlayers: CommandPermissionLevel;
	};
	namespace: string;
}

export class Minigames {
	public readonly namespace: string;

	public readonly structures: StructureSchemaManager;

	public readonly dimensions: CustomDimensionManager;

	public readonly killTracker: KillTracker;

	public readonly items: ItemEventManager;

	public readonly chat: ChatCooldownManager;

	public readonly simulatedPlayers: SimulatedPlayerManager;

	public readonly javaGoldenApple: JavaGoldenApple;

	public readonly deathLocations: DeathLocationTracker;

	public readonly deathTimes: DeathTimeTracker;

	public readonly autoRespawns: EliminationManagerAutoRespawn;

	public readonly kits: KitManager;

	public readonly projectileTracker: ProjectileTracker;

	public readonly temporaryMounts: TemporaryMountManager;

	public constructor(config: MinigamesConfig) {
		this.namespace = config.namespace;

		this.structures = new StructureSchemaManager(config.namespace);
		registerStructureCommands(this.structures, config.commandPermissions.structures);

		this.dimensions = new CustomDimensionManager(config.namespace);

		this.killTracker = new KillTracker(config.combatCooldownTicks);

		this.items = new ItemEventManager();

		this.chat = new ChatCooldownManager(config.chatCooldownTicks);

		this.simulatedPlayers = new SimulatedPlayerManager(this.namespace, true);
		registerSimulatedPlayerCommands(
			this.simulatedPlayers,
			config.commandPermissions.simulatedPlayers,
		);

		this.javaGoldenApple = new JavaGoldenApple();

		this.deathLocations = new DeathLocationTracker();

		this.deathTimes = new DeathTimeTracker();

		this.autoRespawns = new EliminationManagerAutoRespawn(this.deathTimes);

		this.kits = new KitManager();

		this.projectileTracker = new ProjectileTracker([]);

		this.temporaryMounts = new TemporaryMountManager();
	}

	public init(): void {
		this.dimensions.init();
		this.killTracker.init();
		this.items.init();
		this.chat.init();
		this.javaGoldenApple.init();
		this.deathLocations.init();
		this.deathTimes.init();
		this.autoRespawns.init();
		this.kits.init();
		this.projectileTracker.init();
		this.temporaryMounts.init();
	}

	public shutdown(): void {
		// No shutdown method on this.dimensions
		this.killTracker.shutdown();
		this.items.shutdown();
		this.chat.shutdown();
		this.javaGoldenApple.shutdown();
		this.deathLocations.shutdown();
		this.deathTimes.shutdown();
		this.autoRespawns.shutdown(false);
		this.kits.shutdown();
		this.projectileTracker.shutdown();
		this.temporaryMounts.shutdown();
	}
}
