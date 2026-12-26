# Creative director review, round 3

## Overall: 7.6 / 10 (round 1: 6.5, round 2: 7.2)

Wisp is fixed: on every desktop still it rests at a heading's end or in the right margin, so round 2's biggest flaw is gone. Work cards and the career path are calmer without bars and chips, and the background section now reads like an editorial page. What keeps this below 8 is the leftover clutter: the bento still has "Since 2021 / 280k" and a mock UI, the pillars have two headings with a void between them, the story keeps glowing header cards and "00 / 05", and the email pill is still the loudest object.

## Ratings

| Item                       | R1  | R2  | R3  | Note                                                                                                                                  |
| -------------------------- | --- | --- | --- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Home hero                  | 7   | 8   | 8   | Quiet "Résumé →" is right. The trace card shows two titles overlapping mid-crossfade                                                  |
| Layer stack diagram        | 6   | 6   | 6   | Log still numbered 01–06; two big pills                                                                                               |
| Glance bento               | 5   | 6   | 6   | "Since 2021 / 280k" and the mock remain. The Now tile repeats the career chain. The OSS tile repeats 79,185 / 302 from the card above |
| Selected work cards        | 6   | 6.5 | 7.5 | Bars and chips gone. The sticky stack still shows Kuno peeking behind Tilleli. The expo card has stats and three CTAs                 |
| Career path                | 6   | 6   | 7.5 | Much cleaner. Mono uppercase dates are the remaining noise                                                                            |
| "What a feature stands on" | 5   | 5   | 6   | Wrapper gone, but two headings with about 400px of empty band between them, plus the green mono "EVERY SUPPORT IN PLACE"              |
| Testimonial                | 8   | 8.5 | 8.5 | Still the best moment                                                                                                                 |
| Background section         | 6   | 7.5 | 8.5 | Wisp at the full stop, clean columns. A mote sits on a word                                                                           |
| Contact                    | 7   | 7   | 7.5 | The clock is clear. The pill and the outer card remain                                                                                |
| Footer name                | 4   | 7.5 | 7.5 | Fine. The gap above it is long                                                                                                        |
| Nav dock                   | 7   | 7   | 7   | Blue dots remain                                                                                                                      |
| Command palette            | 8   | 8   | 8   | Unchanged                                                                                                                             |
| Buttons                    | 6   | 6.5 | 6.5 | Same pastel primary with dark text. No feel visible                                                                                   |
| Work index                 | 6   | 6.5 | 7   | "11 projects", its caption and "3 PROJECTS" per group still count                                                                     |
| Project detail             | 6   | 6.5 | 7.5 | State dots work. "1 OF 11" and "6 of 6 layers covered" remain                                                                         |
| Story                      | 6   | 6.5 | 6.5 | Glowing headers and "00 / 05" are the busiest pattern left                                                                            |
| Résumé                     | 7   | 7.5 | 7.5 | Simpler readout. Still a slider in a CV                                                                                               |
| Links                      | 7   | 7   | 7   | Pill counts remain                                                                                                                    |
| Field notes                | 6   | 7   | 7   | Calm                                                                                                                                  |
| 404                        | 7   | 7   | 7   | Unchanged                                                                                                                             |
| Wisp placement             | 7   | 6   | 8   | This round's win. On phone it still sits on card corners and next to "Visit site"                                                     |
| Ambient sparkles / glows   | 4   | 5   | 5   | Yellow motes on every section, some over copy                                                                                         |
| Light theme                | 6   | 7   | 7   | No change                                                                                                                             |
| Phone layouts              | 6   | 6   | 6.5 | Four stacked bento tiles, a 2-column pillar grid, a huge pill                                                                         |
| Typography (Geist)         | 7   | 7.5 | 7.5 | Mono uppercase on role and date lines                                                                                                 |

## Regressions and new problems

1. **Duplicate numbers:** 79,185 and 302 appear twice within two screens of home (work card and OSS tile). This is the "random numbers" complaint again.
2. **Trace crossfade:** overlapping titles read as a rendering bug.
3. **Pillars void:** without the wrapper, the empty band looks like a missing section, not negative space.
4. **Phone Wisp** hugs card edges and overlaps borders.

## What would make each item a 10

- **Hero/stack:** one icon cluster for the controls, a 3-line log with no numerals, and a crossfade where only one title is visible at a time.
- **Bento:** two tiles, Now (role plus one line, no mock) and Remote. Delete "Since 2021 / 280k" and the OSS tile.
- **Work cards:** no sticky overlap on desktop. One CTA plus an icon link. Stats only on detail pages.
- **Career path / typography:** dates in Geist Sans 14px `--fg-muted`. Mono only on section eyebrows.
- **Pillars:** one heading, the product bar directly under it, the status in muted words, no void.
- **Testimonial:** a 48px quote glyph at 40% opacity.
- **Background / ambient:** motes only inside Wisp's halo.
- **Contact:** no outer card. The email as a 20–24px link with a copy button.
- **Footer:** cut the space above it by a third.
- **Nav dock:** remove both dots.
- **Palette:** drop "GO".
- **Buttons:** saturated accent with white text, 1px lift, scale(.97) press.
- **Work index:** no totals or per-group counts.
- **Project detail:** "Next project" with no "x of 11". Drop "6 of 6 layers covered".
- **Story:** plain titles with a date eyebrow, the side depth meter without a counter.
- **Résumé:** a static skills list.
- **Links:** no pill counts.
- **Field notes / 404:** one fewer CTA.
- **Wisp on phone:** heading ends only, at least 24px from any card edge.
- **Light theme:** borders `rgba(0,0,0,.08)` and less glass wash.
- **Phone:** two bento tiles, pillars as a single list, the email as a link.
