import * as THREE from "three";
import { places } from "./content";
import { fogChunk } from "./shared";

export const world = { minX: -100, minZ: -240, sizeX: 200, sizeZ: 280 };
export const bounds = { minX: -84, maxX: 84, minZ: -203, maxZ: 28 };
export const waterY = -2.6;
export const seaY = -30;
export const cliffZ = -206;

const place = (id: string) => places.find((p) => p.id === id)!;
const strata = place("strata");
const strataRadius = 22;
const strataLevels = 6;
const strataStep = 2.4;

function hash(x: number, z: number) {
	const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
	return s - Math.floor(s);
}

function noise(x: number, z: number) {
	const ix = Math.floor(x);
	const iz = Math.floor(z);
	const fx = x - ix;
	const fz = z - iz;
	const ux = fx * fx * (3 - 2 * fx);
	const uz = fz * fz * (3 - 2 * fz);
	const a = hash(ix, iz);
	const b = hash(ix + 1, iz);
	const c = hash(ix, iz + 1);
	const d = hash(ix + 1, iz + 1);
	return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

function fbm(x: number, z: number) {
	let sum = 0;
	let amp = 0.5;
	let f = 1;
	for (let i = 0; i < 5; i++) {
		sum += amp * (noise(x * f, z * f) * 2 - 1);
		f *= 2.03;
		amp *= 0.5;
	}
	return sum;
}

const smooth = (a: number, b: number, x: number) => {
	const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
	return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export const riverZ = (x: number) => -100 + 5 * Math.sin(x * 0.045) + 3 * Math.sin(x * 0.11 + 1);

const trail = [
	...["origin", "first-machine", "lanterns", "two-shores", "strata", "edge"].map(place),
];
const spur = [place("two-shores"), place("workbench")];

function segmentDistance(px: number, pz: number, ax: number, az: number, bx: number, bz: number) {
	const dx = bx - ax;
	const dz = bz - az;
	const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz)));
	return Math.hypot(px - (ax + dx * t), pz - (az + dz * t));
}

export function pathDistance(x: number, z: number) {
	let d = Infinity;
	for (const line of [trail, spur])
		for (let i = 0; i < line.length - 1; i++)
			d = Math.min(d, segmentDistance(x, z, line[i]!.x, line[i]!.z, line[i + 1]!.x, line[i + 1]!.z));
	return d;
}

const pads = places
	.filter((p) => p.id !== "strata")
	.map((p) => ({ x: p.x, z: p.z, radius: p.radius, reach: p.radius * 0.75, pad: p.id === "edge" ? 3 : fbm(p.x * 0.018, p.z * 0.018) * 3.5 + 0.8 }));

export function relief(x: number, z: number) {
	return fbm(x * 0.018, z * 0.018) * 7 + fbm(x * 0.07 + 9, z * 0.07) * 1.2;
}

export function height(x: number, z: number) {
	let h = fbm(x * 0.018, z * 0.018) * 7 + fbm(x * 0.07 + 9, z * 0.07) * 1.2;
	const near = smooth(28, 6, Math.abs(z - riverZ(x)));
	h = mix(h, 1.2 + h * 0.2, near);
	h = mix(h, h * 0.35 + 0.6, smooth(5, 0, pathDistance(x, z)) * 0.6);
	for (const p of pads) {
		const dx = x - p.x;
		const dz = z - p.z;
		if (Math.abs(dx) > p.reach || Math.abs(dz) > p.reach) continue;
		const d = Math.hypot(dx, dz);
		h = mix(h, p.pad + (h - p.pad) * 0.18, smooth(p.reach, p.radius * 0.25, d));
	}
	const dr = Math.abs(z - riverZ(x));
	h = mix(h, -4.6, smooth(7.5, 2.5, dr));
	const ds = Math.hypot(x - strata.x, z - strata.z);
	if (ds < strataRadius + 8) {
		const rim = 1.4;
		h = mix(h, rim, smooth(strataRadius + 8, strataRadius, ds));
		if (ds < strataRadius) {
			const u = Math.min(strataLevels, ((strataRadius - ds) / strataRadius) * strataLevels * 1.25);
			const level = Math.floor(u) + smooth(0.55, 1, u - Math.floor(u));
			h = rim - Math.min(strataLevels, level) * strataStep;
		}
	}
	const side = Math.min(1.7, Math.max(0, Math.abs(x) - 66) / 30);
	const back = Math.min(1.7, Math.max(0, z - 22) / 30);
	const ridge = 0.65 + 0.7 * noise(x * 0.03 + 40, z * 0.03);
	h += (side * side * 22 + back * back * 22) * ridge;
	h = mix(h, seaY - 6, smooth(cliffZ + 1, cliffZ - 7, z));
	return h;
}

