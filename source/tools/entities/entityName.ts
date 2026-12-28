import { type Entity, Player } from "@minecraft/server";

export function getEntityName(entity: Entity): string {
	if (entity.nameTag.length > 0) {
		return entity.nameTag;
	} else if (entity instanceof Player) {
		return entity.name;
	} else {
		return entity.typeId;
	}
}
