# Seventh version

**New scores 9.7, unchanged from Last.** Wisp now rides the hero's first step, but its speech again covers a role title on phones.

## 1. Scores

| Row                        | Last    | New     |
| -------------------------- | ------- | ------- |
| **Overall**                | **9.7** | **9.7** |
| Hero                       | 9.5     | 9.6     |
| Selected work              | 9.5     | 9.5     |
| Quote                      | 9.3     | 9.3     |
| Career                     | 9.2     | 9.2     |
| "What a feature stands on" | 9.5     | 9.5     |
| About                      | 9.5     | 9.5     |
| Contact                    | 9.3     | 9.3     |
| Footer                     | 9.1     | 9.1     |
| /work                      | 9.4     | 9.4     |
| Project pages              | 9.6     | 9.6     |
| /story                     | 9.5     | 9.5     |
| /resume                    | 9.2     | 9.2     |
| /links                     | 9.2     | 9.2     |
| 404                        | 9.2     | 9.2     |
| Wisp                       | 9.5     | 9.5     |
| Phone                      | 9.5     | 9.4     |

I did not recheck /story closely.

## 2. Open faults

1. Wisp brushes words and edges: **partly.** At rest it now clears the "PostgreSQL" chip. While scrolling at 390x844, it covered "conversations" and "separate" in the Kuno paragraph on /resume, and one home career frame was cut at the right edge.
2. First step without Wisp: **fixed.** At 1440x900, Interface waits until Wisp lands, then both move on together.

## 3. Regressions

- **Speech over content.** Home career, 390x844: with Kuno near the top, pressing Wisp opens a wide bubble over "Lead Full Stack Engineer" and its date. Seen in two runs. Last opened beside Wisp in clear space.

I found none in dark at 1280x720 on home, /resume, Kuno or 404.

## 4. What still costs points (0.3)

**(a) Fixable now: 0.1**

- **0.05, opening position of speech.** Test the bubble against headings and body text before showing it. If no clear place exists, dock it just above the phone tab bar.
- **0.05, Wisp during scrolling.** Hide its body on the first scroll movement and show it only after the page has been still for about 300ms, in a tested clear place fully on screen.

**(b) Pure taste: 0.2**

- **0.1, hero stack.** I would draw it nearer 320px than 250px, with one changing trace line.
- **0.05, career heading.** I prefer "From intern to lead."
- **0.05, white closing cards.** /work and /resume endings look pale beside home, /story and Kuno.

**(c) Owner's material only: 0 on this design scale**

- Real Kuno, Tilleli and Rizq screens, a sharper portrait, and one true result per project.

Fixing (a) gives 9.8. The last 0.2 is preference.

# Eighth version, one change

**New scores 9.7, unchanged from Last.** The dock is a better idea and works on every page I tried. It removes the old fault but adds a small layout one.

| Row moved   | Last    | New     |
| ----------- | ------- | ------- |
| Phone       | 9.4     | 9.5     |
| Wisp        | 9.5     | 9.6     |
| **Overall** | **9.7** | **9.7** |

**Fault: fixed.** Wisp's words no longer open over the role being read. At 390x844 they sat above the tab bar on home, /resume, Kuno and /links, in light and dark. Asking stays there; closing returns Wisp to a clear place. I saw full answers only on Kuno; elsewhere the reply was still pending.

**Regressions**

- **Dock hits the tab bar.** Kuno, 390x844 light: with an answer and a hint showing, the question field overlaps the tab bar by about 8px.
- **Sliced text shows between bubbles.** /resume dark and Kuno light: half-lines of page text appear between the question and field.
- None at 1440x900: words stay clear of the headline, and the hero request resumes after closing.

**What still costs points (0.3)**

**(a) Fixable now: 0.1**

- **0.05, dock finish.** Anchor the field 8px above the tab bar and let taller answers grow upward. Put one soft page-colour fade behind the whole group. Show the hint only after the answer closes.
- **0.05, Wisp while scrolling.** Not changed or retested this round. Hide it on first movement; show it when the page is still.

**(b) Pure taste: 0.2**

- **0.1:** larger hero stack, one trace line.
- **0.05:** "From intern to lead." as the career heading.
- **0.05:** darker closing cards on /work and /resume.

**(c) Owner's material only: 0**

- Real product screens, sharper portrait, one true result per project.
