import * as THREE from "three";
import { places, type Place } from "./content";
import { fogChunk, glowTexture } from "./shared";
import { height, riverZ, strataInfo, strataRing, terrainUniforms } from "./terrain";

type V = [number, number, number];

class Sketch {
	readonly points: number[] = [];

	seg(a: V, b: V) {
		this.points.push(...a, ...b);
	}

	poly(list: V[], closed = false) {
		for (let i = 0; i < list.length - 1; i++) this.seg(list[i]!, list[i + 1]!);
		if (closed && list.length > 2) this.seg(list[list.length - 1]!, list[0]!);
	}

	box(c: V, s: V) {
		const [x, y, z] = c;
		const [w, h, d] = [s[0] / 2, s[1] / 2, s[2] / 2];
		const p = (i: number, j: number, k: number): V => [x + i * w, y + j * h, z + k * d];
		for (const j of [-1, 1]) this.poly([p(-1, j, -1), p(1, j, -1), p(1, j, 1), p(-1, j, 1)], true);
		for (const i of [-1, 1]) for (const k of [-1, 1]) this.seg(p(i, -1, k), p(i, 1, k));
	}

	circle(c: V, r: number, n = 64) {
		const list: V[] = [];
		for (let i = 0; i < n; i++) {
			const a = (i / n) * Math.PI * 2;
			list.push([c[0] + Math.cos(a) * r, c[1], c[2] + Math.sin(a) * r]);
		}
		this.poly(list, true);
	}

	draped(c: V, r: number, lift: number, n = 96) {
		const list: V[] = [];
		for (let i = 0; i < n; i++) {
			const a = (i / n) * Math.PI * 2;
			const x = c[0] + Math.cos(a) * r;
			const z = c[2] + Math.sin(a) * r;
			list.push([x, height(x, z) + lift, z]);
		}
		this.poly(list, true);
	}

	tower(base: V, w0: number, w1: number, h: number, levels: number) {
		const corner = (t: number, i: number, k: number): V => {
			const w = (w0 + (w1 - w0) * t) / 2;
			return [base[0] + i * w, base[1] + t * h, base[2] + k * w];
		};
		const corners: [number, number][] = [
			[-1, -1],
			[1, -1],
			[1, 1],
			[-1, 1],
		];
		for (const [i, k] of corners) this.seg(corner(0, i, k), corner(1, i, k));
		for (let l = 0; l <= levels; l++) {
			const t = l / levels;
			this.poly(corners.map(([i, k]) => corner(t, i, k)), true);
			if (l < levels) {
				const u = (l + 1) / levels;
				for (let c = 0; c < 4; c++) {
					const [i, k] = corners[c]!;
					const [i2, k2] = corners[(c + 1) % 4]!;
					this.seg(corner(t, i, k), corner(u, i2, k2));
				}
			}
		}
	}

	build(color: THREE.ColorRepresentation, opacity = 1) {
		const geometry = new THREE.BufferGeometry();
		const position = new Float32Array(this.points);
		geometry.setAttribute("position", new THREE.BufferAttribute(position, 3));
		let min = Infinity;
		let max = -Infinity;
		for (let i = 1; i < position.length; i += 3) {
			min = Math.min(min, position[i]!);
			max = Math.max(max, position[i]!);
		}
		const along = new Float32Array(position.length / 3);
		for (let i = 0; i < along.length; i++) along[i] = (position[i * 3 + 1]! - min) / Math.max(0.001, max - min);
		geometry.setAttribute("along", new THREE.BufferAttribute(along, 1));
		const material = new THREE.ShaderMaterial({
			uniforms: {
				...terrainUniforms,
				uProgress: { value: 0 },
				uColor: { value: new THREE.Color(color) },
				uOpacity: { value: opacity },
			},
			transparent: true,
			depthWrite: false,
			vertexShader: `
				attribute float along;
				varying float vAlong;
				varying vec3 vPos;
				void main() {
					vAlong = along;
					vPos = position;
					gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
				}
			`,
			fragmentShader: `
				uniform float uProgress;
				uniform vec3 uColor;
				uniform float uOpacity;
				varying float vAlong;
				varying vec3 vPos;
				${fogChunk}
				void main() {
					float p = uProgress * 1.15;
					if (vAlong > p) discard;
					float lead = smoothstep(p - 0.08, p, vAlong) * step(uProgress, 0.999);
					vec3 col = uColor * (1.0 + lead * 2.0);
					gl_FragColor = vec4(applyFog(col, vPos), uOpacity);
				}
			`,
		});
		return new THREE.LineSegments(geometry, material);
	}
}

