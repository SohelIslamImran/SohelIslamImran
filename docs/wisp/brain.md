# Wisp's brain: where its answers come from

Wisp should keep talking in its own voice, with what it knows, whatever is
down or spent, at close to no cost. This page records the options weighed (as
of December 2026), the benchmark, and the chain that came out of it. The code
is `src/server/wisp/brains.server.ts` (server) and
`src/components/wisp/device-brain.ts` (browser).

## Notes without a brain

When no brain answers, Wisp's notes (`server/wisp/notes.server.ts`) answer
from the published content. On a case study, “this project” (or “this app”,
“this one”) means the project on the page; naming another project wins. If
a highlight shares words with the question, the notes quote it as Sohel's
own words, so his account stays distinct from Wisp's voice.

The notes also keep a small amount of contextual continuity for the no-model path. The current
case-study path and the recent turn history can resolve "it", "this", "that",
"tell me more", and "what else" to the project the visitor was already
exploring. Explicit requests can reveal a real project part such as its poster,
facts, links, numbers, anatomy, or an interactive demo, and a follow-up chooses
another published highlight when one is available. Public location, writing,
credentials, testimonials, and field notes are answered from the same
published record. This continuity is passed with the turn and is never stored
on the server.

## Answer selection

In the CMS under Wisp → Listening and backups, choose the answer strategy
separately from the on-device speech recognizer. Automatic uses the configured
chain. Published notes restricts replies to published knowledge and prepared
answers. Device plus notes uses the browser model when available. Gemma and
Llama select one Workers AI model if the server has explicitly enabled it,
with local fallbacks. A CMS choice cannot activate a billed provider by itself.
The notes path can compare projects, follow questions about the same project,
and retrieve passages on relevant technologies, implementation details and
career history. It cannot generate arbitrary explanations.

## The chain

Production uses steps 1, 3 and 4. The first two steps require
separate server opt-ins, and only Workers AI is switched on. The site receives the question and up to 12
recent history entries to select relevant material. Text from a visitor
is never evidence about the owner.

1. **Gemma 4 26B on Workers AI** (`WISP_MODELS.chat`), within Wisp's daily
   neuron budget (`costs.md`).
2. **Free backup brains** (`WISP_BACKUP_BRAINS`), each only if its key is a
   Worker secret and the CMS allows backups:
   1. Gemma 4 26B on Google AI Studio (`GOOGLE_AI_API_KEY`). Skipped for
      visitors in the EEA, Switzerland and the UK, and for any visitor
      Cloudflare can't place (see below).
   2. Gemma 4 26B on OpenRouter's free models (`OPENROUTER_API_KEY`).
   3. gpt-oss-120b on Groq (`GROQ_API_KEY`).
   4. gpt-oss-20b on Groq (same key, its own allowance).
   5. Gemma 4 31B on OpenRouter (shares OpenRouter's allowance; there for when
      the 26B's providers are busy).
3. **The device's own model**: desktop Chrome's built-in Gemini Nano, only if
   it is already on the device. The server sends the prompt the brains would
   have had along with the notes (`notes.brief`), and the browser answers from
   it.
4. **Wisp's notes**: word matching on published content (`notes.server.ts`),
   or in the browser when the server can't be reached (`lib/wisp/fallback.ts`).

What keeps this fast and reliable:

- **Patience** (`WISP_BRAIN_PATIENCE`). A brain gets 8 s for its first words
  (or reasoning) and 10 s between them, then the next one is asked.
  Keep-alive lines don't count, so a provider that holds the line open
  without answering still gives way. Each wait is raced against a deadline,
  so a service that ignores the abort still can't hold the turn.
- **An answer must be an answer.** A refusal sent part-way (OpenRouter
  answers 200, then sends an error event) or a stream that ends without a
  word counts as the brain failing: it rests, and the next one is asked.
  Once a brain has said a sentence, the turn stays with it (a second brain
  would start over in another voice). If it then breaks off, the reply ends
  where it stopped, with no apology over it.
- **Rest** (`BrainHealth`, `WISP_BRAIN_REST`). A brain that refuses or stalls
  rests, so later turns go straight to one that answers:
  - rate limited: as long as its Retry-After asks, clamped to 15 s–1 h, or
    60 s if it doesn't say;
  - bad key: an hour;
  - outage or stall: 30 s.
    Brains that share an allowance share a rest (`pool`), and each brain is
    checked again just before it is asked, so a refusal on this turn spares
    its pool-mates. A brain that answers well clears only rests older than
    its own call. The rest is kept in the isolate's memory: free, and
    forgotten when the isolate ends.
- **The visitor's share.** Past their share of Workers AI (`limits.visitorTurns`,
  default 30 a day), a visitor is still answered by the free backups for
  `WISP_BACKUP_TURNS` (10) more. A turn the backup ears heard counts, even
  noise or a command. No single visitor can drain the backups.
- **The device's model** (`device-brain.ts`):
  - It runs only when `LanguageModel.availability()` says "available". Wisp
    never starts the multi-gigabyte download.
  - Wisp's instructions are prefilled once into a base session, and each turn
    `clone()`s it.
  - It gets 7 s for its first words (preparing the model included) and 4 s
    between pieces, then the notes answer. A session that arrives late is
    destroyed, and all of them are when Wisp goes away.
  - Its moods are its own. Its cues can't be checked on the device, so the
    notes' actions, which the server did check, ride on its first sentence.
  - The brief is built from the public settings only: the owner's private
    notes, lore, extra knowledge and topics to avoid never leave the Worker,
    so the device's model knows a little less than the server's brains.
  - The browser keeps the last brief's instructions, so it can still answer
    when the server can't be reached.

