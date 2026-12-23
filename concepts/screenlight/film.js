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
	const main = canvas.getContext("2d");
	let ctx = main;
	const scenes = D.scenes;
	let total = 0;
	for (const s of scenes) { s.start = total; total += s.len; }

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
	let thumbsDrawn = false, shown = 0, dirty = true, flash = -1;
	const pxPerUnit = () => Math.max(viewH * 0.17, 130);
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

	const size = () => {
		dpr = Math.min(devicePixelRatio || 1, 2);
		W = innerWidth; H = innerHeight; viewH = H;
		canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
		land = W > H * 1.2;
		k = land ? Math.min(H / 100, W / 150) : Math.min(W / 100, H / 160);
		fx = land ? W * 0.66 : W * 0.5;
		fy = land ? H * 0.5 : H * 0.42;
		$("reel").style.height = `${maxScroll() + H}px`;
		vignette.width = canvas.width; vignette.height = canvas.height;
		const v = vignette.getContext("2d");
		const g = v.createRadialGradient(canvas.width / 2, canvas.height / 2, Math.min(canvas.width, canvas.height) * 0.3, canvas.width / 2, canvas.height / 2, Math.hypot(canvas.width, canvas.height) * 0.6);
		g.addColorStop(0, "rgba(0,0,0,0)");
		g.addColorStop(1, "rgba(0,0,0,.72)");
		v.fillStyle = g; v.fillRect(0, 0, vignette.width, vignette.height);
		thumbsDrawn = false;
		dirty = true;
	};

	const rr = (x, y, w, h, r) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); };
	const glow = (x, y, r, col, a) => {
		if (a <= 0 || r <= 0) return;
		const g = ctx.createRadialGradient(x, y, 0, x, y, r);
		g.addColorStop(0, `rgba(${col},${a})`);
		g.addColorStop(0.4, `rgba(${col},${a * 0.35})`);
		g.addColorStop(1, `rgba(${col},0)`);
		ctx.fillStyle = g;
		ctx.fillRect(x - r, y - r, r * 2, r * 2);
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
		ctx.fillStyle = "#010102";
		ctx.shadowColor = `rgba(${rim},.55)`;
		ctx.shadowBlur = 14;
		ctx.fill();
		ctx.shadowBlur = 0;
		ctx.lineWidth = 1.4 / s;
		ctx.strokeStyle = `rgba(${rim},.55)`;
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

	const searches = ["What is freelancing?", "Freelancing for beginners", "Learn web development", "Do I need a degree to code?", "How to build a portfolio"];
	const coldOpen = (p, now) => {
		const wake = 0.45 + 0.55 * sm(0, 0.08, p);
		const push = mix(1, 1.42, sm(0.55, 1, p));
		const w = k * 25, h = k * 52;
		glow(fx - k * 6, fy - h * 0.15, k * 120, COOL, 0.17 * wake);
		ctx.save();
		ctx.translate(fx, fy + h * 0.62);
		ctx.scale(1, 0.16);
		glow(0, 0, k * 70, COOL, 0.25 * wake);
		ctx.restore();
		drawDust(fx - k * 10, fy - h * 0.25, k * 60, now, 0.6 * wake);
		ctx.save();
		ctx.translate(fx, fy);
		ctx.scale(push, push);
		ctx.rotate(-0.05);
		phone(w, h, () => {
			ctx.fillStyle = `rgba(${WHITE},${0.1 + 0.88 * wake})`;
			ctx.fillRect(-w / 2, -h / 2, w, h);
			const ink = "#1a1d22";
			const left = -w / 2 + k * 2;
			ctx.fillStyle = ink;
			ctx.globalAlpha = 0.7 * wake;
			for (let i = 0; i < 4; i++) ctx.fillRect(w / 2 - k * 7 + i * k * 0.8, -h / 2 + k * 2.9 - i * k * 0.3, k * 0.5, k * 0.3 + i * k * 0.3);
			rr(w / 2 - k * 3.4, -h / 2 + k * 1.9, k * 2, k * 1.1, k * 0.3); ctx.fill();
			ctx.globalAlpha = 1;
			rr(left, -h / 2 + k * 5, w - k * 4, k * 4.6, k * 2.3);
			ctx.fillStyle = "rgba(20,24,30,.08)"; ctx.fill();
			const q = "how to start freelancing";
			const n = Math.floor(q.length * sm(0.1, 0.32, p));
			font(k * 1.75, 500);
			const typed = q.slice(0, n);
			text(typed, left + k * 1.8, -h / 2 + k * 7.3, ink, wake);
			const blink = still || Math.floor(now / 500) % 2 === 0;
			if (p < 0.38 && blink) {
				const tw = ctx.measureText(typed).width;
				ctx.fillStyle = "#1f6f4a"; ctx.fillRect(left + k * 1.9 + tw, -h / 2 + k * 6.2, 1.5, k * 2.2);
			}
			for (let i = 0; i < searches.length; i++) {
				const a = sm(0.36 + i * 0.035, 0.42 + i * 0.035, p);
				if (a <= 0) continue;
				const y = -h / 2 + k * 13.5 + i * k * 7.4 + (1 - a) * k * 2;
				const pick = i === 2 ? sm(0.58, 0.66, p) : 0;
				if (pick > 0) {
					rr(left - k * 0.8, y - k * 1.6, w - k * 2.4, k * 6.6, k * 1.2);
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
		ctx.strokeStyle = `rgba(${COOL},${0.35 * wake})`;
		ctx.lineWidth = 1 / push;
		rr(-w / 2 - k * 2.2, h * 0.1, k * 3, k * 11, k * 1.5); ctx.fill(); ctx.stroke();
		for (let i = 0; i < 3; i++) { rr(w / 2 - k * 0.8, h * 0.06 + i * k * 3.6, k * 2.4, k * 3, k * 1.2); ctx.fill(); ctx.stroke(); }
		const arm = ctx.createLinearGradient(0, h / 2, 0, h / 2 + k * 26);
		arm.addColorStop(0, "#020203");
		arm.addColorStop(1, "rgba(2,2,3,0)");
		ctx.fillStyle = arm;
		ctx.beginPath();
		ctx.moveTo(-w / 2 - k * 1.5, h / 2 - k * 1);
		ctx.quadraticCurveTo(0, h / 2 + k * 5, w / 2 + k * 1, h / 2 - k * 3);
		ctx.lineTo(w / 2 + k * 3, h / 2 + k * 26);
		ctx.lineTo(-w / 2 - k * 4, h / 2 + k * 26);
		ctx.closePath(); ctx.fill();
		ctx.restore();
	};

	const titleCard = (p) => {
		const cy = land ? H * 0.44 : H * 0.36;
		const cx = mix(-W * 0.25, W * 1.25, eo(p));
		ctx.save();
		ctx.translate(cx, cy);
		ctx.scale(1, 0.05);
		glow(0, 0, W * 0.55, COOL, 0.5);
		ctx.restore();
		const g = ctx.createLinearGradient(0, 0, W, 0);
		const c = cl(cx / W, 0.001, 0.999);
		g.addColorStop(0, `rgba(${COOL},0)`);
		g.addColorStop(c, `rgba(${WHITE},.9)`);
		g.addColorStop(1, `rgba(${COOL},0)`);
		ctx.fillStyle = g;
		ctx.fillRect(0, cy - 0.75, W, 1.5);
		glow(cx, cy, k * 9, WHITE, 0.9);
		glow(cx, cy, k * 26, COOL, 0.3);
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
	const machine = (p, now) => {
		const push = mix(0.96, 1.08, p);
		const w = k * (land ? 62 : 80), h = w * 0.62;
		const lineW = sm(0.04, 0.08, p), open = sm(0.08, 0.14, p);
		const on = lineW * (0.3 + 0.7 * open);
		const flick = still ? 1 : 0.96 + 0.04 * Math.sin(now / 90) * Math.sin(now / 37);
		glow(fx, fy, k * 130, COOL, 0.16 * on * flick);
		const deskY = fy + h * 0.5 * push + k * 10;
		const dg = ctx.createLinearGradient(0, deskY, 0, H);
		dg.addColorStop(0, `rgba(${COOL},${0.1 * on})`);
		dg.addColorStop(1, `rgba(${COOL},0)`);
		ctx.fillStyle = dg; ctx.fillRect(0, deskY, W, H - deskY);
		ctx.save();
		ctx.translate(fx, fy);
		ctx.scale(push, push);
		ctx.fillStyle = "#0a0b0d";
		ctx.fillRect(-k * 3, h / 2, k * 6, k * 9);
		rr(-k * 14, h / 2 + k * 8.5, k * 28, k * 2, k);
		ctx.fill();
		rr(-w / 2 - k * 1.4, -h / 2 - k * 1.4, w + k * 2.8, h + k * 2.8, k * 1.6);
		ctx.fillStyle = "#0b0c0f"; ctx.fill();
		ctx.strokeStyle = "rgba(255,255,255,.07)"; ctx.stroke();
		ctx.fillStyle = "#020203"; ctx.fillRect(-w / 2, -h / 2, w, h);
		if (lineW > 0) {
			const sw = w * lineW, sh = Math.max(2, h * open);
			ctx.save();
			ctx.beginPath(); ctx.rect(-sw / 2, -sh / 2, sw, sh); ctx.clip();
			ctx.fillStyle = open < 1 ? `rgba(${WHITE},${1 - open * 0.85})` : "#0f131a";
			ctx.fillRect(-w / 2, -h / 2, w, h);
			if (open >= 1) {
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
					const src = change > 0.5 ? myCode : lessonCode;
					codeBlock(src, ex + k * 2, -h / 2 + k * 8, ew - k * 4, change > 0.5 ? 999 : 40 * lessonCode.length * watch2, change);
					if (change > 0.5) {
						const clicks = still ? 3 : 1 + (Math.floor(now / 700) % 9);
						rr(ex + k * 2, h / 2 - k * 9, k * 14, k * 4, k * 0.8);
						ctx.fillStyle = `rgba(${REC},.9)`; ctx.fill();
						font(k * 1.3, 700);
						text(`Clicked ${clicks}`, ex + k * 9, h / 2 - k * 7, "#fff", change, "center");
					}
				}
			}
			ctx.restore();
		}
		ctx.restore();
		if (lineW > 0 && open < 1) glow(fx, fy, k * 40 * lineW, WHITE, 0.6 * (1 - open));
		const famA = sm(0.06, 0.14, p) * (1 - sm(0.36, 0.46, p));
		const base = land ? Math.min(H, fy + h * 0.5 * push + k * 34) : fy + h * 0.5 * push + k * 16;
		const fs = k * (land ? 0.78 : 0.42);
		figure(fx - k * 25, base + k * 2, fs * 1.08, famA);
		figure(fx + k * 25, base + k * 3, fs * 1.02, famA);
		figure(fx + mix(0, -k * 4, sm(0.36, 0.5, p)), base + mix(k * 4, k * 8, sm(0.36, 0.5, p)), fs * 0.92, sm(0.06, 0.14, p));
	};

	const qr = (() => { const r = seeded(42); return Array.from({ length: 81 }, () => r() > 0.5); })();
	const job = (p, now) => {
		const w = k * 26, h = k * 54;
		const sway = still ? 0 : Math.sin(now / 2400) * k * 0.6;
		const mapT = sm(0.3, 0.36, p) * (1 - sm(0.5, 0.56, p)), paidT = sm(0.64, 0.7, p);
		glow(fx, fy, k * 110, COOL, 0.15 * sm(0.0, 0.08, p) * (1 - mapT) * (1 - paidT));
		glow(fx, fy, k * 110, REC, 0.12 * mapT);
		glow(fx, fy, k * 110, "47,184,166", 0.16 * paidT);
		ctx.save();
		ctx.translate(fx, fy + h * 0.6);
		ctx.scale(1, 0.15);
		glow(0, 0, k * 50, COOL, 0.22);
		ctx.restore();
		ctx.save();
		ctx.translate(fx + sway, fy);
		ctx.rotate(0.035);
		phone(w, h, () => {
			ctx.fillStyle = "#0e1116"; ctx.fillRect(-w / 2, -h / 2, w, h);
			const page = sm(0.28, 0.34, p) + sm(0.48, 0.54, p);
			const left = -w / 2 + k * 2;
			ctx.save();
			ctx.translate(-page * w, 0);
			const s1 = sm(0.06, 0.2, p);
			font(k * 2.3, 800);
			text("Events near you", left, -h / 2 + k * 6, "#f2f5f8", s1);
			rr(left, -h / 2 + k * 9, w - k * 4, k * 3.6, k * 1.8); ctx.globalAlpha = s1; ctx.fillStyle = "#1a1f27"; ctx.fill(); ctx.globalAlpha = 1;
			font(k * 1.35, 500);
			const qs = "live music this weekend";
			text(qs.slice(0, Math.floor(qs.length * sm(0.12, 0.22, p))), left + k * 1.4, -h / 2 + k * 10.8, "#c6ced8", s1);
			const thumbs = ["#ff7a59", "#2fb8a6", "#f2c14e"];
			for (let i = 0; i < 3; i++) {
				const a = sm(0.14 + i * 0.03, 0.2 + i * 0.03, p);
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
	let pointer = [0, 0], pointerS = [0, 0];
	const stack = (p, now) => {
		const zoom = mix(2.2, 1, eo(sm(0.0, 0.3, p)));
		const spread = mix(0, k * (land ? 10.5 : 9), eo(sm(0.06, 0.34, p)));
		const a = k * (land ? 26 : 25), b = a * 0.42;
		const tilt = pointerS[0] * k * 1.6;
		const sx = land ? fx - k * 10 : fx - k * 12;
		const ys = layers.map((_, i) => fy + (i - 2.5) * spread);
		const top = ys[0] - k * 16, bot = ys[5] + k * 16;
		while (beams.length && now - beams[0] > 1600) beams.shift();
		const runs = [sm(0.44, 0.78, p), ...beams.map((bm) => cl((now - bm) / 1500))];
		const heads = runs.map((r) => mix(top, bot, r));
		ctx.save();
		ctx.translate(sx, fy);
		ctx.scale(zoom, zoom);
		ctx.translate(-sx, -fy);
		glow(sx, fy, k * 90, COOL, 0.1);
		let deepest = -1;
		for (let i = layers.length - 1; i >= 0; i--) {
			const cy = ys[i], cx = sx + (i - 2.5) * tilt;
			const lit = Math.max(...heads.map((hy) => sm(cy - k * 2, cy + k * 1, hy)));
			if (lit > 0.5 && deepest < i) deepest = i;
			ctx.beginPath();
			ctx.moveTo(cx - a, cy); ctx.lineTo(cx, cy - b); ctx.lineTo(cx + a, cy); ctx.lineTo(cx, cy + b); ctx.closePath();
			ctx.fillStyle = i === 0 && spread < k ? `rgba(${WHITE},.10)` : `rgba(${COOL},${0.035 + lit * 0.1})`;
			ctx.fill();
			ctx.strokeStyle = `rgba(${COOL},${0.22 + lit * 0.6})`;
			ctx.lineWidth = 1;
			ctx.stroke();
			const lab = sm(0.16 + i * 0.02, 0.26 + i * 0.02, p);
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
			const g = ctx.createLinearGradient(0, top, 0, hy);
			g.addColorStop(0, `rgba(${REC},0)`);
			g.addColorStop(1, `rgba(${REC},${0.9 * fade})`);
			ctx.fillStyle = g;
			ctx.fillRect(sx - 1, top, 2, hy - top);
			glow(sx, hy, k * 6, REC, 0.8 * fade);
			glow(sx, hy, k * 2, WHITE, 0.9 * fade);
		});
		const ra = sm(0.4, 0.46, p) * (1 - sm(0.8, 0.86, p));
		if (ra > 0) {
			font(Math.max(12, k * (land ? 1.5 : 1.8)), 500, "mono");
			text(fit(land ? "Example rule: a company's admin sees only their own people" : "Example: admins see only their own company", W * 0.92), land ? sx : fx, top - k * 2, `rgb(${REC})`, ra, "center");
		}
		ctx.restore();
		if (!land && deepest >= 0 && p > 0.44) {
			font(Math.max(13, k * 2.4), 400);
			text(layers[deepest][1], fx, top - k * 2 - 22, `rgb(${WHITE})`, 0.85, "center");
		}
	};

	const oss = (p, now) => {
		const w = k * 22, h = k * 46, gap = k * (land ? 16 : 14);
		const lx = fx - gap, rx = fx + gap, cy = fy + k * 4;
		const a0 = sm(0.02, 0.1, p);
		glow(lx, cy, k * 50, "164,236,196", 0.12 * a0);
		glow(rx, cy, k * 50, COOL, 0.13 * a0);
		const codeY = cy - h / 2 - k * 9;
		const ca = sm(0.08, 0.16, p);
		font(Math.max(13, k * 2), 500, "mono");
		text("checkForUpdate()", fx, codeY, `rgb(${WHITE})`, ca, "center");
		const link = sm(0.14, 0.24, p);
		ctx.strokeStyle = `rgba(${REC},${0.7 * link})`;
		ctx.lineWidth = 1.5;
		for (const x of [lx, rx]) {
			ctx.beginPath();
			ctx.moveTo(fx, codeY + k * 2);
			ctx.quadraticCurveTo(x, codeY + k * 2, mix(fx, x, link), mix(codeY + k * 2, cy - h / 2 - k * 1, link));
			ctx.stroke();
		}
		const progress = sm(0.24, 0.56, p);
		const bob = still ? 0 : Math.sin(now / 1800) * k * 0.4;
		ctx.save();
		ctx.translate(lx, cy + bob);
		ctx.rotate(-0.03);
		phone(w, h, () => {
			ctx.fillStyle = "#11161d"; ctx.fillRect(-w / 2, -h / 2, w, h);
			for (let i = 0; i < 6; i++) { ctx.fillStyle = "rgba(255,255,255,.06)"; ctx.fillRect(-w / 2 + k * 2, -h / 2 + k * (6 + i * 4.5), w - k * 4, k * 2.6); }
			const sheet = sm(0.2, 0.28, p);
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
		});
		ctx.restore();
		ctx.save();
		ctx.translate(rx, cy - bob);
		ctx.rotate(0.03);
		phone(w, h, () => {
			const store = sm(0.5, 0.58, p);
			ctx.fillStyle = "#10141b"; ctx.fillRect(-w / 2, -h / 2, w, h);
			for (let i = 0; i < 6; i++) { ctx.fillStyle = "rgba(255,255,255,.06)"; ctx.fillRect(-w / 2 + k * 2, -h / 2 + k * (6 + i * 4.5), w - k * 4, k * 2.6); }
			const al = sm(0.22, 0.3, p) * (1 - store);
			if (al > 0) {
				ctx.fillStyle = `rgba(0,0,0,${0.5 * al})`; ctx.fillRect(-w / 2, -h / 2, w, h);
				ctx.globalAlpha = al;
				rr(-w / 2 + k * 2.5, -k * 7, w - k * 5, k * 14, k * 2.2); ctx.fillStyle = "#eef1f5"; ctx.fill();
				font(k * 1.45, 700); text("New version available", 0, -k * 3.4, "#111", al, "center");
				ctx.fillStyle = "rgba(0,0,0,.12)"; ctx.fillRect(-w / 2 + k * 2.5, k * 1.4, w - k * 5, 1);
				const press = sm(0.42, 0.46, p) * (1 - sm(0.46, 0.5, p));
				ctx.fillStyle = `rgba(43,108,255,${0.12 * press})`; ctx.fillRect(-w / 2 + k * 2.5, k * 1.5, w - k * 5, k * 5.4);
				font(k * 1.45, 600); text("Open App Store", 0, k * 4.2, "#1a5cff", al, "center");
				ctx.globalAlpha = 1;
			}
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
		const la = sm(0.1, 0.2, p) * 0.75;
		text(land ? "Android · Kotlin" : "Kotlin", lx, cy + h / 2 + k * 5, `rgb(${COOL})`, la, "center");
		text(land ? "iOS · Swift" : "Swift", rx, cy + h / 2 + k * 5, `rgb(${COOL})`, la, "center");
	};

	const reelScene = (p, now) => {
		const sx = W * 1.02, sy = H * 0.08;
		const a = sm(0.02, 0.1, p) * (1 - sm(0.9, 0.99, p));
		const flick = still ? 1 : 0.9 + 0.1 * Math.sin(now / 60) * Math.sin(now / 23);
		ctx.beginPath();
		ctx.moveTo(sx, sy); ctx.lineTo(-W * 0.1, H * 0.3); ctx.lineTo(-W * 0.1, H * 0.85); ctx.closePath();
		const g = ctx.createLinearGradient(sx, sy, 0, H * 0.6);
		g.addColorStop(0, `rgba(${WHITE},${0.16 * a * flick})`);
		g.addColorStop(1, `rgba(${COOL},0)`);
		ctx.fillStyle = g; ctx.fill();
		glow(sx - k * 2, sy, k * 14, WHITE, 0.6 * a * flick);
		drawDust(W * 0.6, H * 0.4, Math.max(W, H) * 0.45, now, 0.5 * a);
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
	const routes = [[-0.95, -0.7], [-1.1, 0.1], [-0.6, 0.95], [0.4, -1.05], [1.15, -0.45], [1.05, 0.5], [0.2, 1.1]];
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
		font(Math.max(12, k * 1.4), 500, "mono");
		text("Dhaka · 23.81° N, 90.41° E", cx + k * 3, cy + k * 3, `rgb(${COOL})`, sm(0.5, 0.6, p) * 0.8);
		const run = eo(sm(0.52, 0.92, p));
		if (run > 0) {
			const reach = Math.max(W, H) * 0.75;
			routes.forEach(([dx, dy], i) => {
				const ex = cx + dx * reach, ey = cy + dy * reach;
				const mx = cx + dx * reach * 0.45 - dy * reach * 0.25, my = cy + dy * reach * 0.45 + dx * reach * 0.25;
				const steps = 60, n = Math.floor(steps * cl(run * 1.1 - i * 0.03));
				const q = (t) => [(1 - t) ** 2 * cx + 2 * (1 - t) * t * mx + t * t * ex, (1 - t) ** 2 * cy + 2 * (1 - t) * t * my + t * t * ey];
				ctx.lineWidth = 1.2;
				for (let s = 1; s <= n; s++) {
					const [x0, y0] = q((s - 1) / steps), [x1, y1] = q(s / steps);
					ctx.strokeStyle = `rgba(${COOL},${0.55 * (1 - s / steps) ** 1.4})`;
					ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
				}
				if (n > 0 && n < steps) {
					const [hx, hy] = q(n / steps);
					glow(hx, hy, k * 1.6, WHITE, 0.6 * (1 - n / steps));
				}
			});
		}
	};

	const creditsScene = (p, now) => {
		const flick = still ? 1 : 0.94 + 0.06 * Math.sin(now / 70);
		glow(W / 2, -H * 0.1, Math.max(W, H) * 0.8, COOL, (0.05 + 0.06 * sm(0.75, 0.9, p)) * flick);
	};

	const draws = { cold: coldOpen, title: titleCard, machine, job, stack, oss, reel: reelScene, wide, credits: creditsScene };
	const animated = new Set(["cold", "machine", "job", "stack", "oss", "reel", "wide", "credits"]);

	const miniPhone = (w, h, screen) => {
		ctx.save(); ctx.translate(w * 0.5, h * 0.5); k = h / 56;
		phone(k * 22, k * 46, screen);
		ctx.restore();
	};
	const thumbArt = [
		(w, h) => {
			rr(w * 0.12, h * 0.14, w * 0.76, h * 0.58, 6); ctx.fillStyle = "#0f141b"; ctx.fill();
			ctx.fillStyle = "#0a0b0d"; ctx.fillRect(w * 0.06, h * 0.72, w * 0.88, h * 0.05);
			["Learner", "Company", "Operator"].forEach((t, i) => {
				const x = w * (0.16 + i * 0.24);
				rr(x, h * 0.2, w * 0.21, h * 0.46, 4); ctx.fillStyle = "#18202b"; ctx.fill();
				font(Math.max(9, h * 0.06), 500, "mono"); text(t, x + w * 0.02, h * 0.27, `rgb(${COOL})`, 0.8);
				ctx.fillStyle = "rgba(207,227,255,.18)";
				for (let j = 0; j < 3; j++) ctx.fillRect(x + w * 0.02, h * (0.36 + j * 0.08), w * (0.15 - j * 0.03), h * 0.03);
			});
			ctx.fillStyle = `rgba(${REC},.9)`; ctx.fillRect(w * 0.1, h * 0.61, w * 0.8, 1.5);
			glow(w * 0.62, h * 0.61, h * 0.1, REC, 0.7);
		},
		(w, h) => miniPhone(w, h, () => {
			ctx.fillStyle = "#11161d"; ctx.fillRect(-k * 11, -k * 23, k * 22, k * 46);
			rr(-k * 11, k * 5, k * 22, k * 20, [k * 2, k * 2, 0, 0]); ctx.fillStyle = "#e9f1ec"; ctx.fill();
			ctx.fillStyle = "#1f8f5a"; ctx.fillRect(-k * 9, k * 12, k * 12, k * 0.9);
			ctx.fillStyle = "rgba(0,0,0,.12)"; ctx.fillRect(k * 3, k * 12, k * 6, k * 0.9);
			font(k * 1.8, 700); text("Update available", -k * 9, k * 8.5, "#0b1a12");
		}),
		(w, h) => miniPhone(w, h, () => {
			ctx.fillStyle = "#121820"; ctx.fillRect(-k * 11, -k * 23, k * 22, k * 46);
			ctx.strokeStyle = "rgba(160,190,220,.18)"; ctx.lineWidth = 1;
			for (let i = -4; i <= 4; i++) { ctx.beginPath(); ctx.moveTo(-k * 11, i * k * 6); ctx.lineTo(k * 11, i * k * 6 - k * 3); ctx.stroke(); }
			[[-4, -6], [3, -1], [-1, 5], [5, 9]].forEach(([x, y]) => { ctx.beginPath(); ctx.arc(x * k, y * k, k * 1.3, 0, 7); ctx.fillStyle = `rgb(${REC})`; ctx.fill(); });
		}),
		(w, h) => {
			rr(w * 0.1, h * 0.14, w * 0.8, h * 0.68, 6); ctx.fillStyle = "#f4f6f8"; ctx.fill();
			ctx.fillStyle = "#dde2e8"; ctx.fillRect(w * 0.1, h * 0.14, w * 0.8, h * 0.08);
			font(Math.max(9, h * 0.075), 800);
			text("I follow product problems", w * 0.15, h * 0.38, "#111");
			text("all the way through the stack", w * 0.15, h * 0.5, "#111");
			const tw = ctx.measureText("all the way through the stack").width;
			ctx.beginPath(); ctx.arc(w * 0.15 + tw + h * 0.035, h * 0.52, h * 0.028, 0, 7); ctx.fillStyle = "#2b6cff"; ctx.fill();
		},
		(w, h) => {
			rr(w * 0.12, h * 0.14, w * 0.76, h * 0.68, 6); ctx.fillStyle = "#0b0c0e"; ctx.fill();
			font(Math.max(9, h * 0.065), 500, "mono");
			text("$ npx ghosttime", w * 0.17, h * 0.26, "#b9f2c9");
			const r = seeded(3);
			for (let y = 0; y < 7; y++) for (let x = 0; x < 16; x++) {
				const d = Math.hypot(x - 7.5, (y - 3) * 1.8);
				if (d < 6 && r() > 0.25) { ctx.fillStyle = `rgba(${WHITE},${0.9 - d * 0.1})`; ctx.fillRect(w * 0.3 + x * w * 0.026, h * 0.36 + y * h * 0.05, w * 0.02, h * 0.035); }
			}
		},
		(w, h) => miniPhone(w, h, () => {
			ctx.fillStyle = "#0e1116"; ctx.fillRect(-k * 11, -k * 23, k * 22, k * 46);
			const cols = ["#3d5a80", "#98c1d9", "#e0fbfc", "#ee6c4d", "#5c6b73", "#9db4c0"];
			for (let i = 0; i < 9; i++) {
				const x = -k * 9.6 + (i % 3) * k * 6.6, y = -k * 18 + Math.floor(i / 3) * k * 6.6;
				ctx.fillStyle = cols[i % 6]; ctx.fillRect(x, y, k * 6, k * 6);
				if (i < 6) { ctx.beginPath(); ctx.arc(x + k * 4.8, y + k * 4.8, k * 1, 0, 7); ctx.fillStyle = "#2fb8a6"; ctx.fill(); }
			}
			font(k * 1.8, 600); text("6 of 9 delivered", -k * 9.6, k * 5, "#c6ced8");
		}),
		(w, h) => {
			rr(w * 0.08, h * 0.2, w * 0.5, h * 0.36, 4); ctx.fillStyle = "#18202b"; ctx.fill();
			ctx.fillStyle = "#0a0b0d"; ctx.fillRect(w * 0.04, h * 0.56, w * 0.58, h * 0.04);
			rr(w * 0.7, h * 0.18, w * 0.2, h * 0.5, 6); ctx.fillStyle = "#18202b"; ctx.fill();
			ctx.strokeStyle = "#2a3340"; ctx.lineWidth = 2; ctx.stroke();
			ctx.fillStyle = "rgba(207,227,255,.25)"; ctx.fillRect(w * 0.12, h * 0.25, w * 0.42, h * 0.04); ctx.fillRect(w * 0.73, h * 0.25, w * 0.14, h * 0.04);
			ctx.strokeStyle = `rgba(${REC},.9)`; ctx.lineWidth = 1.5; ctx.setLineDash([4, 4]);
			ctx.beginPath(); ctx.moveTo(w * 0.6, h * 0.42); ctx.lineTo(w * 0.7, h * 0.42); ctx.stroke(); ctx.setLineDash([]);
			font(Math.max(9, h * 0.06), 500, "mono"); text("H.264 over USB", w * 0.08, h * 0.72, `rgb(${COOL})`, 0.8);
		}
	];

	const capsLayer = $("captions");
	const caps = [];
	scenes.forEach((s, si) => {
		for (const c of s.caps) {
			const el = document.createElement("p");
			el.className = `cap ${c.cls}`;
			el.innerHTML = c.html;
			el.style.visibility = "hidden";
			capsLayer.append(el);
			caps.push({ el, si, a: c.a, b: c.b, o: -1, count: el.querySelector("[data-count]") });
		}
	});

	const strip = $("strip");
	const frames = D.projects.map((pr, i) => {
		const li = document.createElement("li");
		const b = document.createElement("button");
		b.type = "button";
		b.className = `frame${pr.side ? " side" : ""}`;
		b.innerHTML = `<canvas aria-hidden="true"></canvas><span class="n">${pr.side ? "Side reel" : `Shot ${i + 1}`} · ${pr.year}</span><span class="t"><h3></h3><p></p></span>`;
		b.querySelector("h3").textContent = pr.title;
		b.querySelector("p").textContent = pr.summary;
		b.addEventListener("click", () => openShot(pr));
		li.append(b);
		strip.append(li);
		return b;
	});
	const drawThumbs = () => {
		thumbsDrawn = true;
		const saveK = k;
		frames.forEach((f, i) => {
			const c = f.querySelector("canvas");
			const w = c.clientWidth, h = c.clientHeight;
			if (!w || !h) { thumbsDrawn = false; return; }
			c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
			ctx = c.getContext("2d");
			ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
			ctx.clearRect(0, 0, w, h);
			glow(w * 0.5, h * 0.45, Math.max(w, h) * 0.6, COOL, 0.12);
			thumbArt[i](w, h);
			k = saveK;
		});
		ctx = main;
	};
	let stripTouched = false;
	for (const ev of ["pointerdown", "wheel", "focusin", "touchstart"]) strip.addEventListener(ev, () => { stripTouched = true; }, { passive: true });
	const stepStrip = (dir) => {
		stripTouched = true;
		const fw = frames[0].getBoundingClientRect().width + 10;
		strip.scrollBy({ left: dir * fw, behavior: still ? "auto" : "smooth" });
	};
	$("stripPrev").addEventListener("click", () => stepStrip(-1));
	$("stripNext").addEventListener("click", () => stepStrip(1));
	strip.addEventListener("keydown", (e) => {
		if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
		e.preventDefault();
		e.stopPropagation();
		const i = frames.indexOf(document.activeElement);
		const next = frames[cl(i + (e.key === "ArrowRight" ? 1 : -1), 0, frames.length - 1)];
		next.focus({ preventScroll: true });
		strip.scrollTo({ left: next.offsetLeft - strip.offsetLeft - innerWidth * 0.07, behavior: still ? "auto" : "smooth" });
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
		$("shotList").replaceChildren(...[...pr.list, pr.tags].map((t) => { const li = document.createElement("li"); li.textContent = t; return li; }));
		$("shotLinks").replaceChildren(...(pr.links || []).map(([label, href]) => { const a = document.createElement("a"); a.href = href; a.textContent = `${label} ↗`; a.rel = "noopener"; a.target = "_blank"; return a; }));
		shot.showModal();
	};
	shot.addEventListener("close", () => shotFrom?.focus());
	shot.addEventListener("click", (e) => { if (e.target === shot) shot.close(); });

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
	end.innerHTML = `<h2>Sohel Islam Imran<span class="wisp" aria-hidden="true"></span></h2><p>Lead Full Stack Engineer in Dhaka. I follow product problems all the way through the stack. Open to thoughtful collaborations; I usually reply within two working days.</p><div class="mail"><a></a><button type="button">Copy email</button></div><div class="links"></div>`;
	const mail = end.querySelector(".mail a");
	mail.href = `mailto:${D.email}`; mail.textContent = D.email;
	const copy = end.querySelector(".mail button");
	copy.addEventListener("click", async () => {
		try { await navigator.clipboard.writeText(D.email); copy.textContent = "Copied"; }
		catch { copy.textContent = "Select the address to copy"; }
		setTimeout(() => { copy.textContent = "Copy email"; }, 2400);
	});
	end.querySelector(".links").append(...D.links.map(([label, href]) => { const a = document.createElement("a"); a.href = href; a.textContent = label; a.rel = "noopener"; a.target = "_blank"; return a; }));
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
	const restPoint = (s) => s.start + s.len * (s.id === "credits" ? 0.85 : s.id === "reel" ? 0.4 : 0.5);
	const cut = (dir) => {
		const i = sceneAt(shown + 0.01);
		stop();
		flash = performance.now();
		toTime(restPoint(scenes[cl(i + dir, 0, scenes.length - 1)]));
	};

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

	const cc = $("cc");
	const note = $("commentary");
	let commentary = false, lastScene = -1;
	const setCommentary = (on) => {
		commentary = on;
		cc.setAttribute("aria-pressed", String(on));
		note.hidden = !on;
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
		const inHud = (hud.contains(el) || strip.contains(el)) && !(key === " " || key === "enter" || (strip.contains(el) && key.startsWith("arrow")));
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
	});

	stage.addEventListener("pointermove", (e) => { pointer = [(e.clientX / W) * 2 - 1, (e.clientY / H) * 2 - 1]; });
	const sendRule = () => { if (scenes[sceneAt(shown)].id === "stack") { beams.push(performance.now()); dirty = true; } };
	canvas.addEventListener("click", sendRule);
	const ruleBtn = $("rule");
	ruleBtn.addEventListener("click", sendRule);

	if (touch) hint.textContent = "Swipe up to roll film · ▶ to play";
	addEventListener("scroll", () => { dirty = true; if (scrollY > 40) hideHint(); }, { passive: true });

	const clock = $("clock");
	const dhaka = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Dhaka", hour: "numeric", minute: "2-digit" });
	const tick = () => { clock.textContent = `Dhaka, now ${dhaka.format(new Date())}`; };
	tick();
	setInterval(tick, 15000);

	const jumpHash = () => {
		const s = scenes.find((x) => x.id === location.hash.slice(1));
		if (s) toTime(restPoint(s));
	};

	const tc = $("tc");
	const fill = $("fill");
	const slate = $("slate");
	const stripWrap = $("strip-wrap");
	const pad = (n) => String(Math.floor(n)).padStart(2, "0");
	let last = performance.now(), lastPct = -1, odd = false;
	reduceQuery.addEventListener("change", () => { still = reduceQuery.matches; dirty = true; });

	const frame = (now) => {
		requestAnimationFrame(frame);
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
		shown = still || playing ? tgt : mix(shown, tgt, 1 - Math.exp(-dt * 9));
		const easing = Math.abs(shown - tgt) > 0.0005;
		if (!easing) shown = tgt;
		const t = Math.min(shown, total - 0.0001);
		const si = sceneAt(t);
		const s = scenes[si];
		const p = (t - s.start) / s.len;
		const flashing = flash > 0 && now - flash < 280;
		const live = (!still && animated.has(s.id)) || beams.length > 0;
		odd = !odd;
		if (!(dirty || easing || playing || flashing || (live && (odd || beams.length > 0)))) return;
		dirty = false;

		ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		ctx.globalAlpha = 1;
		ctx.fillStyle = "#040506";
		ctx.fillRect(0, 0, W, H);
		draws[s.id](p, now);
		let dip = still ? 0 : 1 - Math.min(sm(0, 0.045, p), 1 - sm(0.955, 1, p));
		if (si === 0 && p < 0.05) dip = 0;
		if (flashing) dip = Math.max(dip, 1 - (now - flash) / 280);
		if (dip > 0) { ctx.fillStyle = `rgba(4,5,6,${dip})`; ctx.fillRect(0, 0, W, H); }
		ctx.setTransform(1, 0, 0, 1, 0, 0);
		ctx.drawImage(vignette, 0, 0);

		for (const c of caps) {
			let o = 0;
			if (c.si === si) {
				const fade = still ? 0.001 : 0.05;
				o = sm(c.a, c.a + fade, p) * (1 - sm(c.b - fade, c.b, p));
			}
			if (c.count && c.si === si && o > 0) {
				c.count.textContent = Math.round(+c.count.dataset.count * eo(sm(c.a + 0.02, c.a + 0.3, p))).toLocaleString("en-US");
			}
			if (Math.abs(o - c.o) < 0.004) continue;
			c.o = o;
			c.el.style.visibility = o > 0 ? "visible" : "hidden";
			c.el.style.opacity = o.toFixed(3);
			c.el.style.translate = `0 ${((1 - o) * 14).toFixed(1)}px`;
			c.el.style.filter = o > 0.02 && o < 0.98 && !still ? `blur(${((1 - o) * 6).toFixed(1)}px)` : "none";
		}

		const isReel = s.id === "reel";
		const ra = isReel ? sm(0.03, 0.1, p) * (1 - sm(0.9, 0.97, p)) : 0;
		stripWrap.classList.toggle("on", ra > 0.02);
		stripWrap.style.opacity = ra.toFixed(3);
		if (isReel) {
			if (!thumbsDrawn) drawThumbs();
			frames.forEach((f, i) => f.classList.toggle("lit", p > 0.08 + i * 0.045));
			if (!stripTouched) strip.scrollLeft = sm(0.25, 0.85, p) * (strip.scrollWidth - strip.clientWidth);
		}
		ruleBtn.hidden = !(s.id === "stack" && p > 0.8);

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

		if (si !== lastScene) {
			lastScene = si;
			slate.textContent = s.slate;
			if (location.hash.slice(1) !== s.id && (si > 0 || location.hash)) { try { history.replaceState(null, "", `#${s.id}`); } catch {} }
			markEls.forEach((m, i) => m.classList.toggle("on", i === si));
			if (commentary) { note.innerHTML = `<b>Director's commentary · ${s.mark}</b>`; note.append(s.note); }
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
	makeGrain();
	addEventListener("hashchange", jumpHash);
	jumpHash();
	shown = target();
	document.fonts?.ready.then(() => { dirty = true; thumbsDrawn = false; });
	requestAnimationFrame(frame);
	window.screenlight = { seek: (t) => toTime(t), total, scenes: scenes.map((s) => ({ id: s.id, start: s.start, len: s.len })) };
}
