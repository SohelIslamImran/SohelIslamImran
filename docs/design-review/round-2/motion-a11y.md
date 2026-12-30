# Motion, interaction and accessibility review (round 2)

## Overall: 6.8/10 (round 1: 6.0)

The interaction layer improved: buttons now have a real press (measured `scale .97` over 90ms), a lift and a sheen on hover, ghost buttons no longer jump, and project cards finally respond to hover. Gradient text is gone from the headline and footer, and most numeric noise (section numerals, odometers, padded counts) is gone. The structural motion problems I raised in round 1 are untouched: the hero tour still autoplays from load, illustration loops still run off-screen, counters still roll, and Wisp still runs about 57 rAF/s under reduced motion.

## Ratings

| Item                    | R1  | R2  | Note                                                                                                        |
| ----------------------- | --- | --- | ----------------------------------------------------------------------------------------------------------- |
| Nav dock (desktop)      | 8   | 8   | Unchanged, still good                                                                                       |
| Nav dock (phone)        | 7   | 8   | Labels now 11px (measured)                                                                                  |
| Hero headline           | 5   | 7   | Flat colour, word reveal kept. Looser tracking reads calmer                                                 |
| Hero CTAs               | 7   | 8   | Hover -1px plus sheen, press 90ms `scale(.97)`, arrow nudge, all verified                                   |
| Hero StackTrace         | 6   | 6   | Layer numerals and odometer gone (good). Still autoplays at load, pause button still 32x32                  |
| Hero trace log          | 5   | 5   | Unchanged                                                                                                   |
| Wisp in gutter          | 6   | 6.5 | Motes 22 to 12. Still parks in the reading gutter on most stills                                            |
| Wisp, reduced motion    | 5   | 5   | 57 rAF/s under `reduce` (was 60). Deferred, as stated                                                       |
| Bento                   | 5   | 6   | Terminal and its loops gone, fewer tiles. WebStack tile still 9.5/10px                                      |
| CountUp / RollingNumber | 4   | 5   | Numerals gone, but `CountUp` still rolls in GlanceBento and ProjectCard, with date stamps under each figure |
| Remote map              | 7   | 7.5 | Labels 11px                                                                                                 |
| Project cards           | 5   | 7.5 | Hover lift 2px, border alpha .10 to .18, press .99, pointer through stretched link (measured)               |
| Project illustrations   | 5   | 5   | Same infinite `wp-*` loops. Now higher on home, so they start sooner                                        |
| Career timeline         | 7   | 7   | Unchanged                                                                                                   |
| Supports (How I work)   | 6   | 6   | Pillar numerals gone, landing glow moved to the body. Still no drag affordance                              |
| Testimonial             | 7   | 7.5 | Own section after the work. Good pacing                                                                     |
| Contact                 | 7   | 7   | 10px "Press to copy" removed (fixes size), but nothing visible replaces the hint. The copy icon carries it  |
| Footer wordmark         | 5   | 7.5 | Flat 13% ink, `aria-hidden`, scroll-driven rise behind `@supports` and `no-preference`                      |
| /work index             | 7   | 7.5 | Plain "4 projects", legend now in prose                                                                     |
| /work/kuno              | 6   | 6   | Anatomy loops unchanged (17 running on phone)                                                               |
| /story                  | 7   | 7   | Opening labels 11px. Ending links still 28px tall                                                           |
| /resume                 | 7   | 7   | No motion change                                                                                            |
| /links                  | 7   | 7   | Unchanged. Anchors are 22px but stretched                                                                   |
| Field notes             | 7   | 7.5 | Fake sheet numbers gone, badge 11px                                                                         |
| 404                     | 7   | 7   | Unchanged                                                                                                   |
| Command palette         | 8   | 8   | Unchanged                                                                                                   |
| Route transition        | 8   | 8   | Unchanged                                                                                                   |

## Measurements vs round 1

- **Simultaneous animations, desktop home at 2.5s:** about 18 (round 1: 17). It is still StackTrace transitions, `mi-*` x3, `ping-soft`, `st-hop` and an off-screen `home-spin`.
- **Home phone:** 5 (round 1: 5). **/work phone:** 17, all infinite `wp-*` (round 1: 17). **/work desktop:** 17, all off-screen (`[off]`).
- **After scrolling 2500px on home:** 27 infinite loops running (`wp-*`, `home-spin`).
- **rAF:** 43.5/s idle hero (round 1: 55), 26/s mid-page (round 1: 69), **57/s under reduced motion** (round 1: 60). No infinite CSS loops under `reduce` (still correct).
- **Smallest text:** 11px on every page except home, where WebStack still has 9.5px "2 seats left" and 10px trace rows (14 strings). The phone dock is now 11px.
- **Buttons:** rest 180ms. Hover `translate 0 -1px`, `::before` sheen opacity 0 to 1. Held press `scale .97`, `translate 0`, 90ms. Ghost (copy install) hover `translate 0`.
- **Card hover:** `translate 0 -2px`, border alpha .10 to .18, pointer cursor via link (round 1: no change, `cursor:auto`).
- **Tap targets:** StackTrace pause 32x32 (unchanged). Invite demo 62x28 (phone). Story ending 133x28 and 173x28. "GitHub stars · date" and "npm downloads · date" links 17px tall.
- **Overflow:** none at 390 or 1440 on /, /work, /work/kuno, /story, /links, /resume, /field-notes.

## Regressions and bugs

1. `src/components/home/GlanceBento.tsx:230`: `CountUp value={... || "—"}`. An em dash fallback survives the em dash cleanup.
2. `src/components/Capabilities.tsx:266`: the empty `hw-pillar-body` keeps `flex items-end justify-center pb-2.5`, dead layout classes from the removed index.
3. `src/routes/index.tsx`: moving SelectedWork right under the hero puts the `wp-*` loops in the second viewport. Without off-screen pausing, more loops run during a typical visit.
4. `src/components/home/ContactSection.tsx:~105`: the idle hint was removed. The status line is now empty until you click. Only the icon says it copies.

## Five most valuable next changes

1. **Pause off-screen loops.** Add a shared `useInView` that sets `data-playing`, with `animation-play-state: paused` by default for `wp-*`, `an-*`, `mi-*`, `home-spin`. This now matters more, because the posters sit right under the hero.
2. **Stop rolling numbers.** Render `CountUp` values statically in GlanceBento and ProjectCard, and move the "as of" dates into a footnote or `title`. This is what is left of "random numbers everywhere".
3. **Delay the hero tour.** Start StackTrace after the headline settles (about 900ms) or on first interaction, run one pass, and make the pause button `size-11` (`src/components/home/StackTrace.tsx` around line 475).
4. **Finish the 11px floor and tap targets.** WebStack (`src/components/home/sections/WebStack.tsx` lines 132-260: 9.5/10/10.5px to 11px, Invite demo to `h-9`). Story ending links `min-h-11` (`StoryEnding.tsx` around 60-90). Metric source links padded to 24px+.
5. **Wisp restraint, the remaining part.** Render on demand under reduced motion (57 rAF/s now), and dim the halo or park Wisp while body text is in view. This goes through the Wisp docs and validation, as the author noted.
