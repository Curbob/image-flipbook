/**
 * ImageFlipbook - Zero-dependency JavaScript library for smooth image sequence viewing
 * with fullscreen navigation and mobile enhancements
 * 
 * @version 1.3.0
 * @author Rich Curry (Curbob)
 * @license MIT
 */

class ImageFlipbook {
    constructor(options = {}) {
        // Default configuration
        this.config = {
            container: options.container || '#flipbook-container',
            pages: options.pages || [],
            pagePattern: options.pagePattern || null,
            totalPages: options.totalPages || null,
            currentPage: options.startPage || 1,
            theme: options.theme || 'default',
            chapters: options.chapters || [],
            chapterStyle: options.chapterStyle || 'buttons',
            chapterPosition: options.chapterPosition || 'bottom',
            fullscreenEnabled: options.fullscreenEnabled !== false,
            socialSharing: options.socialSharing || false,
            title: options.title || 'Image Flipbook',
            allowDualPage: options.allowDualPage !== false, // Default: allow dual page
            imageFit: options.imageFit || 'contain', // contain, cover, fill
            
            // Security options
            enforceHTTPS: options.enforceHTTPS !== false, // Default: convert HTTP to HTTPS
            preventRightClick: options.preventRightClick || false, // Default: allow right-click
            validateImageSources: options.validateImageSources || false, // Default: no validation
            allowedDomains: options.allowedDomains || [], // Empty = allow all
            
            ...options
        };
        
        this.currentPage = this.config.currentPage;
        this.totalPages = this.config.totalPages || this.config.pages.length;
        this.container = null;
        
        // Page display mode - smart defaults based on screen size
        this.pageMode = this.loadPageMode();
        
        this.init();
    }
    
    init() {
        this.container = typeof this.config.container === 'string' 
            ? document.querySelector(this.config.container)
            : this.config.container;
            
        if (!this.container) {
            throw new Error(`Container not found: ${this.config.container}`);
        }
        
        // Ensure pageMode is set before rendering
        if (!this.pageMode) {
            this.pageMode = this.loadPageMode();
        }
        
        this.render();
        this.bindEvents();
        this.setupSecurity();
        this.loadPage(this.currentPage);
    }
    
