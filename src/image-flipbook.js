/**
 * ImageFlipbook - turn images or a PDF into a book with realistic page turns
 *
 * @version 2.0.0
 * @author Rich Curry (Curbob)
 * @license MIT
 */

import { PageFlip } from 'page-flip';

// PDF.js is only downloaded when a flipbook is given a PDF.
const PDFJS_VERSION = '6.5.438';
const PDFJS_CDN = `https://cdn.jsdelivr.net/npm/pdfjs-dist@${PDFJS_VERSION}/build`;

// One PDF.js load shared by every flipbook on the page.
let pdfjsPromise = null;

class ImageFlipbook {
    constructor(options = {}) {
        this.config = {
            container: '#flipbook-container',
            pages: [],
            pagePattern: null,
            totalPages: null,
            pdf: null,                    // URL of a PDF to show instead of images
            startPage: 1,
            title: 'Image Flipbook',
            theme: 'default',
            chapters: [],
            chapterStyle: 'buttons',
            chapterPosition: 'bottom',
            fullscreenEnabled: true,
            socialSharing: false,
            allowDualPage: true,
            imageFit: 'contain',          // contain, cover, fill

            // Book look and page turning
            pageTurn: 'auto',             // 'auto' (curl unless reduced motion), 'curl', 'none'
            flipDuration: 800,            // ms
            bookStyle: true,              // spine crease and page shadow
            pageSize: null,               // { width, height }; default: size of the first page
            maxHeight: null,              // px for the book in normal view; default: 75% of the window
            onPageChange: null,           // function (pageNumber, flipbook)

            // PDF.js (only used with `pdf`)
            pdfjsLib: null,               // pass your own pdfjs module to skip the CDN
            pdfjsSrc: `${PDFJS_CDN}/pdf.min.mjs`,
            pdfjsWorkerSrc: `${PDFJS_CDN}/pdf.worker.min.mjs`,

            // Security options
            enforceHTTPS: true,           // upgrade http:// page URLs on https sites
            preventRightClick: false,     // block the context menu and dragging on pages
            validateImageSources: false,  // only allow URLs that start with allowedDomains
            allowedDomains: [],

            ...options
        };
        // Older option name
        if (options.currentPage && !options.startPage) this.config.startPage = options.currentPage;

        this.currentPage = this.config.startPage || 1;
        this.totalPages = this.config.totalPages || this.config.pages.length;
        this.container = null;
        this.pageMode = this.loadPageMode();

        this._flip = null;
        this._pages = [];          // { el, img, loaded, renderedWidth, url }
        this._pageRatio = 3 / 4;   // width / height
        this._layout = null;
        this._pdf = null;
        this._pdfTask = null;
        this._renderQueue = null;
        this._fallbackFullscreen = false;
        this._listeners = [];

        this.init();
    }

    // ---------------------------------------------------------------- setup

    init() {
        this.container = typeof this.config.container === 'string'
            ? document.querySelector(this.config.container)
            : this.config.container;

        if (!this.container) {
            throw new Error(`Container not found: ${this.config.container}`);
        }

        this.render();
        this.bindEvents();
        this.setupSecurity();

        // Resolves once the first spread is on screen (or rejects if pages can't load).
        this.ready = this._prepare().catch(err => {
            this._showMessage(err.message || String(err), true);
            throw err;
        });
        // Avoid "unhandled rejection" noise when nobody awaits `ready`.
        this.ready.catch(() => {});
    }

    async _prepare() {
        if (this.config.pdf) {
            await this._openPdf();
        } else if (!this.config.pages.length && !this.config.pagePattern) {
            throw new Error('No pages, pagePattern or pdf specified');
        }

        this.totalPages = Math.max(1, this.totalPages);
        this.currentPage = Math.min(Math.max(1, this.currentPage), this.totalPages);
        this._updateTotals();

        await this._measurePageSize();
        this._createPageElements();
        this._buildBook();
    }

    // Find an element inside this flipbook only, so several flipbooks can share a page.
    $(selector) {
        return this.container.querySelector(selector);
    }

    _on(target, type, handler, options) {
        target.addEventListener(type, handler, options);
        this._listeners.push([target, type, handler, options]);
    }

