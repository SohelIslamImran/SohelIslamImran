import { person, rail, specimens, tokyo, veins, type Specimen } from "./content";
import { analyse, route, type Network, type Site } from "./network";
import { Physarum, netSize, type Food } from "./sim";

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
	const still = $<HTMLImageElement>("#still");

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
	let stampAt: [number, number] = [-0.36, 0.75];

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
	let pulse: { from: Node; to: Node; start: number; path: boolean } | null = null;
	let allReachedAt: number | null = null;
	let announcedWhole = false;
	let connectedHours = 0;
	let history: { h: number; r: Uint8Array }[] = [];
	let snapshotPending = false;
	let pregrowing = 0;

	const simUnits = (x: number, y: number) => [simSize / 2 + x * sim.radius, simSize / 2 + y * sim.radius] as [number, number];
	const toScreen = (x: number, y: number) => [view.x + x * view.r, view.y + y * view.r] as [number, number];
	const toUnit = (sx: number, sy: number) => [(sx - view.x) / view.r, (sy - view.y) / view.r] as [number, number];
	const hours = () => sim.frame / 60;
	const fmtHours = (h: number) => h.toFixed(1).padStart(4, "0");
	const flakeSize = (weight: number) => 8 + weight * 18;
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
		if (!compact) labels.toggleAttribute("inert", openId !== null);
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
			if (mode === "work") {
				const dots = Math.max(1, Math.round(node.weight * 5));
				const impact = el("span", "impact");
				const bar = el("span", "", "●".repeat(dots) + "○".repeat(5 - dots));
				bar.setAttribute("aria-hidden", "true");
				impact.append(el("span", "", "impact"), bar, el("span", "sr-only", `impact ${dots} of 5`));
				b.append(impact);
			}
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
		addLog(`${fmtHours(node.reachedAt)} h`, mode === "work" ? `connected No. ${node.no} ${node.label}` : `connected ${node.label}`);
		say(mode === "work" ? `The organism has connected No. ${node.no}, ${node.label}.` : `${node.label} is connected.`);
		if (mode === "work" && nodes.filter((n) => n.reachedAt !== null).length >= 3) setHint(1);
	}

	const hints = touch
		? [
				"A slime mould is growing from No. 00. Each oat flake is a piece of my work, sized by impact.",
				"Drag across the agar: it shies away from light.",
				"Tap the agar to drop an oat flake. Tap a number to read it.",
				"Open the map to see every route it has found.",
			]
		: [
				"A slime mould, Physarum, is growing from No. 00. Each oat flake is a piece of my work, sized by impact.",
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
			if (compact) setTimeout(() => hint.classList.remove("in"), 6000);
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
		if (from && !reduced) pulse = { from, to: node, start: now, path: routeBetween(from, node) };
		openId = id;
		focusStart = now;
		lastInput = now;
		const linked = linkedTo(id);
		const neighbours = linked.list.sort((a, b) => Number(a.no) - Number(b.no));
		const inner = el("div", "card-inner");
		const head = el("header", "card-head");
		head.append(el("span", "", `No. ${s.no}`), el("span", "", node.reachedAt === null ? "the organism is on its way" : node.thin ? "its vein has thinned, regrowing" : `connected t + ${fmtHours(node.reachedAt)} h`));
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
		nav.setAttribute("aria-label", linked.grown ? "Follow a vein to connected work" : "Related work");
		nav.append(el("p", "label-sm", linked.grown ? "Follow a vein" : "Related work, not yet connected"));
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

	const replay = $<HTMLInputElement>("#replay");
	const replayT = $("#replay-t");

	function syncReplay() {
		const label = replay.closest("label")!;
		label.hidden = history.length < 2;
		replay.max = String(history.length);
		replay.value = replay.max;
		replayT.textContent = "now";
	}

	replay.addEventListener("input", () => {
		const k = Number(replay.value);
		if (k >= history.length) {
			replayT.textContent = "now";
			snapshotPending = true;
			return;
		}
		const frame = history[k]!;
		replayT.textContent = `t + ${fmtHours(frame.h)} h`;
		drawReplay(frame.r);
	});

	function drawReplay(r: Uint8Array) {
		const shot = map.querySelector<HTMLCanvasElement>("canvas")!;
		const size = 720;
		const ctx = shot.getContext("2d")!;
		const image = new ImageData(netSize, netSize);
		for (let i = 0; i < r.length; i++) {
			const v = Math.min(1, r[i]! / 160);
			image.data.set([224 - v * 40, 210 - v * 100, 172 - v * 160, 255], i * 4);
		}
		const tile = document.createElement("canvas");
		tile.width = netSize;
		tile.height = netSize;
		tile.getContext("2d")!.putImageData(image, 0, 0);
		const cell = simSize / netSize;
		const span = (sim.radius * 2 * 1.04) / cell;
		const from = netSize / 2 - span / 2;
		ctx.clearRect(0, 0, size, size);
		ctx.save();
		ctx.beginPath();
		ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
		ctx.clip();
		ctx.fillStyle = "#14120e";
		ctx.fillRect(0, 0, size, size);
		ctx.imageSmoothingEnabled = true;
		ctx.drawImage(tile, from, from, span, span, 0, 0, size, size);
		ctx.restore();
		drawStations(ctx, size);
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
		drawStations(ctx, size);
	}

	function drawStations(ctx: CanvasRenderingContext2D, size: number) {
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
			syncReplay();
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
		network = null;
		netPixels = null;
		history = [];
		announcedWhole = false;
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
		tally.textContent = `0 / ${nodes.length} connected`;
		$("#tokyo-banner").hidden = next !== "tokyo";
		$("#btn-rail").hidden = true;
		railSvg.classList.remove("on");
		railSvg.replaceChildren();
		$("#btn-rail").setAttribute("aria-pressed", "false");
		buildLabels();
		layout();
		still.hidden = true;
		if (reduced) {
			sim.reveal = 1;
			if (!showBaked()) pregrowing = 1400;
		} else pregrowing = 140;
	}

	type Baked = { no: number; mode: "work" | "tokyo"; file: string; reached: Record<string, number>; edges: [string, string][]; at: number; stamp: [number, number] };
	let baked: Baked[] = [];
	let bakedTurn = 0;
	let stillHours = 0;

	function showBaked() {
		const list = baked.filter((b) => b.mode === mode);
		if (list.length === 0) return false;
		const b = list[bakedTurn++ % list.length]!;
		specimenNo = b.no;
		stillHours = b.at;
		still.src = `./specimens/${b.file}`;
		still.hidden = false;
		for (const n of nodes) {
			const h = b.reached[n.id];
			if (h === undefined || h < 0) continue;
			n.reachedAt = h;
			n.el?.classList.add("reached");
			legend.querySelector(`[data-id="${n.id}"]`)?.classList.add("reached");
		}
		const index = (id: string) => nodes.findIndex((n) => n.id === id);
		network = { connected: nodes.map(() => true), edges: b.edges.map(([x, y]) => [index(x), index(y)] as [number, number]).filter(([x, y]) => x >= 0 && y >= 0), cells: 0 };
		tally.textContent = `${nodes.length} / ${nodes.length} connected`;
		addLog(`${fmtHours(b.at)} h`, mode === "work" ? "every piece of work connected" : "every city connected");
		allReachedAt = now;
		announcedWhole = true;
		stamped = true;
		if (mode === "work") {
			const stamp = $("#stamp");
			stamp.querySelector(".stamp-no")!.textContent = `Specimen No. ${String(b.no).padStart(4, "0")}`;
			stamp.querySelector(".stamp-t")!.textContent = `all work connected · t + ${fmtHours(b.at)} h`;
			stampAt = b.stamp;
			stamp.hidden = false;
		} else {
			$("#btn-rail").hidden = false;
			railSvg.classList.add("on");
			$("#btn-rail").setAttribute("aria-pressed", "true");
			drawRail();
		}
		return true;
	}

	const streak = new Map<string, number>();
	let network: Network | null = null;
	let netPixels: Uint8Array | null = null;
	const threshold = Number(params.get("threshold")) || 30;

	function sites(): Site[] {
		const cell = simSize / netSize;
		return nodes.map((n) => {
			const [x, y] = simUnits(n.x, n.y);
			return { x: x / cell, y: y / cell, r: ((flakeSize(n.weight) * simSize) / 1024 / cell) * 1.25 };
		});
	}

	function probe(wait = capture) {
		const pixels = sim.readNetwork(wait);
		if (!pixels) return;
		netPixels = pixels;
		if (mode === "work" && hours() - (history.at(-1)?.h ?? -9) >= 1.5 && history.length < 60) {
			const r = new Uint8Array(netSize * netSize);
			for (let i = 0; i < r.length; i++) r[i] = pixels[i * 4]!;
			history.push({ h: hours(), r });
		}
		const origin = Math.max(0, nodes.findIndex((n) => n.id === "origin" || n.label === "Tokyo"));
		network = analyse(pixels, sites(), origin, threshold);
		const net = network;
		nodes.forEach((n, i) => {
			const on = net.connected[i]!;
			if (n.reachedAt !== null) {
				n.thin = !on;
				return;
			}
			const run = on ? (streak.get(n.id) ?? 0) + 1 : 0;
			streak.set(n.id, run);
			if (run >= 2) markReached(n);
		});
		tally.textContent = `${nodes.filter((n) => n.reachedAt !== null && !n.thin).length} / ${nodes.length} connected`;
		const whole = nodes.every((n) => n.reachedAt !== null && !n.thin);
		if (whole && allReachedAt === null) {
			allReachedAt = now;
			connectedHours = hours();
			if (!announcedWhole) {
				announcedWhole = true;
				addLog(`${fmtHours(hours())} h`, mode === "work" ? "every piece of work connected" : "every city connected");
				say(mode === "work" ? "The organism has connected every piece of work." : "Every city is connected.");
				if (mode === "tokyo") $("#btn-rail").hidden = false;
			}
		} else if (!whole && allReachedAt !== null && !stamped) {
			allReachedAt = null;
			sim.params.scouts = baseScouts;
			sim.params.starve = 1;
		}
		const linked = nodes.filter((n, i) => net.connected[i]);
		const waiting = nodes
			.filter((n, i) => !net.connected[i])
			.map((n) => ({ n, d: Math.min(...linked.map((m) => Math.hypot(m.x - n.x, m.y - n.y))) - n.weight * 0.2 }))
			.sort((a, b) => a.d - b.d)[0];
		if (waiting && hours() > 2) {
			const [tx, ty] = simUnits(waiting.n.x, waiting.n.y);
			sim.scout = { x: tx, y: ty, pull: 1 };
		} else sim.scout = { x: 0, y: 0, pull: 0 };
	}

	function clearSpot(): [number, number] {
		const fallback: [number, number] = [-0.36, 0.75];
		if (!netPixels) return fallback;
		const cell = simSize / netSize;
		const toCell = (u: number) => (simSize / 2 + u * sim.radius) / cell;
		const hw = Math.min(0.5, 125 / view.r);
		const hh = Math.min(0.15, 30 / view.r);
		let best = fallback;
		let score = Infinity;
		for (let uy = -0.8; uy <= 0.8; uy += 0.05) {
			for (let ux = -0.5; ux <= 0.5; ux += 0.05) {
				if (Math.hypot(Math.abs(ux) + hw, Math.abs(uy) + hh) > 0.94) continue;
				let sum = 0;
				for (let y = Math.floor(toCell(uy - hh)); y <= Math.ceil(toCell(uy + hh)); y++) {
					for (let x = Math.floor(toCell(ux - hw)); x <= Math.ceil(toCell(ux + hw)); x += 1) sum += netPixels[(y * netSize + x) * 4]!;
				}
				for (const n of nodes) if (Math.abs(n.x - ux) < hw + 0.05 && Math.abs(n.y - uy) < hh + 0.05) sum += 4000;
				if (sum < score) {
					score = sum;
					best = [ux, uy];
				}
			}
		}
		return best;
	}

	function routeBetween(from: Node, to: Node) {
		if (!netPixels) return false;
		const list = sites();
		const path = route(netPixels, list, nodes.indexOf(from), nodes.indexOf(to), threshold);
		if (!path) return false;
		sim.setPath(path);
		return true;
	}

	function linkedTo(id: string) {
		const i = nodes.findIndex((n) => n.id === id);
		const grown = (network?.edges ?? []).filter(([a, b]) => a === i || b === i).map(([a, b]) => nodes[a === i ? b : a]!);
		if (grown.length > 0) return { list: grown, grown: true };
		return {
			list: veins.filter(([a, b]) => a === id || b === id).map(([a, b]) => workNodes.find((n) => n.id === (a === id ? b : a))!),
			grown: false,
		};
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
			list.forEach((item, k) => {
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
				const R = view.r * 1.05 + 4 + k * 4;
				const ix = view.x + Math.cos(ang) * view.r * 1.0;
				const iy = view.y + Math.sin(ang) * view.r * 1.0;
				const rx = view.x + Math.cos(ang) * R;
				const ry = view.y + Math.sin(ang) * R;
				const dy = Math.max(-R * 0.97, Math.min(R * 0.97, ly - view.y));
				const ex = view.x + (side === "left" ? -1 : 1) * Math.sqrt(R * R - dy * dy);
				const ey = view.y + dy;
				const end = Math.atan2(ey - view.y, ex - view.x);
				let turn = end - ang;
				while (turn > Math.PI) turn -= Math.PI * 2;
				while (turn < -Math.PI) turn += Math.PI * 2;
				const edge = side === "left" ? lx + 6 : lx - 6;
				const tx = sx + Math.cos(ang) * 9;
				const ty = sy + Math.sin(ang) * 9 + 3.5;
				const anchor = Math.cos(ang) < -0.3 ? "end" : Math.cos(ang) > 0.3 ? "start" : "middle";
				const cls = `${n.reachedAt !== null && !n.thin ? "on" : ""}${openId === n.id ? " active" : ""}`;
				const f = (v: number) => v.toFixed(1);
				const d = `M${f(ix)},${f(iy)} L${f(rx)},${f(ry)} A${f(R)},${f(R)} 0 0 ${turn > 0 ? 1 : 0} ${f(ex)},${f(ey)} L${f(edge)},${f(ly)}`;
				parts.push(`<g class="${cls}"><circle cx="${f(sx)}" cy="${f(sy)}" r="1.8"/><text x="${f(tx)}" y="${f(ty)}" text-anchor="${anchor}">${n.no}</text><path d="${d}"/></g>`);
			});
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
		if (!still.hidden) return `<circle class="ring" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(flakeScreen(n.weight) + 10).toFixed(1)}"/>`;
		const r = lensRadius();
		const caption = compact ? "" : `<text x="${x.toFixed(1)}" y="${(y + r + 20).toFixed(1)}" text-anchor="middle">No. ${n.no} · ×2.5</text>`;
		return `<g class="lens"><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(r + 3).toFixed(1)}"/>${caption}</g>`;
	}

	function lensRadius() {
		return compact ? Math.min(64, view.r * 0.36) : Math.min(118, view.r * 0.34);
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
	let frameCount = 0;
	let budget: number[] = [];
	document.addEventListener("visibilitychange", () => {
		if (!document.hidden) lastInput = now;
	});
	let paints = 0;
	let warm = 2;
	let lastPlaced = "";
	let focusStart = 0;
	let lensOpen = 0;
	const start = last;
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

		const covered = !map.hidden || document.documentElement.classList.contains("reading");
		const moving = pointer.inside && now - lastMove < 1400 && !covered;
		lightLevel = covered ? 0 : lightLevel + ((moving ? 7 : 0) - lightLevel) * (1 - Math.exp(-dt / 220));
		const [lx, ly] = toUnit(pointer.x, pointer.y);
		const [sx, sy] = simUnits(lx, ly);
		sim.light = { x: sx, y: sy, strength: lightLevel };
		sim.lightRadius = 46 * (simSize / 1024);

		const elapsed = t - start;
		if (!reduced) sim.reveal = Math.min(1, Math.max(0, (elapsed - 100) / 900));
		if (hintStage < 0 && elapsed > 1200) setHint(0);

		if (allReachedAt !== null && !stamped && now - allReachedAt > 3000) {
			stamped = true;
			if (mode === "work") {
				const stamp = $("#stamp");
				stamp.querySelector(".stamp-no")!.textContent = `Specimen No. ${String(specimenNo).padStart(4, "0")}`;
				stamp.querySelector(".stamp-t")!.textContent = `all work connected · t + ${fmtHours(connectedHours)} h`;
				stampAt = clearSpot();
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
			const p = Math.min(1, Math.max(0, now - allReachedAt - 3000) / 8000);
			sim.params.scouts = baseScouts * (1 - p * 0.9);
			sim.params.starve = 1 - p * 0.75;
		}

		const frozen = !still.hidden;
		crumbs = crumbs.filter((c) => now - c.born < 45000);
		sim.setFood(food());
		if (pregrowing > 0 && !frozen && (capture || paints > 0)) {
			if (!capture && paints > 1) warm = dt < 20 ? Math.min(24, warm * 2) : dt > 34 ? Math.max(1, Math.floor(warm / 2)) : warm;
			let done = 0;
			while (pregrowing > 0 && done < (capture ? 200 : warm)) {
				sim.step();
				pregrowing--;
				done++;
				if (capture && done % 30 === 0) probe(true);
			}
		}
		const idle = stamped && now - lastInput > 12000 && !openId && !pulse;
		const pace = idle || pregrowing > 0 ? 0 : reduced ? 20 : rate;
		if (elapsed > 200) acc += (dt / 1000) * pace;
		acc = Math.min(acc, 6);
		const steps = Math.min(Math.floor(acc), 4);
		acc -= steps;
		if (!frozen) {
			for (let i = 0; i < steps; i++) sim.step();
			if (!idle && ++probeTick % 10 === 0) probe();
		}

		if (!capture && frameCount < 40) {
			if (++frameCount > 6) budget.push(dt);
			if (budget.length === 12) {
				const mean = budget.reduce((a, b) => a + b, 0) / budget.length;
				budget = [];
				if (mean > 24 && sim.active > agentSide * 0.5) {
					sim.active = Math.round(sim.active * 0.7);
					agentsOut.textContent = `${(sim.active * sim.active).toLocaleString("en")} agents`;
				}
			}
		} else if (!capture) {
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

		const lensNode = openId && mode === "work" ? workNodes.find((w) => w.id === openId) : undefined;
		lensOpen += ((lensNode && !frozen ? 1 : 0) - lensOpen) * (reduced ? 1 : 1 - Math.exp(-dt / 140));
		if (lensNode && lensOpen > 0.01) {
			const [lx, ly] = toScreen(lensNode.x, lensNode.y);
			const r = lensRadius() * lensOpen;
			sim.lens = { x: lx * dpr, y: ly * dpr, r: r * dpr, ux: lensNode.x, uy: lensNode.y, span: lensRadius() / (view.r * 2.5) };
			const [fx, fy] = simUnits(lensNode.x, lensNode.y);
			const ft = ((now - focusStart) % 5200) / 2400;
			sim.focus = { x: fx, y: fy, t: reduced ? 0 : ft };
		} else {
			sim.lens = { x: 0, y: 0, r: 0, ux: 0, uy: 0, span: 0.2 };
			sim.focus = { x: 0, y: 0, t: 0 };
		}

		if (pulse) {
			const p = (now - pulse.start) / 1600;
			if (p > 1) {
				pulse = null;
				sim.pulse = null;
			} else {
				sim.pulse = { a: simUnits(pulse.from.x, pulse.from.y), b: simUnits(pulse.to.x, pulse.to.y), t: p * p * (3 - 2 * p), path: pulse.path };
			}
		}

		const placed = `${view.x.toFixed(1)},${view.y.toFixed(1)},${view.r.toFixed(1)},${canvas.width}`;
		if (draw && (frozen || idle) && placed === lastPlaced && !snapshotPending && lightLevel < 0.02) draw = false;
		if (draw) lastPlaced = placed;
		if (draw) {
			paints++;
			sim.render(canvas.width, canvas.height, t / 1000);
			if (snapshotPending) {
				snapshotPending = false;
				drawSnapshot();
			}
			positionLabels();
			if (railSvg.classList.contains("on")) drawRail();
			const stamp = $("#stamp");
			if (!still.hidden) {
				const size = view.r * 2;
				still.style.width = `${size.toFixed(1)}px`;
				still.style.height = `${size.toFixed(1)}px`;
				still.style.transform = `translate(${(view.x - view.r).toFixed(1)}px, ${(view.y - view.r).toFixed(1)}px)`;
			}
			if (!stamp.hidden) stamp.style.transform = `translate(${(view.x + view.r * stampAt[0]).toFixed(1)}px, ${(view.y + view.r * stampAt[1]).toFixed(1)}px)`;
			clock.textContent = `t + ${fmtHours(frozen ? stillHours : hours())} h`;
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
		lastInput = now;
	}

	$("#name").textContent = person.name;
	agentsOut.textContent = `${(agentSide * agentSide).toLocaleString("en")} agents`;
	layout();
	const begin = () => {
		setMode("work");
		if (capture) advance(1);
		else requestAnimationFrame((next) => frame(next));
	};
	if (reduced) {
		fetch("./specimens/index.json")
			.then((r) => (r.ok ? (r.json() as Promise<Baked[]>) : []))
			.then((list) => {
				baked = list;
			})
			.catch(() => {
				baked = [];
			})
			.finally(begin);
	} else begin();

	const bake = () => ({ no: specimenNo, mode, reached: Object.fromEntries(nodes.map((n) => [n.id, n.reachedAt ?? -1])), edges: (network?.edges ?? []).map(([a, b]) => [nodes[a]!.id, nodes[b]!.id]), at: allReachedAt === null ? -1 : connectedHours, stamp: stampAt, view: { ...view } });
	Object.assign(window, { forage: { sim, nodes: () => nodes, network: () => network, openCard, closeCard, toggleMap, setMode, advance, point, layout, bake } });
}

if (typeof window !== "undefined") boot();
