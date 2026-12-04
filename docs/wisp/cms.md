# Managing Wisp in the CMS

The owner manages Wisp in the CMS under **Assistant → Wisp**
(`/cms/content/wisp`). The settings are part of the portfolio document
(`content.wisp`), so they follow the usual flow: edit the draft, review it under
Changes, publish. Publishing takes effect on the next conversation turn and, for
visitors, on their next page load (within a minute). Nothing is redeployed.

## Settings reference

"Who reads it" says where the value goes: **Browser** values are served by
`GET /api/wisp/config` and are public; **Worker** values are private and never
leave the server. The config response may also carry `"resting": true`, a live
status (today's site-wide AI allowance is spent), not a setting, and
`"backupEars": true` when the server can still listen on such a day.

### Availability

| Path                         | Label               | Default | Who reads it    | Effect                                                                                                                                        |
| ---------------------------- | ------------------- | ------- | --------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `wisp.enabled`               | Show Wisp           | on      | Browser, Worker | Off: Wisp does not load, and the turn API answers 403.                                                                                        |
| `wisp.features.voiceInput`   | Voice conversation  | on      | Browser, Worker | Off: no microphone; visitors type. Spoken turns get 400.                                                                                      |
| `wisp.features.lookToTalk`   | Look to talk        | on      | Browser         | Resting the mouse on Wisp for a second opens its ears, for visitors who tapped to talk before.                                                |
| `wisp.features.studioVoice`  | Studio voice        | off     | Worker          | On: real words in the Aura voice while its share lasts (each reply costs about nine typed ones). Off: only the free voices (studio budget 0). |
| `wisp.features.actions`      | Page actions        | on      | Worker          | Off: no opening pages or lighting up parts of them.                                                                                           |
| `wisp.features.themeControl` | Theme control       | on      | Worker          | Off: no theme or accent switching.                                                                                                            |
| `wisp.hiddenOn`              | Hide on these pages | none    | Browser         | Path prefixes (up to 20). `/resume` hides `/resume` and `/resume/…`.                                                                          |

### Listening and backups

| Path                         | Label                      | Default | Who reads it | Effect                                                                                                                                                                                                                                           |
| ---------------------------- | -------------------------- | ------- | ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `wisp.features.deviceEars`   | Listen on the device       | on      | Browser      | On a day the server can't listen, capable devices fetch Moonshine Base (~47 MB, once, when the microphone opens) and turn speech into words themselves. Other days the server's Whisper listens first (better with accents). Off: never fetched. |
| `wisp.features.browserEars`  | Browser speech recognition | on      | Browser      | On a day nothing else can listen, the browser's own recognition does (its maker's service may hear the audio; Wisp says so). Off: typing instead.                                                                                                |
| `wisp.features.backupBrains` | Backup brains              | on      | Worker       | Once Workers AI is spent: Gemma on Google AI Studio, then Groq, answer (and Groq's Whisper large-v3 listens). Each needs its key as a Worker secret. Off: notes.                                                                                 |

### Personality and knowledge

| Path                           | Label                     | Default  | Who reads it | Effect                                                                            |
| ------------------------------ | ------------------------- | -------- | ------------ | --------------------------------------------------------------------------------- |
| `wisp.personality.tone`        | Tone                      | playful  | Worker       | gentle / playful / mischievous: prompt style and temperature (0.65 / 0.8 / 0.95). |
| `wisp.personality.replyLength` | Reply length              | balanced | Worker       | short / balanced / detailed: 140 / 220 / 320 tokens, 4 / 6 / 8 sentences.         |
| `wisp.personality.guidance`    | Notes for Wisp            | empty    | Worker       | Up to 1,500 characters, added below the core rules.                               |
| `wisp.knowledge.facts`         | Extra facts               | none     | Worker       | Up to 30 × 300 characters, treated as true as published content.                  |
| `wisp.knowledge.answers`       | Prepared answers          | none     | Worker       | Up to 20 question/answer pairs; Wisp keeps the meaning in its own words.          |
| `wisp.knowledge.avoid`         | Topics to steer away from | none     | Worker       | Up to 20 topics, handled like private questions: a playful line, then a pivot.    |

### Voice, look, and motion

| Path                       | Label                             | Default  | Who reads it | Effect                                                                                                                                                                      |
| -------------------------- | --------------------------------- | -------- | ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `wisp.voice.local`         | On-device voice                   | pocket   | Browser      | `pocket` (Pocket TTS in the visitor's browser: ~80 MB once, after the first tap, on capable devices; no AI cost) or `off` (studio voice, then the fallback).                |
| `wisp.voice.localSpeaker`  | On-device speaker                 | alba     | Browser      | One of `WISP_POCKET_VOICES` (alba, azelma, cosette, eponine, fantine). Its preview plays a recording through the character and pitch.                                       |
| `wisp.voice.character`     | Character                         | creature | Browser      | `creature` (tiny creature: the studio voice a little higher, less body, a soft chorus) or `natural` (the studio voice at the chosen pitch). **Hear Wisp talk** previews it. |
| `wisp.voice.fallback`      | When the studio voice can't speak | browser  | Browser      | `browser` (the device's speech synthesis) or `captions` (silent; captions only).                                                                                            |
| `wisp.voice.speaker`       | Speaker                           | luna     | Worker       | One of the Aura-2 voices in `WISP_SPEAKERS`.                                                                                                                                |
| `wisp.voice.pitch`         | Pitch                             | 1.12     | Browser      | Studio-voice playback rate, 1.0–1.25.                                                                                                                                       |
| `wisp.appearance.color`    | Color                             | accent   | Browser      | Follow the visitor's site accent, or a fixed accent.                                                                                                                        |
| `wisp.appearance.size`     | Size                              | medium   | Browser      | small 84% / medium / large 116%.                                                                                                                                            |
| `wisp.motion.energy`       | Energy                            | lively   | Browser      | calm / lively / bouncy: how often it hops and spins and how far it drifts.                                                                                                  |
| `wisp.motion.roam`         | Roam the page                     | on       | Browser      | Off: stays in its corner, no reading perches.                                                                                                                               |
| `wisp.motion.celebrations` | Celebrations                      | on       | Browser      | Off: no sparkles, confetti, or trails.                                                                                                                                      |
| `wisp.motion.playful`      | Play with visitors                | on       | Browser      | Off: no pointer following, peeking, waving for attention, or tag. Needs Roam. Meanders, doodles, sighs, and reactions to the visitor stay.                                  |
| `wisp.motion.haptics`      | Haptics                           | on       | Browser      | A short vibration on phones when Wisp is tapped, grabbed, tossed, lands, is stroked, or starts listening.                                                                   |

### Sounds

| Path                      | Label             | Default | Who reads it | Effect                                                                 |
| ------------------------- | ----------------- | ------- | ------------ | ---------------------------------------------------------------------- |
| `wisp.sounds.enabled`     | Sound effects     | on      | Browser      | Off: Wisp only speaks.                                                 |
| `wisp.sounds.volume`      | Volume            | 45      | Browser      | 0–100 on a gentle curve.                                               |
| `wisp.sounds.hover`       | Hover chirps      | on      | Browser      | Chirp, coo, or boop when the pointer arrives.                          |
| `wisp.sounds.petting`     | Petting sounds    | on      | Browser      | Giggles and purrs.                                                     |
| `wisp.sounds.moods`       | Mood sounds       | on      | Browser      | Sigh, ooh, chirrup, yay, dizzy, peekaboo (Wisp's own moods and games). |
| `wisp.sounds.expressions` | Expression sounds | on      | Browser      | A quiet blip when its face changes: brighten, wonder, droop, eep.      |

The **Preview** row plays each sound at the draft volume, so the owner hears
what visitors will before publishing.

### Proactive moments

| Path                        | Label              | Default  | Who reads it | Effect                                                                             |
| --------------------------- | ------------------ | -------- | ------------ | ---------------------------------------------------------------------------------- |
| `wisp.proactive.intro`      | First-visit hello  | on       | Browser      | The silent hello on a first visit.                                                 |
| `wisp.proactive.introDelay` | Hello delay        | 2 s      | Browser      | 1–30 s after Wisp appears.                                                         |
| `wisp.proactive.introLines` | Hello lines        | built-in | Browser      | Up to 6 × 160 characters; replaces the built-in hellos.                            |
| `wisp.proactive.offers`     | Section thoughts   | on       | Browser      | Silent one-line thoughts about the section in view.                                |
| `wisp.proactive.maxOffers`  | Thoughts per visit | 3        | Browser      | 0–6.                                                                               |
| `wisp.proactive.tricks`     | Page tricks        | on       | Browser      | Selection offers, drop-to-ask, the secret word, end-of-page cheer, email confetti. |

### Daily limits

| Path                        | Label                       | Default | Who reads it | Effect                                      |
| --------------------------- | --------------------------- | ------- | ------------ | ------------------------------------------- |
| `wisp.limits.dailyNeurons`  | Daily neurons               | 9,000   | Worker       | 500–9,500. The free allocation is 10,000.   |
| `wisp.limits.studioNeurons` | Studio voice share          | 3,500   | Worker       | 0–5,000, never more than the daily neurons. |
| `wisp.limits.visitorTurns`  | Questions per visitor a day | 30      | Worker       | 5–100.                                      |

The editor shows a live estimate of answers per day and how many get the studio
voice (about 60 neurons per answer and 410 per studio reply).

## What is deliberately not a setting

- **Identity and the core rules** (companion, never Sohel; truth from KNOWLEDGE;
  no "I can't help"; location rule; cue grammar). These are the character.
- **Bot check, rate limits, request size limits, privacy.** Security, not taste.
- **Models and neuron prices.** They change with code (`config.server.ts`).
- **Sound recipes, cooldowns, and the reaction budget.** The owner tunes volume
  and which families play; the palette's character stays consistent.
- **Section thought copy** (`offers.ts`). Tied to page sections that change with
  code. The intro lines are configurable because they are not.

## Adding a setting

1. Add the field to `WispSettings`, `DEFAULT_WISP_SETTINGS`, and
   `readWispSettings` in `src/lib/wisp/settings.ts`, with a range in
   `WISP_SETTING_RANGES` or a limit in `WISP_TEXT_LIMITS`. Missing must mean the
   default, so documents saved earlier stay valid.
2. Decide the audience. If the browser needs it, add it to `WispClientSettings`
   and `clientWispSettings`. If it is private, blank it in
   `publicWispSettings`.
3. Use it: on the Worker through `getWispPublication(env).wisp`; in the browser
   through the `settings` prop (`WispController.configure`, which feeds
   `session.configure` and the `LifeEngine` options).
4. Add the field to `wisp-editor.tsx` in the right group, and its label to
   `src/components/cms/release/field-labels.ts` word for word. A boolean that
   defaults to on needs `SwitchField optional={false}`, or "off" is saved as
   empty and read back as on.
5. Add tests in `src/lib/wisp/settings.test.ts` (default, clamping, audience)
   and wherever the setting changes behaviour.
6. Add a row to this document.
