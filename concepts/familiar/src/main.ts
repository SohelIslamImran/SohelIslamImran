import { WispSounds, type SoundKind } from "../../../src/components/wisp/sounds";
import type { CreatureFace } from "../../../src/lib/wisp/creature";
import { clamp } from "../../../src/lib/wisp/motion";
import { hslToRgb, type Rgb } from "../../../src/lib/wisp/palette";
import { Body, type Point } from "./body";
import { Bond } from "./bond";
import { OPENING_IDEAS, think, TOUR, type Action, type Reply } from "./brain";
import { CONTENT, MEMORIES, STRATA, type Layer, type Memory } from "./memories";
import { renderSheet } from "./sheet";
import { Ears, Mouth } from "./voice";
import { World } from "./world";
export function start() {
	type Mode = "intro" | "free" | "fetching" | "telling" | "perched" | "hiding" | "home";

	const $ = <T extends Element>(sel: string, root: ParentNode = document) =>
		root.querySelector(sel) as T;

	const root = document.documentElement;
	const sea = $<HTMLElement>("#sea");
	const waterCanvas = $<HTMLCanvasElement>(".water");
	const layer = $<HTMLElement>(".wisp-layer");
	const hit = $<HTMLButtonElement>(".wisp-hit");
	const thought = $<HTMLElement>(".thought");
	const pebble = $<HTMLElement>(".thought__pebble");
	const kicker = $<HTMLElement>(".thought__kicker");
	const linesEl = $<HTMLElement>(".thought__lines");
	const extra = $<HTMLElement>(".thought__extra");
	const trailEl = $<HTMLElement>(".trail");
	const trail = [...trailEl.querySelectorAll<HTMLElement>("i")];
	const whisper = $<HTMLFormElement>(".whisper");
	const input = $<HTMLInputElement>("#whisper-input");
	const gauge = $<HTMLElement>(".gauge");
	const sheet = $<HTMLElement>("#sheet");
	const homeDot = $<HTMLElement>("[data-home]");

	const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
	const hour = new Date().getHours();
	const night = hour >= 21 || hour < 6 ? 1 : 0;
	const bond = new Bond();
	const ears = new Ears();
	const mouth = new Mouth();
	mouth.on = bond.voice;

	const LAYER_HUE: Record<Layer, number> = {
		now: 40,
		"2026": 186,
		"2025": 198,
		"2024": 212,
		"2023": 228,
		"2022": 252,
		"2021": 278,
		"2020": 312,
	};

	let vw = window.innerWidth;
	let vh = window.innerHeight;
	const narrow = () => vw < 720;
	const radiusFor = () => (narrow() ? 30 : clamp(vw / 32, 34, 46));

	const strataEls = new Map<Layer, HTMLElement>();
	const orbs = new Map<string, HTMLButtonElement>();

	function buildSea() {
		for (const s of STRATA) {
			const section = document.createElement("section");
			section.className = "stratum";
			section.dataset.layer = s.layer;
			section.id = `y-${s.layer}`;
			section.setAttribute("aria-label", s.layer === "now" ? "Now" : `${s.label}: ${s.caption}`);
			if (s.layer !== "now") {
				section.innerHTML = `<p class="stratum__year" aria-hidden="true">${s.label}</p><p class="stratum__caption">${s.caption}</p>`;
			}
			const mems = MEMORIES.filter((m) => m.layer === s.layer);
			section.style.minHeight =
				s.layer === "now" ? "64vh" : `${Math.max(110, mems.length * 30 + 40)}vh`;
			mems.forEach((m, i) => {
				const b = document.createElement("button");
				b.type = "button";
				b.className = "memory";
				b.dataset.id = m.id;
				if (m.deep) b.dataset.deep = "";
				if (bond.seen.has(m.id)) b.dataset.seen = "";
				const n = mems.length;
				const side = (i + (s.layer.length % 2)) % 2 === 0 ? -1 : 1;
				const jitter = Math.sin((i + 1) * 12.9898 + s.label.length * 78.233) * 0.5 + 0.5;
				const x = narrow() ? 50 + side * (18 + jitter * 8) : 50 + side * (12 + jitter * 22);
				const y = (s.layer === "now" ? 30 : 34) + ((i + 0.5) / n) * (s.layer === "now" ? 40 : 58);
				const size = Math.round((narrow() ? 74 : 96) * m.weight);
				b.style.cssText = `--x:${x.toFixed(1)};--y:${y.toFixed(1)};--size:${size};--h:${m.hue};--d:${jitter.toFixed(2)}`;
				b.setAttribute("aria-label", `Ask Wisp about ${m.title}, ${m.when}`);
				b.innerHTML = `<span class="memory__light" aria-hidden="true"></span><span class="memory__label" aria-hidden="true"><span class="memory__title">${m.title}</span><span class="memory__when">${m.when}</span></span>`;
				b.addEventListener("click", (e) => {
					e.stopPropagation();
					fetchMemory(m);
				});
				b.addEventListener("pointerenter", () => (hovered = m));
				b.addEventListener("pointerleave", () => {
					if (hovered === m) hovered = undefined;
				});
				section.append(b);
				orbs.set(m.id, b);
			});
			sea.append(section);
			strataEls.set(s.layer, section);
			const tick = document.createElement("button");
			tick.type = "button";
			tick.textContent = s.label;
			tick.dataset.layer = s.layer;
			tick.setAttribute(
				"aria-label",
				s.layer === "now" ? "Back to the surface" : `Dive to ${s.label}`,
			);
			tick.addEventListener("click", () => dive(s.layer));
			gauge.append(tick);
		}
		const floor = document.createElement("footer");
		floor.className = "stratum";
		floor.style.minHeight = "60vh";
		floor.innerHTML = `<p class="stratum__caption" style="top:20vh">${CONTENT.story.quote}</p>`;
		sea.append(floor);
	}

	buildSea();

	if (matchMedia("(pointer: coarse)").matches) {
		const keys = document.querySelector(".surface__keys");
		if (keys) keys.textContent = "Tap a light, or tap Wisp to ask.";
	}

	const world = World.create(waterCanvas);
	const body = new Body(layer, radiusFor(), { x: vw * 0.5, y: vh * 0.5 });
	body.calm = reduced;
	const fallback = body.ok
		? undefined
		: Object.assign(document.createElement("div"), { className: "wisp-fallback" });
	if (fallback) layer.append(fallback);

	let sounds: WispSounds | undefined;
	let audio: AudioContext | undefined;
	function unlockAudio() {
		if (audio) {
			if (audio.state === "suspended") void audio.resume();
			return;
		}
		try {
			audio = new AudioContext();
			sounds = new WispSounds(audio, audio.destination);
			sounds.setVolume(42);
		} catch {
			sounds = undefined;
		}
	}
	function sound(kind: SoundKind, strength?: number) {
		const pan = clamp((body.center.x / vw) * 2 - 1, -1, 1);
		sounds?.play(kind, { mood: undefined, pan, strength });
	}

	let mode: Mode = "intro";
	let hovered: Memory | undefined;
	let pointer: (Point & { at: number; vx: number; vy: number }) | undefined;
	let lastActivity = performance.now();
	let telling:
		{ reply: Reply; i: number; next: number; paused: boolean; done: boolean } | undefined;
	let queue: string[] = [];
	let crumb: { el: HTMLElement; x: number; y: number; vy: number } | undefined;
	const ripples: { x: number; y: number; at: number; w: number }[] = [];
	let lastScroll = window.scrollY;
	let seabedTold = false;
	let currentLayer: Layer = "now";
	let time = 0;

	function setLayerHue(l: Layer) {
		currentLayer = l;
		root.style.setProperty("--hue", String(LAYER_HUE[l]));
		body.setAccent(LAYER_HUE[l]);
		for (const b of gauge.querySelectorAll("button")) {
			b.setAttribute("aria-current", String(b.dataset.layer === l));
		}
	}
	setLayerHue("now");

	function dotPoint(el: HTMLElement): { p: Point; r: number } {
		const r = el.getBoundingClientRect();
		const rad = r.width / 2;
		return { p: { x: r.left + rad, y: r.top + r.height }, r: rad };
	}

	function homeSpot(): Point {
		if (narrow()) return { x: vw * 0.8, y: vh * 0.8 };
		return { x: vw * 0.8, y: vh * 0.56 };
	}

	function wake(reason: "start" | "touch") {
		lastActivity = performance.now();
		if (body.asleep) {
			body.asleep = false;
			body.creature.startle(0.4);
			if (reason === "touch") sound("gasp");
		}
	}

	function openThought() {
		thought.hidden = false;
		thought.dataset.state = "open";
		trailEl.dataset.state = "open";
		placement.at = -1;
	}

	function closeThought() {
		thought.dataset.state = "closed";
		trailEl.dataset.state = "closed";
		telling = undefined;
		body.hush();
		mouth.stop();
		window.setTimeout(() => {
			if (thought.dataset.state === "closed") {
				thought.hidden = true;
				linesEl.replaceChildren();
				extra.replaceChildren();
			}
		}, 600);
		if (mode === "telling") mode = "free";
	}

	function lineSeconds(text: string) {
		return (narrow() ? 1.8 : 1.5) + text.length * (narrow() ? 0.062 : 0.054);
	}

	function showLine(text: string) {
		for (const old of linesEl.querySelectorAll<HTMLElement>(".thought__line:not([data-out])")) {
			old.dataset.out = "";
			old.setAttribute("aria-hidden", "true");
			window.setTimeout(() => old.remove(), 450);
		}
		const p = document.createElement("p");
		p.className = "thought__line";
		p.textContent = text;
		linesEl.append(p);
	}

	function beats(n: number, i: number) {
		let el = pebble.querySelector<HTMLElement>(".thought__beats");
		if (n <= 1) {
			el?.remove();
			return;
		}
		if (!el || el.childElementCount !== n) {
			el?.remove();
			el = document.createElement("div");
			el.className = "thought__beats";
			el.setAttribute("aria-hidden", "true");
			for (let k = 0; k < n; k++) el.append(document.createElement("i"));
			linesEl.after(el);
		}
		[...el.children].forEach((c, k) => c.toggleAttribute("data-on", k === i));
	}

	function tell(reply: Reply, label = "") {
		openThought();
		extra.replaceChildren();
		kicker.textContent = label;
		mode = mode === "perched" ? "perched" : "telling";
		body.feel(reply.face, 0);
		telling = { reply, i: -1, next: 0, paused: false, done: false };
		advance();
	}

	function advance() {
		if (!telling) return;
		const { reply } = telling;
		telling.i++;
		if (telling.i >= reply.lines.length) {
			finishTelling();
			return;
		}
		const text = reply.lines[telling.i]!;
		showLine(text);
		beats(reply.lines.length, telling.i);
		const secs = Math.max(mouth.say(text), lineSeconds(text));
		body.say(text, Math.min(secs * 0.8, text.length * 0.06 + 0.4));
		telling.next = time + secs;
		if (telling.i === 0 && reply.face !== "neutral") body.creature.glow.kick(1.5);
	}

	function pebbleButton(
		label: string,
		kind: "idea" | "link" | "more",
		on: () => void,
		href?: string,
	) {
		const el = href ? document.createElement("a") : document.createElement("button");
		el.className = "pebble";
		el.dataset.kind = kind;
		el.textContent = label;
		if (href && el instanceof HTMLAnchorElement) {
			el.href = href;
			if (!href.startsWith("mailto:")) {
				el.target = "_blank";
				el.rel = "noopener";
			}
		} else if (el instanceof HTMLButtonElement) el.type = "button";
		el.addEventListener("click", (e) => {
			e.stopPropagation();
			on();
		});
		return el;
	}

	function nextMemoryAfter(m: Memory): Memory | undefined {
		const i = MEMORIES.indexOf(m);
		return (
			MEMORIES.slice(i + 1).find((x) => !bond.seen.has(x.id)) ??
			MEMORIES.find((x) => !bond.seen.has(x.id))
		);
	}

	function finishTelling() {
		if (!telling || telling.done) return;
		telling.done = true;
		const { reply } = telling;
		const m = reply.memory;
		if (queue.length) {
			const id = queue.shift()!;
			window.setTimeout(() => {
				const next = MEMORIES.find((x) => x.id === id);
				if (next) fetchMemory(next);
			}, 900);
			return;
		}
		const rows: HTMLElement[] = [];
		if (m) {
			if (m.tags.length) {
				const tags = document.createElement("div");
				tags.className = "tags";
				tags.innerHTML = m.tags.map((t) => `<span>${t}</span>`).join("");
				rows.push(tags);
			}
			const row = document.createElement("div");
			row.className = "pebbles";
			if (m.facts.length) {
				row.append(
					pebbleButton("In his words", "more", () => {
						const list = document.createElement("ul");
						list.className = "facts";
						list.innerHTML = m.facts.map((f) => `<li>${f}</li>`).join("");
						row.replaceWith(list);
						if (telling) telling.paused = true;
					}),
				);
			}
			for (const l of m.links) row.append(pebbleButton(l.label, "link", () => {}, l.href));
			if (row.childElementCount) rows.push(row);
			const next = nextMemoryAfter(m);
			const ideas = document.createElement("div");
			ideas.className = "pebbles";
			if (next) ideas.append(pebbleButton(`Next: ${next.title}`, "idea", () => fetchMemory(next)));
			ideas.append(pebbleButton("Résumé, please", "idea", () => ask("Résumé, please")));
			rows.push(ideas);
		} else if (reply.ideas?.length) {
			const ideas = document.createElement("div");
			ideas.className = "pebbles";
			for (const idea of reply.ideas) ideas.append(pebbleButton(idea, "idea", () => ask(idea)));
			rows.push(ideas);
		}
		extra.replaceChildren(...rows);
		telling.next = time + (rows.length ? 26 : 5);
	}

	function scrollToY(y: number) {
		window.scrollTo({ top: y, behavior: reduced ? "auto" : "smooth" });
	}

	function dive(l: Layer) {
		const el = strataEls.get(l);
		if (!el) return;
		unlockAudio();
		sound("whoosh", 0.6);
		scrollToY(l === "now" ? 0 : el.offsetTop - vh * 0.08);
		body.goTo({ x: narrow() ? vw * 0.7 : vw * 0.62, y: vh * 0.62 }, "swim");
		window.setTimeout(() => body.goTo(homeSpot(), "drift"), 1400);
	}

	function inView(el: HTMLElement) {
		const r = el.getBoundingClientRect();
		return r.top > vh * 0.12 && r.bottom < vh * 0.88;
	}

	function fetchMemory(m: Memory) {
		unlockAudio();
		wake("touch");
		const orb = orbs.get(m.id);
		if (!orb) return;
		if (mode === "perched") closeSheet(false);
		closeThought();
		mode = "fetching";
		body.feel("curious", 1.2);
		if (!inView(orb)) {
			const r = orb.getBoundingClientRect();
			scrollToY(window.scrollY + r.top - vh * (narrow() ? 0.32 : 0.45));
		}
		sound("blip", 0.6);
		const started = time;
		const chase = () => {
			if (mode !== "fetching") return;
			const r = orb.getBoundingClientRect();
			const target = { x: r.left + r.width / 2, y: r.top + r.height / 2 + body.radius * 0.7 };
			body.goTo(target, "dart");
			body.lookAt({ x: target.x, y: target.y - body.radius });
			const c = body.center;
			const close = Math.hypot(c.x - target.x, c.y - (target.y - body.radius)) < body.radius * 1.1;
			if ((close && time - started > 0.35) || time - started > 2.2) {
				gulp(m, orb);
				return;
			}
			requestAnimationFrame(chase);
		};
		requestAnimationFrame(chase);
	}

	function gulp(m: Memory, orb: HTMLElement) {
		orb.dataset.taken = "";
		body.swallow();
		sound("gulp");
		bond.remember(m.id);
		window.setTimeout(() => {
			delete orb.dataset.taken;
			orb.dataset.seen = "";
		}, 900);
		const lines = [...m.lines];
		if (m.deep) {
			lines.unshift(
				bond.trust > 0.3
					? "You've been gentle with me. So, the beginning."
					: "This one's from the seabed. He tells it openly, so I will too.",
			);
		}
		const r = orb.getBoundingClientRect();
		body.goTo({ x: r.left + r.width / 2, y: r.top + r.height * 0.42 }, "swim");
		window.setTimeout(() => {
			if (mode !== "fetching") return;
			mode = "telling";
			tell({ ...{ lines, face: m.face, memory: m } }, `${m.title} · ${m.when}`);
		}, 380);
	}

	function tellingAnchor(): Point {
		const c = body.center;
		if (narrow()) return { x: vw * 0.82, y: vh - 22 };
		const x = clamp(c.x, vw * 0.16, vw * 0.84);
		const side = x > vw * 0.5 ? -1 : 1;
		const wanted = side < 0 ? Math.max(x, 34 * 16 + 160) : Math.min(x, vw - 34 * 16 - 160);
		return {
			x: clamp(wanted, vw * 0.12, vw * 0.88),
			y: clamp(c.y + body.radius, vh * 0.34, vh * 0.8),
		};
	}

	function ask(text: string) {
		unlockAudio();
		wake("touch");
		const reply = think(text, bond.seen, bond.name);
		body.phase = "thinking";
		sound("hmm");
		window.setTimeout(
			() => {
				body.phase = "idle";
				run(reply);
			},
			reduced ? 0 : 520,
		);
	}

	function run(reply: Reply) {
		if (reply.memory && !reply.action) {
			fetchMemory(reply.memory);
			return;
		}
		if (mode !== "perched") {
			mode = "telling";
			body.goTo(tellingAnchor(), "swim");
		}
		tell(reply);
		if (reply.action) act(reply.action);
	}

	function act(a: Action) {
		switch (a.kind) {
			case "resume":
				window.setTimeout(openSheet, 900);
				return;
			case "contact":
				window.setTimeout(() => {
					extra.replaceChildren();
					const row = document.createElement("div");
					row.className = "pebbles";
					row.append(
						pebbleButton(
							`Email ${CONTENT.contact.email}`,
							"link",
							() => {},
							`mailto:${CONTENT.contact.email}`,
						),
						...CONTENT.contact.links.map((l) => pebbleButton(l.label, "link", () => {}, l.href)),
					);
					extra.append(row);
				}, 300);
				return;
			case "dive":
				dive(a.layer);
				return;
			case "name":
				bond.name = a.name;
				bond.warm(0.1);
				bond.save();
				body.act("sparkle");
				return;
			case "voice":
				mouth.on = a.on && Mouth.supported;
				bond.voice = mouth.on;
				bond.save();
				return;
			case "sleep":
				window.setTimeout(() => {
					closeThought();
					body.asleep = true;
					sound("doze");
				}, 1400);
				return;
			case "hide":
				window.setTimeout(hide, 1400);
				return;
			case "goodbye":
				window.setTimeout(goHome, 1200);
				return;
			case "tour":
				queue = [...TOUR.slice(1)];
				window.setTimeout(() => {
					const first = MEMORIES.find((m) => m.id === TOUR[0]);
					if (first) fetchMemory(first);
				}, 1300);
				return;
		}
	}

	function hide() {
		closeThought();
		const visible = [...orbs.values()].filter((o) => inView(o));
		const spot = visible[Math.floor(Math.random() * visible.length)];
		mode = "hiding";
		const title = spot?.querySelector<HTMLElement>(".memory__title");
		if (!title) {
			mode = "free";
			return;
		}
		const r = title.getBoundingClientRect();
		body.goTo({ x: r.right + 6, y: r.bottom - 3 }, "dart");
		body.creature.size.target = 0.12;
		sound("peekaboo");
	}

	function found() {
		mode = "free";
		body.creature.size.target = 1;
		body.feel("laugh", 2);
		body.act("spin");
		sound("yay");
		bond.warm(0.12);
		tell({ lines: ["Found me. I was being a full stop."], face: "laugh" });
	}

	function goHome() {
		closeThought();
		scrollToY(0);
		mode = "home";
		window.setTimeout(
			() => {
				const { p, r } = dotPoint(homeDot);
				body.goTo(p, "swim");
				body.creature.size.target = r / body.radius;
			},
			reduced ? 0 : 600,
		);
	}

	let sheetReturn: HTMLElement | null = null;
	function openSheet() {
		if (!sheet.childElementCount) renderSheet(sheet);
		sheetReturn = document.activeElement as HTMLElement | null;
		closeThought();
		sheet.hidden = false;
		sheet.scrollTop = 0;
		mode = "perched";
		root.dataset.wispPerched = "";
		sheet.querySelector<HTMLElement>("[data-close]")?.focus({ preventScroll: true });
		sound("pop");
	}

	function closeSheet(refocus = true) {
		sheet.hidden = true;
		delete root.dataset.wispPerched;
		mode = "free";
		body.creature.size.target = 1;
		body.goTo(homeSpot(), "swim");
		body.act("spin");
		if (refocus) sheetReturn?.focus?.({ preventScroll: true });
	}

	sheet.addEventListener("click", (e) => {
		const t = e.target as HTMLElement;
		if (t.closest("[data-close]")) closeSheet();
		if (t.closest("[data-print]")) window.print();
	});

	function welcome(): Reply {
		const hello = night ? "Hello, night owl." : "Oh. Hello.";
		const last = MEMORIES.find((m) => m.id === bond.lastMemory);
		if (bond.returning && bond.away > 30_000) {
			const days = Math.floor(bond.away / 86_400_000);
			const lines = [
				bond.name
					? `${bond.name}. You came back.`
					: bond.visits >= 3
						? `Visit number ${bond.visits}. I'm starting to think you like it here.`
						: "You came back.",
			];
			if (last)
				lines.push(
					`${days > 1 ? `${days} days ago` : "Last time"} you were reading about ${last.title}.`,
				);
			lines.push(
				`${MEMORIES.length - bond.seen.size} memories you haven't seen yet. Tap a light, or ask.`,
			);
			return {
				lines,
				face: "happy",
				ideas: last
					? [`Next: ${nextMemoryAfter(last)?.title ?? "Kuno"}`, ...OPENING_IDEAS.slice(1)]
					: OPENING_IDEAS,
			};
		}
		return {
			lines: [
				hello,
				"I'm Wisp. I used to be that full stop.",
				"Now I keep Sohel's memories, down there in the dark. Tap a light and I'll fetch it, or just type.",
			],
			face: "happy",
			ideas: OPENING_IDEAS,
		};
	}

	function intro() {
		const { p, r } = dotPoint(homeDot);
		body.place(p);
		const c = body.creature;
		c.size.value = c.size.target = r / body.radius;
		c.wake.value = c.wake.target = 0;
		const wakeAt = reduced ? 200 : 1900;
		window.setTimeout(() => {
			root.dataset.wispOut = "";
			root.dataset.ready = "";
			c.wake.target = 1;
			c.glint();
			window.setTimeout(
				() => {
					c.size.target = 1;
					const spot = narrow()
						? { x: vw * 0.74, y: Math.min(vh * 0.86, p.y + 170) }
						: { x: vw - 150, y: vh * 0.26 };
					body.goTo(spot, "swim");
					body.act("spin");
					sound("blip");
				},
				reduced ? 0 : 500,
			);
			window.setTimeout(
				() => {
					mode = "telling";
					tell(welcome());
				},
				reduced ? 100 : 1500,
			);
		}, wakeAt);
	}

	type Rect = { x: number; y: number; w: number; h: number };
	const placement = { at: -1, side: "" };

	function overlap(a: Rect, b: Rect) {
		const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
		const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
		return w > 0 && h > 0 ? w * h : 0;
	}

	function rectOf(el: Element | null, pad = 0): Rect | undefined {
		if (!el) return undefined;
		const r = el.getBoundingClientRect();
		if (r.bottom < 0 || r.top > vh || !r.width) return undefined;
		return { x: r.left - pad, y: r.top - pad, w: r.width + pad * 2, h: r.height + pad * 2 };
	}

	function obstacles(): { r: Rect; k: number }[] {
		const out: { r: Rect; k: number }[] = [];
		const add = (el: Element | null, k: number, pad = 8) => {
			const r = rectOf(el, pad);
			if (r) out.push({ r, k });
		};
		add(document.querySelector(".surface__title"), 4, 16);
		add(document.querySelector(".surface__eyebrow"), 1);
		add(document.querySelector(".surface__hint"), 1);
		add(gauge, 2, 12);
		for (const el of document.querySelectorAll(".stratum__caption")) add(el, 1.5, 8);
		for (const el of orbs.values()) {
			add(el.querySelector(".memory__light"), 1.5, 6);
			add(el.querySelector(".memory__label"), 1.5, 4);
		}
		return out;
	}

	function placeThought() {
		if (thought.hidden) return;
		const c = body.center;
		const R = body.radius * body.creature.size.value;
		const pw = pebble.offsetWidth;
		const ph = pebble.offsetHeight;
		const gap = Math.max(R * 3.2, 70);
		const fit = (x: number, y: number): Rect => ({
			x: clamp(x, 16, vw - pw - 16),
			y: clamp(y, 16, vh - ph - 16),
			w: pw,
			h: ph,
		});
		const options: Record<string, Rect> = narrow()
			? { above: fit(16, c.y - gap - ph), below: fit(16, c.y + gap) }
			: {
					right: fit(c.x + gap, c.y - ph * 0.55),
					left: fit(c.x - gap - pw, c.y - ph * 0.55),
					below: fit(c.x - pw * 0.6, c.y + gap * 0.85),
					above: fit(c.x - pw * 0.6, c.y - gap * 0.85 - ph),
				};
		if (time - placement.at > 0.3 || !options[placement.side]) {
			placement.at = time;
			const obs = obstacles();
			const me: Rect = { x: c.x - R * 1.3, y: c.y - R * 1.3, w: R * 2.6, h: R * 2.6 };
			let best = placement.side;
			let bestScore = Number.POSITIVE_INFINITY;
			for (const [side, r] of Object.entries(options)) {
				let score = overlap(r, me) * 40;
				for (const o of obs) score += overlap(r, o.r) * o.k;
				const cx = r.x + r.w / 2;
				const cy = r.y + r.h / 2;
				score += Math.hypot(cx - c.x, cy - c.y) * 2;
				if (side === placement.side) score *= 0.75;
				if (score < bestScore) {
					bestScore = score;
					best = side;
				}
			}
			placement.side = best;
		}
		const spot = options[placement.side] ?? Object.values(options)[0]!;
		const { x: left, y: top } = spot;
		thought.style.transform = `translate3d(${left.toFixed(1)}px, ${top.toFixed(1)}px, 0)`;
		const nx = clamp(c.x, left + 18, left + pw - 18);
		const ny = clamp(c.y, top + 18, top + ph - 18);
		pebble.style.setProperty("--ox", `${(((nx - left) / pw) * 100).toFixed(0)}%`);
		pebble.style.setProperty("--oy", `${(((ny - top) / ph) * 100).toFixed(0)}%`);
		pebble.style.setProperty("--lx", `${(((nx - left) / pw) * 100).toFixed(0)}%`);
		pebble.style.setProperty("--ly", `${(((ny - top) / ph) * 100).toFixed(0)}%`);
		const dx = nx - c.x;
		const dy = ny - c.y;
		const d = Math.hypot(dx, dy) || 1;
		const start = R * 1.25;
		const span = Math.max(0, d - start - 22);
		const sizes = [5, 8, 12];
		trail.forEach((el, i) => {
			const k = (start + span * ((i + 0.5) / 3.4)) / d;
			const s = sizes[i]! * (narrow() ? 0.85 : 1);
			el.style.width = el.style.height = `${s}px`;
			el.style.transform = `translate3d(${(c.x + dx * k - s / 2).toFixed(1)}px, ${(c.y + dy * k - s / 2).toFixed(1)}px, 0)`;
			el.style.opacity = span > 26 && thought.dataset.state === "open" ? "1" : "0";
		});
	}

	function placeWhisper() {
		if (whisper.hidden) return;
		const c = body.center;
		const R = body.radius * body.creature.size.value;
		const w = whisper.offsetWidth;
		if (narrow()) {
			const vv = window.visualViewport;
			const bottom = vv ? vv.height + vv.offsetTop : vh;
			whisper.style.transform = `translate3d(16px, ${(bottom - 64).toFixed(0)}px, 0)`;
			return;
		}
		const left = clamp(c.x - w / 2, 16, vw - w - 16);
		let top = c.y + R * 1.6;
		if (top > vh - 76) top = c.y - R * 1.6 - 52;
		whisper.style.transform = `translate3d(${left.toFixed(1)}px, ${top.toFixed(1)}px, 0)`;
	}

	function openWhisper(seed = "") {
		whisper.hidden = false;
		if (seed) input.value = seed;
		input.focus({ preventScroll: true });
		body.feel("curious", 1.5);
		body.phase = "listening";
		if (narrow() && mode !== "telling") body.goTo({ x: vw * 0.82, y: vh * 0.7 }, "swim");
	}

	function closeWhisper() {
		whisper.hidden = true;
		input.value = "";
		if (body.phase === "listening") body.phase = "idle";
		input.blur();
	}

	whisper.addEventListener("submit", (e) => {
		e.preventDefault();
		const q = input.value.trim();
		closeWhisper();
		if (q) ask(q);
	});
	input.addEventListener("blur", () => {
		window.setTimeout(() => {
			if (document.activeElement !== input && !input.value && !ears.listening) closeWhisper();
		}, 150);
	});

	window.addEventListener("keydown", (e) => {
		unlockAudio();
		wake("start");
		if (e.key === "Escape") {
			if (!sheet.hidden) closeSheet();
			else if (!whisper.hidden) closeWhisper();
			else closeThought();
			return;
		}
		const typing = e.target instanceof HTMLInputElement;
		if (typing || !sheet.hidden || e.metaKey || e.ctrlKey || e.altKey) return;
		if (
			(e.key === "ArrowRight" || e.key === "Enter") &&
			telling &&
			!telling.done &&
			e.target === document.body
		) {
			e.preventDefault();
			advance();
			return;
		}
		if (
			e.key.length === 1 &&
			/\S/u.test(e.key) &&
			!(e.target instanceof HTMLButtonElement && e.key === " ")
		) {
			e.preventDefault();
			openWhisper(e.key);
		}
	});

	linesEl.addEventListener("click", () => {
		if (telling && !telling.done) advance();
	});
	pebble.addEventListener("pointerenter", () => {
		if (telling) telling.paused = true;
	});
	pebble.addEventListener("pointerleave", () => {
		if (telling && !telling.done) {
			telling.paused = false;
			telling.next = Math.max(telling.next, time + 1.2);
		}
	});

	let press:
		| {
				x: number;
				y: number;
				at: number;
				moved: boolean;
				held: boolean;
				id: number;
				listening: boolean;
		  }
		| undefined;
	let lastTap = 0;
	let holdTimer = 0;
	const track: { x: number; y: number; t: number }[] = [];

	hit.addEventListener("pointerdown", (e) => {
		unlockAudio();
		wake("touch");
		hit.setPointerCapture(e.pointerId);
		press = {
			x: e.clientX,
			y: e.clientY,
			at: performance.now(),
			moved: false,
			held: false,
			id: e.pointerId,
			listening: false,
		};
		track.length = 0;
		holdTimer = window.setTimeout(() => {
			if (!press || press.moved) return;
			press.listening = true;
			listen();
		}, 480);
	});

	hit.addEventListener("pointermove", (e) => {
		if (!press) return;
		const d = Math.hypot(e.clientX - press.x, e.clientY - press.y);
		if (!press.moved && d > 7 && !press.listening) {
			press.moved = true;
			press.held = true;
			window.clearTimeout(holdTimer);
			body.held = true;
			body.feel("surprised", 0.6);
			sound("squeak");
		}
		if (press.held) {
			const R = body.radius * body.creature.size.value;
			body.creature.vx = (e.clientX - body.creature.x) * 30;
			body.creature.vy = (e.clientY + R - body.creature.y) * 30;
			body.creature.x = e.clientX;
			body.creature.y = e.clientY + R;
			track.push({ x: e.clientX, y: e.clientY, t: performance.now() });
			if (track.length > 6) track.shift();
		}
	});

	function release(e: PointerEvent) {
		window.clearTimeout(holdTimer);
		if (!press || press.id !== e.pointerId) return;
		const p = press;
		press = undefined;
		if (p.listening) {
			ears.stop();
			return;
		}
		if (p.held) {
			body.held = false;
			const a = track[0];
			const b = track[track.length - 1];
			if (a && b && b.t > a.t) {
				const vx = ((b.x - a.x) / (b.t - a.t)) * 1000;
				const vy = ((b.y - a.y) / (b.t - a.t)) * 1000;
				if (Math.hypot(vx, vy) > 500) {
					body.throw(vx, vy);
					body.feel("excited", 1.6);
					sound("whee");
					bond.warm(0.01);
				} else body.goTo({ x: body.creature.x, y: body.creature.y }, "drift");
			}
			if (mode === "hiding") found();
			return;
		}
		if (mode === "hiding") {
			found();
			return;
		}
		if (mode === "home") {
			mode = "free";
			body.creature.size.target = 1;
			body.goTo(homeSpot(), "swim");
			body.act("spin");
			tell({ lines: ["Back again."], face: "happy", ideas: OPENING_IDEAS });
			return;
		}
		const now = performance.now();
		if (now - lastTap < 320) {
			mouth.on = !mouth.on && Mouth.supported;
			bond.voice = mouth.on;
			bond.save();
			tell({ lines: [mouth.on ? "Out loud, then." : "Words only."], face: "happy" });
			lastTap = 0;
			return;
		}
		lastTap = now;
		if (telling && !telling.done) {
			advance();
			return;
		}
		sound("chirp");
		body.creature.squash.kick(-3);
		if (whisper.hidden) openWhisper();
		else closeWhisper();
	}
	hit.addEventListener("pointerup", release);
	hit.addEventListener("pointercancel", release);
	hit.addEventListener("keydown", (e) => {
		if (e.key === "Enter" || e.key === " ") {
			e.preventDefault();
			e.stopPropagation();
			if (telling && !telling.done) advance();
			else openWhisper();
		}
	});
	hit.addEventListener("pointerenter", () => {
		body.hovered = true;
		sound("boop");
	});
	hit.addEventListener("pointerleave", () => (body.hovered = false));

	function listen() {
		if (!Ears.supported) {
			tell({ lines: ["My ears don't work in this browser. Type to me instead."], face: "sad" });
			openWhisper();
			return;
		}
		openWhisper();
		whisper.dataset.listening = "";
		input.placeholder = "Listening…";
		sound("listen");
		ears.start(
			(text) => {
				input.value = text;
			},
			(text) => {
				delete whisper.dataset.listening;
				input.placeholder = "Ask Wisp anything…";
				closeWhisper();
				if (text.trim()) {
					sound("heard");
					ask(text);
				}
			},
			() => {
				delete whisper.dataset.listening;
				input.placeholder = "Ask Wisp anything…";
				tell({ lines: ["I couldn't hear you. Type to me instead?"], face: "sad" });
			},
		);
	}

	let stroke = { dist: 0, since: 0, angle: 0, lastAngle: 0 };
	let petCooldown = 0;
	window.addEventListener(
		"pointermove",
		(e) => {
			const now = performance.now();
			const prev = pointer;
			const dt = prev ? Math.max(1, now - prev.at) : 16;
			pointer = {
				x: e.clientX,
				y: e.clientY,
				at: now,
				vx: prev ? ((e.clientX - prev.x) / dt) * 1000 : 0,
				vy: prev ? ((e.clientY - prev.y) / dt) * 1000 : 0,
			};
			lastActivity = now;
			if (body.asleep && e.pointerType === "mouse") wake("touch");
			if (press?.held || !prev) return;
			const c = body.center;
			const R = body.radius;
			const near = Math.hypot(e.clientX - c.x, e.clientY - c.y);
			const speed = Math.hypot(pointer.vx, pointer.vy);
			if (near < R * 1.3 && speed > 2600 && now > petCooldown) {
				body.creature.startle(0.8);
				body.feel("shy", 1.4);
				sound("eep");
				bond.warm(-0.02);
				petCooldown = now + 1500;
				return;
			}
			if (near < R * 1.4 && e.buttons === 0) {
				if (now - stroke.since > 1200) stroke = { dist: 0, since: now, angle: 0, lastAngle: 0 };
				stroke.dist += Math.hypot(e.clientX - prev.x, e.clientY - prev.y);
				if (stroke.dist > 190 && now > petCooldown) {
					body.act("giggle");
					body.feel("laugh", 1.4);
					sound("giggle");
					bond.warm(0.03);
					petCooldown = now + 2500;
					stroke.dist = 0;
				}
			}
			if (near < R * 3.5 && near > R * 0.8) {
				const a = Math.atan2(e.clientY - c.y, e.clientX - c.x);
				if (now - stroke.since > 2200) stroke = { dist: 0, since: now, angle: 0, lastAngle: a };
				let da = a - stroke.lastAngle;
				if (da > Math.PI) da -= Math.PI * 2;
				if (da < -Math.PI) da += Math.PI * 2;
				stroke.angle += da;
				stroke.lastAngle = a;
				if (Math.abs(stroke.angle) > Math.PI * 4.2 && now > petCooldown) {
					body.act("dizzy");
					body.feel("surprised", 2);
					sound("dizzy");
					petCooldown = now + 3000;
					stroke.angle = 0;
				}
			}
		},
		{ passive: true },
	);

	document.addEventListener("pointerdown", (e) => {
		unlockAudio();
		wake("touch");
		const t = e.target as HTMLElement;
		if (t.closest("button, a, input, .thought__pebble, .sheet, .whisper")) return;
		ripples.push({ x: e.clientX, y: e.clientY, at: time, w: 1 });
		if (ripples.length > 6) ripples.shift();
		if (telling && telling.done) closeThought();
		if (!crumb && (mode === "free" || mode === "telling") && !telling) {
			const el = document.createElement("div");
			el.className = "crumb";
			layer.append(el);
			crumb = { el, x: e.clientX, y: e.clientY, vy: 0 };
			sound("plip", 0.4);
		}
	});

	function stepCrumb(dt: number) {
		if (!crumb) return;
		crumb.vy = Math.min(40, crumb.vy + 30 * dt);
		crumb.y += crumb.vy * dt;
		crumb.x += Math.sin(time * 2 + crumb.y * 0.02) * 10 * dt;
		crumb.el.style.transform = `translate3d(${crumb.x - 4}px, ${crumb.y - 4}px, 0)`;
		if (mode === "free") {
			body.goTo({ x: crumb.x, y: crumb.y + body.radius * 0.9 }, "dart");
			body.lookAt(crumb);
			const m = body.mouth;
			if (Math.hypot(m.x - crumb.x, m.y - crumb.y) < body.radius * 0.8) {
				crumb.el.remove();
				crumb = undefined;
				body.swallow();
				body.feel("happy", 2);
				sound("gulp");
				bond.warm(0.04);
				bond.save();
				window.setTimeout(() => body.goTo(homeSpot(), "drift"), 900);
			}
		}
		if (crumb && crumb.y > vh + 20) {
			crumb.el.remove();
			crumb = undefined;
		}
	}

	window.addEventListener(
		"scroll",
		() => {
			lastActivity = performance.now();
			const y = window.scrollY;
			const d = clamp(y - lastScroll, -120, 120);
			lastScroll = y;
			if (mode === "free" || mode === "telling") {
				body.creature.y -= d * (reduced ? 0 : 0.55);
				if (Math.abs(d) > 40 && !reduced)
					body.creature.splash(d > 0 ? -Math.PI / 2 : Math.PI / 2, 0.15);
			}
			if (mode === "telling" && telling?.done && Math.abs(d) > 2) {
				telling.next = Math.min(telling.next, time + 4);
			}
		},
		{ passive: true },
	);

	window.addEventListener("resize", () => {
		vw = window.innerWidth;
		vh = window.innerHeight;
		body.setRadius(radiusFor());
		world?.resize(vw, vh, window.devicePixelRatio || 1);
		if (mode === "free") body.goTo(homeSpot(), "drift");
	});

	document.addEventListener("visibilitychange", () => {
		if (document.hidden) {
			mouth.stop();
			bond.save();
		} else if (performance.now() - lastActivity > 30_000) {
			body.asleep = true;
		}
	});

	function whichLayer(): Layer {
		const mid = window.scrollY + vh * 0.5;
		let found: Layer = "now";
		for (const [l, el] of strataEls) if (el.offsetTop <= mid) found = l;
		return found;
	}

	function freeBehaviour(now: number) {
		if (mode !== "free" || crumb) return;
		const idle = now - lastActivity;
		if (idle > 45_000 && !body.asleep) {
			body.asleep = true;
			sound("doze");
		}
		if (
			pointer &&
			now - pointer.at > 1400 &&
			now - pointer.at < 9000 &&
			bond.trust > 0.3 &&
			!body.asleep
		) {
			const side = pointer.x > vw * 0.5 ? -1 : 1;
			body.goTo(
				{ x: clamp(pointer.x + side * 90, 60, vw - 60), y: clamp(pointer.y + 70, 120, vh - 30) },
				"drift",
			);
		} else if (!body.held) {
			const h = homeSpot();
			const t = body.target;
			if (
				Math.hypot(t.x - h.x, t.y - h.y) > 4 &&
				(!pointer || now - pointer.at > 9000 || bond.trust <= 0.3)
			)
				body.goTo(h, "drift");
		}
		if (whichLayer() === "2020" && !seabedTold && !telling) {
			const rect = strataEls.get("2020")?.getBoundingClientRect();
			if (rect && rect.bottom < vh * 1.05) {
				seabedTold = true;
				tell(
					{
						lines:
							bond.trust > 0.45
								? [
										"This is the bottom. Everything above grew from here.",
										CONTENT.story.quote,
										"Thanks for coming all the way down with me.",
									]
								: ["This is the bottom. Everything above grew from here."],
						face: "shy",
					},
					"The seabed",
				);
			}
		}
	}

	function lookBehaviour(now: number) {
		if (mode === "fetching") return;
		if (mode === "telling" && thought.dataset.state === "open") {
			const r = pebble.getBoundingClientRect();
			if (now % 4000 < 2600) body.lookAt({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
			else if (pointer) body.lookAt(pointer);
			return;
		}
		if (hovered) {
			const o = orbs.get(hovered.id)?.getBoundingClientRect();
			if (o) {
				body.lookAt({ x: o.left + o.width / 2, y: o.top + o.height / 2 });
				return;
			}
		}
		if (crumb) return;
		if (pointer && now - pointer.at < 2500) body.lookAt(pointer);
		else body.lookAt(null);
	}

	function lightsFor(): { x: number; y: number; r: number; w: number; color: Rgb }[] {
		const out: { x: number; y: number; r: number; w: number; color: Rgb }[] = [];
		for (const m of MEMORIES) {
			const el = orbs.get(m.id)!;
			const r = el.getBoundingClientRect();
			if (r.bottom < -200 || r.top > vh + 200) continue;
			const seen = el.hasAttribute("data-seen");
			const taken = el.hasAttribute("data-taken");
			const deep = m.deep && bond.trust < 0.3;
			const w = taken ? 0 : (seen ? 0.25 : 0.75) * (hovered === m ? 1.7 : 1) * (deep ? 0.6 : 1);
			out.push({
				x: r.left + r.width / 2,
				y: r.top + r.height / 2,
				r: r.width * 0.35,
				w,
				color: hslToRgb(m.hue, 0.8, 0.55),
			});
			if (out.length >= 16) break;
		}
		return out;
	}

	world?.resize(vw, vh, window.devicePixelRatio || 1);
	let last = performance.now();
	function frame(now: number) {
		const dt = Math.min(0.05, (now - last) / 1000);
		last = now;
		time += dt;
		if (document.hidden) {
			requestAnimationFrame(frame);
			return;
		}
		const layerNow = whichLayer();
		if (layerNow !== currentLayer) setLayerHue(layerNow);
		for (const m of MEMORIES) {
			if (!m.deep) continue;
			orbs.get(m.id)?.toggleAttribute("data-open", bond.trust >= 0.3);
		}
		if (telling && !telling.paused && time > telling.next && mode !== "fetching") {
			if (!telling.done) advance();
			else closeThought();
		}
		if (mode === "perched") {
			const dot = sheet.querySelector<HTMLElement>("[data-sheet-dot]");
			if (dot) {
				const { p, r } = dotPoint(dot);
				body.goTo(p, "dart");
				body.creature.size.target = r / body.radius;
				if (Math.hypot(body.creature.x - p.x, body.creature.y - p.y) < 30) body.place(p);
			}
		}
		if (mode === "home" && window.scrollY < 4) {
			const { p, r } = dotPoint(homeDot);
			body.goTo(p, "swim");
			body.creature.size.target = r / body.radius;
			if (Math.hypot(body.creature.x - p.x, body.creature.y - p.y) < 3) delete root.dataset.wispOut;
		} else if (mode !== "intro") root.dataset.wispOut = "";
		freeBehaviour(now);
		lookBehaviour(now);
		stepCrumb(dt);
		body.step(dt, { w: vw, h: vh });
		body.draw();
		const c = body.center;
		const R = body.radius * body.creature.size.value;
		if (fallback) {
			fallback.style.width = fallback.style.height = `${R * 2}px`;
			fallback.style.transform = `translate3d(${c.x - R}px, ${c.y - R}px, 0)`;
		}
		const hs = Math.max(48, R * 2.3);
		hit.style.width = hit.style.height = `${hs}px`;
		hit.style.transform = `translate3d(${(c.x - hs / 2).toFixed(1)}px, ${(c.y - hs / 2).toFixed(1)}px, 0)`;
		placeThought();
		placeWhisper();
		if (world) {
			world.render({
				time,
				scroll: window.scrollY,
				total: document.documentElement.scrollHeight,
				view: vh,
				wisp: [c.x, c.y, R, mode === "perched" ? 0 : 1 + body.creature.glow.value * 0.4],
				glow: body.glowA,
				lights: lightsFor(),
				ripples,
				calm: reduced ? 1 : 0,
				night,
			});
		}
		requestAnimationFrame(frame);
	}

	thought.dataset.state = "closed";
	document.fonts.ready.then(() => {
		intro();
		requestAnimationFrame(frame);
	});

	Object.assign(window, {
		familiar: {
			ask,
			fetch: (id: string) => {
				const m = MEMORIES.find((x) => x.id === id);
				if (m) fetchMemory(m);
			},
			dive,
			openSheet,
			closeSheet,
			bond,
			body,
			face: (f: CreatureFace, s = 2) => body.feel(f, s),
			forget: () => bond.forget(),
		},
	});
}
