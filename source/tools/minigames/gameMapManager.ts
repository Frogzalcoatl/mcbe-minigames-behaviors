/** biome-ignore-all lint/style/useNamingConvention: enum style */
import { type Dimension, StructureAnimationMode, type Vector3, world } from "@minecraft/server";
import { bitClear, bitSet, isBitSet } from "../core/bitwiseHelpers";
import type { StructureSchemaManager } from "../world/structureSchemas/manager";
import type { TickingAreaQueue, TickingAreaQueueLoadEvent } from "../world/tickingAreaQueue";
import type { Game } from "./game";

export interface GameMapData {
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

export function gameMapFailureReasonToString(reason: GameMapFailureReason): string {
	switch (reason) {
		case GameMapFailureReason.InvalidDimension:
			return "Invalid Dimension";
		case GameMapFailureReason.InvalidMapIndex:
			return "Invalid Map Index";
		case GameMapFailureReason.TickingAreaLoadError:
			return "Ticking Area Load Error";
		case GameMapFailureReason.AlreadyQueued:
			return "Already Queued";
		default:
			return "Unknown";
	}
}

export interface CleanGameMap<MapData extends GameMapData> {
	readonly index: number;
	readonly map: MapData;
}

export class GameMapManager<MapData extends GameMapData> {
	public onLoadStartFailure: ((reason: GameMapFailureReason) => void) | null;
	public onLoadStartSuccess: ((dimension: Dimension, map: MapData) => void) | null;
	public onLoadCompletion: (() => void) | null;
	public generationSpeedMultiplier: number;
	readonly #game: Game;
	#selectedMapIndex: number;
	readonly #mapList: readonly MapData[];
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
		this.generationSpeedMultiplier = 1;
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

	public get queuedIndices(): SetIterator<number> {
		return this.#queuedIndices.values();
	}

	#getDurationTicks(map: MapData): number {
		let durationTicks = 0;
		const divisor = map.structures.length * 2000 * Math.abs(this.generationSpeedMultiplier);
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
			if (isBitSet(value, index)) {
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

	public mapBounds(map: MapData): { min: Vector3; max: Vector3 } {
		let i = 0;
		let currentStructure = map.structures[i];
		if (currentStructure === undefined) {
			return { max: { x: 0, y: 0, z: 0 }, min: { x: 0, y: 0, z: 0 } };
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
			max: {
				x: maxX + map.pos.x,
				y: maxY + map.pos.y,
				z: maxZ + map.pos.z,
			},
			min: {
				x: minX + map.pos.x,
				y: minY + map.pos.y,
				z: minZ + map.pos.z,
			},
		};
	}

	public mapSize(map: MapData): Vector3 {
		const bounds = this.mapBounds(map);
		return {
			x: bounds.max.x - bounds.min.x,
			y: bounds.max.y - bounds.min.y,
			z: bounds.max.z - bounds.min.z,
		};
	}

	#onCompletion = (index: number): void => {
		this.#setMapClean(index);
		this.#queuedIndices.delete(index);
		if (this.onLoadCompletion !== null) {
			this.onLoadCompletion();
		}
	};

	#onFailure = (index: number): void => {
		this.#queuedIndices.delete(index);
		if (this.onLoadStartFailure !== null) {
			this.onLoadStartFailure(GameMapFailureReason.TickingAreaLoadError);
		}
	};

	#onLoad = (map: MapData, event: TickingAreaQueueLoadEvent, durationTicks: number): void => {
		const dimension = this.#game.dimension;
		if (dimension === undefined) {
			if (this.onLoadStartFailure !== null) {
				this.onLoadStartFailure(GameMapFailureReason.InvalidDimension);
			}
			event.cancel = true;
			return;
		}
		for (const structure of map.structures) {
			this.#structureSchemaManager.load(
				structure.id,
				{
					x: structure.relativePos.x + map.pos.x,
					y: structure.relativePos.y + map.pos.y,
					z: structure.relativePos.z + map.pos.z,
				},
				dimension,
				StructureAnimationMode.Blocks,
				Math.floor(durationTicks / 20),
			);
		}
		if (this.onLoadStartSuccess !== null) {
			this.onLoadStartSuccess(dimension, map);
		}
	};

	public queueMapIndex(index: number): void {
		if (this.#queuedIndices.has(index)) {
			if (this.onLoadStartFailure !== null) {
				this.onLoadStartFailure(GameMapFailureReason.AlreadyQueued);
			}
			return;
		}
		const dimension = this.#game.dimension;
		if (dimension === undefined) {
			if (this.onLoadStartFailure !== null) {
				this.onLoadStartFailure(GameMapFailureReason.InvalidDimension);
			}
			return;
		}
		const map = this.#mapList[index];
		if (map === undefined) {
			if (this.onLoadStartFailure !== null) {
				this.onLoadStartFailure(GameMapFailureReason.InvalidMapIndex);
			}
			return;
		}
		const onCompletion = (): void => {
			this.#onCompletion(index);
		};
		const onFailure = (): void => {
			this.#onFailure(index);
		};
		const durationTicks = this.#getDurationTicks(map);
		const onLoad = (event: TickingAreaQueueLoadEvent): void => {
			this.#onLoad(map, event, durationTicks);
		};
		this.setMapDirty(index);
		this.#queuedIndices.add(index);
		const bounds = this.mapBounds(map);
		this.#tickingAreaQueue.queue(
			{ dimension: dimension, from: bounds.min, to: bounds.max },
			durationTicks,
			{ onCompletion, onFailure, onLoad },
		);
	}

	public queueAllDirtyMaps(): number {
		const dimension = this.#game.dimension;
		if (dimension === undefined) {
			return 0;
		}
		const value = world.getDynamicProperty(this.worldDynamicPropertyId);
		if (value === undefined) {
			return 0;
		}
		if (typeof value !== "number") {
			world.setDynamicProperty(this.worldDynamicPropertyId, undefined);
			return 0;
		}
		let amount = 0;
		for (let i = 0; i < this.#mapList.length; i++) {
			if (isBitSet(value, i)) {
				this.queueMapIndex(i);
				amount++;
			}
		}
		return amount;
	}

	public queueAllMaps(): void {
		const dimension = this.#game.dimension;
		if (dimension === undefined) {
			return;
		}
		for (let i = 0; i < this.#mapList.length; i++) {
			this.queueMapIndex(i);
		}
	}
}
