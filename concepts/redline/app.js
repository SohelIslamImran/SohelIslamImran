const REVS = [
  { date: "Jun 2020", year: "2020", text: "I have a phone, a question, and no map yet.", note: "Passed SSC. College was out of reach for the moment, and software was not an obvious path. I read about freelancing on a phone." },
  { date: "Nov 2020", year: "2020", text: "I have a computer, a question, and no map yet.", note: "My family used their savings to buy my first computer, before there was any proof." },
  { date: "Dec 2020", year: "2020", text: "I have a computer, a course, and a habit: watch it twice, build it once.", note: "Programming Hero’s web course. Every lesson twice, once to understand and once to build along, then change the example." },
  { date: "Jun 2021", year: "2021", text: "I build screens for a React Native app, as an unpaid intern.", note: "Tilleli, a US-based events startup. My first real codebase, with real people depending on it." },
  { date: "2022", year: "2022", text: "I build a React Native app, from its screens to payments, search, maps, and store releases.", note: "Firebase, Stripe, RevenueCat, Algolia, Google Maps, EAS. Nearly three years on one product." },
  { date: "Dec 2023", year: "2023", text: "I build mobile features, and I follow them into the API.", note: "Joined Kuno as a mobile application developer on a language-learning app." },
  { date: "Oct 2024", year: "2024", text: "I build mobile features, and native modules that other developers ship.", note: "expo-in-app-updates: Kotlin for Android, Swift for iOS, one small TypeScript API over both." },
  { date: "Jan 2025", year: "2025", text: "I build product features end to end: the interface, the API, and the data.", note: "Full Stack Engineer at Kuno. React, Elysia on Bun, Drizzle, PostgreSQL, Redis." },
  { date: "Mar 2026", year: "2026", text: "I follow product problems all the way through the stack.", note: "Lead Full Stack Engineer. Architecture, application security, and the delivery system behind them." },
  { date: "Next", year: "next", text: "I follow your product problem all the way through the stack.", note: "Unwritten. The next revision might be yours.", future: true },
];
const CURRENT = 8;
const EMAIL = "sohelislamimran@gmail.com";

const $ = (id) => document.getElementById(id);
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const still = () => reduced.matches;
const pad = (n) => String(n).padStart(2, "0");
const words = (s) => s.split(" ");
const norm = (w) => w.toLowerCase().replace(/[.,:;]/g, "");

function match(a, b) {
  const n = a.length, m = b.length;
  const t = Array.from({ length: n + 1 }, () => new Int16Array(m + 1));
  for (let i = n - 1; i >= 0; i--)
    for (let j = m - 1; j >= 0; j--)
      t[i][j] = norm(a[i]) === norm(b[j]) ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1]);
  const map = new Array(m).fill(-1);
  let i = 0, j = 0;
  while (i < n && j < m) {
    if (norm(a[i]) === norm(b[j])) { map[j] = i; i++; j++; }
    else if (t[i + 1][j] >= t[i][j + 1]) i++;
    else j++;
  }
  return map;
}

const births = [];
REVS.forEach((r, k) => {
  const toks = words(r.text);
  if (k === 0) { births.push(toks.map(() => 0)); return; }
  const prev = words(REVS[k - 1].text);
  const map = match(prev, toks);
  births.push(toks.map((_, j) => (map[j] >= 0 ? births[k - 1][map[j]] : k)));
});

