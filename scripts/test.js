#!/usr/bin/env node

// Checks the built files load and expose ImageFlipbook. No test framework needed.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');
const { bundle } = require('./build');

const root = path.join(__dirname, '..');
const read = rel => fs.readFileSync(path.join(root, rel), 'utf8');

const checks = [];
const check = (name, fn) => checks.push([name, fn]);

// Run a build file as a browser <script> would: no module, no define, a window global.
function loadAsBrowserScript(rel) {
    const window = {};
    vm.runInNewContext(read(rel), { window }, { filename: rel });
    return window.ImageFlipbook;
}

// ...and as CommonJS (the package's "main").
function loadAsCommonJS(rel) {
    const module = { exports: {} };
    vm.runInNewContext(read(rel), { module, exports: module.exports }, { filename: rel });
    return module.exports;
}

const METHODS = ['goToPage', 'nextPage', 'prevPage', 'loadPage', 'setPageMode',
    'toggleFullscreen', 'shareToTwitter', 'shareToReddit', 'destroy'];

for (const file of ['dist/image-flipbook.js', 'dist/image-flipbook.min.js']) {
    check(`${file} loads as a browser script`, () => {
        const ImageFlipbook = loadAsBrowserScript(file);
        assert.strictEqual(typeof ImageFlipbook, 'function', 'window.ImageFlipbook is not set');
        assert.strictEqual(ImageFlipbook.name, 'ImageFlipbook');
        for (const method of METHODS) {
            assert.strictEqual(typeof ImageFlipbook.prototype[method], 'function', `missing ${method}()`);
        }
    });

    check(`${file} loads as CommonJS`, () => {
        assert.strictEqual(typeof loadAsCommonJS(file), 'function');
    });

    check(`${file} keeps URL strings intact`, () => {
        const code = read(file);
        for (const url of ['https://twitter.com/intent/tweet', 'https://reddit.com/submit',
            'http://', 'https://cdn.jsdelivr.net/npm/pdfjs-dist@']) {
            assert.ok(code.includes(url), `"${url}" missing`);
        }
    });

    // Decision 0003: the library must not set the page's security policy.
    check(`${file} does not inject a Content Security Policy`, () => {
        assert.ok(!/Content-Security-Policy/i.test(read(file)), 'found Content-Security-Policy');
    });
}

check('page-flip is bundled into dist', () => {
    assert.ok(read('dist/image-flipbook.js').includes('stf__parent'), 'page-flip code not found');
});

// A second method with the same name silently replaces the first in a class.
check('no class method is defined twice', () => {
    const counts = {};
    for (const [, name] of read('src/image-flipbook.js').matchAll(/^    ([A-Za-z_$][\w$]*)\s*\([^)]*\)\s*\{/gm)) {
        counts[name] = (counts[name] || 0) + 1;
    }
    const dupes = Object.keys(counts).filter(name => counts[name] > 1);
    assert.deepStrictEqual(dupes, [], `defined more than once: ${dupes.join(', ')}`);
});

check('src version matches package.json', () => {
    const version = JSON.parse(read('package.json')).version;
    assert.ok(read('src/image-flipbook.js').includes(`@version ${version}`), `src header is not @version ${version}`);
});

check('dist is up to date with src (run npm run build)', async () => {
    const { bundled, minified } = await bundle();
    assert.ok(read('dist/image-flipbook.js') === bundled, 'dist/image-flipbook.js is out of date');
    assert.ok(read('dist/image-flipbook.min.js') === minified, 'dist/image-flipbook.min.js is out of date');
});

(async () => {
    let failures = 0;
    for (const [name, fn] of checks) {
        try {
            await fn();
            console.log(`✅ ${name}`);
        } catch (err) {
            failures++;
            console.error(`❌ ${name}\n   ${err.message}`);
        }
    }
    if (failures) {
        console.error(`\n${failures} check(s) failed`);
        process.exit(1);
    }
    console.log('\nAll checks passed');
})();
