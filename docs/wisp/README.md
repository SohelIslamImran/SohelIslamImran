# Wisp

> The full stop at the end of the headline is alive.

Wisp is the portfolio's companion: a tiny, intelligent, living drop that
inhabits the page. It is not a chatbot in a box. There is no launcher, panel,
ring or menu. It is the drop of living water that was the headline's full
stop, and everything it does, it does with its body.

This folder is the reference for how Wisp should look, behave and be built.
The short rules for agents are in the root `AGENTS.md`; architecture details
live in the source docblocks (start at `src/components/wisp/session.ts` and
`src/components/wisp/life.ts`).

| Document                           | What it covers                                                               |
| ---------------------------------- | ---------------------------------------------------------------------------- |
| This page                          | Character, the visit, body language, controls, standards, page markup        |
| [architecture.md](architecture.md) | Modules, the frame loop, the voice pipeline, the turn on the server, actions |
| [costs.md](costs.md)               | What Wisp costs to run (≈ $0), the budget, the research behind each choice   |
| [validation.md](validation.md)     | How to check a change, dev hooks, browser recipes, known limits              |

## Character

- **Tiny and alive.** A drop of water with a face: two eyes, a mouth, a
  tongue, a heartbeat glowing inside. An aurora drifts in it and light
  pools under it like a caustic; it sloshes when it moves, ripples run round
  its rim when it lands, and a few fireflies keep it company. It breathes,
  blinks and looks around, and now and then does something of its own
  accord: a stretch, a hum, a blep, a wink, a sneeze, a chase after a
  firefly (which it may gulp). It is curious and playful, and it never sits
  still the way a widget does.
- **Witty, deadpan and warm.** Short sentences and real words (`lib/wisp/persona.ts`):
  "I'm a full stop. I don't write scripts, I end them." No exclamation marks,
  no "anything else?", no sales talk. With recruiters it gets to the point.
- **Futuristic and organic.** Glass, light and soft physics. It takes its
  colours from the site's accent and theme (`lib/wisp/palette.ts`), so it
  belongs to whatever look the site has today.
- **Honest.** Facts come only from the published portfolio and the owner's
  notes. Asked whether it is an AI, it says yes. Its body never pretends:
  the microphone light shows only while the microphone is really open.

## A visit

1. **Asleep.** The page renders with the headline's full stop drawn as a
   round dot over the font's square glyph (`styles/wisp-home.css`). While
   Wisp's code loads, that dot gathers itself, breathing light in
   (`html[data-wisp-stirring]`). Wisp takes its place only once the headline
   has finished rising in, drawing the very same disc, so the handover can't
   be seen. Then, while its voice loads, its fireflies gather in to it from
   the right of the headline, a little more light with each breath, and a
   glint marks the voice arriving.
2. **Waking.** A gloss sweeps across the ink dot, it swells into glass, opens
   its eyes and hops out of the line. It grows only as it takes off, so it
   never covers the last letter. While it is out, the glyph is hidden
   (`html[data-wisp-out]`) so the headline doesn't show two dots.
3. **Welcome.** A moment later it does a little flip and a welcome appears
   beside it, said aloud where the browser already allows sound and Wisp's
   own voice is ready (most browsers allow none before a tap, so usually it
   is silent), with a small
   act: a wave, a peek at someone it knows, a blep for a joke. The line is
   composed for this visit from what the device knows (`lib/wisp/welcome.ts`):
   a first visit or a return (how long away, how many visits, the last
   project read), the visitor's clock, the page, and the kind of site that
   sent them. It never opens the same way twice running, and rare moments
   get rare lines (a tenth visit, midnight on the dot). A first visit then
   adds how to talk to it, its only manual. The owner's own lines in the CMS
   replace the composed ones.
4. **Living.** It perches where full stops go: the end of a heading, the top
   edge of a card. It rides the page as it scrolls and hops ahead when the
   visitor scrolls on. On a fast fling or a new page it rides the window
   instead, held in view while the page races past, and hops to a perch once
   the page settles. With nowhere to sit it hovers in a margin; on a phone
   it peeks in from the window's edge. While the visitor reads it keeps
   still, blinking and breathing. Otherwise it does a small act every few
   seconds, never the same twice running: a glance, a smile at the visitor,
   a stretch, a hum, a hop, a blep, a wink, a wiggle, a spin, a shake, a
   firefly chase, a yawn (more of them late at night), now and then a sneeze
   or a hiccup. Left alone long enough it dozes.
