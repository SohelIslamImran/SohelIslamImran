# Second redesign, December 2026

The owner asked for the redesign to be done again by a newer model, working from
the original feedback instead of the first redesign's conclusions, and without
throwing the first one away. So this pass started with its own audit of every
page, then built on the first redesign's code. The first redesign's critic
reports, in the folders beside this one, were used only as a checklist, so that
bugs fixed there would not return.

## Combining the three redesigns

The owner then asked for pull requests 68, 69 and 70 to become one, with the
good parts of each kept and one fair rating. Three critics (a creative director,
a UX designer who hires engineers, a motion designer) saw the three redesigns
under neutral names, on one scale, by using the running sites and their
screenshots. They then rated each combined version on the same scale. They score
the design, not the missing material. An accessibility tester who had seen no
earlier version joined from the fourth version on.

| Overall, out of 10        | Creative | Hiring | Motion | Accessibility |
| ------------------------- | -------- | ------ | ------ | ------------- |
| PR 68                     | 7.1      | 6.7    | 7.2    |               |
| PR 69                     | 7.4      | 7.4    | 7.5    |               |
| PR 70 before combining    | 8.6      | 8.5    | 8.7    |               |
| Combined, first version   | 9.1      | 8.9    | 8.9    |               |
| Combined, second version  | 9.4      | 9.2    | 9.2    |               |
| Combined, third version   | 9.5      | 9.3    | 9.3    |               |
| Combined, fourth version  | 9.5      | 9.4    | 9.4    | 9.1           |
| Combined, fifth version   | 9.6      | 9.5    | 9.5    | 9.5           |
| Combined, sixth version   | 9.7      | 9.6    | 9.6    | 9.7           |
| Combined, seventh version | 9.7      | 9.6    | 9.6    | 9.7           |
| Combined, eighth version  | 9.7      | 9.6    | 9.7    | 9.8           |
| Ninth, with real screens  | 9.75     | 9.7    | 9.8    | 9.8           |
| Tenth version             | 9.8      | 9.7    | 9.9    | 9.9           |
| Eleventh version          | 9.85     | 9.8    | 9.97   | 9.9           |

Nobody gave 10, so that target was not reached. The critics knew each combined
version was a later one, which can flatter a score. They were told not to raise
one for being asked again, and in the seventh version none of them did. PR 69's own 9.7 came from critics who followed one site for 23 rounds.

What came from where:

- **PR 68:** solid headlines, en dash ranges, and no decorative numbering. PR 69
  and PR 70 were already built on it.
- **PR 69:** the larger hero stack with its whole request log and its controls
  in the first screen, a status on every project card, the Android and iOS
  update demo, project facts that stay beside the text, the career layers, and
  the résumé and links filters.
- **PR 70:** the colour system, the project posters and pages, the story, and
  the supports that can be pulled out.
- **New:** Wisp carries the hero's request. The headline's full stop drops into
  the stack, falls through all six layers and returns. Four project pages and
  this site's own page have "A decision I made". Three project pages end on
  their own question.

Fixed since the fourth version: "/" no longer opens Search, Wisp's words stay
off titles, the phone support panel eases open, the story is tighter, project
pages end on a panel in their own colour, and the hero's first step waits for
Wisp. On a phone Wisp comes down above the dock while it talks.

After the eighth version, three faults from its reports were fixed and checked
by use, not rated: taps went through Wisp's words on a phone, the page jumped
for keyboard users, and Wisp's answer covered the availability it spoke of.

### Real material

The owner then asked for the missing material to be collected from the
repositories and public sources. From the ninth version on:

- **Rizq, SDM and GPhotos** show their real screens on cards, posters and a tour
  on each page. The screens come from each app's own repository and hold made-up
  data, which the page says. Phones get GPhotos' iPhone screens.
- **expo-in-app-updates** charts its npm downloads by year: 8,226, then 182,256,
  then 3,053,748, each linked to `api.npmjs.org`.
