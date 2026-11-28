---
type: api
project: image-flipbook
date: 2026-11-28
tags: [api, pdf, cdn]
---
# PDF.js from jsDelivr

## What it is
The flipbook loads Mozilla's PDF.js from the jsDelivr CDN the first time a flipbook is given a `pdf`. Nothing is requested for image-only books.

## Auth
None. Public CDN.

## Calls we make
| Call | Purpose | Notes |
|---|---|---|
| `GET https://cdn.jsdelivr.net/npm/pdfjs-dist@6.5.438/build/pdf.min.mjs` | PDF.js library, via dynamic `import()` | Option `pdfjsSrc` overrides |
| `GET https://cdn.jsdelivr.net/npm/pdfjs-dist@6.5.438/build/pdf.worker.min.mjs` | PDF.js worker; PDF.js wraps it in a `blob:` module worker because it's cross-origin | Option `pdfjsWorkerSrc` overrides |

The PDF itself is fetched by PDF.js from the URL in the `pdf` option (same origin or CORS-enabled).

## Limits and gotchas
- Version is pinned in `PDFJS_VERSION` in `src/image-flipbook.js`; bump it deliberately and re-test the PDF example.
- Sites with their own Content Security Policy must allow `cdn.jsdelivr.net` in `script-src`, and `blob:` in `worker-src` and `img-src` (see `SECURITY.md`).
- If jsDelivr is unreachable, the book shows "Could not load PDF.js from …" and `flipbook.ready` rejects.
