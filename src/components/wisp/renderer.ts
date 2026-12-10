import type { WispUniforms } from "../../lib/wisp/creature";

/**
 * Draws Wisp: one WebGL2 fragment shader over one triangle, no textures, no
 * geometry, no dependencies. The canvas is a small square that follows Wisp
 * (`life.ts`); everything in it is computed per pixel:
 *
 * - **The body** is an ellipsoid of glass hit by an orthographic ray (closed
 *   form, no ray marching). On a dark page it is lit from within; on a light
 *   page the page shows through tinted glass (Beer–Lambert absorption), so it
 *   reads as an object on paper rather than a glow.
 * - **Inside**, three soft lights drift in the mood's two colours and the
 *   accent (`palette.ts`), so each phase glows its own way, round an ember
 *   that beats with Wisp's heart.
 * - **The face** is drawn on the surface itself (stereographic coordinates),
 *   so eyes and mouth wrap round the glass as it turns and squashes: eyes
 *   that blink, widen, smile and raise one at a question, catchlights, a
 *   mouth shaped by the real speech, a blush.
 * - **Glass cues**: fresnel rim, a thin-film sheen, a softbox reflection and
 *   a kicker, and a caustic crescent where light gathers opposite the key.
 * - **Ears**: while the microphone is open, light in the phase's colours
 *   gathers just inside the rim, drifts round it and swells with the
 *   visitor's voice, and the halo opens with it.
 * - **Thinking drops**, small glass spheres beside the body: `…`.
 * - **Under it**, a halo, a contact shadow and a caustic where it stands.
 * - **Waking**: at `uWake` 0 the whole body is a flat full stop in the
 *   headline's ink; a gloss line sweeps across it and leaves glass behind.
 *
 * Output is premultiplied alpha with rgb ≤ a everywhere (light on a dark page
 * carries alpha equal to its brightest channel), dithered against banding.
 */

const VERTEX = `#version 300 es
void main() {
	vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
	gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

const FRAGMENT = `#version 300 es
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

uniform vec2 uRes;
uniform float uTime;
uniform vec3 uAccent;
uniform vec3 uInk;
uniform vec3 uGlowA;
uniform vec3 uGlowB;
uniform float uTheme;
uniform vec4 uBody;
uniform float uTilt;
uniform vec2 uLook;
uniform float uBlink;
uniform float uSmile;
uniform float uWide;
uniform float uBlush;
uniform float uQuiz;
uniform vec3 uMouth;
uniform float uGlow;
uniform float uBeat;
uniform float uWake;
uniform vec2 uEars;
uniform vec4 uDotA;
uniform vec4 uDotB;
uniform float uPerch;
uniform float uGlint;
out vec4 o;