const ink = 0xd4ebe4;
const signal = 0xff5a3d;
const cool = 0xbfe3ff;
const warm = 0xffc98a;

let glowMap: THREE.Texture | null = null;
function glow(color: THREE.ColorRepresentation, size: number, opacity = 1) {
	glowMap ??= new THREE.CanvasTexture(glowTexture());
	const sprite = new THREE.Sprite(
		new THREE.SpriteMaterial({
			map: glowMap,
			color,
			opacity,
			transparent: true,
			depthWrite: false,
			blending: THREE.AdditiveBlending,
		}),
	);
	sprite.scale.setScalar(size);
	return sprite;
}

function pointsMaterial(color: THREE.ColorRepresentation, size: number) {
	return new THREE.ShaderMaterial({
		uniforms: {
			...terrainUniforms,
			uColor: { value: new THREE.Color(color) },
			uSize: { value: size },
			uProgress: { value: 0 },
			uPixel: { value: 1 },
		},
		transparent: true,
		depthWrite: false,
		blending: THREE.AdditiveBlending,
		vertexShader: `
			attribute float seed;
			uniform float uSize;
			uniform float uPixel;
			varying float vSeed;
			varying vec3 vPos;
			void main() {
				vSeed = seed;
				vPos = position;
				vec4 mv = viewMatrix * vec4(position, 1.0);
				gl_PointSize = uSize * uPixel * 260.0 / -mv.z;
				gl_Position = projectionMatrix * mv;
			}
		`,
		fragmentShader: `
			uniform vec3 uColor;
			uniform float uProgress;
			uniform float uTime;
			varying float vSeed;
			varying vec3 vPos;
			${fogChunk}
			void main() {
				if (vSeed > uProgress) discard;
				float d = length(gl_PointCoord - 0.5) * 2.0;
				float a = smoothstep(1.0, 0.0, d);
				a = a * a * (0.75 + 0.25 * sin(uTime * 2.0 + vSeed * 40.0));
				vec3 col = applyFog(uColor * a * 1.4, vPos) * a;
				gl_FragColor = vec4(col, a);
			}
		`,
	});
}

export type Landmark = {
	place: Place;
	group: THREE.Group;
	reveal: THREE.ShaderMaterial[];
	progress: number;
	discovered: boolean;
	flag: THREE.Sprite;
	update: (t: number, dt: number, near: number) => void;
};

const ground = (p: Place, dx = 0, dz = 0) => height(p.x + dx, p.z + dz);

