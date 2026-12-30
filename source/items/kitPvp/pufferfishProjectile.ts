import {
	type Dimension,
	type Entity,
	GameMode,
	ItemStack,
	type ItemUseAfterEvent,
	Player,
	system,
	type Vector3,
	world,
} from "@minecraft/server";
import {
	MinecraftEffectTypes,
	MinecraftEntityTypes,
	MinecraftItemTypes,
} from "@minecraft/vanilla-data";
import { minigames } from "../../config";
import { KillTracker } from "../../tools/combat/killTracker";
import { decrementMainhandItem } from "../../tools/entities/componentUtils";
import { spreadParticles } from "../../tools/entities/particles";

const typeId: string = MinecraftItemTypes.Pufferfish;
const nameTag: string = "§r§aPufferfish§7 (Use)";

// Despawn pufferfish after this duration of time
const maxTicks: number = 20 * 10;
const PROPERTY_ID: string = "frogzalcoatl:pufferfish_projectile";

function despawnEffects(pos: Vector3, dimension: Dimension): void {
	dimension.playSound("random.fizz", pos);
	pos.y += 0.5;
	spreadParticles("minecraft:dust_plume", dimension, pos, 3, 0.5, 40);
	spreadParticles("minecraft:water_splash_particle_manual", dimension, pos, 1, 0.25, 10);
}

function applyPoisonToEntities(thrower: Entity, pufferfish: Entity, maxDistance: number): void {
	const hitEntities: Entity[] = pufferfish.dimension.getEntities({
		location: pufferfish.location,
		maxDistance: maxDistance,
	});
	for (const entity of hitEntities) {
		if (entity.id === thrower.id || entity.typeId === MinecraftEntityTypes.Pufferfish) {
			continue;
		}
		entity.addEffect(MinecraftEffectTypes.Poison, 20 * 10, { amplifier: 4 });
		if (entity instanceof Player) {
			const killTracker = KillTracker.findPlayer(entity.id);
			if (killTracker !== undefined) {
				killTracker.setHitter(entity, thrower);
			}
		}
	}
}

world.afterEvents.entityLoad.subscribe((event) => {
	if (event.entity.isValid && event.entity.getDynamicProperty(PROPERTY_ID) !== undefined) {
		event.entity.remove();
	}
});

minigames.items.events.registerItemUse(typeId, nameTag, 0, (event: ItemUseAfterEvent): void => {
	if (event.source.getGameMode() !== GameMode.Creative) {
		decrementMainhandItem(event.source);
	}
	event.source.dimension.playSound("cauldron_drip.water.pointed_dripstone", event.source.location);
	pufferfishProjectile(event.source, 2, 0.25);
});

export function pufferfishProjectile(
	thrower: Entity,
	horizontalVelocity: number,
	verticalVelocity: number,
): void {
	const viewDirection: Vector3 = thrower.getViewDirection();
	const headLocation: Vector3 = thrower.getHeadLocation();
	const pufferfish: Entity = thrower.dimension.spawnEntity(
		MinecraftEntityTypes.Pufferfish,
		headLocation,
	);
	pufferfish.setDynamicProperty(PROPERTY_ID, true);
	pufferfish.applyKnockback(
		{
			x: viewDirection.x * horizontalVelocity,
			z: viewDirection.z * horizontalVelocity,
		},
		viewDirection.y * verticalVelocity,
	);
	let tickCount = 0;
	const intervalId: number = system.runInterval(() => {
		if (!pufferfish.isValid) {
			system.clearRun(intervalId);
			return;
		}
		applyPoisonToEntities(thrower, pufferfish, 2);
		if (tickCount > maxTicks || (pufferfish.isOnGround && tickCount !== 0)) {
			system.clearRun(intervalId);
			applyPoisonToEntities(thrower, pufferfish, 3);
			despawnEffects(pufferfish.location, pufferfish.dimension);
			pufferfish.remove();
			return;
		}
		tickCount++;
	});
}

export function itemPufferfishProjectile(): ItemStack {
	const item = new ItemStack(typeId);
	item.nameTag = nameTag;
	return item;
}
