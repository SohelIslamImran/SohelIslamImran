export const quadVert = `#version 300 es
in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

const hash = `
uint pcg(uint v) {
	uint state = v * 747796405u + 2891336453u;
	uint word = ((state >> ((state >> 28u) + 4u)) ^ state) * 277803737u;
	return (word >> 22u) ^ word;
}
float rand(uvec3 s) { return float(pcg(s.x ^ pcg(s.y ^ pcg(s.z)))) / 4294967295.0; }
`;

export const agentFrag = `#version 300 es
precision highp float;
precision highp int;
uniform sampler2D uState;
uniform sampler2D uTrail;
uniform float uSim;
uniform float uRadius;
uniform float uSA;
uniform float uSO;
uniform float uRA;
uniform float uSS;
uniform uint uFrame;
uniform vec3 uLight;
uniform float uLightR;
uniform float uCap;
uniform float uScouts;
uniform float uChemo;
uniform float uRim;
uniform float uChemoCap;
uniform vec4 uFood[40];
uniform int uFoodCount;
uniform vec3 uTarget;
uniform float uCrowd;
uniform float uCrowdAt;
uniform vec2 uSated;
out vec4 o;
${hash}
float sense(vec2 p, float a, float appetite) {
	vec2 q = p + vec2(cos(a), sin(a)) * uSO;
	vec4 f = texture(uTrail, (q + 0.5) / uSim);
	float t = min(f.r, uCap) + appetite * uChemo * log(1.0 + min(f.a, uChemoCap));
	t -= uCrowd * max(0.0, f.b - uCrowdAt);
	vec2 d = q - uLight.xy;
	t -= uLight.z * exp(-dot(d, d) / (uLightR * uLightR));
	vec2 c = q - vec2(uSim * 0.5);
	float rc = length(c);
	t -= uRim * smoothstep(uRadius - 16.0, uRadius, rc);
	if (rc > uRadius) t -= 1e4;
	return t;
}
void main() {
	ivec2 cell = ivec2(gl_FragCoord.xy);
	vec4 s = texelFetch(uState, cell, 0);
	vec2 p = s.xy;
	float a = s.z;
	float r = rand(uvec3(cell, uFrame));
	float r2 = rand(uvec3(cell, uFrame + 7919u));
	float r3 = rand(uvec3(cell.yx, uFrame * 3u + 17u));
	float id = fract(s.w);
	float hunger = floor(s.w);
	float jitter = mix(0.85, 1.15, id);
	float appetite = smoothstep(uSated.x, uSated.y, hunger);
	float f = sense(p, a, appetite);
	float l = sense(p, a + uSA, appetite);
	float rr = sense(p, a - uSA, appetite);
	if (id < uScouts) {
		a += (r - 0.5) * 0.25;
		if (uTarget.z > 0.0) {
			vec2 to = uTarget.xy - p;
			float want = atan(to.y, to.x);
			float near = smoothstep(uSim * 0.04, uSim * 0.3, length(to));
			a += sin(want - a) * 0.05 * uTarget.z * mix(0.3, 1.0, near) * step(id, uScouts * 0.6);
		}
	} else if (f > l && f > rr) {
	} else if (f < l && f < rr) {
		a += (r - 0.5) * 2.0 * uRA;
	} else if (l > rr) {
		a += uRA * r;
	} else if (rr > l) {
		a -= uRA * r;
	}
	vec2 dl = p - uLight.xy;
	float glare = uLight.z * exp(-dot(dl, dl) / (uLightR * uLightR * 0.6));
	if (glare > 2.0 && r2 < 0.2) a = atan(dl.y, dl.x) + (r2 - 0.1) * 3.0;
	vec2 np = p + vec2(cos(a), sin(a)) * uSS * jitter;
	vec2 c = np - vec2(uSim * 0.5);
	if (dot(c, c) > (uRadius - 1.0) * (uRadius - 1.0)) {
		np = p;
		a = atan(-c.y, -c.x) + (r2 - 0.5) * 2.4;
	}
	bool fed = false;
	for (int i = 0; i < 40; i++) {
		if (i >= uFoodCount) break;
		vec4 fd = uFood[i];
		if (fd.z <= 0.0) continue;
		vec2 d = np - fd.xy;
		if (dot(d, d) < fd.w * fd.w * 2.25) { fed = true; break; }
	}
	if (fed && hunger < 1.0 && r3 < 0.25) a += (r3 - 0.125) * 12.0;
	hunger = fed ? 0.0 : min(hunger + 1.0, 2000.0);
	o = vec4(np, a, hunger + id);
}
`;

export const depositVert = `#version 300 es
precision highp float;
precision highp int;
uniform sampler2D uState;
uniform int uWidth;
uniform float uSim;
uniform float uStarve;
out float vAmount;
void main() {
	ivec2 c = ivec2(gl_VertexID % uWidth, gl_VertexID / uWidth);
	vec4 s = texelFetch(uState, c, 0);
	float hunger = floor(s.w);
	vAmount = mix(1.0, uStarve, smoothstep(240.0, 900.0, hunger));
	gl_Position = vec4((s.xy + 0.5) / uSim * 2.0 - 1.0, 0.0, 1.0);
	gl_PointSize = 1.0;
}
`;

export const depositFrag = `#version 300 es
precision highp float;
uniform float uDeposit;
in float vAmount;
out vec4 o;
void main() { o = vec4(uDeposit * vAmount, 0.0, 1.0, 0.0); }
`;

export const diffuseFrag = `#version 300 es
precision highp float;
uniform sampler2D uTrail;
uniform float uSim;
uniform float uRadius;
uniform float uDecay;
uniform float uDiffuse;
uniform float uFoodGain;
uniform float uChemoDecay;
uniform float uLocal;
uniform float uVeinDecay;
uniform vec3 uLight;
uniform float uLightR;
uniform vec4 uFood[40];
uniform int uFoodCount;
out vec4 o;
void main() {
	vec2 p = gl_FragCoord.xy;
	vec2 c = p - vec2(uSim * 0.5);
	if (dot(c, c) > uRadius * uRadius) { o = vec4(0.0); return; }
	float px = 1.0 / uSim;
	vec2 uv = p * px;
	vec4 here = texture(uTrail, uv);
	vec4 sum = vec4(0.0);
	for (int y = -1; y <= 1; y++)
		for (int x = -1; x <= 1; x++)
			sum += texture(uTrail, uv + vec2(x, y) * px);
	sum /= 9.0;
	float wide = 0.0;
	for (int y = -1; y <= 1; y++)
		for (int x = -1; x <= 1; x++)
			wide += texture(uTrail, uv + vec2(x, y) * px * 4.0).a;
	wide /= 9.0;
	float trail = mix(here.r, sum.r, uDiffuse) * (1.0 - uDecay);
	float food = 0.0;
	for (int i = 0; i < 40; i++) {
		if (i >= uFoodCount) break;
		vec4 f = uFood[i];
		vec2 d = p - f.xy;
		float dd = dot(d, d);
		if (dd > 16.0 * f.w * f.w) continue;
		food += f.z * exp(-dd / (f.w * f.w));
	}
	float chemo = mix(here.a, wide, 0.9) * (1.0 - uChemoDecay) + food * uFoodGain;
	trail += food * uFoodGain * uLocal;
	vec2 dl = p - uLight.xy;
	float glare = uLight.z * exp(-dot(dl, dl) / (uLightR * uLightR));
	float vein = mix(here.g, min(here.r, 40.0), 0.018) * (1.0 - uVeinDecay) * (1.0 - 0.004 * glare);
	trail *= 1.0 - 0.02 * glare;
	float swarm = min(sum.b * 0.82, 400.0);
	o = vec4(min(trail, 1000.0), vein, swarm, min(chemo, 30000.0));
}
`;

export const netFrag = `#version 300 es
precision highp float;
uniform sampler2D uTrail;
uniform float uSim;
uniform float uNet;
uniform float uScale;
out vec4 o;
void main() {
	float block = uSim / uNet;
	vec2 base = floor(gl_FragCoord.xy) * block;
	float vein = 0.0;
	float swarm = 0.0;
	for (int y = 0; y < 3; y++)
		for (int x = 0; x < 3; x++) {
			vec4 t = texture(uTrail, (base + (vec2(x, y) + 0.5) * block / 3.0) / uSim);
			vein = max(vein, t.g);
			swarm = max(swarm, t.b);
		}
	o = vec4(clamp(vein / uScale, 0.0, 1.0), clamp(swarm / 400.0, 0.0, 1.0), 0.0, 1.0);
}
`;

export const renderFrag = `#version 300 es
precision highp float;
uniform sampler2D uTrail;
uniform vec2 uRes;
uniform vec3 uPlate;
uniform float uSim;
uniform float uRadius;
uniform float uTime;
uniform vec3 uLight;
uniform float uLightR;
uniform vec4 uFood[40];
uniform vec4 uFoodLook[40];
uniform int uFoodCount;
uniform vec4 uPulse;
uniform float uPulseT;
uniform sampler2D uPath;
uniform float uPathOn;
uniform vec4 uLens;
uniform vec3 uLensAt;
uniform vec3 uFocus;
uniform float uReveal;
out vec4 o;