    render() {
        this.container.innerHTML = `
            <div class="flipbook-wrapper" data-theme="${this.config.theme}">
                <div class="flipbook-header">
                    <h1 class="flipbook-title">${this.config.title}</h1>
                </div>
                
                <div class="flipbook-viewer">
                    <div class="page-display">
                        <div class="loading">Loading...</div>
                    </div>
                </div>
                
                <div class="flipbook-controls">
                    <div class="nav-controls">
                        <button class="nav-button prev-btn">← Prev</button>
                        
                        <span class="page-info">
                            Page <input type="number" class="page-input" min="1" max="${this.totalPages}" value="${this.currentPage}"> 
                            of ${this.totalPages}
                        </span>
                        
                        <button class="nav-button next-btn">Next →</button>
                        
                        ${this.config.allowDualPage ? `
                        <div class="page-mode-toggle" title="Choose your reading view">
                            <span class="toggle-label">View:</span>
                            <button class="toggle-btn single-page-btn ${this.pageMode === 'single' ? 'active' : ''}">1 Page</button>
                            <button class="toggle-btn dual-page-btn ${this.pageMode === 'dual' ? 'active' : ''}">2 Pages</button>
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
    
    // Find an element inside this flipbook only, so several flipbooks can share a page.
    $(selector) {
        return this.container.querySelector(selector);
    }

    renderChapters() {
        if (!this.config.chapters.length) return '';
        
        const chapters = this.config.chapters.map(chapter => 
            `<button class="nav-button chapter-btn" data-page="${chapter.page}">
                ${chapter.icon || ''} ${chapter.name}
            </button>`
        ).join('');
        
        return `<div class="chapter-nav" style="margin-top: 10px;">${chapters}</div>`;
    }
    
    renderSocialButtons() {
        if (!this.config.socialSharing) return '';
        
        return `
            <div class="social-buttons" style="margin-top: 10px;">
                <button class="social-btn share-twitter-btn">Share 🐦</button>
                <button class="social-btn share-reddit-btn">Reddit 🔗</button>
            </div>
        `;
    }
    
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
    
    validateAndSecurePath(path) {
        // Security: Convert HTTP to HTTPS if enforcing HTTPS
        if (this.config.enforceHTTPS && location.protocol === 'https:' && path.startsWith('http://')) {
            console.warn('ImageFlipbook: Converting HTTP image to HTTPS for security');
            path = path.replace('http://', 'https://');
        }
        
        // Security: Validate against allowed domains if specified
        if (this.config.validateImageSources && this.config.allowedDomains.length > 0) {
            const isAllowed = this.config.allowedDomains.some(domain => {
                return path.startsWith(domain) || path.startsWith('/') || !path.includes('://');
            });
            
            if (!isAllowed) {
                console.error('ImageFlipbook: Image source not in allowed domains:', path);
                throw new Error(`Image source not allowed: ${path}`);
            }
        }
        
        return path;
    }
    
    setupSecurity() {
        // Add CSP meta tag if not present
        this.addCSPMeta();
        
        // Setup right-click prevention if enabled
        if (this.config.preventRightClick) {
            this.setupRightClickProtection();
        }
        
        // Add referrer policy if not present
        this.addReferrerPolicy();
    }
    
    addCSPMeta() {
        if (document.querySelector('meta[http-equiv="Content-Security-Policy"]')) {
            return; // CSP already set
        }
        
        const csp = document.createElement('meta');
        csp.setAttribute('http-equiv', 'Content-Security-Policy');
        csp.setAttribute('content', 
            "default-src 'self'; " +
            "img-src 'self' data: https:; " +
            "script-src 'self' 'unsafe-inline'; " +
            "style-src 'self' 'unsafe-inline'; " +
            "object-src 'none';"
        );
        
        document.head.appendChild(csp);
        console.log('ImageFlipbook: Added Content Security Policy');
    }
    
    addReferrerPolicy() {
        if (document.querySelector('meta[name="referrer"]')) {
            return; // Referrer policy already set
        }
        
        const referrer = document.createElement('meta');
        referrer.setAttribute('name', 'referrer');
        referrer.setAttribute('content', 'strict-origin-when-cross-origin');
        
        document.head.appendChild(referrer);
        console.log('ImageFlipbook: Added referrer policy');
    }
    
    setupRightClickProtection() {
        document.addEventListener('contextmenu', (e) => {
            if (e.target.classList.contains('page-image')) {
                e.preventDefault();
                console.log('ImageFlipbook: Right-click disabled on images');
                return false;
            }
        });
        
        // Also prevent drag and drop
        document.addEventListener('dragstart', (e) => {
            if (e.target.classList.contains('page-image')) {
                e.preventDefault();
                return false;
            }
        });
    }
    
    loadPage(pageNum) {
        if (pageNum < 1 || pageNum > this.totalPages) return;
        
        const display = this.$('.page-display');
        
        if (this.pageMode === 'single' || pageNum === 1) {
            // Single page mode or cover page
            this.loadSinglePage(pageNum, display);
        } else {
            // Dual page mode - load current page and next page if available
            this.loadDualPages(pageNum, display);
        }
        
        // Update mobile fullscreen if active
        if (this._mobileFullscreen) {
            const overlay = this._overlay;
            if (overlay) {
                if (this.pageMode === 'single' || pageNum === 1) {
                    this.updateFullscreenPage(pageNum, overlay);
                } else {
                    this.updateFullscreenDualPage(pageNum, overlay);
                }
            }
        }
        
        this.currentPage = pageNum;
        this.updateControls();
    }
    
    loadSinglePage(pageNum, display) {
        const imagePath = this.getPagePath(pageNum);
        
        display.innerHTML = `
            <div class="loading">Loading page ${pageNum}...</div>
            ${this.config.fullscreenEnabled ? '<button class="fullscreen-btn">⛶ Full</button>' : ''}
        `;
        
        const img = new Image();
        img.onload = () => {
            display.innerHTML = `
                <div class="page-container single-page">
                    <img class="page-image" src="${imagePath}" alt="Page ${pageNum}" title="Page ${pageNum}">
                </div>
                ${this.config.fullscreenEnabled ? '<button class="fullscreen-btn">⛶ Full</button>' : ''}
            `;
            
            if (this.config.fullscreenEnabled) {
                display.querySelector('.page-image').onclick = () => this.toggleFullscreen();
                display.querySelector('.fullscreen-btn').onclick = () => this.toggleFullscreen();
            }
        };
        
        img.onerror = () => {
            display.innerHTML = `
                <div class="loading error">Page ${pageNum} not found</div>
                ${this.config.fullscreenEnabled ? '<button class="fullscreen-btn">⛶ Full</button>' : ''}
            `;
        };
        
        img.src = imagePath;
    }
    
    loadDualPages(pageNum, display) {
        const leftPagePath = this.getPagePath(pageNum);
        const rightPagePath = pageNum < this.totalPages ? this.getPagePath(pageNum + 1) : null;
        
        display.innerHTML = `
            <div class="loading">Loading pages ${pageNum}${rightPagePath ? ` & ${pageNum + 1}` : ''}...</div>
            ${this.config.fullscreenEnabled ? '<button class="fullscreen-btn">⛶ Full</button>' : ''}
        `;
        
        const leftImg = new Image();
        const rightImg = rightPagePath ? new Image() : null;
        let loadedCount = 0;
        const totalImages = rightImg ? 2 : 1;
        
        const onImageLoad = () => {
            loadedCount++;
            if (loadedCount === totalImages) {
                const rightPageHtml = rightImg ? 
                    `<img class="page-image right-page" src="${rightPagePath}" alt="Page ${pageNum + 1}" title="Page ${pageNum + 1}">` : '';
                
                display.innerHTML = `
                    <div class="page-container dual-page">
                        <img class="page-image left-page" src="${leftPagePath}" alt="Page ${pageNum}" title="Page ${pageNum}">
                        ${rightPageHtml}
                    </div>
                    ${this.config.fullscreenEnabled ? '<button class="fullscreen-btn">⛶ Full</button>' : ''}
                `;
                
                if (this.config.fullscreenEnabled) {
                    display.querySelectorAll('.page-image').forEach(img => {
                        img.onclick = () => this.toggleFullscreen();
                    });
                    display.querySelector('.fullscreen-btn').onclick = () => this.toggleFullscreen();
                }
            }
        };
        
        const onImageError = (pageNum) => {
            display.innerHTML = `
                <div class="loading error">Page ${pageNum} not found</div>
                ${this.config.fullscreenEnabled ? '<button class="fullscreen-btn">⛶ Full</button>' : ''}
            `;
        };
        
        leftImg.onload = onImageLoad;
        leftImg.onerror = () => onImageError(pageNum);
        leftImg.src = leftPagePath;
        
        if (rightImg) {
            rightImg.onload = onImageLoad;
            rightImg.onerror = onImageLoad; // Still show left page if right fails
            rightImg.src = rightPagePath;
        }
    }
    
    updateFullscreenPage(pageNum, fullscreenElement) {
        const imagePath = this.getPagePath(pageNum);
        const targetElement = fullscreenElement.id === 'mobile-fullscreen-overlay' 
            ? fullscreenElement.querySelector('.page-container') || fullscreenElement
            : fullscreenElement;
        
        targetElement.innerHTML = '<div style="color: white; font-size: 2em; text-align: center;">Loading...</div>';
        
        const img = new Image();
        img.onload = () => {
            targetElement.innerHTML = `
                <div style="display: flex; justify-content: center; align-items: center; height: 100vh;">
                    <img class="page-image" src="${imagePath}" alt="Page ${pageNum}" style="
                        max-width: 100vw;
                        max-height: 100vh;
                        object-fit: ${this.config.imageFit};
                    ">
                </div>
            `;
        };
        
        img.onerror = () => {
            targetElement.innerHTML = '<div style="color: white; font-size: 2em; text-align: center;">Page not found</div>';
        };
        
        img.src = imagePath;
    }
    
    updateFullscreenDualPage(pageNum, fullscreenElement) {
        const leftPagePath = this.getPagePath(pageNum);
        const rightPagePath = pageNum < this.totalPages ? this.getPagePath(pageNum + 1) : null;
        const isMobileFullscreen = fullscreenElement.id === 'mobile-fullscreen-overlay';
        
        const targetElement = isMobileFullscreen 
            ? fullscreenElement.querySelector('.page-container') || fullscreenElement
            : fullscreenElement;
        
        targetElement.innerHTML = '<div style="color: white; font-size: 2em; text-align: center;">Loading...</div>';
        
        const leftImg = new Image();
        const rightImg = rightPagePath ? new Image() : null;
        let loadedCount = 0;
        const totalImages = rightImg ? 2 : 1;
        
        const onImageLoad = () => {
            loadedCount++;
            if (loadedCount === totalImages) {
                const rightImageHtml = rightImg ? `
                    <img class="page-image right-page" src="${rightPagePath}" alt="Page ${pageNum + 1}" style="
                        max-width: 48vw;
                        max-height: 100vh;
                        object-fit: ${this.config.imageFit};
                        margin: 0 1vw;
                    ">
                ` : '';
                
                targetElement.innerHTML = `
                    <div style="
                        display: flex;
                        justify-content: center;
                        align-items: center;
                        height: 100vh;
                        background: black;
                        gap: 2vw;
                    ">
                        <img class="page-image left-page" src="${leftPagePath}" alt="Page ${pageNum}" style="
                            max-width: 48vw;
                            max-height: 100vh;
                            object-fit: ${this.config.imageFit};
                            margin: 0 1vw;
                        ">
                        ${rightImageHtml}
                    </div>
                `;
            }
        };
        
        leftImg.onload = onImageLoad;
        leftImg.onerror = onImageLoad;
        leftImg.src = leftPagePath;
        
        if (rightImg) {
            rightImg.onload = onImageLoad;
            rightImg.onerror = onImageLoad;
            rightImg.src = rightPagePath;
        }
    }
    
    nextPage() {
        const increment = this.getPageIncrement();
        const nextPage = this.currentPage + increment;
        
        if (nextPage <= this.totalPages) {
            this.loadPageSmart(nextPage);
        }
    }
    
    prevPage() {
        const decrement = this.getPageDecrement();
        const prevPage = this.currentPage - decrement;
        
        if (prevPage >= 1) {
            this.loadPageSmart(prevPage);
        }
    }
    
    getPageIncrement() {
        if (this.pageMode === 'single' || this.currentPage === 1) {
            return 1;
        }
        // In dual mode, skip by 2 unless we're at the last page
        return (this.currentPage + 1 >= this.totalPages) ? 1 : 2;
    }
    
    getPageDecrement() {
        if (this.pageMode === 'single') {
            return 1;
        }
        // In dual mode, go back by 2, but handle cover page special case
        if (this.currentPage <= 3) {
            return this.currentPage - 1; // Go back to page 1 (cover)
        }
        return 2;
    }
    
    goToPage(pageNum) {
        const num = parseInt(pageNum);
        if (num >= 1 && num <= this.totalPages) {
            this.loadPageSmart(num);
        }
    }
    
    loadPageSmart(pageNum) {
        if (document.fullscreenElement) {
            this.changeFullscreenPage(pageNum);
        } else {
            this.loadPage(pageNum);
        }
    }
    
    changeFullscreenPage(pageNum) {
        const fullscreenElement = document.fullscreenElement;
        
        if (fullscreenElement) {
            // Stay in fullscreen and update content
            this.currentPage = pageNum;
            const pageInput = this.$('.page-input');
            if (pageInput) {
                pageInput.value = pageNum;
            }
            this.updateControls();
            
            // Update fullscreen content based on current mode
            if (this.pageMode === 'single' || pageNum === 1) {
                this.updateFullscreenSinglePage(pageNum, fullscreenElement);
            } else {
                this.updateFullscreenDualPage(pageNum, fullscreenElement);
            }
        }
    }
    
    updateFullscreenSinglePage(pageNum, fullscreenElement) {
        const imagePath = this.getPagePath(pageNum);
        
        // Show loading state
        fullscreenElement.innerHTML = '<div style="color: white; font-size: 2em; text-align: center;">Loading...</div>';
        
        const img = new Image();
        img.onload = () => {
            fullscreenElement.innerHTML = `
                <img src="${imagePath}" alt="Page ${pageNum}" style="
                    max-width: 100vw; 
                    max-height: 100vh; 
                    object-fit: ${this.config.imageFit};
                    display: block;
                    margin: auto;
                    background: black;
                ">
            `;
        };
        
        img.onerror = () => {
            fullscreenElement.innerHTML = '<div style="color: red; font-size: 2em; text-align: center;">Failed to load page</div>';
        };
        
        img.src = imagePath;
    }
    
    updateFullscreenDualPage(pageNum, fullscreenElement) {
        const leftPagePath = this.getPagePath(pageNum);
        const rightPagePath = pageNum < this.totalPages ? this.getPagePath(pageNum + 1) : null;
        
        // Show loading state
        fullscreenElement.innerHTML = '<div style="color: white; font-size: 2em; text-align: center;">Loading...</div>';
        
        const leftImg = new Image();
        const rightImg = rightPagePath ? new Image() : null;
        let loadedCount = 0;
        const totalImages = rightImg ? 2 : 1;
        
        const onImageLoad = () => {
            loadedCount++;
            if (loadedCount === totalImages) {
                const rightImageHtml = rightImg ? 
                    `<img src="${rightPagePath}" alt="Page ${pageNum + 1}" style="
                        max-width: 48vw; 
                        max-height: 100vh; 
                        object-fit: ${this.config.imageFit};
                        margin: 0 1vw;
                    ">` : '';
                
                fullscreenElement.innerHTML = `
                    <div style="
                        display: flex; 
                        justify-content: center; 
                        align-items: center; 
                        height: 100vh; 
                        background: black;
                        gap: 2vw;
                    ">
                        <img src="${leftPagePath}" alt="Page ${pageNum}" style="
                            max-width: 48vw; 
                            max-height: 100vh; 
                            object-fit: ${this.config.imageFit};
                            margin: 0 1vw;
                        ">
                        ${rightImageHtml}
                    </div>
                `;
            }
        };
        
        leftImg.onload = onImageLoad;
        leftImg.onerror = onImageLoad; // Continue even if left image fails
        leftImg.src = leftPagePath;
        
        if (rightImg) {
            rightImg.onload = onImageLoad;
            rightImg.onerror = onImageLoad; // Continue even if right image fails  
            rightImg.src = rightPagePath;
        }
    }
    
    toggleFullscreen() {
        const pageContainer = this.$('.page-container');
        if (!pageContainer) return;
        
        if (!document.fullscreenElement && !this._mobileFullscreen) {
            const fullscreenMethod = pageContainer.requestFullscreen || 
                                   pageContainer.webkitRequestFullscreen || 
                                   pageContainer.mozRequestFullScreen || 
                                   pageContainer.msRequestFullscreen;
                                   
            if (fullscreenMethod) {
                fullscreenMethod.call(pageContainer);
            } else {
                // Mobile fallback - use custom overlay
                this.enterMobileFullscreen();
            }
        } else {
            if (this._mobileFullscreen) {
                this.exitMobileFullscreen();
            } else {
                const exitMethod = document.exitFullscreen || 
                                 document.webkitExitFullscreen || 
                                 document.mozCancelFullScreen || 
                                 document.msExitFullscreen;
                                 
                if (exitMethod) {
                    exitMethod.call(document);
                }
            }
        }
    }

    enterMobileFullscreen() {
        if (this._overlay) return;
        
        const overlay = document.createElement('div');
        overlay.id = 'mobile-fullscreen-overlay';
        overlay.style.cssText = `
            position: fixed;
            top: 0;
            left: 0;
            width: 100vw;
            height: 100vh;
            background: black;
            z-index: 10000;
            display: flex;
            align-items: center;
            justify-content: center;
        `;
        
        // Clone current page content
        const pageContainer = this.$('.page-container');
        if (pageContainer) {
            const clonedContent = pageContainer.cloneNode(true);
            
            // Update the fullscreen display
            setTimeout(() => {
                if (this.pageMode === '2-pages' && this.config.allowDualPage) {
                    this.updateFullscreenDualPage(this.currentPage, overlay);
                } else {
                    this.updateFullscreenPage(this.currentPage, overlay);
                }
            }, 50);
            
            overlay.appendChild(clonedContent);
        }
        
        // Add close button
        const closeBtn = document.createElement('button');
        closeBtn.innerHTML = '✕';
        closeBtn.style.cssText = `
            position: absolute;
            top: 20px;
            right: 20px;
            background: rgba(255,255,255,0.2);
            color: white;
            border: none;
            padding: 10px 15px;
            font-size: 18px;
            border-radius: 5px;
            cursor: pointer;
            z-index: 10001;
            min-width: 44px;
            min-height: 44px;
        `;
        closeBtn.onclick = () => this.exitMobileFullscreen();
        overlay.appendChild(closeBtn);
        
        // Add touch navigation
        this.addMobileFullscreenTouchControls(overlay);
        
        document.body.appendChild(overlay);
        document.body.style.overflow = 'hidden';
        this._overlay = overlay;
        
        // Mark as mobile fullscreen
        this._mobileFullscreen = true;
    }

    exitMobileFullscreen() {
        const overlay = this._overlay;
        if (overlay) {
            overlay.remove();
            this._overlay = null;
            document.body.style.overflow = '';
            this._mobileFullscreen = false;
        }
    }

    addMobileFullscreenTouchControls(overlay) {
        let startX = 0;
        let startY = 0;
        
        // Add navigation buttons
        const prevBtn = document.createElement('button');
        prevBtn.innerHTML = '←';
        prevBtn.style.cssText = `
            position: absolute;
            left: 20px;
            top: 50%;
            transform: translateY(-50%);
            background: rgba(255,255,255,0.2);
            color: white;
            border: none;
            padding: 15px 20px;
            font-size: 24px;
            border-radius: 50%;
            cursor: pointer;
            z-index: 10001;
            width: 60px;
            height: 60px;
            display: flex;
            align-items: center;
            justify-content: center;
            min-width: 44px;
            min-height: 44px;
        `;
        prevBtn.onclick = (e) => {
            e.stopPropagation();
            this.prevPage();
        };
        
        const nextBtn = document.createElement('button');
        nextBtn.innerHTML = '→';
        nextBtn.style.cssText = `
            position: absolute;
            right: 20px;
            top: 50%;
            transform: translateY(-50%);
            background: rgba(255,255,255,0.2);
            color: white;
            border: none;
            padding: 15px 20px;
            font-size: 24px;
            border-radius: 50%;
            cursor: pointer;
            z-index: 10001;
            width: 60px;
            height: 60px;
            display: flex;
            align-items: center;
            justify-content: center;
            min-width: 44px;
            min-height: 44px;
        `;
        nextBtn.onclick = (e) => {
            e.stopPropagation();
            this.nextPage();
        };
        
        overlay.appendChild(prevBtn);
        overlay.appendChild(nextBtn);
        
        // Add swipe gesture support
        overlay.addEventListener('touchstart', (e) => {
            startX = e.touches[0].clientX;
            startY = e.touches[0].clientY;
        }, { passive: true });
        
        overlay.addEventListener('touchend', (e) => {
            if (!startX || !startY) return;
            
            const endX = e.changedTouches[0].clientX;
            const endY = e.changedTouches[0].clientY;
            
            const diffX = startX - endX;
            const diffY = startY - endY;
            
            // Only trigger if horizontal swipe is dominant
            if (Math.abs(diffX) > Math.abs(diffY) && Math.abs(diffX) > 50) {
                if (diffX > 0) {
                    // Swipe left - next page
                    this.nextPage();
                } else {
                    // Swipe right - previous page
                    this.prevPage();
                }
            }
            
            startX = 0;
            startY = 0;
        }, { passive: true });
        
        // Add tap to center for next page
        const contentArea = overlay.querySelector('.page-container');
        if (contentArea) {
            contentArea.addEventListener('click', (e) => {
                const rect = contentArea.getBoundingClientRect();
                const clickX = e.clientX - rect.left;
                const width = rect.width;
                
                // If tap is in center 60% of screen, go to next page
                if (clickX > width * 0.2 && clickX < width * 0.8) {
                    this.nextPage();
                }
            });
        }
    }
    
    updateControls() {
        const prevBtn = this.$('.prev-btn');
        const nextBtn = this.$('.next-btn');
        const pageInput = this.$('.page-input');
        
        if (prevBtn) prevBtn.disabled = (this.currentPage <= 1);
        if (nextBtn) nextBtn.disabled = (this.currentPage >= this.totalPages);
        if (pageInput) pageInput.value = this.currentPage;
    }
    
    bindEvents() {
        // Navigation buttons
        this.$('.prev-btn')?.addEventListener('click', () => this.prevPage());
        this.$('.next-btn')?.addEventListener('click', () => this.nextPage());
        
        // Page mode toggle buttons
        this.$('.single-page-btn')?.addEventListener('click', () => this.setPageMode('single'));
        this.$('.dual-page-btn')?.addEventListener('click', () => this.setPageMode('dual'));
        
        // Page input
        this.$('.page-input')?.addEventListener('change', (e) => {
            this.goToPage(e.target.value);
        });
        
        // Chapter and share buttons
        this.container.querySelectorAll('.chapter-btn').forEach(btn => {
            btn.addEventListener('click', () => this.goToPage(Number(btn.dataset.page)));
        });
        this.$('.share-twitter-btn')?.addEventListener('click', () => this.shareToTwitter());
        this.$('.share-reddit-btn')?.addEventListener('click', () => this.shareToReddit());
        
        // With several flipbooks on a page, the keyboard drives the one used last
        // (the first one created until the user clicks or tabs into another).
        if (!ImageFlipbook.activeInstance) ImageFlipbook.activeInstance = this;
        const activate = () => { ImageFlipbook.activeInstance = this; };
        this.container.addEventListener('pointerdown', activate);
        this.container.addEventListener('focusin', activate);
        
        // Keyboard navigation
        document.addEventListener('keydown', (e) => {
            if (ImageFlipbook.activeInstance !== this) return;
            if (e.target.tagName === 'INPUT') return;
            
            switch(e.key) {
                case 'ArrowLeft':
                case 'ArrowUp':
                    this.prevPage();
                    break;
                case 'ArrowRight':
                case 'ArrowDown':
                case ' ':
                    e.preventDefault();
                    this.nextPage();
                    break;
                case 'Home':
                    this.goToPage(1);
                    break;
                case 'End':
                    this.goToPage(this.totalPages);
                    break;
                case 'f':
                case 'F':
                    if (this.config.fullscreenEnabled) {
                        this.toggleFullscreen();
                    }
                    break;
            }
        });
        
        // Fullscreen change events
        document.addEventListener('fullscreenchange', () => this.handleFullscreenChange());
        document.addEventListener('webkitfullscreenchange', () => this.handleFullscreenChange());
        document.addEventListener('mozfullscreenchange', () => this.handleFullscreenChange());
        document.addEventListener('msfullscreenchange', () => this.handleFullscreenChange());
        
        // Kept for backward compatibility: pages may call window.flipbook directly.
        // The library itself no longer uses it. With several flipbooks it is the last one created.
        window.flipbook = this;
    }
    
    handleFullscreenChange() {
        const isFullscreen = document.fullscreenElement || 
                           document.webkitFullscreenElement || 
                           document.mozFullScreenElement || 
                           document.msFullscreenElement;
                           
        if (!isFullscreen) {
            // Exited fullscreen - update the background page
            this.loadPage(this.currentPage);
        }
    }
    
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
    
    loadPageMode() {
        // If dual page is disabled by creator, always use single
        if (!this.config.allowDualPage) {
            return 'single';
        }
        
        // Check localStorage first
        const saved = localStorage.getItem('flipbook-page-mode');
        if (saved === 'single' || saved === 'dual') {
            return saved;
        }
        
        // Smart default based on screen size
        return window.innerWidth >= 768 ? 'dual' : 'single';
    }
    
    savePageMode() {
        localStorage.setItem('flipbook-page-mode', this.pageMode);
    }
    
    setPageMode(mode) {
        if (mode === this.pageMode) return; // No change needed
        
        // Respect creator's dual page setting
        if (mode === 'dual' && !this.config.allowDualPage) {
            return; // Don't allow dual page if disabled
        }
        
        this.pageMode = mode;
        this.savePageMode();
        
        // Update button states
        const singleBtn = this.$('.single-page-btn');
        const dualBtn = this.$('.dual-page-btn');
        
        if (singleBtn && dualBtn) {
            singleBtn.classList.toggle('active', mode === 'single');
            dualBtn.classList.toggle('active', mode === 'dual');
        }
        
        // Reload current page with new mode
        this.loadPage(this.currentPage);
    }
    
    togglePageMode() {
        // Keep this method for backwards compatibility
        this.setPageMode(this.pageMode === 'single' ? 'dual' : 'single');
    }
    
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
                max-width: 1000px;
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
                margin-bottom: 30px;
            }
            
