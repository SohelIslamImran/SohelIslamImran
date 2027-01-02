# Motion, interaction and accessibility review (round 4)

## Overall: 7.8/10 (round 3: 7.4, round 2: 6.8, round 1: 6.0)

This round removed figures and odometers, and the home page reads calmer for it. The claimed fixes hold: WebStack's smallest text is now 11px, the contact hint appears on hover, keyboard focus and coarse pointers, and every jump target unpauses. The score stays under 8 because none of the remaining round-3 items moved: the hero tour still autoplays at load, Wisp runs 58.5 rAF/s under reduced motion, and four tap-target groups are still under 24 or 44px. There is also a small gap in the new pause rule.

## Ratings

| Item                             | R1  | R3    | R4   | Note                                                                                                                                                                                |
| -------------------------------- | --- | ----- | ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Nav dock (desktop)               | 8   | 8     | 8    | Unchanged                                                                                                                                                                           |
| Nav dock (phone)                 | 7   | 8     | 8    | 11px labels                                                                                                                                                                         |
| Hero headline                    | 5   | 7     | 7    | Unchanged                                                                                                                                                                           |
| Hero CTAs                        | 7   | 8.5   | 8.5  | Unchanged                                                                                                                                                                           |
| Hero StackTrace                  | 6   | 7     | 7    | Still autoplays: 13 `st-*` transitions plus `st-hop` running 2.5s after load                                                                                                        |
| Hero trace log                   | 5   | 5     | 6.5  | `01`..`06` replaced by `›`. Rows measure 12px. Still six rows on phone                                                                                                              |
| Wisp in gutter                   | 6   | 7.5   | 7.5  | Unchanged                                                                                                                                                                           |
| Wisp, reduced motion             | 5   | 5     | 5    | 58.5 rAF/s under `reduce`                                                                                                                                                           |
| Bento                            | 5   | 6     | 7.5  | WebStack text is 11px throughout (only the aria-hidden "M" avatar glyph is 8.5px). Track record tile gone. Invite demo still 62x28                                                  |
| CountUp / RollingNumber          | 4   | 5.5   | 7    | Card figures, Track record, story odometer and /work count are gone. CountUp remains on 2 open-source figures and case-study metrics; the phone story bar still rolls a padded `00` |
| Remote map                       | 7   | 7.5   | 7.5  | Unchanged                                                                                                                                                                           |
| Project cards                    | 5   | 8     | 8.5  | Without the metric strip: one hover, one press                                                                                                                                      |
| Project illustrations            | 5   | 6.5   | 6.5  | /work still 17 loops at load (all off-screen), 33 to 47 at y=3000                                                                                                                   |
| Career timeline                  | 7   | 7.5   | 7.5  | Unchanged                                                                                                                                                                           |
| Supports (How I work)            | 6   | 6.5   | 7    | Smaller headline, no top rule, neutral status colour. Still no drag affordance                                                                                                      |
| Testimonial                      | 7   | 7.5   | 7.5  | Unchanged                                                                                                                                                                           |
| Contact                          | 7   | 7     | 8.5  | Hint: opacity 0 idle, 1 on hover, 1 on keyboard focus, 1 on coarse pointer (all measured). Copy result is announced via `aria-live`                                                 |
| Footer wordmark                  | 5   | 7.5   | 7.5  | Unchanged                                                                                                                                                                           |
| /work index                      | 7   | 7.5   | 7.5  | Count line removed; nothing else in motion changed                                                                                                                                  |
| /work/kuno                       | 6   | 6.5   | 7    | "n of m" and layer counts gone; 17 anatomy loops still run on phone                                                                                                                 |
| /story                           | 7   | 7     | 7    | Desktop odometer gone. Ending links still 133x28 and 173x28                                                                                                                         |
| /resume                          | 7   | 7     | 7    | Unchanged                                                                                                                                                                           |
| /links                           | 7   | 7     | 7    | Filter counts gone. Anchors still 22px tall, the X link 10x22                                                                                                                       |
| Field notes, 404, palette, route | 7-8 | 7.5-8 | same | Unchanged                                                                                                                                                                           |

## Measurements vs round 3

- **Home desktop at 2.5s:** 25 running (R3 16; the extra are tour transitions mid-step, not loops). Infinite loops: the same 3 `mi-*` in the hero. All 7 sections start paused (30 held).
- **Home after scrolling:** 26 at y=1500, 6 at y=3000, 5 at y=5000 (R3: 6 and 4). Same.
- **Home phone:** 4 (R3 4). **/work desktop:** 17, all off-screen (R3 17). **/work phone:** 17 (R3 17). **/work/kuno phone:** 17, all in view (R3 17).
- **rAF:** 46.5/s idle hero (R3 55.5, noisy), 24/s mid-page (R3 30), **58.5/s under `reduce`** (R3 59.5).
- **Smallest visible text:** 11px on every page measured, including home WebStack (R3 9.5px). Contrast of 11px mono: 7.08:1 or higher.
- **Jumps:** all 6 home sections unpause within 700ms of a jump. No frozen content in view.
- **Tap targets:** unchanged. Invite demo 62x28, story ending links 28px, metric source links 203x17 and 159x17, /links anchors 22px.

## Regressions and bugs

1. `src/styles/tailwind.css:2084-2087`: the rule covers the section, its descendants and their pseudo-elements, but not the section's own `::before`/`::after`. I injected one loop on each: section paused, `h2::after` paused, `#contact::before` **running**. Add `[data-slot="section"][data-paused]::before, ::after`. Latent: no section uses one today.
2. `src/components/pages/story/DepthRail.tsx:280`: the phone chapter bar still shows `<RollingNumber pad={2}>` of `activeIndex` ("00" for chapter 1) while its sr-only text says "Chapter 1". The desktop odometer was removed for the same reason, so this is inconsistent.
3. `src/components/home/ContactSection.tsx:109`: fragile, not broken. The hint relies on the `<p>` staying the button's next sibling (`.peer:hover~*`); a wrapper would break it silently.

## What each item below 10 needs

- **StackTrace and log:** start on first scroll or pointer move (or after 4s idle), run one pass, then stop on the final layer. Cut the log to 3 rows on phone.
- **Wisp, reduced motion:** render on change only under `reduce`.
- **Wisp, placement:** at 1280 and below, choose a spot outside the column.
- **Contact:** show the hint once when the section first enters view.
- **Bento:** Invite demo to `h-9`/`min-h-11`. Metric source links at least 24px tall.
- **CountUp:** show the final value on first paint for returning visitors (count once per session). Drop the padding on the phone story bar or remove its roll.
- **Illustrations and /work/kuno:** pause per poster or tile with rootMargin 0; on phone run one anatomy tile at a time.
- **Supports:** a visible drag or press cue on the pillars.
- **/story, /links:** `min-h-11` ending links; 44px /links rows with the whole row as the hit area.
- **Everything at 7.5 to 8.5:** one motion-token pass (two durations, one ease) so every hover and press shares timing.
