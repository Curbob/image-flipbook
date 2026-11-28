---
type: decision
project: image-flipbook
status: accepted
date: 2026-11-28
tags: [security, architecture]
---
# 0003 Stop injecting a page-wide Content Security Policy

## Context
On startup, `setupSecurity()` calls `addCSPMeta()`, which adds a `<meta http-equiv="Content-Security-Policy">` to the host page if it has none: `default-src 'self'; img-src 'self' data: https:; script-src 'self' 'unsafe-inline'; …`. That policy applies to the **whole site**, not just the flipbook. It blocks scripts from other origins, `blob:` images, web workers, and any `connect-src` other than the site itself: external connections such as a CDN, analytics, an API, or PDF.js and its worker (planned, see [0004](0004-page-curl-with-page-flip.md)). A library shouldn't decide a site's security policy, and a meta CSP added after the page loads can only be tightened later, never loosened.

## Decision
- The flipbook **no longer adds a Content Security Policy**. `addCSPMeta()` is removed from startup.
- Sites that want one set it themselves, with an HTTP header or a `<meta>` in their HTML. `SECURITY.md` will give a recommended policy, including what the flipbook (and, if used, PDF.js) needs.
- The opt-in features stay as they are: `enforceHTTPS`, `validateImageSources`/`allowedDomains`, `preventRightClick`.

## Alternatives considered
- **Keep it, but widen the policy for PDF.js and CDNs:** still overrides the site's own choices, and the "right" list differs for every site.
- **Make it opt-in (`injectCSP: true`):** possible, but a meta CSP added by script is weak protection and mostly causes surprises. Documenting a policy is clearer.

## Consequences
- Breaking change for anyone relying on the injected policy; part of the 2.0.0 release and its notes.
- `addReferrerPolicy()` also sets a page-wide `<meta name="referrer">`. It's less harmful (it doesn't block anything) but is the same kind of overreach. Revisit in the same release.
