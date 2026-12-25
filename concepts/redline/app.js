const REVS = [
  { date: "Jun 2020", text: "I have a phone, a question, and no map yet.", note: "Passed SSC. College was out of reach for the moment, and software was not an obvious path. I read about freelancing on a phone." },
  { date: "Nov 2020", text: "I have a computer, a question, and no map yet.", note: "My family used their savings to buy my first computer, before there was any proof." },
  { date: "Dec 2020", text: "I have a computer, a course, and a habit: watch it twice, build it once.", note: "Programming Hero’s web course. Every lesson twice, once to understand and once to build along, then change the example." },
  { date: "Jun 2021", text: "I build screens for a React Native app, as an unpaid intern.", note: "Tilleli, a US-based events startup. My first real codebase, with real people depending on it." },
  { date: "2022", text: "I build a React Native app, from its screens to payments, search, maps, and store releases.", note: "Firebase, Stripe, RevenueCat, Algolia, Google Maps, EAS. Nearly three years on one product." },
  { date: "Dec 2023", text: "I build mobile features for a language-learning app, and ship them to both stores.", note: "Joined Kuno as a mobile application developer: React Native and Expo features, and the store releases behind them." },
  { date: "Oct 2024", text: "I build mobile features, and native modules that other developers ship.", note: "expo-in-app-updates: Kotlin for Android, Swift for iOS, one small TypeScript API over both." },
  { date: "Jan 2025", text: "I build product features end to end: the interface, the API, and the data.", note: "Full Stack Engineer at Kuno. React, Elysia on Bun, Drizzle, PostgreSQL, Redis." },
  { date: "Mar 2026", text: "I follow product problems all the way through the stack.", note: "Lead Full Stack Engineer. Architecture, application security, and the delivery system behind them." },
  { date: "Next", text: "I follow your product problem all the way through the stack.", note: "Unwritten. The next revision might be yours.", future: true },
];
const CURRENT = 8;
const LAST = REVS.length - 1;
const EMAIL = "sohelislamimran@gmail.com";

const pad = (n) => String(n).padStart(2, "0");
const words = (s) => s.split(" ");
const norm = (w) => w.toLowerCase().replace(/[.,:;]/g, "");
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ease = (t) => (t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

function match(a, b) {
  const n = a.length, m = b.length;
  const t = Array.from({ length: n + 1 }, () => new Int16Array(m + 1));
  for (let i = n - 1; i >= 0; i--)
    for (let j = m - 1; j >= 0; j--)
      t[i][j] = norm(a[i]) === norm(b[j]) ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1]);
  const ops = [];
  let i = 0, j = 0;
  while (i < n || j < m) {
    if (i < n && j < m && norm(a[i]) === norm(b[j])) { ops.push({ kind: "keep", a: i, b: j, text: b[j] }); i++; j++; }
    else if (j >= m || (i < n && t[i + 1][j] >= t[i][j + 1])) { ops.push({ kind: "del", a: i, text: a[i] }); i++; }
    else { ops.push({ kind: "ins", b: j, text: b[j] }); j++; }
  }
  return ops;
}

const firstSeen = new Map();
REVS.forEach((r, k) => words(r.text).forEach((w) => { if (!firstSeen.has(norm(w))) firstSeen.set(norm(w), k); }));
const fresh = REVS.map((r, k) => (k === 0 ? new Set() : new Set(match(words(REVS[k - 1].text), words(r.text)).filter((o) => o.kind === "ins").map((o) => o.b))));

function start() {
  const $ = (id) => document.getElementById(id);
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (!reduced.matches) document.documentElement.classList.add("motion");
  const still = () => reduced.matches;
  const store = {
    get: (k) => { try { return window.sessionStorage.getItem(k) ?? window.localStorage.getItem(k); } catch { return null; } },
    session: (k, v) => { try { window.sessionStorage.setItem(k, v); } catch {} },
    local: (k, v) => { try { window.localStorage.setItem(k, v); } catch {} },
  };
  let shortcutsOn = store.get("redline-keys") !== "off";
  const shortcutTarget = (e) => {
    if (!shortcutsOn || e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || $("keys").open) return false;
    const el = document.activeElement;
    return !el || el === document.body || !el.closest("a, button, input, textarea, select, [role=button], [role=slider], [tabindex]");
  };

  hero($, still, store, shortcutTarget);
  manuscript($, still, store, shortcutTarget, (v) => { shortcutsOn = v; }, () => shortcutsOn);
  nameSwap($);
  contact($);
}

