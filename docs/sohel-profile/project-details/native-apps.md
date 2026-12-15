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

### Role and evidence

Creator and maintainer. Repository created November 25, 2026; v1.0.11 released December 5, 2026. The repository was private on 2026-12-16 and Sohel said he would make it public. Confirm it is public before relying on the source link.

Source: [GitHub](https://github.com/SohelIslamImran/sdm).

## GPhotos

### Overview

A 6 MB native Mac app, with an iPhone and iPad companion, that backs up photos and videos to Google Photos in original quality and shows device and Google photos in one library.

### Technical details

- Deletes nothing until Google Photos confirms the upload for the current account, and re-checks file contents before removing a local copy.
- On-device search, people, and memories; the credential stays in the Keychain; uploads go straight to Google with no intermediate server.
- Grid tested at 100,000 items: cells placed arithmetically, thumbnails loaded only for visible cells.
- Uses Google Photos' unofficial mobile interface. Not affiliated with Google. Always say so when describing it.

### Role and evidence

Creator and maintainer. Public repository created November 20, 2026; v1.1.1 released December 6, 2026. No license file was present on 2026-12-16. A private sibling repository, GPhotosSync, exists; do not describe its storage-policy approach publicly.

Source: [GitHub](https://github.com/SohelIslamImran/GPhotos).

## Rizq

### Overview

A private, offline-first personal finance app for iPhone with zakat calculated from the user's own accounts and holdings. A web prototype preceded the native app.

### Technical details

- Zakat ledger with gold, silver, or lower nisab, lunar-year hawl, prepayment credit, per-item inclusion, and configurable methodology, framed as guidance, not a fatwa.
- Data encrypted on the device with AES-GCM; key in the Keychain; Face ID lock, privacy screen, hide-amounts mode; no backend.
- Integer minor-unit money with currency-aware decimals.
- Forecasting, affordability check, explainable health score, widgets, App Intents, Spotlight, on-device receipt scanning.

### Role and evidence

Creator. Built from December 2026 with AI coding agents under Sohel's direction; still in development on 2026-12-16. The repository is local and unpublished, so there is no public link. Call it "in development" until it ships.
