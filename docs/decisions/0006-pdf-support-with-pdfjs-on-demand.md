---
type: decision
project: image-flipbook
status: accepted
date: 2026-11-28
tags: [pdf, dependencies, architecture]
---
# 0006 PDF support with PDF.js, loaded on demand

## Context
People want to show multi-page PDFs without converting them to images first. Converting ahead of time (`pdftoppm`) works, but puts a build step on every user. Rendering PDFs needs a full PDF engine; Mozilla's PDF.js is the standard one and is large (~1 MB with its worker).

## Decision
- New option `pdf: 'file.pdf'`. Page count and page shape come from the file.
- **PDF.js loads only when a flipbook has a PDF**, with a dynamic `import()` of `pdf.min.mjs`, by default from jsDelivr pinned to `pdfjs-dist@6.5.438`. One load is shared by all flipbooks on the page. Users can host it themselves (`pdfjsSrc`, `pdfjsWorkerSrc`) or pass a module they already import (`pdfjsLib`). It is not an npm dependency and not bundled.
- Pages are drawn on demand: the current spread first, then neighbours (`-2…+5`), at the displayed width × device pixel ratio (capped at 2). Each page is drawn to a canvas and shown as a PNG `blob:` image, because page-flip clones turning pages and cloned canvases are blank. Pages more than ~6 spreads away are released; pages are redrawn larger after entering fullscreen.
- Errors (PDF.js or the file failing to load) are shown inside the book and reject `flipbook.ready`.
- Cleanup closes the PDF.js loading task (`destroy()` on the task; the document proxy has no `destroy` in 6.x).

## Alternatives considered
- **Bundle PDF.js:** every image-only user would download ~1 MB.
- **Make users load PDF.js themselves:** more setup and version mismatches; still possible via `pdfjsLib`.
- **Conversion script only:** no runtime cost, but not "drop in a PDF".

## Consequences
- Needs the library to stop injecting a CSP ([0003](0003-stop-injecting-page-security-policy.md)): PDF.js from a CDN, its `blob:` worker wrapper and `blob:` page images would all be blocked. `SECURITY.md` gives a tested policy.
- PDFs must be same-origin or served with CORS headers.
- Text selection, links in the PDF and password-protected PDFs aren't supported.
- External service: jsDelivr (see [api/pdfjs-cdn.md](../api/pdfjs-cdn.md)).
