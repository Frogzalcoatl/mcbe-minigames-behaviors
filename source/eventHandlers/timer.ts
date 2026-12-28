import type { ReadonlyPlayerManager } from "../tools/core/playerManager";
import type { Timer } from "../tools/core/timer";
import { formatTimeSeconds } from "../tools/ui/textFormatting";

export function defaultTimerActions(
	timer: Timer,
	gameDurationSeconds: number,
	players: ReadonlyPlayerManager,
): void {
	// In seconds: 5, 10, 15, 30, 60
	const timestampsTicks = [100, 200, 300, 600, 1200];
	const gameDurationTicks = gameDurationSeconds * 20;
	let index = 0;
	let currentTimestamp = 100;
	let exponent = 0;
	while (currentTimestamp < gameDurationTicks) {
		timer.addAction({
			callback: function callback(timer: Timer): void {
				const message = `§cGame is ending in ${formatTimeSeconds(timer.timestampTicks / 20)}`;
				for (const p of players.getAll()) {
					p.sendMessage(message);
				}
			},
			timestampTicks: currentTimestamp,
		});
		index++;
		const nextTimestamp = timestampsTicks[index % timestampsTicks.length];
		if (nextTimestamp === undefined) {
			return;
		}
		if (index % timestampsTicks.length === 0) {
			exponent++;
		}
		currentTimestamp = nextTimestamp * 60 ** exponent;
	}
}
