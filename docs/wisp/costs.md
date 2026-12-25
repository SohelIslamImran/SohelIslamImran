# Wisp costs and research

Production sets `WISP_FREE_AI=1` in `cloudflare.config.ts`, so Workers AI
answers within Wisp's daily budget. Without that flag a deployment makes
**zero hosted inference calls**. There is no new subscription. Device speech and an already available device model
run in the browser. The Worker still serves published knowledge and
checks requests. Browser speech recognition can use the browser vendor's
service. The site still needs hosting, storage and request capacity.

Hosted inference is optional. In production, only set `WISP_FREE_AI=1`
on an account whose plan prevents billed Workers AI usage. Separately,
`WISP_FREE_BACKUPS=1` enables the configured backup keys when the CMS
allows them. Only use keys with provider-enforced free limits. The flags
express the operator's choice and cannot check a provider's billing plan.
Leaving both unset keeps both paths off even when keys are present.
Local development retains the separate `WISP_DEV_AI=1` switch.

## Where the money would go with hosted inference enabled

| Part                                                                         | Runs on                                                                 | Cost                                                                                          |
| ---------------------------------------------------------------------------- | ----------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Body, life, habitat, sounds                                                  | The visitor's browser (WebGL2, Web Audio)                               | $0                                                                                            |
| On-device voice (Pocket TTS) and device ears (Moonshine, Whistle or Kirinki) | The visitor's device. Files are served as static assets                 | $0. Static-asset requests are free and unlimited on Workers, and assets cost nothing to store |
| Commands ("dark mode", "scroll down")                                        | The browser, or the server without a model                              | $0, never an AI turn                                                                          |
| Conversation turns                                                           | Workers AI: Gemma (chat), Whisper (ears), Aura-2 (studio voice)         | Inside the free allocation of 10,000 neurons a day (both Workers plans)                       |
| Budget and usage                                                             | D1: two round trips per turn                                            | A few rows per turn                                                                           |
| Backup brains and ears                                                       | Google AI Studio, OpenRouter and Groq with the separate opt-in and keys | Depends on the provider plan. Use only hard-capped free accounts.                             |
| Device brain                                                                 | Chrome's built-in Gemini Nano, only if already on the device            | $0                                                                                            |
| Offline and over-budget answers                                              | Wisp's notes, by word matching on the server or in the browser          | $0                                                                                            |