    render() {
        const fullscreenBtn = this.config.fullscreenEnabled
            ? '<button class="fullscreen-btn" type="button" title="Fullscreen (F)">⛶ Full</button>'
            : '';

        this.container.innerHTML = `
            <div class="flipbook-wrapper${this.config.bookStyle ? '' : ' fb-plain'}" data-theme="${this.config.theme}">
                <div class="flipbook-header">
                    <h1 class="flipbook-title">${this.config.title}</h1>
                </div>

                <div class="flipbook-viewer">
                    <div class="page-display">
                        <div class="book-holder"></div>
                        <div class="book-message">Loading…</div>
                    </div>
                    <button class="fb-edge-btn fb-edge-prev" type="button" aria-label="Previous page">‹</button>
                    <button class="fb-edge-btn fb-edge-next" type="button" aria-label="Next page">›</button>
                    ${fullscreenBtn}
                </div>

                <div class="flipbook-controls">
                    <div class="nav-controls">
                        <button class="nav-button prev-btn" type="button">← Prev</button>

                        <span class="page-info">
                            Page <input type="number" class="page-input" min="1" max="${this.totalPages || 1}" value="${this.currentPage}">
                            of <span class="page-total">${this.config.pdf ? '…' : this.totalPages}</span>
                        </span>

                        <button class="nav-button next-btn" type="button">Next →</button>

                        ${this.config.allowDualPage ? `
                        <div class="page-mode-toggle" title="Choose your reading view">
                            <span class="toggle-label">View:</span>
                            <button class="toggle-btn single-page-btn ${this.pageMode === 'single' ? 'active' : ''}" type="button">1 Page</button>
                            <button class="toggle-btn dual-page-btn ${this.pageMode === 'dual' ? 'active' : ''}" type="button">2 Pages</button>
                        </div>
                        ` : ''}
                    </div>

                    ${this.renderChapters()}
                    ${this.renderSocialButtons()}
                </div>
            </div>
        `;

        this.injectCSS();
    }

    renderChapters() {
        if (!this.config.chapters.length) return '';

        const chapters = this.config.chapters.map(chapter =>
            `<button class="nav-button chapter-btn" type="button" data-page="${chapter.page}">
                ${chapter.icon || ''} ${chapter.name}
            </button>`
        ).join('');

        return `<div class="chapter-nav" style="margin-top: 10px;">${chapters}</div>`;
    }

    renderSocialButtons() {
        if (!this.config.socialSharing) return '';

        return `
            <div class="social-buttons" style="margin-top: 10px;">
                <button class="social-btn share-twitter-btn" type="button">Share 🐦</button>
                <button class="social-btn share-reddit-btn" type="button">Reddit 🔗</button>
            </div>
        `;
    }

    _showMessage(text, isError = false) {
        const msg = this.$('.book-message');
        if (!msg) return;
        msg.textContent = text;
        msg.classList.toggle('error', isError);
        msg.hidden = !text;
    }

    _updateTotals() {
        const total = this.$('.page-total');
        if (total) total.textContent = this.totalPages;
        const input = this.$('.page-input');
        if (input) input.max = this.totalPages;
    }

    // ---------------------------------------------------------------- page sources

    getPagePath(pageNum) {
        let path;
        if (this.config.pages.length > 0) {
            path = this.config.pages[pageNum - 1];
        } else if (this.config.pagePattern) {
            const pageStr = pageNum.toString().padStart(2, '0');
            path = this.config.pagePattern.replace('{##}', pageStr);
        } else {
            throw new Error('No pages or pagePattern specified');
        }
        return this.validateAndSecurePath(path);
    }

    async _measurePageSize() {
        const size = this.config.pageSize;
        if (size && size.width > 0 && size.height > 0) {
            this._pageRatio = size.width / size.height;
            return;
        }

        if (this._pdf) {
            const page = await this._pdf.getPage(1);
            const vp = page.getViewport({ scale: 1 });
            this._pageRatio = vp.width / vp.height;
            return;
        }

        // Images: use the first page's shape. Pages with another shape are letterboxed.
        const img = new Image();
        await new Promise(resolve => {
            img.onload = img.onerror = resolve;
            img.src = this.getPagePath(1);
        });
        if (img.naturalWidth && img.naturalHeight) {
            this._pageRatio = img.naturalWidth / img.naturalHeight;
        }
    }

    _createPageElements() {
        this._pages = [];
        for (let i = 0; i < this.totalPages; i++) {
            const el = document.createElement('div');
            el.className = 'fb-page is-loading';
            el.dataset.page = String(i + 1);

            const img = document.createElement('img');
            img.className = 'page-image';
            img.alt = `Page ${i + 1}`;
            img.draggable = false;
            img.style.objectFit = this.config.imageFit;
            el.appendChild(img);

            this._pages.push({ el, img, loaded: false, renderedWidth: 0, url: null });
        }
    }

    // Load (images) or draw (PDF) the pages around the current spread.
    _loadNearby() {
        const idx = this.currentPage - 1;
        const order = [0, 1, 2, 3, -1, -2, 4, 5];
        const wanted = order.map(d => idx + d).filter(i => i >= 0 && i < this.totalPages);

        if (this._pdf) {
            this._renderPdfPages(wanted);
            // Free memory for pages far away
            this._pages.forEach((p, i) => {
                if (p.url && (i < idx - 6 || i > idx + 9)) this._releasePdfPage(i);
            });
            return;
        }

        for (const i of wanted) {
            const p = this._pages[i];
            if (p.img.getAttribute('src')) continue;
            p.img.onload = () => { p.loaded = true; p.el.classList.remove('is-loading', 'is-error'); };
            p.img.onerror = () => { p.el.classList.remove('is-loading'); p.el.classList.add('is-error'); };
            try {
                p.img.src = this.getPagePath(i + 1);
            } catch (err) {
                p.el.classList.remove('is-loading');
                p.el.classList.add('is-error');
                console.error(err);
            }
        }
    }

    // ---------------------------------------------------------------- PDF

