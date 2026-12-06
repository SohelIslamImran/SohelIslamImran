/**
 * Draws Wisp with one fragment shader on a small canvas: a droplet of liquid
 * glass (thin-film rim, specular crescent, soft volume) holding an aurora that
 * is its mood, with eyes and a mouth on the surface and a glow around it.
 *
 * And a tail: Wisp is a will-o'-the-wisp, so a little flame of its own light
 * rises from it. Still, it's a small flickering curl; flying, it streams out
 * behind; happy, it wags; dozing, it shrinks to an ember. The heart inside
 * keeps a slow beat that quickens with excitement.
 * The page behind is blurred by a CSS backdrop layer, so the glass refracts
 * the real site rather than a picture of it.
 */

export interface WispUniforms {
	time: number;
	dark: number;
	accent: [number, number, number];
	colorA: [number, number, number];
	colorB: [number, number, number];
	squash: [number, number];
	tilt: number;
	wobble: number;
	breath: number;
	gaze: [number, number];
	open: number;
	happy: number;
	surprise: number;
	mouth: number;
	smile: number;
	energy: number;
	swirl: number;
	level: number;
	listen: number;
	inLevel: number;
	sleep: number;
	glint: number;
	calm: number;
	/** Velocity in canvas space (y up), 0–1 in length: where the tail streams from. */
	flow: [number, number];
	/** 0–1 size of the tail flame. */
	tail: number;
	/** 0–1 how much the tail wags (happy). */
	wag: number;
	/** 0–1 heartbeat pulse. */
	beat: number;
}

const VERTEX = `#version 300 es
in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }`;

