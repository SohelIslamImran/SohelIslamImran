# Round 19: UX + hiring manager review

## 1. Overall: 9.5 / 10 (R1 6.5, R3 7.5, R4 8.0, R5 8.1, R6 8.2, R7 8.4, R8 8.7, R9 8.8, R10 8.9, R11 8.9, R12 9.0, R13 9.1, R14 9.2, R15 9.2, R16 9.3, R17 9.3, R18 9.4)

Would I reach out? Yes. Both claims hold, and the first one matters more than it sounds. Wisp now rests right after the heading on most inner pages: 21 px after "Kuno" on the project page, after "lead engineer." on Story, after "still experimenting." on Work, after "ends here." on the 404, and after "Good places to start" on Links. In R18 it sat in the right margin over the Story card stack (`r18/desktop-dark-story-00` against `after/…-00`). Now every page opens the way the home page does on desktop, with the title ending in a living full stop. The idea finally reads as a system rather than one trick on the home page, and that kind of consistency is what I'd hire for. On phones the layer tabs no longer jump between columns: Right from Security stays on Security, and Left from the left column stays put. Three things keep this short of a higher score. On the phone home page Wisp is still off the full stop and up on the status line at 390 and 414 (dy −149 and −146), so the most-visited page on the most-used device still misses the brand moment the inner pages now get. The perch measures against the wrong line in two places: on Field notes Wisp sits 137 px past "the way.", level with "along", and the desktop Résumé still uses the margin rest. The R15–R18 content items (Kuno's highlight counts, October figures) have not moved.

Verified live (127.0.0.1:4392, Playwright with swiftshader, `/tmp/critic-ux/r19.mjs` modes `hero`, `pages`, `keys`):

- **Heading line-end perches across the site: mostly true.** Values are the gap from the end of the heading's last line, and the vertical offset of Wisp's centre from that line's centre, after 5 s.

  | Page        | 1440                       | 1280        | 390 phone        |
  | ----------- | -------------------------- | ----------- | ---------------- |
  | Kuno        | gap 21, dy 17              | 21, 14      | 19, −4           |
  | Work        | 21, 17                     | 21, 14      | 22, 1            |
  | Story       | 21, 17                     | 21, 14      | 19, −4           |
  | Links       | 21, −19                    | 21, −19     | not measured     |
  | Résumé      | margin rest (505 px off)   | margin rest | 19, −5 (perches) |
  | Field notes | **137 px past "the way."** | 127 px past | not measured     |

  The 404 (desktop still) perches after "ends here.". At 1440 the dy of 17 puts Wisp low on the line, where a full stop sits, which reads correctly in the stills. Field notes is wrong: Wisp lines up with the right edge of the longest line ("along"), not the end of the last line, so it floats in space (`after/desktop-dark-field-notes-00`). Once you scroll, desktop still falls back to the right margin rest, which is fine. On a 390 phone, after scrolling, it perches on the next heading on Kuno, Story and Résumé, a nice touch.

- **Home hero: unchanged.** 1024–1920: gap 21, dy −6 to 0 (good). 320: gap 29, dy 16 (good). 390: gap 58, dy −149. 414: gap 67, dy −146 (on the status line, `r19-hero390.jpg`). 768: gap 132, dy 31. 900: gap 169, dy −59. Phones and tablet widths still miss.
- **Phone tab sideways keys stop at the column edge: true.** At 320 and 390, Right from Security, Infrastructure and Release stays put. Left from Interface, API and Data stays put. Column moves still work: Interface→Right→Security→Down→Infrastructure→Left→API→Up→Interface. Down still carries on from Data into Security. Home and End work.
- **Content unchanged:** "In 2 highlights" and "In 1 highlight" on Kuno. "Oct 19–25, 2026" and "Oct 27, 2026" on home.
- **Stills, R18 against R19 (161 pairs):** the largest diffs (12k–18k px) are all at the Wisp positions on the first screen of the inner pages (links, notfound, work, story, kuno, phone resume and kuno). There are no layout changes.

## 2. Ratings

