if (typeof window !== "undefined" && typeof document !== "undefined") {
	const D = globalThis.SCREENLIGHT;
	const root = document.documentElement;
	root.classList.remove("nojs");
	root.classList.add("paused");
	const $ = (id) => document.getElementById(id);
	const reduceQuery = matchMedia("(prefers-reduced-motion: reduce)");
	let still = reduceQuery.matches;
	const touch = matchMedia("(hover: none)").matches;

	const canvas = $("film");
	const src = document.createElement("canvas");
	let gl = null;
	const softwareGL = () => {
		try {
			const probe = document.createElement("canvas").getContext("webgl");
			if (!probe) return true;
			const info = probe.getExtension("WEBGL_debug_renderer_info");
			const name = info ? String(probe.getParameter(info.UNMASKED_RENDERER_WEBGL)) : "";
			probe.getExtension("WEBGL_lose_context")?.loseContext();
			return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(name);
		} catch { return true; }
	};
	const forceGL = /[?&]gl\b/.test(location.search);
	if (!/[?&]nogl\b/.test(location.search) && (forceGL || !softwareGL())) {
		try { gl = canvas.getContext("webgl", { alpha: false, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: true }); } catch { gl = null; }
	}
	const ctx = gl ? src.getContext("2d", { alpha: false }) : canvas.getContext("2d");
	const scenes = D.scenes;
	let total = 0;
	scenes.forEach((s, i) => { s.start = total; total += s.len; s.prevChain = i > 0 && Boolean(scenes[i - 1].chain); });

	const COOL = "207,227,255";
	const WHITE = "236,241,247";
	const REC = "255,59,48";
	const WARM = "255,222,190";

	const cl = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
	const sm = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
	const mix = (a, b, t) => a + (b - a) * t;
	const eo = (x) => 1 - (1 - x) ** 3;
	const seeded = (seed) => () => {
		seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
		let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};

	let W = 0, H = 0, dpr = 1, k = 1, land = true, fx = 0, fy = 0, viewH = innerHeight;
	let shown = 0, dirty = true, flash = -1;
	const pxPerUnit = () => Math.max(viewH * 0.11, 90);
	const maxScroll = () => total * pxPerUnit();
	const vignette = document.createElement("canvas");

	const makeGrain = () => {
		const rand = seeded(7);
		const c = document.createElement("canvas");
		c.width = c.height = 192;
		const x = c.getContext("2d");
		const img = x.createImageData(192, 192);
		for (let i = 0; i < img.data.length; i += 4) {
			const v = rand() * 255;
			img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
			img.data[i + 3] = 30;
		}
		x.putImageData(img, 0, 0);
		$("stage").style.setProperty("--grain", `url(${c.toDataURL()})`);
	};

	const VS = "attribute vec2 a;varying vec2 v;void main(){v=a*.5+.5;gl_Position=vec4(a,0.,1.);}";
	const HEAD = "#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\nvarying vec2 v;uniform sampler2D s;";
	const FS_BRIGHT = `${HEAD}void main(){vec3 c=texture2D(s,v).rgb;float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(.5,1.,l),1.);}`;
	const FS_BLUR = `${HEAD}uniform vec2 d;void main(){vec3 c=texture2D(s,v).rgb*.227;c+=(texture2D(s,v+d*1.385).rgb+texture2D(s,v-d*1.385).rgb)*.316;c+=(texture2D(s,v+d*3.231).rgb+texture2D(s,v-d*3.231).rgb)*.07;gl_FragColor=vec4(c,1.);}`;
	const FS_COMP = `${HEAD}uniform sampler2D b;uniform sampler2D nt;uniform vec2 res;uniform float time;uniform float grain;uniform float bloom;uniform int n;uniform vec4 L[6];uniform vec4 C[6];
float h(vec2 p){p=fract(p*vec2(.1031,.103));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
void main(){float m=min(res.x,res.y);vec2 q=v*res/m;vec3 c=texture2D(s,v).rgb;float lum=dot(c,vec3(.299,.587,.114));vec3 sp=vec3(0.);
for(int i=0;i<6;i++){if(i>=n)break;vec2 e=abs(q-L[i].xy)-L[i].zw;vec2 d=max(e,0.);float sd=length(d)+min(max(e.x,e.y),0.);float below=step(q.y,L[i].y-L[i].w);d.y*=mix(1.3,.7,below);float r=.32*length(L[i].zw)+.06;sp+=C[i].rgb*C[i].a*smoothstep(-.05,.01,sd)/(1.+dot(d,d)/(r*r));}
float surf=.7+.45*(texture2D(nt,q*1.7).r*.55+texture2D(nt,q*6.3).r*.45);float dk=1.-lum;c+=sp*surf*dk*dk*.3;c+=texture2D(b,v).rgb*bloom;
float vg=smoothstep(.3,1.,length((v-.5)*res)/length(.5*res));c*=1.-.68*vg;c+=(h(v*res+fract(time)*913.)-.5)*grain;gl_FragColor=vec4(c,1.);}`;

	const makeGL = (g) => {
		const shader = (type, text) => {
			const s = g.createShader(type);
			g.shaderSource(s, text); g.compileShader(s);
			if (!g.getShaderParameter(s, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(s) || "shader");
			return s;
		};
		const program = (fs) => {
			const p = g.createProgram();
			g.attachShader(p, shader(g.VERTEX_SHADER, VS));
			g.attachShader(p, shader(g.FRAGMENT_SHADER, fs));
			g.bindAttribLocation(p, 0, "a");
			g.linkProgram(p);
			if (!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error("link");
			const u = {};
			const count = g.getProgramParameter(p, g.ACTIVE_UNIFORMS);
			for (let i = 0; i < count; i++) {
				const name = g.getActiveUniform(p, i).name.replace(/\[0\]$/, "");
				u[name] = g.getUniformLocation(p, name);
			}
			return { p, u };
		};
		const comp = program(FS_COMP), bright = program(FS_BRIGHT), blur = program(FS_BLUR);
		g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer());
		g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), g.STATIC_DRAW);
		g.enableVertexAttribArray(0);
		g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0);
		const texture = () => {
			const t = g.createTexture();
			g.bindTexture(g.TEXTURE_2D, t);
			g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR);
			g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.LINEAR);
			g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE);
			g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE);
			return t;
		};
		const scene = texture();
		const noise = g.createTexture();
		g.bindTexture(g.TEXTURE_2D, noise);
		const nr = seeded(99), nd = new Uint8Array(64 * 64);
		for (let i = 0; i < nd.length; i++) nd[i] = nr() * 255;
		g.pixelStorei(g.UNPACK_ALIGNMENT, 1);
		g.texImage2D(g.TEXTURE_2D, 0, g.LUMINANCE, 64, 64, 0, g.LUMINANCE, g.UNSIGNED_BYTE, nd);
		g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR);
		g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.LINEAR);
		g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.REPEAT);
		g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.REPEAT);
		let fbs = [], bw = 1, bh = 1;
		const resize = () => {
			for (const f of fbs) { g.deleteTexture(f.t); g.deleteFramebuffer(f.f); }
			bw = Math.max(1, Math.round(canvas.width / 4)); bh = Math.max(1, Math.round(canvas.height / 4));
			fbs = [0, 1].map(() => {
				const t = texture();
				g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, bw, bh, 0, g.RGBA, g.UNSIGNED_BYTE, null);
				const f = g.createFramebuffer();
				g.bindFramebuffer(g.FRAMEBUFFER, f);
				g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, t, 0);
				return { t, f };
			});
			g.bindFramebuffer(g.FRAMEBUFFER, null);
		};
		const pass = (pr, target, w, h, input, set) => {
			g.bindFramebuffer(g.FRAMEBUFFER, target);
			g.viewport(0, 0, w, h);
			g.useProgram(pr.p);
			g.activeTexture(g.TEXTURE0);
			g.bindTexture(g.TEXTURE_2D, input);
			g.uniform1i(pr.u.s, 0);
			if (set) set();
			g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
		};
		const Lb = new Float32Array(24), Cb = new Float32Array(24);
		const render = (list, time) => {
			g.bindTexture(g.TEXTURE_2D, scene);
			g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, true);
			g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, src);
			pass(bright, fbs[0].f, bw, bh, scene);
			for (const r of [1, 2.2]) {
				pass(blur, fbs[1].f, bw, bh, fbs[0].t, () => g.uniform2f(blur.u.d, r / bw, 0));
				pass(blur, fbs[0].f, bw, bh, fbs[1].t, () => g.uniform2f(blur.u.d, 0, r / bh));
			}
			const m = Math.min(canvas.width, canvas.height);
			Lb.fill(0); Cb.fill(0);
			list.forEach((l, i) => {
				Lb.set([l[0] / m, (canvas.height - l[1]) / m, l[2] / m, l[3] / m], i * 4);
				Cb.set([l[4], l[5], l[6], l[7]], i * 4);
			});
			pass(comp, null, canvas.width, canvas.height, scene, () => {
				g.activeTexture(g.TEXTURE1);
				g.bindTexture(g.TEXTURE_2D, fbs[0].t);
				g.uniform1i(comp.u.b, 1);
				g.activeTexture(g.TEXTURE2);
				g.bindTexture(g.TEXTURE_2D, noise);
				g.uniform1i(comp.u.nt, 2);
				g.uniform2f(comp.u.res, canvas.width, canvas.height);
				g.uniform1f(comp.u.time, still ? 0 : time);
				g.uniform1f(comp.u.grain, 0.055);
				g.uniform1f(comp.u.bloom, 0.5);
				g.uniform1i(comp.u.n, list.length);
				g.uniform4fv(comp.u.L, Lb);
				g.uniform4fv(comp.u.C, Cb);
			});
		};
		return { resize, render };
	};
	let fxgl = null;
	if (gl) {
		try { fxgl = makeGL(gl); root.classList.add("gl"); } catch { fxgl = null; }
		if (!fxgl) location.replace(`${location.pathname}?nogl${location.hash}`);
		canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); location.replace(`${location.pathname}?nogl${location.hash}`); });
	}

	let lights = [];
	const light = (x, y, w, h, rgb, I) => {
		if (!fxgl || I <= 0.01 || lights.length >= 6) return;
		const m = ctx.getTransform();
		const cx = x + w / 2, cy = y + h / 2;
		lights.push([
			m.a * cx + m.c * cy + m.e, m.b * cx + m.d * cy + m.f,
			(Math.abs(m.a) * w + Math.abs(m.c) * h) / 2, (Math.abs(m.b) * w + Math.abs(m.d) * h) / 2,
			rgb[0] / 255, rgb[1] / 255, rgb[2] / 255, I
		]);
	};

	const size = () => {
		dpr = Math.min(devicePixelRatio || 1, 2);
		W = innerWidth; H = innerHeight; viewH = H;
		if (fxgl) dpr = Math.min(dpr, Math.sqrt(4.2e6 / (W * H)));
		canvas.width = src.width = Math.round(W * dpr); canvas.height = src.height = Math.round(H * dpr);
		land = W > H * 1.2;
		k = land ? Math.min(H / 100, W / 150) : Math.min(W / 100, H / 160);
		fx = land ? W * 0.66 : W * 0.5;
		fy = land ? H * 0.5 : H * 0.42;
		$("reel").style.height = `${maxScroll() + H}px`;
		if (fxgl) fxgl.resize();
		else {
			vignette.width = canvas.width; vignette.height = canvas.height;
			const v = vignette.getContext("2d");
			const g = v.createRadialGradient(canvas.width / 2, canvas.height / 2, Math.min(canvas.width, canvas.height) * 0.3, canvas.width / 2, canvas.height / 2, Math.hypot(canvas.width, canvas.height) * 0.6);
			g.addColorStop(0, "rgba(0,0,0,0)");
			g.addColorStop(1, "rgba(0,0,0,.72)");
			v.fillStyle = g; v.fillRect(0, 0, vignette.width, vignette.height);
		}
		dirty = true;
	};

	const rr = (x, y, w, h, r) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); };
	const sprites = new Map();
	const sprite = (col) => {
		let c = sprites.get(col);
		if (c) return c;
		c = document.createElement("canvas");
		c.width = c.height = 256;
		const x = c.getContext("2d");
		const g = x.createRadialGradient(128, 128, 0, 128, 128, 128);
		g.addColorStop(0, `rgba(${col},1)`);
		g.addColorStop(0.4, `rgba(${col},.35)`);
		g.addColorStop(1, `rgba(${col},0)`);
		x.fillStyle = g; x.fillRect(0, 0, 256, 256);
		sprites.set(col, c);
		return c;
	};
	const glow = (x, y, r, col, a) => {
		if (a <= 0 || r <= 0) return;
		const prev = ctx.globalAlpha;
		ctx.globalAlpha = prev * Math.min(1, a);
		ctx.drawImage(sprite(col), x - r, y - r, r * 2, r * 2);
		ctx.globalAlpha = prev;
	};
	const font = (px, weight = 500, fam = "sans") => { ctx.font = `${weight} ${Math.max(px, 1)}px ${fam === "mono" ? "'IBM Plex Mono', monospace" : "Archivo, sans-serif"}`; };
	const text = (s, x, y, col, a = 1, align = "left") => {
		if (a <= 0) return;
		ctx.globalAlpha = a; ctx.fillStyle = col; ctx.textAlign = align; ctx.textBaseline = "middle";
		ctx.fillText(s, x, y); ctx.globalAlpha = 1;
	};
	const fit = (s, max) => {
		if (ctx.measureText(s).width <= max) return s;
		let t = s;
		while (t.length > 1 && ctx.measureText(`${t}…`).width > max) t = t.slice(0, -1);
		return `${t}…`;
	};
	const withK = (kk, fn) => { const saved = k; k = kk; fn(); k = saved; };

	const dust = Array.from({ length: 70 }, (_, i) => { const r = seeded(i + 11); return [r(), r(), r(), r()]; });
	const drawDust = (cx, cy, rad, now, a) => {
		const t = still ? 0 : now / 1000;
		for (const [x, y, s, ph] of dust) {
			const px = cx + (x - 0.5) * rad * 2 + Math.sin(t * 0.3 + ph * 9) * rad * 0.06;
			const py = cy + (((y + t * 0.012 * (0.5 + s)) % 1) - 0.5) * rad * 2;
			const d = Math.hypot(px - cx, py - cy) / rad;
			const al = a * (1 - cl(d)) * (0.3 + s * 0.7);
			if (al <= 0.01) continue;
			ctx.fillStyle = `rgba(${WHITE},${al})`;
			ctx.fillRect(px, py, 1 + s * 1.5, 1 + s * 1.5);
		}
	};

	const figure = (x, y, s, a, rim = COOL) => {
		if (a <= 0) return;
		ctx.save();
		ctx.translate(x, y);
		ctx.scale(s, s);
		ctx.beginPath();
		ctx.moveTo(-24, 2);
		ctx.bezierCurveTo(-24, -14, -18, -20, -9, -22.5);
		ctx.bezierCurveTo(-6.5, -23.5, -5.5, -25, -6.2, -27.5);
		ctx.bezierCurveTo(-10.5, -31, -11, -44.5, 0, -46);
		ctx.bezierCurveTo(11, -44.5, 10.5, -31, 6.2, -27.5);
		ctx.bezierCurveTo(5.5, -25, 6.5, -23.5, 9, -22.5);
		ctx.bezierCurveTo(18, -20, 24, -14, 24, 2);
		ctx.closePath();
		ctx.globalAlpha = a;
		ctx.fillStyle = "#050608";
		ctx.shadowColor = `rgba(${rim},.5)`;
		ctx.shadowBlur = 14;
		ctx.fill();
		ctx.shadowBlur = 0;
		ctx.lineWidth = 1.4 / s;
		ctx.strokeStyle = `rgba(${rim},.5)`;
		ctx.stroke();
		ctx.globalAlpha = 1;
		ctx.restore();
	};

	const phone = (w, h, screen) => {
		rr(-w / 2 - k * 0.6, -h / 2 - k * 0.6, w + k * 1.2, h + k * 1.2, k * 3.6);
		ctx.fillStyle = "#08090b"; ctx.fill();
		ctx.strokeStyle = "rgba(255,255,255,.09)"; ctx.lineWidth = 1; ctx.stroke();
		ctx.save();
		rr(-w / 2, -h / 2, w, h, k * 3);
		ctx.clip();
		screen();
		ctx.restore();
	};

	const coldGeo = () => ({ w: k * 25, h: k * 52, rot: -0.03, cx: fx, cy: land ? fy : H * 0.55 });
	const searches = ["What is freelancing?", "Freelancing for beginners", "Learn web development", "Do I need a degree to code?", "How to build a portfolio"];
	const coldRow = (w, h) => [-w / 2 + k * 1.2, -h / 2 + k * 11.9 + 2 * k * 7.4, w - k * 2.4, k * 6.6];
	const coldOpen = (p, now) => {
		const { w, h, rot, cx, cy } = coldGeo();
		glow(cx - k * 4, cy - h * 0.1, k * 110, COOL, 0.12);
		ctx.save();
		ctx.translate(cx, cy + h * 0.62);
		ctx.scale(1, 0.16);
		glow(0, 0, k * 70, COOL, 0.2);
		ctx.restore();
		drawDust(cx - k * 10, cy - h * 0.25, k * 60, now, 0.6);
		ctx.save();
		ctx.translate(cx, cy);
		ctx.rotate(rot);
		light(-w / 2, -h / 2, w, h, [225, 235, 255], 0.9);
		phone(w, h, () => {
			ctx.fillStyle = `rgb(${WHITE})`;
			ctx.fillRect(-w / 2, -h / 2, w, h);
			const ink = "#1a1d22";
			const left = -w / 2 + k * 2;
			ctx.fillStyle = ink;
			ctx.globalAlpha = 0.7;
			for (let i = 0; i < 4; i++) ctx.fillRect(w / 2 - k * 7 + i * k * 0.8, -h / 2 + k * 2.9 - i * k * 0.3, k * 0.5, k * 0.3 + i * k * 0.3);
			rr(w / 2 - k * 3.4, -h / 2 + k * 1.9, k * 2, k * 1.1, k * 0.3); ctx.fill();
			ctx.globalAlpha = 1;
			rr(left, -h / 2 + k * 5, w - k * 4, k * 4.6, k * 2.3);
			ctx.fillStyle = "rgba(20,24,30,.08)"; ctx.fill();
			const q = "how to start freelancing";
			const n = Math.floor(q.length * mix(0.38, 1, sm(0.18, 0.36, p)));
			font(k * 1.75, 500);
			const typed = q.slice(0, n);
			text(typed, left + k * 1.8, -h / 2 + k * 7.3, ink);
			const blink = still || blinkOn;
			if (p < 0.4 && blink) {
				const tw = ctx.measureText(typed).width;
				ctx.fillStyle = "#1f6f4a"; ctx.fillRect(left + k * 1.9 + tw, -h / 2 + k * 6.2, 1.5, k * 2.2);
			}
			for (let i = 0; i < searches.length; i++) {
				const a = sm(0.38 + i * 0.035, 0.44 + i * 0.035, p);
				if (a <= 0) continue;
				const y = -h / 2 + k * 13.5 + i * k * 7.4 + (1 - a) * k * 2;
				const pick = i === 2 ? sm(0.62, 0.7, p) : 0;
				if (pick > 0) {
					const [rx, ry, rw, rh] = coldRow(w, h);
					rr(rx, ry, rw, rh, k * 1.2);
					ctx.fillStyle = `rgba(31,111,74,${0.12 * pick})`; ctx.fill();
				}
				font(k * 1.55, 600);
				text(fit(searches[i], w - k * 5), left, y, pick > 0 ? "#155c3b" : "#283a7a", a);
				ctx.globalAlpha = a * 0.45;
				ctx.fillStyle = "#8b9099";
				ctx.fillRect(left, y + k * 1.7, (w - k * 6) * (0.9 - (i % 3) * 0.12), k * 0.7);
				ctx.fillRect(left, y + k * 3, (w - k * 6) * (0.6 + (i % 2) * 0.2), k * 0.7);
				ctx.globalAlpha = 1;
			}
		});
		ctx.fillStyle = "#020203";
		ctx.strokeStyle = `rgba(${COOL},.35)`;
		ctx.lineWidth = 1;
		rr(-w / 2 - k * 2.2, h * 0.1, k * 3, k * 11, k * 1.5); ctx.fill(); ctx.stroke();
		for (let i = 0; i < 3; i++) { rr(w / 2 - k * 0.8, h * 0.06 + i * k * 3.6, k * 2.4, k * 3, k * 1.2); ctx.fill(); ctx.stroke(); }
		const arm = ctx.createLinearGradient(0, h / 2, 0, h / 2 + k * 26);
		arm.addColorStop(0, "#030304");
		arm.addColorStop(1, "rgba(3,3,4,0)");
		ctx.fillStyle = arm;
		ctx.beginPath();
		ctx.moveTo(-w / 2 - k * 1.5, h / 2 - k * 1);
		ctx.quadraticCurveTo(0, h / 2 + k * 5, w / 2 + k * 1, h / 2 - k * 3);
		ctx.lineTo(w / 2 + k * 3, h / 2 + k * 26);
		ctx.lineTo(-w / 2 - k * 4, h / 2 + k * 26);
		ctx.closePath(); ctx.fill();
		ctx.restore();
	};

	const lessonCode = [
		["const btn = document.querySelector('#go');", 0],
		["btn.addEventListener('click', () => {", 0],
		["  document.body.style.background = 'teal';", 0],
		["});", 0]
	];
	const myCode = [
		["let clicks = 0;", 1],
		["const btn = document.querySelector('#go');", 0],
		["btn.addEventListener('click', () => {", 0],
		["  btn.textContent = `Clicked ${++clicks}`;", 1],
		["});", 0]
	];
	const tint = (line) => (line.startsWith("const") || line.startsWith("let") ? "#7cc4ff" : line.includes("'") ? "#b9f2c9" : "#e8edf3");
	const codeBlock = (lines, x, y, maxW, chars, highlight) => {
		font(k * 1.15, 400, "mono");
		const full = Math.floor(chars / 40);
		lines.slice(0, Math.ceil(chars / 40)).forEach(([line, mine], i) => {
			const part = i < full ? line : line.slice(0, Math.floor(((chars % 40) / 40) * line.length));
			const col = mine && highlight > 0 ? `rgb(${REC})` : tint(line);
			text(fit(part, maxW), x, y + i * k * 2.6, col, mine ? 0.4 + 0.6 * highlight : 0.9);
		});
	};
	const machineGeo = () => { const w = k * (land ? 62 : 80); return { w, h: w * 0.62 }; };
	const machine = (p, now) => {
		const { w, h } = machineGeo();
		const boot = sm(0.1, 0.2, p);
		const flick = still ? 1 : 0.96 + 0.04 * Math.sin(now / 90) * Math.sin(now / 37);
		glow(fx, fy, k * 120, COOL, 0.12 * flick);
		const deskY = fy + h * 0.5 + k * 10;
		const dg = ctx.createLinearGradient(0, deskY, 0, H);
		dg.addColorStop(0, `rgba(${COOL},.08)`);
		dg.addColorStop(1, `rgba(${COOL},0)`);
		ctx.fillStyle = dg; ctx.fillRect(-W, deskY, W * 3, H - deskY);
		const famA = 1 - sm(0.36, 0.46, p);
		const base = land ? Math.min(H, fy + h * 0.5 + k * 34) : fy + h * 0.5 + k * 16;
		const fs = k * (land ? 0.78 : 0.42);
		ctx.save();
		ctx.translate(fx, fy);
		const lit = mix(1.25, 0.8, boot) * flick;
		const lc = [mix(240, 150, boot), mix(244, 180, boot), mix(250, 220, boot)];
		light(-w / 2, -h / 2, w, h, lc, lit);
		ctx.fillStyle = "#0a0b0d";
		ctx.fillRect(-k * 3, h / 2, k * 6, k * 9);
		rr(-k * 14, h / 2 + k * 8.5, k * 28, k * 2, k);
		ctx.fill();
		rr(-w / 2 - k * 1.4, -h / 2 - k * 1.4, w + k * 2.8, h + k * 2.8, k * 1.6);
		ctx.fillStyle = "#0b0c0f"; ctx.fill();
		ctx.strokeStyle = "rgba(255,255,255,.07)"; ctx.stroke();
		ctx.save();
		ctx.beginPath(); ctx.rect(-w / 2, -h / 2, w, h); ctx.clip();
		ctx.fillStyle = "#0f131a"; ctx.fillRect(-w / 2, -h / 2, w, h);
		const watch1 = sm(0.2, 0.44, p), watch2 = sm(0.48, 0.72, p), change = sm(0.76, 0.86, p);
		const split = sm(0.45, 0.5, p);
		const vw = mix(w, w * 0.5, split);
		const x0 = -w / 2;
		ctx.fillStyle = "#151a22"; ctx.fillRect(x0, -h / 2, vw, h);
		font(k * 1.3, 600);
		text("Web development · lesson", x0 + k * 2.4, -h / 2 + k * 3, "#9fb0c6");
		codeBlock(lessonCode, x0 + k * 2.4, -h / 2 + k * 8, vw - k * 4.8, 40 * lessonCode.length * cl(watch1 * 1.4 + split), 0);
		const pb = split > 0.5 ? watch2 : watch1;
		const by = h / 2 - k * 4;
		ctx.fillStyle = "rgba(255,255,255,.15)"; ctx.fillRect(x0 + k * 2.4, by, vw - k * 4.8, k * 0.6);
		ctx.fillStyle = `rgb(${REC})`; ctx.fillRect(x0 + k * 2.4, by, (vw - k * 4.8) * pb, k * 0.6);
		font(k * 1.25, 500, "mono");
		text(split > 0.5 ? "Second watch · build along" : "First watch · understand", x0 + k * 2.4, by - k * 2.2, "#c8d3e0");
		if (split > 0) {
			const ex = x0 + vw;
			const ew = w - vw;
			ctx.fillStyle = "#0b0e13"; ctx.fillRect(ex, -h / 2, ew, h);
			ctx.fillStyle = "rgba(255,255,255,.08)"; ctx.fillRect(ex, -h / 2, 1, h);
			font(k * 1.3, 600);
			text(change > 0 ? "my-version.js" : "practice.js", ex + k * 2, -h / 2 + k * 3, "#9fb0c6", split);
			const src2 = change > 0.5 ? myCode : lessonCode;
			codeBlock(src2, ex + k * 2, -h / 2 + k * 8, ew - k * 4, change > 0.5 ? 999 : 40 * lessonCode.length * watch2, change);
			if (change > 0.5) {
				const clicks = still ? 3 : 1 + (Math.floor(now / 700) % 9);
				rr(ex + k * 2, h / 2 - k * 11, k * 14, k * 4, k * 0.8);
				ctx.fillStyle = `rgba(${REC},.9)`; ctx.fill();
				font(k * 1.3, 700);
				text(`Clicked ${clicks}`, ex + k * 9, h / 2 - k * 9, "#fff", change, "center");
			}
		}
		if (boot < 1) {
			ctx.fillStyle = `rgba(${WHITE},${1 - boot})`;
			ctx.fillRect(-w / 2, -h / 2, w, h);
		}
		ctx.restore();
		ctx.restore();
		figure(fx - k * 25, base + k * 2, fs * 1.08, famA);
		figure(fx + k * 25, base + k * 3, fs * 1.02, famA);
		figure(fx + mix(0, -k * 4, sm(0.36, 0.5, p)), base + mix(k * 4, k * 8, sm(0.36, 0.5, p)), fs * 0.92, 1);
	};

	const qr = (() => { const r = seeded(42); return Array.from({ length: 81 }, () => r() > 0.5); })();
	const jobGeo = () => ({ w: k * 26, h: k * 54 });
	const job = (p, now) => {
		const { w, h } = jobGeo();
		const sway = still ? 0 : Math.sin(now / 2400) * k * 0.6 * (1 - sm(0.8, 0.88, p)) * sm(0.04, 0.14, p);
		const mapT = sm(0.3, 0.36, p) * (1 - sm(0.5, 0.56, p)), paidT = sm(0.64, 0.7, p) * (1 - sm(0.84, 0.9, p));
		const dark = sm(0.84, 0.9, p);
		glow(fx, fy, k * 100, COOL, 0.1 * (1 - mapT) * (1 - paidT) * (1 - dark));
		glow(fx, fy, k * 100, REC, 0.1 * mapT);
		glow(fx, fy, k * 100, "47,184,166", 0.12 * paidT);
		ctx.save();
		ctx.translate(fx, fy + h * 0.6);
		ctx.scale(1, 0.15);
		glow(0, 0, k * 50, COOL, 0.18 * (1 - dark));
		ctx.restore();
		ctx.save();
		ctx.translate(fx + sway, fy);
		const lc = [mix(mix(170, 255, mapT), 60, paidT), mix(mix(195, 90, mapT), 200, paidT), mix(mix(240, 80, mapT), 180, paidT)];
		light(-w / 2, -h / 2, w, h, lc, 0.9 * (1 - dark * 0.8));
		phone(w, h, () => {
			ctx.fillStyle = "#0e1116"; ctx.fillRect(-w / 2, -h / 2, w, h);
			const page = sm(0.28, 0.34, p) + sm(0.48, 0.54, p);
			const left = -w / 2 + k * 2;
			ctx.save();
			ctx.translate(-page * w, 0);
			const s1 = sm(0.1, 0.2, p);
			font(k * 2.3, 800);
			text("Events near you", left, -h / 2 + k * 6, "#f2f5f8", s1);
			rr(left, -h / 2 + k * 9, w - k * 4, k * 3.6, k * 1.8); ctx.globalAlpha = s1; ctx.fillStyle = "#1a1f27"; ctx.fill(); ctx.globalAlpha = 1;
			font(k * 1.35, 500);
			const qs = "live music this weekend";
			text(qs.slice(0, Math.floor(qs.length * sm(0.14, 0.24, p))), left + k * 1.4, -h / 2 + k * 10.8, "#c6ced8", s1);
			const thumbs = ["#ff7a59", "#2fb8a6", "#f2c14e"];
			for (let i = 0; i < 3; i++) {
				const a = sm(0.16 + i * 0.03, 0.22 + i * 0.03, p);
				const y = -h / 2 + k * (15 + i * 12.4) + (1 - a) * k * 3;
				ctx.globalAlpha = a;
				rr(left, y, w - k * 4, k * 10.6, k * 1.6); ctx.fillStyle = "#171b22"; ctx.fill();
				rr(left + k, y + k, k * 8.6, k * 8.6, k * 1.2); ctx.fillStyle = thumbs[i]; ctx.fill();
				ctx.fillStyle = "#dfe5ec"; ctx.fillRect(left + k * 11, y + k * 2.4, (w - k * 17) * 0.9, k * 1.2);
				ctx.fillStyle = "#7d8794"; ctx.fillRect(left + k * 11, y + k * 5, (w - k * 17) * 0.6, k * 0.9);
				ctx.fillRect(left + k * 11, y + k * 7, (w - k * 17) * 0.4, k * 0.9);
			}
			ctx.globalAlpha = 1;
			ctx.translate(w, 0);
			ctx.fillStyle = "#121820"; ctx.fillRect(-w / 2, -h / 2, w, h);
			ctx.strokeStyle = "rgba(160,190,220,.14)"; ctx.lineWidth = 1;
			for (let i = -4; i <= 4; i++) {
				ctx.beginPath(); ctx.moveTo(-w / 2, i * k * 6 + Math.sin(i) * k * 2); ctx.lineTo(w / 2, i * k * 6 - k * 3); ctx.stroke();
				ctx.beginPath(); ctx.moveTo(i * k * 4.5, -h / 2); ctx.lineTo(i * k * 4.5 + k * 3, h / 2); ctx.stroke();
			}
			[[-0.25, -0.2], [0.18, -0.05], [-0.05, 0.12], [0.26, 0.24], [-0.22, 0.3]].forEach(([px, py], i) => {
				const d = sm(0.34 + i * 0.025, 0.38 + i * 0.025, p);
				if (d <= 0) return;
				const x = px * w, y = py * h - (1 - d) * k * 8;
				ctx.globalAlpha = d;
				glow(x, py * h, k * 4, REC, 0.4);
				ctx.beginPath(); ctx.arc(x, y - k * 1.4, k * 1.3, 0, Math.PI * 2);
				ctx.fillStyle = `rgb(${REC})`; ctx.fill();
				ctx.fillRect(x - 0.75, y - k * 0.4, 1.5, k * 1.4);
			});
			ctx.globalAlpha = 1;
			ctx.translate(w, 0);
			ctx.fillStyle = "#0e1116"; ctx.fillRect(-w / 2, -h / 2, w, h);
			rr(-w / 2 + k * 2, -h / 2 + k * 6, w - k * 4, k * 34, k * 2);
			ctx.fillStyle = "#eef2f6"; ctx.fill();
			font(k * 1.3, 500, "mono");
			text("ADMIT ONE", 0, -h / 2 + k * 9.5, "#5b6470", 1, "center");
			const cell = k * 1.7, q0 = -cell * 4.5, qy = -h / 2 + k * 13;
			qr.forEach((on, i) => { if (on) { ctx.fillStyle = "#121418"; ctx.fillRect(q0 + (i % 9) * cell, qy + Math.floor(i / 9) * cell, cell, cell); } });
			const paid = sm(0.64, 0.7, p);
			rr(-w / 2 + k * 2, h / 2 - k * 12, w - k * 4, k * 6, k * 3);
			ctx.fillStyle = paid > 0.5 ? "#2fb8a6" : "#f2f5f8"; ctx.fill();
			font(k * 1.7, 700);
			text(paid > 0.5 ? "You're going ✓" : "Get ticket", 0, h / 2 - k * 9, paid > 0.5 ? "#071512" : "#111", 1, "center");
			ctx.restore();
			const toast = sm(0.74, 0.8, p);
			if (toast > 0) {
				const ty = -h / 2 + mix(-k * 8, k * 2.5, toast);
				rr(-w / 2 + k * 1.5, ty, w - k * 3, k * 5.6, k * 1.6); ctx.fillStyle = "rgba(240,244,248,.96)"; ctx.fill();
				font(k * 1.25, 700); text("Update installed", -w / 2 + k * 3, ty + k * 1.9, "#111");
				font(k * 1.15, 400); text(fit("Shipped to both stores", w - k * 6), -w / 2 + k * 3, ty + k * 3.9, "#555");
			}
			if (dark > 0) { ctx.fillStyle = `rgba(14,17,22,${dark})`; ctx.fillRect(-w / 2, -h / 2, w, h); }
		});
		ctx.restore();
	};

	const layers = [
		["Interface", "Other companies' people never appear"],
		["API", "403 unless the caller's company matches"],
		["Access", "Role and company checked on the session"],
		["Data", "Every query scoped by company"],
		["Infrastructure", "Deploys run as their own narrow identity"],
		["Release", "Tested on the way out, easy to roll back"]
	];
	const beams = [];
	let blinkOn = true;
	let pointer = [0, 0], pointerS = [0, 0];
	const ossGeo = () => {
		const w = k * 22, h = k * 46, gap = k * (land ? 16 : 14);
		return { w, h, gap, lx: fx - gap, rx: fx + gap, cy: fy + k * 4 };
	};
	const stackGeo = (p) => {
		const spread = mix(0, k * (land ? 10.5 : 9), eo(sm(0.12, 0.38, p)));
		const a = k * (land ? 26 : 25), b = a * 0.42;
		const tilt = pointerS[0] * k * 1.6 * sm(0.2, 0.3, p) * (1 - sm(0.8, 0.86, p));
		const sx = land ? fx - k * 10 : fx - k * 12;
		const ys = layers.map((_, i) => fy + (i - 2.5) * spread);
		return { spread, a, b, tilt, sx, ys, cxs: ys.map((_, i) => sx + (i - 2.5) * tilt) };
	};
	const quad = (pts) => { ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < 4; i++) ctx.lineTo(pts[i][0], pts[i][1]); ctx.closePath(); };
	const morph = (cx, cy, a, b, rw, rh, m) => {
		const rect = [[cx - rw / 2, cy - rh / 2], [cx + rw / 2, cy - rh / 2], [cx + rw / 2, cy + rh / 2], [cx - rw / 2, cy + rh / 2]];
		const rh2 = [[cx - a, cy], [cx, cy - b], [cx + a, cy], [cx, cy + b]];
		return rect.map(([x, y], i) => [mix(x, rh2[i][0], m), mix(y, rh2[i][1], m)]);
	};
	const stack = (p, now) => {
		const g = stackGeo(p);
		const { a, b, sx, ys, cxs } = g;
		const jg = jobGeo(), og = ossGeo();
		const tipIn = sm(0.08, 0.22, p), tipOut = sm(0.84, 0.93, p);
		const others = sm(0.1, 0.24, p) * (1 - sm(0.84, 0.9, p));
		const top = ys[0] - k * 16, bot = ys[5] + k * 16;
		while (beams.length && now - beams[0] > 1600) beams.shift();
		const runs = [sm(0.44, 0.78, p), ...beams.map((bm) => cl((now - bm) / 1500))];
		const heads = runs.map((r) => mix(top, bot, r));
		glow(sx, fy, k * 90, COOL, 0.16);
		light(sx - k * 5, fy - k * 5, k * 10, k * 10, [150, 180, 240], 0.55 * others);
		let deepest = -1;
		for (let i = layers.length - 1; i >= 0; i--) {
			const cy = ys[i], cx = cxs[i];
			const lit = Math.max(...heads.map((hy) => sm(cy - k * 2, cy + k * 1, hy)));
			if (lit > 0.5 && deepest < i) deepest = i;
			const vis = i === 0 ? 1 - sm(0.84, 0.9, p) : i === 5 ? sm(0.1, 0.24, p) : others;
			if (vis <= 0) continue;
			const pts = i === 0 ? morph(cx, cy, a, b, jg.w, jg.h, tipIn) : i === 5 ? morph(cx, cy, a, b, og.gap * 2 + og.w, og.h, 1 - tipOut) : morph(cx, cy, a, b, 0, 0, 1);
			ctx.globalAlpha = vis;
			quad(pts);
			const solid = i === 0 ? 1 - tipIn : i === 5 ? tipOut : 0;
			ctx.fillStyle = `rgba(${COOL},${(0.07 + lit * 0.12) * (i === 5 ? 1 - tipOut : 1)})`;
			ctx.fill();
			if (solid > 0 && i === 0) { ctx.fillStyle = `rgba(14,17,22,${solid})`; ctx.fill(); }
			ctx.strokeStyle = `rgba(${COOL},${(0.38 + lit * 0.55) * (i === 5 ? 1 - tipOut : 1)})`;
			ctx.lineWidth = 1;
			ctx.stroke();
			ctx.globalAlpha = 1;
			if (i === 0 && tipIn < 1) {
				ctx.save(); quad(pts); ctx.clip();
				ctx.globalAlpha = 1 - tipIn;
				for (let j = 0; j < 5; j++) { ctx.fillStyle = "rgba(255,255,255,.05)"; ctx.fillRect(cx - jg.w / 2 + k * 2, cy - jg.h / 2 + k * (6 + j * 6), jg.w - k * 4, k * 3.6); }
				ctx.globalAlpha = 1; ctx.restore();
			}
			if (i === 5 && tipOut > 0) {
				ctx.globalAlpha = tipOut;
				for (const dx of [-og.gap, og.gap]) {
					ctx.save(); ctx.translate(cx + dx, cy);
					phone(og.w, og.h, () => { ctx.fillStyle = "#11161d"; ctx.fillRect(-og.w / 2, -og.h / 2, og.w, og.h); for (let j = 0; j < 6; j++) { ctx.fillStyle = "rgba(255,255,255,.06)"; ctx.fillRect(-og.w / 2 + k * 2, -og.h / 2 + k * (6 + j * 4.5), og.w - k * 4, k * 2.6); } });
					ctx.restore();
				}
				ctx.globalAlpha = 1;
			}
			const lab = sm(0.2 + i * 0.02, 0.3 + i * 0.02, p) * (1 - sm(0.84, 0.88, p));
			if (lab > 0) {
				const lx = cx + a + k * 3;
				const ly = cy - (land ? k * 1.1 : 0);
				font(Math.max(12, k * (land ? 1.6 : 1.9)), 500, "mono");
				text(layers[i][0], lx, ly, lit > 0.5 ? `rgb(${WHITE})` : `rgb(${COOL})`, lab * (0.65 + lit * 0.35));
				if (lit > 0.5) text("✓", cx + a + k * 0.8, ly, `rgb(${REC})`, lab * lit);
				if (land) {
					font(Math.max(12, k * 1.45), 400);
					text(layers[i][1], lx, cy + k * 1.3, `rgb(${COOL})`, lab * (0.55 + lit * 0.45));
				}
			}
		}
		heads.forEach((hy, n) => {
			const r = runs[n];
			if (r <= 0 || r >= 1) return;
			const fade = 1 - sm(0.92, 1, r);
			const gr = ctx.createLinearGradient(0, top, 0, hy);
			gr.addColorStop(0, `rgba(${REC},0)`);
			gr.addColorStop(1, `rgba(${REC},${0.9 * fade})`);
			ctx.fillStyle = gr;
			ctx.fillRect(sx - 1, top, 2, hy - top);
			glow(sx, hy, k * 6, REC, 0.8 * fade);
			glow(sx, hy, k * 2, WHITE, 0.9 * fade);
			light(sx - k, hy - k, k * 2, k * 2, [255, 80, 60], 0.9 * fade);
		});
		const ra = sm(0.4, 0.46, p) * (1 - sm(0.8, 0.86, p));
		if (ra > 0) {
			font(Math.max(12, k * (land ? 1.5 : 1.8)), 500, "mono");
			text(fit(land ? "Example rule: one company's admin never sees another's records" : "Rule: never another company's records", W * 0.92), land ? sx : fx, top - k * 2, `rgb(${REC})`, ra, "center");
		}
		if (!land && deepest >= 0 && p > 0.44 && p < 0.84) {
			font(Math.max(13, k * 2.4), 400);
			text(layers[deepest][1], fx, top - k * 2 - 22, `rgb(${WHITE})`, 0.85, "center");
		}
	};

	const androidScreen = (w, h, progress, sheet = 1) => {
		ctx.fillStyle = "#11161d"; ctx.fillRect(-w / 2, -h / 2, w, h);
		for (let i = 0; i < 6; i++) { ctx.fillStyle = "rgba(255,255,255,.06)"; ctx.fillRect(-w / 2 + k * 2, -h / 2 + k * (6 + i * 4.5), w - k * 4, k * 2.6); }
		if (sheet <= 0) return;
		const sy = h / 2 - k * 18 * sheet;
		rr(-w / 2, sy, w, k * 20, [k * 2.4, k * 2.4, 0, 0]); ctx.fillStyle = "#e9f1ec"; ctx.fill();
		font(k * 1.55, 700);
		text(progress >= 1 ? "Update downloaded" : "Update available", -w / 2 + k * 2, sy + k * 3.4, "#0b1a12");
		ctx.fillStyle = "rgba(0,0,0,.12)"; ctx.fillRect(-w / 2 + k * 2, sy + k * 7, w - k * 4, k * 0.8);
		ctx.fillStyle = "#1f8f5a"; ctx.fillRect(-w / 2 + k * 2, sy + k * 7, (w - k * 4) * progress, k * 0.8);
		font(k * 1.3, 500, "mono");
		text(`${Math.round(progress * 100)}%`, -w / 2 + k * 2, sy + k * 10, "#3c5246");
		if (progress >= 1) {
			rr(w / 2 - k * 11, sy + k * 11.5, k * 9, k * 3.6, k * 1.8); ctx.fillStyle = "#1f8f5a"; ctx.fill();
			font(k * 1.3, 700); text("Restart", w / 2 - k * 6.5, sy + k * 13.3, "#fff", 1, "center");
		}
	};
	const iosAlert = (w, h, al, press) => {
		ctx.fillStyle = "#10141b"; ctx.fillRect(-w / 2, -h / 2, w, h);
		for (let i = 0; i < 6; i++) { ctx.fillStyle = "rgba(255,255,255,.06)"; ctx.fillRect(-w / 2 + k * 2, -h / 2 + k * (6 + i * 4.5), w - k * 4, k * 2.6); }
		if (al <= 0) return;
		ctx.fillStyle = `rgba(0,0,0,${0.5 * al})`; ctx.fillRect(-w / 2, -h / 2, w, h);
		ctx.globalAlpha = al;
		rr(-w / 2 + k * 2.5, -k * 7, w - k * 5, k * 14, k * 2.2); ctx.fillStyle = "#eef1f5"; ctx.fill();
		font(k * 1.45, 700); text("New version available", 0, -k * 3.4, "#111", al, "center");
		ctx.fillStyle = "rgba(0,0,0,.12)"; ctx.fillRect(-w / 2 + k * 2.5, k * 1.4, w - k * 5, 1);
		ctx.fillStyle = `rgba(43,108,255,${0.12 * press})`; ctx.fillRect(-w / 2 + k * 2.5, k * 1.5, w - k * 5, k * 5.4);
		font(k * 1.45, 600); text("Open App Store", 0, k * 4.2, "#1a5cff", al, "center");
		ctx.globalAlpha = 1;
	};
	const oss = (p, now) => {
		const { w, h, lx, rx, cy } = ossGeo();
		glow(lx, cy, k * 50, "164,236,196", 0.1);
		glow(rx, cy, k * 50, COOL, 0.1);
		const codeY = cy - h / 2 - k * 9;
		const ca = sm(0.12, 0.2, p);
		font(Math.max(13, k * 2), 500, "mono");
		text("checkForUpdate()", fx, codeY, `rgb(${WHITE})`, ca, "center");
		const link = sm(0.16, 0.26, p);
		ctx.strokeStyle = `rgba(${REC},${0.7 * link})`;
		ctx.lineWidth = 1.5;
		for (const x of [lx, rx]) {
			ctx.beginPath();
			ctx.moveTo(fx, codeY + k * 2);
			ctx.quadraticCurveTo(x, codeY + k * 2, mix(fx, x, link), mix(codeY + k * 2, cy - h / 2 - k * 1, link));
			ctx.stroke();
		}
		const progress = sm(0.26, 0.56, p);
		const bob = still ? 0 : Math.sin(now / 1800) * k * 0.4 * sm(0.1, 0.2, p);
		const sheet = sm(0.2, 0.28, p);
		ctx.save();
		ctx.translate(lx, cy + bob);
		ctx.rotate(-0.03 * sm(0.04, 0.14, p));
		light(-w / 2, -h / 2, w, h, [170, 240, 200], 0.7 + 0.4 * sheet);
		phone(w, h, () => {
			androidScreen(w, h, progress, sheet);
		});
		ctx.restore();
		ctx.save();
		ctx.translate(rx, cy - bob);
		ctx.rotate(0.03 * sm(0.04, 0.14, p));
		const store = sm(0.5, 0.58, p);
		light(-w / 2, -h / 2, w, h, [180, 205, 255], 0.75 + 0.45 * store);
		phone(w, h, () => {
			const al = sm(0.22, 0.3, p) * (1 - store);
			iosAlert(w, h, al, sm(0.42, 0.46, p) * (1 - sm(0.46, 0.5, p)));
			if (store > 0) {
				ctx.globalAlpha = store;
				ctx.fillStyle = "#f5f6f8"; ctx.fillRect(-w / 2, -h / 2, w, h);
				rr(-w / 2 + k * 2, -h / 2 + k * 6, k * 9, k * 9, k * 2.2); ctx.fillStyle = "#2b6cff"; ctx.fill();
				ctx.fillStyle = "#1a1c20"; ctx.fillRect(-w / 2 + k * 12.5, -h / 2 + k * 8, w * 0.35, k * 1.2);
				ctx.fillStyle = "#9097a1"; ctx.fillRect(-w / 2 + k * 12.5, -h / 2 + k * 10.5, w * 0.25, k * 0.9);
				rr(w / 2 - k * 9.5, -h / 2 + k * 12.5, k * 7.5, k * 3, k * 1.5); ctx.fillStyle = "#2b6cff"; ctx.fill();
				font(k * 1.2, 700); text("UPDATE", w / 2 - k * 5.75, -h / 2 + k * 14, "#fff", store, "center");
				font(k * 1.5, 700); text("What's New", -w / 2 + k * 2, -h / 2 + k * 20, "#111", store);
				ctx.fillStyle = "#b5bac2";
				for (let i = 0; i < 4; i++) ctx.fillRect(-w / 2 + k * 2, -h / 2 + k * (23 + i * 2.4), (w - k * 4) * (0.95 - i * 0.15), k * 0.8);
				ctx.globalAlpha = 1;
			}
		});
		ctx.restore();
		font(Math.max(12, k * 1.4), 500, "mono");
		const la = sm(0.12, 0.22, p) * 0.75;
		text(land ? "Android · Kotlin" : "Kotlin", lx, cy + h / 2 + k * 5, `rgb(${COOL})`, la, "center");
		text(land ? "iOS · Swift" : "Swift", rx, cy + h / 2 + k * 5, `rgb(${COOL})`, la, "center");
	};

	const miniPhone = (cx, cy, ph, rot, screen) => {
		withK(ph / 46, () => {
			ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot);
			phone(k * 22, k * 46, () => screen(k * 22, k * 46));
			ctx.restore();
		});
	};
	const label = (s, x, y, col, size, a = 1, align = "left", weight = 500) => { font(Math.max(12, size), weight, "mono"); text(s, x, y, col, a, align); };
	const mini = {
		sdm(w, h) {
			ctx.fillStyle = "#0d1117"; ctx.fillRect(0, 0, w, h);
			label("32 connections", w * 0.08, h * 0.16, "#9fb0c6", h * 0.08);
			for (let r = 0; r < 4; r++) {
				const y = h * (0.32 + r * 0.16), done = [0.82, 0.55, 1, 0.3][r];
				for (let s = 0; s < 32; s++) {
					const on = s / 32 < done;
					ctx.fillStyle = on ? (r === 2 ? "#2fb8a6" : "#7cc4ff") : "rgba(255,255,255,.08)";
					ctx.fillRect(w * 0.08 + s * (w * 0.84 / 32), y, w * 0.84 / 32 - 1, h * 0.07);
				}
			}
		},
		gphotos(w, h) {
			ctx.fillStyle = "#101215"; ctx.fillRect(0, 0, w, h);
			const cols = ["#e9c46a", "#2a9d8f", "#e76f51", "#457b9d", "#a8dadc", "#f4a261", "#264653", "#8ab17d"];
			for (let i = 0; i < 12; i++) {
				const x = w * 0.06 + (i % 4) * w * 0.225, y = h * 0.08 + Math.floor(i / 4) * h * 0.3;
				ctx.fillStyle = cols[i % 8]; ctx.fillRect(x, y, w * 0.2, h * 0.26);
				if (i < 9) { ctx.beginPath(); ctx.arc(x + w * 0.17, y + h * 0.05, Math.max(2, h * 0.03), 0, 7); ctx.fillStyle = "#fff"; ctx.fill(); }
			}
		},
		rizq(w, h) {
			ctx.fillStyle = "#0c120f"; ctx.fillRect(0, 0, w, h);
			label("Zakat due", w * 0.08, h * 0.16, "#9fd3b4", h * 0.08);
			font(Math.max(14, h * 0.2), 800); text("2.5%", w * 0.08, h * 0.38, "#eafff2");
			for (let i = 0; i < 3; i++) { ctx.fillStyle = "rgba(160,220,190,.16)"; ctx.fillRect(w * 0.08, h * (0.56 + i * 0.13), w * (0.84 - i * 0.18), h * 0.07); }
		},
		ghost(w, h) {
			ctx.fillStyle = "#0b0c0e"; ctx.fillRect(0, 0, w, h);
			label("$ npx ghosttime", w * 0.08, h * 0.14, "#b9f2c9", h * 0.08);
			const r = seeded(3);
			for (let y = 0; y < 7; y++) for (let x = 0; x < 16; x++) {
				const d = Math.hypot(x - 7.5, (y - 3) * 1.8);
				if (d < 6 && r() > 0.25) { ctx.fillStyle = `rgba(${WHITE},${0.9 - d * 0.1})`; ctx.fillRect(w * 0.22 + x * w * 0.035, h * 0.3 + y * h * 0.085, w * 0.028, h * 0.06); }
			}
		},
		tailsync(w, h) {
			ctx.fillStyle = "#0e1116"; ctx.fillRect(0, 0, w, h);
			const cols = ["#3d5a80", "#98c1d9", "#e0fbfc", "#ee6c4d", "#5c6b73", "#9db4c0"];
			for (let i = 0; i < 9; i++) {
				const x = w * 0.2 + (i % 3) * w * 0.21, y = h * 0.08 + Math.floor(i / 3) * h * 0.25;
				ctx.fillStyle = cols[i % 6]; ctx.fillRect(x, y, w * 0.19, h * 0.22);
				if (i < 6) { ctx.beginPath(); ctx.arc(x + w * 0.16, y + h * 0.18, Math.max(2, h * 0.03), 0, 7); ctx.fillStyle = "#2fb8a6"; ctx.fill(); }
			}
			label("6 of 9 delivered", w * 0.2, h * 0.88, "#c6ced8", h * 0.08);
		}
	};
	const art = {
		kuno(w, h) {
			ctx.fillStyle = "#0e131a"; ctx.fillRect(0, 0, w, h);
			ctx.fillStyle = "#151c26"; ctx.fillRect(0, 0, w, h * 0.1);
			const u = h / 40;
			label("Learning paths · your company only", w * 0.05, h * 0.05, "#9fb0c6", u * 1.5);
			["Learner", "Company admin", "Peer match"].forEach((t, i) => {
				const x = w * (0.05 + i * 0.315), cw = w * 0.28;
				rr(x, h * 0.16, cw, h * 0.58, u); ctx.fillStyle = "#18202b"; ctx.fill();
				font(Math.max(12, u * 1.7), 700); text(t, x + u * 1.4, h * 0.23, "#e8edf3");
				for (let j = 0; j < 4; j++) { ctx.fillStyle = j === 1 && i === 1 ? "rgba(255,120,96,.55)" : "rgba(207,227,255,.16)"; ctx.fillRect(x + u * 1.4, h * (0.32 + j * 0.1), cw * (0.78 - j * 0.12), h * 0.035); }
			});
			ctx.fillStyle = `rgba(${REC},.9)`; ctx.fillRect(w * 0.04, h * 0.82, w * 0.92, 2);
			glow(w * 0.62, h * 0.82, h * 0.14, REC, 0.6);
			label("403 · that record belongs to another company", w * 0.05, h * 0.91, `rgb(${REC})`, u * 1.45);
		},
		expo(w, h) {
			ctx.fillStyle = "#0b0f14"; ctx.fillRect(0, 0, w, h);
			label("checkForUpdate()", w * 0.5, h * 0.08, `rgb(${WHITE})`, h * 0.045, 1, "center");
			miniPhone(w * 0.32, h * 0.55, h * 0.78, -0.05, (pw, ph) => androidScreen(pw, ph, 0.64));
			miniPhone(w * 0.68, h * 0.55, h * 0.78, 0.05, (pw, ph) => iosAlert(pw, ph, 1, 0));
		},
		tilleli(w, h) {
			ctx.fillStyle = "#120f0c"; ctx.fillRect(0, 0, w, h);
			miniPhone(w * 0.3, h * 0.52, h * 0.84, -0.04, (pw, ph) => {
				ctx.fillStyle = "#121820"; ctx.fillRect(-pw / 2, -ph / 2, pw, ph);
				ctx.strokeStyle = "rgba(160,190,220,.2)"; ctx.lineWidth = 1;
				for (let i = -4; i <= 4; i++) { ctx.beginPath(); ctx.moveTo(-pw / 2, i * k * 6); ctx.lineTo(pw / 2, i * k * 6 - k * 3); ctx.stroke(); ctx.beginPath(); ctx.moveTo(i * k * 4.5, -ph / 2); ctx.lineTo(i * k * 4.5 + k * 3, ph / 2); ctx.stroke(); }
				[[-4, -8], [3, -2], [-2, 5], [5, 10], [-6, 14]].forEach(([x, y]) => { ctx.beginPath(); ctx.arc(x * k, y * k, k * 1.4, 0, 7); ctx.fillStyle = "#ff7a59"; ctx.fill(); });
			});
			rr(w * 0.54, h * 0.14, w * 0.38, h * 0.72, h * 0.03); ctx.fillStyle = "#f3efe8"; ctx.fill();
			label("ADMIT ONE", w * 0.73, h * 0.22, "#6b6258", h * 0.04, 1, "center");
			const cell = h * 0.032;
			qr.forEach((on, i) => { if (on) { ctx.fillStyle = "#18140f"; ctx.fillRect(w * 0.73 - cell * 4.5 + (i % 9) * cell, h * 0.29 + Math.floor(i / 9) * cell, cell, cell); } });
			rr(w * 0.58, h * 0.68, w * 0.3, h * 0.11, h * 0.055); ctx.fillStyle = "#2fb8a6"; ctx.fill();
			font(Math.max(12, h * 0.042), 700); text("You're going ✓", w * 0.73, h * 0.735, "#071512", 1, "center");
		},
		site(w, h) {
			ctx.fillStyle = "#f4f6f8"; ctx.fillRect(0, 0, w, h);
			ctx.fillStyle = "#dde2e8"; ctx.fillRect(0, 0, w, h * 0.09);
			["#ff5f57", "#febc2e", "#28c840"].forEach((c, i) => { ctx.beginPath(); ctx.arc(w * 0.035 + i * h * 0.04, h * 0.045, h * 0.012, 0, 7); ctx.fillStyle = c; ctx.fill(); });
			label("sohelislamimran.com", w * 0.5, h * 0.045, "#5b6470", h * 0.032, 1, "center");
			font(Math.max(14, h * 0.085), 800);
			text("I build products end to end,", w * 0.07, h * 0.32, "#111");
			text("secure at every layer", w * 0.07, h * 0.44, "#111");
			const tw = ctx.measureText("secure at every layer").width;
			ctx.beginPath(); ctx.ellipse(w * 0.07 + tw + h * 0.03, h * 0.465, h * 0.022, h * 0.025, 0, 0, 7);
			const d = ctx.createRadialGradient(w * 0.07 + tw + h * 0.024, h * 0.457, 0, w * 0.07 + tw + h * 0.03, h * 0.465, h * 0.025);
			d.addColorStop(0, "#fff"); d.addColorStop(0.3, "#cfe3ff"); d.addColorStop(1, "#2b4f8a");
			ctx.fillStyle = d; ctx.fill();
			ctx.fillStyle = "#c9ced6";
			for (let i = 0; i < 3; i++) ctx.fillRect(w * 0.07, h * (0.6 + i * 0.07), w * (0.55 - i * 0.12), h * 0.025);
			label("Published revision · owner-only editor", w * 0.07, h * 0.88, "#5b6470", h * 0.034);
		},
		side(w, h) {
			ctx.fillStyle = "#0b0c0e"; ctx.fillRect(0, 0, w, h);
			const gx = w * 0.025, gy = h * 0.04;
			const tw = (w - gx * 4) / 3, th = (h - gy * 3) / 2;
			D.sides.forEach((it, i) => {
				const r = Math.floor(i / 3), c = i % 3;
				const x = r === 1 ? gx + c * (tw + gx) + (tw + gx) / 2 : gx + c * (tw + gx);
				const y = gy + r * (th + gy);
				ctx.save();
				ctx.translate(x, y);
				rr(0, 0, tw, th, 6); ctx.fillStyle = "#14171c"; ctx.fill(); ctx.clip();
				mini[it.art](tw, th * 0.78);
				ctx.fillStyle = "#14171c"; ctx.fillRect(0, th * 0.78, tw, th * 0.22);
				font(Math.max(12, th * 0.1), 700); text(it.title, tw * 0.07, th * 0.89, "#eef2f6");
				ctx.restore();
			});
		}
	};

	const reelGeo = () => {
		const sw = land ? Math.min(W * 0.5, H * 0.95) : W * 0.86;
		const sh = land ? sw * 0.62 : sw * 0.74;
		return { sw, sh, cx: land ? W * 0.64 : W / 2, cy: land ? H * 0.47 : H * 0.33 };
	};
	const hull = (pts) => {
		const s = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
		const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
		const lo = [], hi = [];
		for (const p of s) { while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
		for (const p of s.reverse()) { while (hi.length >= 2 && cross(hi[hi.length - 2], hi[hi.length - 1], p) <= 0) hi.pop(); hi.push(p); }
		return [...lo.slice(0, -1), ...hi.slice(0, -1)];
	};
	const shotAt = (p) => { const n = D.shots.length, x = p * n, i = Math.min(n - 1, Math.floor(x)); return [i, x - i]; };
	const reelScene = (p, now) => {
		const [i, q] = shotAt(p);
		const shot = D.shots[i];
		const col = shot.light.join(",");
		const a = (i === 0 ? 1 : sm(0, 0.07, q)) * (i === D.shots.length - 1 ? 1 : 1 - sm(0.93, 1, q));
		const { sw, sh, cx, cy } = reelGeo();
		const push = still ? 1 : 1 + 0.05 * q;
		const flick = still ? 1 : 0.92 + 0.08 * Math.sin(now / 60) * Math.sin(now / 23);
		ctx.save();
		ctx.translate(cx, cy); ctx.scale(push, push); ctx.translate(-cx, -cy);
		const lamp = land ? [W * 0.03, H * 0.06] : [W * 0.5, H * 0.02];
		const x0 = cx - sw / 2, y0 = cy - sh / 2;
		const poly = hull([lamp, [x0, y0], [x0 + sw, y0], [x0 + sw, y0 + sh], [x0, y0 + sh]]);
		ctx.beginPath(); poly.forEach(([x, y], j) => (j ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath();
		const bg = ctx.createLinearGradient(lamp[0], lamp[1], cx, cy);
		bg.addColorStop(0, `rgba(${WHITE},${0.24 * a * flick})`);
		bg.addColorStop(1, `rgba(${col},${0.03 * a})`);
		ctx.fillStyle = bg; ctx.fill();
		glow(lamp[0], lamp[1], k * 12, WHITE, 0.55 * a * flick);
		ctx.save();
		ctx.translate(cx, y0 + sh + k * 6);
		ctx.scale(1, 0.14);
		glow(0, 0, sw * 0.7, col, 0.28 * a);
		ctx.restore();
		rr(x0 - 3, y0 - 3, sw + 6, sh + 6, 8); ctx.fillStyle = "#050607"; ctx.fill();
		ctx.save();
		rr(x0, y0, sw, sh, 5); ctx.clip();
		ctx.translate(x0, y0);
		art[shot.art](sw, sh);
		ctx.fillStyle = `rgba(4,5,6,${1 - a * flick * 0.98})`; ctx.fillRect(0, 0, sw, sh);
		ctx.restore();
		light(x0, y0, sw, sh, shot.light, 1.35 * a);
		light(lamp[0] - k, lamp[1] - k, k * 2, k * 2, [240, 244, 255], 0.5 * a);
		drawDust(mix(lamp[0], cx, 0.5), mix(lamp[1], cy, 0.5), Math.max(sw, sh) * 0.7, now, 0.45 * a);
		label(`SHOT ${String(i + 1).padStart(2, "0")} / ${String(D.shots.length).padStart(2, "0")}`, x0, y0 - k * 3, `rgb(${COOL})`, k * 1.3, 0.8 * a);
		label(shot.title.toUpperCase(), x0 + sw, y0 - k * 3, `rgb(${col})`, k * 1.3, 0.8 * a, "right");
		ctx.restore();
	};

	const city = (() => {
		const r = seeded(2020);
		const pts = [];
		while (pts.length < 2600) {
			const ang = r() * Math.PI * 2, d = Math.sqrt(-2 * Math.log(r() + 1e-6)) * 0.22;
			const x = Math.cos(ang) * d * 1.2, y = Math.sin(ang) * d;
			const river = 0.16 + Math.sin(x * 7) * 0.05;
			if (Math.abs(y - river) < 0.025) continue;
			const street = r() < 0.55;
			const sxq = street && r() < 0.5 ? Math.round(x / 0.035) * 0.035 : x;
			const syq = street && sxq === x ? Math.round(y / 0.03) * 0.03 + Math.sin(x * 9) * 0.006 : y;
			pts.push([sxq, syq, r(), r() > 0.72]);
		}
		return pts;
	})();
	const wide = (p, now) => {
		const zoom = mix(5.2, 0.1, eo(sm(0.0, 0.5, p)));
		const R = Math.max(W, H) * 0.5 * zoom;
		const cx = fx, cy = fy;
		const tw = still ? 0 : now / 400;
		const gather = sm(0.3, 0.5, p);
		const cityA = 1 - sm(0.46, 0.56, p);
		if (cityA > 0) {
			for (const [x, y, s, warm] of city) {
				const px = cx + x * R * (1 - gather * 0.9), py = cy + y * R * (1 - gather * 0.9);
				if (px < -4 || py < -4 || px > W + 4 || py > H + 4) continue;
				const tw2 = 0.75 + 0.25 * Math.sin(tw + s * 40);
				ctx.fillStyle = `rgba(${warm ? WARM : COOL},${(0.25 + s * 0.6) * tw2 * cityA})`;
				const sz = Math.max(1, Math.min(3, zoom * 0.5)) * (0.6 + s);
				ctx.fillRect(px, py, sz, sz);
			}
		}
		const point = sm(0.4, 0.55, p);
		const pulse = still ? 1 : 0.85 + 0.15 * Math.sin(now / 700);
		glow(cx, cy, k * mix(30, 14, point), COOL, (0.25 + 0.3 * point) * pulse);
		glow(cx, cy, k * 2.4, WHITE, point);
		light(cx - k * 2, cy - k * 2, k * 4, k * 4, [200, 220, 255], 0.5 * point * pulse + 0.3 * cityA);
		font(Math.max(12, k * 1.4), 500, "mono");
		text("Dhaka · 23.81° N, 90.41° E", cx + k * 3, cy + k * 3, `rgb(${COOL})`, sm(0.5, 0.6, p) * 0.8);
		const run = eo(sm(0.56, 0.9, p));
		if (run > 0) {
			const ex = cx - W * (land ? 0.6 : 0.9), ey = cy - H * 0.28;
			const mx = mix(cx, ex, 0.5), my = cy - H * 0.55;
			const steps = 80, n = Math.floor(steps * run);
			const qd = (t) => [(1 - t) ** 2 * cx + 2 * (1 - t) * t * mx + t * t * ex, (1 - t) ** 2 * cy + 2 * (1 - t) * t * my + t * t * ey];
			ctx.lineWidth = 1.4;
			for (let s = 1; s <= n; s++) {
				const [x0, y0] = qd((s - 1) / steps), [x1, y1] = qd(s / steps);
				ctx.strokeStyle = `rgba(${COOL},${0.2 + 0.5 * (s / steps)})`;
				ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
			}
			const [hx, hy] = qd(n / steps);
			glow(hx, hy, k * 2, WHITE, 0.7);
			if (land && run > 0.98) text("New Jersey", ex + k * 2, ey + k * 2.5, `rgb(${COOL})`, 0.7);
		}
	};

	const creditsScene = (p, now) => {
		const flick = still ? 1 : 0.94 + 0.06 * Math.sin(now / 70);
		glow(W / 2, -H * 0.1, Math.max(W, H) * 0.8, COOL, (0.05 + 0.06 * sm(0.75, 0.9, p)) * flick);
		light(W * 0.3, -H * 0.06, W * 0.4, H * 0.02, [190, 210, 255], 0.25 * flick);
	};

	const cover = (r, pad = 1.1) => ({ s: Math.max(W / r[2], H / r[3]) * pad, x: r[0] + r[2] / 2, y: r[1] + r[3] / 2 });
	const defs = {
		cold: {
			draw: coldOpen, out: [214, 228, 222],
			heroOut: () => { const { w, h, cx, cy } = coldGeo(); const [x, y, rw, rh] = coldRow(w, h); return [cx + x, cy + y, rw, rh]; }
		},
		machine: {
			draw: machine, out: [11, 14, 19],
			heroIn: () => { const { w, h } = machineGeo(); return [fx - w / 2, fy - h / 2, w, h]; },
			heroOut: () => { const { w, h } = machineGeo(); return [fx, fy - h / 2, w / 2, h]; }
		},
		job: {
			draw: job, out: [14, 17, 22],
			heroIn: () => { const { w, h } = jobGeo(); return [fx - w / 2, fy - h / 2, w, h]; },
			heroOut: () => { const { w, h } = jobGeo(); return [fx - w / 2, fy - h / 2, w, h]; }
		},
		stack: {
			draw: stack, out: [17, 22, 29],
			heroIn: () => { const g = stackGeo(0), { w, h } = jobGeo(); return [g.cxs[0] - w / 2, g.ys[0] - h / 2, w, h]; },
			heroOut: () => { const g = stackGeo(1), o = ossGeo(), bw = o.gap * 2 + o.w; return [g.cxs[5] - bw / 2, g.ys[5] - o.h / 2, bw, o.h]; }
		},
		oss: {
			draw: oss,
			heroIn: () => { const o = ossGeo(); return [o.lx - o.w / 2, o.cy - o.h / 2, o.gap * 2 + o.w, o.h]; }
		},
		reel: { draw: reelScene },
		wide: { draw: wide },
		credits: { draw: creditsScene }
	};
	const camAt = (si, p) => {
		const s = scenes[si], d = defs[s.id];
		const base = { s: 1 + 0.04 * p, x: W / 2, y: H / 2 };
		if (still) return { s: 1, x: W / 2, y: H / 2 };
		let to = null, e = 0;
		if (s.prevChain && d.heroIn && p < 0.12) { to = cover(d.heroIn()); e = (1 - p / 0.12) ** 3; }
		else if (s.chain && d.heroOut && p > 0.88) { to = cover(d.heroOut()); e = ((p - 0.88) / 0.12) ** 3; }
		if (!to || e <= 0) return base;
		const sc = Math.exp(mix(Math.log(base.s), Math.log(to.s), e));
		const den = 1 - base.s / to.s;
		const f = Math.abs(den) < 1e-4 ? e : (1 - base.s / sc) / den;
		return { s: sc, x: mix(base.x, to.x, f), y: mix(base.y, to.y, f) };
	};

	const capsLayer = $("captions");
	const caps = [];
	scenes.forEach((s, si) => {
		for (const c of s.caps) {
			const el = document.createElement("p");
			el.className = `cap ${c.cls}`;
			el.innerHTML = c.html;
			el.style.visibility = "hidden";
			capsLayer.append(el);
			caps.push({ el, si, a: c.a, b: c.b, o: -1, start: null, count: el.querySelector("[data-count]") });
		}
	});

	const shot = $("shot");
	let shotFrom = null;
	const openShot = (pr) => {
		shotFrom = document.activeElement;
		stop();
		$("shotMeta").textContent = `${pr.year} · ${pr.role} · ${pr.status}`;
		$("shotTitle").textContent = pr.title;
		$("shotSummary").textContent = pr.summary;
		$("shotBody").textContent = pr.body;
		$("shotList").replaceChildren(...[...pr.list, pr.tags].filter(Boolean).map((t) => { const li = document.createElement("li"); li.textContent = t; return li; }));
		$("shotLinks").replaceChildren(...(pr.links || []).map(([lbl, href]) => { const a = document.createElement("a"); a.href = href; a.textContent = `${lbl} ↗`; a.rel = "noopener"; a.target = "_blank"; return a; }));
		shot.showModal();
	};
	shot.addEventListener("close", () => shotFrom?.focus());
	shot.addEventListener("click", (e) => { if (e.target === shot) shot.close(); });

	const reelIndex = scenes.findIndex((s) => s.id === "reel");
	const shotCaps = D.shots.map((pr, i) => {
		const el = document.createElement("div");
		el.className = "shotcap";
		el.style.visibility = "hidden";
		const n = document.createElement("p"); n.className = "n"; n.textContent = `Shot ${i + 1} of ${D.shots.length} · ${pr.year}`;
		const h = document.createElement("h2"); h.textContent = pr.title.replace(/\.(?=com$)/, "\u200b.");
		const r = document.createElement("p"); r.className = "r"; r.textContent = `${pr.role} · ${pr.status}`;
		const sm2 = document.createElement("p"); sm2.className = "s"; sm2.textContent = pr.summary;
		el.append(n, h, r, sm2);
		if (pr.side) {
			const ul = document.createElement("ul");
			for (const it of D.sides) {
				const li = document.createElement("li");
				const b = document.createElement("button"); b.type = "button"; b.textContent = it.title;
				b.addEventListener("click", () => openShot(it));
				li.append(b); ul.append(li);
			}
			el.append(ul);
		} else {
			const b = document.createElement("button"); b.type = "button"; b.className = "open"; b.textContent = "Open the shot";
			b.addEventListener("click", () => openShot(pr));
			el.append(b);
		}
		capsLayer.append(el);
		return { el, o: -1 };
	});

	const credits = $("credits");
	const roll = document.createElement("div");
	roll.className = "roll";
	for (const [role, name] of D.credits) {
		const r = document.createElement("p"); r.className = "role"; r.textContent = role;
		const n = document.createElement("p"); n.className = "name"; n.textContent = name;
		roll.append(r, n);
	}
	const end = document.createElement("div");
	end.className = "end";
	end.innerHTML = `<h2>Sohel Islam Imran<span class="wisp" aria-hidden="true"></span></h2><p>Lead Full Stack Engineer in Dhaka. I build products end to end, secure at every layer. Open to thoughtful collaborations; I usually reply within two working days.</p><div class="mail"><a></a><button type="button">Copy email</button></div><div class="links"></div>`;
	const mail = end.querySelector(".mail a");
	mail.href = `mailto:${D.email}`; mail.textContent = D.email;
	const copy = end.querySelector(".mail button");
	copy.addEventListener("click", async () => {
		try { await navigator.clipboard.writeText(D.email); copy.textContent = "Copied"; }
		catch { copy.textContent = "Select the address to copy"; }
		setTimeout(() => { copy.textContent = "Copy email"; }, 2400);
	});
	end.querySelector(".links").append(...D.links.map(([lbl, href], i) => { const a = document.createElement("a"); a.href = href; a.textContent = lbl; a.rel = "noopener"; a.target = "_blank"; if (i === 0) a.className = "primary"; return a; }));
	credits.append(roll, end);

	const marks = $("marks");
	const markEls = scenes.map((s) => {
		const m = document.createElement("div");
		m.className = "mark";
		m.style.left = `${(s.start / total) * 100}%`;
		const sp = document.createElement("span");
		sp.textContent = s.mark;
		m.append(sp);
		marks.append(m);
		return m;
	});

	const sceneAt = (t) => { let i = 0; while (i < scenes.length - 1 && t >= scenes[i + 1].start) i++; return i; };
	const target = () => scrollY / pxPerUnit();
	const toTime = (t) => { window.scrollTo(0, cl(t / total) * maxScroll()); shown = target(); dirty = true; };
	const restPoint = (s) => s.start + s.len * (s.id === "credits" ? 0.85 : s.id === "reel" ? 0.04 : s.id === "cold" ? 0.02 : s.id === "oss" ? 0.62 : 0.5);
	const cutTo = (i) => {
		stop();
		flash = performance.now();
		toTime(restPoint(scenes[cl(i, 0, scenes.length - 1)]));
	};
	const cut = (dir) => cutTo(sceneAt(shown + 0.01) + dir);

	let rate = 0, playY = 0, playing = false;
	const playBtn = $("play");
	const hint = $("hint");
	let hinted = false;
	const hideHint = () => { if (!hinted) { hinted = true; hint.classList.add("gone"); } };
	const setPlay = (r) => {
		rate = r; playing = r !== 0;
		if (playing) { playY = scrollY; if (scrollY >= maxScroll() - 2 && r > 0) { playY = 0; scrollTo(0, 0); } }
		playBtn.setAttribute("aria-pressed", String(playing));
		playBtn.setAttribute("aria-label", playing ? "Pause film" : "Play film");
		root.classList.toggle("paused", !playing);
		hideHint();
		dirty = true;
	};
	const stop = () => { if (playing) setPlay(0); };
	playBtn.addEventListener("click", () => setPlay(playing ? 0 : 1));
	for (const ev of ["wheel", "touchstart"]) addEventListener(ev, () => stop(), { passive: true });

	const track = $("track");
	const seek = (e) => {
		const r = track.getBoundingClientRect();
		stop();
		toTime(cl((e.clientX - r.left) / r.width) * total);
	};
	let dragging = false;
	track.addEventListener("pointerdown", (e) => { e.preventDefault(); dragging = true; track.setPointerCapture(e.pointerId); seek(e); });
	track.addEventListener("pointermove", (e) => { if (dragging) seek(e); });
	track.addEventListener("pointerup", () => { dragging = false; });
	track.addEventListener("keydown", (e) => {
		const map = { ArrowRight: () => cut(1), ArrowLeft: () => cut(-1), Home: () => toTime(0), End: () => toTime(total), PageUp: () => toTime(shown - 10), PageDown: () => toTime(shown + 10) };
		if (!map[e.key]) return;
		e.preventDefault(); e.stopPropagation(); stop(); map[e.key]();
	});

	const chBtn = $("chBtn"), chapters = $("chapters"), chList = $("chList");
	const chItems = scenes.map((s, i) => {
		const li = document.createElement("li");
		const b = document.createElement("button");
		b.type = "button";
		b.innerHTML = `<span class="i">${String(i + 1).padStart(2, "0")}</span>`;
		b.append(s.mark);
		b.addEventListener("click", () => { setChapters(false); cutTo(i); chBtn.focus(); });
		li.append(b); chList.append(li);
		return b;
	});
	const setChapters = (on) => {
		chapters.hidden = !on;
		chBtn.setAttribute("aria-expanded", String(on));
		if (on) { stop(); const i = sceneAt(shown + 0.01); chItems[i].focus(); }
	};
	chBtn.addEventListener("click", () => setChapters(chapters.hidden));
	chapters.addEventListener("keydown", (e) => {
		if (e.key === "Escape") { e.stopPropagation(); setChapters(false); chBtn.focus(); }
		if (e.key === "ArrowDown" || e.key === "ArrowUp") {
			e.preventDefault(); e.stopPropagation();
			const i = chItems.indexOf(document.activeElement);
			chItems[cl(i + (e.key === "ArrowDown" ? 1 : -1), 0, chItems.length - 1)].focus();
		}
	});
	document.addEventListener("pointerdown", (e) => { if (!chapters.hidden && !chapters.contains(e.target) && e.target !== chBtn && !chBtn.contains(e.target)) setChapters(false); });

	const cc = $("cc");
	const note = $("commentary");
	let commentary = false, lastScene = -1;
	const setCommentary = (on) => {
		commentary = on;
		cc.setAttribute("aria-pressed", String(on));
		root.classList.toggle("cc", on);
		lastScene = -1;
		dirty = true;
	};
	cc.addEventListener("click", (e) => { setCommentary(!commentary); if (e.detail > 0) cc.blur(); });

	const stage = $("stage"), hud = $("hud");
	const reading = (on) => {
		root.classList.toggle("reading", on);
		stage.inert = on; hud.inert = on;
		if (on) {
			stop();
			setChapters(false);
			const s = scenes[sceneAt(shown + 0.01)];
			$("closeScript").focus();
			$(`s-${s.id}`)?.scrollIntoView({ block: "start" });
		} else {
			playBtn.focus();
		}
	};
	$("readBtn").addEventListener("click", () => reading(true));
	$("closeScript").addEventListener("click", () => reading(false));
	document.querySelector(".skip").addEventListener("click", (e) => { e.preventDefault(); reading(true); });

	addEventListener("keydown", (e) => {
		if (e.metaKey || e.ctrlKey || e.altKey) return;
		if (shot.open) return;
		if (root.classList.contains("reading")) { if (e.key === "Escape") reading(false); return; }
		const el = e.target;
		const key = e.key.toLowerCase();
		if (chapters.contains(el)) return;
		const inHud = hud.contains(el) && !(key === " " || key === "enter");
		const free = inHud || el === document.body || el === document.documentElement || el === track || el === playBtn || el === canvas;
		if (["pageup", "pagedown", "home", "end", "arrowup", "arrowdown"].includes(key)) stop();
		if (!free) return;
		if (key === " ") { e.preventDefault(); setPlay(playing ? 0 : 1); }
		else if (key === "k") setPlay(0);
		else if (key === "l") setPlay(rate > 0 ? Math.min(rate * 2, 8) : 1);
		else if (key === "j") setPlay(rate < 0 ? Math.max(rate * 2, -8) : -1);
		else if (key === "arrowright") { e.preventDefault(); cut(1); }
		else if (key === "arrowleft") { e.preventDefault(); cut(-1); }
		else if (key === "d") setCommentary(!commentary);
		else if (key === "s") reading(true);
		else if (key === "c") setChapters(true);
	});

	stage.addEventListener("pointermove", (e) => { pointer = [(e.clientX / W) * 2 - 1, (e.clientY / H) * 2 - 1]; });
	const sendRule = () => { if (scenes[sceneAt(shown)].id === "stack") { beams.push(anim); dirty = true; } };
	canvas.addEventListener("click", sendRule);
	const ruleBtn = $("rule");
	ruleBtn.addEventListener("click", sendRule);

	if (touch) hint.textContent = "Swipe up to roll film · ▶ to play";
	addEventListener("scroll", () => { dirty = true; if (scrollY > 40) hideHint(); }, { passive: true });

	const clock = $("clock");
	const dhaka = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Dhaka", hour: "numeric", minute: "2-digit" });
	const tick = () => { clock.textContent = `Dhaka, ${dhaka.format(new Date())}`; };
	tick();
	setInterval(tick, 15000);

	const jumpHash = () => {
		const s = scenes.find((x) => x.id === location.hash.slice(1));
		if (s) toTime(restPoint(s));
	};

	const tc = $("tc");
	const fill = $("fill");
	const slate = $("slate");
	const pad = (n) => String(Math.floor(n)).padStart(2, "0");
	let last = performance.now(), lastPct = -1, odd = false, noteH = -1, anim = 0, lastMove = 0;
	reduceQuery.addEventListener("change", () => { still = reduceQuery.matches; dirty = true; });

	let running = false, blinkTimer = 0;
	const wake = () => { if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame); } };
	const frame = (now) => {
		const dt = Math.min(0.1, (now - last) / 1000);
		last = now;
		if (playing) {
			if (Math.abs(scrollY - Math.round(playY)) > 3) stop();
			else {
				playY += rate * dt * pxPerUnit();
				const mx = maxScroll();
				if (playY >= mx) { playY = mx; setPlay(0); }
				if (playY <= 0) { playY = 0; setPlay(0); }
				scrollTo(0, playY);
			}
		}
		pointerS = [mix(pointerS[0], pointer[0], 1 - Math.exp(-dt * 4)), mix(pointerS[1], pointer[1], 1 - Math.exp(-dt * 4))];
		const tgt = cl(target(), 0, total);
		shown = still || playing || Math.abs(tgt - shown) > 2 ? tgt : mix(shown, tgt, 1 - Math.exp(-dt * 9));
		const easing = Math.abs(shown - tgt) > 0.0005;
		if (!easing) shown = tgt;
		const t = Math.min(shown, total - 0.0001);
		const si = sceneAt(t);
		const s = scenes[si];
		const p = (t - s.start) / s.len;
		const flashing = flash > 0 && now - flash < 140;
		const counting = caps.some((c) => c.count && c.start !== null && now - c.start < 1500);
		const moving = dirty || easing || playing || flashing || beams.length > 0 || counting;
		if (moving) lastMove = now;
		const settling = !still && now - lastMove < 1500;
		if (moving || settling) anim += dt * 1000;
		const idle = !moving && !settling;
		if (idle !== root.classList.contains("idle")) root.classList.toggle("idle", idle);
		const blinkNow = s.id === "cold" && p < 0.4 && !still && Math.floor(now / 500) % 2 === 0;
		const blinkChange = blinkNow !== blinkOn && s.id === "cold" && p < 0.4 && !still;
		blinkOn = blinkNow || still;
		odd = !odd;
		if (idle) {
			running = false;
			clearTimeout(blinkTimer);
			if (s.id === "cold" && p < 0.4 && !still) blinkTimer = setTimeout(() => { dirty = true; wake(); }, 500 - (now % 500) + 5);
			if (!(dirty || blinkChange)) return;
		} else requestAnimationFrame(frame);
		if (!(moving || (settling && odd) || blinkChange)) return;
		dirty = false;

		lights = [];
		ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		ctx.globalAlpha = 1;
		ctx.fillStyle = "#040506";
		ctx.fillRect(0, 0, W, H);
		const cam = camAt(si, p);
		ctx.setTransform(dpr * cam.s, 0, 0, dpr * cam.s, dpr * (W / 2 - cam.x * cam.s), dpr * (H / 2 - cam.y * cam.s));
		defs[s.id].draw(p, anim);
		ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		ctx.globalAlpha = 1;
		if (!still) {
			const dw = Math.min(0.045, 0.6 / s.len);
			const inDip = si === 0 || s.prevChain ? 0 : 1 - sm(0, dw, p);
			const outDip = s.chain ? 0 : sm(1 - dw, 1, p);
			let dip = Math.max(inDip, outDip);
			if (flashing) dip = Math.max(dip, 0.6 * (1 - (now - flash) / 140));
			if (dip > 0) { ctx.fillStyle = `rgba(4,5,6,${dip})`; ctx.fillRect(0, 0, W, H); }
			const bridgeOut = s.chain ? sm(0.96, 1, p) : 0;
			if (bridgeOut > 0) { ctx.fillStyle = `rgba(${defs[s.id].out.join(",")},${bridgeOut})`; ctx.fillRect(0, 0, W, H); }
			const bridgeIn = s.prevChain && !flashing ? 1 - sm(0, 0.04, p) : 0;
			if (bridgeIn > 0) { ctx.fillStyle = `rgba(${defs[scenes[si - 1].id].out.join(",")},${bridgeIn})`; ctx.fillRect(0, 0, W, H); }
		} else if (flashing) {
			ctx.fillStyle = `rgba(4,5,6,${0.6 * (1 - (now - flash) / 140)})`; ctx.fillRect(0, 0, W, H);
		}
		if (fxgl) fxgl.render(lights, anim / 1000);
		else { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(vignette, 0, 0); }

		for (const c of caps) {
			let o = 0;
			if (c.si === si) {
				const fade = still ? 0.001 : 0.05;
				o = (c.a <= 0 ? 1 : sm(c.a, c.a + fade, p)) * (1 - sm(c.b - fade, c.b, p));
			}
			if (c.count) {
				const final = +c.count.dataset.count;
				if (o <= 0) c.start = null;
				else if (c.start === null) c.start = still ? now - 1500 : now;
				const shownN = c.start === null ? 0 : Math.round(final * eo(cl((now - c.start) / 1400)));
				const txt = shownN.toLocaleString("en-US");
				if (c.count.textContent !== txt) c.count.textContent = txt;
			}
			if (Math.abs(o - c.o) < 0.004) continue;
			c.o = o;
			c.el.style.visibility = o > 0 ? "visible" : "hidden";
			c.el.style.opacity = o.toFixed(3);
			c.el.style.translate = `0 ${((1 - o) * 12).toFixed(1)}px`;
		}
		const [shotI, shotQ] = shotAt(p);
		shotCaps.forEach((c, i) => {
			const f = still ? 0.001 : 0.05;
			const o = si === reelIndex && i === shotI ? sm(0.06, 0.06 + f * 2, shotQ) * (1 - sm(0.92 - f, 0.92, shotQ)) * (i === 0 ? sm(0, 0.01, p) : 1) : 0;
			if (Math.abs(o - c.o) < 0.004) return;
			c.o = o;
			c.el.style.visibility = o > 0 ? "visible" : "hidden";
			c.el.style.opacity = o.toFixed(3);
			c.el.style.translate = `0 ${((1 - o) * 12).toFixed(1)}px`;
		});
		ruleBtn.hidden = !(s.id === "stack" && p > 0.5 && p < 0.84);

		const isCred = s.id === "credits";
		credits.classList.toggle("on", isCred && p > 0.01);
		if (isCred) {
			const h = credits.scrollHeight;
			const endH = end.offsetHeight;
			const bar = hud.offsetHeight;
			const to = bar + (H - 2 * bar - endH) / 2 - (h - endH);
			credits.style.transform = `translateY(${mix(H * 0.45, to, sm(0.0, 0.8, p)).toFixed(1)}px)`;
			credits.style.opacity = sm(0.01, 0.05, p).toFixed(3);
		}
		const noteOn = commentary && !(isCred && p > 0.5);
		if (note.hidden === noteOn) note.hidden = !noteOn;
		const nh = noteOn ? note.offsetHeight : 0;
		if (nh !== noteH) { noteH = nh; root.style.setProperty("--cc", `${nh}px`); }

		if (si !== lastScene) {
			lastScene = si;
			slate.textContent = s.slate;
			if (location.hash.slice(1) !== s.id && (si > 0 || location.hash)) { try { history.replaceState(null, "", `#${s.id}`); } catch {} }
			markEls.forEach((m, i) => m.classList.toggle("on", i === si));
			chItems.forEach((b, i) => b.toggleAttribute("aria-current", i === si));
			if (commentary) { note.innerHTML = `<b>Director's commentary · ${s.mark}</b> `; note.append(s.note); }
			track.setAttribute("aria-valuetext", `${s.mark}, scene ${si + 1} of ${scenes.length}`);
		}
		tc.textContent = `00:${pad(t / 60)}:${pad(t % 60)}:${pad((t % 1) * 24)}`;
		fill.style.width = `${(t / total) * 100}%`;
		const pct = Math.round((t / total) * 100);
		if (pct !== lastPct) { lastPct = pct; track.setAttribute("aria-valuenow", String(pct)); }
	};

	let lastW = innerWidth, lastH = innerHeight, resizeT = 0;
	addEventListener("resize", () => {
		if (innerWidth === lastW && Math.abs(innerHeight - lastH) < 120) return;
		clearTimeout(resizeT);
		resizeT = setTimeout(() => { lastW = innerWidth; lastH = innerHeight; const t = shown; size(); toTime(t); }, 120);
	});
	size();
	if (!fxgl) makeGrain();
	addEventListener("hashchange", jumpHash);
	jumpHash();
	shown = target();
	document.fonts?.ready.then(() => { dirty = true; });
	for (const ev of ["scroll", "wheel", "pointermove", "pointerdown", "touchstart", "keydown", "resize", "focusin", "hashchange"]) addEventListener(ev, wake, { passive: true });
	reduceQuery.addEventListener("change", wake);
	document.fonts?.ready.then(wake);
	wake();
	window.screenlight = { seek: (t) => { toTime(t); wake(); }, total, gl: Boolean(fxgl), scenes: scenes.map((s) => ({ id: s.id, start: s.start, len: s.len })) };
}
