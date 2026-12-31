# Seventh version

## Scores

Design only. **Overall: Last 9.6, New 9.6**

|                          | Last | New |
| ------------------------ | ---- | --- |
| Hero                     | 9.4  | 9.4 |
| Selected work            | 9.3  | 9.3 |
| Quote                    | 9.1  | 9.1 |
| Career                   | 9.0  | 9.0 |
| What a feature stands on | 9.4  | 9.4 |
| About                    | 9.3  | 9.3 |
| Contact                  | 9.0  | 9.0 |
| Footer                   | 9.1  | 9.1 |
| /work                    | 9.4  | 9.4 |
| Project pages            | 9.6  | 9.6 |
| /story                   | 9.2  | 9.2 |
| /resume                  | 9.0  | 9.0 |
| /links                   | 9.0  | 9.0 |
| 404                      | 8.9  | 8.9 |
| Wisp                     | 9.2  | 9.2 |
| Phone                    | 9.3  | 9.3 |

Comparing both screenshot sets, I saw only animation timing differences. The one design change I can confirm is the phone bubble's shape, which moves no score.

## Open faults

1. **Bubble on phone: partly.** It is now three lines instead of four, but still sits on the intro and hides its first three lines, in light and dark.
2. **Wisp crosses "end," when pressed, desktop: not fixed.** Same path at 1440x900 and 1280x720, just after load and while it rides the stack.
3. **Wisp crosses "to" on arrival, /links, 390x844: not fixed.**
4. **Artwork over the description in the card move: not fixed.** It still clips the last line for a moment.

## Regressions

None confirmed. Once, at 1440x900 in light, I pressed Wisp and no bubble showed four seconds later. Ten more presses, by key and mouse, all worked, so it may be a rare fault.

Keyboard, focus, Back, filters, demos, reduced motion and contrast still hold.

## What still costs points (0.4)

**(a) Fixable now: 0.14**

- **0.09, bubble, home, 390x844.** Its new shape, about 80px high, nearly fits the 64px band between "Email me" and "Send a request". Cut the text to two lines, or widen the band by 24px, and place it there.
- **0.03, Wisp's flight when pressed, home, desktop.** Go right first at the height of "layer.", then settle.
- **0.01, Wisp's arrival, /links, 390x844.** Go right before rising, as on home.
- **0.01, card move, /work to Kuno, 1440x900.** Start the description only when the artwork's top edge is below it.

**(b) Pure taste: 0.05**

- Tan, khaki and grey story colours look duller than the project colours.

**(c) Only the owner's material: 0.2**

- **0.15:** real screenshots or short recordings of Kuno, Tilleli and Rizq.
- **0.05:** one measured result for each.

With (a) done, about 9.75. The owner's material is now worth more than another design round.

# Eighth version, one change

## Scores

Design only. **Overall: Last 9.6, New 9.7** (rounded from 9.67)

|       | Last | New |
| ----- | ---- | --- |
| Wisp  | 9.2  | 9.3 |
| Phone | 9.3  | 9.4 |

No other row moved.

## The fault

**Fixed.** On phones, Wisp and its words now sit just above the tab bar. The home headline and intro stay readable while it asks and answers. The place was the same on home, /work, Kuno, /story and /links, scrolled or not, in light or dark.

## Regressions, all small, 390x844

- **After Escape:** Wisp stays low while it keeps focus. On /links it sat on a row's open arrow for 18 seconds, until I tapped elsewhere.
- **Home:** its words cover "Send a request" and "Pull apart". During an answer, slices of those labels show between the words and the text field.

Desktop at 1440x900 is unchanged.

## What still costs points (0.33)

**(a) Fixable now: 0.08**

- **0.02:** after closing, send Wisp to its normal resting place, even when focused.
- **0.01:** close the gap between words and field, or put one solid panel behind both.
- **0.03:** pressed on desktop home, Wisp still crosses "end,". Go right first at the height of "layer.".
- **0.01:** on arrival at /links on phone, it crosses "to". Go right before rising. Not retested this round.
- **0.01:** card move to Kuno, start the description once the artwork is below it. Not retested.

**(b) Pure taste: 0.05**

- Tan, khaki and grey story colours look duller than the project colours.

**(c) Only the owner's material: 0.2**

- **0.15:** real screenshots or recordings of Kuno, Tilleli and Rizq.
- **0.05:** one measured result for each.
