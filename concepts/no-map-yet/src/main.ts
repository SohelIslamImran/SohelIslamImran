import * as THREE from "three";
import "./style.css";
import { Sound } from "./audio";
import { places, trailOrder, type Place } from "./content";
import { createLamp, createLandmarks, createSky, type Landmark } from "./landmarks";
import { reducedMotion } from "./shared";
import { Survey, snapshotSize } from "./survey";
import {
	bounds,
	createSea,
	createTerrain,
	createWater,
	height,
	terrainUniforms,
	world,
} from "./terrain";
import { buildUI, el, markLegend, showPanel } from "./ui";

const storeKey = "no-map-yet:v1";
type Saved = { mask?: string; found?: string[]; x?: number; z?: number; yaw?: number };

function load(): Saved {
	try {
		return JSON.parse(localStorage.getItem(storeKey) ?? "{}") as Saved;
	} catch {
		return {};
	}
}

const app = document.getElementById("app")!;
const ui = buildUI(app);
const saved = load();

function hasWebGL() {
	try {
		return !!document.createElement("canvas").getContext("webgl2");
	} catch {
		return false;
	}
}

function setPage(on: boolean) {
	document.body.classList.toggle("page-mode", on);
	ui.page.hidden = !on;
	if (on) {
		ui.intro.hidden = true;
		ui.page.querySelector("h1")?.setAttribute("tabindex", "-1");
		(ui.page.querySelector("h1") as HTMLElement | null)?.focus();
	}
}

if (!hasWebGL()) {
	setPage(true);
	ui.page.querySelector("[data-world]")?.remove();
	ui.page.prepend(el("p", { class: "note" }, "This browser can't draw the 3D world, so here is the whole map as a page."));
} else {
	start();
}

