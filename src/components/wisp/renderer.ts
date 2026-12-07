/**
 * Draws Wisp with one fragment shader on a small canvas: a droplet of liquid
 * glass (thin-film rim, specular crescent, soft volume) holding an aurora that
 * is its mood, with a face on the surface and a glow around it.
 *
 * Everything Wisp says about itself is in this body, never in UI around it:
 * - Speaking: a real mouth that opens with the voice's loudness and takes the
 *   shape of its sounds (wide "ee", round "oo", teeth on an "s"), with a
 *   tongue inside, while the heart and glow pulse with the words.
 * - Listening: pupils widen, the lids soften, and the glow breathes with the
 *   visitor's voice.
 * - Thinking: little sparks of thought circle inside, the aurora churns, and
 *   the lids narrow in focus.
 * - Feeling: lids tilt (worried, sad, focused), cheeks blush, the heart keeps
 *   a beat that quickens with excitement.
 * - Finding its voice (the on-device voice downloading): light gathers from
 *   the rim towards the heart as the download fills.
 * Each phase also has its own glow, so a glance says what Wisp is doing:
 *   waking     an in-breath: the glow drawn in close and bright at the rim
 *   listening  the glow leans towards the visitor, like an ear turned to them
 *   hearing    their words flow in: soft swells of light drift towards Wisp
 *   thinking   a comet of thought runs round the glow
 *   speaking   each word sends a swell of light outward from the heart
 * The phases blend into one another (life.ts eases each weight), never
 * stopping on a neutral face in between.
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
	/** 0–1 how open the mouth is. */
	mouth: number;
	/** 0 round ("oo") – 1 wide ("ee"). */
	mouthWidth: number;
	/** 0–1 teeth together on a hiss ("s", "f"). */
	hiss: number;
	smile: number;
	/** Lid tilt: −1 worried or sad (outer corners droop), +1 focused (inner corners low). */
	brow: number;
	/** 0–1 thinking: sparks of thought circle inside. */
	think: number;
	/** 0–1 how much of its voice has arrived; `gathering` 0–1 while it does. */
	gather: number;
	gathering: number;
	energy: number;
	swirl: number;
	level: number;
	listen: number;
	inLevel: number;
	sleep: number;
	glint: number;
	calm: number;
	/** 0–1 heartbeat pulse. */
	beat: number;
	/** 0–1 per phase, eased: waking, hearing (the visitor talking), speaking. */
	wake: number;
	hear: number;
	speak: number;
	/** Angle (radians, y up) from Wisp towards the visitor: the pointer, or the page. */
	facing: number;
}

const VERTEX = `#version 300 es
in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }`;

