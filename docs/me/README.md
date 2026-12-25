# /me: talk to me on video

`/me` is a concept page: real video of Sohel that waits, listens, thinks and
answers. It is `noindex` and nothing links to it while it is a concept.

## What it promises

- **It is really Sohel.** Every clip was filmed. No model changes the face, the
  lips or the voice.
- **It is honest about the rest.** A question without a filmed answer gets a
  written one from the AI. The note under the input says which is which, and so
  does the page when it is asked.
- **It never freezes.** A clip keeps playing until the next one has a frame
  ready, then dissolves into it.
- **It costs nothing to run.** Clips are static files. Filmed answers use no
  model at all.

## One question

1. `session.ts` hears or reads the question, and offers it to
   `persona.filmed` before any model turn.
2. `meReply` in `lib/me/answers.ts` picks the topic. It names a take only for a
   short, plain question. Details, names and follow-ups are left to writing.
3. If the take is filmed and has not played this visit, `film.ts` plays it and
   each word lights up when it is said. Any card opens when the talking stops,
   and the film blurs behind it.
4. Otherwise a short filmed line says the answer is coming in writing. The turn
   goes to `/api/wisp/turn` with `as: "sohel"`, which picks the prompt in
   `server/wisp/self.server.ts`. The filmed line covers the wait.

| Part                                       | Where                                  |
| ------------------------------------------ | -------------------------------------- |
| The list of clips, with each word's timing | `content/reel.json`                    |
| Which clip fits, and what the list means   | `lib/me/reel.ts`                       |
| Playing and joining clips                  | `components/me/film.ts`                |
| The page's life: greeting, takes, writing  | `components/me/stage.ts`, `MePage.tsx` |
| Topics, takes, and answers without a model | `lib/me/answers.ts`                    |
| Cards                                      | `lib/me/exhibits.ts`                   |

## Adding clips

Put each finished clip in `public/reel/` as H.264 and AAC in an `.mp4` under
25 MiB, with a hash in its name because it is cached for a year. Then list it in
`content/reel.json`:

```json
{
	"room": "#e8e4dc",
	"clips": {
		"waiting": { "src": "/reel/waiting.3f2a.mp4", "seconds": 38.2 },
		"start": {
			"src": "/reel/start.9c1b.mp4",
			"seconds": 9.4,
			"words": [["Honestly?", 0.42]]
		}
	}
}
```

`room` is the color of the wall, so the page continues it and picks dark or
light text. Nothing is filmed until `waiting` exists.

- Poses, without sound: `waiting`, `listening`, `thinking`, `reading`,
  `smiling`.
- Greetings: `morning`, `afternoon`, `evening`, `late`, `hello`, `back`.
- Answers: the names after `takes` and in `PROJECT_TAKES` in `answers.ts`.
- When the answer is written: `written`, `written-short`, `hmm`.
- Leaving: `goodbye`.

Trim takes to about half a second of rest at each end. A clip that is missing is
skipped, and its question is answered in writing.

Clips are fetched whole and played from memory, because static assets do not
answer the byte-range requests Safari makes for video. That is why the CSP
allows `media-src blob:`.

## Without the extras

Without clips the published photo is shown and every answer is written. If the
browser blocks sound before the first tap, the greeting plays silently with its
captions. Without JavaScript there are links to the work and an email address.
