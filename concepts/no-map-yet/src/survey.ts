import * as THREE from "three";
import { bounds, cliffZ, world } from "./terrain";

const size = 512;
const small = 256;

const quadVertex = `
	uniform vec4 uBrush;
	varying vec2 vUv;
	void main() {
		vUv = uv * 2.0 - 1.0;
		vec2 c = (uBrush.xy - vec2(${world.minX.toFixed(1)}, ${world.minZ.toFixed(1)})) / vec2(${world.sizeX.toFixed(1)}, ${world.sizeZ.toFixed(1)});
		vec2 r = uBrush.z / vec2(${world.sizeX.toFixed(1)}, ${world.sizeZ.toFixed(1)});
		gl_Position = vec4((c + position.xy * r) * 2.0 - 1.0, 0.0, 1.0);
	}
`;

function maxBlend(material: THREE.ShaderMaterial) {
	material.blending = THREE.CustomBlending;
	material.blendEquation = THREE.MaxEquation;
	material.blendEquationAlpha = THREE.MaxEquation;
	material.blendSrc = THREE.OneFactor;
	material.blendDst = THREE.OneFactor;
	material.depthTest = false;
	material.depthWrite = false;
	return material;
}

export class Survey {
	readonly target = new THREE.WebGLRenderTarget(size, size, {
		type: THREE.UnsignedByteType,
		depthBuffer: false,
	});
	readonly snapshot = new Uint8Array(small * small * 4);
	fraction = 0;
	private readonly reduce = new THREE.WebGLRenderTarget(small, small, { depthBuffer: false });
	private readonly scene = new THREE.Scene();
	private readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
	private readonly brush: THREE.ShaderMaterial;
	private readonly copy: THREE.ShaderMaterial;
	private readonly box: THREE.ShaderMaterial;
	private readonly quad: THREE.Mesh;
	private readonly land: Uint8Array;
	private landCount = 0;

	constructor(private readonly renderer: THREE.WebGLRenderer) {
		const plane = new THREE.PlaneGeometry(2, 2);
		this.brush = maxBlend(
			new THREE.ShaderMaterial({
				uniforms: { uBrush: { value: new THREE.Vector4() }, uMode: { value: 0 } },
				vertexShader: quadVertex,
				fragmentShader: `
					uniform float uMode;
					varying vec2 vUv;
					void main() {
						float d = length(vUv);
						float survey = 1.0 - smoothstep(0.45, 1.0, d);
						float trail = 1.0 - smoothstep(0.0, 1.0, d);
						gl_FragColor = uMode < 0.5 ? vec4(survey, 0.0, 0.0, 0.0) : vec4(0.0, trail, 0.0, 0.0);
					}
				`,
			}),
		);
		this.copy = new THREE.ShaderMaterial({
			uniforms: { uMap: { value: null } },
			vertexShader: `
				varying vec2 vUv;
				void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
			`,
			fragmentShader: `
				uniform sampler2D uMap;
				varying vec2 vUv;
				void main() { gl_FragColor = texture2D(uMap, vUv); }
			`,
			depthTest: false,
			depthWrite: false,
			blending: THREE.NoBlending,
		});
		this.box = new THREE.ShaderMaterial({
			uniforms: { uMap: { value: null } },
			vertexShader: `
				varying vec2 vUv;
				void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
			`,
			fragmentShader: `
				uniform sampler2D uMap;
				varying vec2 vUv;
				void main() {
					vec4 sum = vec4(0.0);
					vec4 peak = vec4(0.0);
					for (int i = 0; i < 2; i++) {
						for (int j = 0; j < 2; j++) {
							vec4 c = texture2D(uMap, vUv + (vec2(float(i), float(j)) - 0.5) / ${size.toFixed(1)});
							sum += c;
							peak = max(peak, c);
						}
					}
					gl_FragColor = vec4(sum.r / 4.0, peak.g, 0.0, 1.0);
				}
			`,
			depthTest: false,
			depthWrite: false,
			blending: THREE.NoBlending,
		});
		this.quad = new THREE.Mesh(plane, this.brush);
		this.quad.frustumCulled = false;
		this.scene.add(this.quad);
		this.land = new Uint8Array(small * small);
		for (let j = 0; j < small; j++)
			for (let i = 0; i < small; i++) {
				const x = world.minX + ((i + 0.5) / small) * world.sizeX;
				const z = world.minZ + ((j + 0.5) / small) * world.sizeZ;
				const inside =
					x > bounds.minX && x < bounds.maxX && z > Math.max(bounds.minZ, cliffZ + 2) && z < bounds.maxZ;
				this.land[j * small + i] = inside ? 1 : 0;
				if (inside) this.landCount++;
			}
		this.clear();
	}

