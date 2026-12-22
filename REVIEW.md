# Reviewing Portfolio changes

Merging to `main` applies D1 migrations and deploys to production, so review
each pull request as a release.

## Always Important

- A visitor can read drafts, private media or analytics, or can use the CMS
  without passing the owner check.
- Saved content, history or media can be lost or overwritten.
- A migration edits an applied file, or breaks the version still running while
  the new one deploys.
- A secret reaches the client bundle, a log or the repository.
- A model call can skip Wisp's budget, or a change can add a paid cost.
- A public page fails to render, or stays broken for returning visitors because
  of the service worker or a cache.

## Evidence

- A claim about behavior names the file and line, and the input that triggers
  the problem.
- Skip anything `bun run check:all` already catches.
- Check visual changes in light and dark, on a phone size, and with reduced
  motion.

## Nits

Style and naming are nits. Report five at most, and do not start another review
round for nits alone.
