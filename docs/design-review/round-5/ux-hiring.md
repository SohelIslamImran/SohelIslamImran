# Round 5: UX + hiring manager review

## 1. Overall: 8.1 / 10 (R1 6.5, R3 7.5, R4 8.0)

Would I reach out now? Yes, and the site now reads as finished: the card dead band, the rolling numeral on the phone story bar and the Links counter line are gone, and the trace card crossfades without overlapping. The first screen still leads with the "secure at every layer" slogan and a six-layer diagram with its own eyebrow and two controls before it says "lead engineer on a B2B platform", so the hiring signal still lands late. This round fixed my R4 regressions but left two visible counters ("6 chapters" plus 00-05 on the Story hero, "5 roles · 3 companies" on the Résumé header), so the counter cleanup is still not done.

## 2. Ratings

| Item                        | R1  | R4  | R5  | Note                                                                                                                                                                                           |
| --------------------------- | --- | --- | --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Nav dock (desktop)          | 8   | 8   | 8   | Unchanged; progress hairline remains                                                                                                                                                           |
| Nav dock (phone)            | 7   | 7   | 7   | Still 6 tabs                                                                                                                                                                                   |
| Home hero copy              | 7   | 7   | 7   | Unchanged (CMS)                                                                                                                                                                                |
| Hero stack + trace card     | 5   | 6   | 6.5 | Crossfade is now sequential and clean in the still. Eyebrow, Pause, Pull apart and the log grid remain; card still cut by the 1440x900 fold                                                    |
| Hero CTAs                   | 7   | 8.5 | 8.5 | Good                                                                                                                                                                                           |
| Bento: Now card             | 7   | 7.5 | 7.5 | 4 bullets still repeat Path and Résumé                                                                                                                                                         |
| Bento: Remote map           | 6   | 7   | 7   | Lower third still empty                                                                                                                                                                        |
| Bento: expo-in-app-updates  | 8   | 8   | 8   | "79,185 · Oct 19-25, 2026" and "302 · Oct 27, 2026" (CMS)                                                                                                                                      |
| Work cards (home)           | 7   | 8   | 8.5 | Dead band closed: text block centered beside the art (Tilleli, Kuno, expo)                                                                                                                     |
| Career path                 | 7   | 8   | 8   | "N roles" gone. Side stack still there; Lead role not open by default                                                                                                                          |
| Feature pillars             | 4   | 6   | 6   | Unchanged (owner keeps it)                                                                                                                                                                     |
| Testimonial                 | 8   | 9   | 9   | Unchanged                                                                                                                                                                                      |
| Background                  | 6   | 6.5 | 6.5 | "2020 / 2026" pair still there                                                                                                                                                                 |
| Contact (home)              | 8   | 8.5 | 8.5 | Unchanged                                                                                                                                                                                      |
| Contact strip (other pages) | 6   | 6.5 | 6.5 | Still a different design with the layer stack                                                                                                                                                  |
| Footer                      | 6   | 7.5 | 7.5 | Unchanged                                                                                                                                                                                      |
| Command palette             | 8   | 8   | 8   | Unchanged                                                                                                                                                                                      |
| Buttons                     | 6   | 8   | 8   | Unchanged                                                                                                                                                                                      |
| Work index                  | 6   | 8   | 8   | Grid cards fine; heading still display size                                                                                                                                                    |
| Project detail (Kuno)       | 7   | 8.5 | 8.5 | Six identical "In the highlights" lines remain                                                                                                                                                 |
| Story                       | 7   | 7.5 | 8   | Rail and phone bar now dots, depth reads "Down to Release". But the hero still says "6 CHAPTERS" and the card stack behind the portrait shows 00-05; the depth list shows the numeral on hover |
| Résumé                      | 7   | 7.5 | 7.5 | Per-company "N roles ·" gone, but the header tile still says "Shipping since 2021 / 5 roles · 3 companies"; slider, chip counts and dated npm figures remain                                   |
| Links                       | 7   | 7.5 | 8   | "10 more links · 4 above" now screen-reader only. Clean                                                                                                                                        |
| Field notes                 | 3   | 5   | 5   | Still in nav (owner)                                                                                                                                                                           |
| 404                         | 7   | 7   | 7   | Unchanged                                                                                                                                                                                      |
| Phone layouts               | 6   | 7.5 | 7.5 | Story chapter headers carry a 5-item layer list under every title; heavy but not numeric                                                                                                       |
| Wisp                        | 7   | 8.5 | 8.5 | Unchanged, still charming                                                                                                                                                                      |

## 3. Regressions

None new. All four R4 regressions are resolved or reduced:

- Card dead band: fixed (`mt-auto` now only on compact cards).
- Hero crossfade overlap: fixed (exit 160-240 ms, enter delayed 150-170 ms).
- DepthRail `RollingNumber` and "x of 6 layers reached": both gone.
- Remote tile: unchanged, still partly empty.

Nit: "Down to Release" with Infrastructure greyed out implies a skipped layer; "Reached Release" is more accurate.

## 4. What each item below 10 needs

**CMS content (Sohel's edit)**

- Hero copy: role first ("Lead full-stack engineer at Kuno, a B2B learning platform. Remote since 2021..."), slogan second.
- expo-in-app-updates (home and Résumé): "79k npm downloads last week", "302 GitHub stars", no date ranges.
- Field notes: hide from nav until a post exists.

**Code inside the current direction**

- Story: drop "6 chapters ·" from the hero eyebrow, the 00-05 numerals on the stacked cards (`StoryOpening.tsx:120`) and the hover numeral in the depth list (`DepthRail.tsx:94`).
- Résumé: change the "Shipping since" tile detail from "5 roles · 3 companies" (`routes/resume.tsx:131`) to e.g. "Remote" or remove it; drop chip counts.
- Now card: one line instead of the 4 bullets.
- Remote tile: shorten or fill the lower third.
- Background: drop the 2020 / 2026 pair.
- Career path: drop the side stack; open the Lead role by default.
- Contact strip: use the home contact block on every page.
- Work index heading at about 60%; phone nav to 5 tabs; drop the nav hairline; drop the 404 mini terminal; "Copy email" first in the palette.
- Kuno layer map: the matching highlight's short title instead of six "In the highlights".
- Story phone chapter headers: show only the layers that chapter adds, not the whole list.

**Code that reverses an owner choice**

- Hero diagram: drop the "Stack trace · one request, six layers" eyebrow, Pause/Pull apart and the log grid, and bring the trace card above the fold.
- Feature pillars: six plain lines or off the home page.
- Résumé year slider: remove.