function hero($, still, store, shortcutTarget) {
  const sentence = $("sentence-v");
  const note = $("rev-note");
  const live = $("rev-live");
  const track = $("track");
  const ticks = $("ticks");
  const tip = $("blame-tip");
  const blameBtn = $("blame");
  const playBtn = $("play");
  const fill = $("rail-fill");
  const N = REVS.length;
  let pos = CURRENT;
  let shown = null;
  let parts = [];
  let settled = -1;
  let blaming = false;
  let tween = null;
  let script = null;
  let dragging = false;
  let announce = false;

  ticks.style.setProperty("--n", N);
  ticks.innerHTML = REVS.map((r, k) => `<li class="tick${r.future ? " next" : ""}" data-k="${k}">${r.future ? "next" : `${pad(k + 1)}<span>${r.date}</span>`}</li>`).join("");
  const tickEls = [...ticks.children];

  const span = (text, last) => {
    const s = document.createElement("span");
    s.className = "w";
    const t = document.createElement("span");
    t.className = "t";
    t.textContent = text;
    s.append(t, last ? "" : " ");
    return s;
  };

  const buildClean = (k) => {
    const toks = words(REVS[k].text);
    parts = toks.map((w, j) => ({ kind: "keep", el: span(w, j === toks.length - 1), text: w, j }));
    sentence.replaceChildren(...parts.map((p) => p.el));
    parts.forEach((p) => {
      const isNew = fresh[k].has(p.j);
      p.el.classList.toggle("fresh", isNew);
      p.el.classList.toggle("future", !!REVS[k].future && isNew);
      const born = firstSeen.get(norm(p.text));
      p.el.dataset.born = born;
      p.el.dataset.rev = REVS[k].future && isNew ? "?" : pad(born + 1);
      p.el.style.setProperty("--age", k === 0 ? 1 : clamp((k - born) / k));
    });
    shown = `c${k}`;
  };

  const nib = document.createElement("span");
  nib.className = "nib";
  const SVG = "http://www.w3.org/2000/svg";
  const pen = (seed) => {
    const svg = document.createElementNS(SVG, "svg");
    svg.setAttribute("class", "pen");
    svg.setAttribute("viewBox", "0 0 100 12");
    svg.setAttribute("preserveAspectRatio", "none");
    const path = document.createElementNS(SVG, "path");
    const r = (n) => (Math.sin(seed * 12.9898 + n * 78.233) * 43758.5453) % 1;
    const y = (n) => (6 + r(n) * 2.6).toFixed(2);
    path.setAttribute("d", `M-2 ${y(1)} C 22 ${y(2)}, 38 ${y(3)}, 52 ${y(4)} S 84 ${y(5)}, 102 ${y(6)}`);
    path.setAttribute("pathLength", "100");
    svg.append(path);
    return svg;
  };

  const buildPair = (a) => {
    const ops = match(words(REVS[a].text), words(REVS[a + 1].text));
    parts = ops.map((o, i) => ({ ...o, el: span(o.text, i === ops.length - 1) }));
    sentence.replaceChildren(...parts.map((p) => p.el), nib);
    let chars = 0, dels = 0;
    parts.forEach((p, i) => {
      p.el.classList.add(p.kind);
      if (p.kind === "ins" && REVS[a + 1].future) p.el.classList.add("future");
      if (p.kind === "del") {
        p.path = pen(a * 31 + i).firstChild;
        p.el.append(p.path.parentNode);
        p.idx = dels++;
      }
      if (p.kind === "ins") {
        const t = p.el.firstChild;
        t.textContent = "";
        p.cs = [...p.text].map((ch) => { const c = document.createElement("span"); c.className = "c"; c.textContent = ch; t.append(c); return c; });
        p.cuts = p.cs.map((c) => c.offsetLeft + c.offsetWidth);
        p.from = chars;
        chars += p.cs.length;
      }
      p.w = p.el.getBoundingClientRect().width;
      if (p.cuts) p.sp = Math.max(0, p.w - p.cuts[p.cuts.length - 1]);
      if (p.path) { p.len = Math.ceil(p.w * 1.1 + 4); p.path.style.strokeDasharray = `${p.len} ${p.len}`; }
    });
    parts.dels = dels;
    parts.chars = chars;
    shown = `p${a}`;
  };

  const place = (el, x) => {
    const box = sentence.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    nib.style.transform = `translate(${(r.left - box.left + x).toFixed(1)}px, ${(r.top - box.top).toFixed(1)}px)`;
  };

  const meta = (k) => {
    $("rev-id").textContent = `rev ${pad(k + 1)}`;
    $("rev-date").textContent = REVS[k].date;
    track.setAttribute("aria-valuenow", k + 1);
    track.setAttribute("aria-valuetext", `Revision ${k + 1}, ${REVS[k].date}: ${REVS[k].text}`);
    tickEls.forEach((t, i) => { t.classList.toggle("on", i === k); t.classList.toggle("done", i < k); });
    if (note.dataset.k !== String(k)) {
      note.dataset.k = k;
      note.classList.add("out");
      clearTimeout(note._t);
      note._t = setTimeout(() => { note.textContent = REVS[k].note; note.classList.remove("out"); }, still() ? 0 : 160);
    }
  };

  const render = (p) => {
    pos = clamp(p, 0, LAST);
    const a = Math.min(Math.floor(pos + 1e-6), LAST - 1);
    const t = pos - a;
    fill.style.setProperty("--p", `${((pos + .5) / N) * 100}%`);
    meta(Math.round(pos));
    if (t < 1e-3 || t > 1 - 1e-3) {
      const c = t > .5 ? a + 1 : a;
      if (shown !== `c${c}`) buildClean(c);
      sentence.classList.toggle("blaming", blaming);
      if (settled !== c) { settled = c; if (!script && announce) live.textContent = `${REVS[c].date}. ${REVS[c].text}`; }
      return;
    }
    settled = -1;
    if (shown !== `p${a}`) buildPair(a);
    sentence.classList.remove("blaming");
    const D = parts.dels, C = parts.chars;
    const strokeT = clamp(t / .36) * (D * .6 + .4);
    const fade = clamp((t - .36) / .1);
    const shut = ease(clamp((t - .47) / .11));
    const typed = clamp((t - .6) / .38) * C;
    let at = null;
    parts.forEach((q) => {
      const s = q.el.style;
      if (q.kind === "del") {
        const p = clamp(strokeT - q.idx * .6);
        q.path.style.strokeDashoffset = q.len * (1 - ease(p));
        s.opacity = 1 - fade;
        s.width = `${q.w * (1 - shut)}px`;
        if (p > 0 && p < 1) at = [q.el, q.w * ease(p)];
      } else if (q.kind === "ins") {
        const k = Math.round(clamp(typed - q.from, 0, q.cs.length));
        q.cs.forEach((c, i) => c.classList.toggle("on", i < k));
        s.width = `${k === q.cs.length ? q.w : k ? Math.min(q.w, q.cuts[k - 1] + q.sp) : 0}px`;
        if (k > 0 && k <= q.cs.length && typed - q.from < q.cs.length + .5) at = [q.el, k ? q.cuts[k - 1] : 0];
      }
    });
    if (!at) {
      const next = parts.find((q) => q.kind === "ins" && Math.round(typed - q.from) < q.cs.length);
      const last = [...parts].reverse().find((q) => q.kind === "del");
      if (t >= .36 && next) at = [next.el, 0];
      else if (t < .36 && parts.find((q) => q.kind === "del")) at = [parts.find((q) => q.kind === "del").el, 0];
      else if (last) at = [last.el, 0];
    }
    nib.classList.toggle("on", !!at && t > .01 && t < .99);
    if (at) place(at[0], at[1]);
  };

  const measureBox = () => {
    const probe = sentence.cloneNode(false);
    probe.removeAttribute("id");
    probe.style.cssText = `position:absolute;visibility:hidden;left:-9999px;top:0;width:${sentence.clientWidth}px;height:auto;min-height:0`;
    sentence.after(probe);
    let tall = 0;
    const texts = REVS.map((r) => r.text);
    texts.forEach((t) => { probe.textContent = t; tall = Math.max(tall, probe.getBoundingClientRect().height); });
    probe.remove();
    sentence.style.setProperty("--box", `${Math.ceil(tall)}px`);
    const nprobe = note.cloneNode(false);
    nprobe.removeAttribute("id");
    nprobe.style.cssText = `position:absolute;visibility:hidden;left:-9999px;width:${note.clientWidth}px;min-height:0`;
    note.after(nprobe);
    let ntall = 0;
    REVS.forEach((r) => { nprobe.textContent = r.note; ntall = Math.max(ntall, nprobe.getBoundingClientRect().height); });
    nprobe.remove();
    note.style.minHeight = `${Math.ceil(ntall)}px`;
    shown = null;
    render(pos);
  };

  const animate = (to, ms, then) => {
    cancelAnimationFrame(tween?.raf);
    if (still() || ms <= 0) { tween = null; render(to); then?.(); return; }
    const from = pos, begin = performance.now();
    const linear = Math.abs(to - from) > 1.2;
    tween = { raf: 0, to };
    const tick = (now) => {
      const t = clamp((now - begin) / ms);
      render(from + (to - from) * (linear ? t : ease(t)));
      if (t < 1) tween.raf = requestAnimationFrame(tick);
      else { tween = null; then?.(); }
    };
    tween.raf = requestAnimationFrame(tick);
  };

  const stopScript = () => {
    if (!script) return;
    clearTimeout(script.t);
    script = null;
    playBtn.setAttribute("aria-pressed", "false");
    playBtn.textContent = "Replay from 2020";
  };

  const replay = (rewind) => {
    stopScript();
    announce = true;
    ticks.classList.remove("hint");
    script = { t: 0 };
    playBtn.setAttribute("aria-pressed", "true");
    playBtn.textContent = "Stop";
    live.textContent = "Replaying the sentence’s revisions from 2020.";
    const forward = () => {
      if (!script) return;
      if (Math.round(pos) >= CURRENT) {
        stopScript();
        store.session("redline-seen", "1");
        live.textContent = `${REVS[CURRENT].date}. ${REVS[CURRENT].text}`;
        return;
      }
      animate(Math.round(pos) + 1, 1700, () => { if (script) script.t = setTimeout(forward, 900); });
    };
    if (rewind && !still()) {
      sentence.classList.add("reset");
      script.t = setTimeout(() => {
        if (!script) return;
        render(0);
        sentence.classList.remove("reset");
        script.t = setTimeout(forward, 1100);
      }, 320);
    } else { render(0); script.t = setTimeout(forward, 1100); }
  };

  playBtn.addEventListener("click", () => {
    if (script) { stopScript(); animate(CURRENT, 500); }
    else replay(Math.round(pos) !== 0);
  });

  const posAt = (x) => {
    const r = ticks.getBoundingClientRect();
    const col = r.width / N;
    return clamp((x - r.left - col / 2) / col, 0, LAST);
  };
  let pending = 0;
  track.addEventListener("pointerdown", (e) => {
    stopScript();
    announce = true;
    ticks.classList.remove("hint");
    dragging = true;
    track.setPointerCapture(e.pointerId);
    track.classList.add("dragging");
    animate(posAt(e.clientX), 260);
  });
  track.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    cancelAnimationFrame(pending);
    pending = requestAnimationFrame(() => {
      if (tween) return;
      render(posAt(e.clientX));
    });
  });
  const end = () => {
    if (!dragging) return;
    dragging = false;
    track.classList.remove("dragging");
    cancelAnimationFrame(pending);
    animate(Math.round(tween ? tween.to : pos), 340);
  };
  track.addEventListener("pointerup", end);
  track.addEventListener("pointercancel", end);
  const step = (d, repeat) => {
    stopScript();
    announce = true;
    const base = tween ? tween.to : Math.round(pos);
    animate(clamp(base + d, 0, LAST), repeat ? 240 : 900);
  };
  track.addEventListener("keydown", (e) => {
    const dir = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key];
    if (dir) { e.preventDefault(); step(dir, e.repeat); }
    else if (e.key === "Home" || e.key === "End") { e.preventDefault(); stopScript(); animate(e.key === "Home" ? 0 : LAST, 1200); }
  });

  const setBlame = (on) => {
    blaming = on;
    sentence.classList.toggle("blaming", on && settled >= 0);
    blameBtn.setAttribute("aria-pressed", String(on));
  };
  blameBtn.addEventListener("click", () => setBlame(!blaming));

  sentence.addEventListener("pointerover", (e) => {
    const w = e.target.closest(".w");
    if (!w || w.dataset.born === undefined) return;
    const b = +w.dataset.born;
    sentence.querySelectorAll(".w").forEach((s) => s.classList.toggle("lit", s.dataset.born === w.dataset.born));
    const r = w.getBoundingClientRect();
    const host = $("revision").getBoundingClientRect();
    const word = w.textContent.trim().replace(/[.,:;]/g, "");
    tip.textContent = w.classList.contains("future") ? `“${word}”, not written yet` : `“${word}”, first written in rev ${pad(b + 1)}, ${REVS[b].date}`;
    tip.style.left = `${clamp(r.left - host.left, 8, host.width - 300)}px`;
    tip.style.top = `${r.bottom - host.top + 8}px`;
    tip.classList.add("on");
  });
  sentence.addEventListener("pointerleave", () => {
    sentence.querySelectorAll(".lit").forEach((s) => s.classList.remove("lit"));
    tip.classList.remove("on");
  });

  window.addEventListener("keydown", (e) => {
    if (!shortcutTarget(e)) return;
    const heroVisible = $("revision").getBoundingClientRect().bottom > window.innerHeight * .4;
    if (heroVisible && (e.key === "ArrowLeft" || e.key === "ArrowRight")) { e.preventDefault(); step(e.key === "ArrowRight" ? 1 : -1, e.repeat); }
    else if (e.key === "b" || e.key === "B") setBlame(!blaming);
  });

  window.addEventListener("redline:suggest", (e) => {
    const text = e.detail;
    REVS[LAST] = { ...REVS[LAST], text, note: "Suggested by you, just now. Press the full stop again to send it." };
    fresh[LAST] = new Set(match(words(REVS[LAST - 1].text), words(text)).filter((o) => o.kind === "ins").map((o) => o.b));
    words(text).forEach((w) => { if (!firstSeen.has(norm(w))) firstSeen.set(norm(w), LAST); });
    shown = null;
    note.dataset.k = "";
    measureBox();
  });

  const interrupt = () => { if (script) { stopScript(); animate(CURRENT, 600); } };
  window.addEventListener("wheel", interrupt, { passive: true });
  window.addEventListener("touchstart", (e) => { if (!e.target.closest("#track, #play")) interrupt(); }, { passive: true });
  window.addEventListener("keydown", (e) => { if (e.key === "Escape") interrupt(); });

  const saved = window.claude?.hot?.data;
  render(saved?.rev ?? CURRENT);
  window.claude?.hot?.snapshot?.(() => ({ rev: Math.round(pos), problem: $("problem").value }));
  if (saved?.problem) $("problem").value = saved.problem;

  const fonts = document.fonts?.ready ?? Promise.resolve();
  Promise.race([fonts, new Promise((r) => setTimeout(r, 1200))]).then(() => {
    measureBox();
    new ResizeObserver(measureBox).observe(sentence.parentElement);
    fonts.then(measureBox);
    if (still() || saved || store.get("redline-seen")) return;
    setTimeout(() => {
      const r = $("revision").getBoundingClientRect();
      if (announce || dragging || tween || r.bottom < window.innerHeight * .6 || document.hidden) { if (!announce) ticks.classList.add("hint"); return; }
      store.local("redline-seen", "1");
      replay(true);
    }, 3200);
  });
}

