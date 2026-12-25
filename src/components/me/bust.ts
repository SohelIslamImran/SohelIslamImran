import { DepthOrder, moveFace, musclesFor, type Head } from "../../lib/me/head";
import type { Bearing } from "../../lib/me/manner";
import type { Framing } from "../../lib/me/framing";

export interface BustView extends Framing {
	width: number;
	height: number;
	ratio: number;
}

const ROW = 128;

const VERTEX = `#version 300 es
precision highp float;
precision highp sampler2D;
layout(location = 0) in vec2 aCorner;
layout(location = 1) in uint aPoint;
uniform sampler2D uPlaces;
uniform sampler2D uFixed;
uniform vec2 uViewport;
uniform vec3 uCamera;
uniform vec3 uPivot;
uniform vec4 uTurn;
uniform float uBreath;
uniform float uLids;
out vec2 vAt;
out vec4 vColour;

mat3 turned(vec3 angle) {
	vec3 c = cos(angle);
	vec3 s = sin(angle);
	mat3 yaw = mat3(c.x, 0.0, -s.x, 0.0, 1.0, 0.0, s.x, 0.0, c.x);
	mat3 pitch = mat3(1.0, 0.0, 0.0, 0.0, c.y, s.y, 0.0, -s.y, c.y);
	mat3 roll = mat3(c.z, -s.z, 0.0, s.z, c.z, 0.0, 0.0, 0.0, 1.0);
	return roll * pitch * yaw;
}

mat3 spun(vec4 q) {
	float w = q.x, x = q.y, y = q.z, z = q.w;
	return mat3(
		1.0 - 2.0 * (y * y + z * z), 2.0 * (x * y + w * z), 2.0 * (x * z - w * y),
		2.0 * (x * y - w * z), 1.0 - 2.0 * (x * x + z * z), 2.0 * (y * z + w * x),
		2.0 * (x * z + w * y), 2.0 * (y * z - w * x), 1.0 - 2.0 * (x * x + y * y)
	);
}

void main() {
	int point = int(aPoint);
	ivec2 cell = ivec2(point % ${ROW}, point / ${ROW});
	vec3 place = texelFetch(uPlaces, cell, 0).xyz;
	ivec2 slot = ivec2(cell.x * 3, cell.y);
	vec4 size = texelFetch(uFixed, slot, 0);
	vec4 spin = texelFetch(uFixed, slot + ivec2(1, 0), 0);
	vec4 colour = texelFetch(uFixed, slot + ivec2(2, 0), 0);
	float follow = size.w;
	float eye = step(1.5, colour.a);
	colour.a -= eye * 2.0;
	colour.a *= 1.0 - eye * smoothstep(0.55, 0.95, uLids);

	mat3 turn = turned(uTurn.xyz * follow);
	vec3 at = turn * (place - uPivot) + uPivot;
	at.y += uBreath * (1.0 - follow * 0.55) * 0.0022;
	at.x += uTurn.w * clamp(at.y + 0.22, 0.0, 0.36) * 0.05;
	float depth = 1.0 - at.z;
	mat3 shape = turn * spun(normalize(spin));
	shape = mat3(shape[0] * size.x, shape[1] * size.y, shape[2] * size.z);
	mat3 spread = shape * transpose(shape);
	float near = uCamera.z / depth;
	vec3 across = vec3(near, 0.0, near * at.x / depth);
	vec3 down = vec3(0.0, -near, -near * at.y / depth);
	float a = dot(across, spread * across) + 0.18;
	float b = dot(across, spread * down);
	float d = dot(down, spread * down) + 0.18;
	float middle = (a + d) * 0.5;
	float reach = length(vec2((a - d) * 0.5, b));
	float major = middle + reach;
	float minor = max(middle - reach, 0.05);
	vec2 axis = abs(b) < 1e-5 ? (a >= d ? vec2(1.0, 0.0) : vec2(0.0, 1.0)) : normalize(vec2(b, major - a));
	vec2 offset = axis * aCorner.x * sqrt(major) * 3.0 + vec2(-axis.y, axis.x) * aCorner.y * sqrt(minor) * 3.0;
	vec2 pixel = uCamera.xy + vec2(at.x, -at.y) * near + offset;
	gl_Position = vec4(pixel.x / uViewport.x * 2.0 - 1.0, 1.0 - pixel.y / uViewport.y * 2.0, 0.0, 1.0);
	vAt = aCorner * 3.0;
	vColour = colour;
}`;

const FRAGMENT = `#version 300 es
precision highp float;
in vec2 vAt;
in vec4 vColour;
out vec4 outColour;
void main() {
	float far = dot(vAt, vAt);
	if (far > 9.0) discard;
	float alpha = vColour.a * exp(-0.5 * far);
	outColour = vec4(vColour.rgb * alpha, alpha);
}`;

function compile(gl: WebGL2RenderingContext): WebGLProgram {
	const program = gl.createProgram();
	for (const [kind, source] of [
		[gl.VERTEX_SHADER, VERTEX],
		[gl.FRAGMENT_SHADER, FRAGMENT],
	] as const) {
		const shader = gl.createShader(kind);
		if (!shader) throw new Error("No shader");
		gl.shaderSource(shader, source);
		gl.compileShader(shader);
		gl.attachShader(program, shader);
	}
	gl.linkProgram(program);
	if (!gl.getProgramParameter(program, gl.LINK_STATUS))
		throw new Error(gl.getProgramInfoLog(program) ?? "The head shader failed");
	return program;
}

