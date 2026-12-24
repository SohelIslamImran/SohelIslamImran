import * as THREE from "three";
import { ribbonMaterial } from "./landmarks";
import { height } from "./terrain";

const capacity = 9000;
const step = 0.9;
const tickEvery = 4.5;
const lift = 0.09;

export class Trail {
	readonly mesh: THREE.Mesh;
	private readonly start = new Float32Array(capacity * 12);
	private readonly end = new Float32Array(capacity * 12);
	private readonly geometry = new THREE.BufferGeometry();
	private count = 0;
	private last: { x: number; z: number } | null = null;
	private walked = 0;
	private points: number[] = [];

	constructor() {
		const side = new Float32Array(capacity * 4);
		const tip = new Float32Array(capacity * 4);
		const along = new Float32Array(capacity * 4);
		const index = new Uint32Array(capacity * 6);
		for (let k = 0; k < capacity; k++) {
			for (let v = 0; v < 4; v++) {
				side[k * 4 + v] = v % 2 === 0 ? -1 : 1;
				tip[k * 4 + v] = v < 2 ? 0 : 1;
			}
			const o = k * 4;
			index.set([o, o + 1, o + 2, o + 2, o + 1, o + 3], k * 6);
		}
		this.geometry.setAttribute("position", new THREE.BufferAttribute(this.start, 3).setUsage(THREE.DynamicDrawUsage));
		this.geometry.setAttribute("aEnd", new THREE.BufferAttribute(this.end, 3).setUsage(THREE.DynamicDrawUsage));
		this.geometry.setAttribute("aSide", new THREE.BufferAttribute(side, 1));
		this.geometry.setAttribute("aTip", new THREE.BufferAttribute(tip, 1));
		this.geometry.setAttribute("along", new THREE.BufferAttribute(along, 1));
		this.geometry.setIndex(new THREE.BufferAttribute(index, 1));
		this.geometry.setDrawRange(0, 0);
		const material = ribbonMaterial(0xff5a3d, 0.9, 1.1);
		material.uniforms.uProgress!.value = 1;
		this.mesh = new THREE.Mesh(this.geometry, material);
		this.mesh.frustumCulled = false;
		this.mesh.renderOrder = 2;
	}

	private segment(ax: number, ay: number, az: number, bx: number, by: number, bz: number) {
		if (this.count >= capacity) return;
		for (let v = 0; v < 4; v++) {
			const i = (this.count * 4 + v) * 3;
			this.start.set([ax, ay, az], i);
			this.end.set([bx, by, bz], i);
		}
		this.count++;
	}

	add(x: number, z: number) {
		if (!this.last) {
			this.last = { x, z };
			this.points.push(Math.round(x * 10) / 10, Math.round(z * 10) / 10);
			return false;
		}
		const dx = x - this.last.x;
		const dz = z - this.last.z;
		const d = Math.hypot(dx, dz);
		if (d < step) return false;
		if (d > 30) {
			this.last = { x, z };
			this.points.push(Number.NaN, Number.NaN, Math.round(x * 10) / 10, Math.round(z * 10) / 10);
			return false;
		}
		const from = this.last;
		this.segment(from.x, height(from.x, from.z) + lift, from.z, x, height(x, z) + lift, z);
		const before = Math.floor(this.walked / tickEvery);
		this.walked += d;
		if (Math.floor(this.walked / tickEvery) > before) {
			const nx = -dz / d;
			const nz = dx / d;
			const y = height(x, z) + lift;
			this.segment(x - nx * 0.45, y, z - nz * 0.45, x + nx * 0.45, y, z + nz * 0.45);
		}
		this.last = { x, z };
		this.points.push(Math.round(x * 10) / 10, Math.round(z * 10) / 10);
		this.flush();
		return true;
	}

	private flush() {
		this.geometry.setDrawRange(0, this.count * 6);
		this.geometry.attributes.position!.needsUpdate = true;
		this.geometry.attributes.aEnd!.needsUpdate = true;
	}

	clear() {
		this.count = 0;
		this.walked = 0;
		this.last = null;
		this.points = [];
		this.flush();
	}

	serialize() {
		return this.points.slice(-6000).map((n) => (Number.isNaN(n) ? "" : String(n))).join(",");
	}

	restore(text: string) {
		this.clear();
		const values = text.split(",");
		for (let i = 0; i + 1 < values.length; i += 2) {
			if (values[i] === "") {
				this.points.push(Number.NaN, Number.NaN);
				this.last = null;
				continue;
			}
			this.add(Number(values[i]), Number(values[i + 1]));
		}
	}
}
