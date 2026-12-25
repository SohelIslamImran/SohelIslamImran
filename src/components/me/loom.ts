import { FEATURE_LIMIT, sewFeatures, type Expression } from "../../lib/me/features";
import { NECK_PIVOT, type FaceStitch } from "../../lib/me/likeness";
import type { QuiltField, ThreadPose } from "../../lib/me/quilt";

export interface Pose {
	yaw: number;
	pitch: number;
	roll: number;
	lean: number;
	breath: number;
	jaw: number;
	brow: number;
	cheek: number;
}

export interface View {
	width: number;
	height: number;
	ratio: number;
	x: number;
	y: number;
	scale: number;
}

export interface Cloth {
	paper: [number, number, number];
	dark: boolean;
}

export interface LoomFrame {
	time: number;
	view: View;
	pose: Pose;
	face: Expression;
	sewn: number;
	resew: number;
	voice: number;
	pulse: number;
	lightX: number;
	lightY: number;
}

const STITCH_FRAGMENT = `#version 300 es
precision highp float;
in vec2 vAt;
in vec2 vSize;
in vec3 vColour;
in vec2 vTangent;
in float vGrain;
uniform vec3 uLight;
uniform float uPixel;
out vec4 outColour;
void main() {
	vec2 p = vAt * vSize;
	float over = max(0.0, abs(p.x) - (vSize.x - vSize.y));
	float d = length(vec2(over, p.y));
	float alpha = clamp((vSize.y - d) / uPixel + 0.5, 0.0, 1.0);
	if (alpha <= 0.0) discard;
	float v = p.y / vSize.y;
	float dome = sqrt(max(0.0, 1.0 - v * v));
	vec2 across = vec2(-vTangent.y, vTangent.x);
	vec3 normal = normalize(vec3(across * v * 0.95 + vTangent * (vAt.x * 0.28), dome + 0.25));
	float ply = sin((p.x * 1.5 + p.y * 1.9) * 1.7 + vGrain * 6.0) * smoothstep(2.4, 0.7, uPixel);
	float diffuse = max(0.0, dot(normal, normalize(uLight)));
	float along = dot(vTangent, normalize(uLight.xy + vec2(0.0001)));
	float satin = pow(max(0.0, 1.0 - along * along), 6.0) * pow(dome, 3.0);
	vec3 colour = vColour * (0.62 + diffuse * 0.5 + ply * 0.045);
	colour += (vColour * 0.55 + 0.05) * satin * 0.26;
	colour *= mix(0.72, 1.0, smoothstep(1.0, 0.45, abs(v)));
	outColour = vec4(colour * alpha, alpha);
}`;

const PROJECT = `
uniform vec2 uViewport;
uniform vec3 uCamera;
uniform float uPixel;
vec4 toClip(vec2 world) {
	vec2 px = uCamera.xy + world * uCamera.z;
	return vec4(px.x / uViewport.x * 2.0 - 1.0, 1.0 - px.y / uViewport.y * 2.0, 0.0, 1.0);
}`;

