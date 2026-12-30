import {
	type Entity,
	EntityDamageCause,
	GameMode,
	ItemStack,
	type ItemUseAfterEvent,
	Player,
	system,
	type Vector3,
	world,
} from "@minecraft/server";
import { MinecraftEntityTypes, MinecraftItemTypes } from "@minecraft/vanilla-data";
import { minigames } from "../../config";
import { KillTracker } from "../../tools/combat/killTracker";
import { beamFromEntity } from "../../tools/entities/beam";
import { decrementMainhandItem } from "../../tools/entities/componentUtils";
import { beamParticles } from "../../tools/entities/particles";

const typeId: string = MinecraftItemTypes.EndRod;
const nameTag: string = "§r§bLightning§7 (Use)";
const lightningMap = new Map<string, string>(); // [lightningId, entityId]

function onHit(from: Entity, hitLocation: Vector3, _hitEntity?: Entity): void {
	beamParticles("minecraft:endrod", from.dimension, from.getHeadLocation(), hitLocation, 1);
	const lightning: Entity = from.dimension.spawnEntity(
		MinecraftEntityTypes.LightningBolt,
		hitLocation,
	);
	lightningMap.set(lightning.id, from.id);
	system.runTimeout(() => {
		lightningMap.delete(lightning.id);
	}, 3);
}

world.afterEvents.entityHurt.subscribe((event) => {
	if (
		event.damageSource.cause !== EntityDamageCause.lightning ||
		event.hurtEntity instanceof Player === false
	) {
		return;
	}
	const lightningArr: Entity[] | undefined = event.hurtEntity.dimension.getEntities({
		location: event.hurtEntity.location,
		maxDistance: 5,
		type: MinecraftEntityTypes.LightningBolt,
	});
	if (lightningArr === undefined) {
		return;
	}
	const lightning: Entity | undefined = lightningArr[0];
	if (lightning === undefined) {
		return;
	}
	const throwerId: string | undefined = lightningMap.get(lightning.id);
	if (throwerId === undefined) {
		return;
	}
	const thrower: Entity | undefined = world.getEntity(throwerId);
	if (thrower === undefined || !thrower.isValid || thrower.id === event.hurtEntity.id) {
		return;
	}
	const killTracker = KillTracker.findPlayer(event.hurtEntity.id);
	if (killTracker !== undefined) {
		killTracker.setHitter(event.hurtEntity, thrower);
	}
});

minigames.items.events.registerItemUse(typeId, nameTag, 0, (event: ItemUseAfterEvent): void => {
	if (event.source.getGameMode() !== GameMode.Creative) {
		decrementMainhandItem(event.source);
	}
	beamFromEntity(event.source, 128, onHit);
	event.source.dimension.playSound("cauldron_drip.water.pointed_dripstone", event.source.location);
});

export function itemLightning(): ItemStack {
	const item = new ItemStack(typeId);
	item.nameTag = nameTag;
	return item;
}