float max3(vec3 v) { return max(v.r, max(v.g, v.b)); }
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
vec3 toLin(vec3 c) { return c * c; }
vec3 toSrgb(vec3 c) { return sqrt(clamp(c, 0.0, 1.0)); }
float sdRoundBox(vec2 p, vec2 b, float r) {
	vec2 q = abs(p) - b + r;
	return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
float sdArc(vec2 p, vec2 sc, float ra, float rb) {
	p.x = abs(p.x);
	return ((sc.y * p.x > sc.x * p.y) ? length(p - sc * ra) : abs(length(p) - ra)) - rb;
}
// Gentle highlight compression (after Khronos PBR Neutral): bright light stays its hue.
vec3 neutral(vec3 c) {
	const float start = 0.76;
	const float desat = 0.15;
	float x = min(c.r, min(c.g, c.b));
	c -= (x < 0.08) ? x - 6.25 * x * x : 0.04;
	float peak = max3(c);
	if (peak < start) return c;
	float d = 1.0 - start;
	float np = 1.0 - d * d / (peak + d - start);
	c *= np / peak;
	float g = 1.0 - 1.0 / (desat * (peak - np) + 1.0);
	return mix(c, vec3(np), g);
}
vec4 drop(vec2 p, vec4 D, vec3 acc, vec3 ga, float px, vec3 L) {
	if (D.w <= 0.001) return vec4(0.0);
	vec2 q = (p - D.xy) / D.z;
	float rr = dot(q, q);
	float cov = clamp(0.5 - (sqrt(rr) - 1.0) * D.z / px, 0.0, 1.0) * D.w;
	if (cov <= 0.0) return vec4(0.0);
	float h = sqrt(max(1.0 - rr, 0.0));
	vec3 N = normalize(vec3(q, h + 1e-4));
	vec3 col = mix(acc, acc * acc * 0.85, h * 0.5) * mix(0.55, 1.05, clamp((dot(N, L) + 0.6) / 1.6, 0.0, 1.0));
	vec2 e = q + vec2(0.0, 0.25);
	col += mix(ga, vec3(1.0), 0.6) * exp(-dot(e, e) * 3.0) * 0.5 * (0.5 + uGlow);
	col += mix(acc, vec3(1.0), 0.7) * pow(1.0 - N.z, 4.0) * mix(0.8, 0.1, uTheme);
	col *= 1.0 - uTheme * 0.4 * pow(1.0 - N.z, 2.5);
	col += vec3(1.0) * smoothstep(0.75, 0.95, dot(N, normalize(vec3(-0.5, 0.6, 0.65)))) * 0.8;
	return vec4(toSrgb(neutral(col)) * cov, cov);
}

void main() {
	float px = 2.0 / uRes.y;
	vec2 p = (gl_FragCoord.xy * 2.0 - uRes) / uRes.y;
	vec3 acc = toLin(uAccent);
	vec3 ink = toLin(uInk);
	vec3 ga = toLin(uGlowA);
	vec3 gb = toLin(uGlowB);
	vec3 L = normalize(vec3(-0.45, 0.70, 0.55));
	float wake = clamp(uWake, 0.0, 1.0);
	float alive = smoothstep(0.55, 0.95, wake);

	// Body: an orthographic ray against an ellipsoid.
	float cs = cos(uTilt);
	float sn = sin(uTilt);
	vec2 rp = p - uBody.xy;
	rp = vec2(cs * rp.x + sn * rp.y, -sn * rp.x + cs * rp.y);
	vec3 rad = vec3(uBody.z, uBody.w, uBody.z);
	vec2 q = rp / rad.xy;
	float rr = dot(q, q);
	float dBody = (sqrt(rr) - 1.0) * min(rad.x, rad.y);
	float cov = clamp(0.5 - dBody / px, 0.0, 1.0);
	float h = sqrt(max(1.0 - rr, 0.0));
	vec3 N = normalize(vec3(q / rad.xy, h / rad.z + 1e-4));
	float nv = N.z;
	float rim = pow(1.0 - nv, 2.5);
	float fres = pow(1.0 - nv, 5.0);

	// Light inside: the mood's colours drifting round an ember that beats.
	float tt = uTime;
	vec2 a1 = vec2(sin(tt * 0.53), cos(tt * 0.41)) * 0.42;
	vec2 a2 = vec2(cos(tt * 0.37 + 2.0), sin(tt * 0.47 + 1.0)) * 0.45;
	vec2 a3 = vec2(sin(tt * 0.29 + 4.0), cos(tt * 0.33 + 3.0)) * 0.38;
	vec3 flow = ga * exp(-dot(q - a1, q - a1) * 3.0)
		+ gb * exp(-dot(q - a2, q - a2) * 3.2)
		+ mix(acc, vec3(1.0), 0.3) * exp(-dot(q - a3, q - a3) * 3.5);
	vec2 cq = q - vec2(0.0, -0.18);
	float ember = exp(-dot(cq, cq) * mix(4.6, 3.0, uBeat));
	vec3 inner = flow * (0.16 + 0.42 * uGlow)
		+ mix(ga, vec3(1.0), 0.5 + 0.3 * uBeat) * ember * (0.22 + 0.75 * uGlow + 0.28 * uBeat);
	vec3 absorb = -log(max(acc, vec3(0.03))) * 0.75;
	vec3 glassD = acc * (0.16 + 0.12 * smoothstep(-1.0, 1.0, q.y)) + inner;
	vec3 glassL = exp(-absorb * (0.25 + 1.5 * h)) * 0.95 + inner * 0.85 + flow * 0.22;
	vec3 col = mix(glassD, glassL, uTheme);
	col *= mix(0.62, 1.04, clamp((dot(N, L) + 0.7) / 1.7, 0.0, 1.0));
	float back = clamp(dot(N.xy, -normalize(L.xy)), 0.0, 1.0);
	col += mix(ga, vec3(1.0), 0.55) * pow(back, 2.5) * smoothstep(0.3, 0.9, 1.0 - nv)
		* smoothstep(0.0, 0.18, nv) * mix(1.0, 1.25, uTheme);

	// Face, in surface coordinates.
	vec2 f = (N.xy / (1.0 + N.z) - uLook * 0.17) * 2.0;
	float fw = px / min(rad.x, rad.y) * 1.15;
	// A question raises one eye and narrows the other.
	float side = f.x < 0.0 ? -1.0 : 1.0;
	vec2 e = vec2(abs(f.x) - 0.36, f.y + 0.05 - uQuiz * 0.075 * side);
	vec2 er = vec2(0.15, 0.2) * (1.0 + 0.18 * uWide) * (1.0 + uQuiz * vec2(0.12, 0.26) * side);
	er.y = er.y * (1.0 - 0.93 * uBlink) + 0.012;
	float dEye = (length(e / er) - 1.0) * min(er.x, er.y);
	dEye = mix(dEye, sdArc(vec2(e.x, e.y + 0.07), vec2(sin(1.1), cos(1.1)), 0.13, 0.032), uSmile);
	float eye = clamp(0.5 - dEye / fw, 0.0, 1.0) * alive;
	float ex = f.x - sign(f.x) * 0.36;
	float shine = 1.0 - max(uBlink, uSmile);
	float cat = clamp(0.5 - (length(vec2(ex, e.y) - vec2(-0.05, 0.075) * (1.0 + 0.18 * uWide)) - 0.056) / fw, 0.0, 1.0);
	float cat2 = clamp(0.5 - (length(vec2(ex, e.y) - vec2(0.055, -0.08)) - 0.026) / fw, 0.0, 1.0);
	vec2 m = f - vec2(0.0, -0.3);
	vec2 mrad = vec2(mix(0.08, 0.16, uMouth.y) * mix(1.0, 0.6, uMouth.z), 0.014 + 0.14 * uMouth.x * mix(1.0, 1.15, uMouth.z));
	float dOpen = (length(m / mrad) - 1.0) * min(mrad.x, mrad.y);
	float dCurve = sdArc(vec2(m.x, 0.09 - m.y), vec2(sin(0.75), cos(0.75)), 0.09, 0.017);
	float mouth = clamp(0.5 - mix(dCurve, dOpen, smoothstep(0.0, 0.25, uMouth.x)) / fw, 0.0, 1.0) * alive;
	vec2 bq = vec2(abs(f.x) - 0.6, f.y + 0.24);
	col = mix(col, vec3(1.0, 0.32, 0.45), (0.2 + 0.45 * uBlush) * exp(-dot(bq, bq) * 40.0) * alive);
	vec3 eyeInk = mix(vec3(0.008, 0.008, 0.02), mix(acc, vec3(1.0), 0.3) * 0.6, smoothstep(-0.02, -0.2, e.y) * 0.85);
	col = mix(col, eyeInk, eye);
	col = mix(col, vec3(0.02, 0.012, 0.035), mouth);
	col = mix(col, vec3(1.0), max(cat, cat2 * 0.9) * eye * shine);

	// Ears open: light gathers inside the rim, drifts round it and swells with the voice.
	float earBand = smoothstep(0.32, 0.82, 1.0 - nv);
	float ang = atan(q.y, q.x);
	float drift = 0.68 + 0.32 * sin(ang * 2.0 - uTime * 1.8 + uEars.y * 3.0);
	vec3 earC = mix(mix(ga, gb, 0.5 + 0.5 * sin(ang - uTime * 0.9)), vec3(1.0), 0.22);
	col += earC * earBand * drift * uEars.x * (0.24 + 0.9 * uEars.y) * mix(1.0, 0.75, uTheme) * alive;

	// Thin film, fresnel; light pages get an absorbing edge.
	vec3 film = 0.5 + 0.5 * cos(6.2831 * (1.15 * (1.0 - nv) + 0.04 * uTime + vec3(0.0, 0.33, 0.67)));
	col = mix(col, col * film * 1.5, 0.22 * smoothstep(0.35, 1.0, 1.0 - nv));
	col += mix(acc, vec3(1.0), 0.75) * fres * mix(0.95, 0.12, uTheme);
	col *= 1.0 - uTheme * 0.62 * pow(1.0 - nv, 3.5);
	vec3 Rf = reflect(vec3(0.0, 0.0, -1.0), N);
	float sb = (1.0 - smoothstep(-0.03, 0.05, sdRoundBox(Rf.xy - vec2(-0.48, 0.60), vec2(0.23, 0.12), 0.10))) * smoothstep(0.0, 0.2, Rf.z);
	vec3 H2 = normalize(normalize(vec3(0.5, -0.55, 0.6)) + vec3(0.0, 0.0, 1.0));
	col += vec3(1.0) * (sb * 0.8 + pow(max(dot(N, H2), 0.0), 160.0) * 0.35);
	// A glint: a quick gloss across the glass.
	float gs = mix(-1.6, 1.6, uGlint);
	col += vec3(1.0) * exp(-pow((gs - (q.x - q.y) * 0.72) / 0.1, 2.0)) * step(0.001, uGlint) * 0.5 * alive;

	// Waking: a gloss line sweeps across the ink dot and leaves glass behind.
	float sweep = mix(-1.8, 1.8, smoothstep(0.04, 0.62, wake));
	float glass = smoothstep(-0.18, 0.18, sweep - (q.x - q.y) * 0.72);
	float gline = exp(-pow((sweep - (q.x - q.y) * 0.72) / 0.09, 2.0)) * (1.0 - alive) * step(0.02, wake);
	vec3 dotCol = mix(ink, ink * 0.7 + acc * 0.3, smoothstep(0.0, 0.3, wake));
	col = mix(dotCol, col, glass) + vec3(1.0) * gline * 0.6;

	vec3 bodyS = toSrgb(neutral(col));
	float aBody = cov * mix(1.0, 0.96 + 0.04 * rim, glass);
	vec4 body = vec4(bodyS * aBody, aBody);

	vec4 dA = drop(p, uDotA, acc, ga, px, L);
	vec4 dB = drop(p, uDotB, acc, ga, px, L);

	// Under the body: halo in the mood's light, contact shadow, caustic.
	float ears = uEars.x * (0.3 + 1.1 * uEars.y);
	float halo = exp(-max(dBody, 0.0) * mix(5.0, 9.0, uTheme) / (1.0 + 0.5 * ears))
		* (0.22 + 0.7 * uGlow + 0.12 * uBeat + 0.35 * ears) * alive * smoothstep(1.0, 0.6, length(p));
	vec3 hc = mix(uGlowA, uGlowB, 0.4);
	vec3 gC = mix(hc, vec3(1.0), 0.2);
	vec4 under = mix(vec4(gC, max3(gC)) * halo * 0.55, vec4(hc * 0.8, 1.0) * halo * 0.22, uTheme);
	float baseY = uBody.y - uBody.w;
	vec2 g = (p - vec2(uBody.x + 0.03, baseY - 0.015)) / vec2(uBody.z * 0.95, 0.06);
	float shA = exp(-dot(g, g) * 1.6) * uPerch * mix(0.3, 0.26, uTheme) * smoothstep(0.3, 0.8, wake);
	under = vec4(uAccent * 0.2 * shA, shA) + under * (1.0 - shA);
	vec2 g2 = (p - vec2(uBody.x + 0.05, baseY - 0.02)) / vec2(uBody.z * 0.45, 0.03);
	vec3 caC = mix(hc, vec3(1.0), 0.45) * exp(-dot(g2, g2) * 1.8) * uPerch * mix(0.75, 0.5, uTheme) * alive;
	under = vec4(caC, max3(caC)) + under * (1.0 - max3(caC));

	vec4 acc4 = under;
	acc4 = dA + acc4 * (1.0 - dA.a);
	acc4 = dB + acc4 * (1.0 - dB.a);
	acc4 = body + acc4 * (1.0 - body.a);
	o = acc4;
	float n = (ign(gl_FragCoord.xy) - 0.5) / 255.0;
	o.a = clamp(o.a + n, 0.0, 1.0);
	o.rgb = clamp(o.rgb + n, vec3(0.0), vec3(o.a));
}`;

const NAMES = [
	"uRes",
	"uTime",
	"uAccent",
	"uInk",
	"uGlowA",
	"uGlowB",
	"uTheme",
	"uBody",
	"uTilt",
	"uLook",
	"uBlink",
	"uSmile",
	"uWide",
	"uBlush",
	"uQuiz",
	"uMouth",
	"uGlow",
	"uBeat",
	"uWake",
	"uEars",
	"uDotA",
	"uDotB",
	"uPerch",
	"uGlint",
] as const;

export interface Renderer {
	render(uniforms: WispUniforms): void;
	resize(cssSize: number, dpr: number): void;
	dispose(): void;
	readonly lost: boolean;
}

export function createRenderer(canvas: HTMLCanvasElement): Renderer | undefined {
	const gl = canvas.getContext("webgl2", {
		premultipliedAlpha: true,
		antialias: false,
		alpha: true,
		depth: false,
		stencil: false,
		powerPreference: "low-power",
	});
	if (!gl || gl.isContextLost()) return undefined;

	const compile = (type: number, source: string) => {
		const shader = gl.createShader(type);
		if (!shader) return undefined;
		gl.shaderSource(shader, source);
		gl.compileShader(shader);
		if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
			if (import.meta.env.DEV) console.warn("Wisp shader:", gl.getShaderInfoLog(shader));
			gl.deleteShader(shader);
			return undefined;
		}
		return shader;
	};
	const vs = compile(gl.VERTEX_SHADER, VERTEX);
	const fs = compile(gl.FRAGMENT_SHADER, FRAGMENT);
	if (!vs || !fs) return undefined;
	const program = gl.createProgram();
	if (!program) return undefined;
	gl.attachShader(program, vs);
	gl.attachShader(program, fs);
	gl.linkProgram(program);
	gl.deleteShader(vs);
	gl.deleteShader(fs);
	if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return undefined;
	// No attributes: the vertex shader makes its triangle from gl_VertexID.
	const vao = gl.createVertexArray();
	gl.bindVertexArray(vao);
	gl.useProgram(program);
	gl.clearColor(0, 0, 0, 0);
	const loc = Object.fromEntries(
		NAMES.map((name) => [name, gl.getUniformLocation(program, name)]),
	) as Record<(typeof NAMES)[number], WebGLUniformLocation | null>;

	let lost = false;
	const onLost = (event: Event) => {
		event.preventDefault();
		lost = true;
	};
	canvas.addEventListener("webglcontextlost", onLost);

	return {
		get lost() {
			return lost || gl.isContextLost();
		},
		resize(cssSize, dpr) {
			const size = Math.round(cssSize * dpr);
			// Check both: a fresh canvas is 300×150, so width alone can already "match".
			if (canvas.width !== size || canvas.height !== size) {
				canvas.width = size;
				canvas.height = size;
			}
			gl.viewport(0, 0, size, size);
		},
		render(u) {
			if (lost) return;
			gl.uniform2f(loc.uRes, canvas.width, canvas.height);
			gl.uniform1f(loc.uTime, u.time);
			gl.uniform3fv(loc.uAccent, u.accent);
			gl.uniform3fv(loc.uInk, u.ink);
			gl.uniform3fv(loc.uGlowA, u.glowA);
			gl.uniform3fv(loc.uGlowB, u.glowB);
			gl.uniform1f(loc.uTheme, u.theme);
			gl.uniform4fv(loc.uBody, u.body);
			gl.uniform1f(loc.uTilt, u.tilt);
			gl.uniform2fv(loc.uLook, u.look);
			gl.uniform1f(loc.uBlink, u.blink);
			gl.uniform1f(loc.uSmile, u.smile);
			gl.uniform1f(loc.uWide, u.wide);
			gl.uniform1f(loc.uBlush, u.blush);
			gl.uniform1f(loc.uQuiz, u.quiz);
			gl.uniform3fv(loc.uMouth, u.mouth);
			gl.uniform1f(loc.uGlow, u.glow);
			gl.uniform1f(loc.uBeat, u.beat);
			gl.uniform1f(loc.uWake, u.wake);
			gl.uniform2fv(loc.uEars, u.ears);
			gl.uniform4fv(loc.uDotA, u.dotA);
			gl.uniform4fv(loc.uDotB, u.dotB);
			gl.uniform1f(loc.uPerch, u.perch);
			gl.uniform1f(loc.uGlint, u.glint);
			gl.clear(gl.COLOR_BUFFER_BIT);
			gl.drawArrays(gl.TRIANGLES, 0, 3);
		},
		dispose() {
			canvas.removeEventListener("webglcontextlost", onLost);
			gl.deleteVertexArray(vao);
			gl.deleteProgram(program);
			// Never force a context loss here: the same canvas may be reused (React remounts).
		},
	};
}