export function strataRing(level: number) {
	const r = strataRadius - ((level + 0.4) * strataRadius) / (strataLevels * 1.25);
	return { x: strata.x, z: strata.z, r, y: 1.4 - level * strataStep };
}

export const strataInfo = { radius: strataRadius, levels: strataLevels };

export const terrainUniforms = {
	uSurvey: { value: null as THREE.Texture | null },
	uRect: { value: new THREE.Vector4(world.minX, world.minZ, world.sizeX, world.sizeZ) },
	uLamp: { value: new THREE.Vector3() },
	uTime: { value: 0 },
	uDawn: { value: 0 },
	uAtlas: { value: 0 },
	uClear: { value: 0 },
	uSky: { value: new THREE.Color() },
	uCam: { value: new THREE.Vector3() },
	uPulse: { value: new THREE.Vector4(0, 0, -100, 0) },
	uWarm: { value: new THREE.Vector4(0, 0, 1, 0) },
	uRes: { value: new THREE.Vector2(1, 1) },
	uPixel: { value: 1 },
};

const terrainVertex = `
	attribute float relief;
	varying vec3 vPos;
	varying vec3 vN;
	varying float vRelief;
	void main() {
		vPos = position;
		vRelief = relief;
		vN = normal;
		gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
	}
`;