	clear() {
		const previous = this.renderer.getRenderTarget();
		this.renderer.setRenderTarget(this.target);
		const alpha = this.renderer.getClearAlpha();
		this.renderer.setClearColor(0x000000, 0);
		this.renderer.clear();
		this.renderer.setClearAlpha(alpha);
		this.renderer.setRenderTarget(previous);
		this.snapshot.fill(0);
		this.fraction = 0;
	}

	paint(x: number, z: number, radius: number, trail: boolean) {
		const previous = this.renderer.getRenderTarget();
		const autoClear = this.renderer.autoClear;
		this.renderer.autoClear = false;
		this.renderer.setRenderTarget(this.target);
		this.quad.material = this.brush;
		this.brush.uniforms.uMode!.value = 0;
		this.brush.uniforms.uBrush!.value.set(x, z, radius, 0);
		this.renderer.render(this.scene, this.camera);
		if (trail) {
			this.brush.uniforms.uMode!.value = 1;
			this.brush.uniforms.uBrush!.value.set(x, z, 0.9, 0);
			this.renderer.render(this.scene, this.camera);
		}
		this.renderer.setRenderTarget(previous);
		this.renderer.autoClear = autoClear;
	}

	private reduceTo() {
		const previous = this.renderer.getRenderTarget();
		this.quad.material = this.box;
		this.box.uniforms.uMap!.value = this.target.texture;
		this.renderer.setRenderTarget(this.reduce);
		this.renderer.render(this.scene, this.camera);
		this.renderer.setRenderTarget(previous);
		this.quad.material = this.brush;
	}

	private count() {
		let seen = 0;
		for (let k = 0; k < small * small; k++) if (this.land[k] && this.snapshot[k * 4]! > 110) seen++;
		this.fraction = seen / this.landCount;
	}

	read() {
		this.reduceTo();
		this.renderer.readRenderTargetPixels(this.reduce, 0, 0, small, small, this.snapshot);
		this.count();
	}

	async readAsync() {
		this.reduceTo();
		await this.renderer.readRenderTargetPixelsAsync(this.reduce, 0, 0, small, small, this.snapshot);
		this.count();
	}

	serialize() {
		const out = new Uint8Array(small * small * 2);
		for (let k = 0; k < small * small; k++) {
			out[k * 2] = this.snapshot[k * 4]!;
			out[k * 2 + 1] = this.snapshot[k * 4 + 1]!;
		}
		let text = "";
		for (let k = 0; k < out.length; k += 4096) text += String.fromCharCode(...out.subarray(k, k + 4096));
		return btoa(text);
	}

	restore(encoded: string) {
		const raw = atob(encoded);
		if (raw.length !== small * small * 2) return;
		const data = new Uint8Array(small * small * 4);
		for (let k = 0; k < small * small; k++) {
			data[k * 4] = raw.charCodeAt(k * 2);
			data[k * 4 + 1] = raw.charCodeAt(k * 2 + 1);
		}
		const texture = new THREE.DataTexture(data, small, small, THREE.RGBAFormat);
		texture.magFilter = THREE.LinearFilter;
		texture.minFilter = THREE.LinearFilter;
		texture.needsUpdate = true;
		const previous = this.renderer.getRenderTarget();
		const autoClear = this.renderer.autoClear;
		this.renderer.autoClear = false;
		const blend = maxBlend(this.copy.clone());
		blend.uniforms.uMap!.value = texture;
		this.quad.material = blend;
		this.renderer.setRenderTarget(this.target);
		this.renderer.render(this.scene, this.camera);
		this.renderer.setRenderTarget(previous);
		this.renderer.autoClear = autoClear;
		this.quad.material = this.brush;
		texture.dispose();
		blend.dispose();
		this.read();
	}
}

export const snapshotSize = small;
