# Motion, interaction and accessibility review (round 3)

## Overall: 7.4/10 (round 2: 6.8, round 1: 6.0)

The off-screen pause works. Home sections load paused and unpause 120px before entering, with no frozen entrances, stuck sections or scroll-driven drift. Wisp now floats in the real gutter at 1440, the tour button is 44px, and the layer bars and padded numbers are gone, so the page reads calmer. Still open: the hero tour autoplays, CountUp rolls, WebStack is 9.5/10px, some tap targets are 17 to 28px, and Wisp runs 60 rAF/s under reduced motion.

## Ratings

| Item                    | R1  | R2  | R3  | Note                                                                                                                          |
| ----------------------- | --- | --- | --- | ----------------------------------------------------------------------------------------------------------------------------- |
| Nav dock (desktop)      | 8   | 8   | 8   | Unchanged                                                                                                                     |
| Nav dock (phone)        | 7   | 8   | 8   | 11px labels                                                                                                                   |
| Hero headline           | 5   | 7   | 7   | Unchanged                                                                                                                     |
| Hero CTAs               | 7   | 8   | 8.5 | New Résumé link: 44px tall, colour on hover, arrow nudge only under `motion-safe`                                             |
| Hero StackTrace         | 6   | 6   | 7   | Play/pause button 44x44 (was 32). Still autoplays at load                                                                     |
| Hero trace log          | 5   | 5   | 5   | Still 10px rows                                                                                                               |
| Wisp in gutter          | 6   | 6.5 | 7.5 | At 1440 it floats at x=1240/1380, outside the 1320 column. Other overlaps are headline full-stop perches, which is the design |
| Wisp, reduced motion    | 5   | 5   | 5   | 59.5 rAF/s under `reduce`                                                                                                     |
| Bento                   | 5   | 6   | 6   | WebStack 9.5px "2 seats left" and 10px trace rows unchanged                                                                   |
| CountUp / RollingNumber | 4   | 5   | 5.5 | Highlight numbers are now dots and the pillar readout no longer counts. CountUp still rolls figures                           |
| Remote map              | 7   | 7.5 | 7.5 | Unchanged                                                                                                                     |
| Project cards           | 5   | 7.5 | 8   | Same hover and press. Losing the tags and layer strip gives calmer cards                                                      |
| Project illustrations   | 5   | 5   | 6.5 | Home: paused off-screen. /work: the poster hook still leaves 17 running at load, all below the fold                           |
| Career timeline         | 7   | 7   | 7.5 | Repeated layer bars and the "n / 6 layers" counter removed                                                                    |
| Supports (How I work)   | 6   | 6   | 6.5 | Frame removed, readout static. Still no drag affordance                                                                       |
| Testimonial             | 7   | 7.5 | 7.5 | Unchanged                                                                                                                     |
| Contact                 | 7   | 7   | 7   | Idle copy hint still missing                                                                                                  |
| Footer wordmark         | 5   | 7.5 | 7.5 | Unchanged, correct                                                                                                            |
| /work index             | 7   | 7.5 | 7.5 | No change in motion                                                                                                           |
| /work/kuno              | 6   | 6   | 6.5 | State dots with a 300ms colour/halo change read well. 17 anatomy loops still run on phone (all in view)                       |
| /story                  | 7   | 7   | 7   | Ending links still 28px tall                                                                                                  |
| /resume                 | 7   | 7   | 7   | Year scrubber copy is simpler                                                                                                 |
| /links                  | 7   | 7   | 7   | Anchors 22px, stretched                                                                                                       |
| Field notes             | 7   | 7.5 | 7.5 | Unchanged                                                                                                                     |
| 404                     | 7   | 7   | 7   | Unchanged                                                                                                                     |
| Command palette         | 8   | 8   | 8   | Unchanged                                                                                                                     |
| Route transition        | 8   | 8   | 8   | Unchanged                                                                                                                     |

## Measurements vs round 2

- **Home desktop at load:** 16 running (R2 about 18). The only infinite loops are the 3 `mi-*` in the hero, which is in view. All 7 sections start `data-paused` (30 animations held).
- **Home after scrolling:** 6 running at y=3000 and 4 at y=5000 (R2: 27 infinite loops at 2500). This is the big win.
- **Home phone:** 4 (R2: 5). **/work desktop:** 17, all below the fold (R2: 17). **/work phone:** 17 (R2: 17). **/work/kuno phone:** 17, all in view.
- **rAF:** 55.5/s idle hero (R2: 43.5; Wisp, noisy under SwiftShader), 30/s mid-page with posters in view (R2: 26), **59.5/s under reduced motion** (R2: 57). No infinite CSS loops under `reduce`.
- **Smallest text:** 11px everywhere except home WebStack (9.5px, 10px). Unchanged.
- **Buttons and cards:** same as R2. Hover `-1px` plus sheen. Press `scale .98` partway through a 90ms transition. Card `-2px`, border alpha .10 to .18.
- **Tap targets:** tour button 44x44 (fixed). Still small: Invite demo 62x28, story ending links 133x28 and 173x28, metric source links 17px tall, /links anchors 22px.
- **Overflow:** none at 390 or 1440.

## Off-screen pause: bug hunt

- **Jumps:** I jumped straight to each of the 7 home sections. Each unpaused within 700ms. Nothing in view stayed frozen except the hover-only `wp-ping`, which is by design. No section stayed paused.
- **Scroll-driven animations:** A `view()` timeline I injected into the paused #contact re-synced on jump (progress 0.251 against a geometric 0.240). No existing one sits inside a Section.

## Regressions and bugs

1. `src/styles/tailwind.css:2083-2086`: `[data-slot="section"][data-paused] *` misses `::before` and `::after` and the section element itself. The poster rule (`src/components/work/project-poster.css:419-421`) includes the pseudo-elements. This is latent: no pseudo-element loop exists in a Section today (I measured 0). A future one would run off-screen.
2. Granularity: `#work` is 1948px tall. While any part of it is visible, the loops in its other posters keep running (4 or 5 off-screen at y=1500 and y=3000).
3. `src/components/wisp/stage.ts:357-365`: at 1280 the gutter is 40px, so `contentColumn` finds no margin. Wisp falls back to `bounds.right - 1.85r` (x=1230), which is inside the column edge (1240). It covered nothing I sampled. On phone it peeked over a poster and its link at y=2600.
4. `src/components/Capabilities.tsx:262`: dead `flex items-end justify-center pb-2.5` on the empty `hw-pillar-body`.

## What each item below 10 needs

- **StackTrace and trace log:** start after the headline settles or on first interaction, run one pass, and set the rows to 11px.
- **Wisp, reduced motion:** draw a frame only on change (state, scroll, resize) under `reduce`.
- **Wisp, placement:** when there is no gutter (1280 and below), prefer a clear spot outside the content column, or dim the halo while body text is under it. Do not peek over media on phone.
- **Bento:** WebStack text to an 11px floor, and the Invite demo to `h-9`.
- **CountUp:** show the final value immediately (or count up only once per session), and move the "as of" dates into a footnote.
- **Illustrations and /work/kuno:** pause per poster or tile with a rootMargin of 0, and on phone run one tile's loop at a time.
- **Supports:** a visible drag or press affordance.
- **Contact:** an idle "Copy" label next to the icon.
- **/story, /links, metrics:** `min-h-11` on the ending links, 24px or more on the metric links, and 44px rows on /links.
- **The rest at 7 or 8:** a shared motion-token pass (durations and eases) so every hover and press uses the same timing.