- **Kuno** lists the five steps of a session from kuno-ai.com. Its highlights say
  what the owner led or set up where the commit history supports it. Its product
  screens are private, so none are shown.
- **Tilleli** has shut down and no screens were found, so its page says it closed
  and that its pictures are drawings. It quotes the client's public LinkedIn
  recommendation. `tilleli.com` now belongs to someone else, so never link it.
- **Home** shows Rizq in place of Tilleli.

What still costs points, from the last reports
([creative](real-screens-creative-director.md),
[hiring](real-screens-ux-hiring.md), [motion](real-screens-motion.md),
[accessibility](real-screens-accessibility.md)):

| What is left                                                      | Points                                                                |
| ----------------------------------------------------------------- | --------------------------------------------------------------------- |
| Taste: hero stack size, GPhotos' sample colours, one heading      | Creative 0.1, hiring 0.05, motion 0.01                                |
| The owner's check of "led", "set" and "run", and what they decide | Hiring 0.05                                                           |
| A GPhotos Folders screen with its folder switched on              | Hiring 0.05                                                           |
| Wisp crossing or touching text as it moves, and covering links    | Creative 0.04, motion 0.02, accessibility 0.03                        |
| No visible button to hide Wisp, and its movement at rest          | Accessibility 0.04                                                    |
| "Show me Rizq" gave a general reply once each                     | Creative 0.01, hiring 0.05. It opened Rizq in two of two later tries. |

Wisp is controlled by gesture and speech, so it has no "Hide Wisp" button. Its
label says to type "hide".

Reports for the fourth to eighth versions:
[creative](combined-creative-director.md), [hiring](combined-ux-hiring.md),
[motion](combined-motion.md), [accessibility](combined-accessibility.md).

"New" in those reports is the version named in their heading. The rounds below
came before the combination.

## Direction

Colour belongs to the work, and everything else is ink. Each project owns one
colour, carried by its card, its page and its demo. Headlines are near black or
white, with no gradient. The six layers of a product, from interface to
release, are the one recurring picture. Wisp is the full stop of every page's
title.

## Ratings

Four critics rated the built site, out of 10: a creative director, a UX designer
who hires engineers, a motion designer, and an accessibility tester. They used
the site and its screenshots, and never saw the first redesign's scores.

| Critic                 | R1  | R2  | R3  | R4  | R5  | R6  | R7  |
| ---------------------- | --- | --- | --- | --- | --- | --- | --- |
| Creative director      | 8.3 | 8.5 | 8.7 | 8.6 | 8.6 | 8.6 | 8.6 |
| UX and hiring          | 7.9 | 8.6 | 8.6 | 8.6 | 8.7 | 8.8 | 8.3 |
| Motion and interaction | 8.3 | 8.6 | 8.6 | 8.8 | 8.8 | 8.7 | 8.8 |
| Accessibility          | 8.6 | 8.9 | 8.9 | 9.0 | 9.1 | 9.2 | 8.9 |

From round 4, two critics also scored the design apart from the material on it:

| Design only       | R4  | R5  | R6  | R7  |
| ----------------- | --- | --- | --- | --- |
| Creative director | 8.9 | 8.9 | 9.0 | 9.0 |
| UX and hiring     | 9.1 | 9.0 | 9.1 | 8.7 |

- Round 7 used four new critics who had seen no earlier round. Their scores are
  a fresh reading, not a continuation, which is why three of them sit at or
  below round 6.
- These numbers do not compare with the first redesign's 9.7 to 9.8. Those
  critics followed one site for 23 rounds and scored its progress.
- No critic gave 10. The target was not reached. Scores levelled off from round
  4, and what the critics still ask for is mostly material only the owner has.
- The fixes made after round 7 were checked by use and measurement, and have not
  been rated.