function start() {
	const canvas = el("canvas", { class: "world", "aria-hidden": "true" });
	app.prepend(canvas);
	const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
	renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
	let pixel = Math.min(devicePixelRatio, 2);
	renderer.setPixelRatio(pixel);
	const scene = new THREE.Scene();
	const camera = new THREE.PerspectiveCamera(50, 1, 0.3, 4000);
	const still = reducedMotion;

	const survey = new Survey(renderer);
	terrainUniforms.uSurvey.value = survey.target.texture;
	scene.add(createTerrain(), createWater(), createSea());
	const sky = createSky(scene);
	const marks = createLandmarks(scene, still);
	const lamp = createLamp(scene);
	const sound = new Sound();

	const found = new Set<string>(saved.found?.filter((id) => places.some((p) => p.id === id)) ?? []);
	for (const l of marks.list) if (found.has(l.place.id)) {
		l.discovered = true;
		l.progress = 1;
	}
	if (saved.mask) survey.restore(saved.mask);

	const me = {
		x: saved.x ?? 0,
		z: saved.z ?? 6,
		vx: 0,
		vz: 0,
		target: null as { x: number; z: number; fast: boolean } | null,
		yaw: saved.yaw ?? 0,
		yawTarget: saved.yaw ?? 0,
	};
	const keys = new Set<string>();
	let begun = false;
	let atlas = 0;
	let atlasOn = false;
	let dawn = 0;
	let here: Landmark | null = null;
	let dismissed: string | null = null;
	let dirty = false;
	let trailT = 0;
	let lastPaint = { x: Infinity, z: Infinity };
	let userTurned = 0;
	let moved = false;
	let viewShift = 0;

	const trailCurve = new THREE.CatmullRomCurve3(
		trailOrder.map((id) => {
			const p = places.find((q) => q.id === id)!;
			return new THREE.Vector3(p.x, 0, p.z + (id === "origin" ? 6 : 0));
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
		const w = innerWidth;
		const h = innerHeight;
		renderer.setSize(w, h, false);
		camera.aspect = w / h;
		camera.fov = w < h ? 62 : 50;
		camera.updateProjectionMatrix();
	}
	resize();
	addEventListener("resize", resize);

	function announce(text: string) {
		ui.live.textContent = text;
	}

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

	function save() {
		try {
			survey.read();
			const data: Saved = { mask: survey.serialize(), found: [...found], x: me.x, z: me.z, yaw: me.yaw };
			localStorage.setItem(storeKey, JSON.stringify(data));
		} catch {
			return;
		}
		dirty = false;
	}

	function approach(p: Place) {
		const dx = me.x - p.x;
		const dz = me.z - p.z;
		const d = Math.hypot(dx, dz) || 1;
		const r = p.id === "strata" ? p.radius * 0.85 : Math.min(4, p.radius * 0.35);
		return { x: p.x + (dx / d) * r, z: p.z + (dz / d) * r };
	}

	function travel(id: string) {
		const p = places.find((q) => q.id === id);
		if (!p) return;
		if (atlasOn) setAtlas(false);
		dismissed = null;
		const a = approach(p);
		if (still()) {
			me.x = a.x;
			me.z = a.z;
			me.vx = me.vz = 0;
			me.target = null;
			me.yaw = me.yawTarget = Math.atan2(me.x - p.x, me.z - p.z);
			paint(true);
		} else {
			me.target = { ...a, fast: Math.hypot(a.x - me.x, a.z - me.z) > 30 };
		}
		moved = true;
		announce(`Travelling to ${p.name}.`);
	}

	function nextPlace() {
		const order = places.map((p) => p.id);
		const current = here ? order.indexOf(here.place.id) : -1;
		const next = order.find((id, i) => i > current && !found.has(id)) ?? order[(current + 1) % order.length]!;
		travel(next);
	}

	function setAtlas(on: boolean) {
		atlasOn = on;
		document.body.classList.toggle("atlas-on", on);
		ui.header.querySelector("[data-atlas]")!.setAttribute("aria-pressed", String(on));
		announce(on ? "Atlas view. The map you have drawn so far." : "Back on the ground.");
		if (on) save();
	}

	function setSound(on: boolean) {
		sound.set(on);
		ui.header.querySelector("[data-sound]")!.setAttribute("aria-pressed", String(on));
	}

	function paint(force = false) {
		if (!force && Math.hypot(me.x - lastPaint.x, me.z - lastPaint.z) < 0.6) return;
		survey.paint(me.x, me.z, 17, begun);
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
		markLegend(ui, l.place.id, "here");
		const count = found.size;
		const total = places.length;
		toast(count === total ? "Every place is charted. Look east from the edge." : `Charted: ${l.place.name} · ${count} of ${total}`);
		announce(`Charted ${l.place.name}. ${count} of ${total} places on your map.`);
		save();
	}

	function groundAt(clientX: number, clientY: number) {
		const ndc = new THREE.Vector2((clientX / innerWidth) * 2 - 1, -(clientY / innerHeight) * 2 + 1);
		const ray = new THREE.Raycaster();
		ray.setFromCamera(ndc, camera);
		const o = ray.ray.origin;
		const d = ray.ray.direction;
		let prev = 0;
		for (let t = 1; t < 900; t += Math.max(0.5, t * 0.02)) {
			const x = o.x + d.x * t;
			const z = o.z + d.z * t;
			if (o.y + d.y * t < height(x, z)) {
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
			if (hit) {
				if (atlasOn) setAtlas(false);
				const x = clampX(hit.x);
				const z = clampZ(hit.z);
				if (still()) {
					me.x = x;
					me.z = z;
					paint(true);
				} else me.target = { x, z, fast: Math.hypot(x - me.x, z - me.z) > 40 };
				moved = true;
				dismissed = null;
			}
		}
		drag = null;
	});
	canvas.addEventListener(
		"wheel",
		(e) => {
			if (!begun || atlasOn) return;
			e.preventDefault();
			if (!me.target || !me.target.fast) {
				let best = 0;
				let bestD = Infinity;
				trailSamples.forEach((s, i) => {
					const d = Math.hypot(s.x - me.x, s.z - me.z);
					if (d < bestD) {
						bestD = d;
						best = i / (trailSamples.length - 1);
					}
				});
				if (bestD < 14) trailT = best;
			}
			trailT = Math.min(1, Math.max(0, trailT + e.deltaY * 0.00022));
			const p = trailCurve.getPointAt(trailT);
			me.target = { x: p.x, z: p.z, fast: false };
			moved = true;
		},
		{ passive: false },
	);

	addEventListener("keydown", (e) => {
		if (!begun || document.body.classList.contains("page-mode")) return;
		if ((e.target as HTMLElement).closest("input,textarea")) return;
		const k = e.key.toLowerCase();
		if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright", "q", "e"].includes(k)) {
			if ((e.target as HTMLElement).closest("button,a") && k.startsWith("arrow")) return;
			keys.add(k);
			me.target = null;
			moved = true;
			if (k.startsWith("arrow")) e.preventDefault();
		}
		if (k === "m") setAtlas(!atlasOn);
		if (k === "n") nextPlace();
		if (k === "escape") {
			if (atlasOn) setAtlas(false);
			else if (!ui.panel.hidden) {
				dismissed = ui.panel.dataset.place ?? null;
				showPanel(ui, null);
			}
		}
		const p = places.find((q) => q.key === e.key);
		if (p && !e.metaKey && !e.ctrlKey) travel(p.id);
	});
	addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));
	addEventListener("blur", () => keys.clear());

	app.addEventListener("click", (e) => {
		const t = e.target as HTMLElement;
		const go = t.closest<HTMLElement>("[data-go]");
		if (go) travel(go.dataset.go!);
		if (t.closest("[data-next]")) nextPlace();
		if (t.closest("[data-atlas]")) setAtlas(!atlasOn);
		if (t.closest("[data-sound]")) setSound(!sound.on);
		if (t.closest("[data-page]")) setPage(true);
		if (t.closest("[data-world]")) {
			setPage(false);
			if (!begun) ui.intro.hidden = false;
		}
		if (t.closest("[data-close]")) {
			dismissed = ui.panel.dataset.place ?? null;
			showPanel(ui, null);
		}
		const copy = t.closest<HTMLElement>("[data-copy]");
		if (copy)
			navigator.clipboard
				.writeText(copy.dataset.copy!)
				.then(() => toast("Address copied."))
				.catch(() => toast(copy.dataset.copy!));
		if (t.closest("[data-reset]")) {
			survey.clear();
			found.clear();
			for (const l of marks.list) {
				l.discovered = false;
				l.progress = 0;
				markLegend(ui, l.place.id, "unknown");
				const b = ui.legendList.querySelector(`[data-go="${l.place.id}"]`)!;
				b.className = "unknown";
				b.querySelector(".s")!.textContent = "uncharted";
			}
			me.x = 0;
			me.z = 6;
			me.target = null;
			here = null;
			try {
				localStorage.removeItem(storeKey);
			} catch {}
			toast("Your map is erased. Back to the origin.");
		}
		const begin = t.closest<HTMLElement>("[data-begin]");
		if (begin) {
			begun = true;
			ui.intro.classList.add("leaving");
			setTimeout(() => (ui.intro.hidden = true), still() ? 0 : 900);
			document.body.classList.add("begun");
			ui.hint.hidden = false;
			setSound(begin.dataset.begin === "sound");
			paint(true);
			const hash = location.hash.slice(1);
			if (places.some((p) => p.id === hash)) travel(hash);
			(ui.legend.querySelector("[data-go]") as HTMLElement | null)?.focus({ preventScroll: true });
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
		const x = world.minX + ((e.clientX - r.left) / r.width) * world.sizeX;
		const z = world.minZ + ((e.clientY - r.top) / r.height) * world.sizeZ;
		if (atlasOn) setAtlas(false);
		me.target = { x: clampX(x), z: clampZ(z), fast: true };
		moved = true;
	});

	function drawMini() {
		const s = survey.snapshot;
		const d = maskImage.data;
		for (let k = 0; k < snapshotSize * snapshotSize; k++) {
			const r = s[k * 4]!;
			const g = s[k * 4 + 1]!;
			const trail = g > 90;
			d[k * 4] = trail ? 255 : 196;
			d[k * 4 + 1] = trail ? 92 : 226;
			d[k * 4 + 2] = trail ? 64 : 218;
			d[k * 4 + 3] = trail ? 230 : r * 0.32;
		}
		maskCtx.putImageData(maskImage, 0, 0);
		const w = mini.width;
		const h = mini.height;
		miniCtx.clearRect(0, 0, w, h);
		miniCtx.imageSmoothingEnabled = true;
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
		ui.legend.querySelector(".surveyed strong")!.textContent = `${Math.round(survey.fraction * 100)}%`;
	}

	for (const id of found) markLegend(ui, id, "known");
	if (found.size || saved.mask) {
		const resume = ui.intro.querySelector<HTMLElement>(".intro-resume")!;
		resume.hidden = false;
		resume.textContent = `Welcome back. Your map is where you left it, with ${found.size} of ${places.length} places charted.`;
	}
	survey.read();
	drawMini();

	const camPos = new THREE.Vector3(0, 30, 60);
	const camLook = new THREE.Vector3(0, 0, -20);
	const tmpPos = new THREE.Vector3();
	const tmpLook = new THREE.Vector3();
	const project = new THREE.Vector3();
	const skyNight = new THREE.Color(0x0a1220);
	const skyDawn = new THREE.Color(0x6e5f73);
	const clock = new THREE.Clock();
	let frames = 0;
	let frameTime = 0;
	let saveTimer = 0;
	let miniTimer = 0;
	let surveyTimer = 0;
	let hintShown = 0;

	function step() {
		const dt = Math.min(0.05, clock.getDelta());
		const t = clock.elapsedTime;
		if (document.body.classList.contains("page-mode")) return;
		terrainUniforms.uTime.value = t;

		let ix = 0;
		let iz = 0;
		if (keys.has("w") || keys.has("arrowup")) iz += 1;
		if (keys.has("s") || keys.has("arrowdown")) iz -= 1;
		if (keys.has("d")) ix += 1;
		if (keys.has("a")) ix -= 1;
		if (keys.has("arrowleft") || keys.has("q")) me.yawTarget += dt * 1.6;
		if (keys.has("arrowright") || keys.has("e")) me.yawTarget -= dt * 1.6;
		if (keys.has("arrowleft") || keys.has("arrowright") || keys.has("q") || keys.has("e")) userTurned = performance.now();
		const fx = -Math.sin(me.yaw);
		const fz = -Math.cos(me.yaw);
		let dx = 0;
		let dz = 0;
		let speed = 9;
		if (ix || iz) {
			const len = Math.hypot(ix, iz);
			dx = (fx * iz + -fz * ix) / len;
			dz = (fz * iz + fx * ix) / len;
		} else if (me.target) {
			const tx = me.target.x - me.x;
			const tz = me.target.z - me.z;
			const d = Math.hypot(tx, tz);
			if (d < 0.4) me.target = null;
			else {
				speed = (me.target.fast ? 26 : 10) * Math.min(1, d / 6);
				dx = tx / d;
				dz = tz / d;
				if (performance.now() - userTurned > 2500 && d > 3) {
					const want = Math.atan2(-dx, -dz);
					let diff = want - me.yawTarget;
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
		me.yaw += (me.yawTarget - me.yaw) * (1 - Math.exp(-dt * 6));
		const moving = Math.hypot(me.vx, me.vz);
		if (begun) paint();
		if (moved && !hintShown) hintShown = t;
		if (hintShown && t - hintShown > 6) ui.hint.classList.add("gone");

		const gy = height(me.x, me.z);
		const bob = still() ? 0 : Math.sin(t * 2.2) * 0.12;
		lamp.position.set(me.x, gy + 1.3 + bob, me.z);
		terrainUniforms.uLamp.value.copy(lamp.position);

		let nearest: Landmark | null = null;
		let nearestD = Infinity;
		for (const l of marks.list) {
			const d = Math.hypot(me.x - l.place.x, me.z - l.place.z);
			if (d < l.place.radius && d < nearestD) {
				nearest = l;
				nearestD = d;
			}
		}
		if (begun && nearest !== here) {
			if (here) markLegend(ui, here.place.id, found.has(here.place.id) ? "known" : "unknown");
			here = nearest;
			if (here) {
				if (!here.discovered) discover(here);
				markLegend(ui, here.place.id, "here");
				try {
					history.replaceState(null, "", `#${here.place.id}`);
				} catch {}
			}
			if (!here) dismissed = null;
		}
		if (begun) showPanel(ui, here && dismissed !== here.place.id && !atlasOn ? here.place : null);

		const disc = found.size / places.length;
		const target = found.size === places.length ? 1 : 0.78 * disc + 0.22 * Math.min(1, survey.fraction / 0.3);
		dawn += (target - dawn) * Math.min(1, dt * 0.35);
		terrainUniforms.uDawn.value = dawn;
		terrainUniforms.uSky.value.copy(skyNight).lerp(skyDawn, dawn * dawn);
		sound.frame(moving, dawn);

		atlas += ((atlasOn ? 1 : 0) - atlas) * (still() ? 1 : 1 - Math.exp(-dt * 2.6));
		terrainUniforms.uAtlas.value = atlas;
		const dist = innerWidth < innerHeight ? 19 : 15;
		const off = new THREE.Vector3(Math.sin(me.yaw) * dist, 8.5, Math.cos(me.yaw) * dist);
		tmpPos.set(me.x, gy, me.z).add(off);
		tmpPos.y = Math.max(tmpPos.y, height(tmpPos.x, tmpPos.z) + 2.5, gy + 5);
		tmpLook.set(me.x - Math.sin(me.yaw) * 5, gy + 1.2, me.z - Math.cos(me.yaw) * 5);
		if (!begun) {
			const a = t * 0.05;
			tmpPos.set(Math.sin(a) * 26, 13 + height(0, 0), 12 + Math.cos(a) * 26);
			tmpLook.set(0, height(0, 0) + 1.5, -8);
		}
		const ease = atlas * atlas * (3 - 2 * atlas);
		tmpPos.lerp(new THREE.Vector3(0, 330, -40), ease);
		tmpLook.lerp(new THREE.Vector3(0, 0, -96), ease);
		const follow = still() ? 1 : 1 - Math.exp(-dt * 4.5);
		camPos.lerp(tmpPos, follow);
		camLook.lerp(tmpLook, follow);
		camera.position.copy(camPos);
		camera.lookAt(camLook);
		const panelOpen = !ui.panel.hidden && innerWidth > 760 && atlas < 0.5;
		const shiftTarget = panelOpen ? Math.min(220, ui.panel.offsetWidth / 2 + 10) : 0;
		viewShift += (shiftTarget - viewShift) * (still() ? 1 : 1 - Math.exp(-dt * 3));
		if (Math.abs(viewShift) > 0.5) camera.setViewOffset(innerWidth, innerHeight, viewShift, 0, innerWidth, innerHeight);
		else camera.clearViewOffset();
		terrainUniforms.uCam.value.copy(camera.position);

		for (const l of marks.list) l.update(t, dt, 0);

		const w = innerWidth;
		const h = innerHeight;
		for (const m of marks.markers) {
			const node = labelNodes.get(m.id)!;
			const parent = marks.list.find((l) => l.place.id === m.parent)!;
			const dCam = Math.hypot(m.x - camera.position.x, m.z - camera.position.z);
			const visible =
				parent.discovered &&
				parent.progress > 0.6 &&
				(m.minor ? atlas < 0.2 && dCam < 70 : atlas > 0.5 || dCam < 150);
			project.set(m.x, m.y, m.z).project(camera);
			if (!visible || project.z > 1) {
				node.classList.remove("on");
				continue;
			}
			node.classList.add("on");
			node.style.transform = `translate(${((project.x + 1) / 2) * w}px, ${((1 - project.y) / 2) * h}px) translate(-50%, -100%)`;
		}

		renderer.render(scene, camera);

		saveTimer += dt;
		miniTimer += dt;
		surveyTimer += dt;
		if (surveyTimer > 1.2) {
			surveyTimer = 0;
			if (dirty || atlasOn) survey.read();
		}
		if (miniTimer > 0.2) {
			miniTimer = 0;
			drawMini();
		}
		if (saveTimer > 5 && dirty) {
			saveTimer = 0;
			save();
		}

		frames++;
		frameTime += dt;
		if (frames === 90) {
			const avg = frameTime / frames;
			if (avg > 0.026 && pixel > 0.75) {
				pixel = Math.max(0.75, pixel - 0.25);
				renderer.setPixelRatio(pixel);
				resize();
			}
			frames = 0;
			frameTime = 0;
		}
		marks.setPixel(pixel);
		sky.setPixel(pixel);
	}

	renderer.setAnimationLoop(step);
	addEventListener("pagehide", () => dirty && save());
	document.addEventListener("visibilitychange", () => {
		if (document.hidden && dirty) save();
		if (document.hidden) sound.set(false);
	});
	Object.assign(window, {
		__nomap: {
			travel,
			setAtlas,
			state: () => ({ ...me, found: [...found], dawn, survey: survey.fraction, here: here?.place.id ?? null }),
			begin: () => (ui.intro.querySelector("[data-begin=quiet]") as HTMLElement).click(),
			teleport: (x: number, z: number) => {
				me.x = x;
				me.z = z;
				me.target = null;
				paint(true);
			},
		},
	});
}
