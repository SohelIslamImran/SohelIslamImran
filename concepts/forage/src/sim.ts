import { agentFrag, depositFrag, depositVert, diffuseFrag, netFrag, quadVert, renderFrag } from "./shaders";

export type Food = { x: number; y: number; strength: number; radius: number; angle: number; seed: number; size: number; alpha: number };

export type SimOptions = { simSize: number; agentSide: number; preserve: boolean };

export const netSize = 192;

type Program = { program: WebGLProgram; uniforms: Map<string, WebGLUniformLocation> };

type Target = { texture: WebGLTexture; framebuffer: WebGLFramebuffer };

export class Physarum {
	readonly gl: WebGL2RenderingContext;
	readonly simSize: number;
	readonly agentSide: number;
	readonly radius: number;
	readonly unit: number;
	frame = 0;
	active: number;
	light = { x: -1e4, y: -1e4, strength: 0 };
	lightRadius = 40;
	params = { sensorAngle: 0.7, sensorOffset: 10, rotate: 0.7, step: 1.3, deposit: 1.6, decay: 0.12, foodGain: 3.2, cap: 6, diffuse: 0.6, reach: 1, scouts: 0.04, chemo: 0.25, local: 0, rim: 4, chemoCap: 80, chemoDecay: 0.002, veinDecay: 0.0005, starve: 1, crowd: 0.04, crowdAt: 40, satedFrom: 40, satedTo: 240, veinScale: 20 };
	plate = { x: 0, y: 0, r: 1 };
	pulse: { a: [number, number]; b: [number, number]; t: number; path: boolean } | null = null;
	reveal = 0;
	lens = { x: 0, y: 0, r: 0, ux: 0, uy: 0, span: 0.2 };
	focus = { x: 0, y: 0, t: 0 };
	scout = { x: 0, y: 0, pull: 0 };
	private agentProgram: Program;
	private depositProgram: Program;
	private diffuseProgram: Program;
	private netProgram: Program;
	private renderProgram: Program;
	private agents: Target[];
	private trails: Target[];
	private net: Target;
	private path: WebGLTexture;
	private pbo: WebGLBuffer;
	private fence: WebGLSync | null = null;
	private netPixels = new Uint8Array(netSize * netSize * 4);
	private quad: WebGLVertexArrayObject;
	private empty: WebGLVertexArrayObject;
	private foodData = new Float32Array(160);
	private lookData = new Float32Array(160);
	private foodCount = 0;

