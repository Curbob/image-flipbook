---
type: decision
project: image-flipbook
status: accepted
date: 2026-11-28
tags: [build, dependencies]
---
# 0005 Bundle page-flip into the dist files with esbuild

## Context
2.0 depends on page-flip ([0004](0004-page-curl-with-page-flip.md)). Many users load the library with one `<script>` tag from unpkg, and `dist/image-flipbook.min.js` is also the package `main` for CommonJS. Asking those users to add a second script, in the right order, for page-flip would be an easy way to break pages. The source also had to become an ES module to `import` page-flip.

## Decision
- `src/image-flipbook.js` is an ES module (`import { PageFlip } from 'page-flip'`, `export default ImageFlipbook`). `package.json` `module` still points at it, so bundler users get page-flip from npm like any dependency.
- `scripts/build.js` bundles it with **esbuild** (dev dependency) into an IIFE with page-flip included, plus a small footer that exposes `window.ImageFlipbook`, `module.exports` or AMD `define`. `keepNames` keeps `ImageFlipbook.name`.
- **terser** still minifies, so [0001](0001-minify-with-terser.md) stands; esbuild only bundles.
- PDF.js is **not** bundled; it loads on demand ([0006](0006-pdf-support-with-pdfjs-on-demand.md)).
- `npm test` rebuilds in memory and fails if the committed `dist/` differs, so a stale build can't be committed unnoticed.

## Alternatives considered
- **Rollup:** fine, but slower and more config for a single entry point.
- **Leave page-flip external for script-tag users:** smaller file, but a second script tag and an ordering trap.
- **Only esbuild (also minify):** would work; keeping terser avoids changing the minifier and its output at the same time.

## Consequences
- dist grew from ~31 KB to ~75 KB minified (~18 KB gzipped); page-flip is ~44 KB of that.
- The example and manual test pages load `dist/image-flipbook.js`, not `src/`, because browsers can't resolve the bare `page-flip` import.
- `npm install` must run before building (esbuild, terser).