const FRAGMENT = `#version 300 es
precision highp float;
out vec4 outColor;
uniform vec2 uRes;
uniform float uTime, uDark, uTilt, uWobble, uBreath, uOpen, uHappy, uSurprise, uMouth, uSmile;
uniform float uEnergy, uSwirl, uLevel, uListen, uInLevel, uSleep, uGlint, uCalm, uTail, uWag, uBeat;
uniform vec3 uAccent, uColA, uColB;
uniform vec2 uSquash, uGaze, uFlow;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
	vec2 i = floor(p), f = fract(p);
	vec2 u = f * f * (3.0 - 2.0 * f);
	return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p) {
	float v = 0.0, a = 0.5;
	for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; }
	return v;
}
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }

float capsule(vec2 e, float w, float hh) {
	float r = min(w, hh);
	float k = max(hh - r, 0.0);
	vec2 q = vec2(e.x * r / w, e.y - clamp(e.y, -k, k));
	return length(q) - r;
}
// Happy eye: an upturned arc with round caps.
float arcEye(vec2 e) {
	vec2 a = e + vec2(0.0, 0.07);
	float ring = abs(length(a) - 0.11) - 0.03;
	if (a.y < 0.0) ring = length(vec2(abs(a.x) - 0.11, a.y)) - 0.03;
	return ring;
}

void main() {
	vec2 c = uRes * 0.5;
	float R = uRes.y * 0.2;
	vec2 p = (gl_FragCoord.xy - c) / R;
	vec2 q = rot(-uTilt) * p;
	q /= uSquash;
	float ang = atan(q.y, q.x);
	float t = uTime;
	float wob = uWobble * (0.035 * sin(3.0 * ang + t * 2.3) + 0.025 * sin(5.0 * ang - t * 1.9) + 0.02 * sin(2.0 * ang + t * 1.3));
	vec2 s = q;
	s.x *= 1.0 + 0.07 * q.y;
	float radius = 1.0 + wob + uBreath;
	float d = length(s) - radius;
	float px = 1.6 / (R * min(uSquash.x, uSquash.y));
	float inside = 1.0 - smoothstep(-px, px, d);

	float r = clamp(length(s) / radius, 0.0, 1.0);
	float h = sqrt(max(0.0, 1.0 - r * r));
	vec3 n = normalize(vec3(s * 0.95, h + 0.04));
	float fres = pow(1.0 - n.z, 2.2);

	// Aurora: domain-warped noise flowing upward, faster while thinking.
	float ft = t * (0.22 + uSwirl * 0.9) * (1.0 - uCalm * 0.8);
	vec2 aq = rot(ft * 0.45) * (q * 1.25);
	vec2 warp = vec2(fbm(aq * 1.3 + ft), fbm(aq * 1.3 - ft + 3.1));
	float f = fbm(aq * 1.6 + warp * 1.8 + vec2(0.0, -ft));
	vec3 aur = mix(uColA, uColB, smoothstep(0.28, 0.75, f));
	// A third hue swirls through so the soul never reads as one flat colour: a pale,
	// airy tint of the accent itself, so every accent gets its own (no fixed cyan).
	vec3 third = mix(mix(uAccent, vec3(1.0), 0.45), uColB, 0.25);
	aur = mix(aur, third, 0.45 * smoothstep(0.55, 0.95, warp.y));
	aur = mix(aur, uAccent, 0.18 * smoothstep(0.45, 0.9, warp.x));
	float coreMask = smoothstep(1.1, 0.05, length(q - vec2(0.0, -0.18)));
	float pulse = 1.0 + uLevel * 0.9 + uInLevel * uListen * 0.6 + uBeat * 0.14;
	float coreI = (0.5 + 0.5 * uEnergy) * pulse * (1.0 - 0.55 * uSleep);

	// On a light page plain glass reads as grey, so it borrows the soul's colour and more light.
	vec3 glassLight = mix(vec3(0.97, 0.97, 1.0), aur, 0.4);
	// Dark glass is smoked with the accent rather than a fixed blue.
	vec3 glass = mix(glassLight, mix(vec3(0.52), uAccent, 0.32), uDark);
	vec3 col = glass * mix(0.6 + 0.3 * h, 0.32 + 0.3 * h, uDark);
	col = mix(col, aur * (0.8 + 0.55 * f), clamp(coreMask * coreI * 1.15, 0.0, 1.0));
	// Emissive heart: the aurora glows from inside, brighter while talking.
	col += aur * coreMask * coreMask * (0.18 + 0.35 * uEnergy + uLevel * 0.6) * mix(0.55, 1.0, uDark) * (1.0 - 0.6 * uSleep);
	vec3 film = 0.5 + 0.5 * cos(6.2831 * (fres * 1.3 + 0.12 * sin(ang + t * 0.2) + t * 0.03 + vec3(0.0, 0.33, 0.67)));
	// Thin film over a pale body turns olive; lean it towards the palette in light mode.
	film = mix(mix(film, aur * 1.2, 0.45), film, uDark);
	col += film * fres * mix(0.36, 0.6, uDark);
	vec3 L = normalize(vec3(-0.45, 0.65, 0.65));
	col *= 0.82 + 0.28 * clamp(dot(n, L), 0.0, 1.0);
	col += pow(clamp(dot(reflect(-L, n), vec3(0, 0, 1)), 0.0, 1.0), 40.0) * 0.95;
	vec2 dir = normalize(q + 1e-4);
	float crescent = smoothstep(0.11, 0.0, abs(d + 0.075)) * smoothstep(0.25, 0.95, dot(dir, normalize(vec2(-0.6, 0.8))));
	col += crescent * 0.6;
	float bounce = smoothstep(0.16, 0.0, abs(d + 0.1)) * smoothstep(0.3, 0.95, dot(dir, vec2(0.0, -1.0)));
	col += bounce * aur * 0.55;
	col *= 1.0 - (1.0 - uDark) * 0.16 * smoothstep(-0.14, 0.0, d);

	// Eyes sit on the sphere: gaze slides them across the surface.
	vec2 g = uGaze * vec2(0.18, 0.12);
	float eyeY = 0.0 + g.y;
	vec2 eL = q - vec2(-0.3 + g.x, eyeY);
	vec2 eR = q - vec2(0.3 + g.x, eyeY);
	float hh = 0.2 * mix(1.0, 1.2, uSurprise) * max(uOpen, 0.07);
	float ew = 0.105 * mix(1.0, 1.12, uSurprise) * (1.0 - 0.12 * abs(uGaze.x));
	float dOpen = min(capsule(eL, ew, hh), capsule(eR, ew, hh));
	float dHappy = min(arcEye(eL), arcEye(eR));
	float dEye = mix(dOpen, dHappy, uHappy);
	float eyeMask = (1.0 - smoothstep(-px, px, dEye)) * inside;
	vec3 ink = mix(vec3(0.06, 0.06, 0.08), uAccent, 0.07);
	col = mix(col, ink, eyeMask);
	float lit = (1.0 - uHappy) * smoothstep(0.25, 0.6, uOpen);
	float spark = 1.0 - smoothstep(0.034 - px, 0.034 + px, min(length(eL - vec2(-0.035, 0.07)), length(eR - vec2(-0.035, 0.07))));
	float spark2 = 1.0 - smoothstep(0.016 - px, 0.016 + px, min(length(eL - vec2(0.03, -0.06)), length(eR - vec2(0.03, -0.06))));
	spark = max(spark, spark2 * 0.8);
	col = mix(col, vec3(1.0), spark * lit * eyeMask);

	// Mouth: hidden at rest, a small smile when happy, rounder as the voice gets louder.
	// Blush: soft cheeks that warm up when Wisp is happy or shy.
	float cheeks = smoothstep(0.17, 0.0, min(length((q - vec2(-0.44 + g.x * 0.8, -0.2 + g.y)) * vec2(1.0, 1.7)), length((q - vec2(0.44 + g.x * 0.8, -0.2 + g.y)) * vec2(1.0, 1.7))));
	col = mix(col, vec3(1.0, 0.52, 0.66), cheeks * inside * (0.16 + 0.42 * max(uHappy, uSmile * 0.5)) * (1.0 - uSleep * 0.5));
	vec2 m = q - vec2(g.x * 0.75, -0.24 + g.y * 0.6);
	float mw = 0.06 + 0.025 * uMouth;
	float mh = 0.012 + 0.07 * uMouth;
	float dMouth = (length(m / vec2(mw, mh)) - 1.0) * min(mw, mh);
	float curve = 2.6 * uSmile;
	float dSmile = max(abs(m.y + 0.02 - curve * m.x * m.x) - 0.013, abs(m.x) - 0.07);
	float dM = min(uMouth > 0.04 ? dMouth : 1.0, uSmile > 0.05 ? dSmile : 1.0);
	float mouthMask = (1.0 - smoothstep(-px, px, dM)) * inside * clamp(uSmile * 2.0 + uMouth * 6.0, 0.0, 1.0);
	col = mix(col, vec3(0.28, 0.07, 0.17), mouthMask);

	// Outside: glow whose hue drifts around the body, ripples while listening, a few motes.
	float dOut = max(d, 0.0);
	vec3 halo = mix(uColA, uColB, 0.5 + 0.5 * sin(ang + t * 0.8 * (1.0 - uCalm)));
	halo = mix(halo, uAccent, 0.3);
	float glow = exp(-dOut * mix(4.2, 2.6, uEnergy)) * (0.3 + 0.42 * uEnergy + uLevel * 0.7) * (1.0 - 0.5 * uSleep);
	float ripples = 0.0;
	for (int k = 0; k < 3; k++) {
		float ph = fract(t * 0.65 + float(k) / 3.0);
		ripples += smoothstep(0.05, 0.0, abs(dOut - ph * 1.15)) * (1.0 - ph);
	}
	glow += ripples * uListen * (0.25 + uInLevel * 0.9) * (1.0 - uCalm);
	float motes = 0.0;
	for (int k = 0; k < 3; k++) {
		float fk = float(k);
		vec2 mp = vec2(cos(t * 0.5 + fk * 2.1), sin(t * 0.7 + fk * 2.1) * 0.65) * (1.5 + 0.12 * sin(t + fk));
		motes += smoothstep(0.07, 0.0, length(p - mp)) * (0.5 + 0.5 * sin(t * 2.7 + fk * 1.7));
	}
	glow += motes * 0.5 * uEnergy * (1.0 - uCalm) * (1.0 - uSleep);
	// Glint: a spark that runs along the rim when Wisp has an idea.
	float ga = mix(2.5, -0.5, uGlint);
	vec2 gp = vec2(cos(ga), sin(ga)) * 1.02;
	vec2 gd = p - gp;
	float star = (0.004 / (abs(gd.x * gd.y) + 0.004)) * smoothstep(0.35, 0.0, length(gd));
	float glint = star * sin(3.14159 * clamp(uGlint, 0.0, 1.0));

	// Tail: a flame of Wisp's own light. Rises when still, streams behind in flight.
	float sp = length(uFlow);
	vec2 back = sp > 1e-3 ? -uFlow / sp : vec2(0.0, 1.0);
	vec2 tdir = normalize(mix(vec2(0.18, 1.0), back, smoothstep(0.04, 0.45, sp)) + vec2(0.0, 0.3) * (1.0 - sp));
	vec2 tperp = vec2(-tdir.y, tdir.x);
	float tlen = mix(0.95, 1.75, sp) * uTail;
	float ts = (dot(p, tdir) - 0.55) / max(tlen, 0.05);
	float tv = dot(p, tperp);
	float tt = t * (1.0 - 0.7 * uCalm);
	float sway = uWag * 0.3 * sin(ts * 4.2 - tt * 8.0) * ts + 0.1 * sin(tt * 1.6) * ts * ts * (1.0 - sp);
	float flick = (fbm(vec2(ts * 3.0 - tt * 3.6, tv * 2.5 + tt * 0.7)) - 0.5) * 0.3 * ts;
	float tw = 0.44 * pow(clamp(1.0 - ts, 0.0, 1.0), 0.8) * (0.88 + 0.12 * sin(tt * 9.0 + ts * 6.0)) + 0.015;
	float tdv = abs(tv - sway - flick);
	float flame = smoothstep(tw, tw * 0.1, tdv) * smoothstep(-0.08, 0.15, ts) * (1.0 - smoothstep(0.82, 1.0, ts));
	float tcore = smoothstep(tw * 0.5, 0.0, tdv) * (1.0 - ts);
	// Fade before the canvas edge, so a long streak never shows a hard cut.
	flame *= smoothstep(2.48, 2.05, max(abs(p.x), abs(p.y)));
	float tailA = clamp(flame * (0.78 + 0.3 * uEnergy + 0.45 * uLevel + 0.12 * uBeat) * (1.0 - 0.45 * uSleep), 0.0, 1.0);
	vec3 tailCol = mix(mix(halo, uColB, clamp(ts, 0.0, 1.0)), vec3(1.0), tcore * mix(0.35, 0.6, uDark));
	tailCol *= mix(0.95, 1.2, uDark);

	float glowA = clamp(glow * mix(0.62, 0.9, uDark), 0.0, 1.0);
	vec3 glowCol = mix(halo * 0.92, halo * 1.15, uDark);
	float bodyA = mix(0.8, 0.97, fres);
	float outside = 1.0 - inside;
	float tailOver = tailA * (1.0 - glowA * 0.5);
	vec3 rgb = col * bodyA * inside + (glowCol * glowA + tailCol * tailOver) * outside + vec3(glint);
	float alpha = bodyA * inside + clamp(glowA + tailOver, 0.0, 1.0) * outside + glint;
	outColor = vec4(rgb, clamp(alpha, 0.0, 1.0));
}`;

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
	if (!gl) return undefined;

	const compile = (type: number, source: string) => {
		const shader = gl.createShader(type)!;
		gl.shaderSource(shader, source);
		gl.compileShader(shader);
		if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
			gl.deleteShader(shader);
			return undefined;
		}
		return shader;
	};
	const vs = compile(gl.VERTEX_SHADER, VERTEX);
	const fs = compile(gl.FRAGMENT_SHADER, FRAGMENT);
	if (!vs || !fs) return undefined;
	const program = gl.createProgram()!;
	gl.attachShader(program, vs);
	gl.attachShader(program, fs);
	gl.bindAttribLocation(program, 0, "aPos");
	gl.linkProgram(program);
	if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return undefined;
	gl.deleteShader(vs);
	gl.deleteShader(fs);

	const buffer = gl.createBuffer();
	gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
	gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
	gl.enableVertexAttribArray(0);
	gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
	gl.useProgram(program);
	gl.clearColor(0, 0, 0, 0);

	const names = [
		"uRes",
		"uTime",
		"uDark",
		"uTilt",
		"uWobble",
		"uBreath",
		"uOpen",
		"uHappy",
		"uSurprise",
		"uMouth",
		"uSmile",
		"uEnergy",
		"uSwirl",
		"uLevel",
		"uListen",
		"uInLevel",
		"uSleep",
		"uGlint",
		"uCalm",
		"uAccent",
		"uColA",
		"uColB",
		"uSquash",
		"uGaze",
		"uFlow",
		"uTail",
		"uWag",
		"uBeat",
	] as const;
	const loc = Object.fromEntries(
		names.map((n) => [n, gl.getUniformLocation(program, n)]),
	) as Record<(typeof names)[number], WebGLUniformLocation | null>;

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
			gl.uniform1f(loc.uDark, u.dark);
			gl.uniform1f(loc.uTilt, u.tilt);
			gl.uniform1f(loc.uWobble, u.wobble);
			gl.uniform1f(loc.uBreath, u.breath);
			gl.uniform1f(loc.uOpen, u.open);
			gl.uniform1f(loc.uHappy, u.happy);
			gl.uniform1f(loc.uSurprise, u.surprise);
			gl.uniform1f(loc.uMouth, u.mouth);
			gl.uniform1f(loc.uSmile, u.smile);
			gl.uniform1f(loc.uEnergy, u.energy);
			gl.uniform1f(loc.uSwirl, u.swirl);
			gl.uniform1f(loc.uLevel, u.level);
			gl.uniform1f(loc.uListen, u.listen);
			gl.uniform1f(loc.uInLevel, u.inLevel);
			gl.uniform1f(loc.uSleep, u.sleep);
			gl.uniform1f(loc.uGlint, u.glint);
			gl.uniform1f(loc.uCalm, u.calm);
			gl.uniform3fv(loc.uAccent, u.accent);
			gl.uniform3fv(loc.uColA, u.colorA);
			gl.uniform3fv(loc.uColB, u.colorB);
			gl.uniform2fv(loc.uSquash, u.squash);
			gl.uniform2fv(loc.uGaze, u.gaze);
			gl.uniform2fv(loc.uFlow, u.flow);
			gl.uniform1f(loc.uTail, u.tail);
			gl.uniform1f(loc.uWag, u.wag);
			gl.uniform1f(loc.uBeat, u.beat);
			gl.clear(gl.COLOR_BUFFER_BIT);
			gl.drawArrays(gl.TRIANGLES, 0, 3);
		},
		dispose() {
			canvas.removeEventListener("webglcontextlost", onLost);
			gl.deleteBuffer(buffer);
			gl.deleteProgram(program);
			// Never force a context loss here: the same canvas may be reused (React remounts).
		},
	};
}