{
  const sentence = $("sentence");
  const note = $("rev-note");
  const live = $("rev-live");
  const track = $("track");
  const ticks = $("ticks");
  const tip = $("blame-tip");
  const blameBtn = $("blame");
  const playBtn = $("play");
  let at = CURRENT;
  let spans = [];
  let timer = 0;
  let playing = false;
  let blaming = false;

  ticks.style.setProperty("--n", REVS.length);
  ticks.innerHTML = REVS.map((r, k) => `<li class="tick${r.future ? " next" : ""}" data-k="${k}">${r.future ? "next" : pad(k + 1)}<span>${r.date}</span></li>`).join("");

  const make = (text, j) => {
    const s = document.createElement("span");
    s.className = "w";
    s.textContent = text;
    s.dataset.j = j;
    return s;
  };

  const decorate = () => {
    const b = births[at];
    spans.forEach((s, j) => {
      s.dataset.birth = b[j];
      s.dataset.rev = REVS[at].future && b[j] === at ? "?" : pad(b[j] + 1);
      s.style.setProperty("--age", at === 0 ? 1 : (at - b[j]) / at);
      s.classList.toggle("future", !!REVS[at].future && b[j] === at);
    });
  };

  const lay = (list) => {
    sentence.textContent = "";
    list.forEach((s, j) => {
      if (j) sentence.append(" ");
      sentence.append(s);
    });
  };

  const meta = (k) => {
    $("rev-id").textContent = REVS[k].future ? "rev —" : `rev ${pad(k + 1)}`;
    $("rev-date").textContent = REVS[k].date;
    track.setAttribute("aria-valuenow", k + 1);
    track.setAttribute("aria-valuetext", `Revision ${k + 1}, ${REVS[k].date}: ${REVS[k].text}`);
    ticks.querySelectorAll(".tick").forEach((t, i) => {
      t.classList.toggle("on", i === k);
      t.classList.toggle("done", i < k);
    });
    $("rail-fill").style.setProperty("--p", `${(k / (REVS.length - 1)) * 100}%`);
    note.classList.add("out");
    clearTimeout(note._t);
    note._t = setTimeout(() => {
      note.textContent = REVS[k].note;
      note.classList.remove("out");
    }, still() ? 0 : 260);
    live.textContent = playing ? "" : `${REVS[k].date}. ${REVS[k].text}`;
  };

  const show = (k) => {
    spans = words(REVS[k].text).map((w, j) => make(w, j));
    at = k;
    lay(spans);
    decorate();
    meta(k);
  };

  let pending = null;
  const flush = () => {
    if (!pending) return;
    clearTimeout(pending.t);
    const run = pending.run;
    pending = null;
    run();
  };

  const go = (k, fast = false) => {
    flush();
    k = Math.max(0, Math.min(REVS.length - 1, k));
    if (k === at) return;
    if (still()) return show(k);
    const map0 = match(words(REVS[at].text), words(REVS[k].text));
    const keep0 = new Set(map0.filter((i) => i >= 0));
    const doomed = spans.filter((_, i) => !keep0.has(i));
    if (fast || !doomed.length) return commit(k, fast);
    doomed.forEach((s, i) => { s.style.setProperty("--i", i); s.classList.add("striking"); });
    pending = { run: () => commit(k, false), t: setTimeout(() => flush(), 380 + Math.min(doomed.length, 8) * 45) };
  };

  const commit = (k, quick) => {
    const from = words(REVS[at].text);
    const to = words(REVS[k].text);
    const map = match(from, to);
    const box = sentence.getBoundingClientRect();
    const first = spans.map((s) => s.getBoundingClientRect());
    sentence.querySelectorAll(".ghost, .caret").forEach((g) => g.remove());
    const kept = new Set(map.filter((i) => i >= 0));
    const ghosts = [];
    spans.forEach((s, i) => {
      if (kept.has(i) || quick) return;
      const r = first[i];
      const g = document.createElement("span");
      g.className = "ghost";
      g.style.setProperty("--strike", 1);
      g.textContent = s.textContent;
      g.style.left = `${r.left - box.left}px`;
      g.style.top = `${r.top - box.top}px`;
      ghosts.push(g);
    });
    const next = to.map((w, j) => {
      if (map[j] >= 0) {
        const s = spans[map[j]];
        s.classList.remove("ins");
        s.textContent = w;
        return s;
      }
      const s = make(w, j);
      s.classList.add("ins");
      return s;
    });
    const firstOf = new Map(next.map((s, j) => [s, map[j] >= 0 ? first[map[j]] : null]));
    spans = next;
    at = k;
    lay(spans);
    decorate();
    ghosts.forEach((g) => sentence.append(g));
    ghosts.forEach((g, i) => g.animate([{ opacity: 1 }, { opacity: 0, transform: "translateY(.25em)", filter: "blur(3px)" }], { duration: 520 + i * 30, easing: "ease-in", fill: "forwards" }).finished.then(() => g.remove(), () => {}));
    const now = sentence.getBoundingClientRect();
    let firstIns = null;
    spans.forEach((s, j) => {
      const was = firstOf.get(s);
      const r = s.getBoundingClientRect();
      if (was) {
        const dx = was.left - box.left - (r.left - now.left);
        const dy = was.top - box.top - (r.top - now.top);
        if (dx || dy) s.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }], { duration: quick ? 420 : 820, easing: "cubic-bezier(.5,0,.15,1)" });
      } else {
        if (!firstIns) firstIns = { s, r };
        s.animate([{ opacity: 0, transform: "translateY(.4em)", filter: "blur(6px)" }, { opacity: 0, transform: "translateY(.4em)", filter: "blur(6px)", offset: quick ? 0 : .3 }, { opacity: 1, transform: "none", filter: "blur(0)" }], { duration: quick ? 380 : 980 + Math.min(j, 12) * 35, easing: "cubic-bezier(.2,.7,.1,1)" });
      }
    });
    if (firstIns && !quick) {
      const c = document.createElement("span");
      c.className = "caret";
      c.style.left = `${firstIns.r.left - now.left - 6}px`;
      c.style.top = `${firstIns.r.top - now.top + firstIns.r.height * .08}px`;
      sentence.append(c);
      setTimeout(() => c.remove(), 1300);
    }
    meta(k);
  };

  const stop = () => {
    clearTimeout(timer);
    flush();
    playing = false;
    playBtn.setAttribute("aria-pressed", "false");
    playBtn.textContent = "Replay";
  };

  const play = (from = 0) => {
    stop();
    playing = true;
    playBtn.setAttribute("aria-pressed", "true");
    playBtn.textContent = "Stop";
    show(from);
    const step = () => {
      if (at >= CURRENT) { stop(); live.textContent = `${REVS[at].date}. ${REVS[at].text}`; return; }
      go(at + 1);
      timer = setTimeout(step, at === CURRENT ? 0 : 2300);
    };
    timer = setTimeout(step, 1500);
  };

  playBtn.addEventListener("click", () => (playing ? stop() : play(0)));

  const indexAt = (x) => {
    const r = ticks.getBoundingClientRect();
    const w = r.width / REVS.length;
    return Math.max(0, Math.min(REVS.length - 1, Math.floor((x - r.left) / w)));
  };
  let dragging = false;
  track.addEventListener("pointerdown", (e) => {
    stop();
    dragging = true;
    track.setPointerCapture(e.pointerId);
    go(indexAt(e.clientX));
  });
  track.addEventListener("pointermove", (e) => {
    if (dragging && indexAt(e.clientX) !== at) go(indexAt(e.clientX), true);
  });
  const end = () => (dragging = false);
  track.addEventListener("pointerup", end);
  track.addEventListener("pointercancel", end);
  track.addEventListener("keydown", (e) => {
    const k = { ArrowLeft: at - 1, ArrowDown: at - 1, ArrowRight: at + 1, ArrowUp: at + 1, Home: 0, End: REVS.length - 1 }[e.key];
    if (k === undefined) return;
    e.preventDefault();
    stop();
    go(k);
  });

  const setBlame = (on) => {
    blaming = on;
    sentence.classList.toggle("blaming", on);
    blameBtn.setAttribute("aria-pressed", String(on));
  };
  blameBtn.addEventListener("click", () => setBlame(!blaming));

  sentence.addEventListener("pointerover", (e) => {
    const w = e.target.closest(".w");
    if (!w || !w.dataset.birth) return;
    const b = +w.dataset.birth;
    spans.forEach((s) => s.classList.toggle("lit", s.dataset.birth === w.dataset.birth));
    const r = w.getBoundingClientRect();
    const host = $("revision").getBoundingClientRect();
    tip.textContent = REVS[at].future && b === at ? `“${norm(w.textContent)}”, not written yet` : `“${norm(w.textContent)}”, written in rev ${pad(b + 1)}, ${REVS[b].date}`;
    tip.style.left = `${Math.min(r.left - host.left, host.width - 260)}px`;
    tip.style.top = `${r.bottom - host.top + 8}px`;
    tip.classList.add("on");
  });
  sentence.addEventListener("pointerleave", () => {
    spans.forEach((s) => s.classList.remove("lit"));
    tip.classList.remove("on");
  });

  const saved = window.claude?.hot?.data;
  if (still() || saved?.rev !== undefined) show(saved?.rev ?? CURRENT);
  else play(0);

  window.claude?.hot?.snapshot?.(() => ({ rev: at, problem: $("problem").value }));
  if (saved?.problem) $("problem").value = saved.problem;

  addEventListener("keydown", (e) => {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.target.closest("input, textarea, [role=slider]") || $("keys").open) return;
    const heroVisible = $("revision").getBoundingClientRect().bottom > innerHeight * .4;
    if (heroVisible && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
      e.preventDefault();
      stop();
      go(at + (e.key === "ArrowRight" ? 1 : -1));
    } else if (e.key === "b" || e.key === "B") setBlame(!blaming);
  });
}

