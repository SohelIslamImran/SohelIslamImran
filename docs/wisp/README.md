# Wisp

Wisp is the portfolio's resident companion: a thumb-sized will-o'-the-wisp made
of liquid glass with a living aurora inside. In folklore a wisp is the small
light that guides travellers through unfamiliar places, and that is its job
here. It drifts around the page, notices what the visitor is looking at, reacts
to touch with small sounds and expressions, and, when asked, talks about Sohel's
work in its own small voice.

Wisp is a character first and a feature second. Every change should leave it
feeling more alive, more trustworthy, and no more expensive.

## Read before changing Wisp

| Document                           | Read it when you…                                                                           |
| ---------------------------------- | ------------------------------------------------------------------------------------------- |
| [character.md](character.md)       | change anything a visitor sees or hears: looks, motion, lines, sounds, prompt, personality. |
| [guidelines.md](guidelines.md)     | write any Wisp code. Holds the rules, performance budgets, and the regression checklist.    |
| [architecture.md](architecture.md) | touch the turn pipeline, voices, budget, bot check, or the files under `src/*/wisp/`.       |
| [cms.md](cms.md)                   | add, change, or remove a setting the owner manages in the CMS.                              |
| [decisions.md](decisions.md)       | want to know why it is built this way (research, rejected concepts, the old Ghost).         |

## Non-negotiables

These hold whatever the task says. If a request conflicts with one, raise it
instead of quietly breaking it.

1. **Wisp is Sohel's companion, never Sohel.** It speaks about him in the third
   person, states facts only from published content and the owner's CMS
   knowledge, and never says "I can't help with that".
2. **No sound and no microphone without a tap.** The first tap on Wisp is the
   opt-in to sound; the browser's permission prompt is the opt-in to the
   microphone. Look to talk (a mouse resting on Wisp opens its ears) only
   works for a visitor who already tapped to talk on an earlier visit and
   whose browser still allows both. Proactive moments are silent bubbles.
3. **Never logs what visitors say.** No transcripts, questions, replies, or audio
   in logs, analytics, or storage. Whoever turns speech into words (the
   visitor's device, the Worker, or the browser's speech service) is named in
   the note shown before Wisp first listens.
4. **$0 a month.** Every AI call goes through the bot check, the rate limits, and
   the daily neuron budget. No CMS value can raise spending past 9,500 neurons
   a day. The backup brains are free tiers (Google AI Studio, Groq) that refuse
   rather than bill.
5. **The owner controls it without a deploy.** Behaviour that the owner might
   reasonably want to tune belongs in the CMS settings (`wisp.*`), validated
   and clamped in `src/lib/wisp/settings.ts`.
6. **It never gets in the way.** Lazy-loaded after the page is idle (only a
   CSS ember, waking as it loads, comes with the page), paused when
   the tab is hidden, still under `prefers-reduced-motion`, and hideable with a
   long press.

## Where things live

```
src/lib/wisp/          pure, tested logic (settings, sound gate, protocol, markup, palette, VAD…)
src/components/wisp/   browser-only, lazy-loaded companion (life engine, renderer, session, sounds…)
src/server/wisp/       Worker endpoints: turn, pass, config; prompt, knowledge, budget
src/components/cms/sections/wisp-editor.tsx   the CMS "Wisp" section
src/routes/api/wisp/   turn.ts, pass.ts, config.ts
migrations/0005_wisp_usage.sql
```
