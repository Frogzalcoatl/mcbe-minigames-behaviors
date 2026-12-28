export function formatTimeSeconds(seconds: number): string {
	seconds = Math.max(0, Math.floor(seconds));
	const hours: number = Math.floor(seconds / 3600);
	const remainingMinutes: number = Math.floor(seconds / 60) % 60;
	const remainingSeconds: number = seconds % 60;
	let output = "";
	if (hours > 0) {
		output += `${hours < 10 ? "0" : ""}${hours}:`;
	}
	output += `${remainingMinutes < 10 ? "0" : ""}${remainingMinutes}:`;
	output += `${remainingSeconds < 10 ? "0" : ""}${remainingSeconds}`;
	return output;
}
