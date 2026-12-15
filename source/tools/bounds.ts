import type { Vector3 } from "@minecraft/server";

export class Bounds {
	public from: Vector3;
	public to: Vector3;

	public constructor(x1: number, y1: number, z1: number, x2: number, y2: number, z2: number) {
		this.from = { x: x1, y: y1, z: z1 };
		this.to = { x: x2, y: y2, z: z2 };
	}

	public getMin(): Vector3 {
		return {
			x: Math.min(this.from.x, this.to.x),
			y: Math.min(this.from.y, this.to.y),
			z: Math.min(this.from.z, this.to.z),
		};
	}

	public getMax(): Vector3 {
		return {
			x: Math.min(this.from.x, this.to.x),
			y: Math.min(this.from.y, this.to.y),
			z: Math.min(this.from.z, this.to.z),
		};
	}

	public getCenter(): Vector3 {
		const minX = Math.min(this.from.x, this.to.x);
		const minY = Math.min(this.from.y, this.to.y);
		const minZ = Math.min(this.from.z, this.to.z);
		const maxX = Math.max(this.from.x, this.to.x);
		const maxY = Math.max(this.from.y, this.to.y);
		const maxZ = Math.max(this.from.z, this.to.z);
		return {
			x: (maxX - minX) / 2 + minX,
			y: (maxY - minY) / 2 + minY,
			z: (maxZ - minZ) / 2 + minZ,
		};
	}

	public isInside(location: Vector3): boolean {
		const minX = Math.min(this.from.x, this.to.x);
		const minY = Math.min(this.from.y, this.to.y);
		const minZ = Math.min(this.from.z, this.to.z);
		const maxX = Math.max(this.from.x, this.to.x);
		const maxY = Math.max(this.from.y, this.to.y);
		const maxZ = Math.max(this.from.z, this.to.z);
		return (
			location.x >= minX &&
			location.x <= maxX &&
			location.y >= minY &&
			location.y <= maxY &&
			location.z >= minZ &&
			location.z <= maxZ
		);
	}
}
