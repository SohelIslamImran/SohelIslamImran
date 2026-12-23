import { person, specimens, tokyo, veins, type Specimen } from "./content";
import { Physarum, type Food } from "./sim";

type Node = {
	id: string;
	label: string;
	no: string;
	x: number;
	y: number;
	weight: number;
	specimen?: Specimen;
	reachedAt: number | null;
	boostUntil: number;
	el?: HTMLButtonElement;
	seed: number;
	angle: number;
};

type Crumb = { x: number; y: number; born: number; seed: number; angle: number };

const $ = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const canvas = $<HTMLCanvasElement>("#plate");
const labels = $("#labels");
const card = $("#card");
const log = $("#log-events");
const clock = $("#log-clock");
const tally = $("#log-tally");
const agentsOut = $("#log-agents");
const hint = $("#hint");
const map = $("#map");

const small = Math.min(innerWidth, innerHeight) < 700 || navigator.hardwareConcurrency <= 4;
const params = new URLSearchParams(location.search);
const simSize = Number(params.get("sim")) || (small ? 768 : 1024);
const agentSide = Number(params.get("agents")) || (small ? 320 : 512);

let sim: Physarum;
try {
	sim = new Physarum(canvas, { simSize, agentSide });
} catch {
	document.documentElement.classList.add("no-gl");
	throw new Error("Forage needs WebGL2");
}

for (const key of Object.keys(sim.params) as (keyof typeof sim.params)[]) {
	if (params.has(key)) sim.params[key] = Number(params.get(key));
}
const spread = Number(params.get("spread")) || 0.06;
const outward = Number(params.get("outward") ?? 0);

const rand = (seed: number) => {
	const x = Math.sin(seed * 9301.13) * 43758.5453;
	return x - Math.floor(x);
};

const workNodes: Node[] = specimens.map((s, i) => ({
	id: s.id,
	label: s.name,
	no: s.no,
	x: s.x,
	y: s.y,
	weight: s.weight,
	specimen: s,
	reachedAt: null,
	boostUntil: 0,
	seed: rand(i + 1),
	angle: rand(i + 7) * Math.PI,
}));

const tokyoNodes: Node[] = tokyo.map(([name, x, y], i) => ({
	id: `tokyo-${i}`,
	label: name,
	no: String(i + 1).padStart(2, "0"),
	x: x * 1.08,
	y: y * 1.08,
	weight: name === "Tokyo" ? 0.7 : 0.4,
	reachedAt: null,
	boostUntil: 0,
	seed: rand(i + 31),
	angle: rand(i + 57) * Math.PI,
}));

let mode: "work" | "tokyo" = "work";
let nodes = workNodes;
let crumbs: Crumb[] = [];
let openId: string | null = null;
let now = 0;
let dpr = Math.min(devicePixelRatio || 1, 2);
let width = 0;
let height = 0;
const plateTarget = { x: 0, y: 0, r: 1 };
const view = { x: 0, y: 0, r: 1 };
let lastMove = -1e9;
let pointer = { x: -1e4, y: -1e4, inside: false };
let lightLevel = 0;
let hintStage = 0;
let pulse: { from: Node; to: Node; start: number } | null = null;

const simUnits = (x: number, y: number) => [simSize / 2 + x * sim.radius, simSize / 2 + y * sim.radius] as [number, number];
const toScreen = (x: number, y: number) => [view.x + x * view.r, view.y + y * view.r] as [number, number];
const toUnit = (sx: number, sy: number) => [(sx - view.x) / view.r, (sy - view.y) / view.r] as [number, number];
const hours = () => sim.frame / 60;
const fmtHours = (h: number) => h.toFixed(1).padStart(4, "0");

