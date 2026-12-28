import {
	EntityComponentTypes,
	type EntityHealthComponent,
	GameMode,
	type Player,
} from "@minecraft/server";
import { MinecraftEffectTypes } from "@minecraft/vanilla-data";
import {
	clearEntityEffects,
	clearEntityEquippable,
	clearEntityInventory,
	MAX_EFFECT_DURATION,
} from "../entities/componentUtils";

// Sets up player to join hub (weakness, adventure mode, clear items, etc)
export function spawnSetupForHub(player: Player): void {
	spawnSetupForPvp(player);
	clearEntityInventory(player);
	clearEntityEquippable(player);
	player.addEffect(MinecraftEffectTypes.Weakness, MAX_EFFECT_DURATION, {
		amplifier: 255,
		showParticles: false,
	});
	player.addEffect(MinecraftEffectTypes.FireResistance, MAX_EFFECT_DURATION, {
		amplifier: 255,
		showParticles: false,
	});
	player.addEffect(MinecraftEffectTypes.WaterBreathing, MAX_EFFECT_DURATION, {
		amplifier: 255,
		showParticles: false,
	});
	player.addEffect(MinecraftEffectTypes.Resistance, MAX_EFFECT_DURATION, {
		amplifier: 255,
		showParticles: false,
	});
	player.setGameMode(GameMode.Adventure);
}

export function spawnSetupForPvp(player: Player): void {
	player.extinguishFire();
	clearEntityEffects(player);
	player.addEffect(MinecraftEffectTypes.Saturation, MAX_EFFECT_DURATION, {
		amplifier: 255,
		showParticles: false,
	});
	const health: EntityHealthComponent | undefined = player.getComponent(
		EntityComponentTypes.Health,
	);
	if (health !== undefined) {
		health.resetToMaxValue();
	}
}
