# Design review, December 2026

A second redesign, with its own critics and ratings, followed this one:
[opus-5-6](opus-5-6/README.md).

Every page of the site (home, work, a project page, story, résumé, links, field
notes, 404) was captured while scrolling, at 1440x900 and 390x844, in dark and
light, along with the command palette and button states. Three critics rated
each page, section and control on their own, without seeing each other's notes:

- A creative director: hierarchy, type, colour, space, craft.
- A UX designer and hiring manager: structure, repetition, what a recruiter
  takes away, phone use.
- A design engineer for motion and accessibility: what moves and why, button
  feel, contrast, text size, tap targets, reduced motion. This critic measured
  the running build.

They rated the site again after each round of changes.

| Critic                   | R1  | R2  | R3  | R4  | R5  | R6  | R7  | R8  | R9  | R10 | R11 | R12 | R13 | R14 | R15 | R16 | R17 | R18 | R19 | R20 | R21 | R22 | R23 |
| ------------------------ | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Creative director        | 6.5 | 7.2 | 7.6 | 7.9 | 8.0 | 8.1 | 8.2 | 8.4 | 8.5 | 8.7 | 8.6 | 8.7 | 8.9 | 8.9 | 9.0 | 9.1 | 9.2 | 9.3 | 9.4 | 9.4 | 9.5 | 9.6 | 9.7 |
| UX and hiring            | 6.5 | 7.0 | 7.5 | 8.0 | 8.1 | 8.2 | 8.4 | 8.7 | 8.8 | 8.9 | 8.9 | 9.0 | 9.1 | 9.2 | 9.2 | 9.3 | 9.3 | 9.4 | 9.5 | 9.5 | 9.6 | 9.7 | 9.7 |
| Motion and accessibility | 6.0 | 6.8 | 7.4 | 7.8 | 8.0 | 8.5 | 8.7 | 8.9 | 9.0 | 9.2 | 9.2 | 9.3 | 9.5 | 9.6 | 9.6 | 9.7 | 9.7 | 9.8 | 9.8 | 9.8 | 9.8 | 9.8 | 9.8 |

Each round's reports sit in its folder, as `creative-director.md`,
`ux-hiring.md` and `motion-a11y.md`: [round 1](round-1/creative-director.md),
[round 2](round-2/creative-director.md), [round 3](round-3/creative-director.md),
[round 4](round-4/creative-director.md), [round 5](round-5/creative-director.md),
[round 6](round-6/creative-director.md), [round 7](round-7/creative-director.md),
[round 8](round-8/creative-director.md), [round 9](round-9/creative-director.md),
[round 10](round-10/creative-director.md), [round 11](round-11/creative-director.md),
[round 12](round-12/creative-director.md), [round 13](round-13/creative-director.md),
[round 14](round-14/creative-director.md), [round 15](round-15/creative-director.md), [round 16](round-16/creative-director.md), [round 17](round-17/creative-director.md), [round 18](round-18/creative-director.md), [round 19](round-19/creative-director.md), [round 20](round-20/creative-director.md), [round 21](round-21/creative-director.md), [round 22](round-22/creative-director.md), [round 23](round-23/creative-director.md).

## Taken

- The headline is one colour. Wisp, as its full stop, is the only accent in it.
- Wisp floats in the real page margin, outside `main`'s padding, so it rests
  beside text instead of on it.
- The testimonial follows the work. "Where things stand" is the current role,
  the remote map and the open-source module; the terminal tile (the command
  palette is the terminal) and the loose figures are gone.
- Figures appear once, where they prove something: the open-source tile. List
  cards carry no figures, layer bars or tag chips.
- Counters that only decorated are gone: section, chapter, pillar, highlight
  and log numbers, the story odometer, the project pager, and the role,
  project and link counts.
- The background section is page text, the feature pillars lose their wrapper
  card, and the footer name is flat type that rises in on scroll.
- Buttons press faster and release softer, the primary one catches light on
  hover, ghost buttons no longer jump, and project cards lift on hover.
- Sections pause their CSS loops while off screen. Wisp's motes drop from 22
  to 12. Text is at least 11px and the stack tour's button is a 44px target.
- More room between sections, and a quiet résumé link in the hero.
- The hero's stack tour waits for the visitor, holds each layer long enough to
  read on one pass, and stops. Under reduced motion Wisp draws about 8 frames
  a second while it rests.
- Transitions share four timings (90, 150, 200 and 300ms); longer
  choreography keeps its own.
- 44px targets on the trace controls, skill chips and story handoff links;
  dates and captions in plain sans; the résumé header states facts instead of
  counting roles.
- The hero leads with the role, status and location; the headline sets in
  three lines with Wisp as its full stop.
- Wisp perches on the page, never on cards or over copy; on a phone it peeks
  from gaps or rests at a heading's end. Its motes and fireflies fade over
  text, and under reduced motion it neither sparkles nor glints.
- Loops pause until they are well inside the window.
- The headline breaks as "I build products end / to end, secure / at every
  layer." below 640px and keeps "secure at every layer." on its own line
  above it, so Wisp is its full stop at every width from 360px.
- Story chapter cards lose their raised shadow and their mono labels; the
  plane motion stays. Kuno's layer rows name the work their highlights
  mention.
- Only one project illustration plays at a time: the one most in view and
  nearest the window's middle.
- The pillar controls stack in one column on phones and three on tablets; the
  stack tour ends back on Interface, and its panels crossfade.

## Not taken, and why

- Removing animation. The owner's rule is to keep it; the changes thin and
  time it instead.
- Switching to Inter. Geist is already a variable sans of the same kind, and no
  critic thought the font was the problem.
- Removing "What a feature stands on" or the hero diagram's controls. Wisp's
  tours and voice commands lead to them.
- Hero copy, the npm figure's wording, and Field Notes' visibility. Those are
  content, kept in the CMS.
- A saturated accent with white text on primary buttons. The dark theme's
  pastel accent belongs to a palette of six accents a visitor can pick.
- Changing the résumé year slider and skill counts. They are the owner's
  way to scan the record by year; the critics find them busy, not broken.
- Removing the résumé year slider and skill counts, the pastel dark accent
  and the email pill. Those reverse choices the owner made.
- Hero copy, the dated open-source figures and the Kuno layer notes are
  content, kept in the CMS.

## Round 24 (not rated)

Fixes for what the round 23 critics listed, checked by measurement only. The scores above are for round 23.

- Wisp ends the headline at every phone width sampled, 320 included, and rests after the name on the desktop résumé.
- The hero and its trace card fit 1366×768 and 1279×768. Between 801 and 880px tall the card shows the current trace line instead of hiding the log.
- The headline drops from 53px to 44px at the 1023/1024 breakpoint, down from 74px to 44px.
- The Now card no longer repeats the Path section's bullets.
- GitHub stars and npm downloads in the seed are dated December 2026.
- Tried and reverted: keeping "end to end" on one phone line. The longer second line pushed Wisp off the full stop at 320 to 639px.

Still open: Wisp's peek touches "201 · 84ms" in the Now demo on a 390px phone, the /work poster for sdm runs 20 loops, and the uppercase mono labels on story and testimonials remain.