function layout() {
	width = innerWidth;
	height = innerHeight;
	dpr = Math.min(devicePixelRatio || 1, width < 700 ? 2 : 1.5);
	canvas.width = Math.round(width * dpr);
	canvas.height = Math.round(height * dpr);
	const portrait = height > width * 1.1;
	const wide = width >= 960;
	const cardOpen = openId !== null && wide;
	if (portrait) {
		plateTarget.r = Math.min(width * 0.47, height * 0.33);
		plateTarget.x = width / 2;
		plateTarget.y = height * 0.5;
	} else {
		plateTarget.r = Math.min(height * 0.44, width * 0.34);
		plateTarget.x = cardOpen ? (width - 460) / 2 + 10 : width / 2;
		plateTarget.y = height / 2;
	}
	if (view.r === 1) Object.assign(view, plateTarget);
}

function buildLabels() {
	labels.replaceChildren();
	for (const node of nodes) {
		const b = document.createElement("button");
		b.className = "label";
		b.dataset.id = node.id;
		b.dataset.side = node.x > 0.42 ? "left" : "right";
		b.innerHTML = `<span class="dot" aria-hidden="true"></span><span class="no">${node.no}</span><span class="name">${node.label}</span>`;
		b.setAttribute("aria-label", mode === "work" ? `${node.no}, ${node.label}` : node.label);
		b.addEventListener("click", (e) => {
			e.stopPropagation();
			if (mode === "tokyo") return feed(node);
			openCard(node.id, null);
		});
		b.addEventListener("pointerenter", () => b.classList.add("hover"));
		b.addEventListener("pointerleave", () => b.classList.remove("hover"));
		node.el = b;
		labels.append(b);
	}
}

function food(): Food[] {
	const unit = simSize / 1024;
	const list: Food[] = nodes.map((n) => {
		const [x, y] = simUnits(n.x, n.y);
		const boost = n.boostUntil > now ? 2.6 : 1;
		return {
			x,
			y,
			strength: (0.35 + n.weight * 0.9) * boost,
			radius: (6 + n.weight * 9) * unit * sim.params.reach,
			angle: n.angle,
			seed: n.seed,
			size: (6 + n.weight * 9) * unit,
			alpha: Math.min(1, sim.reveal * 1.2),
		};
	});
	for (const c of crumbs) {
		const age = (now - c.born) / 45000;
		const [x, y] = simUnits(c.x, c.y);
		list.push({ x, y, strength: 0.9 * Math.max(0, 1 - age), radius: 8 * unit, angle: c.angle, seed: c.seed, size: 7 * unit * Math.max(0.2, 1 - age * 0.8), alpha: Math.max(0, 1 - age) });
	}
	return list;
}

function feed(node: Node) {
	node.boostUntil = now + 10000;
	addLog(`${fmtHours(hours())} h`, `fed ${mode === "work" ? `No. ${node.no}` : node.label}`);
}

function addLog(time: string, text: string) {
	const li = document.createElement("li");
	li.innerHTML = `<span>${time}</span><span>${text}</span>`;
	log.prepend(li);
	while (log.children.length > 5) log.lastElementChild!.remove();
}

function markReached(node: Node) {
	node.reachedAt = hours();
	node.el?.classList.add("reached");
	addLog(`${fmtHours(node.reachedAt)} h`, mode === "work" ? `reached No. ${node.no} ${node.label}` : `reached ${node.label}`);
	const count = nodes.filter((n) => n.reachedAt !== null).length;
	tally.textContent = `${count} / ${nodes.length} reached`;
	if (mode === "work" && hintStage === 0 && count >= 2) setHint(1);
	if (mode === "work" && count === nodes.length) addLog(`${fmtHours(hours())} h`, "every piece of work connected");
	renderMap();
}

const hints = [
	"Inoculated at No. 00. It has no brain. Give it a moment.",
	"Move across the agar: it shies away from your light.",
	"Tap the agar to drop an oat flake. Tap any label to read it.",
	"Open the map to see every route it has found.",
];