function fixedTexels(head: Head, rows: number): Float32Array {
	const texels = new Float32Array(ROW * 3 * rows * 4);
	for (let i = 0; i < head.count; i++) {
		const at = i * 12;
		texels.set(head.sizes.subarray(i * 3, i * 3 + 3), at);
		texels[at + 3] = head.follows[i]!;
		texels.set(head.turns.subarray(i * 4, i * 4 + 4), at + 4);
		texels.set(head.colours.subarray(i * 4, i * 4 + 4), at + 8);
		texels[at + 11] = head.colours[i * 4 + 3]! + (head.eyes[i]! > 0.5 ? 2 : 0);
	}
	return texels;
}

export class Bust {
	#gl: WebGL2RenderingContext;
	#canvas: HTMLCanvasElement;
	#head: Head;
	#program: WebGLProgram;
	#places: Float32Array;
	#placesTexture: WebGLTexture;
	#fixedTexture: WebGLTexture;
	#order: DepthOrder;
	#orderBuffer: WebGLBuffer;
	#rows: number;
	#uniforms = new Map<string, WebGLUniformLocation | null>();

	constructor(canvas: HTMLCanvasElement, head: Head) {
		const gl = canvas.getContext("webgl2", {
			alpha: true,
			antialias: false,
			depth: false,
			powerPreference: "high-performance",
		});
		if (!gl) throw new Error("No WebGL2");
		this.#gl = gl;
		this.#canvas = canvas;
		this.#head = head;
		this.#program = compile(gl);
		this.#rows = Math.ceil(head.count / ROW);
		this.#places = new Float32Array(ROW * this.#rows * 4);
		this.#placesTexture = this.#texture(ROW, null);
		this.#fixedTexture = this.#texture(ROW * 3, fixedTexels(head, this.#rows));
		this.#order = new DepthOrder(head.count);

		const corners = gl.createBuffer();
		gl.bindBuffer(gl.ARRAY_BUFFER, corners);
		gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
		gl.enableVertexAttribArray(0);
		gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
		this.#orderBuffer = gl.createBuffer();
		gl.bindBuffer(gl.ARRAY_BUFFER, this.#orderBuffer);
		gl.bufferData(gl.ARRAY_BUFFER, head.count * 4, gl.DYNAMIC_DRAW);
		gl.enableVertexAttribArray(1);
		gl.vertexAttribIPointer(1, 1, gl.UNSIGNED_INT, 0, 0);
		gl.vertexAttribDivisor(1, 1);
		gl.enable(gl.BLEND);
		gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
	}

	#texture(width: number, data: Float32Array | null): WebGLTexture {
		const gl = this.#gl;
		const texture = gl.createTexture();
		gl.bindTexture(gl.TEXTURE_2D, texture);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
		gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, width, this.#rows, 0, gl.RGBA, gl.FLOAT, data);
		return texture;
	}

	#at(name: string) {
		let place = this.#uniforms.get(name);
		if (place === undefined) {
			place = this.#gl.getUniformLocation(this.#program, name);
			this.#uniforms.set(name, place);
		}
		return place;
	}

	draw(view: BustView, bearing: Bearing) {
		const gl = this.#gl;
		const width = Math.round(view.width * view.ratio);
		const height = Math.round(view.height * view.ratio);
		if (this.#canvas.width !== width || this.#canvas.height !== height) {
			this.#canvas.width = width;
			this.#canvas.height = height;
		}
		const muscles = musclesFor(bearing);
		moveFace(this.#head, muscles, this.#places);
		const order = this.#order.sort(this.#head, this.#places, bearing);

		gl.viewport(0, 0, width, height);
		gl.clearColor(0, 0, 0, 0);
		gl.clear(gl.COLOR_BUFFER_BIT);
		gl.useProgram(this.#program);
		gl.activeTexture(gl.TEXTURE0);
		gl.bindTexture(gl.TEXTURE_2D, this.#placesTexture);
		gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, ROW, this.#rows, gl.RGBA, gl.FLOAT, this.#places);
		gl.activeTexture(gl.TEXTURE1);
		gl.bindTexture(gl.TEXTURE_2D, this.#fixedTexture);
		gl.bindBuffer(gl.ARRAY_BUFFER, this.#orderBuffer);
		gl.bufferSubData(gl.ARRAY_BUFFER, 0, order);

		const scale = view.scale * view.ratio;
		gl.uniform1i(this.#at("uPlaces"), 0);
		gl.uniform1i(this.#at("uFixed"), 1);
		gl.uniform2f(this.#at("uViewport"), width, height);
		gl.uniform3f(this.#at("uCamera"), view.x * view.ratio, view.y * view.ratio, scale);
		gl.uniform3f(this.#at("uPivot"), ...this.#head.pivot);
		gl.uniform4f(this.#at("uTurn"), bearing.yaw, bearing.pitch, bearing.roll, bearing.lean);
		gl.uniform1f(this.#at("uBreath"), bearing.breath);
		gl.uniform1f(this.#at("uLids"), Math.max(bearing.face.lidLeft, bearing.face.lidRight));
		gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.#head.count);
	}

	dispose() {
		const gl = this.#gl;
		gl.deleteTexture(this.#placesTexture);
		gl.deleteTexture(this.#fixedTexture);
		gl.deleteBuffer(this.#orderBuffer);
		gl.deleteProgram(this.#program);
	}
}
