import { WispSounds, type SoundKind } from "../../../src/components/wisp/sounds";
import type { CreatureFace } from "../../../src/lib/wisp/creature";
import { clamp } from "../../../src/lib/wisp/motion";
import { hslToRgb, type Rgb } from "../../../src/lib/wisp/palette";
import { Body, type Point } from "./body";
import { Bond } from "./bond";
import { IDEAS, OPENING_IDEAS, think, TOUR, type Action, type Reply } from "./brain";
import { CONTENT, EMAIL, MEMORIES, STRATA, type Layer, type Memory } from "./memories";
import { renderSheet } from "./sheet";
import { icon } from "./icons";
import { Ears, Mouth } from "./voice";
import { World } from "./world";

type Mode = "intro" | "free" | "fetching" | "telling" | "perched" | "hiding" | "home";
type Rect = { x: number; y: number; w: number; h: number };
type Light = { x: number; y: number; r: number; w: number; color: Rgb };

const LAYER_HUE: Record<Layer, number> = {
	now: 40,
	"2026": 186,
	"2025": 192,
	"2024": 198,
	"2023": 176,
	"2022": 168,
	"2021": 160,
	"2020": 150,
};

export function start() {
	const $ = <T extends Element>(sel: string) => document.querySelector(sel) as T;
	const root = document.documentElement;
	const sea = $<HTMLElement>("#sea");
	const waterCanvas = $<HTMLCanvasElement>(".water");
	const layer = $<HTMLElement>(".wisp-layer");
	const hit = $<HTMLButtonElement>(".wisp-hit");
	const thought = $<HTMLElement>(".thought");
	const pebble = $<HTMLElement>(".thought__pebble");
	const kicker = $<HTMLElement>(".thought__kicker");
	const linesEl = $<HTMLElement>(".thought__lines");
	const nextBtn = $<HTMLButtonElement>(".thought__next");
	const extra = $<HTMLElement>(".thought__extra");
	const said = $<HTMLElement>("#said");
	const trailEl = $<HTMLElement>(".trail");
	const trail = [...trailEl.querySelectorAll<HTMLElement>("i")];
	const whisper = $<HTMLFormElement>(".whisper");
	const input = $<HTMLInputElement>("#whisper-input");
	const gauge = $<HTMLElement>(".gauge");
	const sheet = $<HTMLElement>("#sheet");
	const homeDot = $<HTMLElement>("[data-home]");
	const corner = $<HTMLElement>(".corner");

	const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
	const coarse = matchMedia("(pointer: coarse)").matches;
	const hour = new Date().getHours();
	const night = hour >= 21 || hour < 6 ? 1 : 0;
	const bond = new Bond();
	const ears = new Ears();
	const mouth = new Mouth();
	mouth.on = bond.voice;

	let vw = window.innerWidth;
	let vh = window.innerHeight;
	const narrow = () => vw < 720;
	const radiusFor = () => (narrow() ? 30 : clamp(vw / 32, 34, 46));

	const strataEls = new Map<Layer, HTMLElement>();
	const strataTop = new Map<Layer, number>();
	const orbs = new Map<string, HTMLButtonElement>();
	const orbAt = new Map<string, { x: number; y: number; size: number; lw: number; lh: number }>();
	let pageHeight = 1;

	const proof = document.querySelector(".surface__proof");
	const downloads = CONTENT.hero.metrics.find((m) => m.label.includes("npm downloads"));
	if (proof && downloads) {
		proof.innerHTML = `Remote from Dhaka since 2021. Maintainer of <em>expo-in-app-updates</em>, ${downloads.value} npm downloads in the week of ${downloads.label.split("·")[1]?.trim() ?? ""}.`;
	}

	if (coarse) {
		const keys = document.querySelector(".surface__keys");
		if (keys) keys.textContent = "Tap a light, or tap Wisp to ask.";
	}

	function placeOrb(
		b: HTMLButtonElement,
		m: Memory,
		i: number,
		n: number,
		s: (typeof STRATA)[number],
	) {
		const side = (i + (s.layer.length % 2)) % 2 === 0 ? -1 : 1;
		const jitter = Math.sin((i + 1) * 12.9898 + s.label.length * 78.233) * 0.5 + 0.5;
		const surface = m.id === "now";
		const x = surface
			? narrow()
				? 75
				: 76
			: narrow()
				? 46 + side * (17 + jitter * 5)
				: 50 + side * (12 + jitter * 22);
		const y = surface
			? narrow()
				? 27
				: 62
			: (s.layer === "now" ? 30 : 36) + ((i + 0.5) / n) * (s.layer === "now" ? 40 : 56);
		const size = Math.round((narrow() ? 74 : 96) * m.weight);
		b.style.cssText = `--x:${x.toFixed(1)};--y:${y.toFixed(1)};--size:${size};--h:${m.hue};--d:${jitter.toFixed(2)}`;
	}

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
				placeOrb(b, m, i, mems.length, s);
				b.setAttribute("aria-label", `Ask Wisp about ${m.title}, ${m.when}`);
				b.innerHTML = `<span class="memory__light" aria-hidden="true">${icon(m.id)}</span><span class="memory__label" aria-hidden="true"><span class="memory__title">${m.title}</span><span class="memory__when">${m.when}</span></span>`;
				b.addEventListener("click", (e) => {
					e.stopPropagation();
					fetchMemory(m, e.detail === 0);
				});
				const light = b.querySelector<HTMLElement>(".memory__light");
				const hold = (still: boolean) => {
					const state = still ? "paused" : "";
					b.style.animationPlayState = state;
					if (light) light.style.animationPlayState = state;
				};
				b.addEventListener("pointerenter", () => {
					hovered = m;
					hold(true);
				});
				b.addEventListener("pointerleave", () => {
					if (hovered === m) hovered = undefined;
					if (document.activeElement !== b) hold(false);
				});
				b.addEventListener("focus", () => hold(true));
				b.addEventListener("blur", () => {
					if (hovered !== m) hold(false);
				});
				const surface = m.id === "now" ? document.querySelector(".surface") : null;
				if (surface) b.dataset.surface = "";
				(surface ?? section).append(b);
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
		floor.className = "stratum seabed";
		floor.innerHTML = `<p class="seabed__quote">\u201c${CONTENT.story.quote}\u201d</p><p class="seabed__sign">${CONTENT.identity.name} · <a href="mailto:${EMAIL}">${EMAIL}</a></p>`;
		sea.append(floor);
	}

	let wasNarrow = vw < 720;
	function relayout() {
		if (narrow() !== wasNarrow) {
			wasNarrow = narrow();
			for (const s of STRATA) {
				const mems = MEMORIES.filter((m) => m.layer === s.layer);
				mems.forEach((m, i) => {
					const b = orbs.get(m.id);
					if (b) placeOrb(b, m, i, mems.length, s);
				});
			}
		}
		const sy = window.scrollY;
		for (const [l, el] of strataEls) strataTop.set(l, el.getBoundingClientRect().top + sy);
		for (const [id, el] of orbs) {
			const r = el.getBoundingClientRect();
			const label = el.querySelector(".memory__label")?.getBoundingClientRect();
			orbAt.set(id, {
				x: r.left + r.width / 2,
				y: r.top + r.height / 2 + sy,
				size: r.width,
				lw: label?.width ?? 120,
				lh: label?.height ?? 36,
			});
		}
		pageHeight = document.documentElement.scrollHeight;
	}

	buildSea();

	const settleLayout = new ResizeObserver(() => {
		if (!begunLayout) return;
		relayout();
		measureObstacles();
	});
	let begunLayout = false;

	const world = World.create(waterCanvas);
	let waterLost = false;
	waterCanvas.addEventListener("webglcontextlost", (e) => {
		e.preventDefault();
		waterLost = true;
		root.dataset.waterLost = "";
	});
	waterCanvas.addEventListener("webglcontextrestored", () => location.reload());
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
		sounds?.play(kind, { pan, strength });
	}

	let mode: Mode = "intro";
	let hovered: Memory | undefined;
	let pointer: (Point & { at: number; vx: number; vy: number }) | undefined;
	let lastActivity = performance.now();
	let lastMotion = performance.now();
	let telling:
		| { reply: Reply; i: number; next: number; paused: boolean; done: boolean; from?: HTMLElement }
		| undefined;
	let fetching: { m: Memory; orb: HTMLElement; started: number; keyboard: boolean } | undefined;
	let queue: string[] = [];
	let crumb: { el: HTMLElement; x: number; y: number; vy: number } | undefined;
	const ripples: { x: number; y: number; at: number; w: number }[] = [];
	let lastScroll = window.scrollY;
	let scrollSpeed = 0;
	let seabedTold = false;
	let currentLayer: Layer = "now";
	let time = 0;
	let thrownUntil = 0;
	const introTimers: number[] = [];

	let turn = 0;

	function soon(fn: () => void, ms: number) {
		const t = turn;
		window.setTimeout(() => {
			if (t === turn) fn();
		}, ms);
	}

	function interrupt() {
		turn += 1;
		queue = [];
	}

	function later(fn: () => void, ms: number) {
		introTimers.push(window.setTimeout(fn, ms));
	}

	function cancelIntro() {
		if (mode !== "intro" && !introTimers.length) return;
		for (const t of introTimers) window.clearTimeout(t);
		introTimers.length = 0;
		const c = body.creature;
		c.wake.target = 1;
		c.size.target = 1;
		root.dataset.wispOut = "";
		root.dataset.ready = "";
		if (mode === "intro") mode = "free";
	}

	function setLayerHue(l: Layer) {
		currentLayer = l;
		root.style.setProperty("--hue", String(LAYER_HUE[l]));
		body.setAccent(LAYER_HUE[l]);
		for (const b of gauge.querySelectorAll<HTMLElement>("button")) {
			b.setAttribute("aria-current", String(b.dataset.layer === l));
		}
	}
	setLayerHue("now");

	function dotPoint(el: HTMLElement): { p: Point; r: number } {
		const r = el.getBoundingClientRect();
		const rad = r.width / 2;
		return { p: { x: r.left + rad, y: r.top + r.height }, r: rad };
	}

	function freeSpot(candidates: Point[]): Point {
		const R = body.radius * 1.3;
		const obs = obstacles();
		let best = candidates[0] ?? { x: vw * 0.8, y: vh * 0.5 };
		let bestScore = Number.POSITIVE_INFINITY;
		candidates.forEach((p, i) => {
			const me: Rect = { x: p.x - R, y: p.y - R, w: R * 2, h: R * 2 };
			let score = i * 60;
			for (const o of obs) score += overlap(me, o.r) * o.k;
			if (score < bestScore) {
				bestScore = score;
				best = p;
			}
		});
		return best;
	}

	function homeSpot(): Point {
		const at = (x: number, y: number) => ({ x: vw * x, y: vh * y });
		return freeSpot(
			narrow()
				? [at(0.8, 0.82), at(0.82, 0.62), at(0.2, 0.84), at(0.8, 0.42), at(0.5, 0.9)]
				: [at(0.8, 0.56), at(0.84, 0.32), at(0.78, 0.8), at(0.6, 0.72), at(0.86, 0.12)],
		);
	}

	function wake() {
		lastActivity = performance.now();
		if (body.asleep) {
			body.asleep = false;
			body.creature.startle(0.4);
			sound("gasp");
		}
	}

	function openThought() {
		thought.hidden = false;
		thought.dataset.state = "open";
		trailEl.dataset.state = "open";
		placement.at = -1;
		placement.h = 0;
		placement.perch = undefined;
		pebble.style.minHeight = "";
	}

	function closeThought(returnFocus = false) {
		const from = telling?.from;
		const hadFocus = thought.contains(document.activeElement);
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
		if ((returnFocus || hadFocus) && from?.isConnected) from.focus({ preventScroll: true });
	}

	const wordsIn = (text: string) => text.split(/\s+/u).filter(Boolean).length;
	function lineSeconds(text: string) {
		return Math.max(2.2, 1.1 + wordsIn(text) * (narrow() ? 0.27 : 0.24));
	}

	function showLine(text: string) {
		const leaving = linesEl.querySelectorAll<HTMLElement>(".thought__line:not([data-out])");
		for (const old of leaving) {
			old.dataset.out = "";
			window.setTimeout(() => old.remove(), 450);
		}
		const p = document.createElement("p");
		p.className = "thought__line";
		if (leaving.length) p.dataset.after = "";
		p.textContent = text;
		linesEl.append(p);
		said.textContent = text;
	}

	function syncNext() {
		if (!telling) return;
		const n = telling.reply.lines.length;
		const more = telling.i < n - 1;
		nextBtn.hidden = n <= 1;
		nextBtn.textContent = more ? `${telling.i + 1} / ${n}  →` : `${n} / ${n}`;
		nextBtn.disabled = !more;
		nextBtn.setAttribute("aria-label", more ? `Next line, ${telling.i + 1} of ${n}` : "Last line");
	}

	function tell(reply: Reply, label = "", from?: HTMLElement) {
		openThought();
		extra.replaceChildren();
		kicker.textContent = label;
		if (mode !== "perched") mode = "telling";
		body.feel(reply.face, 0);
		telling = { reply, i: -1, next: 0, paused: false, done: false, from };
		if (reply.memory) renderMemoryExtras(reply.memory);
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
		const text = reply.lines[telling.i] ?? "";
		showLine(text);
		syncNext();
		const secs = Math.max(mouth.say(text), lineSeconds(text));
		body.say(text, Math.min(secs * 0.8, text.length * 0.055 + 0.4));
		telling.next = time + secs;
		if (telling.i === reply.lines.length - 1) {
			telling.done = true;
			finishTelling();
			telling.next = time + secs + (extra.childElementCount ? 22 : 3);
		}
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
			MEMORIES.find((x) => !bond.seen.has(x.id) && x !== m)
		);
	}

	function renderMemoryExtras(m: Memory) {
		const rows: HTMLElement[] = [];
		const row = document.createElement("div");
		row.className = "pebbles";
		if (m.facts.length) {
			row.append(
				pebbleButton("In his words", "more", () => {
					const list = document.createElement("ul");
					list.className = "facts";
					for (const f of m.facts) {
						const li = document.createElement("li");
						li.textContent = f;
						list.append(li);
					}
					row.replaceWith(list);
					if (telling) telling.paused = true;
				}),
			);
		}
		for (const l of m.links) row.append(pebbleButton(l.label, "link", () => {}, l.href));
		if (row.childElementCount) rows.push(row);
		extra.replaceChildren(...rows);
	}

	function finishTelling() {
		if (!telling) return;
		const { reply } = telling;
		const m = reply.memory;
		if (queue.length) {
			const id = queue.shift();
			soon(
				() => {
					const next = MEMORIES.find((x) => x.id === id);
					if (next) fetchMemory(next, false, true);
				},
				lineSeconds(reply.lines.at(-1) ?? "") * 1000 + 300,
			);
			return;
		}
		const ideas = document.createElement("div");
		ideas.className = "pebbles";
		if (m) {
			const next = nextMemoryAfter(m);
			if (next) ideas.append(pebbleButton(`Next: ${next.title}`, "idea", () => fetchMemory(next)));
			ideas.append(pebbleButton(IDEAS.resume, "idea", openSheet));
		} else {
			for (const idea of reply.ideas ?? []) {
				ideas.append(
					pebbleButton(idea, "idea", () => (idea === IDEAS.resume ? openSheet() : ask(idea))),
				);
			}
		}
		if (ideas.childElementCount) extra.append(ideas);
	}

	function scrollToY(y: number) {
		window.scrollTo({ top: y, behavior: reduced ? "auto" : "smooth" });
	}

	function dive(l: Layer) {
		interrupt();
		cancelIntro();
		unlockAudio();
		if (telling && !telling.reply.memory) closeThought();
		sound("whoosh", 0.6);
		scrollToY(l === "now" ? 0 : (strataTop.get(l) ?? 0) - vh * 0.08);
		body.goTo({ x: narrow() ? vw * 0.7 : vw * 0.62, y: vh * 0.62 }, "swim");
		window.setTimeout(() => {
			if (mode === "free") body.goTo(homeSpot(), "drift");
		}, 1400);
	}

	function inView(id: string) {
		const o = orbAt.get(id);
		if (!o) return false;
		const y = o.y - window.scrollY;
		return y > vh * 0.15 && y < vh * 0.8;
	}

	function fetchMemory(m: Memory, keyboard = false, touring = false) {
		if (!touring) interrupt();
		cancelIntro();
		unlockAudio();
		wake();
		const orb = orbs.get(m.id);
		if (!orb) return;
		if (mode === "perched") closeSheet(false);
		closeThought();
		mode = "fetching";
		body.feel("curious", 1.2);
		if (!inView(m.id)) {
			const o = orbAt.get(m.id);
			if (o) scrollToY(o.y - vh * (narrow() ? 0.3 : 0.45));
		}
		sound("blip", 0.6);
		fetching = { m, orb, started: time, keyboard };
	}

	function stepFetch() {
		if (!fetching || mode !== "fetching") return;
		const { m, orb, started } = fetching;
		const r = orb.getBoundingClientRect();
		const target = { x: r.left + r.width / 2, y: r.top + r.height / 2 + body.radius * 0.7 };
		body.goTo(target, "dart");
		body.lookAt({ x: target.x, y: target.y - body.radius });
		const c = body.center;
		const close = Math.hypot(c.x - target.x, c.y - (target.y - body.radius)) < body.radius * 1.1;
		if ((close && time - started > 0.35) || time - started > 2.2 || reduced) gulp(m, orb);
	}

	function gulp(m: Memory, orb: HTMLElement) {
		const keyboard = fetching?.keyboard ?? false;
		fetching = undefined;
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
		const cx = r.left + r.width / 2;
		const side = cx > vw * 0.5 ? -1 : 1;
		const reach = r.width * 0.5 + body.radius * (narrow() ? 1.4 : 1.7);
		const fit = (x: number, y: number) => ({ x: clamp(x, 40, vw - 40), y: clamp(y, 60, vh - 60) });
		const aside = freeSpot([
			fit(cx + side * reach, r.top + r.height * 0.15),
			fit(cx + side * reach, r.top - body.radius * 1.2),
			fit(cx - side * reach, r.top + r.height * 0.15),
			fit(cx, r.top - body.radius * 1.8),
		]);
		body.goTo(aside, "swim");
		soon(
			() => {
				mode = "telling";
				tell({ lines, face: m.face, memory: m }, `${m.title} · ${m.when}`, orb);
				if (keyboard) nextBtn.focus({ preventScroll: true });
			},
			reduced ? 0 : 380,
		);
	}

	function tellingAnchor(): Point {
		const c = body.center;
		if (narrow()) return { x: vw * 0.82, y: vh * 0.5 };
		const x = clamp(c.x, vw * 0.16, vw * 0.84);
		const side = x > vw * 0.5 ? -1 : 1;
		const wanted = side < 0 ? Math.max(x, 34 * 16 + 160) : Math.min(x, vw - 34 * 16 - 160);
		return {
			x: clamp(wanted, vw * 0.12, vw * 0.88),
			y: clamp(c.y + body.radius, vh * 0.34, vh * 0.8),
		};
	}

	function ask(text: string) {
		cancelIntro();
		unlockAudio();
		wake();
		interrupt();
		const reply = think(text, bond.seen, bond.name);
		body.phase = "thinking";
		sound("hmm");
		soon(
			() => {
				body.phase = "idle";
				run(reply);
			},
			reduced ? 0 : 520,
		);
	}

	function run(reply: Reply) {
		if (reply.memory && !reply.action && !reply.ideas) {
			fetchMemory(reply.memory, false, true);
			return;
		}
		if (mode !== "perched") {
			mode = "telling";
			body.goTo(tellingAnchor(), "swim");
		}
		tell(reply);
		if (reply.action) act(reply.action, reply);
	}

	function act(a: Action, reply: Reply) {
		const spoken = reply.lines.reduce((t, l) => t + lineSeconds(l), 0) * 1000;
		switch (a.kind) {
			case "resume":
				window.setTimeout(
					() => {
						if (telling?.reply === reply) openSheet();
					},
					Math.min(spoken, reply.lines.length > 1 ? 99_999 : 1800),
				);
				if (reply.lines.length > 1) {
					extra.append(Object.assign(document.createElement("div"), { className: "pebbles" }));
					extra.lastElementChild?.append(pebbleButton("Open the résumé", "idea", openSheet));
				}
				return;
			case "contact": {
				const row = document.createElement("div");
				row.className = "pebbles";
				row.append(
					pebbleButton(`Email ${EMAIL}`, "link", () => {}, `mailto:${EMAIL}`),
					...CONTENT.contact.links.map((l) => pebbleButton(l.label, "link", () => {}, l.href)),
				);
				extra.prepend(row);
				return;
			}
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
				soon(() => {
					const first = MEMORIES.find((m) => m.id === TOUR[0]);
					if (first) fetchMemory(first, false, true);
				}, 1600);
				return;
		}
	}

	function hide() {
		closeThought();
		const visible = [...orbs.entries()].filter(([id]) => inView(id)).map(([, el]) => el);
		const spot = visible[Math.floor(Math.random() * visible.length)];
		const title = spot?.querySelector<HTMLElement>(".memory__title");
		if (!title) {
			tell({
				lines: ["No lights to hide behind here. Swim somewhere brighter and ask again."],
				face: "shy",
			});
			return;
		}
		mode = "hiding";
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
	}

	const outside = () =>
		[
			sea,
			gauge,
			hit,
			thought,
			trailEl,
			whisper,
			corner,
			document.querySelector<HTMLElement>(".skip"),
		].filter((el): el is HTMLElement => !!el);

	sheet.addEventListener("keydown", (e) => {
		if (e.key !== "Tab") return;
		const items = [...sheet.querySelectorAll<HTMLElement>("a[href], button:not([disabled])")];
		const first = items[0];
		const last = items.at(-1);
		if (!first || !last) return;
		if (e.shiftKey && document.activeElement === first) {
			e.preventDefault();
			last.focus();
		} else if (!e.shiftKey && document.activeElement === last) {
			e.preventDefault();
			first.focus();
		}
	});
	let sheetReturn: HTMLElement | null = null;
	function openSheet() {
		cancelIntro();
		if (!sheet.childElementCount) renderSheet(sheet);
		if (!sheet.hidden) return;
		sheetReturn = document.activeElement as HTMLElement | null;
		closeThought();
		closeWhisper();
		sheet.hidden = false;
		sheet.scrollTop = 0;
		for (const el of outside()) el.inert = true;
		mode = "perched";
		root.dataset.wispPerched = "";
		sheet.querySelector<HTMLElement>("[data-close]")?.focus({ preventScroll: true });
		if (location.hash !== "#resume") history.replaceState(null, "", "#resume");
		sound("pop");
	}

	function closeSheet(refocus = true) {
		if (sheet.hidden) return;
		sheet.hidden = true;
		for (const el of outside()) el.inert = false;
		delete root.dataset.wispPerched;
		mode = "free";
		body.creature.size.target = 1;
		body.goTo(homeSpot(), "swim");
		body.act("spin");
		if (location.hash === "#resume")
			history.replaceState(null, "", location.pathname + location.search);
		if (refocus) sheetReturn?.focus?.({ preventScroll: true });
	}

	sheet.addEventListener("click", (e) => {
		const t = e.target as HTMLElement;
		if (t.closest("[data-close]")) closeSheet();
		if (t.closest("[data-print]")) window.print();
	});
	for (const el of document.querySelectorAll("[data-open-resume]")) {
		el.addEventListener("click", (e) => {
			e.preventDefault();
			e.stopPropagation();
			openSheet();
		});
	}
	window.addEventListener("hashchange", () => {
		if (location.hash === "#resume") openSheet();
	});

	function welcome(): Reply {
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
			if (last) lines.push(`${days > 1 ? `${days} days ago` : "Last time"} it was ${last.title}.`);
			const left = MEMORIES.length - bond.seen.size;
			if (left > 0) lines.push(`${left} memories you haven't seen yet.`);
			return { lines, face: "happy", ideas: OPENING_IDEAS };
		}
		return {
			lines: [
				`${night ? "Up late? " : ""}I'm Wisp, the full stop from his headline.`,
				"His work is down there, one light each. Tap one, or ask me anything.",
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
		if (location.hash === "#resume") {
			cancelIntro();
			openSheet();
			return;
		}
		later(
			() => {
				root.dataset.wispOut = "";
				root.dataset.ready = "";
				c.wake.target = 1;
				c.glint();
				ripples.push({ x: p.x, y: p.y, at: time, w: 1.4 });
				later(
					() => {
						c.size.target = 1;
						const spot = narrow() ? { x: vw * 0.84, y: vh * 0.74 } : { x: vw - 150, y: vh * 0.26 };
						body.goTo(spot, "swim");
						body.act("spin");
						sound("blip");
					},
					reduced ? 0 : 500,
				);
				later(
					() => {
						introTimers.length = 0;
						mode = "telling";
						welcomeReply = welcome();
						tell(welcomeReply);
					},
					reduced ? 100 : 1500,
				);
			},
			reduced ? 200 : 1500,
		);
	}

	const placement: { at: number; side: string; x: number; y: number; h: number; perch?: Point } = {
		at: -1,
		side: "",
		x: 0,
		y: 0,
		h: 0,
	};

	function overlap(a: Rect, b: Rect) {
		const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
		const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
		return w > 0 && h > 0 ? w * h : 0;
	}

	let staticObstacles: { r: Rect; k: number; doc: boolean }[] = [];
	let railLeft = Number.POSITIVE_INFINITY;
	function measureObstacles() {
		const sy = window.scrollY;
		const list: { r: Rect; k: number; doc: boolean }[] = [];
		const add = (el: Element | null, k: number, pad: number, doc = true) => {
			if (!el) return;
			const r = el.getBoundingClientRect();
			if (!r.width) return;
			list.push({
				r: {
					x: r.left - pad,
					y: r.top + (doc ? sy : 0) - pad,
					w: r.width + pad * 2,
					h: r.height + pad * 2,
				},
				k,
				doc,
			});
		};
		add(document.querySelector(".surface__title"), 4, 16);
		add(document.querySelector(".surface__eyebrow"), 1, 8);
		add(document.querySelector(".surface__hint"), 1, 8);
		add(document.querySelector(".surface__proof"), 1.5, 8);
		add(document.querySelector(".seabed__quote"), 2, 12);
		add(document.querySelector(".seabed__sign"), 3, 12);
		add(gauge, 8, 16, false);
		railLeft = gauge.getBoundingClientRect().left || vw;
		add(corner, 2, 8, false);
		for (const el of document.querySelectorAll(".stratum__caption")) add(el, 1.5, 8);
		staticObstacles = list;
	}

	function obstacles(): { r: Rect; k: number }[] {
		const sy = window.scrollY;
		const out = staticObstacles.map((o) => ({
			r: o.doc ? { ...o.r, y: o.r.y - sy } : o.r,
			k: o.k,
		}));
		for (const o of orbAt.values()) {
			const y = o.y - sy;
			if (y < -200 || y > vh + 200) continue;
			out.push({
				r: { x: o.x - o.size * 0.35, y: y - o.size * 0.35, w: o.size * 0.7, h: o.size * 0.7 },
				k: 1.5,
			});
			out.push({ r: { x: o.x - o.lw / 2, y: y + o.size * 0.42, w: o.lw, h: o.lh }, k: 2 });
		}
		return out;
	}

	function placeThought(dt: number) {
		if (thought.hidden) return;
		const c = body.center;
		const t = body.target;
		const R = body.radius * body.creature.size.value;
		const anchor = { x: t.x, y: t.y - R };
		const pw = pebble.offsetWidth;
		const ph = Math.max(pebble.offsetHeight, placement.h);
		if (ph !== placement.h) {
			placement.h = ph;
			pebble.style.minHeight = `${ph}px`;
		}
		let left: number;
		let top: number;
		if (narrow()) {
			left = 12;
			top = vh - ph - 12;
			placement.side = "sheet";
			const above = top - R * 1.7;
			const far = (mode === "telling" || mode === "intro") && body.creature.y < above - R * 4;
			if ((far || body.creature.y > above) && mode !== "perched" && mode !== "fetching") {
				if (!placement.perch || Math.abs(placement.perch.y - above) > 8)
					placement.perch = freeSpot(
						[0.8, 0.5, 0.2, 0.65, 0.35].map((x) => ({ x: vw * x, y: above })),
					);
				body.goTo(placement.perch, "swim");
			}
		} else {
			const gap = Math.max(R * 3.2, 70);
			const fit = (x: number, y: number): Rect => ({
				x: clamp(x, 16, Math.min(vw - 16, railLeft - 16) - pw),
				y: clamp(y, 16, vh - ph - 16),
				w: pw,
				h: ph,
			});
			const options: Record<string, Rect> = {
				right: fit(anchor.x + gap, anchor.y - ph * 0.55),
				left: fit(anchor.x - gap - pw, anchor.y - ph * 0.55),
				below: fit(anchor.x - pw * 0.6, anchor.y + gap * 0.85),
				above: fit(anchor.x - pw * 0.6, anchor.y - gap * 0.85 - ph),
			};
			if (time - placement.at > 0.5 || !options[placement.side]) {
				placement.at = time;
				const obs = obstacles();
				const me: Rect = { x: anchor.x - R * 1.3, y: anchor.y - R * 1.3, w: R * 2.6, h: R * 2.6 };
				let best = placement.side;
				let bestScore = Number.POSITIVE_INFINITY;
				for (const [side, r] of Object.entries(options)) {
					let score = overlap(r, me) * 40;
					for (const o of obs) score += overlap(r, o.r) * o.k;
					score += Math.hypot(r.x + r.w / 2 - anchor.x, r.y + r.h / 2 - anchor.y) * 2;
					if (side === placement.side) score *= 0.6;
					if (score < bestScore) {
						bestScore = score;
						best = side;
					}
				}
				placement.side = best;
			}
			const spot = options[placement.side] ?? Object.values(options)[0];
			left = spot?.x ?? 16;
			top = spot?.y ?? 16;
		}
		const k = placement.x === 0 || reduced ? 1 : 1 - Math.exp(-dt * 7);
		placement.x += (left - placement.x) * k;
		placement.y += (top - placement.y) * k;
		left = placement.x;
		top = placement.y;
		thought.style.transform = `translate3d(${left.toFixed(1)}px, ${top.toFixed(1)}px, 0)`;
		const nx = clamp(c.x, left + 18, left + pw - 18);
		const ny = clamp(c.y, top + 18, top + ph - 18);
		pebble.style.setProperty("--ox", `${(((nx - left) / pw) * 100).toFixed(0)}%`);
		pebble.style.setProperty("--oy", `${(((ny - top) / ph) * 100).toFixed(0)}%`);
		const dx = nx - c.x;
		const dy = ny - c.y;
		const d = Math.hypot(dx, dy) || 1;
		const start = R * 1.25;
		const span = Math.max(0, d - start - 22);
		const sizes = [5, 8, 12];
		trail.forEach((el, i) => {
			const kk = (start + span * ((i + 0.5) / 3.4)) / d;
			const s = (sizes[i] ?? 8) * (narrow() ? 0.85 : 1);
			el.style.transform = `translate3d(${(c.x + dx * kk - s / 2).toFixed(1)}px, ${(c.y + dy * kk - s / 2).toFixed(1)}px, 0) scale(${s / 12})`;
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
		cancelIntro();
		whisper.hidden = false;
		if (seed) input.value = seed;
		input.focus({ preventScroll: true });
		body.feel("curious", 1.5);
		body.phase = "listening";
	}

	function closeWhisper() {
		if (whisper.hidden) return;
		whisper.hidden = true;
		input.value = "";
		if (body.phase === "listening") body.phase = "idle";
		if (document.activeElement === input) input.blur();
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
		}, 1500);
	});

	window.addEventListener("keydown", (e) => {
		unlockAudio();
		wake();
		if (e.key === "Escape") {
			if (!sheet.hidden) closeSheet();
			else if (!whisper.hidden) closeWhisper();
			else closeThought(true);
			return;
		}
		const typing = e.target instanceof HTMLInputElement;
		if (typing || !sheet.hidden || e.metaKey || e.ctrlKey || e.altKey) return;
		if (e.key === "ArrowRight" && telling && telling.i < telling.reply.lines.length - 1) {
			e.preventDefault();
			advance();
			return;
		}
		if (e.key.length === 1 && /\S/u.test(e.key)) {
			e.preventDefault();
			openWhisper(e.key);
		}
	});

	linesEl.addEventListener("click", () => {
		if (telling && telling.i < telling.reply.lines.length - 1) advance();
	});
	nextBtn.addEventListener("click", (e) => {
		e.stopPropagation();
		if (telling && telling.i < telling.reply.lines.length - 1) advance();
	});
	pebble.addEventListener("pointerenter", () => {
		if (telling) telling.paused = true;
	});
	pebble.addEventListener("pointerleave", () => {
		if (telling) {
			telling.paused = false;
			telling.next = Math.max(telling.next, time + 1.5);
		}
	});
	pebble.addEventListener("focusin", () => {
		if (telling) telling.paused = true;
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
	let holdTimer = 0;
	const track: { x: number; y: number; t: number }[] = [];

	hit.addEventListener("pointerdown", (e) => {
		cancelIntro();
		unlockAudio();
		wake();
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
			void ears.stop();
			return;
		}
		if (p.held) {
			body.held = false;
			const a = track[0];
			const b = track.at(-1);
			if (a && b && b.t > a.t) {
				const vx = ((b.x - a.x) / (b.t - a.t)) * 1000;
				const vy = ((b.y - a.y) / (b.t - a.t)) * 1000;
				if (Math.hypot(vx, vy) > 500) {
					body.throw(vx, vy);
					thrownUntil = performance.now() + 5000;
					body.feel("excited", 1.6);
					sound("whee");
					bond.warm(0.01);
				} else body.goTo({ x: body.creature.x, y: body.creature.y }, "drift");
			}
			thrownUntil = Math.max(thrownUntil, performance.now() + 4000);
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
			openWhisper();
		}
	});
	hit.addEventListener("pointerenter", () => {
		body.hovered = true;
		sound("boop");
	});
	hit.addEventListener("pointerleave", () => (body.hovered = false));

	function listen() {
		if (!Ears.supported) {
			tell({ lines: ["I can't reach a microphone here. Type to me instead."], face: "sad" });
			openWhisper();
			return;
		}
		openWhisper();
		whisper.dataset.listening = "";
		input.placeholder = "Listening…";
		sound("listen");
		const done = () => {
			delete whisper.dataset.listening;
			input.placeholder = "Ask Wisp anything…";
		};
		void ears.start(
			(text) => {
				input.value = text;
			},
			(text) => {
				done();
				closeWhisper();
				if (text.trim()) {
					sound("heard");
					ask(text);
				}
			},
			(why) => {
				done();
				tell({
					lines: [
						why === "microphone"
							? "I can't reach a microphone here. Type to me instead?"
							: "My ears listen on your device, and they aren't here yet. Type to me instead?",
					],
					face: "sad",
				});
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
			lastMotion = now;
			if (body.asleep && e.pointerType === "mouse") wake();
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
		wake();
		lastMotion = performance.now();
		const t = e.target as HTMLElement;
		if (t.closest("button, a, input, .thought__pebble, .sheet, .whisper, .corner")) return;
		ripples.push({ x: e.clientX, y: e.clientY, at: time, w: 1 });
		if (ripples.length > 6) ripples.shift();
		if (mode === "intro") return;
		if (telling?.done) closeThought();
		if (!crumb && mode === "free" && !telling) {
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
				window.setTimeout(() => {
					if (mode === "free") body.goTo(homeSpot(), "drift");
				}, 900);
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
			lastMotion = lastActivity;
			const y = window.scrollY;
			const d = y - lastScroll;
			lastScroll = y;
			scrollSpeed = clamp(d, -160, 160);
			if (mode === "free" || mode === "telling") {
				if (!reduced) body.creature.vy -= clamp(d, -120, 120) * 14;
				if (Math.abs(d) > 40 && !reduced)
					body.creature.splash(d > 0 ? -Math.PI / 2 : Math.PI / 2, 0.15);
			}
			if (telling?.reply === welcomeReply && Math.abs(y) > vh * 0.6) closeThought();
		},
		{ passive: true },
	);

	window.addEventListener("resize", () => {
		vw = window.innerWidth;
		vh = window.innerHeight;
		body.setRadius(radiusFor());
		world?.resize(vw, vh, window.devicePixelRatio || 1);
		relayout();
		measureObstacles();
		if (mode === "free") body.goTo(homeSpot(), "drift");
	});

	document.addEventListener("visibilitychange", () => {
		if (document.hidden) {
			mouth.stop();
			bond.save();
		} else {
			last = performance.now();
			if (performance.now() - lastActivity > 30_000) body.asleep = true;
			schedule();
		}
	});

	function whichLayer(): Layer {
		const mid = window.scrollY + vh * 0.5;
		let found: Layer = "now";
		for (const [l, top] of strataTop) if (top <= mid) found = l;
		return found;
	}

	function freeBehaviour(now: number) {
		if (mode !== "free" || crumb || now < thrownUntil) return;
		if (now - lastActivity > 45_000 && !body.asleep) {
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
		if (currentLayer === "2020" && !seabedTold && !telling) {
			const top = strataTop.get("2020");
			if (top !== undefined && window.scrollY + vh > top + vh * 0.9) {
				seabedTold = true;
				tell(
					{
						lines:
							bond.trust > 0.45
								? [
										"This is the bottom. Everything above grew from here.",
										`He says: \u201c${CONTENT.story.quote}\u201d`,
										"Thanks for coming all the way down with me.",
									]
								: ["This is the bottom. Everything above grew from here."],
						face: "shy",
						ideas: [IDEAS.resume, IDEAS.reach],
					},
					"The seabed",
				);
			}
		}
	}

	function lookBehaviour(now: number) {
		if (mode === "fetching") return;
		if (mode === "telling" && thought.dataset.state === "open") {
			if (now % 4000 < 2600)
				body.lookAt({
					x: placement.x + pebble.offsetWidth / 2,
					y: placement.y + pebble.offsetHeight / 2,
				});
			else if (pointer) body.lookAt(pointer);
			return;
		}
		if (hovered) {
			const o = orbAt.get(hovered.id);
			if (o) {
				body.lookAt({ x: o.x, y: o.y - window.scrollY });
				return;
			}
		}
		if (crumb) return;
		if (pointer && now - pointer.at < 2500) body.lookAt(pointer);
		else body.lookAt(null);
	}

	const lightColor = new Map(MEMORIES.map((m) => [m.id, hslToRgb(m.hue, 0.8, 0.55)] as const));
	const lights: Light[] = [];
	function lightsFor(): Light[] {
		lights.length = 0;
		const sy = window.scrollY;
		for (const m of MEMORIES) {
			const o = orbAt.get(m.id);
			const el = orbs.get(m.id);
			if (!o || !el) continue;
			const y = o.y - sy;
			if (y < -200 || y > vh + 200) continue;
			const seen = el.hasAttribute("data-seen");
			const taken = el.hasAttribute("data-taken");
			const deep = m.deep && bond.trust < 0.3;
			const w = taken ? 0 : (seen ? 0.25 : 0.75) * (hovered === m ? 1.7 : 1) * (deep ? 0.6 : 1);
			lights.push({ x: o.x, y, r: o.size * 0.35, w, color: lightColor.get(m.id) ?? [1, 1, 1] });
			if (lights.length >= 16) break;
		}
		return lights;
	}

	let welcomeReply: Reply | undefined;
	let hitSize = 0;
	let last = performance.now();
	let frameNo = 0;
	let deepOpen = bond.trust >= 0.3;
	for (const m of MEMORIES) if (m.deep) orbs.get(m.id)?.toggleAttribute("data-open", deepOpen);

	let idleTick = 0;
	function frame(now: number) {
		if (document.hidden) return;
		if (
			reduced &&
			now - lastMotion > 1500 &&
			!body.moving &&
			mode !== "fetching" &&
			Math.abs(scrollSpeed) < 0.5 &&
			++idleTick % 10 !== 0
		) {
			schedule();
			return;
		}
		const elapsed = (now - last) / 1000;
		const dt = Math.min(0.05, elapsed);
		last = now;
		time += Math.min(0.5, elapsed);
		frameNo++;
		scrollSpeed *= Math.exp(-dt * 6);
		const layerNow = whichLayer();
		if (layerNow !== currentLayer) setLayerHue(layerNow);
		if (bond.trust >= 0.3 !== deepOpen) {
			deepOpen = bond.trust >= 0.3;
			for (const m of MEMORIES) if (m.deep) orbs.get(m.id)?.toggleAttribute("data-open", deepOpen);
		}
		if (telling && !telling.paused && time > telling.next && mode !== "fetching") {
			if (telling.i < telling.reply.lines.length - 1) advance();
			else closeThought();
		}
		stepFetch();
		if (mode === "perched") {
			const dot = sheet.querySelector<HTMLElement>("[data-sheet-dot]");
			if (dot) {
				const { p, r } = dotPoint(dot);
				body.creature.size.target = Math.max(r / body.radius, 0.26);
				body.goTo(p, "dart");
				if (Math.hypot(body.creature.x - p.x, body.creature.y - p.y) < 30) body.place(p);
			}
		}
		if (mode === "home") {
			const { p, r } = dotPoint(homeDot);
			body.goTo(p, "swim");
			body.creature.size.target = r / body.radius;
			if (window.scrollY < 4 && Math.hypot(body.creature.x - p.x, body.creature.y - p.y) < 3)
				delete root.dataset.wispOut;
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
		const hs = Math.round(Math.max(48, R * 2.3));
		if (hs !== hitSize) {
			hitSize = hs;
			hit.style.width = hit.style.height = `${hs}px`;
		}
		hit.style.transform = `translate3d(${(c.x - hs / 2).toFixed(1)}px, ${(c.y - hs / 2).toFixed(1)}px, 0)`;
		placeThought(dt);
		placeWhisper();
		const quiet = now - lastMotion > 2500 && !body.moving && !telling;
		const skip =
			!world ||
			waterLost ||
			!sheet.hidden ||
			(reduced && frameNo > 2 && Math.abs(scrollSpeed) < 0.5) ||
			(quiet && frameNo % (body.asleep ? 6 : 2) !== 0);
		if (!skip) {
			world.render({
				time,
				scroll: window.scrollY,
				total: pageHeight,
				view: vh,
				speed: scrollSpeed,
				wisp: [c.x, c.y, R, mode === "perched" ? 0 : 1 + body.creature.glow.value * 0.4],
				glow: body.glowA,
				lights: lightsFor(),
				ripples,
				calm: reduced ? 1 : 0,
				night,
			});
		}
		schedule();
	}

	let raf = 0;
	function schedule() {
		cancelAnimationFrame(raf);
		raf = requestAnimationFrame(frame);
	}

	thought.dataset.state = "closed";
	const begin = () => {
		begunLayout = true;
		settleLayout.observe(document.querySelector(".surface") ?? sea);
		settleLayout.observe(sea);
		relayout();
		measureObstacles();
		world?.resize(vw, vh, window.devicePixelRatio || 1);
		intro();
		schedule();
	};
	let begun = false;
	const once = () => {
		if (begun) return;
		begun = true;
		begin();
	};
	void document.fonts.ready.then(() => {
		relayout();
		measureObstacles();
		once();
	});
	window.setTimeout(once, 1200);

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
