## Scores

Design only. **Overall: Final 9.3, Last 9.4**

|                          | Final | Last |
| ------------------------ | ----- | ---- |
| Hero                     | 9.3   | 9.4  |
| Selected work            | 9.3   | 9.3  |
| Quote                    | 9.1   | 9.1  |
| Career                   | 8.8   | 8.8  |
| What a feature stands on | 9.2   | 9.3  |
| About                    | 8.8   | 8.8  |
| Contact                  | 9.0   | 9.0  |
| Footer                   | 9.0   | 9.0  |
| /work                    | 9.2   | 9.3  |
| Project pages            | 9.4   | 9.5  |
| /story                   | 9.2   | 9.2  |
| /resume                  | 8.8   | 8.8  |
| /links                   | 9.0   | 9.0  |
| 404                      | 8.7   | 8.7  |
| Wisp                     | 9.0   | 9.1  |
| Phone                    | 9.2   | 9.2  |

## Final faults

1. **Wisp's bubble covers content: not fixed.**
2. **Card transition text overlap: fixed.** One title, one set of facts.
3. **Wisp crosses the headline: fixed on desktop.** It now drops from the full stop to the stack. On phone it still brushes the comma.
4. **Short layer rows: mostly fixed.** 30px high at 1280x720, up from 27px, with a larger stack.
5. **Phone panel height: partly.** It stays open after the first pull, so later pulls move nothing. The first pull still adds 394px in one step.

## Remaining real defects

1. **Bubble. Home, 1440x900.** Pressing Wisp hides the "Interface" heading, then the bubble jumps above Wisp and touches "end,". Fix: place it left of Wisp, beside "layer.", and hold it there.
2. **Bubble. Home, 390x844.** It hides the first three intro lines. Fix: show it in the gap above the tab bar.
3. **Panel jump. Home, 390x844.** Fix: ease the first height change over about 300ms.
4. **Artwork over text. /work to Kuno, 1440x900.** The artwork briefly passes over the new description. Fix: fade the description in later. Minor.

## Regressions

None found. Keyboard, focus, Back, filters, demos, reduced motion and contrast in light and dark still hold. Wisp did not settle on visible text at the stops I tested.

Taste only: "From intern to lead" still runs opposite to its list, and the footer light still loops.

## What a 10 needs

Fixing the bubble would bring this to about 9.5. From the owner: real screenshots or short recordings of Kuno, Tilleli and Rizq, plus one measured result for each.
