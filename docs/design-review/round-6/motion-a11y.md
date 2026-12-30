# Motion, interaction and accessibility review (round 6)

## Overall: 8.5/10 (round 5: 8.0, round 4: 7.8, round 3: 7.4, round 2: 6.8, round 1: 6.0)

This round fixed two of the three larger problems from round 5, and the measurements confirm both. The hero tour no longer plays on load. With no input it starts at 4.4s, a pass takes about 5.3s, and then it stops on Release with no `st-*` animation left running. Under `reduce`, Wisp's rAF rate drops from 60/s to a steady 8.0/s. The trace pull, Pull apart, the phone skill chips and the phone metric links are now 44px or taller. Three claims hold only in part:

- Wisp under `reduce` still changes on screen while it rests. The docs say "nothing about it moves".
- The four timing tokens cover the Tailwind class strings but not the stylesheets. 26 distinct transition durations are still live.
- The 17 illustration loops on /work and /work/kuno are unchanged.

## Ratings

| Item                                                                                                     | R1  | R5  | R6      | Note                                                                                                                                                                                                                                                                                                |
| -------------------------------------------------------------------------------------------------------- | --- | --- | ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Nav dock (desktop)                                                                                       | 8   | 8   | 8       | Unchanged. Tab order is skip link, then the dock, then search and appearance. All have a 2px ring and are 44px tall                                                                                                                                                                                 |
| Nav dock (phone)                                                                                         | 7   | 8   | 8       | Unchanged. 11px labels at 9.79:1 or higher                                                                                                                                                                                                                                                          |
| Hero CTAs                                                                                                | 7   | 8.5 | 8.5     | The "Résumé →" focus ring is `rgb(210,210,215)`, while every other control uses the accent ring `rgb(165,191,244)`                                                                                                                                                                                  |
| Hero StackTrace                                                                                          | 6   | 7.5 | **8.5** | Waits for the visitor and runs once (see Measurements). Hovering it holds the tour. Never runs under `reduce`. Autoplay is not announced, but a manual run is. One nit: the corner button reads "Pause the layer tour" during the 4s wait, while nothing is moving                                  |
| Hero trace log                                                                                           | 5   | 6.5 | 6.5     | Unchanged. 12px rows, six on phone                                                                                                                                                                                                                                                                  |
| Wisp in gutter                                                                                           | 6   | 7.5 | 7.5     | Unchanged                                                                                                                                                                                                                                                                                           |
| Wisp, reduced motion                                                                                     | 5   | 5   | **7**   | 8.0 rAF/s at rest (R5 60). A pointer burst gives 32.5/s, back to 8 within 2s. Still not on-demand, and pixels still change (see Measurements)                                                                                                                                                       |
| Bento                                                                                                    | 5   | 7.5 | **8**   | Correction: the Invite demo box is 62x28, but a `::before` at `-inset-2` gives a measured hit area of 78x45, so it passes. I missed this in R5. Metric source links are 26px tall on desktop (R5 17) and 44px or more on phone (R5 35)                                                              |
| CountUp / RollingNumber                                                                                  | 4   | 7.5 | 7.5     | Unchanged                                                                                                                                                                                                                                                                                           |
| Project cards                                                                                            | 5   | 8.5 | 8.5     | Timing tokens on hover and press. Action links are 36px tall on desktop with a fine pointer, which is fine                                                                                                                                                                                          |
| Project illustrations                                                                                    | 5   | 6.5 | 6.5     | Unchanged. 17 infinite loops on /work: all off-screen on desktop, 12 in view on phone                                                                                                                                                                                                               |
| Career timeline                                                                                          | 7   | 7.5 | **8**   | Dates are now 14px Geist sans, mixed case, muted (no more mono caps). Summaries are 602x56. Chevron and surface use `--motion-surface`                                                                                                                                                              |
| Supports (How I work)                                                                                    | 6   | 7   | **7.5** | "Pull apart" is 109x44 on phone and desktop (R5 40). Still no drag cue: there is no `cursor-grab` anywhere outside the command palette                                                                                                                                                              |
| Contact                                                                                                  | 7   | 8.5 | 8.5     | Unchanged                                                                                                                                                                                                                                                                                           |
| /work/kuno                                                                                               | 6   | 7   | 7       | Unchanged. 17 anatomy loops, all in view on phone                                                                                                                                                                                                                                                   |
| /story                                                                                                   | 7   | 8.5 | **8**   | No code regression, but R5 under-measured: with the phone depth bar open, its six layer pills are 36px tall (`min-h-9`, `DepthRail.tsx:330-334`). Ending links are still 44px                                                                                                                       |
| /resume                                                                                                  | 7   | 7   | **8**   | Skill chips are 44px or more under a coarse pointer (R5 40). The header tile now reads "Now Lead Full Stack Engineer…". Remaining: the filter input is 304x40 on phone, "Read on LinkedIn" is 286x36 on phone and 120x17 on desktop, and "Copy email" has a vertical misalignment (see Regressions) |
| /links                                                                                                   | 7   | 7   | 7       | Unchanged. 13 anchors are 22px tall and X is 10x22 (the tile is the real target)                                                                                                                                                                                                                    |
| Timing system _(new row)_                                                                                | –   | –   | 7.5     | See Measurements: the tokens apply in TSX, but the stylesheets still hard-code durations                                                                                                                                                                                                            |
| Unchanged: headline 7, map, testimonial, footer, /work index 7.5, field notes, 404, palette, route 7.5-8 |     |     |         |                                                                                                                                                                                                                                                                                                     |