            .flipbook-title {
                font-size: 2.5em;
                margin: 0;
                text-shadow: 2px 2px 4px rgba(0,0,0,0.5);
            }
            
            .flipbook-viewer {
                display: flex;
                justify-content: center;
                margin-bottom: 20px;
            }
            
            .page-display {
                position: relative;
                background: #f4f1e8;
                width: 80vw;
                max-width: 1200px;
                height: 60vh;
                max-height: 600px;
                border: 3px solid #8B4513;
                border-radius: 10px;
                overflow: hidden;
                display: flex;
                align-items: center;
                justify-content: center;
            }
            
            .page-container {
                display: flex;
                align-items: center;
                justify-content: center;
                width: 100%;
                height: 100%;
                gap: 10px;
            }
            
            .page-container.single-page {
                gap: 0;
            }
            
            .page-container.dual-page {
                gap: 10px;
            }
            
            .page-image {
                object-fit: contain;
                cursor: pointer;
                transition: transform 0.2s ease;
            }
            
            .single-page .page-image {
                max-width: 100%;
                max-height: 100%;
                object-fit: ${this.config.imageFit};
            }
            
            .dual-page .page-image {
                max-width: 48%;
                max-height: 100%;
                border: 1px solid #ccc;
                border-radius: 5px;
                object-fit: ${this.config.imageFit};
            }
            