function setHint(stage: number) {
	if (stage <= hintStage && stage !== 0) return;
	hintStage = stage;
	hint.classList.remove("in");
	requestAnimationFrame(() => {
		hint.textContent = hints[stage]!;
		hint.classList.add("in");
	});
}

function openCard(id: string, from: Node | null) {
	const node = workNodes.find((n) => n.id === id);
	const s = node?.specimen;
	if (!node || !s) return;
	if (from && !reduced) pulse = { from, to: node, start: now };
	openId = id;
	const neighbours = veins
		.filter(([a, b]) => a === id || b === id)
		.map(([a, b]) => workNodes.find((n) => n.id === (a === id ? b : a))!)
		.sort((a, b) => Number(a.no) - Number(b.no));
	const reached = node.reachedAt !== null ? `reached t + ${fmtHours(node.reachedAt)} h` : "not reached yet";
	card.innerHTML = `
		<div class="card-inner">
			<header class="card-head">
				<span>No. ${s.no}</span><span>${reached}</span>
				<button class="close" type="button" aria-label="Close">Close</button>
			</header>
			<p class="kicker">${s.kicker}</p>
			<h2 id="card-title">${s.title}</h2>
			<p class="subject">${s.name}</p>
			${s.body.map((p) => `<p>${p}</p>`).join("")}
			${s.facts ? `<dl class="facts">${s.facts.map((f) => `<div><dt>${f.value}</dt><dd>${f.label}</dd></div>`).join("")}</dl>` : ""}
			${s.quote ? `<blockquote>${s.quote}</blockquote>` : ""}
			${s.links ? `<p class="links">${s.links.map((l) => `<a href="${l.href}" ${l.href.startsWith("http") ? 'target="_blank" rel="noopener"' : ""}>${l.label}</a>`).join("")}</p>` : ""}
			<nav class="follow" aria-label="Follow a vein">
				<p>Follow a vein</p>
				${neighbours.map((n) => `<button type="button" data-go="${n.id}"><span>${n.no}</span>${n.label}</button>`).join("")}
			</nav>
		</div>`;
	card.hidden = false;
	card.setAttribute("aria-labelledby", "card-title");
	requestAnimationFrame(() => card.classList.add("open"));
	card.querySelector<HTMLButtonElement>(".close")!.addEventListener("click", closeCard);
	card.querySelectorAll<HTMLButtonElement>("[data-go]").forEach((b) =>
		b.addEventListener("click", () => openCard(b.dataset.go!, node)),
	);
	card.scrollTop = 0;
	(card.querySelector(".card-inner") as HTMLElement).scrollTop = 0;
	document.querySelectorAll(".label").forEach((l) => l.classList.toggle("active", (l as HTMLElement).dataset.id === id));
	if (node.reachedAt === null) feed(node);
	card.querySelector<HTMLButtonElement>(".close")!.focus({ preventScroll: true });
	if (hintStage < 2) setHint(2);
	layout();
}

function closeCard() {
	const id = openId;
	openId = null;
	card.classList.remove("open");
	setTimeout(() => {
		if (!openId) card.hidden = true;
	}, 350);
	document.querySelectorAll(".label").forEach((l) => l.classList.remove("active"));
	layout();
	if (id) workNodes.find((n) => n.id === id)?.el?.focus({ preventScroll: true });
}

