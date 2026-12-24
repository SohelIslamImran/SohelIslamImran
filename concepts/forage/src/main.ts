import { person, rail, specimens, tokyo, veins, type Specimen } from "./content";
import { Physarum, type Food } from "./sim";

type Node = {
	id: string;
	label: string;
	sub: string;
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
	thin: boolean;
};

type Crumb = { x: number; y: number; born: number; seed: number; angle: number };

function boot() {
	const $ = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
	const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
	const touch = matchMedia("(hover: none)").matches;
	const canvas = $<HTMLCanvasElement>("#plate");
	const labels = $("#labels");
	const leaders = document.querySelector<SVGSVGElement>("#leaders")!;
	const legend = $("#legend");
	const card = $("#card");
	const log = $("#log-events");
	const clock = $("#log-clock");
	const tally = $("#log-tally");
	const agentsOut = $("#log-agents");
	const hint = $("#hint");
	const map = $("#map");
	const announce = $("#announce");
	const masthead = $(".masthead");
	const logBox = $(".log");
	const railSvg = document.querySelector<SVGSVGElement>("#rail")!;

	const params = new URLSearchParams(location.search);
	const capture = params.has("capture");
	const small = Math.min(innerWidth, innerHeight) < 700 || navigator.hardwareConcurrency <= 2;
	const simSize = Number(params.get("sim")) || (small ? 768 : 1024);
	const agentSide = Number(params.get("agents")) || (small ? 320 : 512);

	let sim: Physarum;
	try {
		sim = new Physarum(canvas, { simSize, agentSide, preserve: capture });
	} catch (error) {
		console.warn(error);
		document.documentElement.classList.add("no-gl");
		return;
	}
	canvas.addEventListener("webglcontextlost", (e) => e.preventDefault());
	canvas.addEventListener("webglcontextrestored", () => location.reload());

	for (const key of Object.keys(sim.params) as (keyof typeof sim.params)[]) {
		if (params.has(key)) sim.params[key] = Number(params.get(key));
	}
	const baseScouts = sim.params.scouts;
	const spread = Number(params.get("spread")) || 0.06;

	const mulberry = (seed: number) => () => {
		seed = (seed + 0x6d2b79f5) | 0;
		let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
	const fromHash = /^#specimen-(\d{1,4})$/.exec(location.hash);
	let specimenNo = fromHash ? Number(fromHash[1]) : 1 + Math.floor(Math.random() * 9999);
	let stamped = false;

	const rand = (seed: number) => {
		const x = Math.sin(seed * 9301.13) * 43758.5453;
		return x - Math.floor(x);
	};

	const workNodes: Node[] = specimens.map((s, i) => ({
		id: s.id,
		label: s.name,
		sub: s.sub,
		no: s.no,
		x: s.x,
		y: s.y,
		weight: s.weight,
		specimen: s,
		reachedAt: null,
		boostUntil: 0,
		seed: rand(i + 1),
		angle: rand(i + 7) * Math.PI,
		thin: false,
	}));

	const tokyoNodes: Node[] = tokyo.map(([name, x, y], i) => ({
		id: `tokyo-${i}`,
		label: name,
		sub: "",
		no: String(i + 1).padStart(2, "0"),
		x: x * 1.08,
		y: y * 1.08,
		weight: name === "Tokyo" ? 0.6 : 0.3,
		reachedAt: null,
		boostUntil: 0,
		seed: rand(i + 31),
		angle: rand(i + 57) * Math.PI,
		thin: false,
	}));

	let mode: "work" | "tokyo" = "work";
	let nodes = workNodes;
	let crumbs: Crumb[] = [];
	let openId: string | null = null;
	let now = 0;
	let dpr = 1;
	let dprScale = 1;
	let width = 0;
	let height = 0;
	let compact = false;
	const plateTarget = { x: 0, y: 0, r: 1 };
	const view = { x: 0, y: 0, r: 1 };
	let lastMove = -1e9;
	let lastInput = 0;
	let pointer = { x: -1e4, y: -1e4, inside: false };
	let lightLevel = 0;
	let hintStage = -1;
	let pulse: { from: Node; to: Node; start: number } | null = null;
	let allReachedAt: number | null = null;
	let snapshotPending = false;
	let pregrowing = 0;

	const simUnits = (x: number, y: number) => [simSize / 2 + x * sim.radius, simSize / 2 + y * sim.radius] as [number, number];
	const toScreen = (x: number, y: number) => [view.x + x * view.r, view.y + y * view.r] as [number, number];
	const toUnit = (sx: number, sy: number) => [(sx - view.x) / view.r, (sy - view.y) / view.r] as [number, number];
	const hours = () => sim.frame / 60;
	const fmtHours = (h: number) => h.toFixed(1).padStart(4, "0");
	const flakeSize = (weight: number) => 6 + weight * 13;
	const flakeScreen = (weight: number) => (flakeSize(weight) * view.r) / 1024 / 0.485;

	function layout() {
		width = innerWidth;
		height = innerHeight;
		compact = width < 980 || height > width * 1.15;
		document.documentElement.classList.toggle("compact", compact);
		const cap = compact ? 1.5 : width > 1700 ? 1.25 : 1.5;
		dpr = Math.min(devicePixelRatio || 1, cap) * dprScale;
		canvas.width = Math.round(width * dpr);
		canvas.height = Math.round(height * dpr);
		if (compact) {
			const top = masthead.getBoundingClientRect().bottom + 14;
			if (openId !== null) {
				const room = height * 0.4;
				plateTarget.r = Math.max(70, Math.min(width * 0.45, room / 2 - 14));
				plateTarget.x = width / 2;
				plateTarget.y = room / 2 + 6;
			} else {
				const room = height - top - legend.offsetHeight - 110;
				plateTarget.r = Math.max(90, Math.min(width * 0.45, room / 2));
				plateTarget.x = width / 2;
				plateTarget.y = top + plateTarget.r;
			}
		} else if (openId !== null) {
			const room = width - 440 - 32;
			plateTarget.r = Math.min(height * 0.43, room / 2 - 40);
			plateTarget.x = room / 2 + 8;
			plateTarget.y = height / 2;
		} else {
			plateTarget.r = Math.min(height * 0.41, (width - 520) / 2);
			plateTarget.x = width / 2;
			plateTarget.y = height / 2 + 8;
		}
		document.documentElement.classList.toggle("card-open", openId !== null);
		labels.toggleAttribute("aria-hidden", compact);
		for (const b of labels.querySelectorAll("button")) b.tabIndex = compact ? -1 : 0;
		if (view.r === 1) Object.assign(view, plateTarget);
	}

	function el<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string, text?: string) {
		const e = document.createElement(tag);
		if (className) e.className = className;
		if (text !== undefined) e.textContent = text;
		return e;
	}

	function buildLabels() {
		labels.replaceChildren();
		legend.replaceChildren();
		for (const node of nodes) {
			const b = el("button", "label");
			b.type = "button";
			b.dataset.id = node.id;
			b.append(el("span", "no", node.no), el("span", "name", node.label), el("span", "sub", node.sub));
			b.addEventListener("click", (e) => {
				e.stopPropagation();
				if (mode === "tokyo") return feed(node);
				openCard(node.id, null);
			});
			node.el = b;
			labels.append(b);
			if (mode === "work") {
				const li = el("li");
				const lb = el("button");
				lb.type = "button";
				lb.dataset.id = node.id;
				lb.append(el("span", "no", node.no), el("span", "nm", node.label));
				lb.addEventListener("click", () => openCard(node.id, null));
				li.append(lb);
				legend.append(li);
			}
		}
	}

	function food(): Food[] {
		const unit = simSize / 1024;
		const list: Food[] = nodes.map((n) => {
			const [x, y] = simUnits(n.x, n.y);
			const waiting = n.reachedAt === null || n.thin ? Math.min(4, Math.max(0, (hours() - 3) / 3)) : 0;
			const kept = n.reachedAt !== null ? 1.6 : 1;
			const boost = (n.boostUntil > now ? 2.6 : kept) + waiting;
			const size = flakeSize(n.weight) * unit;
			return {
				x,
				y,
				strength: (0.25 + n.weight) * boost * (n.id === "origin" ? 0.5 : 1),
				radius: size * sim.params.reach,
				angle: n.angle,
				seed: n.seed,
				size,
				alpha: Math.min(1, sim.reveal * 1.2),
			};
		});
		for (const c of crumbs) {
			const age = (now - c.born) / 45000;
			const [x, y] = simUnits(c.x, c.y);
			list.push({ x, y, strength: 0.8 * Math.max(0, 1 - age), radius: 7 * unit, angle: c.angle, seed: c.seed, size: 7 * unit * Math.max(0.2, 1 - age * 0.8), alpha: Math.max(0, 1 - age) });
		}
		return list;
	}

	function feed(node: Node) {
		node.boostUntil = now + 10000;
		addLog(`${fmtHours(hours())} h`, `fed ${mode === "work" ? `No. ${node.no}` : node.label}`);
	}

	function addLog(time: string, text: string) {
		const li = el("li");
		li.append(el("span", "", time), el("span", "", text));
		log.prepend(li);
		while (log.children.length > 5) log.lastElementChild!.remove();
	}

	let announceTimer = 0;
	function say(text: string) {
		clearTimeout(announceTimer);
		announceTimer = window.setTimeout(() => {
			announce.textContent = text;
		}, 400);
	}

	function markReached(node: Node) {
		node.reachedAt = hours();
		node.el?.classList.add("reached");
		legend.querySelector(`[data-id="${node.id}"]`)?.classList.add("reached");
		addLog(`${fmtHours(node.reachedAt)} h`, mode === "work" ? `reached No. ${node.no} ${node.label}` : `reached ${node.label}`);
		const count = nodes.filter((n) => n.reachedAt !== null).length;
		tally.textContent = `${count} / ${nodes.length} reached`;
		if (mode === "work" && count >= 2) setHint(1);
		if (count === nodes.length) {
			allReachedAt = now;
			addLog(`${fmtHours(hours())} h`, mode === "work" ? "all work connected · pruning" : "every city connected");
			say(mode === "work" ? "The organism has reached every piece of work." : "Every city is connected.");
			if (mode === "tokyo") $("#btn-rail").hidden = false;
		}
	}

	const hints = touch
		? [
				"Inoculated at No. 00, a first computer. It has no brain. Give it a moment.",
				"Drag across the agar: it shies away from light.",
				"Tap the agar to drop an oat flake. Tap a number to read it.",
				"Open the map to see every route it has found.",
			]
		: [
				"Inoculated at No. 00, a first computer. It has no brain. Give it a moment.",
				"Move across the agar: your cursor is a lamp, and it shies away from light.",
				"Click the agar to drop an oat flake. Click any label to read it.",
				"Open the map to see every route it has found.",
			];

	function setHint(stage: number) {
		if (stage <= hintStage) return;
		hintStage = stage;
		hint.classList.remove("in");
		setTimeout(() => {
			hint.textContent = hints[stage]!;
			hint.classList.add("in");
		}, 60);
	}

	function setInert(on: boolean, keep: Element) {
		for (const node of [labels, masthead, logBox, $(".bench"), legend, card, map, $("#tokyo-banner"), $("#text"), $(".skip")]) {
			if (node === keep) continue;
			node.toggleAttribute("inert", on);
		}
	}

	function openCard(id: string, from: Node | null) {
		const node = workNodes.find((n) => n.id === id);
		const s = node?.specimen;
		if (!node || !s) return;
		if (!map.hidden) toggleMap(false, true);
		if (from && !reduced) pulse = { from, to: node, start: now };
		openId = id;
		lastInput = now;
		const neighbours = veins
			.filter(([a, b]) => a === id || b === id)
			.map(([a, b]) => workNodes.find((n) => n.id === (a === id ? b : a))!)
			.sort((a, b) => Number(a.no) - Number(b.no));
		const inner = el("div", "card-inner");
		const head = el("header", "card-head");
		head.append(el("span", "", `No. ${s.no}`), el("span", "", node.reachedAt !== null ? `reached t + ${fmtHours(node.reachedAt)} h` : "the organism is on its way"));
		const close = el("button", "close", "Close");
		close.type = "button";
		close.addEventListener("click", closeCard);
		head.append(close);
		inner.append(head, el("p", "kicker", s.kicker));
		const h2 = el("h2", "", s.title);
		h2.id = "card-title";
		inner.append(h2, el("p", "subject", s.name));
		for (const p of s.body) inner.append(el("p", "", p));
		if (s.facts) {
			const dl = el("dl", "facts");
			for (const f of s.facts) {
				const d = el("div");
				d.append(el("dt", "", f.value), el("dd", "", f.label));
				dl.append(d);
			}
			inner.append(dl);
		}
		if (s.across) {
			const sec = el("section", "across");
			sec.append(el("p", "label-sm", "Across the stack"));
			for (const a of s.across) {
				const row = el("div");
				row.append(el("h3", "", a.title), el("p", "", a.text));
				sec.append(row);
			}
			inner.append(sec);
		}
		if (s.quote) inner.append(el("blockquote", "", s.quote));
		if (s.links) {
			const p = el("p", "links");
			for (const l of s.links) {
				const a = el("a", "", l.label);
				a.href = l.href;
				if (l.href.startsWith("http")) {
					a.target = "_blank";
					a.rel = "noopener";
				}
				p.append(a);
			}
			inner.append(p);
		}
		const nav = el("nav", "follow");
		nav.setAttribute("aria-label", "Follow a vein to related work");
		nav.append(el("p", "label-sm", "Follow a vein"));
		for (const n of neighbours) {
			const b = el("button");
			b.type = "button";
			b.dataset.go = n.id;
			b.append(el("span", "", n.no), document.createTextNode(n.label));
			b.addEventListener("click", () => openCard(n.id, node));
			nav.append(b);
		}
		inner.append(nav);
		card.replaceChildren(inner);
		card.hidden = false;
		card.setAttribute("aria-labelledby", "card-title");
		card.setAttribute("aria-modal", String(compact));
		requestAnimationFrame(() => card.classList.add("open"));
		document.querySelectorAll<HTMLElement>(".label, #legend button").forEach((l) => l.classList.toggle("active", l.dataset.id === id));
		if (node.reachedAt === null) feed(node);
		close.focus({ preventScroll: true });
		if (compact) setInert(true, card);
		setHint(2);
		layout();
	}

	function closeCard() {
		const id = openId;
		openId = null;
		card.classList.remove("open");
		setInert(false, card);
		setTimeout(() => {
			if (!openId) card.hidden = true;
		}, 350);
		document.querySelectorAll(".label, #legend button").forEach((l) => l.classList.remove("active"));
		layout();
		if (id) (compact ? legend.querySelector<HTMLElement>(`[data-id="${id}"]`) : workNodes.find((n) => n.id === id)?.el)?.focus({ preventScroll: true });
	}

	function renderMapList() {
		const list = map.querySelector(".map-stations")!;
		list.replaceChildren();
		for (const n of workNodes) {
			const li = el("li");
			const b = el("button");
			b.type = "button";
			b.append(el("span", "no", n.no), el("span", "nm", n.label), el("span", "st", n.reachedAt !== null ? `t + ${fmtHours(n.reachedAt)} h` : "not yet"));
			b.addEventListener("click", () => openCard(n.id, null));
			li.append(b);
			list.append(li);
		}
		snapshotPending = true;
	}

	function drawSnapshot() {
		const shot = map.querySelector<HTMLCanvasElement>("canvas")!;
		const size = 720;
		shot.width = size;
		shot.height = size;
		const ctx = shot.getContext("2d")!;
		const r = view.r * dpr * 1.04;
		ctx.clearRect(0, 0, size, size);
		ctx.save();
		ctx.beginPath();
		ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
		ctx.clip();
		ctx.drawImage(canvas, view.x * dpr - r, view.y * dpr - r, r * 2, r * 2, 0, 0, size, size);
		ctx.restore();
		ctx.font = "600 20px 'Geist Mono', monospace";
		ctx.textAlign = "center";
		ctx.textBaseline = "middle";
		for (const n of workNodes) {
			const x = size / 2 + (n.x * size) / 2 / 1.04;
			const y = size / 2 + (n.y * size) / 2 / 1.04;
			ctx.fillStyle = "rgba(20,18,14,0.86)";
			ctx.beginPath();
			ctx.arc(x, y - 30, 17, 0, Math.PI * 2);
			ctx.fill();
			ctx.fillStyle = n.reachedAt !== null ? "#ffd95a" : "#b8ad94";
			ctx.fillText(n.no, x, y - 29);
		}
	}

	let mapReturn: HTMLElement | null = null;
	function toggleMap(show = map.hidden, silent = false) {
		if (show === !map.hidden) return;
		map.hidden = !show;
		$("#btn-map").setAttribute("aria-expanded", String(show));
		if (show) {
			mapReturn = document.activeElement as HTMLElement | null;
			if (openId) closeCard();
			renderMapList();
			setInert(true, map);
			$("#map-close").focus();
			hintStage = Math.max(hintStage, 3);
		} else {
			setInert(false, map);
			if (!silent) (mapReturn && mapReturn !== document.body ? mapReturn : $("#btn-map")).focus({ preventScroll: true });
		}
	}

	function drawRail() {
		const pos = (name: string) => {
			const n = tokyoNodes.find((t) => t.label === name)!;
			return toScreen(n.x, n.y).map((v) => v.toFixed(1)).join(",");
		};
		railSvg.innerHTML = rail.map((line) => `<polyline points="${line.map(pos).join(" ")}"/>`).join("");
	}

	function setMode(next: "work" | "tokyo") {
		mode = next;
		nodes = next === "work" ? workNodes : tokyoNodes;
		for (const n of nodes) n.reachedAt = null;
		crumbs = [];
		streak.clear();
		allReachedAt = null;
		sim.params.scouts = baseScouts;
		sim.params.starve = 1;
		if (openId) closeCard();
		document.documentElement.dataset.mode = next;
		sim.seed(simSize * spread, 0, mulberry(specimenNo * 7919));
		stamped = false;
		$("#stamp").hidden = true;
		log.replaceChildren();
		addLog("00.0 h", next === "work" ? "inoculated at No. 00" : "inoculated at Tokyo");
		tally.textContent = `0 / ${nodes.length} reached`;
		$("#tokyo-banner").hidden = next !== "tokyo";
		$("#btn-rail").hidden = true;
		railSvg.classList.remove("on");
		railSvg.replaceChildren();
		$("#btn-rail").setAttribute("aria-pressed", "false");
		buildLabels();
		layout();
		if (reduced) {
			sim.reveal = 1;
			pregrowing = 1400;
		}
	}

	const streak = new Map<string, number>();

	function probe() {
		const result = sim.readProbe();
		nodes.forEach((n, i) => {
			const r = result[i];
			if (!r) return;
			if (n.reachedAt !== null) {
				n.thin = r.vein < 0.1;
				return;
			}
			const run = r.vein > 0.25 || r.swarm > 0.5 ? (streak.get(n.id) ?? 0) + 1 : 0;
			streak.set(n.id, run);
			if (run >= 3) markReached(n);
		});
		const waiting = nodes.filter((n) => n.reachedAt === null || n.thin).sort((a, b) => b.weight - a.weight)[0];
		if (waiting && hours() > 2) {
			const [tx, ty] = simUnits(waiting.x, waiting.y);
			sim.scout = { x: tx, y: ty, pull: 1 };
		} else sim.scout = { x: 0, y: 0, pull: 0 };
	}

	type Slot = { n: Node; y: number; h: number };

	function placeColumn(list: Slot[], min: number, max: number) {
		list.sort((a, b) => a.y - b.y);
		let cursor = min;
		for (const item of list) {
			item.y = Math.max(item.y - item.h / 2, cursor);
			cursor = item.y + item.h + 10;
		}
		let limit = max;
		for (let i = list.length - 1; i >= 0; i--) {
			const item = list[i]!;
			if (item.y + item.h > limit) item.y = limit - item.h;
			limit = item.y - 10;
		}
	}

	let leaderKey = "";

	function positionLabels() {
		if (compact || mode === "tokyo") {
			for (const n of nodes) {
				if (!n.el) continue;
				const [x, y] = toScreen(n.x, n.y);
				const off = flakeScreen(n.weight) + 3;
				n.el.style.transform = `translate(${(x + off).toFixed(1)}px, ${(y - 11).toFixed(1)}px)`;
				n.el.dataset.side = "inline";
			}
			const ring = activeRing();
			if (leaderKey !== ring) {
				leaderKey = ring;
				leaders.innerHTML = ring;
			}
			return;
		}
		const mast = masthead.getBoundingClientRect();
		const logR = logBox.getBoundingClientRect();
		const bottom = height - 100;
		const left: Slot[] = [];
		const right: Slot[] = [];
		for (const n of nodes) {
			if (!n.el) continue;
			const ang = Math.atan2(n.y, n.x || 1e-6);
			const side = Math.abs(ang) > Math.PI / 2 || (n.x === 0 && n.y > 0) ? left : right;
			const rimY = view.y + Math.sin(ang) * view.r * 1.06;
			side.push({ n, y: rimY, h: n.el.offsetHeight || 40 });
		}
		placeColumn(left, Math.max(mast.bottom + 20, 24), bottom);
		placeColumn(right, Math.max(logR.bottom + 16, 24), bottom);
		const parts: string[] = [];
		const gap = 46;
		for (const [side, list] of [["left", left], ["right", right]] as const) {
			for (const item of list) {
				const n = item.n;
				const [fx, fy] = toScreen(n.x, n.y);
				const lx = side === "left" ? view.x - view.r - gap : view.x + view.r + gap;
				n.el!.dataset.side = side;
				n.el!.style.transform = `translate(${lx.toFixed(1)}px, ${item.y.toFixed(1)}px)`;
				const ly = item.y + 11;
				const ang = Math.atan2(fy - view.y, fx - view.x);
				const off = flakeScreen(n.weight) + 4;
				const sx = fx + Math.cos(ang) * off;
				const sy = fy + Math.sin(ang) * off;
				const rx = view.x + Math.cos(ang) * view.r * 1.05;
				const ry = view.y + Math.sin(ang) * view.r * 1.05;
				const edge = side === "left" ? lx + 6 : lx - 6;
				const cls = `${n.reachedAt !== null ? "on" : ""}${openId === n.id ? " active" : ""}`;
				parts.push(`<g class="${cls}"><polyline points="${sx.toFixed(1)},${sy.toFixed(1)} ${rx.toFixed(1)},${ry.toFixed(1)} ${edge.toFixed(1)},${ly.toFixed(1)}"/><circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="1.8"/></g>`);
			}
		}
		const key = parts.join("") + activeRing();
		if (key !== leaderKey) {
			leaderKey = key;
			leaders.innerHTML = key;
		}
	}

	function activeRing() {
		const n = openId ? workNodes.find((w) => w.id === openId) : undefined;
		if (!n || mode !== "work") return "";
		const [x, y] = toScreen(n.x, n.y);
		return `<circle class="ring" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(flakeScreen(n.weight) + 10).toFixed(1)}"/>`;
	}

	canvas.addEventListener("pointermove", (e) => {
		if (e.pointerType === "touch" && e.buttons === 0) return;
		pointer = { x: e.clientX, y: e.clientY, inside: true };
		lastMove = now;
		lastInput = now;
	});
	canvas.addEventListener("pointerdown", (e) => {
		pointer = { x: e.clientX, y: e.clientY, inside: true };
		lastMove = now;
		lastInput = now;
	});
	canvas.addEventListener("pointerleave", () => {
		pointer.inside = false;
	});
	canvas.addEventListener("click", (e) => {
		lastInput = now;
		intro.classList.add("gone");
		const [ux, uy] = toUnit(e.clientX, e.clientY);
		const d = Math.hypot(ux, uy);
		if (d > 0.97) {
			if (openId) closeCard();
			return;
		}
		const hitR = touch ? 0.1 : 0.06;
		const hit = nodes.find((n) => Math.hypot(n.x - ux, n.y - uy) < hitR);
		if (hit) {
			if (mode === "work") openCard(hit.id, null);
			else feed(hit);
			return;
		}
		if (openId && compact) return closeCard();
		crumbs.push({ x: ux, y: uy, born: now, seed: Math.random(), angle: Math.random() * Math.PI });
		if (crumbs.length > 8) crumbs.shift();
		addLog(`${fmtHours(hours())} h`, "oat flake dropped");
		if (hintStage >= 1) setHint(2);
	});

	addEventListener("keydown", (e) => {
		lastInput = now;
		intro.classList.add("gone");
		if (e.key === "Escape") {
			if (document.documentElement.classList.contains("reading")) $("#text-close").click();
			else if (!map.hidden) toggleMap(false);
			else if (openId) closeCard();
			return;
		}
		if (e.metaKey || e.ctrlKey || e.altKey) return;
		if ((e.key === "m" || e.key === "M") && !document.documentElement.classList.contains("reading")) toggleMap();
		const reading = document.documentElement.classList.contains("reading");
		if (e.key === "Tab" && (reading || !map.hidden || (openId && compact))) {
			const scope = reading ? $("#text") : !map.hidden ? map : card;
			const focusables = [...scope.querySelectorAll<HTMLElement>("button, a[href]")];
			const first = focusables[0];
			const lastEl = focusables[focusables.length - 1];
			if (!first || !lastEl) return;
			if (e.shiftKey && document.activeElement === first) {
				e.preventDefault();
				lastEl.focus();
			} else if (!e.shiftKey && document.activeElement === lastEl) {
				e.preventDefault();
				first.focus();
			}
		}
	});
	addEventListener("resize", layout);
	$("#btn-map").addEventListener("click", () => toggleMap());
	$("#map-close").addEventListener("click", () => toggleMap(false));
	$("#btn-regrow").addEventListener("click", () => {
		specimenNo = 1 + Math.floor(Math.random() * 9999);
		setMode(mode);
	});
	$("#btn-tokyo").addEventListener("click", () => {
		toggleMap(false, true);
		setMode("tokyo");
		$("#btn-back").focus();
	});
	$("#btn-back").addEventListener("click", () => setMode("work"));
	$("#btn-rail").addEventListener("click", () => {
		const on = !railSvg.classList.contains("on");
		railSvg.classList.toggle("on", on);
		$("#btn-rail").setAttribute("aria-pressed", String(on));
		drawRail();
	});
	const text = $("#text");
	const openReading = () => {
		if (openId) closeCard();
		if (!map.hidden) toggleMap(false, true);
		text.hidden = false;
		document.documentElement.classList.add("reading");
		setInert(true, text);
		$("#text-close").focus();
	};
	$("#btn-text").addEventListener("click", openReading);
	$(".skip").addEventListener("click", (e) => {
		e.preventDefault();
		openReading();
	});
	$("#text-close").addEventListener("click", () => {
		document.documentElement.classList.remove("reading");
		text.hidden = true;
		setInert(false, text);
		$("#btn-text").focus();
	});

	let last = performance.now();
	let probeTick = 0;
	let rate = small ? 60 : 120;
	let acc = 0;
	let slow = 0;
	const start = last;
	const intro = $("#intro");
	let clockMs = 0;

	function frame(t: number, draw = true) {
		const dt = Math.min(64, t - last);
		last = t;
		now = t;
		const k = 1 - Math.exp(-dt / 160);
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
		if (!reduced) sim.reveal = Math.min(1, Math.max(0, (elapsed - 100) / 900));
		if (elapsed > 1700) intro.classList.add("gone");
		if (hintStage < 0 && elapsed > 1200) setHint(0);

		if (allReachedAt !== null && !stamped && now - allReachedAt > 9000) {
			stamped = true;
			if (mode === "work") {
				const stamp = $("#stamp");
				stamp.querySelector(".stamp-no")!.textContent = `Specimen No. ${String(specimenNo).padStart(4, "0")}`;
				stamp.querySelector(".stamp-t")!.textContent = `fixed at t + ${fmtHours(hours())} h · every piece of work connected`;
				stamp.hidden = false;
				addLog(`${fmtHours(hours())} h`, `specimen fixed · No. ${String(specimenNo).padStart(4, "0")}`);
			} else {
				railSvg.classList.add("on");
				$("#btn-rail").setAttribute("aria-pressed", "true");
				drawRail();
				say("The real rail lines are drawn over the network for comparison.");
			}
		}
		if (allReachedAt !== null) {
			const p = Math.min(1, (now - allReachedAt) / 8000);
			sim.params.scouts = baseScouts * (1 - p * 0.9);
			sim.params.starve = 1 - p * 0.75;
		}

		crumbs = crumbs.filter((c) => now - c.born < 45000);
		sim.setFood(food());
		if (pregrowing > 0) {
			const batch = Math.min(pregrowing, capture ? 200 : 60);
			for (let i = 0; i < batch; i++) {
				sim.step();
				if (i % 30 === 0) probe();
			}
			pregrowing -= batch;
		}
		const idle = allReachedAt !== null && now - lastInput > 40000;
		const pace = reduced || idle ? 20 : rate;
		if (elapsed > 200) acc += (dt / 1000) * pace;
		acc = Math.min(acc, 6);
		const steps = Math.min(Math.floor(acc), 4);
		acc -= steps;
		for (let i = 0; i < steps; i++) sim.step();
		if (++probeTick % 12 === 0) probe();

		if (!capture) {
			slow = slow * 0.96 + (dt > 26 ? 0.04 : 0);
			if (slow > 0.6) {
				slow = 0;
				if (rate > 60) rate = 60;
				else if (dprScale > 0.6) {
					dprScale *= 0.8;
					layout();
				}
			}
		}

		if (pulse) {
			const p = (now - pulse.start) / 1600;
			if (p > 1) {
				pulse = null;
				sim.pulse = null;
			} else {
				sim.pulse = { a: simUnits(pulse.from.x, pulse.from.y), b: simUnits(pulse.to.x, pulse.to.y), t: p * p * (3 - 2 * p) };
			}
		}

		if (draw) {
			sim.render(canvas.width, canvas.height, t / 1000);
			if (snapshotPending) {
				snapshotPending = false;
				drawSnapshot();
			}
			positionLabels();
			if (railSvg.classList.contains("on")) drawRail();
			const stamp = $("#stamp");
			if (!stamp.hidden) stamp.style.transform = `translate(${(view.x - view.r * 0.36).toFixed(1)}px, ${(view.y + view.r * 0.75).toFixed(1)}px)`;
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
	if (reduced) intro.classList.add("gone");
	if (capture) advance(1);
	else requestAnimationFrame((next) => frame(next));

	Object.assign(window, { forage: { sim, nodes: () => nodes, openCard, closeCard, toggleMap, setMode, advance, point, layout } });
}

if (typeof window !== "undefined") boot();