const FRAGMENT = `#version 300 es
precision highp float;
out vec4 outColor;
uniform vec2 uRes;
uniform float uTime, uDark, uTilt, uWobble, uBreath, uOpen, uHappy, uSurprise, uMouth, uSmile;
uniform float uEnergy, uSwirl, uLevel, uListen, uInLevel, uSleep, uGlint, uCalm, uBeat;
uniform float uMouthW, uHiss, uBrow, uThink, uGather, uGathering;
uniform float uWake, uHear, uSpeak, uFacing;
uniform vec3 uAccent, uColA, uColB;
uniform vec2 uSquash, uGaze;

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
float roundBox(vec2 p, vec2 b, float r) {
	vec2 q = abs(p) - b + r;
	return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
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
	// Hearing: the visitor's words ripple in from the rim towards the heart.
	float inward = 0.5 + 0.5 * sin(r * 15.0 + t * 7.0);
	col += aur * inward * uHear * (0.06 + 0.3 * uInLevel) * (1.0 - uCalm * 0.7);
	vec3 film = 0.5 + 0.5 * cos(6.2831 * (fres * 1.3 + 0.12 * sin(ang + t * 0.2) + t * 0.03 + vec3(0.0, 0.33, 0.67)));
	// Thin film over a pale body turns olive; lean it towards the palette in light mode.
	film = mix(mix(film, aur * 1.2, 0.45), film, uDark);
	col += film * fres * (mix(0.36, 0.6, uDark) + 0.45 * uWake);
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
	// Listening, the eyes widen a little, and more while the visitor's voice is loud.
	float attend = 1.0 + uListen * (0.07 + 0.12 * uInLevel);
	float hh = 0.2 * mix(1.0, 1.2, uSurprise) * max(uOpen, 0.07) * attend;
	float ew = 0.105 * mix(1.0, 1.12, uSurprise) * (1.0 - 0.12 * abs(uGaze.x)) * attend;
	// Lids: a slanted cut across the top of each eye. Worried droops the outer corners;
	// focused lowers the inner ones. Mirrored per eye.
	float lidTop = hh * (1.0 - 0.42 * abs(uBrow)) + 0.02 * (1.0 - abs(uBrow));
	float lidL = (eL.y - lidTop) + uBrow * 0.75 * eL.x;
	float lidR = (eR.y - lidTop) - uBrow * 0.75 * eR.x;
	float dOpen = min(max(capsule(eL, ew, hh), lidL), max(capsule(eR, ew, hh), lidR));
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

	// Blush: soft cheeks that warm up when Wisp is happy or shy.
	float cheeks = smoothstep(0.17, 0.0, min(length((q - vec2(-0.44 + g.x * 0.8, -0.2 + g.y)) * vec2(1.0, 1.7)), length((q - vec2(0.44 + g.x * 0.8, -0.2 + g.y)) * vec2(1.0, 1.7))));
	col = mix(col, vec3(1.0, 0.52, 0.66), cheeks * inside * (0.16 + 0.42 * max(uHappy, uSmile * 0.5)) * (1.0 - uSleep * 0.5));
	// Mouth: a resting smile line; speaking, a real mouth that opens with the voice and
	// takes the shape of its sounds (wide "ee", round "oo", teeth on an "s"), tongue inside.
	// Thinking, the mouth purses into a small "hmm" off to one side.
	vec2 m = q - vec2(g.x * 0.75 + uThink * 0.07, -0.27 + g.y * 0.6);
	float curve = 2.6 * uSmile;
	float dSmile = max(abs(m.y + 0.02 - curve * m.x * m.x) - 0.014, abs(m.x) - 0.075);
	float mo = max(clamp(uMouth, 0.0, 1.0), uThink * 0.2);
	float mw = mix(uMouthW, 0.0, uThink);
	float mwid = 0.05 + 0.085 * mw + 0.035 * mo;
	float mhei = 0.008 + mo * (0.1 + 0.06 * (1.0 - mw));
	// The corners lift with the smile, so a happy Wisp talks smiling.
	vec2 mm = vec2(m.x, m.y - uSmile * 1.4 * m.x * m.x + mhei * 0.25);
	float dOpenMouth = roundBox(mm, vec2(mwid, mhei), min(mwid, mhei) * 0.95);
	float talk = smoothstep(0.02, 0.12, mo);
	float dM = mix(uSmile > 0.05 ? dSmile : 1.0, dOpenMouth, talk);
	float mouthMask = (1.0 - smoothstep(-px, px, dM)) * inside * clamp(uSmile * 2.0 + mo * 10.0, 0.0, 1.0);
	vec3 cavity = mix(vec3(0.26, 0.06, 0.15), vec3(0.16, 0.03, 0.09), smoothstep(-mhei, mhei, mm.y));
	// Tongue: rises from the bottom of an open mouth.
	float dTongue = length((mm - vec2(0.0, -mhei * 0.95)) / vec2(mwid * 0.62, mhei * 0.55 + 0.01)) - 1.0;
	float tongue = (1.0 - smoothstep(-0.06, 0.06, dTongue)) * smoothstep(0.25, 0.55, mo);
	cavity = mix(cavity, vec3(0.98, 0.45, 0.56), tongue * 0.9);
	// Teeth: a soft white band along the top on a hiss.
	float teeth = smoothstep(mhei - 0.035 - 0.02 * uHiss, mhei - 0.02, mm.y) * uHiss * talk;
	cavity = mix(cavity, vec3(0.97, 0.96, 1.0), teeth);
	vec3 mouthCol = mix(vec3(0.28, 0.07, 0.17), cavity, talk);
	col = mix(col, mouthCol, mouthMask);

	// Thought: three small sparks circle inside, near the top, while Wisp thinks.
	float sparks = 0.0;
	for (int k = 0; k < 3; k++) {
		float fk = float(k);
		float a = t * (1.6 + 0.35 * fk) + fk * 2.094;
		vec2 sp = vec2(cos(a) * 0.48, 0.5 + sin(a) * 0.14);
		float dsp = length(q - sp);
		sparks += (smoothstep(0.07, 0.0, dsp) + 0.5 * smoothstep(0.2, 0.0, dsp)) * (0.7 + 0.3 * sin(t * 5.0 + fk * 2.0));
	}
	col += mix(uAccent, vec3(1.0), 0.5) * sparks * 0.6 * uThink * inside * (1.0 - uCalm * 0.6);

	// Finding its voice: motes of light drift from the rim into the heart as it arrives.
	float gath = 0.0;
	for (int k = 0; k < 6; k++) {
		float fk = float(k);
		float ph = fract(t * 0.35 + fk / 6.0);
		float a = fk * 1.047 + t * 0.3;
		vec2 gp = vec2(cos(a), sin(a)) * mix(0.95, 0.12, ph) - vec2(0.0, 0.18) * ph;
		gath += smoothstep(0.07, 0.0, length(q - gp)) * sin(3.14159 * ph);
	}
	float heart = smoothstep(0.55, 0.0, length(q - vec2(0.0, -0.18)));
	col += mix(uAccent, vec3(1.0), 0.5) * (gath * 0.9 + heart * uGather * 0.35) * uGathering * inside;

	// Outside: glow whose hue drifts around the body, ripples while listening, a few motes.
	float dOut = max(d, 0.0);
	vec3 halo = mix(uColA, uColB, 0.5 + 0.5 * sin(ang + t * 0.8 * (1.0 - uCalm)));
	halo = mix(halo, uAccent, 0.3);
	float glow = exp(-dOut * mix(4.2, 2.6, uEnergy)) * (0.3 + 0.42 * uEnergy + uLevel * 0.7) * (1.0 - 0.5 * uSleep);
	// Listening, the glow breathes with the visitor's voice: no rings, just attention.
	glow *= 1.0 + uListen * (0.15 + uInLevel * 0.9);
	float motes = 0.0;
	for (int k = 0; k < 3; k++) {
		float fk = float(k);
		vec2 mp = vec2(cos(t * 0.5 + fk * 2.1), sin(t * 0.7 + fk * 2.1) * 0.65) * (1.5 + 0.12 * sin(t + fk));
		motes += smoothstep(0.07, 0.0, length(p - mp)) * (0.5 + 0.5 * sin(t * 2.7 + fk * 1.7));
	}
	glow += motes * 0.5 * uEnergy * (1.0 - uCalm) * (1.0 - uSleep);
	// Thinking: three motes of thought circle just above the head.
	float thought = 0.0;
	for (int k = 0; k < 3; k++) {
		float fk = float(k);
		float a = t * (1.7 + 0.2 * fk) * (1.0 - 0.8 * uCalm) + fk * 2.094;
		vec2 tp = vec2(cos(a) * 0.62, 1.22 + sin(a) * 0.16);
		thought += smoothstep(0.1, 0.0, length(p - tp)) * (0.75 + 0.25 * sin(a * 2.0));
	}
	glow += thought * uThink * 1.4;
	// Glint: a spark that runs along the rim when Wisp has an idea.
	float ga = mix(2.5, -0.5, uGlint);
	vec2 gp = vec2(cos(ga), sin(ga)) * 1.02;
	vec2 gd = p - gp;
	float star = (0.004 / (abs(gd.x * gd.y) + 0.004)) * smoothstep(0.35, 0.0, length(gd));
	float glint = star * sin(3.14159 * clamp(uGlint, 0.0, 1.0));

	// Each phase's own glow (see the top of this file).
	float angP = atan(p.y, p.x);
	float still = 1.0 - uCalm * 0.75;
	float lean = pow(0.5 + 0.5 * cos(angP - uFacing), 3.0);
	glow *= 1.0 + uListen * lean * (0.5 + 1.3 * uInLevel);
	float inflow = 0.5 + 0.5 * sin(dOut * 16.0 + t * 7.0 * still);
	glow += uHear * (0.12 + uInLevel) * inflow * exp(-dOut * 2.2) * 0.32;
	float comet = pow(0.5 + 0.5 * cos(angP - t * 3.4 * still), 10.0);
	glow += uThink * comet * exp(-dOut * 2.8) * 0.6;
	float outflow = 0.5 + 0.5 * sin(dOut * 12.0 - t * 8.0 * still);
	glow *= 1.0 + uSpeak * (0.15 + uLevel) * outflow * 0.8;
	glow = mix(glow, glow * exp(-dOut * 3.0) * 1.9, uWake);
	// Fade out before the canvas edge, so no glow is ever cut off square.
	glow *= smoothstep(2.5, 1.9, length(p));

	float glowA = clamp(glow * mix(0.62, 0.9, uDark), 0.0, 1.0);
	vec3 glowCol = mix(halo * 0.92, halo * 1.15, uDark);
	float bodyA = mix(0.8, 0.97, fres);
	float outside = 1.0 - inside;
	vec3 rgb = col * bodyA * inside + glowCol * glowA * outside + vec3(glint);
	float alpha = bodyA * inside + glowA * outside + glint;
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
		"uBeat",
		"uMouthW",
		"uHiss",
		"uBrow",
		"uThink",
		"uGather",
		"uGathering",
		"uWake",
		"uHear",
		"uSpeak",
		"uFacing",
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
			gl.uniform1f(loc.uBeat, u.beat);
			gl.uniform1f(loc.uMouthW, u.mouthWidth);
			gl.uniform1f(loc.uHiss, u.hiss);
			gl.uniform1f(loc.uBrow, u.brow);
			gl.uniform1f(loc.uThink, u.think);
			gl.uniform1f(loc.uGather, u.gather);
			gl.uniform1f(loc.uGathering, u.gathering);
			gl.uniform1f(loc.uWake, u.wake);
			gl.uniform1f(loc.uHear, u.hear);
			gl.uniform1f(loc.uSpeak, u.speak);
			gl.uniform1f(loc.uFacing, u.facing);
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