function origin(p: Place, s: Sketch, g: THREE.Group, cool: THREE.Sprite[]) {
	const y = ground(p);
	s.box([p.x, y + 0.25, p.z], [2.6, 0.5, 1.8]);
	const phone = new Sketch();
	const w = 0.36;
	const h = 0.72;
	const cx = p.x;
	const cy = y + 0.5 + h + 0.05;
	phone.poly(
		[
			[cx - w, cy - h, p.z],
			[cx + w, cy - h, p.z],
			[cx + w, cy + h, p.z],
			[cx - w, cy + h, p.z],
		],
		true,
	);
	s.points.push(...phone.points);
	const screen = new THREE.Mesh(
		new THREE.PlaneGeometry(w * 1.8, h * 1.85),
		new THREE.MeshBasicMaterial({ color: 0xcfeaff, transparent: true, opacity: 0 }),
	);
	screen.position.set(cx, cy, p.z + 0.01);
	g.add(screen);
	const halo = glow(0x9fd2ff, 7, 0);
	halo.position.set(cx, cy, p.z + 0.2);
	g.add(halo);
	cool.push(halo);
	for (let i = 0; i < 9; i++) {
		const a = (i / 9) * Math.PI * 2 + 0.3;
		const x = p.x + Math.cos(a) * 6.5;
		const z = p.z + Math.sin(a) * 6.5;
		const b = height(x, z);
		s.seg([x, b, z], [x, b + 1.4, z]);
		s.poly([
			[x, b + 1.4, z],
			[x + 0.45, b + 1.22, z],
			[x, b + 1.05, z],
		]);
	}
	return (progress: number) => {
		(screen.material as THREE.MeshBasicMaterial).opacity = 0.25 + progress * 0.65;
		halo.material.opacity = 0.35 + progress * 0.65;
	};
}

function machine(p: Place, s: Sketch, g: THREE.Group) {
	const y = ground(p);
	const top = y + 1.5;
	s.box([p.x, top, p.z], [3.2, 0.12, 1.5]);
	for (const i of [-1, 1]) for (const k of [-1, 1]) s.seg([p.x + i * 1.5, y, p.z + k * 0.65], [p.x + i * 1.5, top, p.z + k * 0.65]);
	s.box([p.x - 0.2, top + 0.7, p.z - 0.25], [1.5, 1.05, 0.9]);
	s.box([p.x - 0.2, top + 0.08, p.z - 0.25], [0.5, 0.1, 0.4]);
	s.box([p.x + 1.9, y + 0.7, p.z], [0.55, 1.4, 1.3]);
	s.box([p.x + 0.4, top + 0.08, p.z + 0.35], [1.2, 0.05, 0.4]);
	const screen = new THREE.Mesh(
		new THREE.PlaneGeometry(1.25, 0.8),
		new THREE.MeshBasicMaterial({ color: 0xbfe0ff, transparent: true, opacity: 0 }),
	);
	screen.position.set(p.x - 0.2, top + 0.72, p.z + 0.21);
	g.add(screen);
	const halo = glow(0x8cc8ff, 6, 0);
	halo.position.copy(screen.position).add(new THREE.Vector3(0, 0, 0.6));
	g.add(halo);
	return (progress: number, t: number) => {
		const flicker = 0.85 + 0.15 * Math.sin(t * 9) * Math.sin(t * 2.3);
		(screen.material as THREE.MeshBasicMaterial).opacity = progress * 0.8 * flicker;
		halo.material.opacity = progress * 0.8;
	};
}

function lanterns(p: Place, _s: Sketch, g: THREE.Group, strings: Sketch) {
	const count = 96;
	const pos = new Float32Array(count * 3);
	const seed = new Float32Array(count);
	const base = new Float32Array(count * 3);
	const clusters = [
		[0, 0],
		[-8, 5],
		[7, -6],
		[-4, -9],
		[9, 7],
	];
	for (let i = 0; i < count; i++) {
		const [cx, cz] = clusters[i % clusters.length]!;
		const a = Math.random() * Math.PI * 2;
		const r = Math.sqrt(Math.random()) * 4.2;
		const x = p.x + cx! + Math.cos(a) * r;
		const z = p.z + cz! + Math.sin(a) * r;
		const y = height(x, z) + 2.2 + Math.random() * 3.2;
		base.set([x, y, z], i * 3);
		pos.set([x, y, z], i * 3);
		seed[i] = (i + 0.5) / count;
		if (i % 2 === 0) strings.seg([x, height(x, z), z], [x, y - 0.25, z]);
	}
	const geometry = new THREE.BufferGeometry();
	geometry.setAttribute("position", new THREE.BufferAttribute(pos, 3));
	geometry.setAttribute("seed", new THREE.BufferAttribute(seed, 1));
	const material = pointsMaterial(warm, 1.7);
	const points = new THREE.Points(geometry, material);
	points.frustumCulled = false;
	g.add(points);
	const halo = glow(warm, 30, 0);
	halo.position.set(p.x, ground(p) + 4, p.z);
	g.add(halo);
	return { material, update: (progress: number, t: number, still: boolean) => {
		material.uniforms.uProgress!.value = progress;
		halo.material.opacity = progress * 0.22;
		if (still) return;
		for (let i = 0; i < count; i++) {
			pos[i * 3 + 1] = base[i * 3 + 1]! + Math.sin(t * 0.8 + i * 1.7) * 0.25;
			pos[i * 3] = base[i * 3]! + Math.sin(t * 0.5 + i) * 0.12;
		}
		geometry.attributes.position!.needsUpdate = true;
	} };
}

