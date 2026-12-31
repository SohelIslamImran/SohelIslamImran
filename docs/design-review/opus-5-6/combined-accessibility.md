# Accessibility, round seven

**Overall: 9.1 / 10.** One AA contrast failure and two Level A gaps remain.

| Page                      | Score | Note                                            |
| ------------------------- | ----- | ----------------------------------------------- |
| /                         | 9.3   | Hero stack works by keyboard, with a real Pause |
| /work                     | 9.4   | Clear names, strong card focus                  |
| /work/kuno                | 8.5   | Highlights fade below AA                        |
| /work/tilleli             | 9.5   | Slider, steps and arrow keys work               |
| /work/rizq                | 9.5   | Clear states, verdict announced                 |
| /work/expo-in-app-updates | 8.8   | Phone demo cannot be paused                     |
| /story                    | 9.4   | Good headings and chapters                      |
| /resume                   | 9.3   | Year slider speaks useful values                |
| /links                    | 9.5   | Large rows, strong focus                        |

## Confirmed failures

1. **1.4.3 Contrast (AA). /work/kuno, "Which layers I worked on", both viewports.** Choose Data and the five unrelated highlights stay at `opacity-55` until you deselect it.
   - Light: body text 3.21:1 (19px desktop, 16px phone), layer names 2.92:1 (14px). Dark: layer names 4.48:1. Needed: 4.5:1.
   - Fix: remove the opacity in `StackAnatomy.tsx`, or dim only the dots. The dot, underline and shift already mark the match.

2. **2.2.2 Pause, Stop, Hide (A). /work/expo-in-app-updates, phone demo, both viewports.** It starts by itself on scroll and runs 6.7s on desktop, 6.6s on phone. The limit without a control is 5s. Replay only restarts it.
   - Fix: trim the holds in `UpdatePhone.tsx` to under 5s in total, or make Replay a Pause button while it runs.

3. **2.1.4 Character Key Shortcuts (A). Site-wide handler, confirmed on / and /work.** Pressing `/` opens Search, with no off switch or remapping found. Speech input can trigger it by accident.
   - Fix: keep only Ctrl/Cmd K, or add an off switch in Appearance.

## Lesser improvements

- **Wisp's off switch is hidden.** It keeps moving at rest. Holding it, or typing "hide", removes it, so this is not counted as a failure. Its label and controls never say so. Add a "Hide Wisp" button.
- **Hiding Wisp by keyboard drops focus to the body.** Move focus to the main content.
- **Wisp still moves slightly at rest under reduced motion.** Hold it still.
- **Wisp's reply covered part of Kuno's intro** at 1440. Escape clears it. Use the empty space on the right.
- **"What a feature stands on" announcements look fragile.** The live region switches on with the first press and reveals existing text. Write one short sentence into a permanent live region instead.
- **Text-only 200% at 390:** the résumé's skill hint is cut to "Point at or tap...", and Kuno's Admin and Member break mid-word. Let them wrap or stack.

## What passed

- Default text contrast on all nine pages, both sizes and themes.
- No sideways page scroll at 320px, 200% text or wider text spacing.
- Logical tab order, visible focus and a skip link first.
- One h1 per page; no unnamed controls, duplicate IDs or missing alt attributes.
- No target size failure. Rizq's 20px checkbox sits in a 44px label.
- All six demos work without dragging.
- Wisp's 13s hero run pauses and resumes and does not take focus. Runs you start are announced.
- With reduced motion, demos do not start by themselves.

## Not tested

- Real screen readers; I checked the accessibility tree and live region changes only.
- Wisp's microphone and voice.
- Safari, Firefox, real phones, forced colours and true browser zoom (320px and enlarged text stood in).
