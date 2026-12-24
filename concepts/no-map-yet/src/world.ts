import * as THREE from "three";
import { Sound } from "./audio";
import { places, trailOrder, type Place } from "./content";
import { createLamp, createLandmarks, createSky, showMarkers, type Landmark } from "./landmarks";
import { app, byId, saved, setPage, storeKey, type Saved, ui } from "./shell";
import { reducedMotion } from "./shared";
import { Survey, snapshotSize } from "./survey";
import { bounds, createSea, createTerrain, createWater, height, terrainUniforms, world } from "./terrain";
import { Trail } from "./trail";
import { el, markLegend, showPanel } from "./ui";

THREE.ColorManagement.enabled = false;

export function start() {
	const coarse = matchMedia("(pointer: coarse)").matches;
	const motionQuery = matchMedia("(prefers-reduced-motion: reduce)");
	let reduce = reducedMotion();
	motionQuery.addEventListener("change", () => (reduce = motionQuery.matches));
	const still = () => reduce;

	const canvas = el("canvas", { class: "world", "aria-hidden": "true" });
	app.prepend(canvas);
	const renderer = new THREE.WebGLRenderer({ canvas, antialias: !coarse, powerPreference: "high-performance" });
	renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
	const maxPixel = Math.min(devicePixelRatio, coarse ? 1.5 : 2);
	let pixel = maxPixel;
	renderer.setPixelRatio(pixel);
	const scene = new THREE.Scene();
	const camera = new THREE.PerspectiveCamera(50, 1, 0.3, 4000);
	scene.add(new THREE.AmbientLight(0x6a7a90, 0.35));
	const lampLight = new THREE.PointLight(0xbfe3ff, 30, 28, 1.6);
	scene.add(lampLight);

	const survey = new Survey(renderer);
	terrainUniforms.uSurvey.value = survey.target.texture;
	scene.add(createTerrain(), createWater(), createSea());
	createSky(scene);
	const marks = createLandmarks(scene, still);
	const marksById = new Map(marks.list.map((l) => [l.place.id, l]));
	const lamp = createLamp(scene);
	const sound = new Sound();

	const found = new Set<string>(saved.found?.filter((id) => byId.has(id)) ?? []);
	for (const l of marks.list)
		if (found.has(l.place.id)) {
			l.discovered = true;
			l.revealAt = -100;
		}
	let lastMask = saved.mask ?? "";
	if (lastMask) survey.restore(lastMask);
	const trail = new Trail();
	scene.add(trail.mesh);
	if (saved.trail) trail.restore(saved.trail);

	type Target = { x: number; z: number; fast: boolean; follow?: boolean; place?: string; view?: number; byKey?: boolean; until?: number };
	const me = {
		x: saved.x ?? 0,
		z: saved.z ?? 6,
		vx: 0,
		vz: 0,
		target: null as Target | null,
		yaw: saved.yaw ?? 0,
		yawTarget: saved.yaw ?? 0,
	};
	const keys = new Set<string>();
	let begun = false;
	let atlas = 0;
	let atlasOn = false;
	let dawn = trailOrder.filter((id) => found.has(id)).length / trailOrder.length;
	let here: Landmark | null = null;
	let dismissed: string | null = null;
	let pinned: string | null = null;
	let focusNote = false;
	let dirty = false;
	let trailT = 0;
	let lastPaint = { x: Infinity, z: Infinity };
	let userTurned = 0;
	let paintedSinceRender = true;
	let forceRender = true;
	const placed: { l: number; r: number; t: number; b: number }[] = [];
	const labelSizes = new Map<string, { w: number; h: number }>();
	let cartoucheBox: { l: number; r: number; t: number; b: number } | null = null;
	let moves = 0;
	let viewShift = 0;
	let finaleAt = -1;
	let finaleShown = trailOrder.every((id) => found.has(id));
	let lost = false;
	let soundWanted = false;
	let resetArmed = 0;

	const trailCurve = new THREE.CatmullRomCurve3(
		trailOrder.map((id) => {
			const p = byId.get(id)!;
			return new THREE.Vector3(p.x + p.stand[0], 0, p.z + p.stand[1]);
		}),
		false,
		"centripetal",
	);
	const trailSamples = trailCurve.getSpacedPoints(400);

	const labelNodes = new Map<string, HTMLElement>();
	for (const m of marks.markers) {
		const node = el("span", { class: m.minor ? "label minor" : "label" }, m.text);
		ui.labels.append(node);
		labelNodes.set(m.id, node);
	}

	function resize() {
		forceRender = true;
		cartoucheBox = null;
		labelSizes.clear();
		const w = innerWidth;
		const h = innerHeight;
		renderer.setSize(w, h, false);
		camera.aspect = w / h;
		camera.fov = w < h ? 62 : 50;
		camera.updateProjectionMatrix();
		terrainUniforms.uRes.value.set(w * pixel, h * pixel);
		terrainUniforms.uPixel.value = pixel;
	}
	resize();
	addEventListener("resize", resize);

	const announce = (text: string) => {
		ui.live.textContent = "";
		requestAnimationFrame(() => (ui.live.textContent = text));
	};

	let toastTimer = 0;
	function toast(text: string) {
		ui.toast.textContent = text;
		ui.toast.hidden = false;
		ui.toast.classList.remove("show");
		void ui.toast.offsetWidth;
		ui.toast.classList.add("show");
		clearTimeout(toastTimer);
		toastTimer = window.setTimeout(() => (ui.toast.hidden = true), 4200);
	}

	function persist() {
		try {
			lastMask = survey.serialize();
			const data: Saved = { mask: lastMask, trail: trail.serialize(), found: [...found], x: me.x, z: me.z, yaw: me.yaw, at: new Date().toISOString() };
			localStorage.setItem(storeKey, JSON.stringify(data));
		} catch {}
		dirty = false;
	}

	let reading = false;
	function save() {
		if (lost || reading) return;
		reading = true;
		survey
			.readAsync()
			.then(persist)
			.catch(() => {})
			.finally(() => (reading = false));
	}

	function stand(p: Place) {
		return { x: p.x + p.stand[0], z: p.z + p.stand[1] };
	}

	function travel(id: string, byKey = false) {
		const p = byId.get(id);
		if (!p) return;
		if (atlasOn) setAtlas(false);
		if (!ui.finale.hidden || finaleAt > 0) {
			ui.finale.hidden = true;
			finaleAt = -1;
		}
		dismissed = here && here.place.id !== p.id ? here.place.id : null;
		pinned = null;
		focusNote = byKey;
		const a = stand(p);
		if (still()) {
			me.x = a.x;
			me.z = a.z;
			me.vx = me.vz = 0;
			me.target = null;
			me.yaw = me.yawTarget = p.view;
			paint(true);
		} else {
			const d = Math.hypot(a.x - me.x, a.z - me.z);
			const seconds = d > 24 ? 5 : d / 10 + 3;
			me.target = { ...a, fast: d > 24, place: p.id, view: p.view, byKey, until: performance.now() + seconds * 1500 };
		}
		moves++;
		announce(`Travelling to ${p.name}.`);
	}

	function nextUncharted() {
		const order = places.map((p) => p.id);
		const current = here ? order.indexOf(here.place.id) : -1;
		return order.find((id, i) => i > current && !found.has(id)) ?? order.find((id) => !found.has(id)) ?? null;
	}

	function nextPlace(byKey = false) {
		const order = places.map((p) => p.id);
		const current = here ? order.indexOf(here.place.id) : -1;
		travel(nextUncharted() ?? order[(current + 1) % order.length]!, byKey);
	}

	let guided = false;
	let idleAt = -1;
	function setGuided(on: boolean, say = false) {
		guided = on;
		idleAt = -1;
		for (const b of document.querySelectorAll("[data-guide]")) b.setAttribute("aria-pressed", String(on));
		if (say) announce(on ? "Guided walk on. Any move of yours takes over." : "Guided walk off.");
		if (on && !here && !me.target) nextPlace(false);
	}
	function takeOver() {
		if (guided) setGuided(false);
	}

	function setAtlas(on: boolean) {
		atlasOn = on;
		document.body.classList.toggle("atlas-on", on);
		ui.header.querySelector("[data-atlas]")!.setAttribute("aria-pressed", String(on));
		announce(on ? `Atlas view. ${found.size} of ${places.length} places charted.` : "Back on the ground.");
		if (on) {
			const date = new Date().toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" });
			ui.cartouche.querySelector(".c-meta")!.textContent =
				`Drawn by you, ${date} \u00b7 ${found.size} of ${places.length} places \u00b7 ${Math.round(survey.fraction * 100)}% of the land`;
			save();
		}
	}

	function setSound(on: boolean) {
		soundWanted = on;
		sound.set(on);
		for (const b of document.querySelectorAll("[data-sound]")) b.setAttribute("aria-pressed", String(on));
	}

	function paint(force = false) {
		const gap = Math.hypot(me.x - lastPaint.x, me.z - lastPaint.z);
		if (!force && gap < 0.6) return;
		paintedSinceRender = true;
		if (Number.isFinite(gap) && gap > 0.8 && gap < 30) {
			const steps = Math.ceil(gap / 0.7);
			for (let i = 1; i < steps; i++) {
				const u = i / steps;
				survey.paint(lastPaint.x + (me.x - lastPaint.x) * u, lastPaint.z + (me.z - lastPaint.z) * u, 17, begun);
			}
		}
		survey.paint(me.x, me.z, 17, begun);
		if (begun) trail.add(me.x, me.z);
		lastPaint = { x: me.x, z: me.z };
		dirty = true;
	}

	function discover(l: Landmark) {
		l.discovered = true;
		found.add(l.place.id);
		const index = places.indexOf(l.place);
		terrainUniforms.uPulse.value.set(l.place.x, l.place.z, terrainUniforms.uTime.value, 1);
		survey.paint(l.place.x, l.place.z, l.place.radius * 2.2, false);
		sound.chime(index);
		const count = found.size;
		const total = places.length;
		if (count < total) toast(`Charted: ${l.place.name} \u00b7 ${count} of ${total}`);
		if (trailOrder.every((id) => found.has(id)) && !finaleShown) {
			finaleShown = true;
			finaleAt = terrainUniforms.uTime.value + 3.2;
		}
		save();
	}

	function closeFinale() {
		ui.finale.hidden = true;
		finaleAt = -1;
		(ui.legend.querySelector("[aria-current]") as HTMLElement | null)?.focus({ preventScroll: true });
	}

	const ray = new THREE.Raycaster();
	const ndc = new THREE.Vector2();
	function groundAt(clientX: number, clientY: number) {
		ndc.set((clientX / innerWidth) * 2 - 1, -(clientY / innerHeight) * 2 + 1);
		ray.setFromCamera(ndc, camera);
		const o = ray.ray.origin;
		const d = ray.ray.direction;
		let prev = 0;
		for (let t = 1; t < 1200; t += Math.max(0.5, t * 0.02)) {
			if (o.y + d.y * t < height(o.x + d.x * t, o.z + d.z * t)) {
				let lo = prev;
				let hi = t;
				for (let i = 0; i < 12; i++) {
					const mid = (lo + hi) / 2;
					if (o.y + d.y * mid < height(o.x + d.x * mid, o.z + d.z * mid)) hi = mid;
					else lo = mid;
				}
				return { x: o.x + d.x * hi, z: o.z + d.z * hi };
			}
			prev = t;
		}
		return null;
	}

	const clampX = (x: number) => Math.min(bounds.maxX, Math.max(bounds.minX, x));
	const clampZ = (z: number) => Math.min(bounds.maxZ, Math.max(bounds.minZ, z));

	function walkTo(x: number, z: number) {
		if (atlasOn) setAtlas(false);
		x = clampX(x);
		z = clampZ(z);
		if (still()) {
			me.x = x;
			me.z = z;
			paint(true);
		} else me.target = { x, z, fast: Math.hypot(x - me.x, z - me.z) > 40 };
		takeOver();
		moves++;
		dismissed = null;
		pinned = null;
	}

	let drag: { x: number; y: number; id: number; moved: boolean } | null = null;
	canvas.addEventListener("pointerdown", (e) => {
		if (!begun) return;
		drag = { x: e.clientX, y: e.clientY, id: e.pointerId, moved: false };
		canvas.setPointerCapture(e.pointerId);
	});
	canvas.addEventListener("pointermove", (e) => {
		if (!drag || drag.id !== e.pointerId) return;
		const dx = e.clientX - drag.x;
		if (!drag.moved && Math.hypot(dx, e.clientY - drag.y) > 7) drag.moved = true;
		if (drag.moved && !atlasOn) {
			takeOver();
			me.yawTarget -= dx * 0.006;
			me.yaw = me.yawTarget;
			userTurned = performance.now();
			drag.x = e.clientX;
			drag.y = e.clientY;
		}
	});
	canvas.addEventListener("pointerup", (e) => {
		if (!drag || drag.id !== e.pointerId) return;
		if (!drag.moved) {
			const hit = groundAt(e.clientX, e.clientY);
			if (hit) walkTo(hit.x, hit.z);
		}
		drag = null;
	});
	canvas.addEventListener("pointercancel", () => (drag = null));
	canvas.addEventListener(
		"wheel",
		(e) => {
			if (!begun || atlasOn) return;
			e.preventDefault();
			const scale = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 800 : 1;
			const delta = (Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX) * scale;
			if (!me.target?.follow) {
				let best = 0;
				let bestD = Infinity;
				trailSamples.forEach((s, i) => {
					const d = Math.hypot(s.x - me.x, s.z - me.z);
					if (d < bestD) {
						bestD = d;
						best = i / (trailSamples.length - 1);
					}
				});
				trailT = best;
			}
			trailT = Math.min(1, Math.max(0, trailT + delta / 1500));
			const p = trailCurve.getPointAt(trailT);
			me.target = { x: p.x, z: p.z, fast: false, follow: true };
			takeOver();
			moves++;
			pinned = null;
		},
		{ passive: false },
	);

	addEventListener("keydown", (e) => {
		if (!begun || document.documentElement.classList.contains("page-mode")) return;
		const target = e.target as HTMLElement;
		if (target.closest("input,textarea")) return;
		if (e.metaKey || e.ctrlKey || e.altKey) return;
		const k = e.key.toLowerCase();
		const onControl = !!target.closest(".legend-list,.panel-body");
		if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright", "q", "e"].includes(k)) {
			if (onControl && k.startsWith("arrow")) return;
			keys.add(k);
			takeOver();
			focusNote = false;
			me.target = null;
			moves++;
			pinned = null;
			if (k.startsWith("arrow")) e.preventDefault();
		}
		if (e.metaKey || e.ctrlKey || e.altKey) return;
		if (k === "m") setAtlas(!atlasOn);
		if (k === "n") {
			takeOver();
			nextPlace(true);
		}
		if (k === "escape") {
			if (ui.legendList.contains(target)) {
				setPlaces(false);
				ui.legend.querySelector<HTMLElement>(".places-toggle")!.focus();
			} else if (!ui.finale.hidden) closeFinale();
			else if (atlasOn) setAtlas(false);
			else if (!ui.panel.hidden) closePanel();
		}
		const p = places.find((q) => q.key === e.key);
		if (p) {
			takeOver();
			travel(p.id, true);
		}
	});
	addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));
	addEventListener("blur", () => keys.clear());

	function closePanel() {
		const hadFocus = ui.panel.contains(document.activeElement);
		const fromContact = pinned === "edge";
		dismissed = ui.panel.dataset.place ?? null;
		pinned = null;
		showPanel(ui, null);
		if (hadFocus) {
			const current = ui.legend.querySelector<HTMLElement>("[aria-current]");
			const toggle = ui.legend.querySelector<HTMLElement>(".places-toggle")!;
			const contact = ui.header.querySelector<HTMLElement>("[data-contact]")!;
			(fromContact ? contact : current && !ui.legendList.hidden ? current : toggle).focus({ preventScroll: true });
		}
	}

	function setPlaces(open: boolean) {
		ui.legendList.hidden = !open;
		ui.legend.querySelector(".places-toggle")!.setAttribute("aria-expanded", String(open));
		ui.legend.classList.toggle("open", open);
	}

	document.addEventListener("focusout", (e) => {
		const left = e.target as HTMLElement;
		if (e.relatedTarget) return;
		setTimeout(() => {
			if (document.activeElement !== document.body || !begun) return;
			if (document.documentElement.classList.contains("page-mode")) return;
			if (left.isConnected && !left.closest("[hidden]")) return;
			const fallback =
				(!ui.panel.hidden && ui.panel.querySelector<HTMLElement>(".title")) ||
				ui.legend.querySelector<HTMLElement>("[aria-current]") ||
				ui.legend.querySelector<HTMLElement>(".places-toggle");
			fallback?.focus({ preventScroll: true });
		});
	});

	app.addEventListener("click", (e) => {
		const t = e.target as HTMLElement;
		const go = t.closest<HTMLElement>("[data-go]");
		if (go) {
			takeOver();
			travel(go.dataset.go!, e.detail === 0);
			if (coarse) setPlaces(false);
		}
		if (t.closest(".places-toggle")) setPlaces(ui.legendList.hidden);
		if (t.closest("[data-next]")) {
			takeOver();
			nextPlace(e.detail === 0);
		}
		if (t.closest("[data-guide]")) setGuided(!guided, true);
		if (t.closest("[data-atlas]")) setAtlas(!atlasOn);
		if (t.closest("[data-sound]")) setSound(!sound.on);
		if (t.closest("[data-page]")) {
			setPage(true);
			const at = here && begun ? ui.page.querySelector<HTMLElement>(`#page-${here.place.id} .title`) : null;
			if (at) {
				at.setAttribute("tabindex", "-1");
				at.scrollIntoView({ block: "start" });
				at.focus({ preventScroll: true });
			}
		}
		if (t.closest("[data-contact]")) {
			pinned = "edge";
			dismissed = null;
			showPanel(ui, byId.get("edge")!);
			ui.panel.classList.add("open");
			ui.panel.querySelector<HTMLElement>(".title")?.focus({ preventScroll: true });
		}
		if (t.closest("[data-expand]")) {
			const open = !ui.panel.classList.contains("open");
			ui.panel.classList.toggle("open", open);
			const toggle = t.closest("[data-expand]")!;
			toggle.setAttribute("aria-expanded", String(open));
			toggle.textContent = open ? "Show less" : "Read the note";
		}
		if (t.closest("[data-world]")) {
			setPage(false);
			if (!begun) ui.intro.hidden = false;
			(begun ? ui.header.querySelector<HTMLElement>("[data-page]") : ui.intro.querySelector<HTMLElement>("[data-begin]"))?.focus();
		}
		if (t.closest("[data-close]")) closePanel();
		if (t.closest("[data-finale-close]")) closeFinale();
		const copy = t.closest<HTMLElement>("[data-copy]");
		if (copy)
			navigator.clipboard
				.writeText(copy.dataset.copy!)
				.then(() => {
					copy.textContent = "Copied";
					announce("Address copied.");
					setTimeout(() => (copy.textContent = "Copy address"), 2500);
				})
				.catch(() => {
					toast(copy.dataset.copy!);
					announce(`Email address: ${copy.dataset.copy}`);
				});
		const reset = t.closest<HTMLElement>("[data-reset]");
		if (reset) {
			if (performance.now() - resetArmed > 4000) {
				resetArmed = performance.now();
				reset.textContent = "Press again to erase";
				setTimeout(() => (reset.textContent = "Erase my map"), 4000);
				return;
			}
			resetArmed = 0;
			reset.textContent = "Erase my map";
			survey.clear();
			trail.clear();
			found.clear();
			lastMask = "";
			for (const l of marks.list) {
				l.discovered = false;
				l.revealAt = -1;
				markLegend(ui, l.place.id, "unknown");
			}
			me.x = 0;
			me.z = byId.get("origin")!.radius + 2;
			me.vx = me.vz = 0;
			me.yaw = me.yawTarget = 0;
			me.target = null;
			here = null;
			pinned = null;
			dismissed = null;
			focusNote = false;
			finaleShown = false;
			finaleAt = -1;
			ui.finale.hidden = true;
			history.replaceState(null, "", location.pathname + location.search);
			dawn = 0;
			try {
				localStorage.removeItem(storeKey);
			} catch {}
			toast("Your map is erased. Back to the origin.");
			announce("Your map is erased. You are back at the origin.");
		}
		const begin = t.closest<HTMLElement>("[data-begin]");
		if (begin) {
			begun = true;
			document.body.dataset.begun = "1";
			showMarkers(true);
			if (!still()) guided = true;
			for (const b of document.querySelectorAll("[data-guide]")) b.setAttribute("aria-pressed", String(guided));
			ui.intro.classList.add("leaving");
			setTimeout(() => (ui.intro.hidden = true), still() ? 0 : 900);
			document.body.classList.add("begun");
			for (const n of [ui.header, ui.legend, ui.panel, ui.finale]) n.removeAttribute("inert");
			ui.hint.hidden = false;
			setSound(begin.dataset.begin === "sound");
			paint(true);
			const hash = location.hash.slice(1);
			if (byId.has(hash)) travel(hash);
			ui.legend.querySelector<HTMLElement>(".places-toggle")!.focus({ preventScroll: true });
			setPlaces(false);
		}
	});

	const mini = ui.legend.querySelector<HTMLCanvasElement>("canvas.mini")!;
	const miniCtx = mini.getContext("2d")!;
	const maskCanvas = document.createElement("canvas");
	maskCanvas.width = maskCanvas.height = snapshotSize;
	const maskCtx = maskCanvas.getContext("2d")!;
	const maskImage = maskCtx.createImageData(snapshotSize, snapshotSize);
	mini.addEventListener("click", (e) => {
		const r = mini.getBoundingClientRect();
		walkTo(world.minX + ((e.clientX - r.left) / r.width) * world.sizeX, world.minZ + ((e.clientY - r.top) / r.height) * world.sizeZ);
	});

	function drawMask() {
		const s = survey.snapshot;
		const d = maskImage.data;
		for (let k = 0; k < snapshotSize * snapshotSize; k++) {
			const r = s[k * 4]!;
			const trail = s[k * 4 + 1]! > 70;
			d[k * 4] = trail ? 255 : 210;
			d[k * 4 + 1] = trail ? 92 : 228;
			d[k * 4 + 2] = trail ? 64 : 220;
			d[k * 4 + 3] = trail ? 235 : r > 110 ? 70 : r * 0.25;
		}
		maskCtx.putImageData(maskImage, 0, 0);
	}

	function drawMini() {
		const w = mini.width;
		const h = mini.height;
		miniCtx.clearRect(0, 0, w, h);
		miniCtx.drawImage(maskCanvas, 0, 0, w, h);
		const sx = (x: number) => ((x - world.minX) / world.sizeX) * w;
		const sz = (z: number) => ((z - world.minZ) / world.sizeZ) * h;
		miniCtx.font = "600 10px Geist, system-ui, sans-serif";
		miniCtx.textAlign = "center";
		miniCtx.textBaseline = "middle";
		for (const p of places) {
			const known = found.has(p.id);
			miniCtx.beginPath();
			miniCtx.arc(sx(p.x), sz(p.z), known ? 7 : 3, 0, Math.PI * 2);
			miniCtx.fillStyle = known ? "#d4ebe4" : "#ff5a3d";
			miniCtx.fill();
			if (known) {
				miniCtx.fillStyle = "#07090d";
				miniCtx.fillText(p.key, sx(p.x), sz(p.z) + 0.5);
			}
		}
		miniCtx.save();
		miniCtx.translate(sx(me.x), sz(me.z));
		miniCtx.rotate(-me.yaw);
		miniCtx.beginPath();
		miniCtx.moveTo(0, -9);
		miniCtx.lineTo(5, 4);
		miniCtx.lineTo(0, 1.5);
		miniCtx.lineTo(-5, 4);
		miniCtx.closePath();
		miniCtx.fillStyle = "#ffffff";
		miniCtx.fill();
		miniCtx.restore();
		ui.legend.querySelector(".surveyed strong")!.textContent = `${found.size} of ${places.length}`;
	}

	for (const id of found) markLegend(ui, id, "known");
	if (found.size || saved.mask) {
		const resume = ui.intro.querySelector<HTMLElement>(".intro-resume")!;
		resume.hidden = false;
		resume.textContent = `Welcome back. Your map is where you left it, with ${found.size} of ${places.length} places charted.`;
	}
	survey.read();
	drawMask();
	drawMini();

	let keptMask = "";
	canvas.addEventListener("webglcontextlost", (e) => {
		e.preventDefault();
		lost = true;
		keptMask = survey.fraction > 0 ? survey.serialize() : lastMask;
	});
	canvas.addEventListener("webglcontextrestored", () => {
		lost = false;
		forceRender = true;
		const mask = keptMask || lastMask;
		survey.clear();
		if (mask) survey.restore(mask);
	});

	const panelSize = { w: 0, h: 0 };
	let legendWidth = 0;
	const sizes = new ResizeObserver(() => {
		panelSize.w = ui.panel.offsetWidth;
		panelSize.h = ui.panel.offsetHeight;
		legendWidth = ui.legend.offsetWidth;
	});
	sizes.observe(ui.panel);
	sizes.observe(ui.legend);
	const camPos = new THREE.Vector3(0, 30, 60);
	const camLook = new THREE.Vector3(0, 0, -20);
	const wantPos = new THREE.Vector3();
	const wantLook = new THREE.Vector3();
	const atlasPos = new THREE.Vector3();
	const atlasLook = new THREE.Vector3(0, 0, -96);
	const finalePos = new THREE.Vector3();
	const lastCamPos = new THREE.Vector3();
	const lastCamQuat = new THREE.Quaternion();
	let idleFrames = 0;
	let lastShift = 0;
	const shotPos = new THREE.Vector3();
	const shotLook = new THREE.Vector3();
	let shotMix = 0;
	let framedAt = -1;
	let framedPlace: Landmark | null = null;
	const finaleLook = new THREE.Vector3();
	const project = new THREE.Vector3();
	const skyNight = new THREE.Color(0x0a1220);
	const skyDawn = new THREE.Color(0x6e5f73);
	const clock = new THREE.Timer();
	let frames = 0;
	let frameTime = 0;
	let warm = 0;
	let budget = 1 / 30;
	let slow = 0;
	let fast = 0;
	let beforeDrop = 0;
	let settled = false;
	let wasBright = false;
	let saveTimer = 0;
	let miniTimer = 0;
	let surveyTimer = 0;
	let begunAt = 0;
	let lastNext: string | null = "";

	function arrive(l: Landmark | null) {
		if (here) markLegend(ui, here.place.id, found.has(here.place.id) ? "known" : "unknown");
		here = l;
		if (!here) {
			dismissed = null;
			return;
		}
		if (!here.discovered) discover(here);
		markLegend(ui, here.place.id, "here");
		announce(`${here.place.name}. ${here.place.title}`);
		try {
			history.replaceState(null, "", `#${here.place.id}`);
		} catch {}
	}

	function step() {
		clock.update();
		const dt = Math.min(0.1, clock.getDelta());
		const t = clock.getElapsed();
		if (lost || document.documentElement.classList.contains("page-mode")) return;
		terrainUniforms.uTime.value = t;

		let ix = 0;
		let iz = 0;
		if (keys.has("w") || keys.has("arrowup")) iz += 1;
		if (keys.has("s") || keys.has("arrowdown")) iz -= 1;
		if (keys.has("d")) ix += 1;
		if (keys.has("a")) ix -= 1;
		const turning = keys.has("arrowleft") || keys.has("arrowright") || keys.has("q") || keys.has("e");
		if (keys.has("arrowleft") || keys.has("q")) me.yawTarget += dt * 1.6;
		if (keys.has("arrowright") || keys.has("e")) me.yawTarget -= dt * 1.6;
		if (turning) userTurned = performance.now();
		const fx = -Math.sin(me.yaw);
		const fz = -Math.cos(me.yaw);
		let dx = 0;
		let dz = 0;
		let speed = 9;
		if (ix || iz) {
			const len = Math.hypot(ix, iz);
			dx = (fx * iz - fz * ix) / len;
			dz = (fz * iz + fx * ix) / len;
		} else if (me.target) {
			if (me.target.until && performance.now() > me.target.until) {
				me.x = me.target.x;
				me.z = me.target.z;
				me.vx = me.vz = 0;
				paint(true);
			}
			const tx = me.target.x - me.x;
			const tz = me.target.z - me.z;
			const d = Math.hypot(tx, tz);
			if (d < 0.35) {
				if (me.target.view !== undefined) me.yawTarget = me.target.view;
				me.target = null;
			} else {
				const cruise = me.target.follow ? Math.min(45, d * 2.4) : me.target.fast ? Math.min(60, Math.max(14, d / 2.4)) : 10;
				speed = cruise * Math.min(1, d / (me.target.follow ? 1 : 6));
				dx = tx / d;
				dz = tz / d;
				if (performance.now() - userTurned > 2500 && d > 3 && !me.target.follow) {
					const goal = d < 10 && me.target.view !== undefined ? me.target.view : Math.atan2(-dx, -dz);
					let diff = goal - me.yawTarget;
					diff = Math.atan2(Math.sin(diff), Math.cos(diff));
					me.yawTarget += diff * Math.min(1, dt * 1.4);
				}
			}
		}
		const k = 1 - Math.exp(-dt * 7);
		me.vx += (dx * speed - me.vx) * k;
		me.vz += (dz * speed - me.vz) * k;
		me.x = clampX(me.x + me.vx * dt);
		me.z = clampZ(me.z + me.vz * dt);
		let yawDiff = me.yawTarget - me.yaw;
		yawDiff = Math.atan2(Math.sin(yawDiff), Math.cos(yawDiff));
		me.yaw += yawDiff * (1 - Math.exp(-dt * 5));
		me.yawTarget = me.yaw + Math.atan2(Math.sin(me.yawTarget - me.yaw), Math.cos(me.yawTarget - me.yaw));
		const moving = Math.hypot(me.vx, me.vz);
		if (begun) paint();
		if (begun && !begunAt) begunAt = t;
		if (begunAt && (moves >= 1 || t - begunAt > 10 || finaleShown)) ui.hint.classList.add("gone");

		const gy = height(me.x, me.z);
		const bob = still() ? 0 : Math.sin(t * 2.2) * 0.12;
		lamp.position.set(me.x, gy + 1.3 + bob, me.z);
		lampLight.position.copy(lamp.position);
		terrainUniforms.uLamp.value.copy(lamp.position);

		let nearest: Landmark | null = null;
		let nearestD = Infinity;
		const passing = me.target?.fast ? me.target.place : undefined;
		for (const l of marks.list) {
			if (passing !== undefined && l.place.id !== passing) continue;
			if (me.target?.fast && Math.hypot(me.target.x - me.x, me.target.z - me.z) > 3) continue;
			const d = Math.hypot(me.x - l.place.x, me.z - l.place.z);
			if (d < l.place.radius && d < nearestD) {
				nearest = l;
				nearestD = d;
			}
		}
		if (begun && nearest !== here && !(me.target?.fast && !nearest)) arrive(nearest);
		if (begun) {
			const shownId = pinned ?? (here && dismissed !== here.place.id && !atlasOn ? here.place.id : null);
			const hadFocus = ui.panel.contains(document.activeElement);
			const opened = showPanel(ui, shownId ? byId.get(shownId)! : null);
			if (opened && (focusNote || hadFocus)) ui.panel.querySelector<HTMLElement>(".title")?.focus({ preventScroll: true });
			if (opened) focusNote = false;
			const next = nextUncharted();
			if (next !== lastNext) {
				marks.setNext(next);
				lastNext = next;
			}
		}

		const target = trailOrder.filter((id) => found.has(id)).length / trailOrder.length;
		dawn += (target - dawn) * Math.min(1, dt * 0.3);
		const dawning = Math.abs(target - dawn) > 0.002;
		const bright = dawn > 0.45;
		if (bright !== wasBright) {
			wasBright = bright;
			document.body.classList.toggle("bright", bright);
		}
		terrainUniforms.uDawn.value = dawn;
		terrainUniforms.uSky.value.copy(skyNight).lerp(skyDawn, dawn * dawn);
		sound.frame(moving, dawn);

		if (finaleAt > 0 && t > finaleAt && ui.finale.hidden && !atlasOn) {
			ui.finale.hidden = false;
			pinned = null;
			if (here) dismissed = here.place.id;
			ui.finale.querySelector<HTMLElement>("h2")!.setAttribute("tabindex", "-1");
			ui.finale.querySelector<HTMLElement>("h2")!.focus({ preventScroll: true });
			announce("That\u2019s the map so far. The land past this beacon is still blank.");
		}
		const rise = finaleAt > 0 && !still() ? Math.min(1, Math.max(0, (t - finaleAt + 3.2) / 6)) : 0;

		atlas += ((atlasOn ? 1 : 0) - atlas) * (still() ? 1 : 1 - Math.exp(-dt * 2.2));
		terrainUniforms.uAtlas.value = atlas;
		trail.mesh.visible = atlas < 0.5;
		terrainUniforms.uClear.value = rise * rise * (3 - 2 * rise) * 0.75;
		const portrait = innerWidth < innerHeight;
		const dist = portrait ? 19 : 15;
		wantPos.set(me.x + Math.sin(me.yaw) * dist, gy + 8.5, me.z + Math.cos(me.yaw) * dist);
		wantPos.y = Math.max(wantPos.y, height(wantPos.x, wantPos.z) + 2.5);
		wantLook.set(me.x - Math.sin(me.yaw) * 7, gy + 1.6, me.z - Math.cos(me.yaw) * 7);
		if (!begun) {
			const a = t * 0.05;
			wantPos.set(Math.sin(a) * 26, 13 + height(0, 0), 12 + Math.cos(a) * 26);
			wantLook.set(0, height(0, 0) + 1.5, -8);
		}
		if (guided && begun && !atlasOn && ui.finale.hidden && !finaleShown && !ui.panel.classList.contains("open") && !me.target && moving < 0.4) {
			if (idleAt < 0) idleAt = t;
			const wait = here ? 12 : 2.5;
			if (t - idleAt > wait) {
				idleAt = -1;
				if (nextUncharted()) nextPlace(false);
				else setGuided(false);
			}
		} else idleAt = -1;
		const framed = !!here && begun && !atlasOn && rise === 0 && moving < 0.4 && !me.target && performance.now() - userTurned > 2500;
		if (framed && here !== framedPlace) {
			framedPlace = here;
			framedAt = t;
		}
		if (!framed) framedAt = -1;
		shotMix += ((framed && t - framedAt > 0.6 ? 1 : 0) - shotMix) * (still() ? 1 : Math.min(1, dt * 0.9));
		if (!framed && shotMix < 0.01) framedPlace = null;
		if (framedPlace && shotMix > 0.001) {
			const p = framedPlace.place;
			const shot = p.shot;
			const ax = p.x + shot.at[0];
			const az = p.z + shot.at[2];
			const ay = height(p.x, p.z) + shot.at[1];
			const dolly = still() || framedAt < 0 ? 1 : 1 - 0.09 * Math.min(1, Math.max(0, t - framedAt - 0.6) / 10);
			shotPos.set(ax + Math.sin(shot.yaw) * shot.dist * dolly, ay + shot.lift * dolly, az + Math.cos(shot.yaw) * shot.dist * dolly);
			shotPos.y = Math.max(shotPos.y, height(shotPos.x, shotPos.z) + 3);
			shotLook.set(ax, ay, az);
			const e = shotMix * shotMix * (3 - 2 * shotMix);
			wantPos.lerp(shotPos, e);
			wantLook.lerp(shotLook, e);
		}
		if (rise > 0) {
			const e = rise * rise * (3 - 2 * rise);
			finalePos.set(0, gy + 62, me.z + 140);
			finaleLook.set(0, gy - 6, me.z - 40);
			wantPos.lerp(finalePos, e);
			wantLook.lerp(finaleLook, e);
		}
		const tanHalf = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
		const atlasHeight = Math.max(150 / tanHalf, 112 / (tanHalf * camera.aspect)) * 1.04;
		atlasPos.set(0, atlasHeight, -96 + atlasHeight * 0.015);
		const ease = atlas * atlas * (3 - 2 * atlas);
		const arc = Math.sin(ease * Math.PI) * 40;
		wantPos.lerp(atlasPos, ease);
		wantPos.y += arc;
		wantLook.lerp(atlasLook, ease);
		const follow = still() ? 1 : 1 - Math.exp(-dt * 4.5);
		camPos.lerp(wantPos, follow);
		camLook.lerp(wantLook, follow);
		camera.position.copy(camPos);
		camera.lookAt(camLook);
		const panelOpen = !ui.panel.hidden && atlas < 0.5;
		const wide = innerWidth > 760;
		const shiftX = panelOpen && wide ? Math.max(0, (panelSize.w - legendWidth) / 2 + 20) : 0;
		const shiftY = panelOpen && !wide ? Math.min(innerHeight * 0.22, panelSize.h / 2) : 0;
		const ks = still() ? 1 : 1 - Math.exp(-dt * 3);
		viewShift += (shiftX + shiftY - viewShift) * ks;
		if (Math.abs(viewShift) > 0.5)
			camera.setViewOffset(innerWidth, innerHeight, wide ? viewShift : 0, wide ? 0 : viewShift, innerWidth, innerHeight);
		else camera.clearViewOffset();
		terrainUniforms.uCam.value.copy(camera.position);

		for (const l of marks.list) l.update(t);

		const w = innerWidth;
		const h = innerHeight;
		placed.length = 0;
		if (atlas > 0.5) {
			if (!cartoucheBox) {
				const r = ui.cartouche.getBoundingClientRect();
				cartoucheBox = { l: r.left, r: r.right, t: r.top, b: r.bottom };
			}
			placed.push(cartoucheBox);
		} else cartoucheBox = null;
		for (const m of marks.markers) {
			const node = labelNodes.get(m.id)!;
			const parent = marksById.get(m.parent)!;
			const dCam = Math.hypot(m.x - camera.position.x, m.z - camera.position.z);
			const visible = parent.discovered && parent.progress > 0.6 && (m.minor ? atlas < 0.2 && dCam < 70 : atlas > 0.5 || dCam < 150);
			project.set(m.x, m.y, m.z).project(camera);
			const sy = ((1 - project.y) / 2) * h;
			if (!visible || project.z > 1 || sy < 90) {
				node.classList.remove("on");
				continue;
			}
			node.classList.add("on");
			const sx = ((project.x + 1) / 2) * w;
			let y = sy;
			if (atlas > 0.5 && !m.minor) {
				let size = labelSizes.get(m.id);
				if (!size) {
					size = { w: node.offsetWidth, h: node.offsetHeight };
					labelSizes.set(m.id, size);
				}
				const hit = (top: number) =>
					placed.some((b) => sx - size.w / 2 < b.r && sx + size.w / 2 > b.l && top < b.b && top + size.h > b.t);
				const tries = [0, size.h + 2, -(size.h + 2), 2 * (size.h + 2)];
				const free = tries.find((o) => !hit(y - size.h + o)) ?? 0;
				y += free;
				placed.push({ l: sx - size.w / 2, r: sx + size.w / 2, t: y - size.h, b: y });
			}
			node.style.transform = `translate(${sx}px, ${y}px) translate(-50%, -100%)`;
		}

		const changed =
			camera.position.distanceToSquared(lastCamPos) > 1e-6 ||
			Math.abs(camera.quaternion.dot(lastCamQuat)) < 0.9999999 ||
			moving > 0.01 ||
			Math.abs(atlas - (atlasOn ? 1 : 0)) > 0.001 ||
			t - terrainUniforms.uPulse.value.z < 3.4 ||
			marks.list.some((l) => l.revealAt !== -1 && l.progress < 1) ||
			paintedSinceRender ||
			dawning ||
			Math.abs(viewShift - lastShift) > 0.05;
		if (changed) idleFrames = 0;
		else idleFrames++;
		if (changed || idleFrames < 20 || forceRender) {
			renderer.render(scene, camera);
			lastCamPos.copy(camera.position);
			lastCamQuat.copy(camera.quaternion);
			paintedSinceRender = false;
			forceRender = false;
			lastShift = viewShift;
		}

		saveTimer += dt;
		miniTimer += dt;
		surveyTimer += dt;
		if (surveyTimer > 1.5 && (dirty || atlasOn) && !reading && !lost) {
			surveyTimer = 0;
			reading = true;
			survey
				.readAsync()
				.then(() => {
					drawMask();
				})
				.catch(() => {})
				.finally(() => (reading = false));
		}
		if (miniTimer > 0.2) {
			miniTimer = 0;
			drawMini();
		}
		if (saveTimer > 8 && dirty) {
			saveTimer = 0;
			save();
		}

		warm++;
		if (warm > 20 && warm <= 120 && dt > 0) budget = Math.min(budget, Math.max(1 / 144, dt));
		if (warm === 120) budget = Math.min(1 / 30, Math.max(1 / 144, budget));
		if (warm > 120) {
			frames++;
			frameTime += dt;
			if (frames === 90) {
				const avg = frameTime / frames;
				slow = avg > budget * 1.35 ? slow + 1 : 0;
				fast = avg < budget * 1.08 ? fast + 1 : 0;
				if (slow >= 2 && pixel > 0.75 && !settled) {
					pixel = Math.max(0.75, pixel - 0.25);
					slow = 0;
					beforeDrop = avg;
				} else if (beforeDrop > 0 && avg > beforeDrop * 0.85) {
					pixel = Math.min(maxPixel, pixel + 0.25);
					settled = true;
					beforeDrop = 0;
				} else if (beforeDrop > 0) {
					beforeDrop = 0;
				} else if (fast >= 3 && pixel < maxPixel) {
					pixel = Math.min(maxPixel, pixel + 0.25);
					fast = 0;
					beforeDrop = 0;
				}
				if (renderer.getPixelRatio() !== pixel) {
					renderer.setPixelRatio(pixel);
					resize();
				}
				frames = 0;
				frameTime = 0;
			}
		}
	}

	renderer.setAnimationLoop(step);
	addEventListener("pagehide", () => {
		if (dirty) persist();
	});
	document.addEventListener("visibilitychange", () => {
		if (document.hidden) {
			if (dirty) save();
			sound.set(false);
		} else if (soundWanted) sound.set(true);
	});
	Object.assign(window, {
		__nomap: {
			scene,
			renderer,
			travel,
			setAtlas,
			frames: () => renderer.info.render.frame,
			state: () => ({ ...me, found: [...found], dawn, survey: survey.fraction, here: here?.place.id ?? null, guided }),
			begin: () => ui.intro.querySelector<HTMLElement>("[data-begin=quiet]")!.click(),
			teleport: (x: number, z: number) => {
				me.x = x;
				me.z = z;
				me.target = null;
				paint(true);
			},
		},
	});
}
