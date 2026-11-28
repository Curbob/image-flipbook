---
type: project
project: image-flipbook
status: active
repo: https://github.com/Curbob/image-flipbook
tags: [project]
---
# ImageFlipbook

Zero-dependency vanilla JS library for paging through image sequences (single/dual page, fullscreen, mobile swipe). Published to npm as `image-flipbook`; landing page deployed to GitHub Pages.

**Stack:** single ES2018 class in `src/image-flipbook.js`, built to `dist/` by `scripts/build.js`. No runtime dependencies; dev dependencies only.

## Decisions
| # | Decision | Status |
|---|---|---|
| [0001](decisions/0001-minify-with-terser.md) | Minify with terser instead of a regex minifier | accepted |

## API notes
- No external services. Social sharing opens Twitter/Reddit intent URLs in a new window.
