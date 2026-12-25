export const fogChunk = `
	uniform vec3 uSky;
	uniform vec3 uCam;
	uniform float uAtlas;
	uniform float uClear;
	vec3 applyFog(vec3 col, vec3 p) {
		float d = distance(p, uCam);
		float density = mix(0.0062, 0.0006, max(uAtlas, uClear));
		float f = 1.0 - exp(-d * d * density * density);
		return mix(col, uSky, clamp(f, 0.0, 1.0));
	}
`;

export const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export function glowTexture(inner = "rgba(255,255,255,1)", outer = "rgba(255,255,255,0)") {
	const c = document.createElement("canvas");
	c.width = c.height = 128;
	const g = c.getContext("2d")!;
	const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
	r.addColorStop(0, inner);
	r.addColorStop(0.18, inner.replace(/[\d.]+\)$/u, "0.55)"));
	r.addColorStop(1, outer);
	g.fillStyle = r;
	g.fillRect(0, 0, 128, 128);
	return c;
}
