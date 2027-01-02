import type { ReadonlyPlayerManager } from "../tools/core/playerManager";
import type { Timer } from "../tools/core/timer";

export function timerActionsGameEndingMessages(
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
	while (currentTimestamp <= gameDurationTicks) {
		timer.addAction({
			callback: function callback(timer: Timer): void {
				const secondsRemaining = (gameDurationTicks - timer.timestampTicks) / 20;
				const minutesRemaining = Math.floor(secondsRemaining / 60);
				let message = "§cGame ending in ";
				if (minutesRemaining > 0) {
					message += `${minutesRemaining} minutes`;
				} else {
					message += `${secondsRemaining} seconds`;
				}
				for (const p of players.getAll()) {
					p.sendMessage(message);
				}
			},
			timestampTicks: gameDurationTicks - currentTimestamp,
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