## Measurements vs round 5

All scripts are in `/tmp/critic-motion/` (`r6*.mjs`). Polling was every 50-100ms, so the times below are accurate to about ±100ms.

- **Tour, desktop, no input:** nothing moves until **4393ms**. It then moves through act 0 to act 5 about every 0.75s, reaches Release at 8.2s, and is idle at **9.7s** with 0 `st-*` animations. Nothing restarts in 22s. The label becomes "Replay request" and the corner button becomes "Play the layer tour". (R5: started at about 1.5s and repeated every 2s.)
- **Tour after a nudge:**

  | Nudge                        | Tour starts after |
  | ---------------------------- | ----------------- |
  | Pointer in the window corner | 0.74s             |
  | Pointer in the hero          | 1.1s              |
  | 40px wheel scroll            | 0.45s             |
  | Shift key                    | 0.42s             |

  The claim says about 350ms. Measured, it is 0.42-1.1s.

  A pointer resting on the trace holds the tour indefinitely, which is correct. Keyboard Tab counts as a nudge, but focus-within holds the tour. After 40 Tabs that went past the hero, it had not run.

- **Tour on phone:** the trace is below the fold (top 721px), so nothing runs with no scroll. After a 300px scroll it starts after 1.0s. After scrolling it into view it starts after 0.57s, then runs once and stops at 5.9s.
- **Tour under `reduce`:** never starts. The corner button reads "Play the layer tour".
- **Running animations at 2.5s on home desktop:** 4 (R5 23), of which 2 are infinite (`mi-press`, `mi-cursor`, in view). Home phone: 4, with both infinite loops off-screen.
- **/work and /work/kuno:**

  | Page               | Running animations                   |
  | ------------------ | ------------------------------------ |
  | /work desktop      | 17 infinite, all off-screen          |
  | /work phone        | 17 infinite, 12 in view              |
  | /work/kuno desktop | 17 infinite, 13 in view              |
  | /work/kuno phone   | 17 infinite, all in view             |
  | /story             | 7 (6 `sd-plane-forward`, off-screen) |

  All the same as R5.

- **rAF rate, counted by wrapping `requestAnimationFrame`, in 2s windows:**

  | Case                     | rAF/s                    | R5  |
  | ------------------------ | ------------------------ | --- |
  | `reduce`, home desktop   | 8.0 8.0 8.0 8.0 7.5 8.0  | 60  |
  | `reduce`, home at y=2500 | 8.0                      |     |
  | `reduce`, phone          | 8.0                      |     |
  | `reduce`, /work          | 8.0                      |     |
  | `no-preference`, home    | 38 to 79, settling at 60 |     |
  | `no-preference`, /work   | 45 to 80, settling at 60 |     |

  Under `reduce`, 0 CSS animations run.

- **Wisp pixels under `reduce`:** I diffed 170px crops around the canvas, 500ms apart, after 6s idle with no pointer. Changed pixels (more than 8 levels): 1.0%, 0.6%, 0.5%, then **9.0% and 20.3%** (max delta 164). For comparison, `no-preference` gives 9-37%.

  So Wisp still visibly animates while it rests, and some act is drawn at 8fps steps. This contradicts `docs/wisp/architecture.md:103-105` ("since nothing about it moves").

