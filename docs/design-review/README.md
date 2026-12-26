# Design review, December 2026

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

| Critic                   | Round 1 | Round 2 | Round 3 | Round 4 | Round 5 |
| ------------------------ | ------- | ------- | ------- | ------- | ------- |
| Creative director        | 6.5     | 7.2     | 7.6     | 7.9     | 8.0     |
| UX and hiring            | 6.5     | 7.0     | 7.5     | 8.0     | 8.1     |
| Motion and accessibility | 6.0     | 6.8     | 7.4     | 7.8     | 8.0     |

Each round's reports sit in its folder, as `creative-director.md`,
`ux-hiring.md` and `motion-a11y.md`: [round 1](round-1/creative-director.md),
[round 2](round-2/creative-director.md), [round 3](round-3/creative-director.md),
[round 4](round-4/creative-director.md), [round 5](round-5/creative-director.md).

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
- Wisp drawing on demand under reduced motion, per-poster loop pausing on
  /work, and a shared set of motion timings. Each is a larger change of its
  own.
