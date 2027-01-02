# Last three rounds with the apps' real screens: accessibility

## Ninth version

**Accessibility, round twelve**

**Overall: Last 9.8, New 9.8.** No WCAG A or AA failure found in what I tested.

| Page                      | Last      | New |
| ------------------------- | --------- | --- |
| /work/kuno                | 9.7       | 9.8 |
| /work/expo-in-app-updates | 9.8       | 9.7 |
| /work/sdm, /work/gphotos  | not rated | 9.7 |

**What works**

- **Tours:** arrow keys, Home, End and clicks work. Tabs are 44px high with clear focus. Only the shown screen is announced, with good alt text.
- **Quote:** marked up properly, with its source linked.
- **Download bars:** the numbers are real text and the bars are hidden from screen readers.
- Text contrast passes on all nine pages checked, light and dark. No sideways page scroll at 320px or with 200% text.
- **Keyboard page jump: fixed** at 390 and 640.

**Faults**

- **Download total, 390, text-only 200%:** "3,053,748" prints over its "2026" label.
- **Rizq and SDM tours, 1024 and 1440:** Tab skips the tour panel, though it is reachable at 390 and 768. The tabs are stacked, but not announced as vertical.
- **"Type instead", 390, by touch:** the text box opens without focus, so it needs a second tap. By keyboard it works.
- **Still open:** ask "Is he open to work?" at 390 and Wisp's reply covers "Availability".

**What still costs points**

**(a) Fixable now**

1. Contact reply (0.05): dock Wisp above the tab bar there too.
2. No "Hide Wisp" button (0.04): add one beside the close button.
3. Download total (0.03): let the year and number wrap onto two lines.
4. Tour panel (0.03): give it a real box instead of `display: contents` and announce it as vertical.
5. "Type instead" (0.02): focus the text box on tap.
6. At 320x640 (0.01), Wisp's reply covers the Kuno intro's last line and the role. Sit it lower.

**(b) Taste**

- Wisp moves constantly at rest without reduced motion (0.02).

**(c) Only the owner can supply**

- None.

**Not tested:** screen readers, phones, voice, Safari, Firefox.

## Tenth version

**Accessibility, round thirteen**

**Overall: Last 9.8, New 9.9.** No WCAG A or AA failure found in what I tested.

| Page                      | Last | New |
| ------------------------- | ---- | --- |
| /work/expo-in-app-updates | 9.7  | 9.9 |
| /work/rizq                | 9.7  | 9.9 |
| /work/sdm                 | 9.7  | 9.9 |

**Round-twelve faults**

- **Download total at 200% text: fixed.**
- **Tour panels: fixed.** Tab reaches them at 1440 and 390, and stacked tabs are announced as vertical.
- **"Type instead": works.** My round-twelve finding was likely a test error.
- **Contact reply: partly.** At 390, ask "Is he open to work?". The reply still hides part of the availability lines or the contact links. Its position varies between runs.
- **Kuno reply at 320x640: not fixed.**
- **"Hide Wisp" button: not added**, by the owner's rule.

**Regressions**

- **/work/gphotos, both sizes:** the Mac and iPhone tours are both named "Inside the app", and share tab names such as "One library".

Contrast, headings and names pass on 11 pages.

**Remaining points**

**(a) Fixable**

1. Contact reply (0.04): scroll until Availability and the links sit above it.
2. GPhotos (0.03): name the tours "On the Mac" and "On the iPhone".
3. Kuno reply at 320 (0.01): place it lower.

**(b) Taste**

- No visible way to hide Wisp (0.02).
- Wisp moves constantly at rest (0.02).

**(c) Owner only**

- None.

**Not tested:** screen readers, real phones, voice, Safari, Firefox.

## Eleventh version

**Accessibility, round fourteen**

**Overall: Last 9.9, New 9.9.** Slightly better, but it rounds to the same score.

- **GPhotos tour: confirmed.** One tour at each of five widths, switching at 640px. Keyboard use and alt text are right.
- **Contact answer: confirmed at 390.** The email and availability stayed clear in four repeat runs. An earlier run showed a blank screen after 7 seconds, which I could not reproduce.
- **"Show me" answers at 390:** no regression found for Kuno, Rizq or projects.
- **Card cross-fade:** not checked.

**Remaining points**

**Fixable**

- Contact answer briefly covers the mail, GitHub and LinkedIn links (0.02).
- At 320x640, Wisp's words cover page text, such as the /work filters (0.01).

**Taste**

- No visible way to hide Wisp (0.02).
- Wisp moves constantly at rest (0.02).

**Owner only**

- None.
