import type { Rgb } from "../../../src/lib/wisp/palette";

const VERTEX = `#version 300 es
void main() {
	vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
	gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

export const MAX_LIGHTS = 16;
export const MAX_RIPPLES = 6;

const FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 uRes;
uniform float uScale;
uniform float uTime;
uniform float uScroll;
uniform float uTotal;
uniform float uView;
uniform float uSpeed;
uniform vec4 uWisp;
uniform vec3 uGlow;
uniform vec4 uLights[${MAX_LIGHTS}];
uniform vec3 uLightCol[${MAX_LIGHTS}];
uniform int uLightCount;
uniform vec4 uRipples[${MAX_RIPPLES}];
uniform float uCalm;
uniform float uNight;
out vec4 o;

float hash(vec2 p) {
	p = fract(p * vec2(123.34, 456.21));
	p += dot(p, p + 45.32);
	return fract(p.x * p.y);
}

float noise(vec2 p) {
	vec2 i = floor(p);
	vec2 f = fract(p);
	vec2 u = f * f * (3.0 - 2.0 * f);
	return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}

float fbm(vec2 p) {
	float v = 0.0;
	float a = 0.5;
	for (int i = 0; i < 4; i++) {
		v += a * noise(p);
		p = p * 2.03 + vec2(1.7, 9.2);
		a *= 0.5;
	}
	return v;
}

vec3 waterAt(float d) {
	vec3 c0 = vec3(0.105, 0.300, 0.370);
	vec3 c1 = vec3(0.045, 0.165, 0.250);
	vec3 c2 = vec3(0.022, 0.078, 0.150);
	vec3 c3 = vec3(0.012, 0.045, 0.070);
	vec3 c4 = vec3(0.010, 0.032, 0.036);
	vec3 c = mix(c0, c1, smoothstep(0.0, 0.12, d));
	c = mix(c, c2, smoothstep(0.1, 0.4, d));
	c = mix(c, c3, smoothstep(0.38, 0.78, d));
	c = mix(c, c4, smoothstep(0.82, 1.0, d));
	return c;
}

float caustic(vec2 p, float t) {
	vec2 q = p;
	float c = 0.0;
	for (int i = 0; i < 3; i++) {
		float fi = float(i);
		q += vec2(sin(q.y * 1.3 + t * (0.6 + fi * 0.2) + fi), cos(q.x * 1.1 - t * (0.5 + fi * 0.15) + fi * 2.0)) * 0.45;
		c += abs(sin(q.x * 1.7 + q.y * 1.3));
	}
	c /= 3.0;
	return pow(1.0 - c, 6.0);
}

float snow(vec2 px, float world, float t, float cell, float par, float seed, float streak) {
	vec2 p = vec2(px.x, world * par - t * (6.0 + seed * 4.0)) / cell;
	vec2 id = floor(p);
	vec2 f = fract(p);
	float h = hash(id + seed);
	if (h > 0.22) return 0.0;
	vec2 c = vec2(hash(id + seed + 3.1), hash(id + seed + 7.7));
	c += 0.12 * vec2(sin(t * 0.3 + h * 40.0), cos(t * 0.25 + h * 30.0));
	vec2 d = (f - c) * cell;
	d.y /= 1.0 + streak * par;
	float size = 0.6 + h * 3.6;
	return smoothstep(size, 0.0, length(d)) * (0.4 + 0.6 * fract(h * 13.0));
}

void main() {
	vec2 px = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) / uScale;
	float t = uTime * (1.0 - uCalm * 0.85);
	float world = uScroll + px.y;
	float d = clamp(world / uTotal, 0.0, 1.0);
	vec3 col = waterAt(d);
	col *= mix(1.0, 0.72, uNight);

	float sun = exp(-world / (uView * 1.15));
	if (sun > 0.02) {
		float rx = px.x + px.y * 0.38;
		float rays = fbm(vec2(rx * 0.006, t * 0.05)) * fbm(vec2(rx * 0.017 + 3.0, t * 0.08));
		rays = smoothstep(0.2, 0.62, rays);
		col += vec3(0.42, 0.72, 0.78) * rays * sun * 0.26 * mix(1.0, 0.4, uNight);
		vec2 cp = vec2(px.x, world * 1.6) * 0.0105;
		float ca = caustic(cp, t * 0.9) + 0.6 * caustic(cp * 1.9 + 4.0, t * 1.2);
		col += vec3(0.55, 0.88, 0.9) * ca * pow(sun, 1.6) * 0.22;
	}

	float surface = smoothstep(uView * 0.07, 0.0, world);
	if (surface > 0.0) {
		float shimmer = 0.5 + 0.5 * sin(px.x * 0.035 + t * 1.6 + fbm(vec2(px.x * 0.01, t * 0.3)) * 6.0);
		col += vec3(0.7, 0.92, 0.95) * surface * (0.18 + 0.22 * shimmer);
	}

	float haze = fbm(vec2(px.x * 0.0022, world * 0.0018) + vec2(t * 0.01, 0.0));
	col += vec3(0.04, 0.08, 0.12) * (haze - 0.4) * (1.0 - d * 0.6);

	float streak = min(abs(uSpeed) * 0.18, 6.0);
	float flakes = snow(px, world, t, 90.0, 1.0, 1.0, streak) * 0.5;
	flakes += snow(px, world, t, 140.0, 0.82, 4.0, streak) * 0.32;
	flakes += snow(px, world, t, 60.0, 1.18, 9.0, streak) * 0.6;
	col += vec3(0.55, 0.76, 0.72) * flakes * (0.3 + 0.35 * (1.0 - d));

	float floorY = uTotal - uView * 0.75;
	float bed = smoothstep(floorY - uView * 0.25, floorY + uView * 0.35, world);
	if (bed > 0.0) {
		float dunes = fbm(vec2(px.x * 0.004, world * 0.012)) * 0.6 + fbm(vec2(px.x * 0.02 + world * 0.004, world * 0.05)) * 0.4;
		float ridges = 0.5 + 0.5 * sin(px.x * 0.03 + dunes * 9.0 + world * 0.02);
		vec3 silt = mix(vec3(0.07, 0.085, 0.072), vec3(0.2, 0.19, 0.14), dunes) * (0.75 + 0.3 * ridges);
		float glint = caustic(vec2(px.x, world * 2.2) * 0.006, t * 0.4);
		silt += vec3(0.16, 0.2, 0.16) * glint * 0.35;
		float rim = exp(-abs(world - floorY) / (uView * 0.06));
		col = mix(col, silt, bed * 0.92);
		col += vec3(0.1, 0.16, 0.14) * rim * 0.35;
	}

	vec2 wp = uWisp.xy;
	float wr = max(uWisp.z, 1.0);
	float dw = length(px - wp);
	float lantern = exp(-dw / (wr * 3.2)) * 0.55 + exp(-dw / (wr * 9.0)) * 0.22;
	col += uGlow * lantern * uWisp.w * (0.55 + 0.6 * d);

	for (int i = 0; i < ${MAX_LIGHTS}; i++) {
		if (i >= uLightCount) break;
		vec4 l = uLights[i];
		float dl = length(px - l.xy);
		float g = exp(-dl / (l.z * 1.6)) * 0.42 + exp(-dl / (l.z * 5.0)) * 0.16;
		col += uLightCol[i] * g * l.w;
	}

	for (int i = 0; i < ${MAX_RIPPLES}; i++) {
		vec4 r = uRipples[i];
		if (r.w <= 0.0) continue;
		float age = uTime - r.z;
		if (age < 0.0 || age > 2.6) continue;
		float rad = age * 170.0;
		float dr = length(px - r.xy) - rad;
		float ring = exp(-dr * dr / 90.0) * (1.0 - age / 2.6);
		col += vec3(0.55, 0.85, 0.95) * ring * r.w * 0.16;
	}

	vec2 uv = px / (uRes / uScale);
	float vig = smoothstep(1.25, 0.35, length((uv - 0.5) * vec2(1.1, 1.0)));
	col *= mix(0.62, 1.0, vig);
	col += (hash(gl_FragCoord.xy) - 0.5) / 255.0 * 2.0;
	o = vec4(col, 1.0);
}`;

