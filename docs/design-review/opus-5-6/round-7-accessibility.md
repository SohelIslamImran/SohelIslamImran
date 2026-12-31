# Accessibility and robustness review

## 1. Scores

**Overall: 8.9 / 10**

- **Pages:** Home 9.1, Work 8.8, Kuno 9.0, Story 9.0, Résumé 8.3 (printed sheet 9.5), Links 8.9, Field notes 8.9, 404 9.2.
- **Home sections:** Hero 9.0, Selected work 9.3, Testimonial 9.4, Career 9.3, What a feature stands on 9.1, About 9.2, Contact 9.2, Footer 9.0.

No blockers. Contrast is computed from styles, so text over images or Wisp's glow is not covered. No real screen reader was used; names and structure come from the DOM and accessibility tree.

## 2. Findings, by impact

**1. Major. Résumé, phone: the two main actions break when text is enlarged.**
At 390px, "Copy email" touches its icon with 125% root text. At 150% the icon sits on top of the "C" and "Save as" splits into "Sav / e as". At 200% "Save as PDF" becomes a column of single letters and "Copy email" spills out of its pill. At 320px with normal text the icon already touches the label. Recruiters need these buttons.
_Fix:_ let the row wrap, give each button `flex: 1 1 max-content`, never break inside a label, and keep the icon in normal flow with a real gap.

**2. Minor. All pages, no JavaScript: controls that do nothing are still shown.**
Content survives very well, but dead controls remain: Copy email, Save as PDF and skills on the résumé; filters on Work and Links; copy buttons; the layer tabs and supports on Home; the 404 prompt.
_Fix:_ the site already hides some controls with `data-needs-script`. Apply it to the rest. Show the email as a plain `mailto:` link where the copy button is the only action.

**3. Minor. In-site navigation: a new page is not named for screen readers.**
After following Work or Story from the dock, focus correctly moves to `main`, but its name is "Main content" on almost every page. No live region changed when I went to Work.
_Fix:_ label `main` with the page's `h1`, or announce the new title politely. The project page already does this ("Kuno project").

**4. Minor. All pages, default motion: no visible way to still Wisp.**
Reduced motion is honoured, and the hero trace has a Pause button. Wisp keeps moving beside reading text, and Escape does not still it while it is idle. Motion that starts by itself and lasts beyond five seconds needs a stop (WCAG 2.2.2).
_Fix:_ keep Wisp as it is and add one "Motion: full / calm" row to the existing Appearance popover, using the reduced-motion behaviour.

**5. Minor. Landscape phone, 667x375: the dock costs too much.**
It stays over the bottom of the page while scrolling. On Home it covers the introduction, and the first buttons start at 425px, below the fold. Its visible labels disappear too.
_Fix:_ under about 430px tall, tuck the dock away on scroll down and return it on scroll up or focus. Trim the top spacing so "See the work" is visible.

**6. Minor. Work and Story, phone, 200% text: headlines break mid-word.**
"Shippe / d, maintai / ned" and "enginee / r."
_Fix:_ cap the display size by container width, for example `min(3rem, 13vw)`, so the longest word fits.

**7. Minor. Print, Work, Home and Field notes: page breaks are untidy.**
On Work, "Open source" and "Experiments" are stranded at the foot of a page with their cards on the next. Home ends with a page holding only "LinkedIn". Field notes prints a blank second page.
_Fix:_ add `break-after: avoid` to the section headers, keep the contact links together, and remove trailing space in print.

**8. Minor. Links, 320px: the email address wraps as "gmail.co / m".**
_Fix:_ insert a `<wbr>` before the `@`, or drop the type size slightly at this width.

**9. Taste. Résumé: four links are all called "Project".**
They are ambiguous in a screen reader's list of links. The home cards do this better.
_Fix:_ add the project or company name as hidden text.

## 3. What to keep

- **Contrast.** No real failure in readable text across 11 pages, light and dark.
- **Focus.** Every stop on the eight pages I walked has a visible ring, never hidden by a fixed bar. The skip link works.
- **Keyboard.** Arrow keys work in the layer tabs; Search and Appearance return focus on Escape; filters announce results.
- **Structure.** One `h1` per page, labelled regions, no duplicate ids, no missing `alt`.
- **Reflow.** No sideways page scrolling at 320px, with wide text spacing, or with 200% text.
- **Reduced motion and forced colours.** Both are properly designed, not just switched off.
- **The printed résumé.** One clean A4 sheet with written-out addresses.
- **Wisp's manners.** Once settled, it covered no text at any position sampled on Home. It is a named button, explains speech processing before listening, and offers typing.
- **The 404.** Clear wording and three ways out.

## 4. To reach 10

1. Make the résumé buttons survive larger text.
2. Hide or replace every script-only control when there is no JavaScript.
3. Name the new page after in-site navigation.
4. Add a calm motion choice to Appearance.
5. Get the dock out of the way on short landscape screens.
6. Stop mid-word breaks in large headlines and the email, and tidy the print breaks.
