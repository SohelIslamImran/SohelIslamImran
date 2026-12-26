# Motion, interaction and accessibility review (round 5)

## Overall: 8.0/10 (round 4: 7.8, round 3: 7.4, round 2: 6.8, round 1: 6.0)

Every claimed fix holds when measured. The section pause now covers the section's own pseudo-elements, the hero trace crossfade has no frame where two panels show at once, /story's ending links are 44px tall, and the last padded rolling numeral is gone. The score rises only 0.2 because this round's changes were all small, and the items that keep it from 9 are the ones listed as "not changed": the tour still autoplays about 1.2s after load, Wisp runs 60 rAF/s under `reduce`, /work and /work/kuno still run 17 infinite loops, and the bento Invite demo is still 62x28.

## Ratings

| Item                                                                                                     | R1  | R4  | R5  | Note                                                                                                                                                                                                             |
| -------------------------------------------------------------------------------------------------------- | --- | --- | --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Nav dock (desktop)                                                                                       | 8   | 8   | 8   | Unchanged                                                                                                                                                                                                        |
| Nav dock (phone)                                                                                         | 7   | 8   | 8   | 11px labels                                                                                                                                                                                                      |
| Hero CTAs                                                                                                | 7   | 8.5 | 8.5 | Unchanged                                                                                                                                                                                                        |
| Hero StackTrace                                                                                          | 6   | 7   | 7.5 | Handoff is now sequential: outgoing opacity 160ms, incoming after 170ms. I sampled every 16ms for 6s and found 0 frames with two panels visible. Still starts on its own (`st-hop`/`st-print` running at 1.5s)   |
| Hero trace log                                                                                           | 5   | 6.5 | 6.5 | Unchanged. 12px rows, six on phone                                                                                                                                                                               |
| Wisp in gutter                                                                                           | 6   | 7.5 | 7.5 | Unchanged                                                                                                                                                                                                        |
| Wisp, reduced motion                                                                                     | 5   | 5   | 5   | 60 rAF/s under `reduce` (R4 58.5)                                                                                                                                                                                |
| Bento                                                                                                    | 5   | 7.5 | 7.5 | Invite demo 62x28 on phone. Metric source links 203x17 and 159x17 on desktop                                                                                                                                     |
| CountUp / RollingNumber                                                                                  | 4   | 7   | 7.5 | Phone story bar no longer rolls `00`. CountUp remains on the 2 open-source figures                                                                                                                               |
| Project cards                                                                                            | 5   | 8.5 | 8.5 | Same hover and press. The footer is no longer pinned with `mt-auto` on the large variant (a layout change, not motion)                                                                                           |
| Project illustrations                                                                                    | 5   | 6.5 | 6.5 | /work: 17 loops at load, all off-screen on desktop, 12 in view on phone                                                                                                                                          |
| Career timeline                                                                                          | 7   | 7.5 | 7.5 | "n roles" count removed. Motion unchanged                                                                                                                                                                        |
| Supports (How I work)                                                                                    | 6   | 7   | 7   | Still no drag cue. "Pull apart" is 109x40 on phone                                                                                                                                                               |
| Contact                                                                                                  | 7   | 8.5 | 8.5 | Re-measured: hint opacity is 0 idle, 1 on hover, 1 on keyboard focus, 1 on a coarse pointer. Copy is announced                                                                                                   |
| /work/kuno                                                                                               | 6   | 7   | 7   | 17 anatomy loops, all in view on phone                                                                                                                                                                           |
| /story                                                                                                   | 7   | 7   | 8.5 | Ending links 170x44 and 220x44. Rail and bar numerals replaced by dots, and `aria-current` and the sr-only "Chapter n of 6" are kept. "Down to {layer}" replaces "n of 6 layers". No targets under 44px on phone |
| /resume                                                                                                  | 7   | 7   | 7   | Skill chips 40px tall on phone                                                                                                                                                                                   |
| /links                                                                                                   | 7   | 7   | 7   | Result count is now sr-only `role=status`, which is fine. Anchors still measure 22px, and X is 10x22 (the tile is the real target)                                                                               |
| Unchanged: headline 7, map, testimonial, footer, /work index 7.5, field notes, 404, palette, route 7.5-8 |     |     |     |                                                                                                                                                                                                                  |

## Measurements vs round 4

- **Pause rule:** I injected infinite loops on `#contact::before`, `#contact::after` and `#contact h2::after`. All three are paused off-screen (R4: `::before` was **running**) and all run once the section is in view (400ms after an instant jump).
- **Jumps:** all 6 home sections unpause within 700ms. No content is left frozen.
- **Home desktop at 2.5s:** 23 running (R4 25). Infinite loops: the same 3 `mi-*`. After scrolling: 26 at y=1500, 6 at y=3000, 7 at y=5000 (R4 26/6/5, within noise).
- **Tour start:** nothing from `st-*` at 0.5s or 1.0s. `st-hop`, `st-dot-in` and `st-print` start by 1.5s, the next layer comes at about 2.0s, then about every 2s.
- **Home phone:** 4. **/work desktop:** 17 (all off-screen). **/work phone:** 17 (12 in view). **/work/kuno phone:** 17 (all in view). **/story:** 7 (6 `sd-plane-forward` off-screen). All the same as R4.
- **rAF:** 44.5/s idle hero (R4 46.5), 60/s mid-page (R4 24; this varies with Wisp's state), **60/s under `reduce`** (R4 58.5).
- **Smallest text:** 11px everywhere, contrast 7.08:1 or higher. No overflow.
- **Tap targets under 44px (phone):** home: Invite 62x28, Pull apart 109x40, metric links 100x35 and 79x35. /story: **none** (R4: 2). /links: 13 anchors at 22px. /resume: chips at 40px.

## Regressions and bugs

None found in motion or accessibility. One minor note: `src/components/pages/story/DepthRail.tsx:280` gives the phone bar's dot `bg-primary` permanently, so it carries no state. Fine as decoration.

## What each item below 10 needs

**Small fixes (an hour or less each)**

- **Bento:** Invite demo `min-h-11` (`h-9` on desktop). Pad the metric source links to 24px or more on desktop (`py-1.5`).
- **Supports:** `cursor: grab` and a 2px hover lift on the pillars. "Pull apart" `min-h-11`.
- **/resume:** chips `min-h-11` under `pointer: coarse`.
- **/links:** `min-h-11` on the anchor itself, so voice control and accessibility tools see a 44px target. The X link needs padding.
- **Trace log:** 3 rows on phone.
- **Story bar dot:** a 200ms scale pulse on a chapter change (`motion-safe` only).
- **Contact:** show the hint once when the section first enters view.
- **CountUp:** render the final value for returning visitors (count once per session).

**Larger engineering work**

- **Interaction-gated hero tour:** start on the first scroll, pointer move or 4s of idle time, run one pass, and stop on the final layer. Today it runs on load.
- **Wisp on-demand rendering under `reduce`:** render only when state changes, then update `docs/wisp/validation.md`.
- **Per-element play state for illustrations:** an `IntersectionObserver` per poster or anatomy tile (rootMargin 0) that toggles `animation-play-state`. On phone, one anatomy tile at a time.
- **Wisp placement at 1280px and below:** a rest point outside the text column.
- **Motion token pass:** two durations and one ease for every hover and press. This is what moves the items at 7.5 to 8.5 to 9 or higher.
