# Manual test pages

Pages for checking the flipbook by hand in a browser: dual-page view, image fit options, mobile controls, and a long real-book test using `pages/`. They load the library from `../../src/` (one uses `../../dist/`), so serve the **repo root** and open them from there:

```bash
npm run dev
```

Then go to `http://localhost:<port>/tests/manual/<page>.html`.

Automated checks live in `scripts/test.js` (`npm test`).