    async _loadPdfjs() {
        if (this.config.pdfjsLib) return this.config.pdfjsLib;
        if (typeof window !== 'undefined' && window.pdfjsLib) return window.pdfjsLib;

        if (!pdfjsPromise) {
            const src = this.config.pdfjsSrc;
            const workerSrc = this.config.pdfjsWorkerSrc;
            pdfjsPromise = import(/* webpackIgnore: true */ src).then(lib => {
                lib.GlobalWorkerOptions.workerSrc = workerSrc;
                return lib;
            }).catch(err => {
                pdfjsPromise = null;
                throw new Error(`Could not load PDF.js from ${src}: ${err.message}`);
            });
        }
        return pdfjsPromise;
    }

    async _openPdf() {
        this._showMessage('Loading PDF…');
        const lib = await this._loadPdfjs();
        const url = this.validateAndSecurePath(this.config.pdf);
        try {
            this._pdfTask = lib.getDocument({ url });
            this._pdf = await this._pdfTask.promise;
        } catch (err) {
            throw new Error(`Could not open PDF: ${err.message}`);
        }
        this.totalPages = this._pdf.numPages;
    }

    // Draw PDF pages one at a time, current spread first. A newer request replaces older ones.
    _renderPdfPages(indices) {
        const job = { indices: indices.slice(), cancelled: false };
        if (this._renderQueue) this._renderQueue.cancelled = true;
        this._renderQueue = job;

        const targetWidth = Math.ceil((this._layout ? this._layout.pageW : 600) *
            Math.min(window.devicePixelRatio || 1, 2));

        const run = async () => {
            for (const i of job.indices) {
                if (job.cancelled || !this._pdf) return;
                const p = this._pages[i];
                if (!p || p.renderedWidth >= targetWidth * 0.9) continue;
                try {
                    await this._renderPdfPage(i, targetWidth);
                } catch (err) {
                    if (!job.cancelled) {
                        p.el.classList.remove('is-loading');
                        p.el.classList.add('is-error');
                        console.error('ImageFlipbook: could not draw PDF page', i + 1, err);
                    }
                }
            }
        };
        run();
    }

    async _renderPdfPage(i, targetWidth) {
        const p = this._pages[i];
        const page = await this._pdf.getPage(i + 1);
        const base = page.getViewport({ scale: 1 });
        const viewport = page.getViewport({ scale: targetWidth / base.width });

        const canvas = document.createElement('canvas');
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        await page.render({ canvas, canvasContext: ctx, viewport }).promise;

        // page-flip clones the turning page, and a cloned canvas is blank,
        // so the drawn page is shown as an image.
        const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
        canvas.width = canvas.height = 0;
        if (!blob || !this._pdf) return;

        const url = URL.createObjectURL(blob);
        if (p.url) URL.revokeObjectURL(p.url);
        p.url = url;
        p.img.src = url;
        p.renderedWidth = targetWidth;
        p.loaded = true;
        p.el.classList.remove('is-loading', 'is-error');
    }

    _releasePdfPage(i) {
        const p = this._pages[i];
        if (!p.url) return;
        p.img.removeAttribute('src');
        URL.revokeObjectURL(p.url);
        p.url = null;
        p.renderedWidth = 0;
        p.loaded = false;
        p.el.classList.add('is-loading');
    }

    // ---------------------------------------------------------------- book layout

    _animate() {
        const mode = this.config.pageTurn;
        if (mode === 'none' || mode === false) return false;
        if (mode === 'curl') return true;
        const reduce = typeof window.matchMedia === 'function' &&
            window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        return !reduce;
    }

    isFullscreen() {
        return this._fallbackFullscreen || document.fullscreenElement === this.$('.flipbook-viewer') ||
            document.webkitFullscreenElement === this.$('.flipbook-viewer');
    }

    _computeLayout() {
        const stage = this.$('.page-display');
        const fullscreen = this.isFullscreen();
        const availW = Math.max(120, stage.clientWidth);
        const normalH = this.config.maxHeight || Math.min(window.innerHeight * 0.75, 1000);
        const availH = Math.max(150, fullscreen ? stage.clientHeight : normalH);

        // Two pages only when asked for and there is room; phones get one page.
        const dual = this.pageMode === 'dual' && this.totalPages > 1 && availW >= 600;

        let pageH = availH;
        let pageW = pageH * this._pageRatio;
        const maxW = dual ? availW / 2 : availW;
        if (pageW > maxW) {
            pageW = maxW;
            pageH = pageW / this._pageRatio;
        }
        return { pageW: Math.floor(pageW), pageH: Math.floor(pageH), dual };
    }

