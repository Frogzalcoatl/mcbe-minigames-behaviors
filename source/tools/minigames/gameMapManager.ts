/** biome-ignore-all lint/style/useNamingConvention: enum style */
import { type Dimension, StructureAnimationMode, type Vector3, world } from "@minecraft/server";
import { bitClear, bitSet, bitTest } from "../core/bitwiseHelpers";
import type { StructureSchemaManager } from "../world/structureSchemas/manager";
import type { TickingAreaQueue, TickingAreaQueueLoadEvent } from "../world/tickingAreaQueue";
import type { Game } from "./game";

export interface GameMapData {
	readonly builders: string[];
	readonly name: string;
	readonly pos: Vector3;
	readonly structures: { id: string; relativePos: Vector3 }[];
}

// biome-ignore assist/source/useSortedKeys: enum style
export const GameMapFailureReason = {
	InvalidDimension: 0,
	InvalidMapIndex: 1,
	TickingAreaLoadError: 2,
	AlreadyQueued: 3,
} as const;
export type GameMapFailureReason = (typeof GameMapFailureReason)[keyof typeof GameMapFailureReason];

export interface CleanGameMap<MapData extends GameMapData> {
	readonly index: number;
	readonly map: MapData;
}

export class GameMapManager<MapData extends GameMapData> {
	public onLoadStartFailure: ((reason: GameMapFailureReason) => void) | null;
	public onLoadStartSuccess: ((dimension: Dimension, map: MapData) => void) | null;
	public onLoadCompletion: (() => void) | null;
	#game: Game;
	#selectedMapIndex: number;
	#mapList: readonly MapData[];
	readonly #queuedIndices: Set<number>;
	readonly #tickingAreaQueue: TickingAreaQueue;
	readonly #structureSchemaManager: StructureSchemaManager;

	public constructor(
		game: Game,
		mapList: readonly MapData[],
		tickingAreaQueue: TickingAreaQueue,
		structureSchemaManager: StructureSchemaManager,
	) {
		this.onLoadStartFailure = null;
		this.onLoadStartSuccess = null;
		this.onLoadCompletion = null;
		this.#game = game;
		this.#selectedMapIndex = 0;
		this.#mapList = mapList;
		this.#queuedIndices = new Set();
		this.#tickingAreaQueue = tickingAreaQueue;
		this.#structureSchemaManager = structureSchemaManager;
	}

	public get game(): Game {
		return this.#game;
	}

	public get selectedMapIndex(): number {
		return this.#selectedMapIndex;
	}

	public get selectedMap(): MapData | undefined {
		return this.#mapList[this.#selectedMapIndex];
	}

	public get worldDynamicPropertyId(): string {
		return `frogzalcoatl:maps_dirty_${this.#game.id}`;
	}