function bridgeCurve(p: Place) {
	const zr = riverZ(p.x);
	const a = new THREE.Vector3(p.x, height(p.x, zr + 11) + 0.3, zr + 11);
	const b = new THREE.Vector3(p.x, height(p.x, zr - 11) + 0.3, zr - 11);
	const mid = a.clone().lerp(b, 0.5);
	mid.y = Math.max(a.y, b.y) + 2.2;
	return new THREE.QuadraticBezierCurve3(a, mid, b);
}

function shores(p: Place, s: Sketch, g: THREE.Group) {
	const curve = bridgeCurve(p);
	const steps = 40;
	const deck: V[][] = [[], []];
	for (let i = 0; i <= steps; i++) {
		const c = curve.getPoint(i / steps);
		deck[0]!.push([c.x - 1.1, c.y, c.z]);
		deck[1]!.push([c.x + 1.1, c.y, c.z]);
		if (i % 2 === 0) s.seg([c.x - 1.1, c.y, c.z], [c.x + 1.1, c.y, c.z]);
	}
	s.poly(deck[0]!);
	s.poly(deck[1]!);
	const ends = [curve.getPoint(0.06), curve.getPoint(0.94)];
	const tops: V[] = [];
	for (const e of ends) {
		for (const side of [-1.3, 1.3]) {
			const base: V = [e.x + side, e.y, e.z];
			const top: V = [e.x + side, e.y + 6.5, e.z];
			s.seg(base, top);
			tops.push(top);
		}
		s.seg([e.x - 1.3, e.y + 6.5, e.z], [e.x + 1.3, e.y + 6.5, e.z]);
		s.seg([e.x - 1.3, e.y + 5, e.z], [e.x + 1.3, e.y + 5, e.z]);
	}
	for (const side of [0, 1]) {
		const t0 = new THREE.Vector3(...tops[side]!);
		const t1 = new THREE.Vector3(...tops[side + 2]!);
		const cable: V[] = [];
		for (let i = 0; i <= 30; i++) {
			const u = i / 30;
			const q = t0.clone().lerp(t1, u);
			const d = curve.getPoint(0.06 + u * 0.88);
			q.y = Math.max(d.y + 0.6, q.y - Math.sin(u * Math.PI) * 4.2);
			cable.push([q.x, q.y, q.z]);
			if (i % 3 === 0 && i > 0 && i < 30) s.seg([q.x, q.y, q.z], [q.x, d.y, q.z]);
		}
		s.poly(cable);
	}
	const sides = [
		{ z: riverZ(p.x) + 22, label: "android" },
		{ z: riverZ(p.x) - 22, label: "ios" },
	];
	for (const side of sides) {
		const x = p.x + 7;
		s.tower([x, height(x, side.z), side.z], 1.6, 0.5, 9, 5);
	}
	const count = 18;
	const pos = new Float32Array(count * 3);
	const seed = new Float32Array(count).fill(0.5);
	const geometry = new THREE.BufferGeometry();
	geometry.setAttribute("position", new THREE.BufferAttribute(pos, 3));
	geometry.setAttribute("seed", new THREE.BufferAttribute(seed, 1));
	const material = pointsMaterial(0x9ff0d0, 0.9);
	const points = new THREE.Points(geometry, material);
	points.frustumCulled = false;
	g.add(points);
	return {
		material,
		update: (progress: number, t: number) => {
			material.uniforms.uProgress!.value = progress > 0.98 ? 1 : 0;
			for (let i = 0; i < count; i++) {
				const dir = i % 2 === 0 ? 1 : -1;
				let u = (t * 0.07 + i / count) % 1;
				if (dir < 0) u = 1 - u;
				const c = curve.getPoint(u);
				pos.set([c.x + (dir > 0 ? -0.45 : 0.45), c.y + 0.35, c.z], i * 3);
			}
			geometry.attributes.position!.needsUpdate = true;
		},
		sides: sides.map((side) => ({ label: side.label, x: p.x + 7, z: side.z })),
	};
}

