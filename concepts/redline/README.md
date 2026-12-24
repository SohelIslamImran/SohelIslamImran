# Redline

A portfolio concept in which typography and language are the only material: no 3D, no illustration, no imagery.

## The idea

Sohel's headline, "I follow product problems all the way through the stack", is treated as a sentence that has been under revision since 2020. Every career step is an edit to it, from "I have a phone, a question, and no map yet" to the current line. Visitors scrub through the revisions and watch the sentence edit itself with tracked changes: words are struck through in proofreader red, then the survivors close up and new words well up in their place.

Below it, the whole portfolio continues as one long annotated sentence. Its grammar is the structure and its punctuation is the navigation:

- **Revision scrubber.** Ten revisions, from June 2020 to an unwritten "next", drawn from the career story and experience. The page opens on the current headline; "Replay from 2020" rewinds and replays. The edit is a continuous timeline: dragging between two dots shows the red pen mid-stroke, the line closing up, and new words opening in, and dragging back undoes it exactly.
- **Blame.** Point at any word to see the revision that first wrote it, or turn on Blame to weigh every word by its age.
- **The stack as a staircase.** The capabilities clause descends one layer per line, from the screen to the release, each layer with the tools in brackets that open.
- **Every bracket opens.** Parentheses and company names expand in place and the sentence reflows around them, word by word.
- **Sidenotes.** Footnote numbers carry the evidence (dates, counts, a client's words) into the margin on wide screens and inline on phones.
- **The longest parenthesis.** "A wider view (…)" opens into the five-chapter origin story.
- **Punctuation rail.** The page's outline is the sentence's own marks: ⁁ : — ; , — , . Each one jumps to its clause.
- **Contact as the next revision.** The sentence ends with "I follow ___ all the way through the stack." Visitors type their problem as an insertion and press the full stop to send it. Their sentence becomes revision 10 in the hero scrubber.
- **Open all.** One control opens every bracket and note for readers who want the plain version.
- **Small discoveries.** "rolled back" rolls back on hover. The name in the corner turns into Bangla, the language Sohel's story was first published in. `?` lists the keys.

## Why it fits

The concept argues his positioning instead of stating it. The revisions show a self-taught career growing one layer at a time. The stack clause shows the principle that a rule shown in the interface is also enforced on the server. Blame and tracked changes are an engineer's own tools turned into storytelling.

## Build

Plain HTML, CSS and JavaScript modules, no framework or build step, about 70 KB of source before fonts. Newsreader (variable weight and optical size), IBM Plex Mono and a few Noto Serif Bengali glyphs for the name are self-hosted as subset woff2 files in `fonts/` (OFL), so the page needs no third-party requests. Everything degrades: the final sentence and the whole manuscript are in the HTML, reduced motion turns animation off, the scrubber is a keyboard slider, and brackets and notes are keyboard buttons.

Run it with any static server from this folder, for example `python3 -m http.server`.

## Critique

Two rounds of three independent reviewers each (art direction, UX and accessibility, motion and engineering; then an Awwwards-style juror, a hiring manager with an editor, and a QA and accessibility auditor), with a refinement pass after each. A third round of three critics asked for a performative edit (a nib travels to each word, draws a hand-wobbled strike, the line closes up and the new word types in), a one-time replay on the first visit, small revisions in the lead clauses below the fold, a proof line under the hero, a Blame ramp from ink to red, a docked rail on phones and 24 px targets; all of these are in. Their reports are kept with the project's media, outside the repository.