Round 7 in full: [creative director](round-7-creative-director.md),
[UX and hiring](round-7-ux-hiring.md), [motion](round-7-motion.md),
[accessibility](round-7-accessibility.md). For rounds 1 to 6 only the overall
scores were kept.

## The original feedback, point by point

| Point                                 | What was done                                                                                                                                         |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Random numbers everywhere             | Decorative counts and numbering are gone. Package figures stay because they are evidence, and carry a date. A filter says how many projects it shows. |
| Em dashes                             | None in the copy.                                                                                                                                     |
| Sloppy blue dark gradient in title    | Titles are one solid colour. Wisp is the only accent in them.                                                                                         |
| Use a better font, like Inter / Geist | The site already used Geist. Its sizes, weights and spacing were reset.                                                                               |
| Don't animate everywhere              | Taken as timing, not removal, as the owner asked. Motion now answers a visitor or explains something, and one illustration plays at a time.           |
| Static buttons have no feeling        | Buttons lift on hover and compress on press.                                                                                                          |
| Needs negative space                  | Fewer boxes, larger type, wider margins between sections.                                                                                             |

## What changed

- **Home.** A clear order of name, role, availability and claim. The layer stack
  can be run, pulled apart and dragged, and lifts the lit layer's drawing into
  view. "What a feature stands on" lets a visitor pull a support out and see
  what a user would feel.
- **Work and project pages.** Colour cards that grow into their project page.
  Kuno has an invite that the server can refuse, Tilleli a ticket to drag, and
  Rizq a zakat example to change. All are labelled as examples.
- **Story, résumé, links, field notes, 404.** Rebuilt in the same system. The
  résumé prints on one page and traces a skill to the roles that used it.
- **Search.** Understands hiring words such as "cv" and "leadership", and
  forgives one wrong letter.
- **Wisp.** Ends the headline at every width from 320 to 1920, stays out of the
  résumé's reading column when the margin has room, and never rests on demos.
- **Access.** Larger text, high contrast, reduced motion, short landscape
  screens, print and no JavaScript were each tried and fixed.

## Settled after round 7

- The hero opens its gap above the lit layer, so its drawing shows.
- `/work` has a two-line headline on desktop, so results show under the filter,
  and the filter states what it shows.
- Pinning a résumé skill no longer moves the skill under the visitor's finger.
- Résumé buttons survive 200% text, headlines stop breaking inside words, and
  the email address breaks before its "@".
- Controls that need JavaScript are hidden without it. Each page's main region
  is named. The dock tucks away while scrolling on short screens.
- Kuno's trace clears at once on a role change and starts only when it is well
  in view. Rizq's ring label fits its ring. Printed pages lose their blank ends.

## Not taken, and why

- **Delaying the Rizq verdict until its bar has moved.** Round 6 asked for the
  answer at the same moment as the total, round 7 for the opposite. The answer
  stays immediate.
- **Hiding empty layers on single-layer projects.** Which layers a project does
  not touch is part of the honest answer.
- **A motion switch in the Appearance menu for Wisp.** Wisp is controlled by
  gesture and speech, never by menus. It already follows the system's reduced
  motion setting. The accessibility critic's point stands, so this is the
  owner's call.
- **Lighter layout for experiments, fewer labels in phone artwork, a quieter
  résumé skills column.** Matters of taste that other critics praised or did
  not raise.

## Reconciled with the first redesign

Kept: the plain headline, the Wisp full stop, the testimonial after the work,
one playing illustration at a time, shared timings, dated figures. Replaced: the
grey card system, the Now card with its demo, the project pages, and the
uppercase labels on Story. Its open list is closed except for one item: a
project illustration can still loop about 20 times while it is on screen.

## Only the owner can supply

- A check of the "A decision I made" texts and of the Kuno highlights.
- Kuno screens, team size or a colleague's quote, each with Kuno's approval.
- Whether to make the SDM repository public. Its link was removed because
  visitors got a 404.
- A decision on linking `apps.sohelislamimran.com` from Work.
- A first field note.