function strataSketch(p: Place, s: Sketch, g: THREE.Group) {
	for (let level = 0; level < strataInfo.levels; level++) {
		const ring = strataRing(level);
		s.circle([ring.x, ring.y + 0.06, ring.z], ring.r - 1.1, 120);
	}
	const floor = strataRing(strataInfo.levels);
	const core: V = [p.x, floor.y, p.z];
	s.seg(core, [p.x, 9, p.z]);
	s.circle([p.x, floor.y + 0.05, p.z], 1.4, 24);
	const count = 30;
	const pos = new Float32Array(count * 3);
	const seed = new Float32Array(count).fill(0.5);
	const geometry = new THREE.BufferGeometry();
	geometry.setAttribute("position", new THREE.BufferAttribute(pos, 3));
	geometry.setAttribute("seed", new THREE.BufferAttribute(seed, 1));
	const material = pointsMaterial(cool, 1.1);
	const points = new THREE.Points(geometry, material);
	points.frustumCulled = false;
	g.add(points);
	const halo = glow(cool, 9, 0);
	halo.position.set(p.x, floor.y + 0.8, p.z);
	g.add(halo);
	return {
		material,
		update: (progress: number, t: number) => {
			material.uniforms.uProgress!.value = progress > 0.98 ? 1 : 0;
			halo.material.opacity = progress * 0.6;
			for (let i = 0; i < count; i++) {
				const u = (t * 0.12 + i / count) % 1;
				const level = u * strataInfo.levels;
				const ring = strataRing(Math.min(strataInfo.levels - 1, Math.floor(level)));
				const a = i * 2.39996 + t * 0.15;
				const r = (ring.r - 1.1) * (1 - (level % 1) * 0.15);
				const y = 9 - u * (9 - floor.y);
				const onRing = i % 3 !== 0;
				pos.set(onRing ? [p.x + Math.cos(a) * r, ring.y + 0.25, p.z + Math.sin(a) * r] : [p.x, y, p.z], i * 3);
			}
			geometry.attributes.position!.needsUpdate = true;
		},
	};
}

function workbench(p: Place, s: Sketch) {
	const spots: [number, number][] = [
		[-3.2, 1.6],
		[1.2, -2.8],
		[3.6, 2.4],
	];
	return spots.map(([dx, dz], index) => {
		const x = p.x + dx;
		const z = p.z + dz;
		let y = height(x, z);
		for (let k = 0; k < 4 + index; k++) {
			const size = 1.4 - k * 0.22;
			const turn = k * 0.7;
			const corners: V[] = [0, 1, 2, 3, 4, 5].map((c) => {
				const a = turn + (c / 6) * Math.PI * 2;
				return [x + Math.cos(a) * size * 0.6, y + size * 0.25, z + Math.sin(a) * size * 0.6];
			});
			s.poly(corners, true);
			for (const c of corners) {
				s.seg([c[0], y, c[2]], c);
				s.seg(c, [x + (c[0] - x) * 0.5, y + size * 0.5, z + (c[2] - z) * 0.5]);
			}
			y += size * 0.5;
		}
		return { x, z, y: y + 0.4 };
	});
}