float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p) {
	vec2 i = floor(p), f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += a * vnoise(p); p *= 2.03; a *= 0.5; } return s; }

vec4 field(vec2 sp) { return texture(uTrail, (sp + 0.5) / uSim); }

void main() {
	vec2 frag = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
	vec2 rel = (frag - uPlate.xy) / uPlate.z;
	float pxr = 1.0 / uPlate.z;
	float lensD = uLens.z > 0.0 ? length(frag - uLens.xy) / uLens.z : 2.0;
	bool lens = lensD < 1.0;
	if (lens) {
		rel = uLensAt.xy + (frag - uLens.xy) / uLens.z * uLensAt.z;
		pxr = uLensAt.z / uLens.z;
	}
	float rr = length(rel);
	vec3 bench = mix(vec3(0.085, 0.078, 0.066), vec3(0.04, 0.037, 0.032), smoothstep(0.0, 1.6, length((frag / uRes - 0.5) * vec2(uRes.x / uRes.y, 1.0))));
	bench += (h21(frag + uTime) - 0.5) * 0.012;
	float rimOuter = 1.035;
	float glassMask = smoothstep(rimOuter + pxr, rimOuter - pxr, rr);
	float agarMask = smoothstep(1.0 + pxr * 1.5, 1.0 - pxr * 1.5, rr);
	vec2 shadowRel = rel - vec2(0.018, 0.03);
	float shadow = smoothstep(1.12, 0.96, length(shadowRel));
	vec3 col = bench * (1.0 - shadow * 0.55);

	if (rr > rimOuter + 0.02) {
		col += exp(-pow((rr - 1.018) * 90.0, 2.0)) * 0.1;
		o = vec4(pow(col, vec3(0.95)), 1.0);
		return;
	}
	vec2 sp = vec2(uSim * 0.5) + rel * uRadius;
	vec4 t = field(sp);
	float e = 1.2;
	float gx = field(sp + vec2(e, 0)).g - field(sp - vec2(e, 0)).g;
	float gy = field(sp + vec2(0, e)).g - field(sp - vec2(0, e)).g;

	vec3 agar = mix(vec3(0.86, 0.80, 0.66), vec3(0.80, 0.73, 0.57), fbm(rel * 7.0) * 0.8);
	agar *= 1.0 - 0.12 * smoothstep(0.55, 1.0, rr);
	agar += (h21(frag) - 0.5) * 0.02;

	agar *= 1.0 - 0.07 * smoothstep(0.5, 4.0, log(1.0 + t.a));
	float fm = 0.0;
	vec3 fc = vec3(0.0);
	for (int i = 0; i < 40; i++) {
		if (i >= uFoodCount) break;
		vec4 f = uFood[i];
		vec4 look = uFoodLook[i];
		vec2 d = sp - f.xy;
		if (dot(d, d) > 4.0 * look.z * look.z + 400.0) continue;
		float ang = look.x;
		vec2 q = mat2(cos(ang), -sin(ang), sin(ang), cos(ang)) * d;
		q.x *= 0.72;
		float wob = (vnoise(q * 0.35 + look.y * 10.0) - 0.5) * 0.35;
		float size = look.z;
		float dist = length(q) / size + wob;
		float flake = smoothstep(1.0, 0.86, dist) * look.w;
		float edge = smoothstep(0.75, 1.0, dist) * flake;
		vec3 oat = mix(vec3(0.93, 0.86, 0.70), vec3(0.78, 0.66, 0.46), vnoise(q * 0.9 + look.y * 3.0));
		oat *= 1.0 - edge * 0.25;
		float ring = smoothstep(1.5, 1.05, dist) * (1.0 - flake) * look.w * 0.18;
		agar = mix(agar, agar * 0.82, ring);
		fc = mix(fc, oat, flake);
		fm = max(fm, flake);
	}

	float fresh = 1.0 - exp(-t.r * 0.09);
	float swarm = 1.0 - exp(-t.b * 1.2);
	float vein = 1.0 - exp(-t.g * 0.11);
	vec3 lemon = vec3(1.0, 0.86, 0.32);
	vec3 cadmium = vec3(0.95, 0.62, 0.08);
	vec3 umber = vec3(0.62, 0.32, 0.03);
	vec3 n = normalize(vec3(-gx * 0.9, -gy * 0.9, 1.0));
	vec3 L = normalize(vec3(-0.5, -0.6, 0.9));
	float diff = clamp(dot(n, L), 0.0, 1.0);
	float spec = pow(clamp(dot(reflect(-L, n), vec3(0, 0, 1)), 0.0, 1.0), 28.0);

	vec2 sh = sp + vec2(2.2, 3.0);
	float shadowVein = 1.0 - exp(-field(sh).g * 0.11);
	vec3 c = agar * (1.0 - 0.28 * shadowVein * (1.0 - vein));
	c = mix(c, mix(c, lemon, 0.75), clamp(fresh * 0.55 + swarm * 0.45, 0.0, 1.0) * 0.8);
	vec3 veinCol = mix(cadmium, umber, smoothstep(0.55, 1.0, vein));
	veinCol *= 0.72 + 0.4 * diff;
	c = mix(c, veinCol, smoothstep(0.08, 0.6, vein));
	c += spec * smoothstep(0.2, 0.7, vein) * 0.5;

	float stream = 0.5 + 0.5 * sin(t.g * 0.35 - uTime * 2.2);
	c += vec3(0.08, 0.05, 0.0) * stream * smoothstep(0.3, 0.9, vein);
	vec3 flakeCol = fc / max(fm, 1e-3);
	flakeCol = mix(flakeCol, flakeCol * vec3(1.0, 0.86, 0.55), clamp(swarm * 0.6 + vein * 0.3, 0.0, 0.7));
	c = mix(c, flakeCol, fm * 0.92);

	if (uPathOn > 0.5) {
		vec2 pv = texture(uPath, sp / uSim).rg;
		float along = exp(-pow((pv.g - uPulseT) * 6.0, 2.0));
		c += vec3(1.0, 0.9, 0.62) * along * smoothstep(0.2, 0.9, pv.r) * 0.55 * smoothstep(0.25, 0.7, vein);
	} else if (uPulse.x > -1.0) {
		vec2 a = uPulse.xy, b = uPulse.zw;
		vec2 ab = b - a;
		float h = clamp(dot(sp - a, ab) / dot(ab, ab), 0.0, 1.0);
		float dline = length(sp - a - ab * h);
		float along = exp(-pow((h - uPulseT) * 7.0, 2.0));
		float band = exp(-dline * dline / (uRadius * uRadius * 0.012));
		c += vec3(1.0, 0.93, 0.7) * along * band * 0.9 * smoothstep(0.2, 0.6, vein);
	}

	if (uFocus.z > 0.0 && uFocus.z < 1.0) {
		float fd = length(sp - uFocus.xy) / uRadius;
		float front = uFocus.z * 0.9;
		c += vec3(1.0, 0.9, 0.6) * exp(-pow((fd - front) * 16.0, 2.0)) * (1.0 - uFocus.z) * 0.6 * smoothstep(0.25, 0.7, vein);
	}

	vec2 dl = sp - uLight.xy;
	float lamp = exp(-dot(dl, dl) / (uLightR * uLightR * 2.5)) * clamp(uLight.z / 6.0, 0.0, 1.0);
	c += vec3(1.0, 0.97, 0.88) * lamp * 0.16;

	float meniscus = smoothstep(0.9, 1.0, rr) * agarMask;
	c = mix(c, c * 0.78 + vec3(0.05, 0.045, 0.03), meniscus);
	c *= uReveal;

	vec3 glass = col * 0.7 + vec3(0.16, 0.16, 0.15) * smoothstep(rimOuter, 1.0, rr);
	float rimHi = exp(-pow((rr - 1.018) * 90.0, 2.0)) * (0.35 + 0.65 * smoothstep(-0.2, 0.9, dot(normalize(rel + 1e-5), normalize(vec2(-0.6, -0.8)))));
	col = mix(col, glass, glassMask);
	col = mix(col, c, agarMask);
	col += rimHi * 0.32;
	float spot = exp(-pow(length(rel - vec2(-0.55, -0.62)) * 7.0, 2.0)) * agarMask;
	col += spot * 0.05;
	if (uLens.z > 0.0) {
		float edge = smoothstep(0.9, 1.0, lensD) * step(lensD, 1.0);
		col = mix(col, col * 0.72, edge);
		col += exp(-pow((lensD - 0.985) * 70.0, 2.0)) * 0.22;
		float halo = smoothstep(1.12, 1.0, lensD) * step(1.0, lensD);
		col *= 1.0 - halo * 0.35;
	}
	o = vec4(pow(col, vec3(0.95)), 1.0);
}
`;
