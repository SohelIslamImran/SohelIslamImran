# /me: a portrait you can talk to

`/me` is a concept page: Sohel, embroidered. Thousands of stitches are sewn in
the browser from the published portrait, and the portrait then looks at the
visitor, listens, thinks and answers in the first person. It is `noindex` and
nothing links to it while it is a concept.

## What it promises

- **It is clearly an artwork.** The face is drawn from stitches, never a
  retouched photo or a video that could pass for the person.
- **It is honest.** A line under the input says it is an AI likeness, and it
  says so when asked. It states only what the published content says, keeps
  private questions private, and never agrees to anything for Sohel.
- **It behaves like someone listening.** `lib/me/manner.ts` turns the state of
  the conversation into eye contact, uneven blinks, nods, a glance at the input
  while someone types, and a look away to think.
- **It shows what it talks about.** The loose quilting thread around the
  portrait flies into a picture of the thing just mentioned. Each picture comes
  with a card of real text and links.

## How it is built

| Part                                                 | Where                                      |
| ---------------------------------------------------- | ------------------------------------------ |
| Photo to stitches: thread colours, direction, layers | `lib/me/stitch.ts`, `likeness.ts`          |
| Eyes, lids and mouth, sewn again each frame          | `lib/me/features.ts`                       |
| The quilting rows, which ripple with a voice         | `lib/me/quilt.ts`                          |
| Drawing it all with WebGL2                           | `components/me/loom.ts`                    |
| Pictures, and what each one says and links to        | `components/me/motifs.ts`, `lib/me/exhibits.ts` |
| Where things sit on each screen                      | `lib/me/framing.ts`                        |
| The page's life: intro, session, frame loop          | `components/me/stage.ts`, `MePage.tsx`     |
| Its fixed lines, and answers without a model         | `lib/me/lines.ts`, `answers.ts`            |
| Its prompt                                           | `server/wisp/self.server.ts`               |

The conversation is Wisp's: the same `WispSession`, `/api/wisp/turn`, pass,
budget and CMS switches. The request's context carries `as: "sohel"`, which
picks the first-person prompt and notes. `SessionHooks.persona` replaces
Wisp's lines, voice and offline answers. If Wisp is switched off in the CMS,
`/me` still answers from its notes, in text.

Face measurements live in `likeness.ts`: `SILHOUETTE`, `EYES` and `MOUTH` are
measured on `/images/sohel-linkedin-800.webp`. A new photo needs new
measurements.

## Voice

On-device speech uses Pocket TTS's stock `marius` voice, and the browser's own
voice prefers a male one. Both are stand-ins, not Sohel's voice. If the voice
file is missing, the page falls back to the browser's voice, then to captions
with moving lips.

## Without the extras

Without WebGL2 the published photo is shown and the conversation still works.
With reduced motion the portrait is there at once, pictures appear without
flying, and the head and breath barely move. Without JavaScript there are links
to the work and an email address.
