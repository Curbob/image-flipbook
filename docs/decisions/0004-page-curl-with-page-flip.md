---
type: decision
project: image-flipbook
status: accepted
date: 2026-11-28
tags: [architecture, dependencies, rendering]
---
# 0004 Realistic page-curl turns with the page-flip library

## Context
The goal for 2.0 is a viewer that looks and behaves like a book: pages meet at a spine with a crease, the front cover sits on the right, and pages turn with a paper-curl animation that can be switched off. PDFs should load directly too, in the same release ([0006](0006-pdf-support-with-pdfjs-on-demand.md)).

Today, every page is looked up synchronously in 8 places, and the drawing code is duplicated across normal view, native fullscreen and the mobile overlay, which is where the 1.3.x mobile fullscreen bugs came from. A realistic curl needs both sides of the turning page and the page underneath loaded before it animates, and a geometry and shadow renderer that is a project in itself.

The runtime zero-dependency rule (mentioned in [0001](0001-minify-with-terser.md)) is lifted: dependencies are fine when they earn their place.

## Decision
- Use **[page-flip](https://github.com/Nodlik/StPageFlip)** (StPageFlip, MIT, no dependencies, 44 KB, about 10 KB gzipped), pinned to exactly 2.0.7, for page layout and turning, in its HTML mode: each page is our own `<div>` with an `<img>`, so loading, the crease styling and the PDF source stay under our control. It is bundled into the dist files ([0005](0005-bundle-with-esbuild.md)).
- page-flip takes over spread layout, the curl animation with shadows, drag and swipe to turn, cover-on-the-right (`showCover`), and switching to single pages on narrow screens.
- ImageFlipbook keeps the public API, config, controls, chapters, keyboard, sharing and themes, and adds the spine crease and page-edge styling.
- `pageTurn: 'auto' | 'curl' | 'none'`. `'auto'` (default) curls unless the system asks for reduced motion; `'none'` jumps straight to the next spread and turns off page-flip's mouse handling (clicks and swipes are handled by us).
- **We decide one or two pages, not page-flip:** page-flip shows one page when its container is narrower than `2 × minWidth`, so we size the container to one or two page widths and set `minWidth` to match. Two pages need at least 600px.
- **Changing layout rebuilds the book:** page-flip has no API to change size or orientation settings, so switching 1/2 pages, entering or leaving fullscreen, or a real window-size change destroys and recreates the page-flip instance at the current page, re-using our page elements.

## Alternatives considered
- **Our own CSS 3D flip:** small and fully ours, but a stiff board-book turn, not paper.
- **Our own canvas/WebGL curl:** best control, but weeks of geometry work that page-flip already does.
- **turn.js:** needs jQuery; maintained forks are uneven.

## Consequences
- **Maintenance risk:** page-flip's last release was 2.0.7 in May 2022. Mitigations: pin the version, keep it behind a small adapter in our code, and fork or vendor it (MIT) if a fix is needed.
- One fixed page size per book; pages with a different shape are letterboxed inside it.
- Replaces most of the current viewer and all three fullscreen paths. Fullscreen becomes "make the book element fullscreen" instead of re-drawing pages.
- Breaking release (2.0.0) together with [0003](0003-stop-injecting-page-security-policy.md).
- page-flip clones the turning page in single-page mode, and a cloned `<canvas>` is blank, so PDF pages are shown as `<img>` elements with `blob:` URLs, never as canvases.
- Tested in a browser: the 68-page book from `pages/` and the PDF example in one- and two-page views, the curl (including mid-drag), keyboard, chapters, page input, the fullscreen overlay, two books on one page, page turning off, and phone width.
