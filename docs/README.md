---
type: project
project: image-flipbook
status: active
repo: https://github.com/Curbob/image-flipbook
tags: [project]
---
# ImageFlipbook

JS library that turns images or a PDF into a book with page-curl turns (single/dual page, fullscreen, mobile). Published to npm as `image-flipbook`; landing page deployed to GitHub Pages.

**Stack:** one ES module class in `src/image-flipbook.js` using [page-flip](https://github.com/Nodlik/StPageFlip) for layout and the page curl; bundled to `dist/` by esbuild and minified by terser (`scripts/build.js`). PDF.js loads on demand from a CDN for `pdf` books.

**CI:** `.github/workflows/test.yml` runs `npm test` on Node 22 and 24 for every PR and push to `main`, then rebuilds and fails if the committed `dist/` differs. `pages.yml` deploys the repo root to GitHub Pages on push to `main`. `prepublishOnly` also runs build + test before `npm publish`.

## Decisions
| # | Decision | Status |
|---|---|---|
| [0001](decisions/0001-minify-with-terser.md) | Minify with terser instead of a regex minifier | accepted |
| [0002](decisions/0002-scope-dom-to-each-instance.md) | Scope DOM lookups and keyboard to each flipbook instance | accepted |
| [0003](decisions/0003-stop-injecting-page-security-policy.md) | Stop injecting a page-wide Content Security Policy | accepted |
| [0004](decisions/0004-page-curl-with-page-flip.md) | Realistic page-curl turns with the page-flip library | accepted |
| [0005](decisions/0005-bundle-with-esbuild.md) | Bundle page-flip into the dist files with esbuild | accepted |
| [0006](decisions/0006-pdf-support-with-pdfjs-on-demand.md) | PDF support with PDF.js, loaded on demand | accepted |

## API notes
- [PDF.js from jsDelivr](api/pdfjs-cdn.md): loaded only for PDF books.
- Social sharing opens Twitter/Reddit intent URLs in a new window.
