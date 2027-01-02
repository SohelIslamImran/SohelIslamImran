# Creative director review, round 5

## Overall: 8.0 / 10 (R1 6.5, R4 7.9)

The claimed fixes are real: the trace card no longer ghosts, cards sit tight on their links, and the counts are gone from the path, résumé, story end and links. The move is small (+0.1) because these were the cheap items from my round-4 list, and the structural items remain: the sticky peek, two pillar headings, glowing story header cards, the loud email pill, Wisp on the project sidebar, and motes on copy. Counting also survives in the story hero ("6 CHAPTERS" and the 00–05 numerals on the stacked cards), and the new depth line contradicts its own diagram.

## Ratings

| Item                       | R1  | R4  | R5  | Note                                                                                                                                                                               |
| -------------------------- | --- | --- | --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Home hero                  | 7   | 8   | 8   | Unchanged. The headline still breaks over 4 lines                                                                                                                                  |
| Layer stack + trace        | 6   | 6.5 | 7   | The crossfade is sequential and the card reads clean. The pills remain                                                                                                             |
| Glance bento               | 5   | 7   | 7   | The Now mock remains (owner's choice)                                                                                                                                              |
| Open source tile           | n/a | 8   | 8   | Unchanged. A mote sits beside the title                                                                                                                                            |
| Selected work cards        | 6   | 7.5 | 7.5 | The links sit tight now. Kuno still peeks behind Tilleli                                                                                                                           |
| Career path                | 6   | 7.5 | 8   | "3 roles" is gone. Dates are still mono uppercase                                                                                                                                  |
| "What a feature stands on" | 5   | 6.5 | 6.5 | Unchanged. Still two headings                                                                                                                                                      |
| Testimonial                | 8   | 8.5 | 8.5 | Unchanged                                                                                                                                                                          |
| Background                 | 6   | 8.5 | 8.5 | Unchanged                                                                                                                                                                          |
| Contact                    | 7   | 7.5 | 7.5 | The pill and the outer card remain (owner's choice)                                                                                                                                |
| Footer name                | 4   | 7.5 | 7.5 | Unchanged                                                                                                                                                                          |
| Nav dock                   | 7   | 7   | 7   | Both blue dots remain                                                                                                                                                              |
| Command palette            | 8   | 8   | 8   | Unchanged                                                                                                                                                                          |
| Buttons                    | 6   | 6.5 | 6.5 | The "Email me" hover still looks like its rest state                                                                                                                               |
| Work index                 | 6   | 8   | 8   | The caption still floats away from the filter row                                                                                                                                  |
| Project detail             | 6   | 8   | 7.5 | Wisp sits on "Built with", with a mote on a chip (kuno-03). Worse                                                                                                                  |
| Story                      | 6   | 7   | 7.5 | The rail dots are calmer. The hero still says "6 CHAPTERS" with 00–05 on its cards, the rail has two dot systems, and "Down to Release" shows with Infrastructure unlit (story-04) |
| Résumé                     | 7   | 7.5 | 7.5 | "N roles" is gone. The slider remains                                                                                                                                              |
| Links                      | 7   | 7.5 | 8   | The count line is gone. A ghost card edge still shows under the profile card                                                                                                       |
| Field notes                | 6   | 7   | 7   | Unchanged                                                                                                                                                                          |
| 404                        | 7   | 7   | 7   | Unchanged                                                                                                                                                                          |
| Wisp placement             | 7   | 7.5 | 7   | Still on the project sidebar and on the phone tile corners (Now, Remote, OSS)                                                                                                      |
| Ambient motes              | 4   | 5   | 5   | Still on copy (the React chip, "Learning" in the story, the OSS tile)                                                                                                              |
| Light theme                | 6   | 7   | 7   | Unchanged                                                                                                                                                                          |
| Phone layouts              | 6   | 7   | 7   | The pillars are still a 2-column grid                                                                                                                                              |
| Typography                 | 7   | 7.5 | 7.5 | Mono uppercase still sets dates and roles                                                                                                                                          |

## Regressions

1. **"Down to Release" with Infrastructure unlit.** "Down to" implies every layer above was passed, so the words contradict the diagram. Use "Reached Release", or nothing.
2. **Wisp on the project sidebar** has moved closer to the content and now sits over "Built with" and a chip.
3. **The story hero still counts** ("6 CHAPTERS", 00–05 on the card stack), and this round removed numerals everywhere else.

## What each item still needs

### (a) Inside the current direction

- **Hero:** let the headline break into 3 lines. Move Pause and Pull apart into one 32px icon cluster.
- **Career, résumé, typography:** set dates and role lines in Geist Sans 14px `--fg-muted`. Keep mono for section eyebrows only.
- **Pillars:** use one heading, and fold "Your users never notice…" into the subline. On phone, show the pillars as a single list.
- **Buttons:** hover is a 1px lift plus brightness 1.08, press is scale(.97), with a 2px focus ring. Capture a still where hover visibly differs from rest.
- **Nav dock:** remove both dots.
- **Work index:** align the caption with the filters, or delete it.
- **Project detail and Wisp:** clamp Wisp's rest points to at least 24px outside every card, sidebar and tile box, on desktop and phone.
- **Motes:** keep them inside Wisp's halo, never over text or chips. Cutting the count did not fix where they sit.
- **Story:** drop "6 CHAPTERS" and the 00–05 numerals on the hero stack (keep the dates). Use one dot system in the rail. Fix the depth wording.
- **Résumé:** make the skills a static list on print and on narrow screens.
- **Links:** remove the ghost card edge under the profile card.
- **Field notes and 404:** one CTA fewer.
- **Light theme:** borders at `rgba(0,0,0,.08)`, with less glass wash.
- **Footer:** cut a third of the space above it.
- **Contact, within the pill:** cut it to about 70% of its height. Removing the outer card does not touch the "single action" rationale.

### (b) Only by reversing an owner choice

- **Buttons (palette):** a saturated accent with white text. I accept the six-accent rationale; this caps Buttons near 8.
- **Story header planes:** flatten the fill, border and glow. Keeping only the planes' motion would satisfy me, but the owner tied the glow to the depth animation.
- **Contact pill:** a 22px text link plus a copy icon.
- **Sticky stack:** an offset so the previous card never shows, which changes the animation the owner wants kept. Within (a), at minimum mask the peek at full opacity.
- **Now tile mock:** remove it, which takes away an animation.

The (a) list alone reaches about 9. The rest of the gap is (b), mainly the palette and the story planes.
