#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const esbuild = require('esbuild');
const { minify } = require('terser');

const root = path.join(__dirname, '..');
const distDir = path.join(root, 'dist');

// The source is an ES module that imports page-flip. The dist files bundle it
// into one script that works with a plain <script> tag (window.ImageFlipbook),
// CommonJS (require) and AMD.
const footer = `
var ImageFlipbook = __ImageFlipbookModule.default;
if (typeof module === 'object' && module.exports) {
    module.exports = ImageFlipbook;
} else if (typeof define === 'function' && define.amd) {
    define(function () { return ImageFlipbook; });
} else if (typeof window !== 'undefined') {
    window.ImageFlipbook = ImageFlipbook;
}`;

// Returns the bundled and minified code without writing files (also used by the tests).
async function bundle() {
    const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
    const banner = `/*! ImageFlipbook v${pkg.version} | MIT | includes page-flip (MIT, Nodlik) */`;

    const result = await esbuild.build({
        entryPoints: [path.join(root, 'src', 'image-flipbook.js')],
        bundle: true,
        format: 'iife',
        globalName: '__ImageFlipbookModule',
        target: ['es2018'],
        keepNames: true,
        legalComments: 'none',
        banner: { js: banner },
        footer: { js: footer },
        write: false,
        logLevel: 'warning'
    });
    const bundled = result.outputFiles[0].text;

    const minified = await minify(bundled, {
        ecma: 2018,
        compress: true,
        mangle: true,
        keep_classnames: true,
        format: { comments: /^!/ }
    });

    return { bundled, minified: minified.code };
}

async function build() {
    if (!fs.existsSync(distDir)) fs.mkdirSync(distDir);
    const { bundled, minified } = await bundle();

    fs.writeFileSync(path.join(distDir, 'image-flipbook.js'), bundled);
    fs.writeFileSync(path.join(distDir, 'image-flipbook.min.js'), minified);

    console.log('✅ Build complete!');
    console.log(`📄 Bundled: ${Math.round(bundled.length / 1024)} KB`);
    console.log(`📦 Minified: ${Math.round(minified.length / 1024)} KB`);
    console.log(`📁 Files created in: ${distDir}`);
}

module.exports = { bundle };

if (require.main === module) {
    build().catch(err => {
        console.error('❌ Build failed:', err);
        process.exit(1);
    });
}
