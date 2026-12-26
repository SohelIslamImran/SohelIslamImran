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

They rated the site again after the changes.

| Critic                   | Round 1 | Round 2 |
| ------------------------ | ------- | ------- |
| Creative director        | 6.5     | 7.2     |
| UX and hiring            | 6.5     | 7.0     |
| Motion and accessibility | 6.0     | 6.8     |

The reports: [round 1](round-1/creative-director.md),
[round 1](round-1/ux-hiring.md), [round 1](round-1/motion-a11y.md),
[round 2](round-2/creative-director.md), [round 2](round-2/ux-hiring.md),
[round 2](round-2/motion-a11y.md).

## Taken

- The headline is one colour. Wisp, as its full stop, is the only accent in it.
- The testimonial follows the work, where it backs the work up.
- "Where things stand" has four tiles instead of six. The terminal tile is gone
  (the command palette is the terminal). The two loose figures share one
  "Track record" tile, each with its label.
- The background section is page text instead of two overlapping cards. Its
  scroll motion stays.
- The footer name is flat type that rises in as it scrolls into view, instead of
  a chrome gradient with an offset outline.
- Numbers that only decorated are gone: story chapter numerals, résumé section
  numbers, project section numbers, pillar numbers, field note sheet numbers,
  "0 published", "6 layers · trace complete". Counts that tell you something
  read as words ("11 projects", "1 of 11").
- Buttons press faster and release softer, the primary one catches light on
  hover, and ghost buttons no longer jump. Project cards lift on hover.
- More room between sections. Wisp's drifting motes drop from 22 to 12.
- Small labels are at least 11px, and the stack tour's play button is a 44px
  target.

## Not taken, and why

- Removing animation. The owner's rule is to keep it; the changes thin and
  time it instead.
- Switching to Inter. Geist is already a variable sans of the same kind, and no
  critic thought the font was the problem.
- Removing "What a feature stands on". Wisp's tours and voice commands lead to
  it.
- Rewriting the hero copy, rounding the npm and Stack Overflow figures, or
  hiding Field Notes. Those are content, kept in the CMS.
- A site-wide pass that pauses every loop while it is off screen, and Wisp
  drawing on demand under reduced motion. Both are larger changes of their own.