    _buildBook() {
        const layout = this._computeLayout();
        this._layout = layout;

        if (this._flip) {
            // destroy() removes the book element; our page elements are re-used.
            this._flip.destroy();
            this._flip = null;
        }

        const holder = this.$('.book-holder');
        holder.innerHTML = '';
        holder.style.width = `${layout.dual ? layout.pageW * 2 : layout.pageW}px`;
        if (!this.isFullscreen()) {
            this.$('.page-display').style.height = `${layout.pageH}px`;
        }

        const block = document.createElement('div');
        block.className = 'fb-book';
        holder.appendChild(block);
        for (const p of this._pages) {
            p.el.removeAttribute('style');
            block.appendChild(p.el);
        }

        const animate = this._animate();
        // page-flip shows one page when the book is narrower than 2 x minWidth.
        // The holder width above decides that, so the choice is ours, not the library's.
        const minWidth = Math.floor(layout.dual ? layout.pageW * 0.45 : layout.pageW * 0.6);

        this._flip = new PageFlip(block, {
            width: layout.pageW,
            height: layout.pageH,
            size: 'stretch',
            minWidth,
            maxWidth: layout.pageW,
            minHeight: Math.min(100, layout.pageH),
            maxHeight: layout.pageH,
            autoSize: true,
            showCover: true,
            usePortrait: true,
            startPage: this.currentPage - 1,
            flippingTime: this.config.flipDuration,
            drawShadow: true,
            maxShadowOpacity: this.config.bookStyle ? 0.5 : 0.25,
            mobileScrollSupport: false,
            useMouseEvents: animate,
            disableFlipByClick: false,
            swipeDistance: 30
        });

        this._flip.on('flip', (e) => this._onFlip(e.data));
        this._flip.loadFromHTML(this._pages.map(p => p.el));

        this.$('.flipbook-wrapper').classList.toggle('fb-single', !layout.dual);
        this._showMessage('');
        this._onFlip(this._flip.getCurrentPageIndex());
    }

    _onFlip(index) {
        const page = (typeof index === 'number' ? index : 0) + 1;
        const changed = page !== this.currentPage;
        this.currentPage = page;
        this.updateControls();
        this._loadNearby();
        if (changed && typeof this.config.onPageChange === 'function') {
            this.config.onPageChange(page, this);
        }
    }

    // Index of the first page of the last spread
    _lastSpreadStart() {
        const n = this.totalPages;
        if (!this._layout || !this._layout.dual || n < 2) return n - 1;
        // Cover alone, then pairs [1,2], [3,4], ...
        return (n - 1) % 2 === 0 ? n - 2 : n - 1;
    }

    updateControls() {
        const prevBtn = this.$('.prev-btn');
        const nextBtn = this.$('.next-btn');
        const pageInput = this.$('.page-input');
        const atStart = this.currentPage <= 1;
        const atEnd = this.currentPage - 1 >= this._lastSpreadStart();

        if (prevBtn) prevBtn.disabled = atStart;
        if (nextBtn) nextBtn.disabled = atEnd;
        const edgePrev = this.$('.fb-edge-prev');
        const edgeNext = this.$('.fb-edge-next');
        if (edgePrev) edgePrev.disabled = atStart;
        if (edgeNext) edgeNext.disabled = atEnd;
        if (pageInput) pageInput.value = this.currentPage;
    }

    // ---------------------------------------------------------------- navigation

    nextPage() {
        if (!this._flip) return;
        if (this._animate()) this._flip.flipNext('bottom');
        else this._flip.turnToNextPage();
    }

    prevPage() {
        if (!this._flip) return;
        if (this._animate()) this._flip.flipPrev('bottom');
        else this._flip.turnToPrevPage();
    }

    goToPage(pageNum) {
        const num = parseInt(pageNum, 10);
        if (!this._flip || !(num >= 1 && num <= this.totalPages)) return;
        if (this._animate()) this._flip.flip(num - 1, 'bottom');
        else this._flip.turnToPage(num - 1);
    }

    // Show a page without animation.
    loadPage(pageNum) {
        const num = parseInt(pageNum, 10);
        if (!this._flip || !(num >= 1 && num <= this.totalPages)) return;
        this._flip.turnToPage(num - 1);
    }

    // ---------------------------------------------------------------- view mode

    loadPageMode() {
        if (!this.config.allowDualPage) return 'single';
        try {
            const saved = localStorage.getItem('flipbook-page-mode');
            if (saved === 'single' || saved === 'dual') return saved;
        } catch (e) { /* storage blocked */ }
        return window.innerWidth >= 768 ? 'dual' : 'single';
    }

    savePageMode() {
        try { localStorage.setItem('flipbook-page-mode', this.pageMode); } catch (e) { /* ignore */ }
    }

    setPageMode(mode) {
        if (mode !== 'single' && mode !== 'dual') return;
        if (mode === this.pageMode) return;
        if (mode === 'dual' && !this.config.allowDualPage) return;

        this.pageMode = mode;
        this.savePageMode();

        const singleBtn = this.$('.single-page-btn');
        const dualBtn = this.$('.dual-page-btn');
        if (singleBtn && dualBtn) {
            singleBtn.classList.toggle('active', mode === 'single');
            dualBtn.classList.toggle('active', mode === 'dual');
        }

        if (this._flip) this._buildBook();
    }

    togglePageMode() {
        this.setPageMode(this.pageMode === 'single' ? 'dual' : 'single');
    }

    // ---------------------------------------------------------------- fullscreen

    toggleFullscreen() {
        if (!this.config.fullscreenEnabled) return;
        if (this.isFullscreen()) this.exitFullscreen();
        else this.enterFullscreen();
    }

