---
type: decision
project: image-flipbook
status: accepted
date: 2026-11-28
tags: [architecture, dom]
---
# 0002 Scope DOM lookups and keyboard to each flipbook instance

## Context
Two flipbooks on one page didn't work. The library rendered controls with fixed IDs (`prev-btn`, `page-input`, `page-display`, …) and found them with `document.getElementById`, so the second instance wired itself to the first one's controls. Chapter and share buttons used inline `onclick="window.flipbook…"`, and `window.flipbook` is overwritten by each new instance, so every chapter/share button drove the last flipbook created. Every instance also listened to `keydown` on `document`, so one key press would move all flipbooks.

## Decision
- Render controls with **classes** instead of IDs and find them with `this.$(selector)`, a `querySelector` on the instance's own container.
- Wire chapter and share buttons with `addEventListener` (chapter target page in `data-page`), not inline `onclick`.
- Keep the mobile fullscreen overlay as `this._overlay` instead of looking it up by ID.
- **Keyboard drives one flipbook:** `ImageFlipbook.activeInstance`, which is the first instance created until the user clicks (`pointerdown`) or tabs (`focusin`) into another. A single-flipbook page behaves as before.
- Keep setting `window.flipbook = this` for pages that call it directly, but the library no longer depends on it.

## Alternatives considered
- **Unique IDs per instance (e.g. `prev-btn-1`):** works, but still page-global lookups and awkward for users' CSS; classes inside the container are simpler.
- **Keyboard only while the container has focus:** stricter, but a single flipbook would stop responding to arrow keys until clicked, which changes existing behavior.
- **Remove `window.flipbook`:** cleaner, but could break pages that call it.

## Consequences
- The control IDs are gone. Custom CSS targeting `#prev-btn`, `#page-input` etc. must use `.prev-btn`, `.page-input` etc. No docs or examples in the repo referenced them.
- `flipbook-styles` stays a single shared `<style>` element, which is correct for several instances.
- Native fullscreen and `handleFullscreenChange` still use document-level events; each instance just reloads its own page on exit, which is harmless.