const BODY_VERTEX = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aCorner;
layout(location = 1) in vec3 aPlace;
layout(location = 2) in vec4 aShape;
layout(location = 3) in vec4 aColour;
layout(location = 4) in vec4 aWeight;
uniform vec4 uTurn;
uniform vec4 uFlesh;
uniform float uSewn;
uniform float uTime;
uniform float uBreath;
out vec2 vAt;
out vec2 vSize;
out vec3 vColour;
out vec2 vTangent;
out float vGrain;
${PROJECT}
const vec3 PIVOT = vec3(${NECK_PIVOT.x}.0, ${NECK_PIVOT.y}.0, ${NECK_PIVOT.z}.0);
vec3 pose(vec3 p) {
	p.y += aWeight.y * uFlesh.x * 23.0;
	p.y -= aWeight.z * uFlesh.y * 8.0;
	p.y -= aWeight.w * uFlesh.z * 6.0;
	vec3 q = p - PIVOT;
	float yaw = uTurn.x * aWeight.x;
	float pitch = uTurn.y * aWeight.x;
	float roll = uTurn.z * aWeight.x;
	q.xz = vec2(q.x * cos(yaw) + q.z * sin(yaw), q.z * cos(yaw) - q.x * sin(yaw));
	q.yz = vec2(q.y * cos(pitch) + q.z * sin(pitch), q.z * cos(pitch) - q.y * sin(pitch));
	q.xy = vec2(q.x * cos(roll) - q.y * sin(roll), q.x * sin(roll) + q.y * cos(roll));
	q *= 1.0 + q.z * 0.00035;
	p = q + PIVOT;
	float low = clamp((800.0 - p.y) / 330.0, 0.0, 1.0);
	p.y -= uBreath * low * 3.4;
	p.x += uTurn.w * clamp((800.0 - p.y) / 700.0, 0.0, 1.2) * 26.0;
	return p;
}
void main() {
	float t = clamp((uSewn * 1.12 - aShape.w) / 0.12, 0.0, 1.0);
	float drawn = t * t * (3.0 - 2.0 * t);
	vec2 tangent = vec2(cos(aShape.x), sin(aShape.x));
	vec3 a = pose(aPlace);
	vec3 b = pose(aPlace + vec3(tangent, 0.0));
	tangent = normalize(b.xy - a.xy);
	vec2 size = vec2(aShape.y * drawn, aShape.z) * 0.5;
	size.x = max(size.x, size.y * drawn);
	size.y *= step(0.01, drawn);
	vec2 centre = a.xy + tangent * (1.0 - drawn) * 34.0;
	vec2 pad = size + uPixel;
	vec2 across = vec2(-tangent.y, tangent.x);
	vec2 world = centre + tangent * aCorner.x * pad.x + across * aCorner.y * pad.y;
	gl_Position = toClip(world);
	vAt = aCorner * pad / max(size, vec2(0.001));
	vSize = size;
	vColour = aColour.rgb;
	vTangent = tangent;
	vGrain = aColour.a;
}`;

const THREAD_VERTEX = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aCorner;
layout(location = 1) in vec4 aFrom;
layout(location = 2) in vec4 aTo;
layout(location = 3) in vec4 aFromColour;
layout(location = 4) in vec4 aToColour;
layout(location = 5) in vec4 aExtra;
uniform float uResew;
uniform float uTime;
uniform float uSewn;
uniform vec2 uVoice;
out vec2 vAt;
out vec2 vSize;
out vec3 vColour;
out vec2 vTangent;
out float vGrain;
${PROJECT}
void main() {
	float t = clamp((uResew * 1.7 - aExtra.x * 0.7), 0.0, 1.0);
	float e = t * t * t * (t * (t * 6.0 - 15.0) + 10.0);
	vec2 from = aFrom.xy;
	vec2 to = aTo.xy;
	vec2 way = to - from;
	float far = length(way);
	vec2 side = far > 0.5 ? vec2(-way.y, way.x) / far : vec2(0.0);
	float arc = sin(e * 3.14159) * min(far * 0.22, 130.0) * (aExtra.x > 0.5 ? 1.0 : -1.0);
	vec2 centre = mix(from, to, e) + side * arc;
	float quilt = mix(aExtra.y, aExtra.z, e);
	float wave = sin(quilt * 0.055 - uTime * 7.0) * exp(-quilt * 0.0035);
	vec2 outward = normalize(centre - vec2(400.0, 420.0));
	float isQuilt = step(0.5, quilt);
	centre += outward * wave * uVoice.x * 15.0 * isQuilt;
	centre += outward * sin(quilt * 0.02 - uTime * 0.7) * 1.6 * isQuilt;
	float flight = sin(e * 3.14159) * step(1.0, far);
	float turn = mix(aFrom.z, aTo.z, e);
	vec2 tangent = vec2(cos(turn), sin(turn));
	vec2 going = normalize(way + 0.0001);
	tangent = normalize(mix(tangent, going * sign(dot(going, tangent) + 0.001), flight * 0.85));
	float length_ = mix(aFrom.w, aTo.w, e) * (1.0 + flight * 0.9);
	float width = mix(aFromColour.a, aToColour.a, e) * 25.5;
	float intro = smoothstep(0.0, 1.0, clamp(uSewn * 2.2 - 1.0 - quilt * 0.0009, 0.0, 1.0));
	vec2 size = vec2(length_ * intro, width) * 0.5;
	size.y *= step(0.05, size.x);
	vec2 pad = size + uPixel;
	vec2 across = vec2(-tangent.y, tangent.x);
	gl_Position = toClip(centre + tangent * aCorner.x * pad.x + across * aCorner.y * pad.y);
	vAt = aCorner * pad / max(size, vec2(0.001));
	vSize = size;
	vColour = mix(aFromColour.rgb, aToColour.rgb, e);
	vColour = mix(vColour, vColour * 1.25 + 0.06, isQuilt * uVoice.x * clamp(wave, 0.0, 1.0));
	vTangent = tangent;
	vGrain = aExtra.x;
}`;