## Options weighed

Sources: provider pricing and rate-limit pages, read in December 2026.

### Hosted

| Option                     | Free allowance                                                                      | Verdict                                                                                                                                                                                   |
| -------------------------- | ----------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Workers AI (Gemma 4 26B)   | 10,000 neurons a day; a Wisp turn is about 27                                       | **Primary.** Same platform, no key, streams; best quality in the benchmark                                                                                                                |
| Google AI Studio (Gemma 4) | Free tier; per-model limits shown only when signed in                               | **Backup 1.** Same model as the primary. Unpaid prompts may be used to improve Google's products, and only paid use is allowed for users in the EEA, CH and UK, so those visitors skip it |
| OpenRouter `:free` models  | 20 requests a minute; 50 a day, or 1,000 a day once $10 of credit is bought         | **Backup 2.** Serves the same Gemma 4 26B free. Small allowance unless credit is bought once                                                                                              |
| Groq                       | Per model: 30 requests a minute, 1,000 a day, 8K tokens a minute, 200K tokens a day | **Backups 3–4.** Very fast. A Wisp prompt is about 3K tokens, so each model gives roughly 60 turns a day                                                                                  |
| Cerebras                   | No free tier any more ($5 credit, card required)                                    | Rejected                                                                                                                                                                                  |
| Mistral                    | No free API (returns 402)                                                           | Rejected                                                                                                                                                                                  |
| Other Workers AI models    | Same neuron budget                                                                  | Benchmarked; none beat Gemma (below)                                                                                                                                                      |

### On the device

| Option                                 | Size                              | Verdict                                                                                                                                                                                                             |
| -------------------------------------- | --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Chrome Prompt API (Gemini Nano)        | Already on the device, or nothing | **Last brain.** Free, private, no download from Wisp. Desktop Chrome 148+ for web pages (Windows, macOS 13+, Linux, Chromebook Plus); needs more than 4 GB of VRAM, or 16 GB of RAM and 4 cores. Not in Web Workers |
| WebLLM / Transformers.js, Gemma 3 270M | 273 MB                            | Rejected: about 3.5× Wisp's own voice (Pocket, 79 MB), and models this small invent facts about the owner                                                                                                           |
| Qwen3 0.6B / Gemma 3 1B / Qwen3 1.7B   | 570 MB / 763 MB / 1.43 GB         | Rejected: too heavy for a portfolio visit                                                                                                                                                                           |

## Benchmark

A one-off script ran Wisp's real prompts (a 9k-character system prompt,
about 2.6–3.3K input tokens) against each Workers AI candidate. The prompts
covered hiring questions, navigation requests, small talk, a prompt injection
and an off-topic request.

| Model                              | First token | Result                                                                        |
| ---------------------------------- | ----------- | ----------------------------------------------------------------------------- |
| Gemma 4 26B (`gemma-4-26b-a4b-it`) | 0.45–1.4 s  | Excellent: in persona, used moods and cues correctly, refused the injection   |
| Granite 4.0 H Micro                | slow        | Gave out the email unprompted, signed lines "Wisp:", wrote the off-topic poem |
| Llama 3.2 3B                       | ~0.35 s     | Invented a freelance claim and its own cue format, wrote the poem             |
| Llama 3.1 8B (fp8 fast)            | 0.4–0.7 s   | Terse, no moods, wrote the poem                                               |
| gpt-oss-20b                        | 2–5 s       | Spent its tokens reasoning; one empty answer                                  |

Qwen3-30B-A3B was retired from Workers AI on 2026-11-20, so it wasn't tested.

## Setup (owner)

No secret is needed for the default device and notes path. See the
[cost controls](costs.md) before enabling hosted inference. In production
`WISP_FREE_AI=1` enables Workers AI. Backups separately require
`WISP_FREE_BACKUPS=1`, CMS permission and a corresponding Worker secret.

- `GOOGLE_AI_API_KEY`: Google AI Studio.
- `OPENROUTER_API_KEY`: OpenRouter. Buying $10 of credit once raises the free
  allowance from 50 to 1,000 requests a day.
- `GROQ_API_KEY`: Groq. It also provides the backup ears.

Local development requires `WISP_DEV_AI="1"` for remote inference and
`WISP_FREE_BACKUPS="1"` for keyed backups in `.dev.vars`.
Without `WISP_DEV_AI`, `vite dev` answers from the notes, and a Chrome with
Gemini Nano answers from the brief, so the device brain can be tried without
spending anything.

The CMS has two switches: **Backup brains** and **On-device brain**.

## Limits

- Rests live in each isolate's memory, so a new isolate may try a resting
  brain once more.
- Gemini Nano's answers are shorter and plainer than Gemma's, and it may
  ignore some cues. It speaks only when every server brain is resting, failing
  or spent.
- Google AI Studio's free tier may use prompts to improve Google's products.
  Visitors' questions can go there if the owner enables that provider.
  The invitation says Wisp keeps no recording. Each third-party service
  applies its own retention policy.