            .page-image:hover {
                transform: scale(1.02);
            }
            
            .loading {
                font-size: 1.2em;
                color: #666;
                text-align: center;
            }
            
            .loading.error {
                color: #d32f2f;
            }
            
            .fullscreen-btn {
                position: absolute;
                top: 10px;
                right: 10px;
                background: rgba(0,0,0,0.7);
                color: white;
                border: none;
                padding: 8px 12px;
                border-radius: 5px;
                cursor: pointer;
                font-size: 14px;
            }
            
            .fullscreen-btn:hover {
                background: rgba(0,0,0,0.9);
            }
            
            .flipbook-controls {
                text-align: center;
            }
            
            .nav-controls {
                display: flex;
                align-items: center;
                justify-content: center;
                gap: 15px;
                margin-bottom: 15px;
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
            
            .toggle-btn.active:hover {
                background: #1976D2;
            }
            
            .flipbook-wrapper[data-theme="medieval"] .toggle-label {
                color: #d4af37;
            }
            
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
            
            .social-btn {
                background: #1da1f2;
            }
            
            .social-btn:hover {
                background: #0d8bd9;
            }
            
            /* Responsive Design */
            @media (max-width: 768px) {
                .flipbook-wrapper {
                    padding: 10px;
                }
                
                .flipbook-title {
                    font-size: 1.8em;
                }
                
                .page-display {
                    width: 95vw;
                    height: 50vh;
                }
                
                /* Force single page mode on mobile for dual pages */
                .dual-page .page-image {
                    max-width: 100%;
                    border: none;
                    border-radius: 0;
                }
                
                .dual-page {
                    flex-direction: column;
                    gap: 5px;
                }
                
                .nav-controls {
                    flex-wrap: wrap;
                    gap: 12px;
                    justify-content: center;
                    padding: 15px 10px;
                }
                
                /* Touch-friendly navigation buttons (minimum 44px target) */
                .nav-button {
                    font-size: 16px;
                    padding: 12px 18px;
                    min-width: 44px;
                    min-height: 44px;
                    border-radius: 8px;
                    touch-action: manipulation; /* Disable double-tap zoom */
                }
                
                /* Page input field */
                .page-input {
                    font-size: 16px;
                    padding: 12px 8px;
                    min-height: 44px;
                    width: 70px;
                    text-align: center;
                    border-radius: 6px;
                    border: 2px solid #ddd;
                }
                
                /* Page mode toggle - bottom row if enabled */
                .page-mode-toggle {
                    order: 3;
                    flex-basis: 100%;
                    margin-top: 15px;
                    justify-content: center;
                    gap: 15px;
                }
                
                .toggle-label {
                    font-size: 16px;
                    font-weight: bold;
                    align-self: center;
                }
                
                .toggle-btn {
                    font-size: 15px;
                    padding: 12px 20px;
                    min-width: 80px;
                    min-height: 44px;
                    border-radius: 8px;
                    touch-action: manipulation;
                }
                
                /* Chapter and social buttons */
                .chapter-nav, .social-buttons {
                    justify-content: center;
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
                
                /* Fullscreen button */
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

// Export for both ES6 modules and CommonJS
if (typeof module !== 'undefined' && module.exports) {
    module.exports = ImageFlipbook;
} else if (typeof define === 'function' && define.amd) {
    define(() => ImageFlipbook);
} else {
    window.ImageFlipbook = ImageFlipbook;
}