const CLOTH_VERTEX = `#version 300 es
layout(location = 0) in vec2 aCorner;
void main() { gl_Position = vec4(aCorner, 0.0, 1.0); }`;

const CLOTH_FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 uViewport;
uniform vec3 uCamera;
uniform float uPixel;
uniform vec3 uPaper;
uniform float uDark;
uniform float uTime;
uniform float uSewn;
uniform vec2 uVoice;
uniform vec3 uLight;
uniform sampler2D uField;
uniform vec4 uFieldBox;
out vec4 outColour;
float distanceAt(vec2 world) {
	return texture(uField, (world - uFieldBox.xy) / uFieldBox.zw).r;
}
float relief(vec2 world) {
	float d = distanceAt(world);
	float wave = sin(d * 0.055 - uTime * 7.0) * exp(-d * 0.0035) * uVoice.x;
	return cos((d - 26.0) / 40.0 * 6.28318 + wave * 0.8) * smoothstep(0.0, 26.0, d) * exp(-d * 0.0011);
}
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main() {
	vec2 frag = vec2(gl_FragCoord.x, uViewport.y - gl_FragCoord.y);
	vec2 world = (frag - uCamera.xy) / uCamera.z;
	float step_ = 3.0;
	float here = relief(world);
	vec2 slope = vec2(relief(world + vec2(step_, 0.0)) - here, relief(world + vec2(0.0, step_)) - here) / step_;
	float puff = dot(slope, -normalize(uLight.xy + vec2(0.0001))) * 1.5;
	vec2 weft = world / 2.6;
	vec2 cell = floor(weft);
	vec2 inCell = fract(weft) - 0.5;
	float over = mod(cell.x + cell.y, 2.0);
	float yarn = over > 0.5 ? 1.0 - inCell.y * inCell.y * 4.0 : 1.0 - inCell.x * inCell.x * 4.0;
	float fine = smoothstep(1.4, 0.35, uPixel / 2.6);
	float slub = hash(over > 0.5 ? vec2(floor(cell.x / 9.0), cell.y) : vec2(cell.x, floor(cell.y / 9.0))) - 0.5;
	float weave = (yarn - 0.66) * 0.085 * fine + slub * 0.022;
	float d = distanceAt(world);
	float shade = exp(-max(d, 0.0) * 0.03) * mix(0.16, 0.34, uDark) * uSewn;
	float sit = here * 0.022 * uSewn;
	vec3 colour = uPaper;
	colour += (weave + puff * mix(0.3, 0.22, uDark) * uSewn + sit) * mix(1.0, 0.75, uDark);
	colour *= 1.0 - shade;
	vec2 middle = (frag / uViewport - vec2(0.5, 0.45)) * vec2(1.0, 0.8);
	colour *= 1.0 - dot(middle, middle) * mix(0.1, 0.5, uDark);
	outColour = vec4(colour, 1.0);
}`;

function compile(gl: WebGL2RenderingContext, vertex: string, fragment: string): WebGLProgram {
	const program = gl.createProgram();
	for (const [type, source] of [
		[gl.VERTEX_SHADER, vertex],
		[gl.FRAGMENT_SHADER, fragment],
	] as const) {
		const shader = gl.createShader(type)!;
		gl.shaderSource(shader, source);
		gl.compileShader(shader);
		gl.attachShader(program, shader);
		gl.deleteShader(shader);
	}
	gl.linkProgram(program);
	if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
		const log = gl
			.getAttachedShaders(program)
			?.map((shader) => gl.getShaderInfoLog(shader))
			.join("\n");
		throw new Error(gl.getProgramInfoLog(program) || log || "The shader did not link");
	}
	return program;
}

class Uniforms {
	#gl: WebGL2RenderingContext;
	#program: WebGLProgram;
	#at = new Map<string, WebGLUniformLocation | null>();
	constructor(gl: WebGL2RenderingContext, program: WebGLProgram) {
		this.#gl = gl;
		this.#program = program;
	}
	at(name: string) {
		let location = this.#at.get(name);
		if (location === undefined) {
			location = this.#gl.getUniformLocation(this.#program, name);
			this.#at.set(name, location);
		}
		return location;
	}
}

const BODY_BYTES = 36;
const THREAD_BYTES = 52;

function writeBody(view: DataView, index: number, stitch: FaceStitch, grain: number) {
	const at = index * BODY_BYTES;
	view.setFloat32(at, stitch.x, true);
	view.setFloat32(at + 4, stitch.y, true);
	view.setFloat32(at + 8, stitch.z, true);
	view.setFloat32(at + 12, stitch.angle, true);
	view.setFloat32(at + 16, stitch.length, true);
	view.setFloat32(at + 20, stitch.width, true);
	view.setFloat32(at + 24, stitch.order, true);
	view.setUint8(at + 28, stitch.r);
	view.setUint8(at + 29, stitch.g);
	view.setUint8(at + 30, stitch.b);
	view.setUint8(at + 31, grain);
	view.setUint8(at + 32, stitch.head * 255);
	view.setUint8(at + 33, stitch.jaw * 255);
	view.setUint8(at + 34, stitch.brow * 255);
	view.setUint8(at + 35, stitch.cheek * 255);
}

interface Batch {
	array: WebGLVertexArrayObject;
	buffer: WebGLBuffer;
	count: number;
}

export class Loom {
	#gl: WebGL2RenderingContext;
	#canvas: HTMLCanvasElement;
	#corner: WebGLBuffer;
	#body: { program: WebGLProgram; uniforms: Uniforms };
	#thread: { program: WebGLProgram; uniforms: Uniforms };
	#cloth: { program: WebGLProgram; uniforms: Uniforms };
	#clothArray: WebGLVertexArrayObject;
	#portrait: Batch | undefined;
	#features: Batch;
	#threads: Batch;
	#featureBytes = new DataView(new ArrayBuffer(FEATURE_LIMIT * BODY_BYTES));
	#field: WebGLTexture | undefined;
	#fieldBox: [number, number, number, number] = [0, 0, 1, 1];
	#look: Cloth = { paper: [1, 1, 1], dark: false };

	constructor(canvas: HTMLCanvasElement) {
		const gl = canvas.getContext("webgl2", {
			alpha: false,
			antialias: false,
			powerPreference: "high-performance",
		});
		if (!gl) throw new Error("WebGL2 is unavailable");
		this.#gl = gl;
		this.#canvas = canvas;
		this.#corner = gl.createBuffer();
		gl.bindBuffer(gl.ARRAY_BUFFER, this.#corner);
		gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
		const make = (vertex: string, fragment: string) => {
			const program = compile(gl, vertex, fragment);
			return { program, uniforms: new Uniforms(gl, program) };
		};
		this.#body = make(BODY_VERTEX, STITCH_FRAGMENT);
		this.#thread = make(THREAD_VERTEX, STITCH_FRAGMENT);
		this.#cloth = make(CLOTH_VERTEX, CLOTH_FRAGMENT);
		this.#clothArray = gl.createVertexArray();
		gl.bindVertexArray(this.#clothArray);
		this.#cornerAttribute();
		this.#features = this.#bodyBatch();
		gl.bufferData(gl.ARRAY_BUFFER, this.#featureBytes.byteLength, gl.DYNAMIC_DRAW);
		this.#threads = this.#threadBatch();
	}

	#cornerAttribute() {
		const gl = this.#gl;
		gl.bindBuffer(gl.ARRAY_BUFFER, this.#corner);
		gl.enableVertexAttribArray(0);
		gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
	}

	#batch(stride: number, layout: readonly (readonly [number, number, number])[]): Batch {
		const gl = this.#gl;
		const array = gl.createVertexArray();
		gl.bindVertexArray(array);
		this.#cornerAttribute();
		const buffer = gl.createBuffer();
		gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
		layout.forEach(([size, type, offset], index) => {
			const location = index + 1;
			gl.enableVertexAttribArray(location);
			gl.vertexAttribPointer(location, size, type, type === gl.UNSIGNED_BYTE, stride, offset);
			gl.vertexAttribDivisor(location, 1);
		});
		return { array, buffer, count: 0 };
	}

	#bodyBatch() {
		const { FLOAT, UNSIGNED_BYTE } = this.#gl;
		return this.#batch(BODY_BYTES, [
			[3, FLOAT, 0],
			[4, FLOAT, 12],
			[4, UNSIGNED_BYTE, 28],
			[4, UNSIGNED_BYTE, 32],
		]);
	}

	#threadBatch() {
		const { FLOAT, UNSIGNED_BYTE } = this.#gl;
		return this.#batch(THREAD_BYTES, [
			[4, FLOAT, 0],
			[4, FLOAT, 16],
			[4, UNSIGNED_BYTE, 32],
			[4, UNSIGNED_BYTE, 36],
			[3, FLOAT, 40],
		]);
	}

	setPortrait(stitches: readonly FaceStitch[]) {
		const gl = this.#gl;
		this.#portrait ??= this.#bodyBatch();
		const bytes = new DataView(new ArrayBuffer(stitches.length * BODY_BYTES));
		stitches.forEach((stitch, index) => writeBody(bytes, index, stitch, (index * 73) & 255));
		gl.bindBuffer(gl.ARRAY_BUFFER, this.#portrait.buffer);
		gl.bufferData(gl.ARRAY_BUFFER, bytes, gl.STATIC_DRAW);
		this.#portrait.count = stitches.length;
	}

	setField(field: QuiltField) {
		const gl = this.#gl;
		this.#field ??= gl.createTexture();
		this.#fieldBox = [field.x, field.y, field.width, field.height];
		gl.bindTexture(gl.TEXTURE_2D, this.#field);
		gl.texImage2D(
			gl.TEXTURE_2D,
			0,
			gl.R16F,
			field.columns,
			field.rows,
			0,
			gl.RED,
			gl.FLOAT,
			field.distance,
		);
		for (const [name, value] of [
			[gl.TEXTURE_MIN_FILTER, gl.LINEAR],
			[gl.TEXTURE_MAG_FILTER, gl.LINEAR],
			[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
			[gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
		] as const)
			gl.texParameteri(gl.TEXTURE_2D, name, value);
	}

	setThreads(from: readonly ThreadPose[], to: readonly ThreadPose[]) {
		const gl = this.#gl;
		const bytes = new DataView(new ArrayBuffer(to.length * THREAD_BYTES));
		to.forEach((next, index) => {
			const last = from[index] ?? next;
			const at = index * THREAD_BYTES;
			[last, next].forEach((pose, which) => {
				const place = at + which * 16;
				bytes.setFloat32(place, pose.x, true);
				bytes.setFloat32(place + 4, pose.y, true);
				bytes.setFloat32(place + 8, pose.angle, true);
				bytes.setFloat32(place + 12, pose.length, true);
				const paint = at + 32 + which * 4;
				bytes.setUint8(paint, pose.r);
				bytes.setUint8(paint + 1, pose.g);
				bytes.setUint8(paint + 2, pose.b);
				bytes.setUint8(paint + 3, Math.min(255, pose.width * 10));
			});
			bytes.setFloat32(at + 40, ((index * 7919) % 1000) / 1000, true);
			bytes.setFloat32(at + 44, last.quilt, true);
			bytes.setFloat32(at + 48, next.quilt, true);
		});
		gl.bindBuffer(gl.ARRAY_BUFFER, this.#threads.buffer);
		gl.bufferData(gl.ARRAY_BUFFER, bytes, gl.DYNAMIC_DRAW);
		this.#threads.count = to.length;
	}

	setCloth(cloth: Cloth) {
		this.#look = cloth;
	}

	draw(frame: LoomFrame) {
		const gl = this.#gl;
		const { view, pose, face } = frame;
		const width = Math.round(view.width * view.ratio);
		const height = Math.round(view.height * view.ratio);
		if (this.#canvas.width !== width || this.#canvas.height !== height) {
			this.#canvas.width = width;
			this.#canvas.height = height;
		}
		gl.viewport(0, 0, width, height);
		const pixel = 1 / (view.scale * view.ratio);
		const common = ({ program, uniforms }: { program: WebGLProgram; uniforms: Uniforms }) => {
			gl.useProgram(program);
			gl.uniform2f(uniforms.at("uViewport"), width, height);
			gl.uniform3f(
				uniforms.at("uCamera"),
				view.x * view.ratio,
				view.y * view.ratio,
				view.scale * view.ratio,
			);
			gl.uniform1f(uniforms.at("uPixel"), pixel);
			gl.uniform1f(uniforms.at("uTime"), frame.time);
			gl.uniform1f(uniforms.at("uSewn"), frame.sewn);
			gl.uniform2f(uniforms.at("uVoice"), frame.voice, frame.pulse);
			gl.uniform3f(uniforms.at("uLight"), frame.lightX, frame.lightY, 0.85);
			return uniforms;
		};

		gl.disable(gl.BLEND);
		const cloth = common(this.#cloth);
		gl.uniform3f(cloth.at("uPaper"), ...this.#look.paper);
		gl.uniform1f(cloth.at("uDark"), this.#look.dark ? 1 : 0);
		gl.uniform4f(cloth.at("uFieldBox"), ...this.#fieldBox);
		if (this.#field) gl.bindTexture(gl.TEXTURE_2D, this.#field);
		gl.bindVertexArray(this.#clothArray);
		gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

		gl.enable(gl.BLEND);
		gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
		if (this.#threads.count) {
			const uniforms = common(this.#thread);
			gl.uniform1f(uniforms.at("uResew"), frame.resew);
			gl.bindVertexArray(this.#threads.array);
			gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.#threads.count);
		}

		if (!this.#portrait?.count) return;
		const body = common(this.#body);
		gl.uniform4f(body.at("uTurn"), pose.yaw, pose.pitch, pose.roll, pose.lean);
		gl.uniform4f(body.at("uFlesh"), pose.jaw, pose.brow, pose.cheek, 0);
		gl.uniform1f(body.at("uBreath"), pose.breath);
		gl.bindVertexArray(this.#portrait.array);
		gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.#portrait.count);

		let count = 0;
		sewFeatures(face, (x, y, z, angle, length, thickness, [r, g, b]) => {
			if (count >= FEATURE_LIMIT) return;
			writeBody(
				this.#featureBytes,
				count,
				{
					x,
					y,
					z,
					angle,
					length,
					width: thickness,
					r,
					g,
					b,
					head: 1,
					jaw: 0,
					brow: 0,
					cheek: 0,
					order: 0.35 + (count % 97) / 400,
				},
				(count * 73) & 255,
			);
			count++;
		});
		gl.bindBuffer(gl.ARRAY_BUFFER, this.#features.buffer);
		gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.#featureBytes, 0, count * BODY_BYTES);
		gl.bindVertexArray(this.#features.array);
		gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
		gl.bindVertexArray(null);
	}

	dispose() {
		this.#gl.getExtension("WEBGL_lose_context")?.loseContext();
	}
}
