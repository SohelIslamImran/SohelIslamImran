---
last_verified: 2026-12-16
---

# Native Apple apps, 2026

Three Swift and SwiftUI apps Sohel built in 2026. They show native-platform depth, reliability engineering, and privacy-first design outside his employer work. Present them as personal apps with dated releases, not as businesses with users.

## SDM

### Overview

A native download manager for iPhone, iPad, and Mac. It detects what a copied link points to, offers the versions found, and downloads over many connections at once.

### Technical details

- Transfer engine with up to 32 connections per file, adaptive to the server, with resume after pause, crash, reboot, or network change.
- Background continuation on iOS: remaining byte ranges move to the system downloader and are merged when the app wakes.
- HLS and DASH converted to MP4 without re-encoding through a remuxer written for the app.
- Private downloads in an authenticated vault; saved credentials in the Keychain; a loopback-only local API that requires a token.
- Transfer tests against a fault-injecting local server.
- Releases built, signed, and published by CI on every merge.
- Recognizes links to files, video pages, and podcasts; saves progress in crash-safe journals; refreshes expired links where it can (README).

### How it was built

The README says the features were built in parallel by several AI agents (Claude, Codex, Gemini) in separate worktrees, merged, then cross-reviewed. Say "built", not "wrote", for SDM's engine and remuxer.

### Role and evidence

Creator and maintainer. Repository created November 25, 2026; v1.0.11 released December 5, 2026. The repository was private on 2026-12-16 and Sohel said he would make it public. Confirm it is public before relying on the source link.

Source: [GitHub](https://github.com/SohelIslamImran/sdm).

## GPhotos

### Overview

A 6 MB native Mac app, with an iPhone and iPad companion, that backs up photos and videos to Google Photos and shows device and Google photos in one library. Do not describe its upload quality or how uploads count against Google storage on the site.

### Technical details

- Deletes nothing until Google Photos confirms the upload for the current account, and re-checks file contents before removing a local copy.
- On-device search, people, and memories; the credential stays in the Keychain; uploads go straight to Google with no intermediate server.
- Grid tested at 100,000 items: cells placed arithmetically, thumbnails loaded only for visible cells.
- Watches chosen folders and shows the Mac's photos and the Google library in one timeline (README).
- Resumes uploads after network drops with retry and backoff, and keeps renamed Live Photos paired by Apple's content identifier (README).
- Uses Google Photos' unofficial mobile interface. Not affiliated with Google. Always say so when describing it.

### Role and evidence

Creator and maintainer. Public repository created November 20, 2026; v1.1.1 released December 6, 2026. No license file was present on 2026-12-16. A private sibling repository, GPhotosSync, exists; do not describe its storage-policy approach publicly.

Source: [GitHub](https://github.com/SohelIslamImran/GPhotos).

## Rizq

### Overview

A private, offline-first personal finance app for iPhone with zakat calculated from the user's own records. A web prototype preceded the native app.

### Two builds

There are two native builds, and the shipping one is not decided (checked 2026-12-16). Public copy uses only the claims true in both.

- v1 (`main`): AES-GCM encrypted snapshot with the key in the Keychain; a six-part health score; gold, silver, or lower nisab; CloudKit backup; no affordability check.
- v2 (`reimagine` rewrite, unmerged): SQLite under iOS file protection; "No scores. Rizq doesn't grade you."; gold or silver nisab only ("lower" migrates to silver); a "Could I afford it?" check; optional encrypted private-iCloud sync; receipts read with Vision on the device.

### Technical details (true in both builds)

- Zakat worked out from what the user holds, with gold or silver nisab, a lunar year, and settings where scholars differ, framed as a calculator, not a ruling or fatwa.
- No backend; data encrypted on the device (AES-GCM in v1, iOS Data Protection in v2); optional Face ID lock, privacy screen, hide-amounts mode.
- Integer minor-unit money with currency-aware decimals.
- Cash-flow forecasts, widgets, App Intents and Siri, Spotlight, and on-device receipt scanning.

### Role and evidence

Creator. Built from December 2026 with AI coding agents under Sohel's direction; still in development on 2026-12-16. The repository is local and unpublished, so there is no public link. Call it "in development" until it ships.