{
  const SKIP = ".note, .mark, .glyph, .sr-only, .when";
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
  document.querySelectorAll(".clause .ref, .clause .aside").forEach((el) => el.before(WJ));
  document.querySelectorAll(".clause .aside").forEach((el) => el.prepend(WJ));
  const clauses = [...document.querySelectorAll(".clause")];
  clauses.forEach((c) => c.querySelectorAll("p, li").forEach(wrap));

  const targets = (scope) => [...scope.querySelectorAll(".w, .glyph, .mark, .close-glyph")].filter((el) => !el.closest(".aside[hidden]") && el.offsetParent);

  const flip = (scope, mutate, skip) => {
    if (still()) return mutate();
    const els = targets(scope);
    const before = new Map(els.map((el) => [el, el.getBoundingClientRect()]));
    mutate();
    targets(scope).forEach((el) => {
      if (skip && skip.contains(el)) return;
      const a = before.get(el);
      if (!a) return;
      const b = el.getBoundingClientRect();
      const dx = a.left - b.left, dy = a.top - b.top;
      if (Math.abs(dx) < .5 && Math.abs(dy) < .5) return;
      el.animate([{ left: `${dx}px`, top: `${dy}px` }, { left: "0px", top: "0px" }], { duration: 640, easing: "cubic-bezier(.3,.7,.1,1)" });
    });
  };

  const toggle = (btn, force) => {
    const aside = $(btn.getAttribute("aria-controls"));
    const open = force ?? btn.getAttribute("aria-expanded") !== "true";
    if (open === (btn.getAttribute("aria-expanded") === "true")) return;
    const scope = btn.closest(".clause");
    btn.setAttribute("aria-expanded", String(open));
    if (open) {
      flip(scope, () => { aside.hidden = false; }, aside);
      if (!still()) aside.querySelectorAll(".w").forEach((w, i) => {
        w.style.setProperty("--i", Math.min(i, 60));
        w.classList.remove("sinking");
        w.classList.add("welling");
      });
    } else {
      const ws = [...aside.querySelectorAll(".w")];
      if (still()) { aside.hidden = true; return; }
      ws.forEach((w, i) => {
        w.style.setProperty("--i", Math.min(ws.length - i, 40));
        w.classList.remove("welling");
        w.classList.add("sinking");
      });
      setTimeout(() => flip(scope, () => {
        aside.hidden = true;
        ws.forEach((w) => w.classList.remove("sinking"));
      }), 300 + Math.min(ws.length, 40) * 8);
    }
  };

  document.addEventListener("click", (e) => {
    const p = e.target.closest(".paren");
    if (p) return toggle(p);
    const m = e.target.closest(".mark");
    if (m) {
      const n = $(m.getAttribute("aria-controls"));
      const open = !n.classList.contains("open");
      flip(m.closest(".clause"), () => n.classList.toggle("open", open));
      m.setAttribute("aria-expanded", String(open));
    }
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
  });

  const rb = document.querySelector(".rollback");
  const letters = [...rb.textContent];
  rb.textContent = "";
  letters.forEach((ch, i) => {
    const s = document.createElement("span");
    s.className = "l";
    s.setAttribute("aria-hidden", "true");
    s.textContent = ch === " " ? "\u00a0" : ch;
    s.style.setProperty("--r", letters.length - i);
    rb.append(s);
  });

  const punct = $("punct");
  const marked = [...document.querySelectorAll("[data-mark]")];
  punct.innerHTML = marked.map((s, i) => `<button type="button" data-i="${i}" aria-label="${s.dataset.label}"><span aria-hidden="true">${s.dataset.mark}</span><span class="lab" aria-hidden="true">${s.dataset.label}</span></button>`).join("");
  const buttons = [...punct.children];
  const goTo = (i) => {
    const el = marked[Math.max(0, Math.min(marked.length - 1, i))];
    el.scrollIntoView({ behavior: still() ? "auto" : "smooth", block: el.id === "revision" ? "start" : "center" });
  };
  punct.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (b) goTo(+b.dataset.i);
  });
  let current = -1;
  let raf = 0;
  const locate = () => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => {
      let best = 0, score = -Infinity;
      marked.forEach((s, i) => {
        const r = s.getBoundingClientRect();
        const mid = innerHeight * .45;
        const d = r.top <= mid && r.bottom >= mid ? 1e6 : -Math.min(Math.abs(r.top - mid), Math.abs(r.bottom - mid));
        if (d > score) { score = d; best = i; }
      });
      if (best === current) return;
      current = best;
      buttons.forEach((b, i) => b.classList.toggle("on", i === best));
      clauses.forEach((c) => c.classList.toggle("in-view", c === marked[best]));
    });
  };
  addEventListener("scroll", locate, { passive: true });
  addEventListener("resize", locate);
  locate();

  addEventListener("keydown", (e) => {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.target.closest("input, textarea") || $("keys").open) return;
    if (e.key === "]") goTo(current + 1);
    else if (e.key === "[") goTo(current - 1);
    else if (e.key === ".") goTo(marked.length - 1);
    else if (e.key === "?") $("keys").showModal();
    else if (e.key === "(") {
      document.querySelectorAll(".paren[aria-expanded=false]").forEach((p) => {
        const r = p.getBoundingClientRect();
        if (r.bottom > 0 && r.top < innerHeight) toggle(p, true);
      });
    } else return;
    e.preventDefault();
  });
  $("keys-open").addEventListener("click", () => $("keys").showModal());
}

{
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

{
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
    out.textContent = "";
    out.append(`Your revision: “${line}” Your mail app should open with it. If it doesn’t, write to `);
    const a = document.createElement("a");
    a.href = href;
    a.textContent = EMAIL;
    out.append(a, ".");
    location.href = href;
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