| Item                        | R1  | R18 | R19 | Note                                                                                                         |
| --------------------------- | --- | --- | --- | ------------------------------------------------------------------------------------------------------------ |
| Nav dock (desktop)          | 8   | 8   | 8   | Unchanged                                                                                                    |
| Nav dock (phone)            | 7   | 7   | 7   | Still 6 tabs                                                                                                 |
| Home hero copy              | 7   | 9.5 | 9.5 | Unchanged                                                                                                    |
| Hero stack + trace card     | 5   | 9.5 | 9.5 | The Right-from-Security quirk is fixed. Sideways keys stop at the column edge                                |
| Hero CTAs                   | 7   | 9   | 9   | Unchanged. Still 2 px under the fold at 1440×700 (not re-measured)                                           |
| Bento: Now card             | 7   | 8   | 8   | Bullets still repeat Path and Résumé                                                                         |
| Bento: Remote map           | 6   | 7.5 | 7.5 | Lower third still sparse                                                                                     |
| Bento: expo-in-app-updates  | 8   | 8   | 8   | October figures on Dec 27 (CMS)                                                                              |
| Work cards (home)           | 7   | 9   | 9   | Unchanged                                                                                                    |
| Career path                 | 7   | 9   | 9   | Not re-checked at 390/4800 (R18: Wisp over "running…")                                                       |
| Feature pillars             | 4   | 8   | 8   | Unchanged                                                                                                    |
| Testimonial                 | 8   | 9   | 9   | Unchanged                                                                                                    |
| Background                  | 6   | 6.5 | 6.5 | "2020 / 2026" pair still there                                                                               |
| Contact (home)              | 8   | 8.5 | 8.5 | Unchanged                                                                                                    |
| Contact strip (other pages) | 6   | 6.5 | 6.5 | Still a different design                                                                                     |
| Footer                      | 6   | 7.5 | 7.5 | Unchanged                                                                                                    |
| Command palette             | 8   | 8   | 8   | Unchanged                                                                                                    |
| Buttons                     | 6   | 8.5 | 8.5 | Unchanged                                                                                                    |
| Work index                  | 6   | 8.5 | 9   | Wisp ends "still experimenting." (+)                                                                         |
| Project detail (Kuno)       | 7   | 9   | 9   | "Kuno" plus Wisp reads as a full stop now (+). Held back by "In 2 highlights" / "In 1 highlight"             |
| Story                       | 7   | 8.5 | 9   | The headline gets its full stop. Before, Wisp sat over the card stack (+)                                    |
| Résumé                      | 7   | 8.5 | 8.5 | Phone perches. Desktop still uses the margin rest. Sidebar still busy                                        |
| Links                       | 7   | 8   | 8   | Perches after "Good places to start"                                                                         |
| Field notes                 | 3   | 5   | 5   | Perch misses: 137 px past "the way.", level with "along"                                                     |
| 404                         | 7   | 7   | 7.5 | "This trail ends here." plus Wisp works well (+)                                                             |
| Phone layouts               | 6   | 9   | 9   | Inner page perches good. Home full stop still lost at 390/414                                                |
| Wisp                        | 7   | 9.5 | 9.5 | Site-wide perch is a real step. Held at 9.5 by the phone home, tablet widths, Field notes and desktop Résumé |

## 3. Regressions

- None found. All still diffs are Wisp position. The tab grid's column moves and its Down-into-next-column behaviour are unchanged.
- New finding: on Field notes (desktop 1280/1440) the perch uses the right edge of the heading block, not the end of the last line. "Notes / from along / the way." has its widest line in the middle, so Wisp hangs about 130 px past "the way." Any multi-line heading whose last line is shorter than an earlier one will do the same. Story and 404 only work because their last line happens to be the longest or close to it. Check this.
- Desktop Résumé (1280/1440) does not perch at all: it stays at the right margin rest, 465–505 px from "Sohel Islam Imran". The claim says "across the site", so this is an exception.
- Not re-checked: reduced-motion, light theme beyond the stills, the edge peek at home 390/4800 and 320/1200, short-window CTA fold.

## 4. What still stands between this and a 10 (ranked)

1. **Wisp keeps the home full stop on phones and tablets** (design). It is now the only main page where Wisp misses its full stop on a phone. At 390/414 it still sits about 150 px up on the status line, and at 768/900 it is 130–170 px out in the gutter. Inner pages show the perch works at 390, so use the same rule for the home h1.
2. **Perch to the end of the last line, not the block's right edge** (design). Field notes is 137 px off. Use the last line box's right edge (Range client rects), as the measurement here does. Then make the desktop Résumé perch after the name too.
3. **Kuno API and Release rows** (content). Name the work instead of counting highlights, for example "API · Typed contracts, end-to-end tests" and "Release · CI checks, rollback path".
4. **expo-in-app-updates figures** (content). October figures on a late-December page. Use a rolling "last 7 days" figure or refresh on a schedule.
5. **Finish the peek rule** (design). In R18, home 390 at 4800 covered "running…" and home 320 at 1200 sat inside the stack-trace card. Peek from the edge when the rest point is over a card.
6. **Résumé sidebar** (design, owner choice). Collapse the slider and skill counts under the role list, and give "Shipping since 2021" a detail line.
7. **Now card overlap** (design + content). Cut the bullets to one line plus the demo.
8. **Very short windows** (design). 1440×700 puts the CTAs 2 px under the fold, and 1280×640 puts them below it.
9. **Hero chrome** (design). Drop the "Stack trace · one request, six layers" eyebrow and keep one control.
10. **Small items** (design, except where marked):
    - Empty band under the pillars at 768.
    - Use the home contact block on every page.
    - Phone nav down to 5 tabs.
    - Drop the progress hairline.
    - Background "2020 / 2026" pair.
    - 404 mini terminal.
    - "Copy email" first in the palette.
    - Remote tile's lower third.
    - Field notes still thin (content).