function manuscript($, still, store, shortcutTarget, setKeys, keysOn) {
  const SKIP = ".note, .mark, .glyph, .sr-only, .when, .yr, .essay, .redo";
  const wrap = (root) => {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => (n.parentElement.closest(SKIP) || !n.data.trim() ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
    });
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach((n) => {
      const frag = document.createDocumentFragment();
      n.data.split(/(\s+)/).forEach((part) => {
        if (!part) return;
        if (/^\s+$/.test(part)) frag.append(part);
        else {
          const s = document.createElement("span");
          s.className = "w";
          s.textContent = part;
          frag.append(s);
        }
      });
      n.replaceWith(frag);
    });
  };
  const WJ = "\u2060";
  document.querySelectorAll(".clause .ref, .clause .aside, .clause .yr").forEach((el) => el.before(WJ));
  document.querySelectorAll(".clause .aside").forEach((el) => el.prepend(WJ));
  const clauses = [...document.querySelectorAll(".clause")];
  clauses.forEach((c) => c.querySelectorAll("p, li").forEach(wrap));

  const onScreen = (r) => r.bottom > -100 && r.top < window.innerHeight + 100;
  const flip = (scope, mutate, skip) => {
    if (still()) return mutate();
    const els = [...scope.querySelectorAll(".w, .glyph, .mark, .close-glyph, .yr")].filter((el) => !el.closest(".aside[hidden]"));
    const before = new Map();
    els.forEach((el) => { const r = el.getBoundingClientRect(); if (onScreen(r)) before.set(el, r); });
    mutate();
    before.forEach((a, el) => {
      if (skip && skip.contains(el)) return;
      const b = el.getBoundingClientRect();
      const dx = a.left - b.left, dy = a.top - b.top;
      if (Math.abs(dx) < .5 && Math.abs(dy) < .5) return;
      el.animate([{ left: `${dx}px`, top: `${dy}px` }, { left: "0px", top: "0px" }], { duration: 620, easing: "cubic-bezier(.3,.7,.1,1)" });
    });
  };

  const unitsOf = (aside) => (aside.classList.contains("essay") ? [...aside.querySelectorAll(".chapter")] : [...aside.querySelectorAll(".w")]);

  const setMany = (btns, open) => {
    const changing = btns.filter((b) => (b.getAttribute("aria-expanded") === "true") !== open);
    if (!changing.length) return;
    const asides = changing.map((b) => $(b.getAttribute("aria-controls")));
    asides.forEach((x) => clearTimeout(x._t));
    changing.forEach((b) => b.setAttribute("aria-expanded", String(open)));
    const root = $("manuscript");
    if (open) {
      flip(root, () => asides.forEach((x) => { x.hidden = false; }), { contains: (el) => asides.some((x) => x.contains(el)) });
      if (!still()) asides.forEach((x) => unitsOf(x).forEach((w, i) => { w.style.setProperty("--i", Math.min(i, 24)); w.classList.remove("sinking"); w.classList.add("welling"); }));
      return;
    }
    flip(root, () => asides.forEach((x) => { x.hidden = true; unitsOf(x).forEach((w) => w.classList.remove("welling", "sinking")); }));
  };

  const toggle = (btn, force) => {
    const aside = $(btn.getAttribute("aria-controls"));
    const isOpen = btn.getAttribute("aria-expanded") === "true";
    const open = force ?? !isOpen;
    if (open === isOpen) return;
    clearTimeout(aside._t);
    const scope = btn.closest(".clause");
    const units = unitsOf(aside);
    btn.setAttribute("aria-expanded", String(open));
    if (open) {
      units.forEach((w) => w.classList.remove("sinking"));
      flip(scope, () => { aside.hidden = false; }, aside);
      if (!still()) units.forEach((w, i) => { w.style.setProperty("--i", Math.min(i, 40)); w.classList.add("welling"); });
      return;
    }
    if (still()) { aside.hidden = true; return; }
    units.forEach((w, i) => {
      w.style.setProperty("--i", Math.min(units.length - i, 30));
      w.classList.remove("welling");
      w.classList.add("sinking");
    });
    aside._t = setTimeout(() => {
      if (btn.getAttribute("aria-expanded") === "true") return;
      flip(scope, () => { aside.hidden = true; units.forEach((w) => w.classList.remove("sinking")); });
    }, 280 + Math.min(units.length, 30) * 8);
  };

  const wide = window.matchMedia("(min-width: 1360px)");
  const syncMarks = () => document.querySelectorAll(".mark").forEach((m) => {
    if (wide.matches) { m.removeAttribute("role"); m.removeAttribute("tabindex"); m.removeAttribute("aria-expanded"); }
    else { m.setAttribute("role", "button"); m.setAttribute("tabindex", "0"); m.setAttribute("aria-expanded", String($(m.getAttribute("aria-controls")).classList.contains("open"))); }
  });
  syncMarks();
  wide.addEventListener("change", syncMarks);
  document.addEventListener("click", (e) => {
    const p = e.target.closest(".paren");
    if (p) return toggle(p);
    const m = e.target.closest(".mark");
    if (!m) return;
    const n = $(m.getAttribute("aria-controls"));
    if (wide.matches) {
      n.classList.add("hot");
      clearTimeout(n._t);
      n._t = setTimeout(() => n.classList.remove("hot"), 1600);
      return;
    }
    const open = !n.classList.contains("open");
    flip(m.closest(".clause"), () => n.classList.toggle("open", open));
    m.setAttribute("aria-expanded", String(open));
  });
  document.addEventListener("keydown", (e) => {
    const p = e.target.closest?.(".paren, .mark");
    if (!p || (e.key !== "Enter" && e.key !== " ")) return;
    e.preventDefault();
    p.click();
  });
  document.querySelectorAll(".mark").forEach((m) => {
    const n = $(m.getAttribute("aria-controls"));
    const ref = m.closest(".ref");
    ref.addEventListener("pointerenter", () => n.classList.add("hot"));
    ref.addEventListener("pointerleave", () => n.classList.remove("hot"));
    m.addEventListener("focus", () => n.classList.add("hot"));
    m.addEventListener("blur", () => n.classList.remove("hot"));
  });

  const plainBtn = $("plain");
  let plain = false;
  plainBtn.addEventListener("click", () => {
    plain = !plain;
    plainBtn.setAttribute("aria-pressed", String(plain));
    setMany([...document.querySelectorAll(".paren")], plain);
    if (!wide.matches) document.querySelectorAll(".mark").forEach((m) => {
      $(m.getAttribute("aria-controls")).classList.toggle("open", plain);
      m.setAttribute("aria-expanded", String(plain));
    });
    if (plain && $("revision").getBoundingClientRect().bottom > 0) $("manuscript").scrollIntoView({ behavior: still() ? "auto" : "smooth" });
  });

  const stack = $("stack");
  const once = new IntersectionObserver((entries) => {
    if (!entries.some((en) => en.isIntersecting)) return;
    once.disconnect();
    setTimeout(() => toggle(stack.querySelector(".paren"), true), still() ? 0 : 700);
  }, { threshold: .6 });
  once.observe(stack);

  const rb = document.querySelector(".rollback-v");
  const letters = [...rb.textContent];
  rb.textContent = "";
  letters.forEach((ch, i) => {
    const s = document.createElement("span");
    s.className = "l";
    s.textContent = ch === " " ? "\u00a0" : ch;
    s.style.setProperty("--r", letters.length - i);
    rb.append(s);
  });

  const punct = $("punct");
  const marked = [...document.querySelectorAll("[data-mark]")];
  punct.innerHTML = marked.map((s, i) => `<button type="button" data-i="${i}" aria-label="${s.dataset.label}"><span aria-hidden="true">${s.dataset.mark}</span><span class="lab" aria-hidden="true">${s.dataset.label}</span></button>`).join("") + `<span class="now" id="punct-now" aria-hidden="true"></span>`;
  const buttons = [...punct.querySelectorAll("button")];
  const goTo = (i) => {
    const el = marked[clamp(i, 0, marked.length - 1)];
    el.scrollIntoView({ behavior: still() ? "auto" : "smooth", block: el.id === "revision" ? "start" : "center" });
  };
  punct.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (b) goTo(+b.dataset.i);
  });
  let current = -1, raf = 0;
  const locate = () => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => {
      let best = 0, score = -Infinity;
      const mid = window.innerHeight * .45;
      marked.forEach((s, i) => {
        const r = s.getBoundingClientRect();
        const d = r.top <= mid && r.bottom >= mid ? 1e6 : -Math.min(Math.abs(r.top - mid), Math.abs(r.bottom - mid));
        if (d > score) { score = d; best = i; }
      });
      if (best === current) return;
      current = best;
      buttons.forEach((b, i) => {
        b.classList.toggle("on", i === best);
        if (i === best) b.setAttribute("aria-current", "location");
        else b.removeAttribute("aria-current");
      });
      clauses.forEach((c) => c.classList.toggle("in-view", c === marked[best]));
      $("punct-now").textContent = marked[best].dataset.label;
      punct.classList.toggle("at-top", best === 0);
    });
  };
  window.addEventListener("scroll", locate, { passive: true });
  window.addEventListener("resize", locate);
  locate();

  window.addEventListener("keydown", (e) => {
    if (!shortcutTarget(e)) return;
    if (e.key === "]") goTo(current + 1);
    else if (e.key === "[") goTo(current - 1);
    else if (e.key === ".") goTo(marked.length - 1);
    else if (e.key === "?") $("keys").showModal();
    else if (e.key === "(") {
      document.querySelectorAll(".paren[aria-expanded=false]").forEach((p) => {
        const r = p.getBoundingClientRect();
        if (r.bottom > 0 && r.top < window.innerHeight) toggle(p, true);
      });
    } else return;
    e.preventDefault();
  });
  $("keys-open").addEventListener("click", () => $("keys").showModal());
  $("keys-open-2").addEventListener("click", () => $("keys").showModal());
  const seen = new IntersectionObserver((entries) => entries.forEach((en) => {
    if (!en.isIntersecting) return;
    en.target.classList.add("seen");
    seen.unobserve(en.target);
  }), { threshold: .35 });
  clauses.forEach((c) => seen.observe(c));
  const redone = new IntersectionObserver((entries) => entries.forEach((en) => {
    if (!en.isIntersecting) return;
    en.target.classList.add("seen");
    redone.unobserve(en.target);
  }), { rootMargin: "0px 0px -15% 0px" });
  document.querySelectorAll(".redo ins").forEach((ins) => {
    const text = ins.textContent;
    ins.textContent = "";
    const said = document.createElement("span");
    said.className = "sr-only";
    said.textContent = text;
    ins.append(said);
    [...text].forEach((ch, i) => {
      const c = document.createElement("span");
      c.className = "k";
      c.setAttribute("aria-hidden", "true");
      c.style.setProperty("--i", String(i));
      c.textContent = ch;
      ins.append(c);
    });
    redone.observe(ins.closest(".redo"));
  });
  const keysToggle = $("keys-toggle");
  const syncKeys = () => {
    keysToggle.setAttribute("aria-pressed", String(keysOn()));
    keysToggle.textContent = keysOn() ? "Single-key shortcuts: on" : "Single-key shortcuts: off";
  };
  syncKeys();
  keysToggle.addEventListener("click", () => { setKeys(!keysOn()); store.local("redline-keys", keysOn() ? "on" : "off"); syncKeys(); });
}