function edge(p: Place, s: Sketch, g: THREE.Group) {
	const y = ground(p);
	s.tower([p.x, y, p.z], 2.6, 1.1, 13, 7);
	s.box([p.x, y + 13.6, p.z], [1.4, 1.2, 1.4]);
	s.draped([p.x, 0, p.z], 7, 0.15, 64);
	const lamp = glow(0xfff1d8, 10, 0);
	lamp.position.set(p.x, y + 13.6, p.z);
	g.add(lamp);
	const beamGeometry = new THREE.ConeGeometry(9, 70, 32, 1, true);
	beamGeometry.translate(0, -35, 0);
	beamGeometry.rotateX(-Math.PI / 2);
	const beam = new THREE.Mesh(
		beamGeometry,
		new THREE.ShaderMaterial({
			transparent: true,
			depthWrite: false,
			blending: THREE.AdditiveBlending,
			side: THREE.DoubleSide,
			uniforms: { uOpacity: { value: 0 } },
			vertexShader: `
				varying float vT;
				void main() {
					vT = clamp(-position.z / 70.0, 0.0, 1.0);
					gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
				}
			`,
			fragmentShader: `
				uniform float uOpacity;
				varying float vT;
				void main() {
					gl_FragColor = vec4(vec3(1.0, 0.95, 0.85) * (1.0 - vT) * uOpacity, 1.0);
				}
			`,
		}),
	);
	beam.position.copy(lamp.position);
	g.add(beam);
	return (progress: number, t: number, still: boolean) => {
		lamp.material.opacity = progress;
		(beam.material as THREE.ShaderMaterial).uniforms.uOpacity!.value = progress > 0.98 ? 0.07 : 0;
		beam.rotation.y = still ? Math.PI * 0.9 : Math.PI + Math.sin(t * 0.25) * 1.1;
	};
}

export type Marker = { id: string; text: string; x: number; y: number; z: number; parent: string; minor?: boolean };

