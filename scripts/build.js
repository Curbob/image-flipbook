#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const { minify } = require('terser');

const srcDir = path.join(__dirname, '..', 'src');
const distDir = path.join(__dirname, '..', 'dist');

async function build() {
    if (!fs.existsSync(distDir)) {
        fs.mkdirSync(distDir);
    }

    const sourceFile = path.join(srcDir, 'image-flipbook.js');
    const sourceCode = fs.readFileSync(sourceFile, 'utf8');

    // terser parses the code, so strings like 'https://' are left intact.
    // keep_classnames keeps the ImageFlipbook name for stack traces and instanceof checks.
    const result = await minify(sourceCode, {
        ecma: 2018,
        compress: true,
        mangle: true,
        keep_classnames: true,
        format: { comments: /^!/ }
    });

    fs.writeFileSync(path.join(distDir, 'image-flipbook.min.js'), result.code);
    fs.writeFileSync(path.join(distDir, 'image-flipbook.js'), sourceCode);

    console.log('✅ Build complete!');
    console.log(`📄 Source: ${Math.round(sourceCode.length / 1024)} KB`);
    console.log(`📦 Minified: ${Math.round(result.code.length / 1024)} KB`);
    console.log(`📁 Files created in: ${distDir}`);
}

build().catch(err => {
    console.error('❌ Build failed:', err);
    process.exit(1);
});