function nameSwap($) {
  const name = $("name");
  let pinned = false;
  name.addEventListener("pointerenter", (e) => e.pointerType === "mouse" && name.classList.add("bn"));
  name.addEventListener("pointerleave", (e) => e.pointerType === "mouse" && !pinned && name.classList.remove("bn"));
  name.addEventListener("click", () => {
    pinned = !name.classList.contains("bn") || !pinned;
    name.classList.toggle("bn", pinned);
  });
  name.addEventListener("focus", () => name.classList.add("bn"));
  name.addEventListener("blur", () => { pinned = false; name.classList.remove("bn"); });
}

function contact($) {
  const form = $("suggest");
  const input = $("problem");
  const out = $("suggest-out");
  const stopBtn = $("stop");
  const fit = () => { input.style.width = `${Math.max(input.value.length || input.placeholder.length, 4) * .5 + .6}em`; };
  if (!CSS.supports("field-sizing", "content")) { fit(); input.addEventListener("input", fit); }
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const problem = input.value.trim() || "your product problem";
    const line = `I follow ${problem} all the way through the stack.`;
    stopBtn.classList.remove("sent");
    void stopBtn.offsetWidth;
    stopBtn.classList.add("sent");
    const href = `mailto:${EMAIL}?subject=${encodeURIComponent("A suggested revision")}&body=${encodeURIComponent(`${line}\n\n`)}`;
    const q = document.createElement("q");
    q.textContent = line;
    const a = document.createElement("a");
    a.href = href;
    a.textContent = EMAIL;
    const top = document.createElement("a");
    top.href = "#revision";
    top.textContent = "revision 10 at the top";
    top.addEventListener("click", () => window.setTimeout(() => $("track").focus(), 600));
    out.replaceChildren("Revision drafted: ", q, " It is now ", top, ". Your mail app should open with it; if it doesn’t, send it to ", a, ".");
    window.dispatchEvent(new CustomEvent("redline:suggest", { detail: line }));
    out.classList.add("sent");
    window.location.href = href;
  });
  document.addEventListener("click", async (e) => {
    if (e.target.id !== "copy") return;
    try {
      await navigator.clipboard.writeText(EMAIL);
      e.target.textContent = "Copied";
    } catch {
      e.target.textContent = "Select the address to copy";
    }
    setTimeout(() => (e.target.textContent = "Copy address"), 2200);
  });
}

start();