    enterFullscreen() {
        const viewer = this.$('.flipbook-viewer');
        const request = viewer.requestFullscreen || viewer.webkitRequestFullscreen;
        if (request) {
            const result = request.call(viewer);
            if (result && typeof result.then === 'function') {
                // Fall back to the overlay if the browser refuses (e.g. iPhone), or never
                // answers (some embedded web views hold the request for a permission prompt).
                let settled = false;
                const timer = setTimeout(() => {
                    if (!settled && !this.isFullscreen()) this._setFallbackFullscreen(true);
                }, 1000);
                result.then(() => {
                    settled = true;
                    clearTimeout(timer);
                    // Real fullscreen arrived after the overlay took over: drop the overlay.
                    if (this._fallbackFullscreen) {
                        this._fallbackFullscreen = false;
                        document.body.style.overflow = '';
                        this._onFullscreenChange();
                    }
                }, () => {
                    settled = true;
                    clearTimeout(timer);
                    this._setFallbackFullscreen(true);
                });
            }
        } else {
            this._setFallbackFullscreen(true);
        }
    }

    exitFullscreen() {
        if (this._fallbackFullscreen) {
            this._setFallbackFullscreen(false);
            return;
        }
        const exit = document.exitFullscreen || document.webkitExitFullscreen;
        if (exit && (document.fullscreenElement || document.webkitFullscreenElement)) exit.call(document);
    }

    // Overlay "fullscreen" for browsers without the Fullscreen API: the same viewer, pinned
    // over the page. Nothing is copied, so controls and pages keep working.
    _setFallbackFullscreen(on) {
        this._fallbackFullscreen = on;
        this.$('.flipbook-viewer').classList.toggle('fb-fullscreen', on);
        document.body.style.overflow = on ? 'hidden' : '';
        this._onFullscreenChange();
    }

    // Kept for backward compatibility with 1.x
    enterMobileFullscreen() { this._setFallbackFullscreen(true); }
    exitMobileFullscreen() { this._setFallbackFullscreen(false); }

    _onFullscreenChange() {
        const viewer = this.$('.flipbook-viewer');
        const nativeFs = document.fullscreenElement === viewer || document.webkitFullscreenElement === viewer;
        viewer.classList.toggle('fb-fullscreen', nativeFs || this._fallbackFullscreen);

        const btn = this.$('.fullscreen-btn');
        if (btn) btn.textContent = this.isFullscreen() ? '✕ Close' : '⛶ Full';

        // Drop the fixed height from normal view so fullscreen CSS can size the stage;
        // _buildBook sets it again when back in normal view.
        this.$('.page-display').style.height = '';
        // Re-lay out after the browser has resized the viewer.
        requestAnimationFrame(() => { if (this._flip) this._buildBook(); });
    }

    handleFullscreenChange() {
        this._onFullscreenChange();
    }

    // ---------------------------------------------------------------- events

    bindEvents() {
        this.$('.prev-btn')?.addEventListener('click', () => this.prevPage());
        this.$('.next-btn')?.addEventListener('click', () => this.nextPage());
        this.$('.fb-edge-prev')?.addEventListener('click', () => this.prevPage());
        this.$('.fb-edge-next')?.addEventListener('click', () => this.nextPage());
        this.$('.fullscreen-btn')?.addEventListener('click', () => this.toggleFullscreen());

        this.$('.single-page-btn')?.addEventListener('click', () => this.setPageMode('single'));
        this.$('.dual-page-btn')?.addEventListener('click', () => this.setPageMode('dual'));

        this.$('.page-input')?.addEventListener('change', (e) => this.goToPage(e.target.value));

        this.container.querySelectorAll('.chapter-btn').forEach(btn => {
            btn.addEventListener('click', () => this.goToPage(Number(btn.dataset.page)));
        });
        this.$('.share-twitter-btn')?.addEventListener('click', () => this.shareToTwitter());
        this.$('.share-reddit-btn')?.addEventListener('click', () => this.shareToReddit());

        // With page turning off, the library's own drag/click turning is disabled,
        // so clicks and swipes on the book are handled here.
        this._bindStaticTurning();

        // With several flipbooks on a page, the keyboard drives the one used last
        // (the first one created until the user clicks or tabs into another).
        if (!ImageFlipbook.activeInstance) ImageFlipbook.activeInstance = this;
        const activate = () => { ImageFlipbook.activeInstance = this; };
        this.container.addEventListener('pointerdown', activate);
        this.container.addEventListener('focusin', activate);

        this._on(document, 'keydown', (e) => {
            if (ImageFlipbook.activeInstance !== this) return;
            if (e.target && e.target.tagName === 'INPUT') return;

            switch (e.key) {
                case 'ArrowLeft':
                case 'ArrowUp':
                    e.preventDefault();
                    this.prevPage();
                    break;
                case 'ArrowRight':
                case 'ArrowDown':
                case ' ':
                    e.preventDefault();
                    this.nextPage();
                    break;
                case 'Home':
                    this.loadPage(1);
                    break;
                case 'End':
                    this.loadPage(this.totalPages);
                    break;
                case 'f':
                case 'F':
                    this.toggleFullscreen();
                    break;
                case 'Escape':
                    if (this._fallbackFullscreen) this._setFallbackFullscreen(false);
                    break;
            }
        });

        this._on(document, 'fullscreenchange', () => this._onFullscreenChange());
        this._on(document, 'webkitfullscreenchange', () => this._onFullscreenChange());

        // Re-fit the book when the window size changes.
        let resizeTimer = null;
        this._on(window, 'resize', () => {
            clearTimeout(resizeTimer);
            resizeTimer = setTimeout(() => {
                if (!this._flip) return;
                const next = this._computeLayout();
                const prev = this._layout;
                if (!prev || next.dual !== prev.dual ||
                    Math.abs(next.pageW - prev.pageW) > 2 || Math.abs(next.pageH - prev.pageH) > 2) {
                    this._buildBook();
                }
            }, 150);
        });

        // Kept for backward compatibility: pages may call window.flipbook directly.
        // The library itself doesn't use it. With several flipbooks it is the last one created.
        window.flipbook = this;
    }

