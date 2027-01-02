# Seventh version

**Overall: Last 9.6, New 9.6.** Slightly cleaner, but not enough to move the score. Wording is unchanged and I saw no new layout.

| Row                        | Last | New |
| -------------------------- | ---- | --- |
| Hero                       | 9.2  | 9.2 |
| Selected work              | 9.0  | 9.0 |
| Quote                      | 8.7  | 8.7 |
| Career                     | 9.3  | 9.3 |
| "What a feature stands on" | 9.4  | 9.4 |
| About                      | 9.2  | 9.2 |
| Contact                    | 9.0  | 9.0 |
| Footer                     | 8.8  | 8.8 |
| /work                      | 9.2  | 9.2 |
| Project pages              | 9.5  | 9.5 |
| /story                     | 9.3  | 9.4 |
| /resume                    | 9.0  | 9.0 |
| /links                     | 8.8  | 8.8 |
| 404                        | 8.6  | 8.6 |
| Wisp                       | 9.3  | 9.3 |
| Phone                      | 9.3  | 9.3 |

## Open faults

1. Focus box around a story chapter: **fixed**. Opening /story#chapter-03 directly is clean at 1440x900.
2. Wisp over text on phones: **partly**. In my own jumps on /resume, /story and /work/kuno it stayed hidden, then appeared beside the text. On Kuno it settled just touching the end of "Pick a layer to see where it shows up below." The supplied phone captures still show it over the Kuno summary on /resume and a role title in home career.
3. Hero paragraph lists the layers: **not fixed**.
4. Full layer stack on Kuno: **not fixed**.
5. "Help" and "Helped" copy: **not fixed**, rightly left for the owner.

## Regressions

One small one. Pressing Wisp in the phone hero now opened its note upward, over the availability line and the top of the headline. Before, it covered part of the intro paragraph.

## What still costs points (0.4 in total)

**(a) Fixable now: 0.05**

- **0.03, Wisp, 390x844.** Test its whole body, with a margin of about 8 px, against text before showing it, and again after it settles. If it overlaps, keep it hidden.
- **0.02, Wisp's note, home hero, 390x844.** Place it below the buttons or in the gap above the tab bar, never over the headline or availability.

**(b) Taste: 0.1**

- **0.05, hero paragraph.** Name Kuno and the Expo module instead of the layers drawn beside it.
- **0.05, /work/kuno.** Use the small layer strip from Tilleli and Rizq.

**(c) Owner only: 0.25**

- **0.1, seniority.** Which "help" and "helped" lines the owner truly led.
- **0.1, real Kuno and Tilleli screens.**
- **0.05, one measured result and what the owner decides as lead.**

Leaving owner material out, the design alone stays at about 9.85. The next real gain is the owner's material, not another polish round.

# Eighth version, one change

**Overall: Last 9.6, New 9.6.** Better placement, but it exposed a phone fault I had missed. The two cancel out.

| Row  | Last | New |
| ---- | ---- | --- |
| Wisp | 9.3  | 9.3 |

No row moved.

## The fault: partly fixed

At 390x844 the words opened above the tab bar on home, /resume, /work/kuno, /story and /links, light and dark. The headline and availability stay readable. Typed questions and answers on /resume and /work/kuno stayed there too, and closing was clean.

One miss: on /links, after I quickly tapped Wisp twice more, it went back up to the heading and its greeting covered the intro.

## Regressions

- **Taps go through Wisp's words, 390x844.** The words now sit over controls. Tapping "type instead" on /links opened the Email link underneath; on home it pressed "Send a request".
- **No typing by touch that I could find.** The note offers it, but tapping the words or holding Wisp did not open a text field. A physical keyboard works. This may be older than this change.

1440x900: no change seen. The note still touches the headline's comma.

## What still costs points (0.4)

**(a) Fixable now: 0.05**

- **0.03, Wisp's words on phones.** Make the bubble catch taps, and make "type instead" a real button that opens the text field.
- **0.01, /links, 390x844.** Keep Wisp above the tab bar until the conversation ends.
- **0.01, Wisp resting against text on phones.** Not rechecked in full.

**(b) Taste: 0.1**

- **0.05, hero paragraph** repeats the layers beside it.
- **0.05, /work/kuno** keeps the full layer stack.

**(c) Owner only: 0.25**

- **0.1,** which "help" and "helped" lines the owner led.
- **0.1,** real Kuno and Tilleli screens.
- **0.05,** one measured result and what the owner decides as lead.
