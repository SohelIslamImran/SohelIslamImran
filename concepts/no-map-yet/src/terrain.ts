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

export function height(x: number, z: number) {
	let h = fbm(x * 0.018, z * 0.018) * 7 + fbm(x * 0.07 + 9, z * 0.07) * 1.2;
	const near = smooth(28, 6, Math.abs(z - riverZ(x)));
	h = mix(h, 1.2 + h * 0.2, near);
	h = mix(h, h * 0.35 + 0.6, smooth(5, 0, pathDistance(x, z)) * 0.6);
	for (const p of places) {
		if (p.id === "strata") continue;
		const d = Math.hypot(x - p.x, z - p.z);
		const pad = p.id === "edge" ? 3 : fbm(p.x * 0.018, p.z * 0.018) * 7 * 0.5 + 0.8;
		h = mix(h, pad, smooth(p.radius * 0.75, p.radius * 0.25, d));
	}
	const dr = Math.abs(z - riverZ(x));
	h = mix(h, -4.6, smooth(7.5, 2.5, dr));
	const ds = Math.hypot(x - strata.x, z - strata.z);
	if (ds < strataRadius + 8) {
		const rim = 1.4;
		h = mix(h, rim, smooth(strataRadius + 8, strataRadius, ds));
		if (ds < strataRadius) {
			const u = Math.min(strataLevels, ((strataRadius - ds) / strataRadius) * strataLevels * 1.25);
			const level = Math.floor(u) + smooth(0.78, 1, u - Math.floor(u));
			h = rim - Math.min(strataLevels, level) * strataStep;
		}
	}
	const side = Math.min(1.7, Math.max(0, Math.abs(x) - 66) / 30);
	const back = Math.min(1.7, Math.max(0, z - 22) / 30);
	h += side * side * 22 + back * back * 22;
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
	uSky: { value: new THREE.Color() },
	uCam: { value: new THREE.Vector3() },
	uPulse: { value: new THREE.Vector4(0, 0, -100, 0) },
};

export function createTerrain() {
	const sizeX = 440;
	const sizeZ = 400;
	const geometry = new THREE.PlaneGeometry(sizeX, sizeZ, 330, 300);
	geometry.rotateX(-Math.PI / 2);
	geometry.translate(0, 0, world.minZ + sizeZ / 2 - 20);
	const pos = geometry.attributes.position as THREE.BufferAttribute;
	for (let i = 0; i < pos.count; i++) pos.setY(i, height(pos.getX(i), pos.getZ(i)));
	geometry.computeVertexNormals();
	const material = new THREE.ShaderMaterial({
		uniforms: terrainUniforms,
		vertexShader: `
			varying vec3 vPos;
			varying vec3 vN;
			void main() {
				vPos = position;
				vN = normal;
				gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
			}
		`,
		fragmentShader: `
			uniform sampler2D uSurvey;
			uniform vec4 uRect;
			uniform vec3 uLamp;
			uniform float uTime;
			uniform float uDawn;
			uniform vec4 uPulse;
			varying vec3 vPos;
			varying vec3 vN;
			${fogChunk}
			float line(float v, float width) {
				float fw = fwidth(v);
				float w = max(fw * width, 1e-4);
				float l = 1.0 - smoothstep(0.0, w, abs(fract(v + 0.5) - 0.5));
				return l * smoothstep(0.0015, 0.008, fw) * (1.0 - smoothstep(0.25, 0.6, fw));
			}
			void main() {
				vec2 uv = (vPos.xz - uRect.xy) / uRect.zw;
				vec4 s = texture2D(uSurvey, uv);
				float inside = step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);
				s *= inside;
				float surveyed = smoothstep(0.05, 0.9, s.r);
				float trail = smoothstep(0.35, 0.95, s.g);
				vec3 n = normalize(vN);
				float d = distance(vPos.xz, uLamp.xz);
				float lamp = exp(-d * d / 180.0);
				vec3 toLamp = normalize(uLamp + vec3(0.0, 2.5, 0.0) - vPos);
				float ndl = max(dot(n, toLamp), 0.0);
				vec3 moonDir = normalize(vec3(-0.35, 0.7, -0.6));
				float moon = max(dot(n, moonDir), 0.0);
				vec3 night = vec3(0.016, 0.02, 0.028) + moon * vec3(0.018, 0.024, 0.04);
				vec3 day = vec3(0.07, 0.06, 0.07) + moon * vec3(0.16, 0.12, 0.11);
				vec3 col = mix(night, day, uDawn * uDawn * 0.8);
				col += vec3(0.5, 0.68, 0.86) * ndl * lamp * 0.26;
				float minor = line(vPos.y, 1.2);
				float major = line(vPos.y / 5.0, 1.8);
				float slope = 1.0 - n.y;
				float hatch = line((vPos.x + vPos.z) * 0.9, 1.0) * smoothstep(0.35, 0.7, slope);
				vec2 g = abs(fract(vPos.xz / 20.0 + 0.5) - 0.5) / fwidth(vPos.xz / 20.0);
				float grid = 1.0 - smoothstep(0.0, 1.0, min(g.x, g.y));
				vec3 ink = mix(vec3(0.78, 0.89, 0.86), vec3(0.32, 0.27, 0.3), uDawn * 0.55);
				float seen = max(surveyed * (0.5 + 0.2 * uAtlas), lamp);
				col += ink * (minor * 0.3 + major * 0.55 + hatch * 0.12) * seen;
				col += ink * grid * 0.1 * max(surveyed, uAtlas * 0.6);
				col = mix(col, vec3(1.0, 0.33, 0.24), trail * (0.55 + 0.25 * uAtlas) * (0.6 + 0.4 * surveyed));
				float age = uTime - uPulse.z;
				float r = age * 34.0;
				float ring = exp(-pow((distance(vPos.xz, uPulse.xy) - r) / 1.6, 2.0)) * smoothstep(3.2, 0.0, age) * uPulse.w;
				col += ink * ring * 0.9;
				col *= 1.0 - uAtlas * (1.0 - surveyed) * 0.75;
				gl_FragColor = vec4(applyFog(col, vPos), 1.0);
			}
		`,
		extensions: { derivatives: true } as never,
	});
	const mesh = new THREE.Mesh(geometry, material);
	mesh.frustumCulled = false;
	return mesh;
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
				float w = sin(vPos.z * 0.9 + uTime * 0.8 + sin(vPos.x * 0.21 + vPos.z * 0.05) * 3.0) * sin(vPos.x * 0.13 - uTime * 0.3) * 0.5 + 0.5;
				w *= 1.0 - uAtlas;
				float path = exp(-pow(vPos.x - uCam.x * 0.2, 2.0) / (2000.0 + 8000.0 * uDawn));
				vec3 sun = mix(vec3(0.5, 0.6, 0.8), vec3(1.0, 0.62, 0.42), uDawn);
				vec3 col = mix(vec3(0.008, 0.012, 0.022), vec3(0.16, 0.12, 0.17), uDawn);
				col += sun * path * smoothstep(0.7, 1.0, w) * (0.08 + 0.5 * uDawn);
				gl_FragColor = vec4(applyFog(col, vPos), 1.0);
			}
		`,
	});
	return new THREE.Mesh(geometry, material);
}