5. **Talking.** The first tap asks, in words, for the microphone, then
   (unless the welcome was already heard) introduces itself aloud in a line
   made for this visitor ("Hi, I'm Wisp.
   Ask me anything about Kuno."). With the browser's own ears, a note on
   whose service hears them shows beside that hello. From then on it is
   hands-free, like a phone call: Wisp
   listens, answers and listens again. The visitor can talk over it, and it
   pauses and keeps its place.
6. **Goodbye.** Held down, Wisp curls back into its full stop.

## Body language

Each phase and mood has its own body and glow. Nothing else on screen
explains what Wisp is doing.

| What is happening  | What the body does                                                                                             |
| ------------------ | -------------------------------------------------------------------------------------------------------------- |
| Asleep             | It is the headline's `.`: same size, baseline and ink, measured from the font                                  |
| Idle               | Breathing, blinking, glancing about, and a small act now and then (see [A visit](#a-visit)); fireflies drift   |
| Moving             | The water sloshes against the way it accelerates; landing, it squashes and a ripple runs round its rim         |
| Fast scroll        | It rides the window, held in view while the page races past, then hops to a perch                              |
| Microphone open    | Light gathers inside its rim and the halo widens, swelling with the visitor's voice                            |
| Listening, hearing | It tilts its head toward the visitor (`listen`), eyes a little wider; its heartbeat quickens while they speak  |
| Thinking           | Two drops bud beside it (`…`), its head tips and one eye narrows (`think`)                                     |
| Speaking           | The mouth follows the real speech audio (`mouth.ts`) and the glow pulses with it                               |
| Surprised, excited | It stretches up tall at constant volume (`!`, `bang`)                                                          |
| Curious, asking    | It cocks its head, one eye raised and larger, alternating sides (`?`, `ask`)                                   |
| Shy, sad           | It sinks a little and blushes or dims (`hush`)                                                                 |
| Muted              | It keeps talking with its face; its words show as captions                                                     |
| Hiding             | It is a full stop in the page's text; every seven seconds the dot swells, its light blooms and two sparks rise |

Poses are the body's springs (`cock`, `quiz` and `stand` in `lib/wisp/creature.ts`);
acts (`CreatureAct`: wiggle, blep, wink, yawn, sneeze, hiccup, gulp, …) play
on top of them for a second or two, and the fireflies are a small flock of
springs (`lib/wisp/fireflies.ts`). There is deliberately no tail or flame:
every signal lives in the drop itself.

## Sounds

Wisp's voice speaks real words; around it, Wisp makes small non-verbal
sounds, all synthesised (`sounds.ts`), never recorded, and different every
time. They are made from what a drop of liquid glass would sound like:
droplets and bubbles (a sine rising as it closes), glass (inharmonic bell
partials), soft coos through vowel formants, breath and wind (filtered noise),
and a pulsing purr. Never babble or pseudo-speech: a coo glides between at
most two vowels, and the hum is a closed-mouth tune.

| Family     | Sounds                                                                                                                    | Rule (`lib/wisp/sound-gate.ts`)                                                     |
| ---------- | ------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| Cues       | hello, listen, heard, hmm, pop, oops, happy, sad                                                                          | Always play (the visitor caused them), spaced by a hair                             |
| Touch      | chirp, coo, boop (hover), giggle, purr (petting), squeak, oof (held), whee (tossed), gasp (startled)                      | Cooldown each, a shared budget per half minute, never over the voice                |
| Moods      | yawn, sigh, ooh, chirrup, yay, dizzy, peekaboo, wiggle (wave), twirl (spin), blep, hum, sneeze, hiccup, gulp, shake, doze | Like touch, with cooldowns of 6 s to 90 s                                           |
| Movement   | blip (hop), whoosh (flight), plip (landing), splash (long flight), swoop (back into view after a scroll)                  | Quietest reactions: own budget (4 per 20 s), cooldowns, give way to any other sound |
| Expression | brighten, wonder, droop, eep                                                                                              | Barely there: one shared gap, wait after any other sound                            |

- **Mood colours everything** (`colourForMood`): pitch, brightness (the
  low-pass) and pace. Happy is higher, brighter and quicker; sleepy is lower,
  muffled and slow.
- **Place and strength.** The life engine may pass `{ pan, strength }` with a
  reaction: `pan` (-1 to 1, Wisp's place across the window) uses a narrow
  part of the stereo field, and `strength` (0–1, how fast it flew or how hard
  it landed) scales the gain and shapes movement sounds.
- **Soft by construction.** Everything sits under a 5 kHz ceiling (breath
  under 3.4 kHz, twice filtered). Levels are set from measured loudness so
  each family is even: cues, touch and moods sit together, movement about
  7 dB under them, expressions about 8 dB under.
- Nothing plays before the first tap, except the welcome where the browser
  already allows sound. The CMS can turn sounds, hover,
  petting, moods and expressions off and set the volume.

## Controls

There are no buttons on screen. Wisp is controlled by touching it and talking
to it, and the same controls exist for keyboards.

- **Tap** opens its ears (the first time, it asks for the microphone in
  words first). While it talks, a tap interrupts; while it listens, a tap
  rests the microphone.
- **Double tap** mutes or unmutes it for the visit.
- **Hold** says goodbye.
- **Drag** picks it up and sets it down somewhere else; **throw** it and it
  bounces off the window's edges.
- **Stroke** it and it giggles; **circle** it and it gets dizzy. A cursor
  resting nearby is something it leans into and follows with its eyes.
- **Spoken or typed commands** (`lib/wisp/commands.ts`) run locally, never as
  an AI turn: "be quiet", "show captions", "bye", "dark mode", "make it
  violet", "go home", "take me to the story", "contact", "scroll down",
  "back to top", "let's play hide and seek". They keep to the same CMS
  switches as replies (page actions, theme control, play): with one off,
  Wisp says so briefly instead.
- **Keyboard.** Focusing Wisp reveals the same controls as buttons, and typing
  on it opens the text box.

## Standards

Every change to Wisp keeps these:

1. **No interface chrome.** No rings, popovers, panels, menus, badges or
   button bars. The presence layer (`WispPresence.tsx`) is the only UI:
   optional captions, the microphone ask, typing, and brief whispers, moved
   with Wisp in the same frame. Each piece is a pebble of Wisp's own glass,
   lit from the side facing it, with no tail; captions fade once read
   (`lib/wisp/caption-timing.ts`), and screen readers hear every line
   through live regions that never hide.
2. **Never cover content.** Wisp never sits on text, links, buttons, fields,
   media or the dock (`stage.ts` checks clearance). The one exception is a
   phone's peek: half of Wisp shows at the window's edge, and where a card
   runs to that edge it can overlap the card's rounded border (never its
   words). Its words cover as little as they can, the headline and controls
   least of all, and keep their spot while a caption lasts
   (`lib/wisp/spatial.ts`).
3. **Quiet while the visitor reads.** Idle acts are rationed (`Attention` in
   `life.ts`). Offers are silent, rare and capped per visit.
4. **Cheap to draw.** One `requestAnimationFrame` loop writes transforms and
   shader uniforms; nothing goes through React per frame. Each frame reads
   the viewport once, before it writes anything, so the page is never laid
   out twice. The shader is built off the main thread where the browser can
   (`KHR_parallel_shader_compile`). Effects use transforms and opacity only.
5. **Reduced motion.** No hops, flicker or bounce: Wisp appears where it
   goes, and the spotlight simply appears.
6. **Real words only.** The voice speaks real words, not babble or robot
   effects. Its sounds are tiny synthesised seasoning, watery and glassy,
   quiet and rare (see [Sounds](#sounds)).
7. **Truthful body.** It shows only what is happening: open ears, a reply
   coming, the real audio.
8. **Cost stays near $0.** See [costs.md](costs.md).

## Page markup Wisp reads

| Markup                                            | Meaning                                                                                    |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| `[data-wisp-home]`                                | The home headline's last mark (`HomeHero.tsx`). Elsewhere home is the end of `main h1`     |
| `main h1`, `main h2`, `main h3`                   | The ends of their last lines are perches                                                   |
| `[data-perch]`                                    | The top edge is a perch (project cards)                                                    |
| `[data-wisp-target="…"]`                          | Something a reply can spotlight or perch by (`hero`, `contact-email`, `project:<slug>`, …) |
| `main section[id]`, `[data-wisp-section]`         | Stops for "scroll down" and "scroll up"                                                    |
| `html[data-wisp-stirring]`, `html[data-wisp-out]` | Set by Wisp: the full stop breathes while loading, and is hidden while Wisp is out         |
| `.wisp[data-voice]`                               | Set by Wisp: which voice is speaking                                                       |

## CMS

Everything the owner can tune is in the CMS section "Wisp"
(`src/lib/wisp/settings.ts`; the editor is `wisp-editor.tsx`). The groups:

- **Features:** voice input, look to talk, captions, device ears and their
  model, browser ears, backup brains, the on-device brain, studio voice,
  page actions, theme control.
- **Personality:** tone, reply length, guidance, a favourite project, lore.
- **Knowledge:** extra facts, prepared answers, topics to avoid.
- **Voice:** the on-device voice and speaker, character, fallback, pitch.
- **Appearance:** colour, size, light on the page, fireflies, and `home`
  (sleep in the headline's full stop; off, Wisp appears on the page instead).
- **Motion:** energy, roaming, celebrations, play, haptics.
- **Sounds**, **proactive** (intro, offers, tricks), and **limits** (the daily
  neuron budget, the studio share, turns per visitor).
