---
name: verify
description: Check a Portfolio change by using the built site the way a visitor would. Use after changing pages, components, styles, routes, Wisp or the service worker, and before opening a pull request.
---

# Verify a change

Use the Bun release pinned in `.github/actions/bootstrap/action.yml`. A fresh
clone needs `bun ci` and `bun run playwright install --only-shell chromium`.
None of these steps needs `.dev.vars` or a visible browser.

## 1. Run the browser checks

```sh
PREVIEW_URL=http://127.0.0.1:4391 bash scripts/ci/production.sh --smoke
```

This builds the site, migrates the local D1, serves the build and checks the
main pages, offline mode and page weight. The preview's exit code 143 at the end
is the script stopping its own server. Judge the run by the script's exit code.

## 2. Use the part you changed

Start the build from step 1 in the background, and stop it when you finish:

```sh
bun run preview --host 127.0.0.1 --port 4392 --strictPort
```

Capture each changed page, then look at the images. The script uses Bun's web
view to take desktop and phone sizes in light and dark, and prints the status,
sideways overflow and console errors for each:

```sh
bun scripts/screenshot.ts http://127.0.0.1:4392/ /tmp/portfolio-shots
```

For anything a visitor clicks, types or drags, write a short `Bun.WebView`
script in a temporary folder, with the same `backend` as
`scripts/screenshot.ts`. It has `click`, `type`, `press`, `scroll` and
`evaluate`, and `cdp` for the rest. For Wisp, follow
`docs/wisp/validation.md`.

## 3. Try something that should fail

Pick the failure closest to the change. Examples: `/work/nope` returns 404, a
form rejects bad input, a CMS server function refuses a visitor who is not
signed in, the page still reads well with reduced motion.

## 4. Report

Write `report.md` next to the screenshots: what you ran, what you saw, what
failed as it should, and what you could not check. Show only the screenshots
that prove something, with relative paths such as
`![Phone, dark](./phone-dark.png)`.

Once the pull request exists and its latest commit is pushed, publish the
report to its Artifacts tab, with one `--attach` for each image or video:

```sh
cd /tmp/portfolio-shots
gh pr-artifact publish <pull-request-url> --name Verification --body-file report.md --attach ./phone-dark.png
```

- Always use the name `Verification`. Publishing again after a new commit
  updates the same report.
- This repository is public, so leave out secrets, drafts, private media and
  analytics.
- Do not commit screenshots or paste them into comments.
- If the command is missing, run `gh extension install github/gh-pr-artifact`.

Without a pull request, give the report in your reply. Delete the temporary
files when you finish.