export function createLandmarks(scene: THREE.Scene, still: () => boolean) {
	const markers: Marker[] = [];
	const updaters: ((t: number, pixel: number) => void)[] = [];
	const list: Landmark[] = places.map((p) => {
		const group = new THREE.Group();
		const s = new Sketch();
		const reveal: THREE.ShaderMaterial[] = [];
		let tick: (progress: number, t: number, still: boolean) => void = () => {};
		const points: THREE.ShaderMaterial[] = [];
		if (p.id === "origin") {
			const set = origin(p, s, group, []);
			tick = (progress) => set(progress);
		}
		if (p.id === "first-machine") tick = machine(p, s, group);
		if (p.id === "lanterns") {
			const strings = new Sketch();
			const l = lanterns(p, s, group, strings);
			const faint = strings.build(warm, 0.18);
			group.add(faint);
			reveal.push(faint.material as THREE.ShaderMaterial);
			points.push(l.material);
			tick = l.update;
		}
		if (p.id === "two-shores") {
			const b = shores(p, s, group);
			points.push(b.material);
			tick = b.update;
			for (const side of b.sides)
				markers.push({
					id: `${p.id}-${side.label}`,
					text: side.label === "ios" ? "iOS shore" : "Android shore",
					x: side.x,
					y: height(side.x, side.z) + 10.5,
					z: side.z,
					parent: p.id,
					minor: true,
				});
		}
		if (p.id === "strata") {
			const st = strataSketch(p, s, group);
			points.push(st.material);
			tick = st.update;
			const names = ["Interface", "API", "Data", "Access", "Infrastructure", "Release"];
			names.forEach((name, level) => {
				const ring = strataRing(level);
				const a = Math.PI * 0.42 - level * 0.16;
				markers.push({
					id: `${p.id}-${level}`,
					text: name,
					x: ring.x + Math.cos(a) * (ring.r - 1.1),
					y: ring.y + 0.9,
					z: ring.z + Math.sin(a) * (ring.r - 1.1),
					parent: p.id,
					minor: true,
				});
			});
		}
		if (p.id === "workbench") {
			const tops = workbench(p, s);
			["ghosttime", "TailSync", "Android Mac Display"].forEach((name, i) =>
				markers.push({ id: `${p.id}-${i}`, text: name, ...tops[i]!, parent: p.id, minor: true }),
			);
		}
		if (p.id === "edge") tick = edge(p, s, group);
		const lines = s.build(p.id === "edge" || p.id === "origin" ? 0xeaf6f1 : ink, 0.95);
		group.add(lines);
		reveal.push(lines.material as THREE.ShaderMaterial, ...points);
		const poleTop = ground(p) + (p.id === "edge" ? 18 : 9);
		const flag = glow(signal, 2.6, 0.9);
		flag.position.set(p.x, poleTop, p.z);
		flag.renderOrder = 2;
		group.add(flag);
		const pole = new THREE.Line(
			new THREE.BufferGeometry().setFromPoints([
				new THREE.Vector3(p.x, ground(p), p.z),
				new THREE.Vector3(p.x, poleTop, p.z),
			]),
			new THREE.LineBasicMaterial({ color: signal, transparent: true, opacity: 0.7 }),
		);
		group.add(pole);
		scene.add(group);
		const top = p.id === "edge" ? 17 : p.id === "strata" ? 7 : p.id === "two-shores" ? 12 : 7.5;
		markers.push({ id: p.id, text: p.name, x: p.x, y: ground(p) + top, z: p.z, parent: p.id });
		const landmark: Landmark = {
			place: p,
			group,
			reveal,
			progress: 0,
			discovered: false,
			flag,
			update: (t, dt) => {
				const target = landmark.discovered ? 1 : 0;
				landmark.progress += (target - landmark.progress) * Math.min(1, dt * (still() ? 30 : 0.55));
				if (landmark.discovered && landmark.progress > 0.995) landmark.progress = 1;
				const shown = p.id === "origin" ? Math.max(0.35, landmark.progress) : landmark.progress;
				for (const m of reveal) if (!points.includes(m)) m.uniforms.uProgress!.value = shown;
				flag.material.opacity = landmark.discovered ? 0 : 0.6 + 0.4 * Math.sin(t * 2.4 + p.x);
				(pole.material as THREE.LineBasicMaterial).opacity = landmark.discovered ? 0 : 0.55;
				tick(shown, t, still());
			},
		};
		updaters.push((_, pixel) => {
			for (const m of points) m.uniforms.uPixel!.value = pixel;
		});
		return landmark;
	});
	return { list, markers, setPixel: (pixel: number) => updaters.forEach((u) => u(0, pixel)) };
}