The CMS limits Wisp's own estimate of hosted inference:
`limits.dailyNeurons` is clamped to 9,500 (default 9,000) in
`lib/wisp/settings.ts` and `server/wisp/config.server.ts`. On Workers Free,
calls past 10,000 neurons fail instead of being billed. On Workers Paid they
would cost $0.011 per 1,000 neurons, and the
account allowance is shared. Wisp's estimates cannot guarantee a zero
bill on a paid account. See [Workers AI pricing](https://developers.cloudflare.com/workers-ai/platform/pricing/)
and [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/).

## What a turn costs

Rates are in `NEURON_RATES` (`server/wisp/config.server.ts`). Estimates are
deliberately pessimistic.

| Piece                                                                             | Neurons               |
| --------------------------------------------------------------------------------- | --------------------- |
| Prompt: about 3,150–3,900 tokens since the knowledge rewrite (it was about 7,600) | 29–35                 |
| Reply: up to 220 tokens (balanced length)                                         | up to 6               |
| Listening: Whisper large-v3 turbo, about 47 per audio minute, utterance only      | about 4 for 5 seconds |
| Studio voice: Aura-2, about 2,700 per 1,000 characters                            | about 400 per reply   |

So a turn costs about 35–45 neurons without the studio voice: roughly 200
or more turns a day for the whole site. The studio voice is off by default
because a single reply costs as much as ten turns. Turned on, it gets its
own daily share (`limits.studioNeurons`, default 3,500, so about eight
replies), and each visitor gets about two studio replies a day before their
device voice takes over.

Per visitor (hashed IP) per UTC day: 30 turns, 2,400 neurons, 300 studio
characters. Every turn is charged a reserve (120 neurons) before any model
runs, so abandoned or parallel turns still count, and settled after. Turns
that never reached a model are refunded: refused, left early, noise, or a
command. Early "speculative" turns, sent on a pause, are rate-limited on
their own count.

## When the day's allowance is spent

1. **Studio share spent:** sentences use the on-device voice, then the
   browser's own voice.
2. **Workers AI spent, slow or failing:** the backup brains answer (Gemma on
   Google AI Studio and OpenRouter, then Groq's gpt-oss) and Groq's Whisper
   listens, if their keys are set and the CMS allows backups. A visitor past
   their share is answered by the backups too, for 10 more turns. See
   [brain.md](brain.md).
3. **No brain answers:** a desktop Chrome that already has Gemini Nano answers
   from the same prompt (`components/wisp/device-brain.ts`). Otherwise typed
   and tapped questions get Wisp's notes (`server/wisp/notes.server.ts`).
   Spoken ones go through the device's own ears first
   (`components/wisp/local-ears.ts`), then the same path.
4. **Server unreachable:** the device's model, if it has seen Wisp's
   instructions this visit, or the browser's offline notes
   (`lib/wisp/fallback.ts`), which answer the basics: contact, résumé, story,
   work and links.

## Research and decisions

### Voice and rendering experiments, December 2026

The final silhouette is a single drop. The gaze moves ahead of the body
when a little drop escapes, an idea informed by research on
[interactive gaze](https://la.disneyresearch.com/publication/realistic-and-interactive-robot-gaze/).

### Browser recognition comparison

Run `bun scripts/wisp-asr-benchmark.mjs` on macOS with the local Vite
server on port 5763, the listed system voices, ffmpeg and Chromium.
The test passes the same 24 synthetic English clips (190 words) through
each browser worker including name normalization. The initial 12 clips
informed normalization rules. The second 12 added new questions.
Median inference excludes download, model initialization and endpointing.

| Recognizer     | Compressed model assets | Errors | Deleted words | Word error rate | Median time |
| -------------- | ----------------------: | -----: | ------------: | --------------: | ----------: |
| Moonshine Base |                   47 MB |      3 |             0 |           1.58% |      251 ms |
| Whistle        |                   17 MB |      4 |             1 |           2.11% |      125 ms |
| Kirinki-110M   |                  162 MB |      4 |             1 |           2.11% |      221 ms |

Moonshine is the default because it missed the fewest words. Whistle
remains the smallest and fastest. Published choices are preserved.
These figures are one local run and do not establish accuracy in live rooms.
The [Kirinki model card](https://huggingface.co/FeanorLabs/Kirinki-110M)
describes a smaller Apple Core ML package. Wisp uses the browser ONNX
encoder, decoder and joint network without the optional edit model.
Moonshine and Kirinki share the ONNX runtime with Pocket.
[Browser recognition](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition)
is a fallback and may use an external speech service.

Pocket produced a first chunk in about 100 ms once ready, but cold
startup took several seconds. We kept it and rendered the fixed first
invitation ahead of time. That addresses startup without making every
visitor fetch another model. We checked the sizes of
[Kokoro](https://huggingface.co/onnx-community/Kokoro-82M-ONNX/tree/main/onnx)
and [Whisper Tiny](https://huggingface.co/onnx-community/whisper-tiny.en/tree/main/onnx)
as alternatives. We did not run those two models. A separate local
[Qwen model](https://huggingface.co/Qwen/Qwen3-0.6B) would add another
large download. The default uses an already installed device model when
available and published notes otherwise.

| Question                              | Decision                                                                  | Why                                                                                                                                                                       |
| ------------------------------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| How to draw a living creature cheaply | One WebGL2 fragment shader over one triangle (`renderer.ts`)              | No dependencies, no textures, a single draw call. The body is continuous maths, so springs map straight to uniforms and squash, gloss, ears and waking cost nothing extra |
| What Wisp _is_ on the page            | The headline's full stop, alive                                           | It belongs to the site's typography instead of floating over it. It is invisible until it matters, and asleep it is pixel-identical to the glyph                          |
| How it shows state                    | The body only (no tail, rings or indicators)                              | Sound, thought and speech change the face, light and posture.                                                                                                             |
| Where it may sit                      | Typographic perches plus a clearance check                                | It never covers what the visitor came to read. Phones have no margins, so there it peeks from the edge                                                                    |
| How it greets each visitor            | Lines composed on the device from weighted fragments (`welcome.ts`)       | Instant and free, never an AI turn, and nothing about the visitor leaves the device. It still varies by visit, clock, page and how they arrived, and never repeats itself |
| How it loads                          | Settings at hydration, code a beat after `load`, shader built in parallel | Wisp is ready about 0.3 s sooner without competing with first paint; its code is never fetched when the CMS has it off                                                    |
| Chat model                            | Gemma (`@cf/google/gemma-4-26b-a4b-it`) on Workers AI                     | Free allocation, streams, good enough for short and truthful replies from a compact prompt                                                                                |
| Prompt size                           | Compact index plus details matched per question                           | 49–58% fewer tokens than the old fact sheet, so more turns a day for the same budget                                                                                      |
| Server ears                           | Whisper large-v3 turbo on Workers AI; Groq's whisper-large-v3 as backup   | Hears accents and names best; only the utterance is sent, never silence                                                                                                   |
| Device ears                           | Moonshine Base, Whistle or Kirinki                                        | See browser comparison above.                                                                                                                                             |
| Device voice                          | Pocket TTS (Kyutai) in a worker                                           | Real words, natural, free per reply. Chosen earlier over a larger model for its download size                                                                             |
| Studio voice                          | Aura-2 on Workers AI, off by default                                      | Best quality, but it costs most of the daily allowance                                                                                                                    |
| Bot protection                        | Self-hosted proof of work (`lib/wisp/proof.ts`)                           | No third-party service, no cookies, no cost                                                                                                                               |

### Evaluated, not adopted yet: Phonon 31m

On 2026-12-10 a lab compared Pocket with Phonon 31m (`phonon-tts@0.8.4`,
Apache-2.0 weights and voices) in Chromium and WebKit on an M2 Pro, under
the site's own CSP, COOP and COEP.

|                               |  Pocket (today) | Phonon 31m (q8) |
| ----------------------------- | --------------: | --------------: |
| Download per visitor          |         ≈ 79 MB |         ≈ 56 MB |
| Speed, Chromium (3–4 threads) | 3.25× real time |           12.5× |
| Speed, WebKit (1 thread)      |           1.89× |           4.65× |
| First audio, warm             |        ≈ 106 ms |         ≈ 16 ms |
| Memory                        |         +1.3 GB |        +0.47 GB |

Phonon needed no header changes, and Whisper understood every voice it
tried, both raw and through Wisp's creature chain. Each extra voice is only
236 KB, so the CMS could offer several. The lab's pick was "Fennick the
Young Elf", with Freya, Juniper and Zoey as brighter alternatives.

Before switching, the owner should listen to the rendered samples. Wisp's
voice is judged by ear, and Pocket stays the default until then. The
integration is mostly a swap inside `local-voice.ts`, plus a second
manifest from `scripts/wisp-voice-assets.ts`. Two details matter:

- Always pass same-origin model URLs, or the runtime fetches from Hugging Face.
- Use one thread where `Atomics.waitAsync` is missing.

Avoid Phonon's 40m models: they are licensed CC BY-NC (non-commercial).