function renderMap() {
	const list = map.querySelector(".map-stations")!;
	const svg = map.querySelector("svg")!;
	const pos = (n: Node) => [50 + n.x * 46, 50 + n.y * 46];
	svg.innerHTML = `<circle cx="50" cy="50" r="48" class="map-dish"/>${veins
		.map(([a, b]) => {
			const na = workNodes.find((n) => n.id === a)!;
			const nb = workNodes.find((n) => n.id === b)!;
			const [x1, y1] = pos(na);
			const [x2, y2] = pos(nb);
			const live = na.reachedAt !== null && nb.reachedAt !== null;
			return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="${live ? "live" : ""}"/>`;
		})
		.join("")}${workNodes
		.map((n) => {
			const [x, y] = pos(n);
			return `<circle cx="${x}" cy="${y}" r="${1.2 + n.weight * 1.4}" class="${n.reachedAt !== null ? "live" : ""}"/>`;
		})
		.join("")}`;
	list.innerHTML = workNodes
		.map(
			(n) =>
				`<li><button type="button" data-open="${n.id}"><span class="no">${n.no}</span><span class="nm">${n.label}</span><span class="st">${n.reachedAt !== null ? `t + ${fmtHours(n.reachedAt)} h` : "not yet"}</span></button></li>`,
		)
		.join("");
	list.querySelectorAll<HTMLButtonElement>("[data-open]").forEach((b) =>
		b.addEventListener("click", () => {
			toggleMap(false);
			openCard(b.dataset.open!, null);
		}),
	);
}

function toggleMap(show = map.hidden) {
	map.hidden = !show;
	$("#btn-map").setAttribute("aria-expanded", String(show));
	if (show) {
		renderMap();
		map.querySelector<HTMLButtonElement>("button")?.focus();
		if (hintStage < 3) hintStage = 3;
	}
}

function setMode(next: "work" | "tokyo") {
	mode = next;
	nodes = next === "work" ? workNodes : tokyoNodes;
	for (const n of nodes) n.reachedAt = null;
	crumbs = [];
	streak.clear();
	if (openId) closeCard();
	document.documentElement.dataset.mode = next;
	sim.seed(simSize * spread, outward);
	log.replaceChildren();
	addLog("00.0 h", next === "work" ? "inoculated at No. 00" : "inoculated at Tokyo");
	tally.textContent = `0 / ${nodes.length} reached`;
	$("#tokyo-banner").hidden = next !== "tokyo";
	buildLabels();
	if (reduced) pregrow();
}

let pregrowing = 0;

function pregrow() {
	sim.reveal = 1;
	pregrowing = 1100;
}

const streak = new Map<string, number>();

function probe() {
	const result = sim.readProbe();
	nodes.forEach((n, i) => {
		const r = result[i];
		if (!r || n.reachedAt !== null) return;
		const run = r.swarm > 0.12 ? (streak.get(n.id) ?? 0) + 1 : 0;
		streak.set(n.id, run);
		if (run >= 3) markReached(n);
	});
}

function positionLabels() {
	for (const n of nodes) {
		if (!n.el) continue;
		const [x, y] = toScreen(n.x, n.y);
		const offset = (6 + n.weight * 9) * (view.r / sim.radius) + 6;
		n.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
		n.el.style.setProperty("--offset", `${offset.toFixed(1)}px`);
	}
}

canvas.addEventListener("pointermove", (e) => {
	pointer = { x: e.clientX, y: e.clientY, inside: true };
	lastMove = now;
});
canvas.addEventListener("pointerleave", () => {
	pointer.inside = false;
});
canvas.addEventListener("click", (e) => {
	const [ux, uy] = toUnit(e.clientX, e.clientY);
	const d = Math.hypot(ux, uy);
	if (d > 0.97) {
		if (openId) closeCard();
		return;
	}
	const hit = nodes.find((n) => Math.hypot(n.x - ux, n.y - uy) < 0.06);
	if (hit) {
		if (mode === "work") openCard(hit.id, null);
		else feed(hit);
		return;
	}
	if (openId && innerWidth < 960) return closeCard();
	crumbs.push({ x: ux, y: uy, born: now, seed: Math.random(), angle: Math.random() * Math.PI });
	if (crumbs.length > 8) crumbs.shift();
	addLog(`${fmtHours(hours())} h`, "oat flake dropped");
	if (hintStage < 3 && hintStage >= 1) setHint(Math.max(hintStage, 2));
});

addEventListener("keydown", (e) => {
	if (e.key === "Escape") {
		if (!map.hidden) toggleMap(false);
		else if (openId) closeCard();
	}
	if ((e.key === "m" || e.key === "M") && !(e.target instanceof HTMLInputElement)) toggleMap();
});
addEventListener("resize", layout);
$("#btn-map").addEventListener("click", () => toggleMap());
$("#map-close").addEventListener("click", () => toggleMap(false));
$("#btn-regrow").addEventListener("click", () => setMode(mode));
$("#btn-tokyo").addEventListener("click", () => {
	toggleMap(false);
	setMode("tokyo");
});
$("#btn-back").addEventListener("click", () => setMode("work"));

let last = performance.now();
let probeTick = 0;
let stepsPerFrame = small ? 1 : 2;
let slow = 0;
const start = last;
const intro = $("#intro");

const capture = params.has("capture");
let clockMs = 0;

function frame(t: number, draw = true) {
	const dt = Math.min(64, t - last);
	last = t;
	now = t;
	const k = 1 - Math.exp(-dt / 140);
	view.x += (plateTarget.x - view.x) * k;
	view.y += (plateTarget.y - view.y) * k;
	view.r += (plateTarget.r - view.r) * k;
	sim.plate = { x: view.x * dpr, y: view.y * dpr, r: view.r * dpr };

	const moving = pointer.inside && now - lastMove < 1400;
	lightLevel += ((moving ? 7 : 0) - lightLevel) * (1 - Math.exp(-dt / 220));
	const [lx, ly] = toUnit(pointer.x, pointer.y);
	const [sx, sy] = simUnits(lx, ly);
	sim.light = { x: sx, y: sy, strength: lightLevel };
	sim.lightRadius = 46 * (simSize / 1024);

	const elapsed = t - start;
	if (!reduced) sim.reveal = Math.min(1, Math.max(0, (elapsed - 300) / 1400));
	if (elapsed > 2600) intro.classList.add("gone");

	crumbs = crumbs.filter((c) => now - c.born < 45000);
	sim.setFood(food());
	if (pregrowing > 0) {
		const batch = Math.min(pregrowing, capture ? 1100 : 60);
		for (let i = 0; i < batch; i++) sim.step();
		pregrowing -= batch;
	}
	const running = reduced ? probeTick % 3 === 0 : elapsed > 900;
	if (running) {
		sim.step();
		if (!reduced && stepsPerFrame > 1) sim.step();
		slow = slow * 0.95 + (dt > 24 ? 0.05 : 0);
		if (slow > 0.6 && !capture) stepsPerFrame = 1;
	}
	if (++probeTick % 10 === 0) probe();

	if (pulse) {
		const p = (now - pulse.start) / 1300;
		if (p > 1) {
			pulse = null;
			sim.pulse = null;
		} else {
			sim.pulse = { a: simUnits(pulse.from.x, pulse.from.y), b: simUnits(pulse.to.x, pulse.to.y), t: p };
		}
	}

	if (draw) {
		sim.render(canvas.width, canvas.height, t / 1000);
		positionLabels();
		clock.textContent = `t + ${fmtHours(hours())} h`;
	}
	if (!capture) requestAnimationFrame((next) => frame(next));
}

function advance(frames: number, ms = 16.7) {
	for (let i = 0; i < frames; i++) {
		clockMs += ms;
		frame(start + clockMs, i === frames - 1);
	}
}

function point(x: number, y: number) {
	pointer = { x, y, inside: true };
	lastMove = now;
}

$("#name").textContent = person.name;
agentsOut.textContent = `${(agentSide * agentSide).toLocaleString("en")} agents`;
layout();
setMode("work");
setHint(0);
if (reduced) intro.classList.add("gone");
if (capture) advance(1);
else requestAnimationFrame((next) => frame(next));

Object.assign(window, { forage: { sim, nodes: () => nodes, openCard, closeCard, toggleMap, setMode, advance, point, layout } });
