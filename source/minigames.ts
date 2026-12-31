import type { CommandPermissionLevel, ItemStack } from "@minecraft/server";
import { DeathLocationTracker } from "./tools/combat/deathLocationTracker";
import { DeathTimeTracker } from "./tools/combat/deathTimeTracker";
import { JavaGoldenApple } from "./tools/combat/javaGoldenApple";
import { KitManager } from "./tools/combat/kitManager";
import { registerSimulatedPlayerCommands } from "./tools/dev/simulatedPlayers/commands";
import { SimulatedPlayerManager } from "./tools/dev/simulatedPlayers/manager";
import { ProjectileTracker } from "./tools/entities/projectileTracker";
import { TemporaryMountManager } from "./tools/entities/temporaryMountManager";
import { ItemEventManager } from "./tools/items/itemEventManager";
import { EliminationManagerAutoRespawn } from "./tools/minigames/teams/autoRespawn";
import { ChatCooldownManager } from "./tools/ui/chatCooldown";
import { CustomDimensionManager } from "./tools/world/customDimensionManager";
import { registerStructureCommands } from "./tools/world/structureSchemas/commands";
import { StructureSchemaManager } from "./tools/world/structureSchemas/manager";
import { TickingAreaQueue } from "./tools/world/tickingAreaQueue";

export interface MinigamesConfig {
	chatCooldownTicks: number;
	commandPermissions: {
		structures: CommandPermissionLevel;
		simulatedPlayers: CommandPermissionLevel;
	};
	debugMode: boolean;
	namespace: string;
}

export class Minigames {
	public readonly namespace: string;

	public readonly structures: StructureSchemaManager;

	public readonly dimensions: CustomDimensionManager;

	public readonly items: {
		readonly events: ItemEventManager;
		readonly cache: Map<string, ItemStack>;
	};

	public readonly tickingAreas: TickingAreaQueue;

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

		this.structures = new StructureSchemaManager();
		registerStructureCommands(
			this.structures,
			config.namespace,
			config.commandPermissions.structures,
		);

		this.dimensions = new CustomDimensionManager(config.namespace);

		this.items = {
			cache: new Map(),
			events: new ItemEventManager(),
		};

		this.tickingAreas = new TickingAreaQueue(config.debugMode);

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
		this.items.events.init();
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
		this.items.events.shutdown();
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
