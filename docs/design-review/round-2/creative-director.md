# Creative director review, round 2

## Overall: 7.2 / 10 (round 1: 6.5)

The edit is real: one-colour headline, testimonial after the work, no chrome footer, most decorative numerals gone. The page still reads as a stack of rounded dark cards, because the bento, work cards, pillars wrapper, story chapter headers and contact block kept their cards, chips and glows. The biggest remaining flaw is Wisp sitting on body copy in several places, now the first thing a careful reviewer notices.

## Ratings

| Item                       | Round 1 | Round 2 | Note                                                       |
| -------------------------- | ------- | ------- | ---------------------------------------------------------- |
| Home hero (copy + CTAs)    | 7       | 8       | One colour fixes the split; Wisp as sole accent works      |
| Layer stack diagram        | 6       | 6       | Unchanged; trace card still has log lines 01-06            |
| Glance bento               | 5       | 6       | Four tiles beat six. Fake invite/trace UI in "Now" remains |
| Selected work cards        | 6       | 6.5     | Lift and gaps help; bar glyphs and chips remain            |
| Career path                | 6       | 6       | Unchanged; duplicates "Now"                                |
| "What a feature stands on" | 5       | 5       | Two headings, "4 OF 6 IN PLACE" counter, empty outer card  |
| Testimonial                | 8       | 8.5     | Better placed after work                                   |
| Background section         | 6       | 7.5     | Plain text reads well; Wisp covers the pull quote          |
| Contact                    | 7       | 7       | Email pill still loudest object; Wisp covers the clock     |
| Footer name                | 4       | 7.5     | Flat and quiet, right                                      |
| Nav dock                   | 7       | 7       | Blue dots remain                                           |
| Command palette            | 8       | 8       | No change                                                  |
| Buttons                    | 6       | 6.5     | Same pastel primary in stills; feel not visible            |
| Work index                 | 6       | 6.5     | Legend survives as prose ("the bars on each card")         |
| Project detail             | 6       | 6.5     | Highlights still numbered 01-05                            |
| Story                      | 6       | 6.5     | Headers still glowing cards; "01 / 05" kept                |
| Résumé                     | 7       | 7.5     | Reads more like a document                                 |
| Links                      | 7       | 7       | Counts kept by design                                      |
| Field notes                | 6       | 7       | Calm empty state now                                       |
| 404                        | 7       | 7       | Unchanged                                                  |
| Wisp placement             | 7       | 6       | Overlaps on text now stand out more                        |
| Ambient sparkles / glows   | 4       | 5       | Fewer motes, still on every section                        |
| Light theme                | 6       | 7       | Neutral headline fixes the SaaS read                       |
| Phone layouts              | 6       | 6       | Still a tall card stack; Wisp on copy                      |
| Typography (Geist)         | 7       | 7.5     | 11px floor helps; mono still on role lines                 |

## Regressions and new problems

1. **Wisp collisions** are now the most visible flaw: background pull quote, contact clock, Rizq copy on /work, and several phone paragraphs. Round-1 item 10 was not done.
2. **"4 OF 6 IN PLACE"** is a fresh accent-mono counter, against the numeral cleanup.
3. **Work index:** removing the legend but keeping "the bars on each card mark the layers" sentence leaves a caption block that explains chrome.
4. **Voids around the testimonial** (about 250px above and below) read as gaps, not pauses; nothing anchors them.
5. **Primary button** is still pastel with dark text; the sheen is not visible, so "no feeling" is unanswered.

## The 5 most valuable next changes

1. **Enforce the Wisp collision rule.** Clamp its roaming x outside the text column's bounding box (≥ 24px), and on phone keep it at headline ends only. This is the single biggest quality jump left.
2. **Strip list-view chrome from work cards and career path.** Remove the layer-bar glyphs and tag chips from home and /work cards (keep them on detail pages), and drop the bars sentence from the work index. One CTA per card.
3. **Flatten the remaining containers.** Remove the outer card on "What a feature stands on" (one heading, drop "4 of 6 in place"), turn story chapter headers into plain titles with a date eyebrow, and remove the fake invite/trace UI from the "Now" tile.
4. **Fix the contact hierarchy and primary button.** Make the email a 20px text link with a small copy button; give the primary a saturated accent with white text, 1px lift and scale(.97) press, visible in stills.
5. **Quiet the ambience and phone stack.** Cut free-floating motes further (or confine them to Wisp's halo), remove nav-dock dots, and on phone collapse the bento to two tiles and the pillars to a vertical list.
