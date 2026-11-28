# ImageFlipbook

[![NPM Version](https://img.shields.io/npm/v/image-flipbook.svg)](https://www.npmjs.com/package/image-flipbook)
[![License](https://img.shields.io/npm/l/image-flipbook.svg)](https://github.com/curbob/image-flipbook/blob/main/LICENSE)
[![Size](https://img.shields.io/bundlephobia/minzip/image-flipbook.svg)](https://bundlephobia.com/result?p=image-flipbook)
[![Downloads](https://img.shields.io/npm/dm/image-flipbook.svg)](https://www.npmjs.com/package/image-flipbook)
[![GitHub Stars](https://img.shields.io/github/stars/curbob/image-flipbook.svg?style=social)](https://github.com/curbob/image-flipbook)

**Turn a set of images or a PDF into a book with realistic page-curl turns.**

Perfect for digital art books, comic readers, magazines, technical manuals, portfolios, and any content that reads best page by page.

## ✨ Features

- 📖 **Looks like a book** - Pages meet at a spine with a crease, the cover sits on the right, page shadows
- 🍃 **Realistic page curl** - Drag a corner, swipe, click or use the keyboard; can be switched off
- 📄 **PDF support** - Point it at a PDF; pages are drawn on demand with PDF.js
- 📦 **One script** - ~75 KB minified, ~18 KB gzipped, including [page-flip](https://github.com/Nodlik/StPageFlip)
- 📱 **Mobile support** - Touch and swipe, one page at a time on phones, fullscreen overlay fallback
- 🖼️ **Fullscreen** - The book grows to fill the screen, with side arrows
- 👆 **Touch-friendly controls** - 44px minimum touch targets, intuitive mobile navigation
- ⌨️ **Keyboard support** - Arrow keys, spacebar, F for fullscreen
- 🎨 **Customizable themes** - Built-in themes + full CSS customization
- 📖 **Chapter navigation** - Optional chapter markers for easy jumping
- 🌐 **Social sharing** - Built-in Twitter and Reddit sharing
- 📄 **Multiple image formats** - JPG, PNG, WebP, SVG support
- 🔧 **Flexible configuration** - File arrays or naming patterns

### 🔥 New in v2.0.0: A Real Book, and PDFs

- **🍃 Page curl** - Pages turn like paper (`pageTurn: 'curl'`), powered by [page-flip](https://github.com/Nodlik/StPageFlip). Turns off automatically when the reader's system asks for reduced motion
- **📖 Book look** - Spine crease, cover alone on the right, page-block shadow (`bookStyle: false` for a plain look)
- **📄 PDFs** - `pdf: 'book.pdf'`; page count and page size come from the file
- **🖥️ One fullscreen path** - Fullscreen enlarges the same book (no more separate fullscreen code)
- **⚠️ Upgrading from 1.x:**
  - The library **no longer adds a Content Security Policy** to your page. Set your own if you want one; see [SECURITY.md](SECURITY.md).
  - Pages are laid out by page-flip, so the page area's markup changed. `.page-display` and `.page-image` still exist; `.page-container`, `.single-page`, `.dual-page` and the `#mobile-fullscreen-overlay` element are gone.
  - Every book uses one page size (from the first page, or `pageSize`). Pages with a different shape are letterboxed.
  - Two-page view pairs pages like a printed book: cover alone on the right, then 2–3, 4–5, …
  - Phones (narrower than 600px for the book) always show one page at a time.

### 🔥 New in v1.3.0: Several Flipbooks per Page

- **📚 Multiple instances** - Put several flipbooks on one page; each one's buttons, chapters and share links control only that flipbook
- **⌨️ Keyboard follows you** - Arrow keys drive the flipbook you last clicked or tabbed into (the first one until then)
- **⚠️ Upgrading:** controls now use classes instead of IDs. If your CSS or scripts target `#prev-btn`, `#next-btn`, `#page-input`, `#page-display`, `#single-page-btn` or `#dual-page-btn`, switch to the same names as classes (`.prev-btn`, …)

### 🔥 New in v1.2.0: Mobile Enhancements

- **📱 Mobile Fullscreen Fallback** - Custom overlay when native fullscreen isn't available
- **🎮 Touch Navigation** - Circular ← → buttons in mobile fullscreen mode
- **👉 Swipe Gestures** - Swipe left/right to change pages
- **🎯 Tap to Advance** - Tap center area to go to next page
- **🍎 iOS Safari Support** - Enhanced compatibility with mobile browsers
- **♿ Accessibility** - 44px minimum touch targets for mobile accessibility

## 🚀 Quick Start

### NPM Installation

```bash
npm install image-flipbook
```

### CDN

```html
<script src="https://unpkg.com/image-flipbook@latest/dist/image-flipbook.min.js"></script>
```

Or with version pinning (recommended for production):

```html
<script src="https://unpkg.com/image-flipbook@2.0.0/dist/image-flipbook.min.js"></script>
```

### Basic Usage

```html
<!DOCTYPE html>
<html>
<head>
    <title>My Flipbook</title>
</head>
<body>
    <div id="my-flipbook"></div>
    
    <script src="image-flipbook.js"></script>
    <script>
        const flipbook = new ImageFlipbook({
            container: '#my-flipbook',
            title: 'My Image Collection',
            pages: [
                'images/page1.jpg',
                'images/page2.jpg',
                'images/page3.jpg'
            ]
        });
    </script>
</body>
</html>
```

## 📖 Examples

### Simple Gallery
```javascript
const gallery = new ImageFlipbook({
    container: '#gallery',
    title: 'Photo Gallery',
    pages: [
        'photos/sunset.jpg',
        'photos/mountains.jpg',
        'photos/ocean.jpg'
    ]
});
```

### Comic Book Reader
```javascript
const comic = new ImageFlipbook({
    container: '#comic-reader',
    title: 'Amazing Comics #1',
    pages: [
        'comic/cover.png',
        'comic/page-01.png',
        'comic/page-02.png',
        // ... more pages
    ],
    chapters: [
        { name: "Cover", page: 1, icon: "📖" },
        { name: "Chapter 1", page: 2, icon: "🦸" },
        { name: "Chapter 2", page: 15, icon: "💥" },
        { name: "Back Cover", page: 30, icon: "🔚" }
    ],
    theme: 'default'
});
```

### Medieval Manuscript
```javascript
const manuscript = new ImageFlipbook({
    container: '#manuscript',
    title: '✨ The Illuminated Codex ✨',
    pagePattern: 'manuscript/page-{##}.png', // Auto-generates page-01.png, page-02.png, etc.
    totalPages: 50,
    chapters: [
        { name: "Prologue", page: 1, icon: "📜" },
        { name: "Saints", page: 10, icon: "👑" },
        { name: "Protocols", page: 26, icon: "⚡" },
        { name: "Epilogue", page: 50, icon: "🔚" }
    ],
    theme: 'medieval',
    socialSharing: true
});
```

## ⚙️ Configuration Options

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `container` | string/Element | `'#flipbook-container'` | CSS selector or DOM element |
| `pages` | Array | `[]` | Array of image paths/URLs |
| `pagePattern` | string | `null` | Pattern like `'pages/page-{##}.png'` for auto-generation |
| `totalPages` | number | `pages.length` | Total pages (required with pagePattern) |
| `startPage` | number | `1` | Initial page to display |
| `title` | string | `'Image Flipbook'` | Flipbook title |
| `theme` | string | `'default'` | Theme: `'default'` or `'medieval'` |
| `chapters` | Array | `[]` | Chapter navigation buttons |
| `chapterStyle` | string | `'buttons'` | Chapter style (currently only buttons) |
| `chapterPosition` | string | `'bottom'` | Chapter position |
| `fullscreenEnabled` | boolean | `true` | Enable fullscreen viewing |
| `socialSharing` | boolean | `false` | Show social share buttons |
| `allowDualPage` | boolean | `true` | Offer the two-page view (with a 1 Page / 2 Pages toggle) |
| `imageFit` | string | `'contain'` | How images fill a page: `'contain'`, `'cover'` or `'fill'` |
| `pdf` | string | `null` | URL of a PDF to show instead of `pages`/`pagePattern` |
| `pageTurn` | string | `'auto'` | `'auto'` (curl unless the system asks for reduced motion), `'curl'`, or `'none'` |
| `flipDuration` | number | `800` | Page-turn animation length in ms |
| `bookStyle` | boolean | `true` | Spine crease and page shadow |
| `pageSize` | object | first page | `{ width, height }` to set the page shape yourself |
| `maxHeight` | number | 75% of window | Book height in px in normal view |
| `onPageChange` | function | `null` | Called as `onPageChange(pageNumber, flipbook)` after each turn |
| `pdfjsLib` | object | `null` | Your own PDF.js module (skips the CDN) |
| `pdfjsSrc` / `pdfjsWorkerSrc` | string | jsDelivr | Where to load PDF.js from |
| `enforceHTTPS` | boolean | `true` | Upgrade `http://` page URLs on HTTPS sites |
| `validateImageSources` / `allowedDomains` | boolean / Array | `false` / `[]` | Only allow page URLs from listed domains |
| `preventRightClick` | boolean | `false` | Block the context menu and dragging on pages |

### PDFs

```javascript
const book = new ImageFlipbook({
    container: '#book',
    title: 'My Magazine',
    pdf: 'magazine.pdf'
});

await book.ready; // optional: resolves when the first pages are on screen
```

- **PDF.js** (Mozilla) is loaded from jsDelivr the first time a flipbook gets a PDF, so image-only pages never download it. To host it yourself, set `pdfjsSrc` and `pdfjsWorkerSrc`, or pass `pdfjsLib` if you already import `pdfjs-dist`.
- Pages are drawn for the current spread and its neighbours, sharp for the screen's resolution. Pages far away are released to save memory.
- The PDF must come from your own site or from a server that sends CORS headers.
- Pages are shown as pictures: text can't be selected and links inside the PDF aren't clickable. Password-protected PDFs aren't supported.

### Chapter Configuration

```javascript
chapters: [
    {
        name: "Chapter Title",    // Display name
        page: 5,                  // Page number to jump to
        icon: "📖"               // Optional emoji/icon
    }
]
```

## 🎨 Themes

### Default Theme
Clean, modern design suitable for most use cases.

```javascript
theme: 'default'
```

### Medieval Theme
Rich, illuminated manuscript style with gold accents and dark backgrounds.

```javascript
theme: 'medieval'
```

### Custom CSS
Override any styles by targeting the CSS classes:

```css
.flipbook-wrapper[data-theme="custom"] {
    background: linear-gradient(45deg, #667eea, #764ba2);
}

.flipbook-wrapper[data-theme="custom"] .nav-button {
    background: #764ba2;
    border-radius: 20px;
}
```

Controls have these classes, scoped to each flipbook: `.prev-btn`, `.next-btn`, `.page-input`, `.page-display`, `.single-page-btn`, `.dual-page-btn`, `.chapter-btn`, `.share-twitter-btn`, `.share-reddit-btn`.

## ⌨️ Keyboard Controls

| Key | Action |
|-----|--------|
| `←` `↑` | Previous page |
| `→` `↓` `Space` | Next page |
| `Home` | First page |
| `End` | Last page |
| `F` | Toggle fullscreen |
| `Esc` | Close the fullscreen overlay |

With several flipbooks on a page, keys go to the one you last clicked or tabbed into.

## 🌐 Browser Support

- ✅ Chrome 60+
- ✅ Firefox 55+
- ✅ Safari 12+
- ✅ Edge 79+

**Fullscreen API requires HTTPS** in production.

## 📱 Mobile Support

Fully responsive with touch-friendly controls:
- Swipe or drag a page corner to turn
- One page at a time on narrow screens
- 44px minimum touch targets
- Fullscreen overlay when the browser has no Fullscreen API (e.g. iPhone)

## 🔧 Methods

```javascript
const flipbook = new ImageFlipbook(options);

// Navigation
flipbook.nextPage();
flipbook.prevPage();
flipbook.goToPage(pageNumber);  // turns with the curl animation
flipbook.loadPage(pageNumber);  // jumps without animation

// View
flipbook.setPageMode('single'); // or 'dual'
flipbook.toggleFullscreen();

// State
flipbook.currentPage;           // first page of the visible spread
flipbook.totalPages;
await flipbook.ready;           // resolves once pages are on screen

// Social
flipbook.shareToTwitter();
flipbook.shareToReddit();

// Remove the flipbook and its listeners
flipbook.destroy();
```

## 🎯 Use Cases

**Perfect for:**
- 📚 Digital art books and portfolios
- 📖 Comic and manga readers
- 📑 Technical documentation with diagrams
- 🎨 Photography galleries
- 📜 Historical document viewers
- 🖼️ Any image sequence that needs smooth navigation

**Why choose ImageFlipbook over PDF viewers?**
- Better performance for image-heavy content
- Pixel-perfect image quality
- Custom styling and branding
- Smooth fullscreen experience
- Mobile-optimized interface

## 🛠️ Development

```bash
# Clone the repository
git clone https://github.com/curbob/image-flipbook.git
cd image-flipbook

# Install dependencies (for building)
npm install

# Run examples locally
npm run dev

# Build distribution files
npm run build

# Check the built files load (also runs in CI and before npm publish)
npm test
```

## ❓ Troubleshooting

### Fullscreen not working
- **HTTPS required**: Fullscreen API requires HTTPS in production
- **Mobile Safari / embedded web views**: The flipbook uses its overlay automatically when real fullscreen is refused or doesn't start within a second

### PDF not loading
- **CORS**: The PDF must be on your site or on a server that allows cross-origin requests
- **Your Content Security Policy**: If your site sets one, allow the PDF.js script and worker (see [SECURITY.md](SECURITY.md)), or host PDF.js yourself with `pdfjsSrc`/`pdfjsWorkerSrc`
- **Error message in the book**: The message says whether PDF.js or the PDF itself failed to load

### Images not loading
- **Check file paths**: Ensure image paths are correct relative to your HTML file
- **CORS issues**: When loading from different domains, ensure proper CORS headers
- **File formats**: Supported: JPG, PNG, WebP, SVG

### Performance with many images
- **Image optimization**: Compress images appropriately for web
- **Progressive loading**: Consider lazy-loading for large collections
- **Image dimensions**: Consistent sizing improves performance

### Mobile display issues
- **Viewport meta tag**: Ensure `<meta name="viewport" content="width=device-width, initial-scale=1">` is present
- **Touch targets**: Library automatically uses 44px minimum touch targets

## 📄 License

MIT License - see [LICENSE](LICENSE) file for details.

## 🤝 Contributing

Contributions welcome! Please read our contributing guidelines and submit pull requests.

## 📧 Support

- 🐛 **Issues**: [GitHub Issues](https://github.com/curbob/image-flipbook/issues)
- 💬 **Discussions**: [GitHub Discussions](https://github.com/curbob/image-flipbook/discussions)
- 📖 **Documentation**: [Full Documentation](https://github.com/curbob/image-flipbook/wiki)

## ⭐ Show Your Support

If this library helped you, please give it a ⭐ on GitHub!

---

**Made with ❤️ by [Rich Curry (Curbob)](https://github.com/curbob)**