const terrainFragment = `
	uniform sampler2D uSurvey;
	uniform vec4 uRect;
	uniform vec3 uLamp;
	uniform float uTime;
	uniform float uDawn;
	uniform vec4 uPulse;
	uniform vec4 uWarm;
	uniform float uPixel;
	varying vec3 vPos;
	varying vec3 vN;
	varying float vRelief;
	${fogChunk}
	float hash(vec2 p) {
		p = fract(p * vec2(123.34, 456.21));
		p += dot(p, p + 45.32);
		return fract(p.x * p.y);
	}
	float vnoise(vec2 p) {
		vec2 i = floor(p);
		vec2 f = fract(p);
		vec2 u = f * f * (3.0 - 2.0 * f);
		return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
	}
	float line(float v, float width) {
		float fw = fwidth(v);
		float w = max(fw * width, 1e-4);
		float l = 1.0 - smoothstep(0.0, w, abs(fract(v + 0.5) - 0.5));
		float css = fw * uPixel;
		return l * smoothstep(0.003, 0.016, css) * (1.0 - smoothstep(0.5, 1.2, css));
	}
	void main() {
		vec2 uv = (vPos.xz - uRect.xy) / uRect.zw;
		float inside = step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);
		vec4 s = texture2D(uSurvey, clamp(uv, 0.0, 1.0)) * inside;
		float bleed = vnoise(vPos.xz * 0.35) * 0.6 + vnoise(vPos.xz * 1.7) * 0.4;
		float sv = s.r + (bleed - 0.5) * 0.45;
		float surveyed = smoothstep(0.5, 0.53, sv);
		float edgeW = fwidth(sv) * 1.4;
		float edge = 1.0 - smoothstep(0.0, edgeW + 1e-4, abs(sv - 0.515));
		float stipple = step(0.86, hash(floor(vPos.xz * 6.0))) * smoothstep(0.3, 0.5, sv) * (1.0 - surveyed);
		float trail = smoothstep(0.4, 0.9, s.g);
		vec3 n = normalize(vN);
		float d = distance(vPos.xz, uLamp.xz);
		float lamp = exp(-d * d / 180.0);
		vec3 toLamp = normalize(uLamp + vec3(0.0, 2.5, 0.0) - vPos);
		float ndl = max(dot(n, toLamp), 0.0);
		vec3 moonDir = normalize(vec3(-0.35, 0.7, -0.6));
		float moon = max(dot(n, moonDir), 0.0);
		float dawn2 = uDawn * uDawn;
		vec3 night = vec3(0.016, 0.02, 0.028) + moon * vec3(0.018, 0.024, 0.04);
		vec3 day = vec3(0.09, 0.075, 0.085) + moon * vec3(0.2, 0.15, 0.13);
		vec3 col = mix(night, day, dawn2 * 0.85);
		col += vec3(0.5, 0.68, 0.86) * ndl * lamp * 0.26;
		float wd = distance(vPos.xz, uWarm.xy);
		col += vec3(1.0, 0.62, 0.3) * exp(-wd * wd / (uWarm.z * uWarm.z)) * uWarm.w * 0.22 * (0.4 + 0.6 * max(n.y, 0.0));
		float drawnRelief = smoothstep(${(strataRadius + 2).toFixed(1)}, ${(strataRadius + 7).toFixed(1)}, distance(vPos.xz, vec2(${strata.x.toFixed(1)}, ${strata.z.toFixed(1)})));
		float minor = max(line(vPos.y, 1.2), line(vRelief * 2.0, 1.0) * 0.7 * drawnRelief);
		float major = max(line(vPos.y / 5.0, 2.2), line(vRelief / 2.5, 1.8) * drawnRelief);
		float slope = 1.0 - n.y;
		float hatch = line((vPos.x + vPos.z) * 0.9, 1.0) * smoothstep(0.3, 0.65, slope);
		vec2 g = abs(fract(vPos.xz / 20.0 + 0.5) - 0.5) / fwidth(vPos.xz / 20.0);
		float grid = 1.0 - smoothstep(0.0, 1.0, min(g.x, g.y));
		vec3 ink = mix(vec3(0.8, 0.91, 0.87), vec3(0.95, 0.88, 0.8), dawn2 * 0.6);
		float seen = max(surveyed, lamp * 0.85);
		col += ink * 0.022 * surveyed;
		col += ink * (minor * 0.36 + major * 0.75 + hatch * 0.14) * seen;
		col += ink * (edge * 0.55 + stipple * 0.25);
		col += ink * grid * 0.08 * surveyed;
		col = mix(col, vec3(1.0, 0.36, 0.25), trail * 0.75 * (0.5 + 0.5 * surveyed));
		float age = uTime - uPulse.z;
		float q = (distance(vPos.xz, uPulse.xy) - age * 34.0) / 1.6;
		float ring = exp(-q * q) * (1.0 - smoothstep(0.0, 3.2, age)) * uPulse.w;
		col += ink * ring * 0.9;
		vec3 paper = vec3(0.91, 0.885, 0.82) * (0.94 + 0.06 * vnoise(vPos.xz * 2.3)) * (0.88 + 0.12 * moon);
		vec3 sepia = vec3(0.17, 0.17, 0.19);
		vec3 chart = mix(paper, sepia, minor * 0.45 + major * 0.8 + hatch * 0.25 + grid * 0.12);
		chart = mix(chart, vec3(0.86, 0.27, 0.18), trail * 0.85);
		vec3 blank = paper * 0.97;
		blank = mix(blank, vec3(0.55, 0.53, 0.5), grid * 0.25 * inside);
		blank *= mix(0.78, 1.0, inside);
		vec3 atlas = mix(blank, chart, surveyed);
		atlas = mix(atlas, sepia, edge * 0.8 + stipple * 0.5);
		col = mix(col, atlas, uAtlas);
		gl_FragColor = vec4(applyFog(col, vPos), 1.0);
	}
`;

function terrainGeometry(sizeX: number, sizeZ: number, segX: number, segZ: number, cz: number, drop: boolean) {
	const geometry = new THREE.PlaneGeometry(sizeX, sizeZ, segX, segZ);
	geometry.rotateX(-Math.PI / 2);
	geometry.translate(0, 0, cz);
	const pos = geometry.attributes.position as THREE.BufferAttribute;
	const rel = new Float32Array(pos.count);
	for (let i = 0; i < pos.count; i++) {
		const x = pos.getX(i);
		const z = pos.getZ(i);
		const inner = drop && Math.abs(x) < 214 && z > -254 && z < 134;
		pos.setY(i, height(x, z) - (inner ? 4 : 0));
		rel[i] = relief(x, z);
	}
	geometry.setAttribute("relief", new THREE.BufferAttribute(rel, 1));
	geometry.computeVertexNormals();
	return geometry;
}

