# Creative director review, round 4

## Overall: 7.9 / 10 (R1 6.5, R2 7.2, R3 7.6)

The number edit worked where it was applied. 79,185 and 302 now appear once, the bento is down to Now and Remote plus a full-width open-source tile, and the work index, pager, links pills and hero log stopped counting. The page still has the same five structural problems I named in round 3: the sticky stack peeking behind Tilleli, a mid-crossfade trace card, two headings on the pillars, glowing story header cards, and a loud email pill. Fixes so far have been subtractions inside each component. Getting past 8 now takes layout decisions.

## Ratings

| Item                       | R1  | R3  | R4  | Note                                                                                                                                                                             |
| -------------------------- | --- | --- | --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Home hero                  | 7   | 8   | 8   | Calm and strong. The headline still breaks to "secure / at every layer" over four lines on desktop                                                                               |
| Layer stack + trace        | 6   | 6   | 6.5 | "›" is better than 01–06. The two pills remain, and the trace still shows "Infrastructure" ghosted under "Release" (desktop-dark-home-00)                                        |
| Glance bento               | 5   | 6   | 7   | The two-tile row is right. The Now tile still carries the invite and trace mock (desktop and phone)                                                                              |
| Open source tile           | n/a | n/a | 8   | The only home of the figures now, and the dated captions make them read as data                                                                                                  |
| Selected work cards        | 6   | 7.5 | 7.5 | Cleaner list. The sticky overlap still shows Kuno's top 130px behind Tilleli (home-02)                                                                                           |
| Career path                | 6   | 7.5 | 7.5 | "3 ROLES" counts again. Dates are still mono uppercase                                                                                                                           |
| "What a feature stands on" | 5   | 6   | 6.5 | Smaller caption, less void. It is still two headings, "What a feature stands on." and "Your users never notice any of this.", and the green mono caption shouts over the heading |
| Testimonial                | 8   | 8.5 | 8.5 | Unchanged                                                                                                                                                                        |
| Background                 | 6   | 8.5 | 8.5 | Unchanged, good                                                                                                                                                                  |
| Contact                    | 7   | 7.5 | 7.5 | Hover-only hint is right. The pill and the outer card remain                                                                                                                     |
| Footer name                | 4   | 7.5 | 7.5 | Unchanged                                                                                                                                                                        |
| Nav dock                   | 7   | 7   | 7   | Both blue dots remain                                                                                                                                                            |
| Command palette            | 8   | 8   | 8   | Not re-checked; no change claimed                                                                                                                                                |
| Buttons                    | 6   | 6.5 | 6.5 | Pastel fill with dark text is kept on purpose. I accept the palette rationale, but the stills show no hover or press state                                                       |
| Work index                 | 6   | 7   | 8   | Counts gone. The filter row and the right-aligned caption still sit apart                                                                                                        |
| Project detail             | 6   | 7.5 | 8   | Pager and layer counts read as words now. Wisp sits on the sidebar divider over "Built with" (kuno-03)                                                                           |
| Story                      | 6   | 6.5 | 7   | The counter is gone, but "5 of 6 layers reached" replaced it. The header planes still glow. The end card says "11 projects"                                                      |
| Résumé                     | 7   | 7.5 | 7.5 | Slider remains                                                                                                                                                                   |
| Links                      | 7   | 7   | 7.5 | The pill counts are gone, but "10 more links · 4 above" brings the counting back                                                                                                 |
| Field notes                | 6   | 7   | 7   | Unchanged                                                                                                                                                                        |
| 404                        | 7   | 7   | 7   | Unchanged                                                                                                                                                                        |
| Wisp placement             | 7   | 8   | 7.5 | Mostly good. It sits on the project sidebar and on phone card corners (Now and Remote tiles)                                                                                     |
| Ambient motes              | 4   | 5   | 5   | Yellow motes still sit on copy, for example "handles both" in the OSS tile and the Migrations card                                                                               |
| Light theme                | 6   | 7   | 7   | Unchanged                                                                                                                                                                        |
| Phone layouts              | 6   | 6.5 | 7   | Fewer tiles. The pillars are still a 2-column grid of six, and the pill is huge                                                                                                  |
| Typography                 | 7   | 7.5 | 7.5 | Mono uppercase still sets role and date lines everywhere                                                                                                                         |

## Regressions and new problems

1. **Counting crept back** as "5 of 6 layers reached" (story), "10 more links · 4 above" (links), "3 ROLES" (path) and "11 PROJECTS" (story end). The same complaint has moved to new places.
2. **Wisp on content** in the project sidebar, the first such case on desktop since round 2.
3. The **mock UI in the Now tile** became more prominent once the tile lost its neighbours.

## What each item needs for 10

- **Hero/stack:** one 32px icon cluster for Pause and Pull apart. The trace crossfade should be sequential (out, then in), never overlapping. Let the headline break into 3 lines.
- **Bento:** Now holds the role, one line and the dates, with no mock. Keep Remote as is.
- **Work cards:** remove the sticky overlap at ≥1024px, or offset it so no previous card shows.
- **Career path:** drop "3 roles". Dates in Geist Sans 14px `--fg-muted`.
- **Pillars:** one heading. Fold "Your users never notice any of this. That's the point." into its subline, and put the status in a muted sans inside the product bar only.
- **Testimonial:** a 48px glyph at 40% opacity.
- **Contact:** no outer card. Set the email as a 22px text link plus a copy icon, or keep the pill at half its height in a secondary style.
- **Footer:** cut a third of the space above it.
- **Nav dock:** remove both dots.
- **Buttons:** show a visible hover (1px lift plus brightness), scale(.97) on press, and a 2px focus ring. Capture these in stills.
- **Work index:** align the caption with the filter row, or delete it.
- **Project detail:** keep Wisp out of the sidebar column.
- **Story:** flatten the header cards (or keep the planes and drop the fill, border and glow), replace "5 of 6 layers reached" with nothing, and remove "11 projects".
- **Résumé:** a static skills list.
- **Links:** delete "10 more links · 4 above".
- **Field notes / 404:** one fewer CTA.
- **Wisp:** clamp it outside every card and sidebar box, at least 24px away.
- **Motes:** only inside Wisp's halo.
- **Light theme:** borders at `rgba(0,0,0,.08)` and less glass wash.
- **Phone:** pillars as a single list. Wisp only at heading ends. The email as a link.
- **Typography:** mono only on section eyebrows.
