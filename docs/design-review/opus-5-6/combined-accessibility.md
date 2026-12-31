# Seventh version

**Overall: Last 9.7, New 9.7.** Three small faults are fixed, but Wisp now covers more on phones. No WCAG A or AA failure found in what I could test.

| Page                      | Last | New |
| ------------------------- | ---- | --- |
| /                         | 9.7  | 9.7 |
| /work                     | 9.7  | 9.7 |
| /work/kuno                | 9.6  | 9.5 |
| /work/tilleli             | 9.6  | 9.6 |
| /work/rizq                | 9.6  | 9.6 |
| /work/expo-in-app-updates | 9.7  | 9.8 |
| /story                    | 9.7  | 9.8 |
| /resume                   | 9.6  | 9.7 |
| /links                    | 9.7  | 9.7 |

## Open faults

- **Wisp's words over the title at 390: not fixed, and worse.** Asking "What is Kuno?" on /work/kuno now hides the whole "Kuno" title and the first two lines of the intro. "All work" is clear once it replies. Still clear at 1280 and 1440 on that page.
- **No visible way to hide Wisp: partly.** Replies sometimes add "holding me down says goodbye". I missed that hint before, or it is new. There is still no button, and keyboard users cannot hold.
- **Focus after bringing Wisp back: fixed.** It lands on Wisp with a visible ring.
- **Email button at 320px: fixed.** The icon now clears the address by 6px.
- **Phone demo margin: fixed.** All movement ends at 4.73s on desktop and 4.71s on phone.

## Regressions

- Only the wider phone caption above.
- **Newly found, may be older:** ask "Is he open to work?" and Wisp scrolls to Contact, then covers "Availability: Open to new roles" at 390. At 1440 it covers the local time.

Text contrast passed on ten pages in both themes. No sideways page scroll at 1440, 1280, 390 or 320. Reduced motion is still at rest. The hero Pause and the "What a feature stands on" announcement still work.

## What still costs points

**(a) Fixable now**

1. Wisp's words on phones (0.15): dock the reply and text box just above the bottom navigation, as one block, instead of beside Wisp.
2. Wisp covering the answer it points to (0.07): scroll the target clear of the reply, or place the reply on the far side.
3. No "Hide Wisp" button (0.06): add one beside the close button in its controls.

**(b) Taste**

- Wisp moves constantly at rest without reduced motion (0.02).

**(c) Owner's material**

- None.

**Not tested:** real screen readers, voice and microphone, Safari, Firefox, real phones, forced colours.

# Eighth version, one change

**Overall: Last 9.7, New 9.8.** No WCAG A or AA failure found in what I tested.

| Page       | Last | New |
| ---------- | ---- | --- |
| /work/kuno | 9.5  | 9.7 |
| /work/rizq | 9.6  | 9.7 |

## The fault: mostly fixed

- At 390, Wisp's words sit just above the tab bar. The Kuno title, intro and "All work" stay clear, in the first reply and in the microphone question.
- Further down a page they cover a few lines of body text, which can be scrolled clear. Escape closes them and returns focus to Wisp.
- **Still open:** "Is he open to work?" goes to Contact, where the words sit mid-screen over "Availability: Open to new roles" and the time.

## Regression

- **The page jumps for keyboard users.** Tabbing from Send to "Talk to Wisp" scrolls the page by 384 to 410px at 390 and 640 wide (640 matches a 1280 window at 200% zoom). It did so on both pages checked. At 1440 it does not move.

No regression seen at 1440 on /work/kuno or home.

## What still costs points

**(a) Fixable now**

1. Page jump (0.06): stop the hidden controls from triggering a scroll on focus. Focus them with `preventScroll`, or give them no scroll margin.
2. Contact reply (0.06): dock Wisp above the tab bar there too.
3. No "Hide Wisp" button (0.05): add one beside the close button.
4. At 320x640 (0.01) the reply covers the intro's last line and the role. Let it sit lower, beside Wisp.

**(b) Taste**

- Wisp moves constantly at rest without reduced motion (0.02).

**(c) Owner's material**

- None.

**Not tested:** real phones and on-screen keyboards, real screen readers, voice, Safari, Firefox.