	#getDurationTicks(map: MapData): number {
		let durationTicks = 0;
		const divisor = map.structures.length * 1000;
		for (const structure of map.structures) {
			const sizeVector = this.#structureSchemaManager.getSize(structure.id);
			const size = sizeVector.x * sizeVector.y * sizeVector.z;
			durationTicks = Math.max(durationTicks, Math.round(size / divisor));
		}
		return durationTicks;
	}

	#setMapClean(index: number): void {
		const propertyId = this.worldDynamicPropertyId;
		let value = world.getDynamicProperty(propertyId);
		if (typeof value !== "number") {
			value = 0;
		}
		value = bitClear(value, index);
		world.setDynamicProperty(propertyId, value);
	}

	public setMapDirty(index: number): void {
		const propertyId = this.worldDynamicPropertyId;
		let value = world.getDynamicProperty(propertyId);
		if (typeof value !== "number") {
			value = 0;
		}
		value = bitSet(value, index);
		world.setDynamicProperty(propertyId, value);
	}

	public getAllMaps(): readonly MapData[] {
		return this.#mapList;
	}

	public getCleanMaps(): readonly CleanGameMap<MapData>[] {
		const propertyId = this.worldDynamicPropertyId;
		const value = world.getDynamicProperty(propertyId);
		if (typeof value !== "number" || value === 0) {
			world.setDynamicProperty(propertyId, undefined);
			return this.#mapList.map((v, i) => {
				return { index: i, map: v };
			});
		}
		const maps: CleanGameMap<MapData>[] = [];
		for (let index = 0; index < this.#mapList.length; index++) {
			if (bitTest(value, index)) {
				continue;
			}
			const map = this.#mapList[index];
			if (map === undefined) {
				continue;
			}
			maps.push({ index, map });
		}
		return maps;
	}

	public mapSize(map: MapData): Vector3 {
		let i = 0;
		let currentStructure = map.structures[i];
		if (currentStructure === undefined) {
			return { x: 0, y: 0, z: 0 };
		}
		let minX = currentStructure.relativePos.x;
		let minY = currentStructure.relativePos.y;
		let minZ = currentStructure.relativePos.z;
		let maxX = minX;
		let maxY = minY;
		let maxZ = minZ;
		while (currentStructure !== undefined) {
			const size = this.#structureSchemaManager.getSize(currentStructure.id);
			minX = Math.min(minX, currentStructure.relativePos.x);
			minY = Math.min(minY, currentStructure.relativePos.y);
			minZ = Math.min(minZ, currentStructure.relativePos.z);
			maxX = Math.max(maxX, currentStructure.relativePos.x + size.x);
			maxY = Math.max(maxY, currentStructure.relativePos.y + size.y);
			maxZ = Math.max(maxZ, currentStructure.relativePos.z + size.z);
			i++;
			currentStructure = map.structures[i];
		}
		return {
			x: maxX - minX,
			y: maxY - minY,
			z: maxZ - minZ,
		};
	}

	public queueMapIndex(index: number): boolean {
		if (this.#queuedIndices.has(index)) {
			if (this.onLoadStartFailure !== null) {
				this.onLoadStartFailure(GameMapFailureReason.AlreadyQueued);
			}
			return false;
		}
		const dimension = this.#game.dimension;
		if (dimension === undefined) {
			if (this.onLoadStartFailure !== null) {
				this.onLoadStartFailure(GameMapFailureReason.InvalidDimension);
			}
			return false;
		}
		const map = this.#mapList[index];
		if (map === undefined) {
			if (this.onLoadStartFailure !== null) {
				this.onLoadStartFailure(GameMapFailureReason.InvalidMapIndex);
			}
			return false;
		}
		const to = this.mapSize(map);
		to.x += map.pos.x;
		to.y += map.pos.y;
		to.z += map.pos.z;
		this.setMapDirty(index);
		this.#queuedIndices.add(index);
		const onCompletion = (): void => {
			this.#setMapClean(index);
			this.#queuedIndices.delete(index);
			if (this.onLoadCompletion !== null) {
				this.onLoadCompletion();
			}
		};
		const onFailure = (): void => {
			this.#queuedIndices.delete(index);
			if (this.onLoadStartFailure !== null) {
				this.onLoadStartFailure(GameMapFailureReason.TickingAreaLoadError);
			}
		};
		const onLoad = (event: TickingAreaQueueLoadEvent): void => {
			const dimension = this.#game.dimension;
			if (dimension === undefined) {
				if (this.onLoadStartFailure !== null) {
					this.onLoadStartFailure(GameMapFailureReason.InvalidDimension);
				}
				event.cancel = true;
				return;
			}
			const durationTicks = this.#getDurationTicks(map);
			for (const structure of map.structures) {
				this.#structureSchemaManager.load(
					structure.id,
					structure.relativePos,
					dimension,
					StructureAnimationMode.Blocks,
					durationTicks,
				);
			}
			if (this.onLoadStartSuccess !== null) {
				this.onLoadStartSuccess(dimension, map);
			}
		};
		return this.#tickingAreaQueue.queue(
			{ dimension: dimension, from: map.pos, to },
			this.#getDurationTicks(map),
			{ onCompletion, onFailure, onLoad },
		);
	}

	public queueAllDirtyMaps(): void {
		const dimension = this.#game.dimension;
		if (dimension === undefined) {
			return;
		}
		const value = world.getDynamicProperty(this.worldDynamicPropertyId);
		if (value === undefined) {
			return;
		}
		if (typeof value !== "number") {
			world.setDynamicProperty(this.worldDynamicPropertyId, undefined);
			return;
		}
		for (let i = 0; i < this.#mapList.length; i++) {
			if (bitTest(value, i)) {
				this.queueMapIndex(i);
			}
		}
	}
}
