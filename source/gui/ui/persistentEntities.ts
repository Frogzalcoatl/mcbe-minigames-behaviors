import type { Player } from "@minecraft/server";
import { ActionFormData } from "@minecraft/server-ui";
import { PersistentEntity } from "../../tools/entities/persistent/persistentEntity";
import { showFormSafeAction } from "../../tools/ui/showFormSafe";

export async function uiPersistentEntities(
	viewer: Player,
	onClose?: (player: Player) => void,
): Promise<void> {
	const form = new ActionFormData();
	form.title("§0Persistent Entities");
	let body = "";
	for (const e of PersistentEntity.getAll()) {
		body += `\n§r${e.uniqueId ?? "UnknownId"}`;
	}
	body = body.slice(1, body.length);
	form.body(body);
	await showFormSafeAction(form, viewer);
	if (viewer.isValid && onClose !== undefined) {
		onClose(viewer);
	}
}