export function createTerrain() {
	const material = new THREE.ShaderMaterial({
		uniforms: terrainUniforms,
		vertexShader: terrainVertex,
		fragmentShader: terrainFragment,
	});
	const near = new THREE.Mesh(terrainGeometry(440, 400, 330, 300, -60, false), material);
	const far = new THREE.Mesh(terrainGeometry(1800, 1500, 90, 75, -60, true), material);
	near.frustumCulled = false;
	far.frustumCulled = false;
	const group = new THREE.Group();
	group.add(far, near);
	return group;
}

export function createWater() {
	const geometry = new THREE.PlaneGeometry(world.sizeX, 40, 1, 1);
	geometry.rotateX(-Math.PI / 2);
	geometry.translate(0, waterY, -100);
	const material = new THREE.ShaderMaterial({
		uniforms: terrainUniforms,
		transparent: true,
		depthWrite: false,
		vertexShader: `
			varying vec3 vPos;
			void main() {
				vPos = position;
				gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
			}
		`,
		fragmentShader: `
			uniform vec3 uLamp;
			uniform float uTime;
			uniform float uDawn;
			varying vec3 vPos;
			${fogChunk}
			void main() {
				float ripple = sin(vPos.x * 0.9 + uTime * 1.3 + sin(vPos.z * 2.1 + uTime) * 1.4);
				float streak = smoothstep(0.92, 1.0, ripple);
				float d = distance(vPos.xz, uLamp.xz);
				float lamp = exp(-d * d / 160.0);
				vec3 col = mix(vec3(0.01, 0.018, 0.03), vec3(0.12, 0.1, 0.14), uDawn * 0.7);
				col += vec3(0.6, 0.8, 1.0) * streak * (0.06 + lamp * 0.5);
				float ruled = 1.0 - smoothstep(0.0, fwidth(vPos.z) * 1.2, abs(fract(vPos.z * 0.8) - 0.5) - 0.42);
				vec3 chartWater = mix(vec3(0.84, 0.86, 0.85), vec3(0.32, 0.42, 0.5), ruled * 0.6);
				col = mix(col, chartWater, uAtlas);
				gl_FragColor = vec4(applyFog(col, vPos), 0.9);
			}
		`,
	});
	return new THREE.Mesh(geometry, material);
}

export function createSea() {
	const geometry = new THREE.PlaneGeometry(2400, 1400, 1, 1);
	geometry.rotateX(-Math.PI / 2);
	geometry.translate(0, seaY, cliffZ - 700);
	const material = new THREE.ShaderMaterial({
		uniforms: terrainUniforms,
		vertexShader: `
			varying vec3 vPos;
			void main() {
				vPos = position;
				gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
			}
		`,
		fragmentShader: `
			uniform float uTime;
			uniform float uDawn;
			varying vec3 vPos;
			${fogChunk}
			void main() {
				float w = sin(vPos.z * 0.9 + uTime * 0.8 + sin(vPos.x * 0.21 + vPos.z * 0.05) * 3.0 + sin(vPos.x * 0.047 + vPos.z * 0.31) * 2.0) * sin(vPos.x * 0.13 - uTime * 0.3 + vPos.z * 0.02) * 0.5 + 0.5;
				w *= 1.0 - uAtlas;
				float px = vPos.x - uCam.x * 0.2;
				float path = exp(-px * px / (2000.0 + 8000.0 * uDawn));
				vec3 sun = mix(vec3(0.5, 0.6, 0.8), vec3(1.0, 0.62, 0.42), uDawn);
				vec3 col = mix(vec3(0.008, 0.012, 0.022), vec3(0.16, 0.12, 0.17), uDawn);
				col += sun * path * smoothstep(0.7, 1.0, w) * (0.08 + 0.5 * uDawn);
				float rule = smoothstep(0.82, 0.95, abs(fract(vPos.z * 0.5) - 0.5) * 2.0);
				vec3 chartSea = mix(vec3(0.74, 0.77, 0.78), vec3(0.55, 0.62, 0.66), rule * 0.6);
				col = mix(applyFog(col, vPos), chartSea, uAtlas);
				gl_FragColor = vec4(col, 1.0);
			}
		`,
	});
	return new THREE.Mesh(geometry, material);
}
