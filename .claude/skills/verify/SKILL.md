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

Capture each changed page at both sizes and in both themes, then look at the
images:

```sh
bun run playwright screenshot --color-scheme=dark --viewport-size=1280,800 --wait-for-timeout=2500 http://127.0.0.1:4392/ /tmp/portfolio-desktop.png
bun run playwright screenshot --color-scheme=light --viewport-size=390,844 --wait-for-timeout=2500 http://127.0.0.1:4392/ /tmp/portfolio-phone.png
```

For anything a visitor clicks, types or drags, drive it with a short Playwright
script in a temporary folder. For Wisp, follow `docs/wisp/validation.md`.

## 3. Try something that should fail

Pick the failure closest to the change. Examples: `/work/nope` returns 404, a
form rejects bad input, a CMS server function refuses a visitor who is not
signed in, the page still reads well with reduced motion.

## 4. Report

Say what you ran, what you saw and what you could not check, and attach the
screenshots. Delete the temporary files.