export interface WorldFrame {
	time: number;
	scroll: number;
	total: number;
	view: number;
	speed: number;
	wisp: [number, number, number, number];
	glow: Rgb;
	lights: { x: number; y: number; r: number; w: number; color: Rgb }[];
	ripples: { x: number; y: number; at: number; w: number }[];
	calm: number;
	night: number;
}

export class World {
	#gl: WebGL2RenderingContext;
	#canvas: HTMLCanvasElement;
	#program: WebGLProgram;
	#loc: Record<string, WebGLUniformLocation | null> = {};
	#scale = 0.5;
	#lights = new Float32Array(MAX_LIGHTS * 4);
	#lightCol = new Float32Array(MAX_LIGHTS * 3);
	#ripples = new Float32Array(MAX_RIPPLES * 4);

	static create(canvas: HTMLCanvasElement): World | undefined {
		const gl = canvas.getContext("webgl2", {
			antialias: false,
			alpha: false,
			depth: false,
			stencil: false,
			powerPreference: "low-power",
		});
		if (!gl) return undefined;
		const vs = gl.createShader(gl.VERTEX_SHADER);
		const fs = gl.createShader(gl.FRAGMENT_SHADER);
		const program = gl.createProgram();
		if (!vs || !fs || !program) return undefined;
		gl.shaderSource(vs, VERTEX);
		gl.shaderSource(fs, FRAGMENT);
		gl.compileShader(vs);
		gl.compileShader(fs);
		gl.attachShader(program, vs);
		gl.attachShader(program, fs);
		gl.linkProgram(program);
		if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
			console.warn(gl.getShaderInfoLog(fs) ?? gl.getProgramInfoLog(program));
			return undefined;
		}
		return new World(gl, canvas, program);
	}

	private constructor(
		gl: WebGL2RenderingContext,
		canvas: HTMLCanvasElement,
		program: WebGLProgram,
	) {
		this.#gl = gl;
		this.#canvas = canvas;
		this.#program = program;
		gl.useProgram(program);
		gl.bindVertexArray(gl.createVertexArray());
		const names = [
			"uRes",
			"uScale",
			"uTime",
			"uScroll",
			"uTotal",
			"uView",
			"uSpeed",
			"uWisp",
			"uGlow",
			"uLights",
			"uLightCol",
			"uLightCount",
			"uRipples",
			"uCalm",
			"uNight",
		];
		for (const name of names) this.#loc[name] = gl.getUniformLocation(program, name);
	}

	resize(width: number, height: number, dpr: number) {
		this.#scale = Math.min(dpr, 1) * (width * height > 1_600_000 ? 0.42 : 0.55);
		const w = Math.max(1, Math.round(width * this.#scale));
		const h = Math.max(1, Math.round(height * this.#scale));
		if (this.#canvas.width !== w || this.#canvas.height !== h) {
			this.#canvas.width = w;
			this.#canvas.height = h;
		}
		this.#gl.viewport(0, 0, w, h);
	}

	render(f: WorldFrame) {
		const gl = this.#gl;
		const loc = this.#loc;
		gl.useProgram(this.#program);
		gl.uniform2f(loc.uRes!, this.#canvas.width, this.#canvas.height);
		gl.uniform1f(loc.uScale!, this.#scale);
		gl.uniform1f(loc.uTime!, f.time);
		gl.uniform1f(loc.uScroll!, f.scroll);
		gl.uniform1f(loc.uTotal!, f.total);
		gl.uniform1f(loc.uView!, f.view);
		gl.uniform1f(loc.uSpeed!, f.speed);
		gl.uniform4fv(loc.uWisp!, f.wisp);
		gl.uniform3fv(loc.uGlow!, f.glow);
		const count = Math.min(MAX_LIGHTS, f.lights.length);
		for (let i = 0; i < count; i++) {
			const l = f.lights[i]!;
			this.#lights.set([l.x, l.y, l.r, l.w], i * 4);
			this.#lightCol.set(l.color, i * 3);
		}
		gl.uniform4fv(loc.uLights!, this.#lights);
		gl.uniform3fv(loc.uLightCol!, this.#lightCol);
		gl.uniform1i(loc.uLightCount!, count);
		this.#ripples.fill(0);
		f.ripples
			.slice(-MAX_RIPPLES)
			.forEach((r, i) => this.#ripples.set([r.x, r.y, r.at, r.w], i * 4));
		gl.uniform4fv(loc.uRipples!, this.#ripples);
		gl.uniform1f(loc.uCalm!, f.calm);
		gl.uniform1f(loc.uNight!, f.night);
		gl.drawArrays(gl.TRIANGLES, 0, 3);
	}
}