    _bindStaticTurning() {
        const stage = this.$('.page-display');
        let startX = null;
        let startY = null;

        stage.addEventListener('click', (e) => {
            if (this._animate() || !this._flip) return;
            const rect = stage.getBoundingClientRect();
            if (e.clientX - rect.left < rect.width / 2) this.prevPage();
            else this.nextPage();
        });
        stage.addEventListener('touchstart', (e) => {
            if (this._animate()) return;
            startX = e.touches[0].clientX;
            startY = e.touches[0].clientY;
        }, { passive: true });
        stage.addEventListener('touchend', (e) => {
            if (this._animate() || startX === null) return;
            const dx = startX - e.changedTouches[0].clientX;
            const dy = startY - e.changedTouches[0].clientY;
            if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) {
                if (dx > 0) this.nextPage(); else this.prevPage();
            }
            startX = startY = null;
        }, { passive: true });
    }

    destroy() {
        for (const [target, type, handler, options] of this._listeners) {
            target.removeEventListener(type, handler, options);
        }
        this._listeners = [];
        if (this._renderQueue) this._renderQueue.cancelled = true;
        if (this._fallbackFullscreen) document.body.style.overflow = '';
        if (this._flip) this._flip.destroy();
        this._flip = null;
        for (const p of this._pages) if (p.url) URL.revokeObjectURL(p.url);
        this._pages = [];
        // Closing the loading task frees the document and its worker.
        if (this._pdfTask) this._pdfTask.destroy();
        this._pdfTask = null;
        this._pdf = null;
        if (ImageFlipbook.activeInstance === this) ImageFlipbook.activeInstance = null;
        if (window.flipbook === this) window.flipbook = undefined;
        this.container.innerHTML = '';
    }

    // ---------------------------------------------------------------- sharing

    shareToTwitter() {
        const text = `Check out this interactive flipbook: ${this.config.title}`;
        const url = window.location.href;
        window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`, '_blank');
    }

    shareToReddit() {
        const title = `Interactive Flipbook: ${this.config.title}`;
        const url = window.location.href;
        window.open(`https://reddit.com/submit?url=${encodeURIComponent(url)}&title=${encodeURIComponent(title)}`, '_blank');
    }

    // ---------------------------------------------------------------- security

    validateAndSecurePath(path) {
        // Convert HTTP to HTTPS if enforcing HTTPS
        if (this.config.enforceHTTPS && location.protocol === 'https:' && path.startsWith('http://')) {
            console.warn('ImageFlipbook: Converting HTTP URL to HTTPS for security');
            path = path.replace('http://', 'https://');
        }

        // Validate against allowed domains if specified
        if (this.config.validateImageSources && this.config.allowedDomains.length > 0) {
            const isAllowed = this.config.allowedDomains.some(domain => {
                return path.startsWith(domain) || path.startsWith('/') || !path.includes('://');
            });

            if (!isAllowed) {
                console.error('ImageFlipbook: Source not in allowed domains:', path);
                throw new Error(`Image source not allowed: ${path}`);
            }
        }

        return path;
    }

    // The flipbook no longer adds a Content Security Policy to the page (see docs/decisions/0003).
    setupSecurity() {
        if (this.config.preventRightClick) {
            this.setupRightClickProtection();
        }
        this.addReferrerPolicy();
    }

    addReferrerPolicy() {
        if (document.querySelector('meta[name="referrer"]')) return;

        const referrer = document.createElement('meta');
        referrer.setAttribute('name', 'referrer');
        referrer.setAttribute('content', 'strict-origin-when-cross-origin');
        document.head.appendChild(referrer);
    }

    setupRightClickProtection() {
        const block = (e) => {
            if (e.target.closest && e.target.closest('.fb-page')) e.preventDefault();
        };
        this.container.addEventListener('contextmenu', block);
        this.container.addEventListener('dragstart', block);
    }

    // ---------------------------------------------------------------- styles

    injectCSS() {
        if (document.getElementById('flipbook-styles')) return;

        const style = document.createElement('style');
        style.id = 'flipbook-styles';
        style.textContent = this.getCSS();
        document.head.appendChild(style);
    }

    getCSS() {
        return `
            .flipbook-wrapper {
                font-family: 'Georgia', serif;
                max-width: 1200px;
                margin: 0 auto;
                padding: 20px;
                color: #333;
            }

            .flipbook-wrapper[data-theme="medieval"] {
                background: linear-gradient(45deg, #1a1a2e, #16213e);
                color: #d4af37;
                border-radius: 15px;
                padding: 30px;
            }

            .flipbook-header {
                text-align: center;
                margin-bottom: 24px;
            }

            .flipbook-title {
                font-size: 2.5em;
                margin: 0;
                text-shadow: 2px 2px 4px rgba(0,0,0,0.5);
            }

            /* ---- viewer and book ---- */

            .flipbook-viewer {
                position: relative;
                margin-bottom: 20px;
            }

            .page-display {
                position: relative;
                display: flex;
                align-items: center;
                justify-content: center;
                min-height: 150px;
            }

            .book-holder {
                max-width: 100%;
                margin: 0 auto;
            }

            .book-message {
                position: absolute;
                inset: 0;
                display: flex;
                align-items: center;
                justify-content: center;
                font-size: 1.2em;
                color: #666;
                text-align: center;
                padding: 20px;
            }

            .book-message[hidden] { display: none; }
            .book-message.error { color: #d32f2f; }

            .fb-page {
                background: #fdfaf3;
                overflow: hidden;
            }

            .fb-page .page-image {
                width: 100%;
                height: 100%;
                display: block;
                user-select: none;
                -webkit-user-drag: none;
            }

            .fb-page.is-loading::before,
            .fb-page.is-error::before {
                content: "Loading…";
                position: absolute;
                inset: 0;
                display: flex;
                align-items: center;
                justify-content: center;
                color: #9a8f7a;
                font-size: 0.95em;
            }

            .fb-page.is-error::before { content: "Page not found"; color: #b04a3a; }

            /* Spine crease: the paper curves into the binding. page-flip marks
               pages on the left of the spine --left and on the right --right. */
            .fb-page::after {
                content: "";
                position: absolute;
                inset: 0;
                pointer-events: none;
            }

            .fb-page.--left::after {
                background: linear-gradient(to left,
                    rgba(0,0,0,.38) 0%, rgba(0,0,0,.16) 2.5%, rgba(255,255,255,.10) 5%, rgba(0,0,0,0) 12%);
            }

            .fb-page.--right::after {
                background: linear-gradient(to right,
                    rgba(0,0,0,.38) 0%, rgba(0,0,0,.16) 2.5%, rgba(255,255,255,.10) 5%, rgba(0,0,0,0) 12%);
            }

            /* Covers are hard board: only a light binding shadow */
            .fb-page.--hard.--right::after { background: linear-gradient(to right, rgba(0,0,0,.45), rgba(0,0,0,0) 4%); }
            .fb-page.--hard.--left::after  { background: linear-gradient(to left,  rgba(0,0,0,.45), rgba(0,0,0,0) 4%); }

            /* One page at a time: a soft binding edge on the left only */
            .fb-single .fb-page.--right::after {
                background: linear-gradient(to right, rgba(0,0,0,.22) 0%, rgba(0,0,0,0) 4%);
            }

            .fb-book .stf__block { filter: drop-shadow(0 10px 16px rgba(0,0,0,.35)); }

            .fb-plain .fb-page::after { display: none; }
            .fb-plain .fb-book .stf__block { filter: none; }

            /* ---- fullscreen ---- */

            .flipbook-viewer.fb-fullscreen {
                display: flex;
                align-items: center;
                justify-content: center;
                background: #111;
                padding: 16px 72px;
                margin: 0;
            }

            .flipbook-viewer.fb-fullscreen .page-display {
                width: 100%;
                height: 100%;
            }

            /* Overlay used when the browser has no Fullscreen API */
            .flipbook-viewer.fb-fullscreen:not(:fullscreen) {
                position: fixed;
                inset: 0;
                z-index: 10000;
            }

            .fullscreen-btn {
                position: absolute;
                top: 10px;
                right: 10px;
                z-index: 20;
                background: rgba(0,0,0,0.7);
                color: white;
                border: none;
                padding: 8px 12px;
                border-radius: 5px;
                cursor: pointer;
                font-size: 14px;
            }

            .fullscreen-btn:hover { background: rgba(0,0,0,0.9); }

            .fb-edge-btn {
                display: none;
                position: absolute;
                top: 50%;
                transform: translateY(-50%);
                z-index: 20;
                width: 48px;
                height: 48px;
                border: none;
                border-radius: 50%;
                background: rgba(255,255,255,0.18);
                color: #fff;
                font-size: 30px;
                line-height: 1;
                cursor: pointer;
            }

            .fb-edge-btn:disabled { opacity: 0.25; cursor: default; }
            .fb-edge-prev { left: 12px; }
            .fb-edge-next { right: 12px; }
            .fb-fullscreen .fb-edge-btn { display: block; }

            /* ---- controls ---- */

            .flipbook-controls { text-align: center; }

            .nav-controls {
                display: flex;
                align-items: center;
                justify-content: center;
                gap: 15px;
                margin-bottom: 15px;
                flex-wrap: wrap;
            }

            .nav-button {
                background: #4CAF50;
                color: white;
                border: none;
                padding: 10px 20px;
                border-radius: 5px;
                cursor: pointer;
                font-size: 16px;
                transition: all 0.3s ease;
            }

            .nav-button:hover:not(:disabled) {
                background: #45a049;
                transform: translateY(-2px);
            }

            .nav-button:disabled {
                background: #ccc;
                cursor: not-allowed;
                transform: none;
            }

            .flipbook-wrapper[data-theme="medieval"] .nav-button {
                background: linear-gradient(45deg, #8B4513, #A0522D);
                border: 2px solid #d4af37;
                color: #d4af37;
                font-weight: bold;
            }

            .flipbook-wrapper[data-theme="medieval"] .nav-button:hover:not(:disabled) {
                background: linear-gradient(45deg, #A0522D, #CD853F);
                box-shadow: 0 5px 15px rgba(212, 175, 55, 0.3);
            }

            .flipbook-wrapper[data-theme="medieval"] .book-message { color: #d4af37; }

            .page-mode-toggle {
                display: flex;
                align-items: center;
                gap: 8px;
                font-size: 14px;
            }

            .toggle-label {
                font-weight: bold;
                color: #666;
            }

            .toggle-btn {
                background: #f0f0f0;
                color: #666;
                border: 2px solid #ddd;
                padding: 6px 12px;
                border-radius: 5px;
                cursor: pointer;
                font-size: 13px;
                transition: all 0.3s ease;
                min-width: 60px;
            }

            .toggle-btn:hover {
                background: #e0e0e0;
                border-color: #ccc;
            }

            .toggle-btn.active {
                background: #2196F3;
                color: white;
                border-color: #1976D2;
                font-weight: bold;
            }

            .toggle-btn.active:hover { background: #1976D2; }

            .flipbook-wrapper[data-theme="medieval"] .toggle-label { color: #d4af37; }

            .flipbook-wrapper[data-theme="medieval"] .toggle-btn {
                background: rgba(139, 69, 19, 0.3);
                color: #d4af37;
                border-color: #8B4513;
            }

            .flipbook-wrapper[data-theme="medieval"] .toggle-btn.active {
                background: linear-gradient(45deg, #4A148C, #6A1B9A);
                border-color: #d4af37;
                color: #d4af37;
            }

            .flipbook-wrapper[data-theme="medieval"] .toggle-btn.active:hover {
                background: linear-gradient(45deg, #6A1B9A, #8E24AA);
            }

            .page-info {
                font-size: 16px;
                font-weight: bold;
            }

            .page-input {
                width: 60px;
                text-align: center;
                border: 1px solid #ccc;
                border-radius: 3px;
                padding: 2px 5px;
                margin: 0 5px;
            }

            .chapter-nav, .social-buttons {
                display: flex;
                justify-content: center;
                gap: 10px;
                flex-wrap: wrap;
            }

            .chapter-btn, .social-btn {
                font-size: 14px;
                padding: 8px 15px;
            }

            .social-btn { background: #1da1f2; }
            .social-btn:hover { background: #0d8bd9; }

            /* ---- small screens ---- */
            @media (max-width: 768px) {
                .flipbook-wrapper { padding: 10px; }
                .flipbook-title { font-size: 1.8em; }

                .flipbook-viewer.fb-fullscreen { padding: 8px; }
                .fb-edge-btn { width: 44px; height: 44px; background: rgba(0,0,0,0.35); }

                .nav-controls {
                    gap: 12px;
                    padding: 15px 10px;
                }

                /* Touch-friendly targets (minimum 44px) */
                .nav-button {
                    font-size: 16px;
                    padding: 12px 18px;
                    min-width: 44px;
                    min-height: 44px;
                    border-radius: 8px;
                    touch-action: manipulation;
                }

                .page-input {
                    font-size: 16px;
                    padding: 12px 8px;
                    min-height: 44px;
                    width: 70px;
                    border-radius: 6px;
                    border: 2px solid #ddd;
                }

                .page-mode-toggle {
                    order: 3;
                    flex-basis: 100%;
                    margin-top: 15px;
                    justify-content: center;
                    gap: 15px;
                }

                .toggle-label { font-size: 16px; }

                .toggle-btn {
                    font-size: 15px;
                    padding: 12px 20px;
                    min-width: 80px;
                    min-height: 44px;
                    border-radius: 8px;
                    touch-action: manipulation;
                }

                .chapter-nav, .social-buttons {
                    gap: 10px;
                    margin-top: 15px;
                }

                .chapter-btn, .social-btn {
                    font-size: 14px;
                    padding: 12px 16px;
                    min-height: 44px;
                    margin: 4px;
                    border-radius: 6px;
                    touch-action: manipulation;
                    white-space: nowrap;
                }

                .fullscreen-btn {
                    min-width: 44px;
                    min-height: 44px;
                    padding: 12px;
                    border-radius: 8px;
                }
            }
        `;
    }
}

export default ImageFlipbook;