- **Transition durations:** I read the computed `transition-duration` of every element on 8 visitor pages (Wisp excluded).
  - On the tokens: 150ms (4 uses), 200ms (112), 300ms (50). 90ms never shows statically (it is only `active:` on `button.tsx`).
  - Off the tokens: 160, 220, 240, 260, 320, 360, 380, 400, 420, 450, 460, 480, 500, 520, 560, 600, 620, 700, 720, 760, 800, 900ms. That is **26 distinct values in total**.
  - Hover and press offenders: `.st-pull`/`.st-tab` 220ms, skill chip and link tile press at 160ms, `.resume-entry` 260ms, the footer wordmark 260ms, the link tile transform 600ms, and the dock progress 500ms.
  - The source agrees: about 45 hard-coded `ms` transitions in `home.css`, `resume-links.css`, `story-notes.css`, `capabilities.css` and `tailwind.css`. The token rollout reached the TSX class strings (47 control, 28 surface, 5 quick, 1 press) but not the CSS.
  - The scene choreography at 700-900ms is defensible. The 160/180/220/260 values next to 150/200/300 are not.
- **Contrast:** the smallest text is 11px everywhere. The minimum ratio is 7.08:1 in dark and 5.27:1 in light (mono meta). No horizontal overflow on any page.
- **Focus:** on home, every stop in the first 40 Tabs has a 2px ring. There is one backward jump in order (hero CTAs, then the trace column), which is logical. The tablist uses a roving tabindex (only "Interface" is in the Tab order). The send button's accessible name is just the visible label ("Send a request"), so the hidden alternates are not read.
- **Phone targets under 44px:**

  | Page                            | Targets under 44px                                        | R5                                 |
  | ------------------------------- | --------------------------------------------------------- | ---------------------------------- |
  | Home                            | None (the Invite box is 28px tall but its hit area is 45) | Invite, Pull apart, 2 metric links |
  | /links                          | 13 anchors at 22px                                        | Same                               |
  | /resume                         | Filter input 40, LinkedIn link 36                         | Chips at 40                        |
  | /story                          | 6 depth pills at 36 (bar open)                            |                                    |
  | /work, /work/kuno, /field-notes | None                                                      |                                    |

  Footer links are 29-40px wide by 44px tall, which passes 2.5.8.

## Regressions and bugs

- **No motion regressions.**
- **Wisp still moves at rest under `reduce`:** up to 20% of the crop changes between frames 500ms apart, in visible 8fps steps, which contradicts the docs. Either freeze the resting pose (render on change only) or change the doc sentence.
- **"Copy email" on phone /resume** (also in the R5 still): in a 52px button, the label span is 48px tall because the invisible alternate labels wrap. The visible text sits at the top of that span, so "Copy email" rides above the icon. It is visible in `phone-dark-resume-00.jpg` for both rounds. `src/components/motion/CopyButton.tsx`: add `items-center` (or `align-content: center`) to the label grid, or keep the alternates to one line.
- **Inconsistent focus ring color** on the hero "Résumé →" link: it uses the ink color, not the accent ring.
- **Tour start latency** is 0.4-1.1s, not the claimed 350ms. Harmless, but the claim is not exact.

## What each item below 10 needs (ranked)

1. **Per-element play state for illustrations** (/work, /work/kuno): use an `IntersectionObserver` per poster or anatomy tile to toggle `animation-play-state`, with at most one anatomy tile animating at a time on phone. Today 17 loops run and 12-17 are in view on phone. This is the largest remaining motion load and has not changed in four rounds.
2. **Finish the timing-token pass in the stylesheets:** map the 160/180/220/240/260 values in `home.css`, `resume-links.css`, `story-notes.css` and `capabilities.css` onto 150/200/300. Keep scene moves on one or two named "scene" tokens (700/800). That would cut the 26 live durations to about 6.
3. **Wisp at rest under `reduce`:** render only on a state change, with no idle acts, blinks or twinkles at 8fps. Or, if a blink must stay, fade it rather than stepping it. Then fix `docs/wisp/architecture.md:103-105` and add the check to `docs/wisp/validation.md`.
4. **Remaining sub-44px targets:**
   - /links anchors: `min-h-11` on the `<a>`, and padding on X.
   - /story phone depth pills: `min-h-11`.
   - /resume phone: filter input `min-h-11`, and pad the LinkedIn link (it is also 17px tall on desktop).
   - Desktop metric source links: 26px, so go to `py-2.5`.
5. **Supports drag cue:** `cursor: grab`/`grabbing` and a 2px hover lift on the pillars. The interaction is still invisible to a mouse user.

Smaller items:

- The CopyButton label alignment (above).
- The corner tour button says "Pause" during the 4s wait. Show "Play" until the tour has started.
- Use the same accent focus ring on the hero "Résumé →" link.
- Trace log: 3 rows on phone.
- CountUp: show the final value on a return visit.
- Contact: show the hint once when the section first enters view.
- Wisp's rest point at 1280px and below.