export function createSky(scene: THREE.Scene) {
	const geometry = new THREE.SphereGeometry(1500, 48, 24);
	const material = new THREE.ShaderMaterial({
		uniforms: terrainUniforms,
		side: THREE.BackSide,
		depthWrite: false,
		vertexShader: `
			varying vec3 vDir;
			void main() {
				vDir = normalize(position);
				vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
				gl_Position = p.xyww;
			}
		`,
		fragmentShader: `
			uniform float uDawn;
			uniform vec3 uSky;
			varying vec3 vDir;
			void main() {
				float up = clamp(vDir.y, -0.2, 1.0);
				vec3 zenith = mix(vec3(0.012, 0.016, 0.03), vec3(0.2, 0.27, 0.44), uDawn * uDawn);
				vec3 col = mix(uSky, zenith, smoothstep(0.0, 0.55, up));
				float toward = pow(max(dot(normalize(vec3(vDir.x, 0.0, vDir.z)), vec3(0.0, 0.0, -1.0)), 0.0), 3.0);
				float low = pow(1.0 - smoothstep(-0.05, 0.4, up), 2.0);
				col = mix(col, vec3(0.98, 0.7, 0.55), toward * low * uDawn * uDawn * 0.85);
				vec3 sunDir = normalize(vec3(0.0, mix(-0.12, 0.06, uDawn), -1.0));
				float s = max(dot(normalize(vDir), sunDir), 0.0);
				col += vec3(1.0, 0.6, 0.4) * pow(s, 28.0) * uDawn * uDawn * 0.7;
				col += vec3(0.08, 0.1, 0.16) * (1.0 - smoothstep(0.0, 0.18, up)) * (1.0 - uDawn);
				col += vec3(1.0, 0.85, 0.6) * smoothstep(0.9993, 0.9997, s) * smoothstep(0.75, 1.0, uDawn);
				gl_FragColor = vec4(col, 1.0);
			}
		`,
	});
	const sky = new THREE.Mesh(geometry, material);
	sky.renderOrder = -1;
	scene.add(sky);
	const count = 1800;
	const pos = new Float32Array(count * 3);
	const seed = new Float32Array(count);
	for (let i = 0; i < count; i++) {
		const u = Math.random() * 2 - 1;
		const a = Math.random() * Math.PI * 2;
		const y = Math.abs(u) * 0.92 + 0.06;
		const r = Math.sqrt(1 - y * y);
		pos.set([Math.cos(a) * r * 1200, y * 1200, Math.sin(a) * r * 1200], i * 3);
		seed[i] = Math.random();
	}
	const starGeometry = new THREE.BufferGeometry();
	starGeometry.setAttribute("position", new THREE.BufferAttribute(pos, 3));
	starGeometry.setAttribute("seed", new THREE.BufferAttribute(seed, 1));
	const starMaterial = new THREE.ShaderMaterial({
		uniforms: { ...terrainUniforms, uPixel: { value: 1 } },
		transparent: true,
		depthWrite: false,
		blending: THREE.AdditiveBlending,
		vertexShader: `
			attribute float seed;
			uniform float uPixel;
			varying float vSeed;
			void main() {
				vSeed = seed;
				gl_PointSize = (0.8 + seed * seed * 2.4) * uPixel;
				vec4 p = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0);
				gl_Position = p.xyww;
			}
		`,
		fragmentShader: `
			uniform float uDawn;
			uniform float uTime;
			varying float vSeed;
			void main() {
				float d = length(gl_PointCoord - 0.5);
				float a = smoothstep(0.5, 0.0, d) * (0.5 + 0.5 * sin(uTime * (0.6 + vSeed * 2.0) + vSeed * 60.0));
				gl_FragColor = vec4(vec3(0.85, 0.92, 1.0) * a * (1.0 - uDawn * 0.92), 1.0);
			}
		`,
	});
	const stars = new THREE.Points(starGeometry, starMaterial);
	stars.frustumCulled = false;
	stars.renderOrder = -1;
	scene.add(stars);
	return {
		setPixel: (pixel: number) => {
			starMaterial.uniforms.uPixel!.value = pixel;
		},
	};
}

export function createLamp(scene: THREE.Scene) {
	const group = new THREE.Group();
	const core = new THREE.Mesh(
		new THREE.SphereGeometry(0.16, 16, 12),
		new THREE.MeshBasicMaterial({ color: 0xf3fbff }),
	);
	group.add(core);
	const inner = glow(0xd9f0ff, 2.4, 0.9);
	const outer = glow(0x8cc8ff, 9, 0.35);
	group.add(inner, outer);
	scene.add(group);
	return group;
}
