# Agent notes

## Cursor Cloud specific instructions

This repository is a **single static prototype** (`pdp.html`): vanilla HTML/CSS/JS for a Housing.com–style **SRP → PDP** flow (sort sheet, wishlist toggles, floor-plan tabs, scroll/sticky chrome). There is **no package manager, build step, test runner, or lint config** in the tree.

### Running locally

- **Minimum:** open `pdp.html` in a browser (`file://` works for this file).
- **Recommended for agents/CI-style checks:** serve the repo root and load `/pdp.html`, e.g. `python3 -m http.server 8765 --bind 127.0.0.1` from the repository root, then open `http://127.0.0.1:8765/pdp.html`.
- **External assets:** Google Fonts (Rubik) and Unsplash image URLs are referenced; the UI still loads if those requests fail (fallback fonts / broken images).

### Verifying core behavior without a GUI

Headless **Chromium/Chrome** is available in typical Linux cloud images at `/usr/bin/google-chrome-stable`. Automated checks can use **Puppeteer** (`puppeteer-core` pointed at that binary) from a scratch directory under `/tmp` so the repo stays free of `node_modules`. A minimal flow: load the page, assert `#srp-page` is active, click the first `.pcard`, assert `#pdp-page` becomes active (e.g. listing title in `.sth-name`).

### Lint / tests / build

There are **no** `package.json`, `Makefile`, or CI configs in this repository; nothing to run for lint, unit tests, or production build beyond opening or serving the static file.
