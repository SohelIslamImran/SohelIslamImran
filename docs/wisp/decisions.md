# Why Wisp is built this way

The research, the concepts that were considered, and what replaced the earlier
Ghost companion. Read this before proposing a different stack or character.

## Research summary

| Question                                                                | Finding                                                                                                                                                                                                                                                                | Consequence                                                                                                                                                                                 |
| ----------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Can browser speech recognition carry a voice-first feature?             | `SpeechRecognition` is Chromium and Safari only. It depends on a vendor cloud service that fails in embedded browsers, Brave and some networks. On-device `processLocally` ships only in recent Edge/Chrome desktop builds. Firefox has none.                          | Do not depend on it. Capture audio ourselves and transcribe on the server.                                                                                                                  |
| Realtime speech-to-speech (OpenAI Realtime, Gemini Live)                | Best latency and built-in barge-in. About $0.02–0.07 per minute, a third-party account and key, preset voices only, and grounding lives in another vendor's session protocol.                                                                                          | Rejected for now: costs money, no recognisable creature voice, new vendor and secret, harder to keep answers grounded.                                                                      |
| Workers AI speech models (verified in this account's catalog, Dec 2026) | `@cf/openai/whisper-large-v3-turbo` (accepts an `initial_prompt` vocabulary hint), `@cf/deepgram/nova-3`, `@cf/deepgram/flux`, `@cf/deepgram/aura-2-en` (40 voices, audio streams with ~0.3 s to first byte).                                                          | Native to this Worker: no external keys, and free within the daily 10,000-neuron allocation.                                                                                                |
| LLM latency on Workers AI (measured, streaming)                         | Llama 4 Scout ~0.7 s to first token. gpt-oss-20b ~1.6 s (reasons first). Gemma 4 26B A4B reasons by default; `enable_thinking: false` removes that.                                                                                                                    | A fast non-reasoning chat model with a short, structured persona prompt and a compact knowledge sheet.                                                                                      |
| Voice character                                                         | Median pitch of seven Aura-2 voices measured: Luna is the brightest (~269 Hz). Resampling to 1.22× still round-trips through speech recognition word for word.                                                                                                         | Luna at 1.12× with a low-shelf cut: small and bright, fully intelligible. The CMS allows 1.0–1.25.                                                                                          |
| Self-hearing                                                            | Browser echo cancellation is reliable in Safari and inconsistent for non-WebRTC playback in Chromium.                                                                                                                                                                  | Three layers: `echoCancellation`; silence instead of the microphone while Wisp talks unless the visitor clearly talks over it; the server drops transcripts that match what Wisp just said. |
| Feeling alive                                                           | Character animation research points at layered procedural signals (breath, saccades, Poisson blinks, secondary motion from springs) and drive-based behaviour selection rather than loops. Apple's motion guidance asks for purposeful motion and a still alternative. | A small life engine: springs, drives (energy, curiosity, sociability), saccadic gaze, expressions blended by spring.                                                                        |
| Creature sounds                                                         | Recorded samples repeat identically and weigh tens of kilobytes each; short synthesised voices with jittered pitch and timing read as organic and weigh nothing. Games that use creature sounds well keep them rare and tied to touch.                                 | A synthesised palette gated by cooldowns, a shared budget, the voice, and the visitor's opt-in.                                                                                             |
| Visual language                                                         | Apple's "liquid glass" (refraction, specular rims, adaptive tint) and Siri's flowing edge light.                                                                                                                                                                       | A droplet of liquid glass with an aurora inside, drawn by one fragment shader: recognisable without copying either.                                                                         |

Sources: [Web Speech API (MDN)](https://developer.mozilla.org/docs/Web/API/Web_Speech_API/Using_the_Web_Speech_API),
[processLocally support](https://caniuse.com/mdn-api_speechrecognition_processlocally),
[Workers AI Aura-2](https://developers.cloudflare.com/workers-ai/models/aura-2-en/),
[Workers AI pricing](https://developers.cloudflare.com/workers-ai/platform/pricing/),
[Apple motion guidance](https://developer.apple.com/design/human-interface-guidelines/motion),
[Chrome autoplay policy](https://developer.chrome.com/blog/autoplay).

## Concepts considered

| Concept                                                 | Strength                                                                                                | Why it lost                                                                            |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| **A. Wisp, a liquid-glass droplet with an aurora soul** | Tiny, cute, unmistakably "light"; the aurora shows listening, thinking, and speaking; one cheap shader. | Chosen.                                                                                |
| B. Firefly swarm that forms a face                      | Spectacular, very alive.                                                                                | Particles read as an effect, not a creature. Weak on expressions and costly on phones. |
| C. Paper origami critter                                | Warm and handmade.                                                                                      | Not futuristic, poor glow, many authored poses.                                        |
| D. Pixel sprite                                         | Ties to ghosttime.                                                                                      | Retro rather than premium; clashes with the site's depth pass.                         |
| E. Gradient orb (Siri-style)                            | Familiar, cheap.                                                                                        | No face, no character.                                                                 |

## Choices made for the CMS settings

- **Settings live in the portfolio document** (`wisp`), not a separate table, so
  they share drafts, publishing, history, restore, and the release diff with
  the rest of the site, with no new migration.
- **Two audiences.** The browser gets only what it renders, from a cached public
  endpoint. Guidance, knowledge, and limits stay on the Worker. In public SSR
  content (`toPublicPortfolioContent`) they are replaced by the defaults (empty
  text and lists, default limits), because the document's type keeps the
  fields; the owner's values never reach the page.
- **Clamped, not trusted.** Every number has a range in `settings.ts`; the
  free-tier ceiling holds even if the CMS is misused.
- **Tune, don't redefine.** Tone and length tune delivery; the core rules,
  identity, and safety stay in code, above the owner's notes in the prompt.

## The earlier Ghost companion

| Area         | Previous                                                                                                                                                                             | Verdict                                                                                                                         |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------- |
| Knowledge    | Regex intents over ~12 hand-written answers.                                                                                                                                         | Replaced: could not answer most real questions and duplicated CMS content.                                                      |
| Voice output | 60 pre-rendered MP3s (2.5 MB). Unrecorded lines fell back to captions.                                                                                                               | Replaced: any answer outside the script was silent.                                                                             |
| Listening    | Web Speech API, fallback to a 65 MB Whisper Tiny download.                                                                                                                           | Replaced: silent cloud failures, `onend` before results, no echo handling, restarts outside a gesture on Safari, racing timers. |
| Motion       | SVG ghost; CSS keyframe hover; hops between random targets.                                                                                                                          | Replaced: loops and straight hops read as mechanical.                                                                           |
| Spatial      | Avoided only the element under the landing point.                                                                                                                                    | Replaced with perch scoring over content rectangles.                                                                            |
| Kept         | `Permissions-Policy: microphone=(self)` on public pages, hiding in the résumé editor, one offer per section per session, the "terminal cousin" lore, the `#ghosttime-replay` anchor. | Reused.                                                                                                                         |
