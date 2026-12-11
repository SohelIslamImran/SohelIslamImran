import { FIREFLIES, type WispUniforms } from "../../lib/wisp/creature";

/**
 * Draws Wisp: one WebGL2 fragment shader over one triangle, no textures, no
 * geometry, no dependencies. The canvas is a small square that follows Wisp
 * (`life.ts`); everything in it is computed per pixel:
 *
 * - **The body** is a drop of living water. Its outline rings with the
 *   creature's wobble modes (`uWaveC`, `uWaveS`) and a faint never-still
 *   shiver, sits a little heavy at the base, and flattens where it rests.
 * - **Inside**, an aurora of the mood's two colours and the accent
 *   (domain-warped noise, `palette.ts`) flows and swirls (faster in thought),
 *   threaded with caustics where the liquid focuses light, round an ember
 *   that beats with its heart. The light sloshes behind the body's motion
 *   (`uSlosh`), bubbles rise in it when it's thrilled (`uFizz`), and the
 *   visitor's words ripple in from the rim while it hears them.
 * - **The face** is drawn on the surface (stereographic coordinates), so it
 *   wraps round the drop as it squashes, and turns with it in a twirl
 *   (`uSpin`). Eyes: open with two catchlights, happy arcs, `> <`, spirals,
 *   sparkles, a wink, lids that tilt with worry or focus, one raised for a
 *   question. Mouth: a smile or a frown, the real speech (open, wide, round,
 *   teeth on a hiss, a tongue inside), an "o", a hum, a cat's `ω`, a yawn,
 *   and a tongue poking out. Cheeks blush.
 * - **Glass cues:** a thin-film rim, fresnel, a soft specular, a crescent
 *   where the key light rakes the rim and light bouncing up from below.
 * - **Ears:** while the microphone is open, light in the phase's colours
 *   gathers just inside the rim, drifts round it and swells with the voice.
 * - **Around it:** a glow whose hue drifts round the body, and each phase's
 *   own: it leans towards the visitor while listening, their words flow in
 *   while it hears, a comet of thought circles while it thinks, and each word
 *   sends a swell outward while it speaks. Fireflies (`fireflies.ts`) pass in
 *   front of the glass and behind it (glowing through), sleep bubbles drift up
 *   as it dozes, thinking drops bud beside it (`…`), a spark runs round the
 *   rim for an idea, and a contact shadow and caustic sit under it.
 * - **Waking:** at `uWake` 0 the whole body is a flat full stop in the
 *   headline's ink; a gloss line sweeps across it and leaves glass behind.
 *
 * On a dark page everything is light; on a light page the glass absorbs
 * (Beer–Lambert) and glows become tints, so it reads as an object on paper.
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

#define FLIES ${FIREFLIES}

uniform vec2 uRes;
uniform float uTime;
uniform vec3 uAccent;
uniform vec3 uInk;
uniform vec3 uGlowA;
uniform vec3 uGlowB;
uniform float uTheme;
uniform vec4 uBody;
uniform float uTilt;
uniform float uSpin;
uniform vec2 uLook;
uniform float uBlink;
uniform float uLid;
uniform vec2 uWink;
uniform float uSmile;
uniform float uJoy;
uniform float uWide;
uniform float uBlush;
uniform float uQuiz;
uniform float uBrow;
uniform float uSquint;
uniform float uDizzy;
uniform float uStar;
uniform vec4 uMouth;
uniform float uOh;
uniform float uCat;
uniform float uTongue;
uniform float uYawn;
uniform float uHmm;
uniform float uGlow;
uniform float uBeat;
uniform float uWake;
uniform float uSleep;
uniform vec2 uEars;
uniform float uVoice;
uniform vec3 uWaveC;
uniform vec3 uWaveS;
uniform vec2 uSlosh;
uniform float uFizz;
uniform float uZzz;
uniform vec4 uPhase;
uniform vec4 uDotA;
uniform vec4 uDotB;
uniform vec4 uFly[FLIES];
uniform float uFlyZ[FLIES];
uniform float uPerch;
uniform float uGlint;
out vec4 o;

const float TAU = 6.2831853;

float max3(vec3 v) { return max(v.r, max(v.g, v.b)); }
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
vec3 toLin(vec3 c) { return c * c; }
vec3 toSrgb(vec3 c) { return sqrt(clamp(c, 0.0, 1.0)); }
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
// atan(y, x) is undefined at the origin (GLSL ES 3.00 8.1): the centre of the body, an eye.
float angleOf(vec2 v) { return dot(v, v) > 1e-12 ? atan(v.y, v.x) : 0.0; }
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
float sdRoundBox(vec2 p, vec2 b, float r) {
	vec2 q = abs(p) - b + r;
	return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
float sdArc(vec2 p, vec2 sc, float ra, float rb) {
	p.x = abs(p.x);
	return ((sc.y * p.x > sc.x * p.y) ? length(p - sc * ra) : abs(length(p) - ra)) - rb;
}
float sdSegment(vec2 p, vec2 a, vec2 b) {
	vec2 pa = p - a, ba = b - a;
	return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0));
}
// A tall rounded eye: w wide, hh half-high.
float capsule(vec2 e, float w, float hh) {
	float r = min(w, hh);
	float k = max(hh - r, 0.0);
	vec2 q = vec2(e.x * r / w, e.y - clamp(e.y, -k, k));
	return length(q) - r;
}
// Happy eye: an upturned arc with round caps.
float arcEye(vec2 e) {
	vec2 a = e + vec2(0.0, 0.075);
	float ring = abs(length(a) - 0.125) - 0.034;
	if (a.y < 0.0) ring = length(vec2(abs(a.x) - 0.125, a.y)) - 0.034;
	return ring;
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
// Light on a dark page: alpha is its brightest channel, so it adds light without veiling.
vec4 glowLayer(vec3 lin) {
	vec3 s = toSrgb(lin);
	return vec4(s, max3(s));
}
// A tint on a light page: the colour, at coverage a.
vec4 tintLayer(vec3 lin, float a) {
	a = clamp(a, 0.0, 1.0);
	return vec4(toSrgb(lin) * a, a);
}
vec4 over(vec4 top, vec4 under) { return top + under * (1.0 - top.a); }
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
	// pow() of a negative is undefined, and normalize() can leave N.z a hair over 1.
	float edge = max(1.0 - N.z, 0.0);
	col += mix(acc, vec3(1.0), 0.7) * pow(edge, 4.0) * mix(0.8, 0.1, uTheme);
	col *= 1.0 - uTheme * 0.4 * pow(edge, 2.5);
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
	vec3 L = normalize(vec3(-0.45, 0.65, 0.65));
	float t = uTime;
	float wake = clamp(uWake, 0.0, 1.0);
	float alive = smoothstep(0.55, 0.95, wake);
	// Asleep, everything slows.
	float pace = 1.0 - 0.75 * uSleep;

	// ── The drop: its outline rings like water ──────────────────────────────
	float R = min(uBody.z, uBody.w);
	float bpx = px / R;
	vec2 rp = p - uBody.xy;
	float cs = cos(uTilt);
	float sn = sin(uTilt);
	rp = vec2(cs * rp.x + sn * rp.y, -sn * rp.x + cs * rp.y);
	vec2 q = rp / uBody.zw;
	float ang = angleOf(q);
	float wob = uWaveC.x * cos(2.0 * ang) + uWaveS.x * sin(2.0 * ang)
		+ uWaveC.y * cos(3.0 * ang) + uWaveS.y * sin(3.0 * ang)
		+ uWaveC.z * cos(4.0 * ang) + uWaveS.z * sin(4.0 * ang);
	wob += alive * pace * (0.011 * sin(3.0 * ang + t * 2.1) + 0.008 * sin(5.0 * ang - t * 1.7));
	vec2 s = q;
	// A drop: a touch narrower at the top, and flattened where it sits.
	s.x *= 1.0 + 0.06 * q.y * alive;
	s.y *= 1.0 + uPerch * 0.1 * smoothstep(0.55, 1.0, -q.y) * alive;
	float rb = 1.0 + wob;
	float ls = length(s);
	float dBody = (ls - rb) * R;
	float cov = clamp(0.5 - dBody / px, 0.0, 1.0);
	float r = clamp(ls / rb, 0.0, 1.0);
	float h = sqrt(max(1.0 - r * r, 0.0));
	vec3 N = normalize(vec3(s / rb, h + 0.03));
	float nv = N.z;
	// Clamped: pow() of a negative is undefined, and normalize() can leave N.z a hair over 1.
	float edge = max(1.0 - nv, 0.0);
	float fres = pow(edge, 2.2);

	// ── Fireflies, before the body: the ones behind it glow through the glass ──
	vec4 front = vec4(0.0);
	vec4 back = vec4(0.0);
	vec3 flyLight = mix(mix(ga, vec3(1.0, 0.86, 0.45), 0.5), vec3(1.0), 0.3);
	vec3 flyInk = mix(acc, ga, 0.35) * 0.75;
	for (int i = 0; i < FLIES; i++) {
		vec4 F = uFly[i];
		if (F.w <= 0.003) continue;
		vec2 d = p - F.xy;
		float r0 = max(F.z, px * 0.9);
		float rr2 = dot(d, d) / (r0 * r0);
		float coreF = exp(-rr2 * 1.7);
		float haloF = exp(-rr2 * 0.07) * 0.32;
		float twinkle = 0.0016 / (abs(d.x * d.y) / (r0 * r0) * 0.002 + 0.0016) * exp(-sqrt(rr2) * 0.33) * 0.22;
		vec4 dk = glowLayer(flyLight * (coreF * 1.15 + haloF + twinkle) * F.w);
		// On a light page: a crisp, deeper core with a tiny warm spark, not a smudge
		// (a white centre the size of the core reads as a hole in it).
		vec4 lt = tintLayer(flyInk, (coreF * 1.35 + haloF * 0.3 + twinkle * 0.6) * F.w);
		lt = over(glowLayer(vec3(1.0, 0.92, 0.66) * exp(-rr2 * 11.0) * 0.4 * F.w), lt);
		vec4 layer = mix(dk, lt, uTheme);
		if (uFlyZ[i] >= 0.0) front = over(layer, front);
		else back = over(layer, back);
	}

	vec4 body = vec4(0.0);
	if (cov > 0.0) {
		// ── Inside: an aurora, sloshing behind the motion ──────────────────
		vec2 iq = q - uSlosh * (0.55 + 0.45 * h);
		float stir = (0.22 + 0.9 * max(uPhase.z, smoothstep(0.6, 1.0, uGlow))) * pace;
		float ft = t * stir;
		vec2 aq = rot(ft * 0.45 + uSpin) * (iq * 1.25);
		vec2 warp = vec2(fbm(aq * 1.3 + ft), fbm(aq * 1.3 - ft + 3.1));
		float f = fbm(aq * 1.6 + warp * 1.8 + vec2(0.0, -ft));
		vec3 aur = mix(ga, gb, smoothstep(0.28, 0.75, f));
		vec3 third = mix(mix(acc, vec3(1.0), 0.45), gb, 0.25);
		aur = mix(aur, third, 0.45 * smoothstep(0.55, 0.95, warp.y));
		aur = mix(aur, acc, 0.18 * smoothstep(0.45, 0.9, warp.x));
		// Caustics: threads of light where the liquid focuses it.
		float web = pow(1.0 - abs(2.0 * fract(f * 3.2 + warp.x * 0.6 - t * 0.04 * pace) - 1.0), 10.0) * h;
		vec2 cq = iq - vec2(0.0, -0.18);
		float core = smoothstep(1.1, 0.05, length(cq));
		float ember = exp(-dot(cq, cq) * mix(4.6, 3.0, uBeat));
		float pulse = 1.0 + uVoice * 0.9 + uEars.x * uEars.y * 0.6 + uBeat * 0.14;
		float coreI = (0.5 + 0.5 * uGlow) * pulse * (1.0 - 0.55 * uSleep);
		vec3 aurC = aur * (0.8 + 0.55 * f);
		float awake = 1.0 - 0.6 * uSleep;
		// Dark page: smoked glass lit from within.
		vec3 dk = mix(vec3(0.2), acc * 0.9, 0.35) * (0.26 + 0.32 * h);
		dk = mix(dk, aurC, clamp(core * coreI * 1.15, 0.0, 1.0));
		dk += aur * core * core * (0.18 + 0.35 * uGlow + uVoice * 0.6) * awake;
		dk += mix(ga, vec3(1.0), 0.6) * ember * (0.1 + 0.38 * uGlow + 0.25 * uBeat) * awake;
		dk += mix(aur, vec3(1.0), 0.5) * web * (0.16 + 0.3 * uGlow) * awake;
		// Light page: coloured glass on paper, the aurora showing through.
		vec3 absorb = -log(max(mix(acc, gb, 0.3), vec3(0.03))) * 0.55;
		vec3 lt = exp(-absorb * (0.18 + 1.05 * h)) * 0.98;
		// The aurora, with the shade of the liquid's depth: colour swirls you can see into.
		vec3 deep = aur * mix(1.12, 0.78, smoothstep(0.3, 0.8, f));
		lt = mix(lt, deep, clamp(core * coreI * 0.9, 0.0, 0.82));
		lt += mix(ga, vec3(1.0), 0.5) * ember * (0.08 + 0.26 * uGlow) * awake;
		lt += mix(aur, vec3(1.0), 0.7) * web * 0.32 * awake;
		vec3 col = mix(dk, lt, uTheme);
		// Hearing: the visitor's words ripple in from the rim towards the heart.
		float inward = 0.5 + 0.5 * sin(r * 15.0 + t * 7.0 * pace);
		col += aur * inward * uPhase.y * (0.06 + 0.3 * uEars.y);
		// Bubbles rising when it's thrilled, or full of a swallowed firefly.
		if (uFizz > 0.01) {
			float fz = 0.0;
			for (int k = 0; k < 6; k++) {
				float fk = float(k);
				float y = fract(t * (0.22 + 0.2 * fract(fk * 0.618)) + fk * 0.37) * 2.3 - 1.15;
				float x = (fract(fk * 0.734) - 0.5) * 1.1 + 0.06 * sin(t * 2.0 + fk * 1.7);
				vec2 bp = iq - vec2(x, y);
				float br = 0.035 + 0.035 * fract(fk * 0.41);
				float bd = length(bp) - br;
				float ring = clamp(1.0 - abs(bd + 0.005) / (0.009 + bpx), 0.0, 1.0);
				float shine = smoothstep(br * 0.55, 0.0, length(bp - vec2(-br * 0.35, br * 0.35)));
				fz += (ring * 0.6 + shine * 0.9) * smoothstep(1.15, 0.75, abs(y));
			}
			col += mix(aur, vec3(1.0), 0.6) * fz * uFizz * mix(0.75, 0.55, uTheme);
		}
		// Fireflies behind it, seen through the glass.
		col += toLin(back.rgb) * mix(0.55, 0.25, uTheme);

		// ── The face, on the surface, turned by a twirl, nudged by the gaze ──
		float cy = cos(uSpin);
		float sy = sin(uSpin);
		vec3 Nf = vec3(cy * N.x - sy * N.z, N.y, sy * N.x + cy * N.z);
		float shown = smoothstep(0.0, 0.3, Nf.z) * alive;
		vec2 f2 = Nf.xy / (1.0 + max(Nf.z, 0.0)) * 2.0 - uLook * vec2(0.34, 0.26);
		float fw = bpx * 1.3;
		// Eyes. side: -1 left, 1 right; e is mirrored (x > 0 towards the outer corner).
		float side = f2.x < 0.0 ? -1.0 : 1.0;
		vec2 e = vec2(abs(f2.x) - 0.31, f2.y + 0.01 - uQuiz * 0.07 * side);
		float wideK = 1.0 + 0.16 * uWide;
		float ew = 0.125 * wideK * (1.0 + uQuiz * 0.12 * side);
		float eh = 0.215 * wideK * (1.0 + uQuiz * 0.26 * side) * (1.0 + 0.06 * uEars.x);
		float shut = clamp(max(uBlink, side < 0.0 ? uWink.x : uWink.y), 0.0, 1.0);
		float hh = eh * max(1.0 - shut, 0.07);
		// Lids: a slanted cut. Worried droops the outer corners; focused lowers the inner ones;
		// heavy (sleepy, bored) lowers the whole lid over the eye.
		float brow = clamp(uBrow, -1.0, 1.0);
		float lidTop = hh * (1.0 - 0.42 * abs(brow) - 1.15 * uLid) + 0.02 * (1.0 - abs(brow));
		float dEye = max(capsule(e, ew, hh), (e.y - lidTop) - brow * 0.75 * e.x);
		dEye = mix(dEye, arcEye(e), uJoy);
		float dSq = min(sdSegment(e, vec2(-0.08, 0.0), vec2(0.085, 0.095)), sdSegment(e, vec2(-0.08, 0.0), vec2(0.085, -0.095))) - 0.03;
		dEye = mix(dEye, dSq, uSquint);
		vec2 ce = vec2(f2.x - side * 0.31, e.y);
		if (uDizzy > 0.01) {
			// A spiral, turning: the eyes go round and round.
			float a = angleOf(ce) + t * 7.0 * side;
			float rr = length(ce);
			float pitch = 0.05;
			float n = floor((rr / pitch - a / TAU) + 0.5);
			float dSp = max(abs(rr - pitch * (a / TAU + n)) - 0.014, rr - 0.15);
			dEye = mix(dEye, dSp, uDizzy);
		}
		float eye = clamp(0.5 - dEye / fw, 0.0, 1.0) * shown;
		float openness = 1.0 - max(max(uJoy, uSquint), max(shut, uDizzy));
		vec3 eyeInk = mix(vec3(0.010, 0.010, 0.026), mix(acc, vec3(1.0), 0.3) * 0.6, smoothstep(-0.02, -0.2, e.y) * 0.85 * openness);
		col = mix(col, eyeInk, eye);
		// Catchlights: two reflections of the light, sparkles when it's thrilled.
		float c1 = clamp(0.5 - (length(ce - vec2(-0.04, 0.08) * wideK) - 0.042 * (1.0 - 0.55 * uStar)) / fw, 0.0, 1.0);
		float c2 = clamp(0.5 - (length(ce - vec2(0.035, -0.07)) - 0.02) / fw, 0.0, 1.0);
		vec2 sc = rot(0.25 * sin(t * 2.0)) * (ce - vec2(-0.012, 0.04));
		float dStar = min(abs(sc.x) / 0.095 + abs(sc.y) / 0.026, abs(sc.x) / 0.026 + abs(sc.y) / 0.095) - 1.0;
		float sparkle = clamp(0.5 - dStar * 0.026 / fw, 0.0, 1.0) * uStar;
		float lit = max(max(c1, c2 * 0.85), sparkle) * smoothstep(0.25, 0.6, 1.0 - shut) * max(openness, 0.0);
		col = mix(col, vec3(1.0), lit * eye);
		// Cheeks.
		vec2 bq = vec2(abs(f2.x) - 0.5, f2.y + 0.2);
		float cheeks = smoothstep(0.17, 0.0, length(bq * vec2(1.0, 1.7)));
		col = mix(col, vec3(1.0, 0.26, 0.4), cheeks * (0.1 + 0.48 * uBlush) * shown * (1.0 - 0.5 * uSleep));
		// Mouth.
		vec2 m = f2 - vec2(uHmm * 0.08, -0.3);
		float curve = 3.2 * uSmile;
		float halfW = 0.075 + 0.035 * abs(uSmile);
		float mx = clamp(m.x, -halfW, halfW);
		float dLine = length(m - vec2(mx, -0.012 + curve * mx * mx)) - 0.017;
		vec2 cupA = vec2(sin(1.15), cos(1.15));
		float dCat = min(sdArc(vec2(m.x - 0.058, 0.016 - m.y), cupA, 0.058, 0.016), sdArc(vec2(m.x + 0.058, 0.016 - m.y), cupA, 0.058, 0.016));
		float dClosed = mix(dLine, dCat, uCat);
		float mo = max(uMouth.x, max(uOh * 0.55, uYawn));
		float mw = mix(uMouth.y, 0.0, max(uHmm, max(uOh, uYawn)));
		float roundness = max(uMouth.z, uOh);
		float mwid = 0.06 + 0.11 * mw + 0.04 * mo - 0.025 * roundness + 0.045 * uYawn;
		float mhei = 0.012 + mo * (0.12 + 0.07 * (1.0 - mw)) * (1.0 - 0.35 * roundness) + 0.06 * uYawn;
		vec2 mm = vec2(m.x, m.y - max(uSmile, 0.0) * 1.4 * m.x * m.x + mhei * 0.25);
		float dOpen = sdRoundBox(mm, vec2(mwid, mhei), min(mwid, mhei) * 0.95);
		float talk = smoothstep(0.02, 0.12, mo);
		float dM = mix(dClosed, dOpen, talk);
		float mouth = clamp(0.5 - dM / fw, 0.0, 1.0) * shown;
		vec3 cavity = mix(toLin(vec3(0.42, 0.1, 0.24)), toLin(vec3(0.24, 0.05, 0.13)), smoothstep(-mhei, mhei, mm.y));
		vec3 tongueC = toLin(vec3(0.98, 0.45, 0.56));
		// A tongue rises from the bottom of an open mouth; teeth show on a hiss.
		float dTongue = length((mm - vec2(0.0, -mhei * 0.95)) / vec2(mwid * 0.62, mhei * 0.55 + 0.01)) - 1.0;
		cavity = mix(cavity, tongueC, (1.0 - smoothstep(-0.06, 0.06, dTongue)) * smoothstep(0.25, 0.55, mo) * 0.9);
		float teeth = smoothstep(mhei - 0.035 - 0.02 * uMouth.w, mhei - 0.02, mm.y) * uMouth.w * talk;
		cavity = mix(cavity, vec3(0.92), teeth);
		col = mix(col, mix(toLin(vec3(0.22, 0.05, 0.12)), cavity, talk), mouth);
		// A blep: the tip of the tongue poking out under a closed mouth.
		if (uTongue > 0.01) {
			vec2 tq = m - vec2(0.022, -0.012 - 0.04 * uTongue);
			vec2 tr = vec2(0.052, 0.05 * uTongue + 0.006);
			float dTip = (length(tq / tr) - 1.0) * min(tr.x, tr.y);
			// It comes out from under the lip: nothing above the mouth's line.
			dTip = max(dTip, m.y + 0.012 - curve * m.x * m.x);
			float tip = clamp(0.5 - dTip / fw, 0.0, 1.0) * shown;
			// A little groove down the middle.
			vec3 tc = tongueC * (1.0 - 0.28 * smoothstep(0.012, 0.0, abs(tq.x)) * smoothstep(0.01, -0.03, tq.y));
			col = mix(col, tc, tip);
		}

		// Ears open: light gathers inside the rim, drifts round it and swells with the voice.
		float earBand = smoothstep(0.32, 0.82, 1.0 - nv);
		float drift = 0.68 + 0.32 * sin(ang * 2.0 - t * 1.8 + uEars.y * 3.0);
		vec3 earC = mix(mix(ga, gb, 0.5 + 0.5 * sin(ang - t * 0.9)), vec3(1.0), 0.22);
		col += earC * earBand * drift * uEars.x * (0.24 + 0.9 * uEars.y) * mix(1.0, 0.75, uTheme) * alive;

		// Glass: thin film and fresnel; light pages get an absorbing edge.
		vec3 film = 0.5 + 0.5 * cos(TAU * (fres * 1.3 + 0.12 * sin(ang + t * 0.2) + t * 0.03 + vec3(0.0, 0.33, 0.67)));
		film = mix(film, mix(film, aur * 1.2, 0.45), uTheme);
		col += film * fres * mix(0.26, 0.14, uTheme);
		col += mix(acc, vec3(1.0), 0.75) * pow(edge, 5.0) * mix(0.85, 0.1, uTheme);
		col *= 1.0 - uTheme * 0.55 * pow(edge, 3.5);
		col *= 0.84 + 0.26 * clamp(dot(N, L), 0.0, 1.0);
		col += vec3(1.0) * pow(clamp(dot(reflect(-L, N), vec3(0.0, 0.0, 1.0)), 0.0, 1.0), 36.0) * 0.8;
		// A crescent where the key light rakes the rim; light bouncing up from below.
		vec2 dir = normalize(q + 1e-4);
		float dn = ls - rb;
		col += vec3(1.0) * smoothstep(0.11, 0.0, abs(dn + 0.075)) * smoothstep(0.25, 0.95, dot(dir, normalize(vec2(-0.6, 0.8)))) * mix(0.42, 0.3, uTheme);
		col += aur * smoothstep(0.16, 0.0, abs(dn + 0.1)) * smoothstep(0.3, 0.95, -dir.y) * 0.5;

		// Waking: a gloss line sweeps across the ink dot and leaves glass behind.
		float sweep = mix(-1.8, 1.8, smoothstep(0.04, 0.62, wake));
		float glass = smoothstep(-0.18, 0.18, sweep - (q.x - q.y) * 0.72);
		// Squared by hand: pow() of a negative is undefined, and NaN * 0.0 is still NaN.
		float gx = (sweep - (q.x - q.y) * 0.72) / 0.09;
		float gline = exp(-gx * gx) * (1.0 - alive) * step(0.02, wake);
		vec3 dotCol = mix(ink, ink * 0.7 + acc * 0.3, smoothstep(0.0, 0.3, wake));
		col = mix(dotCol, col, glass) + vec3(1.0) * gline * 0.6;

		// Liquid glass: a touch of the page shows through the middle.
		float aBody = cov * mix(1.0, mix(mix(0.86, 0.9, uTheme), 0.98, fres), glass);
		body = vec4(toSrgb(neutral(col)) * aBody, aBody);
	}

	// ── Around it ────────────────────────────────────────────────────────────
	float dOut = max(dBody, 0.0) / R;
	float reach = length(rp) / R;
	float angP = angleOf(rp);
	vec3 halo = mix(mix(ga, gb, 0.5 + 0.5 * sin(angP + t * 0.8 * pace)), acc, 0.3);
	float energy = clamp(uGlow, 0.0, 1.0);
	float glow = exp(-dOut * mix(4.2, 2.6, energy)) * (0.24 + 0.4 * energy + uVoice * 0.7) * (1.0 - 0.55 * uSleep);
	// Each phase glows its own way.
	float facing = angleOf(vec2(uLook.x, uLook.y + 0.001));
	float lean = pow(max(0.5 + 0.5 * cos(angP - facing), 0.0), 3.0) * clamp(length(uLook) * 1.6, 0.3, 1.0);
	glow *= 1.0 + uPhase.x * ((0.15 + 0.9 * uEars.y) + lean * (0.5 + 1.3 * uEars.y));
	glow += uPhase.y * (0.12 + uEars.y) * (0.5 + 0.5 * sin(dOut * 16.0 + t * 7.0 * pace)) * exp(-dOut * 2.2) * 0.32;
	glow += uPhase.z * pow(max(0.5 + 0.5 * cos(angP - t * 3.4 * pace), 0.0), 10.0) * exp(-dOut * 2.8) * 0.6;
	glow *= 1.0 + uPhase.w * (0.15 + uVoice) * (0.5 + 0.5 * sin(dOut * 12.0 - t * 8.0 * pace)) * 0.8;
	// Waking draws the glow in close, like an in-breath.
	glow = mix(glow * exp(-dOut * 3.0) * 1.6, glow, alive) * smoothstep(0.2, 0.7, wake);
	// Fade well before the canvas edge, so no glow is ever cut off square.
	glow *= smoothstep(2.55, 1.85, reach);
	vec4 under = mix(glowLayer(halo * glow * 0.85), tintLayer(halo * 0.9, glow * 0.3), uTheme);

	// Contact shadow and a caustic where it stands.
	float baseY = uBody.y - uBody.w;
	vec2 g = (p - vec2(uBody.x + 0.03, baseY - 0.015)) / vec2(uBody.z * 0.95, 0.06);
	float shA = exp(-dot(g, g) * 1.6) * uPerch * mix(0.3, 0.26, uTheme) * smoothstep(0.3, 0.8, wake);
	under = over(vec4(uAccent * 0.2 * shA, shA), under);
	vec2 g2 = (p - vec2(uBody.x + 0.05, baseY - 0.02)) / vec2(uBody.z * 0.45, 0.03);
	float caus = exp(-dot(g2, g2) * 1.8) * uPerch * mix(0.75, 0.5, uTheme) * alive;
	under = over(glowLayer(mix(halo, vec3(1.0), 0.45) * caus), under);

	// Sleep bubbles drifting up as it dozes.
	vec4 zzz = vec4(0.0);
	if (uZzz > 0.01) {
		for (int k = 0; k < 3; k++) {
			float ph = fract(t * 0.2 + float(k) / 3.0);
			vec2 c = uBody.xy + vec2((0.62 + 0.55 * ph) * uBody.z + 0.06 * R * sin(t * 1.3 + float(k) * 2.0), (0.85 + 1.05 * ph) * uBody.w);
			float br = (0.06 + 0.13 * ph) * R;
			float bd = length(p - c) - br;
			float ring = clamp(1.0 - abs(bd + px) / (px * 1.6 + 0.012 * R), 0.0, 1.0);
			float shine = smoothstep(br * 0.5, 0.0, length(p - c - vec2(-br * 0.35, br * 0.35)));
			float a = (ring * 0.7 + shine * 0.8) * sin(3.14159 * ph) * uZzz;
			zzz = over(mix(glowLayer(mix(halo, vec3(1.0), 0.5) * a), tintLayer(mix(acc, halo, 0.4) * 0.8, a * 0.8), uTheme), zzz);
		}
	}

	vec4 dA = drop(p, uDotA, acc, ga, px, L);
	vec4 dB = drop(p, uDotB, acc, ga, px, L);

	// A spark running round the rim: an idea.
	float gA = mix(2.5, -0.5, uGlint);
	vec2 gd = (p - uBody.xy - vec2(cos(gA), sin(gA)) * uBody.zw * 1.02) / R;
	float star = (0.004 / (abs(gd.x * gd.y) + 0.004)) * smoothstep(0.35, 0.0, length(gd)) * sin(3.14159 * clamp(uGlint, 0.0, 1.0));
	vec4 spark = mix(glowLayer(vec3(star)), tintLayer(mix(acc, vec3(1.0), 0.3), star * 0.8), uTheme * 0.5);

	vec4 acc4 = under;
	acc4 = over(back, acc4);
	acc4 = over(dA, acc4);
	acc4 = over(dB, acc4);
	acc4 = over(body, acc4);
	acc4 = over(front, acc4);
	acc4 = over(zzz, acc4);
	acc4 = over(spark, acc4);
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
	"uSpin",
	"uLook",
	"uBlink",
	"uLid",
	"uWink",
	"uSmile",
	"uJoy",
	"uWide",
	"uBlush",
	"uQuiz",
	"uBrow",
	"uSquint",
	"uDizzy",
	"uStar",
	"uMouth",
	"uOh",
	"uCat",
	"uTongue",
	"uYawn",
	"uHmm",
	"uGlow",
	"uBeat",
	"uWake",
	"uSleep",
	"uEars",
	"uVoice",
	"uWaveC",
	"uWaveS",
	"uSlosh",
	"uFizz",
	"uZzz",
	"uPhase",
	"uDotA",
	"uDotB",
	"uFly",
	"uFlyZ",
	"uPerch",
	"uGlint",
] as const;

export interface Renderer {
	/** Draws a frame; false while the shader is still being built (nothing drawn yet). */
	render(uniforms: WispUniforms): boolean;
	resize(cssSize: number, dpr: number): void;
	dispose(): void;
	/** The context is gone for now; it may come back. */
	readonly lost: boolean;
	/** The shader could not be built: this renderer will never draw. */
	readonly failed: boolean;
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

	// The driver may build the program on its own thread
	// (KHR_parallel_shader_compile). Asking for the result before then would
	// block the page until it is done, so the first frames only poll for it,
	// and the headline's full stop stays in place until Wisp can be drawn.
	const parallel = gl.getExtension("KHR_parallel_shader_compile") as {
		COMPLETION_STATUS_KHR: number;
	} | null;
	const shader = (type: number, source: string) => {
		const made = gl.createShader(type);
		if (!made) return undefined;
		gl.shaderSource(made, source);
		gl.compileShader(made);
		return made;
	};
	const vs = shader(gl.VERTEX_SHADER, VERTEX);
	const fs = shader(gl.FRAGMENT_SHADER, FRAGMENT);
	const program = gl.createProgram();
	if (!vs || !fs || !program) {
		if (vs) gl.deleteShader(vs);
		if (fs) gl.deleteShader(fs);
		if (program) gl.deleteProgram(program);
		return undefined;
	}
	gl.attachShader(program, vs);
	gl.attachShader(program, fs);
	gl.linkProgram(program);
	// No attributes: the vertex shader makes its triangle from gl_VertexID.
	const vao = gl.createVertexArray();
	gl.bindVertexArray(vao);
	gl.clearColor(0, 0, 0, 0);

	let state: "building" | "ready" | "failed" = "building";
	let loc = {} as Record<(typeof NAMES)[number], WebGLUniformLocation | null>;
	/** Reads the built program; true when it can draw. */
	const finish = () => {
		if (gl.getProgramParameter(program, gl.LINK_STATUS)) {
			gl.useProgram(program);
			loc = Object.fromEntries(
				NAMES.map((name) => [name, gl.getUniformLocation(program, name)]),
			) as typeof loc;
			state = "ready";
		} else {
			if (import.meta.env.DEV) {
				console.warn(
					"Wisp shader:",
					gl.getShaderInfoLog(fs) || gl.getShaderInfoLog(vs) || gl.getProgramInfoLog(program),
				);
			}
			state = "failed";
		}
		gl.deleteShader(vs);
		gl.deleteShader(fs);
		return state === "ready";
	};
	if (!parallel && !finish()) {
		gl.deleteVertexArray(vao);
		gl.deleteProgram(program);
		return undefined;
	}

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
		get failed() {
			return state === "failed";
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
			if (lost) return false;
			if (state === "building") {
				if (parallel && !gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR))
					return false;
				finish();
			}
			if (state !== "ready") return false;
			gl.uniform2f(loc.uRes, canvas.width, canvas.height);
			gl.uniform1f(loc.uTime, u.time);
			gl.uniform3fv(loc.uAccent, u.accent);
			gl.uniform3fv(loc.uInk, u.ink);
			gl.uniform3fv(loc.uGlowA, u.glowA);
			gl.uniform3fv(loc.uGlowB, u.glowB);
			gl.uniform1f(loc.uTheme, u.theme);
			gl.uniform4fv(loc.uBody, u.body);
			gl.uniform1f(loc.uTilt, u.tilt);
			gl.uniform1f(loc.uSpin, u.spin);
			gl.uniform2fv(loc.uLook, u.look);
			gl.uniform1f(loc.uBlink, u.blink);
			gl.uniform1f(loc.uLid, u.lid);
			gl.uniform2fv(loc.uWink, u.wink);
			gl.uniform1f(loc.uSmile, u.smile - u.frown);
			gl.uniform1f(loc.uJoy, u.joy);
			gl.uniform1f(loc.uWide, u.wide);
			gl.uniform1f(loc.uBlush, u.blush);
			gl.uniform1f(loc.uQuiz, u.quiz);
			gl.uniform1f(loc.uBrow, u.brow);
			gl.uniform1f(loc.uSquint, u.squint);
			gl.uniform1f(loc.uDizzy, u.dizzy);
			gl.uniform1f(loc.uStar, u.star);
			gl.uniform4fv(loc.uMouth, u.mouth);
			gl.uniform1f(loc.uOh, u.oh);
			gl.uniform1f(loc.uCat, u.cat);
			gl.uniform1f(loc.uTongue, u.tongue);
			gl.uniform1f(loc.uYawn, u.yawn);
			gl.uniform1f(loc.uHmm, u.hmm);
			gl.uniform1f(loc.uGlow, u.glow);
			gl.uniform1f(loc.uBeat, u.beat);
			gl.uniform1f(loc.uWake, u.wake);
			gl.uniform1f(loc.uSleep, u.sleep);
			gl.uniform2fv(loc.uEars, u.ears);
			gl.uniform1f(loc.uVoice, u.voice);
			gl.uniform3fv(loc.uWaveC, u.waveC);
			gl.uniform3fv(loc.uWaveS, u.waveS);
			gl.uniform2fv(loc.uSlosh, u.slosh);
			gl.uniform1f(loc.uFizz, u.fizz);
			gl.uniform1f(loc.uZzz, u.zzz);
			gl.uniform4fv(loc.uPhase, u.phase);
			gl.uniform4fv(loc.uDotA, u.dotA);
			gl.uniform4fv(loc.uDotB, u.dotB);
			gl.uniform4fv(loc.uFly, u.flies);
			gl.uniform1fv(loc.uFlyZ, u.flyZ);
			gl.uniform1f(loc.uPerch, u.perch);
			gl.uniform1f(loc.uGlint, u.glint);
			gl.clear(gl.COLOR_BUFFER_BIT);
			gl.drawArrays(gl.TRIANGLES, 0, 3);
			return true;
		},
		dispose() {
			canvas.removeEventListener("webglcontextlost", onLost);
			// Still compiling: the shaders are deleted once the build is read, which now never happens.
			if (state === "building") {
				gl.deleteShader(vs);
				gl.deleteShader(fs);
			}
			gl.deleteVertexArray(vao);
			gl.deleteProgram(program);
			// Never force a context loss here: the same canvas may be reused (React remounts).
		},
	};
}
