# /me: a likeness you can talk to

`/me` is a concept page: a realistic 3D head and shoulders of Sohel that looks
at the visitor, listens, thinks and answers in the first person. It is `noindex`
and nothing links to it while it is a concept.

## What it promises

- **It is honest.** A line under the input says it is an AI likeness, and it
  says so when it greets a new visitor and whenever it is asked. It states only
  what the published content says, keeps private questions private, and never
  agrees to anything for Sohel.
- **It behaves like someone listening.** `lib/me/manner.ts` turns the state of
  the conversation into eye contact, uneven blinks, nods, a glance at the input
  while someone types, and a look away to think.
- **It shows what it talks about.** A card with real text and links appears
  beside it, and it glances at the card while it speaks.
- **It costs nothing to run.** The head is a file of about 600 KB that the
  visitor's browser draws. There is no avatar service.

## How it is built

| Part                                                   | Where                                  |
| ------------------------------------------------------ | -------------------------------------- |
| The head file, its face muscles, back-to-front sorting | `lib/me/head.ts`                       |
| Drawing it with WebGL2                                 | `components/me/bust.ts`                |
| Gaze, blinks, nods, moods                              | `lib/me/manner.ts`                     |
| What each card says and links to                       | `lib/me/exhibits.ts`                   |
| Where things sit on each screen                        | `lib/me/framing.ts`                    |
| The page's life: arrival, session, frame loop          | `components/me/stage.ts`, `MePage.tsx` |
| Its fixed lines, and answers without a model           | `lib/me/lines.ts`, `answers.ts`        |
| Its prompt                                             | `server/wisp/self.server.ts`           |

The conversation is Wisp's: the same `WispSession`, `/api/wisp/turn`, pass,
budget and CMS switches. The request's context carries `as: "sohel"`, which
picks the first-person prompt and notes. `SessionHooks.persona` replaces
Wisp's lines, voice and offline answers. If Wisp is switched off in the CMS,
`/me` still answers from its notes, in text.

## The head file

`HEAD_SOURCE` in `lib/me/head.ts` names it, under `public/heads/`. It holds
about 15,000 soft coloured points (Gaussian splats) made from one photo with
LAM, an open model, and 20 muscles that say how far each point moves. The path
is versioned: a new head gets a new name.

The movements come from ICT-FaceKit's scanned expressions, fitted to this face.
It is MIT licensed. LAM's weights are marked CC BY-NC 4.0 in its GitHub
repository, so the head may be used on a personal site but not sold.
`public/heads/NOTICE.txt` carries both credits and must stay beside the file.

If the file does not load, the page shows the published photo and the
conversation still works.

The head looks right up to about 20 degrees from the front, so
`manner.ts` keeps it well within that. The jaw is held below half open, because
the inside of the mouth is the model's guess.

## Voice

On-device speech uses Pocket TTS's stock `marius` voice, and the browser's own
voice prefers a male one. Both are stand-ins, not Sohel's voice. If the voice
file is missing, the page falls back to the browser's voice, then to captions
with moving lips.

## Without the extras

Without WebGL2 or the head file the published photo is shown and the
conversation still works. With reduced motion the head barely moves and there
is no arrival. Without JavaScript there are links to the work and an email
address.
