# Motion and interaction review (r7)

## 1. Scores

**Overall: 8.8 / 10**

- **Pages:** Home 8.7, /work 8.5, /work/kuno 8.9, /work/rizq 8.9, /work/tilleli 9.2, /story 9.0, /resume 8.6, /links 8.8, /field-notes 8.7, 404 9.2.
- **Home sections:** Hero and stack 8.4, Selected work 9.0, Quote 8.8, Career 8.8, What a feature stands on 9.2, Story teaser 8.6, Contact and footer 8.9.

Links, field notes, quote, career, story teaser and footer were judged mostly from stills.

## 2. Findings, by impact

**1. Major. Home hero, all viewports: the lit layer hides its own drawing.**
Send a request, or pick any layer below Interface. The active plane rises until it is tucked under the one above, and the gap opens below it. When API is lit, the clear drawing is Data's. By hit test at rest, 0 to 4% of the active drawing is uncovered for five of six layers, against 82 to 100% after Pull apart. Frames of the run show the same overlap.
Why it matters: the signature animation plays its best detail behind a nearly opaque card.
Fix: open the gap above the active plane. In `home.css`, give `[data-active]` `--up: -1` instead of `1`, then recheck the dot, wire and label spacing. Or fade the passed planes to about 25%.

**2. Major. /work, 1440x900: the filter appears to do nothing.**
The filter sits at y 777 and the first results heading at y 938, below the fold. Choosing Experiments slides the thumb and removes the sentence on the right; no results are in view. Phone works well.
Fix: set the headline on two lines at desktop width so the first row shows, and replace the vanishing sentence with "4 experiments". A real count is feedback, not a random number.

**3. Major. /resume: pinning a skill moves the page.**
At 390x844, tapping PostgreSQL shifts the chip 64px down, because skill rows are inserted into the roles above. Clear jumps it back. The hint box also empties, leaving a gap. On desktop the document grows by 64px for PostgreSQL and 161px for TypeScript, although hovering highlights the same roles with no movement.
Fix: put the matched skill on the role's existing title or date line, or reserve its space. Keep the hint box filled.

**4. Minor. Home hero, desktop: Wisp's speech covers the step it interrupts.**
Tapping Wisp at its resting place above the card opens a bubble over the progress rail, while the automatic run continues underneath.
Fix: open the bubble upward or to the left there, and hold the run while Wisp speaks.

**5. Minor. /work/kuno: switching role briefly contradicts itself.**
On Member, the first frame says "waiting" while the old "admin ✓, saved ✓, queued ✓" results are still fading. The departing row changes from "Invited" to "Sending…" as it collapses.
Fix: clear old results instantly, fade in only new ones, and keep the departing row's label.

**6. Minor. /work/rizq: the verdict arrives before the evidence.**
Removing Savings changes the headline to "Below the nisab" while the bar is still past the line. The copy asks people to watch it cross.
Fix: change the headline as the bar passes the marker, about 200ms later.

**7. Minor. Home hero: the Résumé link has no press response.**
The four buttons around it compress when pressed. Résumé, a key link for hiring managers, does nothing beyond its hover.
Fix: use the shared `pressable` style.

**8. Taste. /work/kuno: the invite starts before it is seen.**
It triggers 80px before entering the viewport, so a slow scroller can miss the typing. Tilleli waits until 120px inside, which is better. Use that inset for both.

## 3. What to keep

- **Wisp's manners.** It starts as the full stop, travels with purpose, then settles in margins or beside headings. In 12 settled phone positions on home and résumé, it covered no body text.
- **The hero's control logic.** The automatic run waits for quiet, pauses under the pointer, and offers Pause, Resume and Replay. Dragging springs back.
- **Pull apart.** Fast, legible and satisfying.
- **The support beam.** Lift, lean, crack, consequence: the best cause and effect on the site.
- **The Tilleli ticket.** It lifts when grabbed, follows the hand and settles on the nearest stop.
- **Kuno's refusal.** Red stops at the first check and the rest says "not run".
- **Page transitions.** The project poster grows into its page, the nav stays still, and Back restored scroll in all three cases tested.
- **The command palette.** Quick, quiet, and Escape clears before it closes.
- **Button feel.** Compression to 0.96 or 0.97 is enough; do not add more.
- **Reduced motion.** The stories still work, with short fades and no automatic run.

## 4. To reach 10

1. Show the active layer's drawing during the hero run.
2. Make the desktop work filter change something visible.
3. Pin résumé skills without moving the page.
4. Put results in the right order in the Kuno and Rizq demos.
5. Keep Wisp's bubble off the hero card, and give Résumé a press state.

No new animation is needed. The remaining work is making existing motion point at the right thing.
