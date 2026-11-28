#!/usr/bin/env node

// Checks the built files load and expose ImageFlipbook. No test framework needed.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const root = path.join(__dirname, '..');
const read = rel => fs.readFileSync(path.join(root, rel), 'utf8');

let failures = 0;
function check(name, fn) {
    try {
        fn();
        console.log(`✅ ${name}`);
    } catch (err) {
        failures++;
        console.error(`❌ ${name}\n   ${err.message}`);
    }
}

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

for (const file of ['src/image-flipbook.js', 'dist/image-flipbook.js', 'dist/image-flipbook.min.js']) {
    check(`${file} loads as a browser script`, () => {
        const ImageFlipbook = loadAsBrowserScript(file);
        assert.strictEqual(typeof ImageFlipbook, 'function', 'window.ImageFlipbook is not set');
        assert.strictEqual(ImageFlipbook.name, 'ImageFlipbook');
        for (const method of ['goToPage', 'nextPage', 'prevPage', 'loadPage']) {
            assert.strictEqual(typeof ImageFlipbook.prototype[method], 'function', `missing ${method}()`);
        }
    });

    check(`${file} loads as CommonJS`, () => {
        assert.strictEqual(typeof loadAsCommonJS(file), 'function');
    });
}

check('minified build keeps URL strings intact', () => {
    const min = read('dist/image-flipbook.min.js');
    for (const url of ['https://twitter.com/intent/tweet', 'https://reddit.com/submit', 'http://']) {
        assert.ok(min.includes(url), `"${url}" missing from minified output`);
    }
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

check('dist/image-flipbook.js matches src (run npm run build)', () => {
    assert.ok(read('dist/image-flipbook.js') === read('src/image-flipbook.js'), 'dist is out of date');
});

if (failures) {
    console.error(`\n${failures} check(s) failed`);
    process.exit(1);
}
console.log('\nAll checks passed');