	constructor(canvas: HTMLCanvasElement, options: SimOptions) {
		const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, preserveDrawingBuffer: options.preserve, powerPreference: "high-performance" });
		if (!gl) throw new Error("webgl2");
		if (!gl.getExtension("EXT_color_buffer_float")) throw new Error("float targets");
		this.gl = gl;
		this.simSize = options.simSize;
		this.agentSide = options.agentSide;
		this.active = options.agentSide;
		this.radius = this.simSize * 0.485;
		this.unit = this.simSize / 1024;
		this.agentProgram = this.compile(quadVert, agentFrag);
		this.depositProgram = this.compile(depositVert, depositFrag);
		this.diffuseProgram = this.compile(quadVert, diffuseFrag);
		this.netProgram = this.compile(quadVert, netFrag);
		this.renderProgram = this.compile(quadVert, renderFrag);
		this.quad = this.makeQuad();
		this.empty = gl.createVertexArray()!;
		this.agents = [0, 1].map(() => this.target(this.agentSide, this.agentSide, gl.RGBA32F, gl.FLOAT, gl.NEAREST));
		this.trails = [0, 1].map(() => this.target(this.simSize, this.simSize, gl.RGBA16F, gl.HALF_FLOAT, gl.LINEAR));
		this.net = this.target(netSize, netSize, gl.RGBA8, gl.UNSIGNED_BYTE, gl.NEAREST);
		this.pbo = gl.createBuffer()!;
		gl.bindBuffer(gl.PIXEL_PACK_BUFFER, this.pbo);
		gl.bufferData(gl.PIXEL_PACK_BUFFER, this.netPixels.byteLength, gl.STREAM_READ);
		gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
		this.path = gl.createTexture()!;
		gl.bindTexture(gl.TEXTURE_2D, this.path);
		gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, netSize, netSize, 0, gl.RG, gl.UNSIGNED_BYTE, null);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
		this.seed();
	}

	seed(spread = this.simSize * 0.06, outward = 0, random: () => number = Math.random) {
		const gl = this.gl;
		const count = this.agentSide * this.agentSide;
		const data = new Float32Array(count * 4);
		const c = this.simSize / 2;
		for (let i = 0; i < count; i++) {
			const a = random() * Math.PI * 2;
			const r = Math.sqrt(random()) * spread;
			data[i * 4] = c + Math.cos(a) * r;
			data[i * 4 + 1] = c + Math.sin(a) * r;
			data[i * 4 + 2] = random() < outward ? a : random() * Math.PI * 2;
			data[i * 4 + 3] = Math.floor(random() * 300) + random() * 0.999;
		}
		gl.bindTexture(gl.TEXTURE_2D, this.agents[0]!.texture);
		gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, this.agentSide, this.agentSide, gl.RGBA, gl.FLOAT, data);
		for (const t of this.trails) {
			gl.bindFramebuffer(gl.FRAMEBUFFER, t.framebuffer);
			gl.clearColor(0, 0, 0, 0);
			gl.clear(gl.COLOR_BUFFER_BIT);
		}
		this.frame = 0;
	}

	setFood(food: Food[]) {
		this.foodCount = Math.min(food.length, 40);
		this.foodData.fill(0);
		this.lookData.fill(0);
		food.slice(0, 40).forEach((f, i) => {
			this.foodData.set([f.x, f.y, f.strength, f.radius], i * 4);
			this.lookData.set([f.angle, f.seed, f.size, f.alpha], i * 4);
		});
	}

	step() {
		const gl = this.gl;
		const [agentA, agentB] = this.agents as [Target, Target];
		const [trailA, trailB] = this.trails as [Target, Target];
		gl.disable(gl.BLEND);

		this.use(this.agentProgram, agentB, this.active, this.active);
		this.bindTexture(this.agentProgram, "uState", agentA.texture, 0);
		this.bindTexture(this.agentProgram, "uTrail", trailA.texture, 1);
		const u = this.agentProgram.uniforms;
		gl.uniform1f(u.get("uSim")!, this.simSize);
		gl.uniform1f(u.get("uRadius")!, this.radius);
		gl.uniform1f(u.get("uSA")!, this.params.sensorAngle);
		gl.uniform1f(u.get("uSO")!, this.params.sensorOffset * this.unit);
		gl.uniform1f(u.get("uRA")!, this.params.rotate);
		gl.uniform1f(u.get("uSS")!, this.params.step * this.unit);
		gl.uniform1ui(u.get("uFrame")!, this.frame);
		gl.uniform3f(u.get("uLight")!, this.light.x, this.light.y, this.light.strength);
		gl.uniform1f(u.get("uLightR")!, this.lightRadius);
		gl.uniform1f(u.get("uCap")!, this.params.cap);
		gl.uniform1f(u.get("uScouts")!, this.params.scouts);
		gl.uniform1f(u.get("uChemo")!, this.params.chemo);
		gl.uniform1f(u.get("uRim")!, this.params.rim * this.unit);
		gl.uniform1f(u.get("uChemoCap")!, this.params.chemoCap);
		gl.uniform4fv(u.get("uFood[0]")!, this.foodData);
		gl.uniform1i(u.get("uFoodCount")!, this.foodCount);
		gl.uniform3f(u.get("uTarget")!, this.scout.x, this.scout.y, this.scout.pull);
		gl.uniform1f(u.get("uCrowd")!, this.params.crowd);
		gl.uniform1f(u.get("uCrowdAt")!, this.params.crowdAt);
		gl.uniform2f(u.get("uSated")!, this.params.satedFrom, this.params.satedTo);
		this.drawQuad();
		this.agents.reverse();

		gl.bindFramebuffer(gl.FRAMEBUFFER, trailA.framebuffer);
		gl.viewport(0, 0, this.simSize, this.simSize);
		gl.useProgram(this.depositProgram.program);
		this.bindTexture(this.depositProgram, "uState", agentB.texture, 0);
		const d = this.depositProgram.uniforms;
		gl.uniform1i(d.get("uWidth")!, this.active);
		gl.uniform1f(d.get("uSim")!, this.simSize);
		gl.uniform1f(d.get("uDeposit")!, this.params.deposit);
		gl.uniform1f(d.get("uStarve")!, this.params.starve);
		gl.enable(gl.BLEND);
		gl.blendFunc(gl.ONE, gl.ONE);
		gl.bindVertexArray(this.empty);
		gl.drawArrays(gl.POINTS, 0, this.active * this.active);
		gl.disable(gl.BLEND);

		this.use(this.diffuseProgram, trailB, this.simSize, this.simSize);
		this.bindTexture(this.diffuseProgram, "uTrail", trailA.texture, 0);
		const f = this.diffuseProgram.uniforms;
		gl.uniform1f(f.get("uSim")!, this.simSize);
		gl.uniform1f(f.get("uRadius")!, this.radius);
		gl.uniform1f(f.get("uDecay")!, this.params.decay);
		gl.uniform1f(f.get("uDiffuse")!, this.params.diffuse);
		gl.uniform1f(f.get("uChemoDecay")!, this.params.chemoDecay);
		gl.uniform1f(f.get("uLocal")!, this.params.local);
		gl.uniform1f(f.get("uVeinDecay")!, this.params.veinDecay);
		gl.uniform3f(f.get("uLight")!, this.light.x, this.light.y, this.light.strength);
		gl.uniform1f(f.get("uLightR")!, this.lightRadius);
		gl.uniform1f(f.get("uFoodGain")!, this.params.foodGain);
		gl.uniform4fv(f.get("uFood[0]")!, this.foodData);
		gl.uniform1i(f.get("uFoodCount")!, this.foodCount);
		this.drawQuad();
		this.trails.reverse();
		this.frame++;
	}

	readNetwork(wait: boolean): Uint8Array | null {
		const gl = this.gl;
		if (this.fence) {
			const status = gl.clientWaitSync(this.fence, 0, 0);
			if (!wait && status === gl.TIMEOUT_EXPIRED) return null;
			gl.deleteSync(this.fence);
			this.fence = null;
			gl.bindBuffer(gl.PIXEL_PACK_BUFFER, this.pbo);
			gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, this.netPixels);
			gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
			return this.netPixels;
		}
		this.use(this.netProgram, this.net, netSize, netSize);
		this.bindTexture(this.netProgram, "uTrail", this.trails[0]!.texture, 0);
		const u = this.netProgram.uniforms;
		gl.uniform1f(u.get("uSim")!, this.simSize);
		gl.uniform1f(u.get("uNet")!, netSize);
		gl.uniform1f(u.get("uScale")!, this.params.veinScale);
		this.drawQuad();
		gl.bindBuffer(gl.PIXEL_PACK_BUFFER, this.pbo);
		gl.readPixels(0, 0, netSize, netSize, gl.RGBA, gl.UNSIGNED_BYTE, 0);
		gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
		this.fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
		gl.flush();
		return wait ? this.readNetwork(true) : null;
	}

	setPath(data: Uint8Array) {
		const gl = this.gl;
		gl.bindTexture(gl.TEXTURE_2D, this.path);
		gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
		gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, netSize, netSize, gl.RG, gl.UNSIGNED_BYTE, data);
	}

	render(width: number, height: number, time: number) {
		const gl = this.gl;
		gl.bindFramebuffer(gl.FRAMEBUFFER, null);
		gl.viewport(0, 0, width, height);
		gl.useProgram(this.renderProgram.program);
		this.bindTexture(this.renderProgram, "uTrail", this.trails[0]!.texture, 0);
		const u = this.renderProgram.uniforms;
		gl.uniform2f(u.get("uRes")!, width, height);
		gl.uniform3f(u.get("uPlate")!, this.plate.x, this.plate.y, this.plate.r);
		gl.uniform1f(u.get("uSim")!, this.simSize);
		gl.uniform1f(u.get("uRadius")!, this.radius);
		gl.uniform1f(u.get("uTime")!, time);
		gl.uniform3f(u.get("uLight")!, this.light.x, this.light.y, this.light.strength);
		gl.uniform1f(u.get("uLightR")!, this.lightRadius);
		gl.uniform4fv(u.get("uFood[0]")!, this.foodData);
		gl.uniform4fv(u.get("uFoodLook[0]")!, this.lookData);
		gl.uniform1i(u.get("uFoodCount")!, this.foodCount);
		gl.uniform1f(u.get("uReveal")!, this.reveal);
		gl.uniform4f(u.get("uLens")!, this.lens.x, this.lens.y, this.lens.r, 0);
		gl.uniform3f(u.get("uLensAt")!, this.lens.ux, this.lens.uy, this.lens.span);
		gl.uniform3f(u.get("uFocus")!, this.focus.x, this.focus.y, this.focus.t);
		this.bindTexture(this.renderProgram, "uPath", this.path, 1);
		gl.uniform1f(u.get("uPathOn")!, this.pulse?.path ? 1 : 0);
		if (this.pulse) {
			gl.uniform4f(u.get("uPulse")!, this.pulse.a[0], this.pulse.a[1], this.pulse.b[0], this.pulse.b[1]);
			gl.uniform1f(u.get("uPulseT")!, this.pulse.t);
		} else {
			gl.uniform4f(u.get("uPulse")!, -2, -2, -2, -2);
			gl.uniform1f(u.get("uPulseT")!, 0);
		}
		this.drawQuad();
	}

	private use(p: Program, target: Target, w: number, h: number) {
		this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, target.framebuffer);
		this.gl.viewport(0, 0, w, h);
		this.gl.useProgram(p.program);
	}

	private bindTexture(p: Program, name: string, texture: WebGLTexture, unit: number) {
		const gl = this.gl;
		gl.activeTexture(gl.TEXTURE0 + unit);
		gl.bindTexture(gl.TEXTURE_2D, texture);
		gl.uniform1i(p.uniforms.get(name)!, unit);
	}

	private drawQuad() {
		this.gl.bindVertexArray(this.quad);
		this.gl.drawArrays(this.gl.TRIANGLES, 0, 3);
	}

	private makeQuad() {
		const gl = this.gl;
		const vao = gl.createVertexArray()!;
		gl.bindVertexArray(vao);
		const buffer = gl.createBuffer();
		gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
		gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
		gl.enableVertexAttribArray(0);
		gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
		return vao;
	}

	private target(w: number, h: number, internal: number, type: number, filter: number): Target {
		const gl = this.gl;
		const texture = gl.createTexture()!;
		gl.bindTexture(gl.TEXTURE_2D, texture);
		gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, gl.RGBA, type, null);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
		const framebuffer = gl.createFramebuffer()!;
		gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
		gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
		if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error("framebuffer");
		return { texture, framebuffer };
	}

	private compile(vs: string, fs: string): Program {
		const gl = this.gl;
		const program = gl.createProgram()!;
		for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
			const s = gl.createShader(type)!;
			gl.shaderSource(s, src);
			gl.compileShader(s);
			if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? "shader");
			gl.attachShader(program, s);
		}
		gl.bindAttribLocation(program, 0, "aPos");
		gl.linkProgram(program);
		if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? "link");
		const uniforms = new Map<string, WebGLUniformLocation>();
		const n = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS) as number;
		for (let i = 0; i < n; i++) {
			const info = gl.getActiveUniform(program, i)!;
			uniforms.set(info.name, gl.getUniformLocation(program, info.name)!);
		}
		return { program, uniforms };
	}
}
