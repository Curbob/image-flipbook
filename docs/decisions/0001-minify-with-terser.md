---
type: decision
project: image-flipbook
status: accepted
date: 2026-11-28
tags: [architecture, build]
---
# 0001 Minify with terser instead of a regex minifier

## Context
`scripts/build.js` minified the source with regexes. Its "strip line comments" rule removed everything after `//` on a line, including inside strings such as `'https://'`. The resulting `dist/image-flipbook.min.js` was a syntax error, yet it is the package's `main` and the file the README's unpkg CDN link points to. Nobody noticed because the examples load `src/` directly and there was no test (`npm test` pointed at a missing file).

## Decision
- Minify with [terser](https://github.com/terser/terser) as a **dev dependency** (`compress`, `mangle`, `keep_classnames`). The library itself stays zero-dependency at runtime.
- Add `scripts/test.js` (no framework, uses Node's `vm`): loads `src/`, `dist/` and the minified file both as a browser script and as CommonJS, checks `ImageFlipbook` and its core methods are exposed, checks URL strings survive minification, and checks `dist/image-flipbook.js` matches `src/`.

## Alternatives considered
- **Fix the regexes:** a regex can't reliably tell a comment from `//` inside a string or template literal; this is exactly the bug class that broke it.
- **esbuild:** also fine and faster, but ships a platform-specific binary; terser is pure JS and minification is all we need.
- **Ship unminified only:** simplest, but breaks the documented `main` and CDN path.

## Consequences
- `npm install` is now needed before `npm run build`.
- Minified size is ~31 KB (most of it is the embedded CSS template string). Gzipped size matters more for users.
- The npm 1.2.0 release likely contains the broken min file; publishing a patch release (1.2.1) is the follow-up. `prepublishOnly` now runs build + test, so a broken min file can't be published again. Running `npm test` in CI is still open.
