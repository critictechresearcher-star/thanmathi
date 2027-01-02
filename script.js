/* ==========================================================================
   Thanmathi Exports — Modular Storefront Controller
   ========================================================================== */
(function () {
    const CART_KEY = 'thanmathi_cart_v1';
    const WISH_KEY = 'thanmathi_wishlist_v1';
    const products = (typeof catalogProducts !== 'undefined') ? catalogProducts : [];
    const phone = (typeof whatsappNumber !== 'undefined') ? whatsappNumber : '919940415151';

    let activeCategory = 'All';
    let searchQuery = '';
    let sortMode = 'default';
    let cart = loadJson(CART_KEY, []);
    let wishlist = new Set(loadJson(WISH_KEY, []));
    let currentModalProduct = null;
    let modalQty = 1;

    function loadJson(key, fallback) {
        try {
            const raw = localStorage.getItem(key);
            return raw ? JSON.parse(raw) : fallback;
        } catch {
            return fallback;
        }
    }

    function saveJson(key, val) {
        try {
            localStorage.setItem(key, JSON.stringify(val));
        } catch {
            // Ignore storage errors
        }
    }

    function parsePrice(priceStr) {
        const match = String(priceStr || '').replace(/,/g, '').match(/[\d.]+/);
        return match ? parseFloat(match[0]) : null;
    }

    function showToast(msg) {
        const toast = document.getElementById('ecom-toast');
        if (!toast) return;
        toast.textContent = msg;
        toast.classList.add('show');
        clearTimeout(toast._timer);
        toast._timer = setTimeout(() => toast.classList.remove('show'), 2500);
    }

    /* ------------------------------------------------------------------
       Categories Setup (Header Dropdown, Circular Badges, Left Sidebar)
       ------------------------------------------------------------------ */
    const priorityCats = ['All', 'Cooking Oil', 'Areca Plates', 'Coconut Shells'];
    const categories = [...new Set([...priorityCats, ...products.map(p => p.category)])];

    function getCategoryImage(cat) {
        if (cat === 'All') return 'Compressed images/logo com.png';
        const match = products.find(p => p.category === cat && p.images && p.images[0]);
        return match ? match.images[0] : 'Imges/2nd.jpg';
    }

    function selectCategory(cat, shouldScroll) {
        activeCategory = cat;
        syncCategoryUI();
        renderProductGrid();
        if (shouldScroll) {
            const el = document.getElementById('collections');
            if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    }

   function syncCategoryUI() {
        document.querySelectorAll('[data-cat-btn]').forEach(el => {
            el.classList.toggle('active', el.dataset.catBtn === activeCategory);
        });

        // Selected category name & count-ah Top Dropdown button-la dynamic-ah update pannum
        const shopCatLabel = document.getElementById('shop-cat-label');
        if (shopCatLabel) {
            const label = activeCategory === 'All' ? 'All Products' : activeCategory;
            const count = activeCategory === 'All'
                ? products.length
                : products.filter(p => p.category === activeCategory).length;
            shopCatLabel.textContent = `${label} (${count})`;
        }
    }

    function buildCategoryUI() {
        const headerMenu = document.getElementById('header-cat-menu');
        const circleStrip = document.getElementById('category-circles-strip');
        const shopCatMenu = document.getElementById('shop-cat-menu');

        categories.forEach(cat => {
            const label = cat === 'All' ? 'All Products' : cat;
            const count = cat === 'All' ? products.length : products.filter(p => p.category === cat).length;

            if (headerMenu) {
                const li = document.createElement('li');
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.textContent = label;
                btn.dataset.catBtn = cat;
                btn.addEventListener('click', () => {
                    selectCategory(cat, true);
                    toggleHeaderDropdown(false);
                });
                li.appendChild(btn);
                headerMenu.appendChild(li);
            }

            if (circleStrip) {
                const item = document.createElement('button');
                item.type = 'button';
                item.className = 'cat-circle-item';
                item.dataset.catBtn = cat;
                item.innerHTML = `
                    <div class="cat-circle-badge">
                        <img src="${getCategoryImage(cat)}" alt="${label}" loading="lazy" onerror="this.src='Imges/2nd.jpg'">
                    </div>
                    <span class="cat-circle-label">${label}</span>
                `;
                item.addEventListener('click', () => selectCategory(cat, true));
                circleStrip.appendChild(item);
            }

            if (shopCatMenu) {
                const li = document.createElement('li');
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'shop-cat-option';
                btn.dataset.catBtn = cat;
                btn.innerHTML = `<span>${label}</span><span class="shop-cat-count">${count}</span>`;
                btn.addEventListener('click', () => {
                    selectCategory(cat, false);
                    toggleShopCatDropdown(false);
                });
                li.appendChild(btn);
                shopCatMenu.appendChild(li);
            }
        });

        syncCategoryUI();
    }

   /* ------------------------------------------------------------------
       Shop Section Top Category Dropdown (Click Only)
       ------------------------------------------------------------------ */
    const shopCatBtn = document.getElementById('shop-cat-btn');
    const shopCatMenu = document.getElementById('shop-cat-menu');

    function toggleShopCatDropdown(open) {
        if (!shopCatBtn || !shopCatMenu) return;
        shopCatBtn.setAttribute('aria-expanded', String(open));
        if (open) shopCatMenu.removeAttribute('hidden');
        else shopCatMenu.setAttribute('hidden', '');
    }

    if (shopCatBtn && shopCatMenu) {
        shopCatBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            const isOpen = shopCatBtn.getAttribute('aria-expanded') === 'true';
            toggleShopCatDropdown(!isOpen);
        });
        document.addEventListener('click', (e) => {
            if (!shopCatBtn.contains(e.target) && !shopCatMenu.contains(e.target)) {
                toggleShopCatDropdown(false);
            }
        });
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') toggleShopCatDropdown(false);
        });
    }

    /* ------------------------------------------------------------------
       Product Grid Rendering, Filtering & Sorting
       ------------------------------------------------------------------ */
    function getFilteredProducts() {
        const q = searchQuery.trim().toLowerCase();
        let list = products.filter(p => {
            const matchCat = activeCategory === 'All' || p.category === activeCategory;
            const matchSearch = !q ||
                p.name.toLowerCase().includes(q) ||
                p.category.toLowerCase().includes(q) ||
                p.description.toLowerCase().includes(q);
            return matchCat && matchSearch;
        });

        if (sortMode === 'price-asc') {
            list = [...list].sort((a, b) => (parsePrice(a.price) ?? Infinity) - (parsePrice(b.price) ?? Infinity));
        } else if (sortMode === 'price-desc') {
            list = [...list].sort((a, b) => (parsePrice(b.price) ?? -1) - (parsePrice(a.price) ?? -1));
        } else {
            list = [...list].sort((a, b) => categories.indexOf(a.category) - categories.indexOf(b.category));
        }
        return list;
    }

    function renderProductGrid() {
        const grid = document.getElementById('home-products-grid');
        const countEl = document.getElementById('shop-result-count');
        if (!grid) return;

        const items = getFilteredProducts();
        const catLabel = activeCategory === 'All' ? 'All Products' : activeCategory;
        if (countEl) {
            countEl.textContent = `Showing ${items.length} of ${products.length} products (${catLabel})`;
        }

        grid.innerHTML = '';
        if (items.length === 0) {
            grid.innerHTML = '<div style="grid-column:1/-1;text-align:center;padding:48px 16px;color:var(--color-text-muted);">No matching products found. Try clearing your search or selecting All Products.</div>';
            return;
        }

        const frag = document.createDocumentFragment();
        items.forEach((p, idx) => {
            const card = document.createElement('article');
            card.className = 'product-card';
            card.style.animationDelay = `${Math.min(idx, 12) * 0.035}s`;
            const isWished = wishlist.has(p.id);
            const imgSrc = (p.images && p.images[0]) ? p.images[0] : 'Imges/2nd.jpg';

            card.innerHTML = `
                <div class="product-img-stage">
                    <button type="button" class="wishlist-float-btn ${isWished ? 'active' : ''}" aria-label="Toggle wishlist" title="Save to wishlist">
                        <i class="${isWished ? 'fas' : 'far'} fa-heart"></i>
                    </button>
                    <img src="${imgSrc}" alt="${p.name}" loading="lazy" decoding="async" onerror="this.src='Imges/2nd.jpg'">
                </div>
                <div class="product-card-body">
                    <span class="product-cat-label">${p.category}</span>
                    <h3 class="product-card-title">${p.name}</h3>
                    <div class="product-card-price">${p.price}</div>
                    <div class="product-card-actions">
                        <button type="button" class="product-add-btn">Add to Cart</button>
                        <a href="product.html?id=${p.id}" class="product-view-btn">View Cart</a>
                    </div>
                </div>
            `;

            card.querySelector('.wishlist-float-btn').addEventListener('click', (e) => {
                e.stopPropagation();
                toggleWishlist(p.id);
            });
            card.querySelector('.product-img-stage').addEventListener('click', () => {
                window.location.href = `product.html?id=${p.id}`;
            });
            card.querySelector('.product-card-title').addEventListener('click', () => {
                window.location.href = `product.html?id=${p.id}`;
            });
            card.querySelector('.product-add-btn').addEventListener('click', () => addToCart(p.id, 1));

            frag.appendChild(card);
        });
        grid.appendChild(frag);
    }

    /* ------------------------------------------------------------------
       Search, Sort, Grid/List Toggle & Footer Category Links
       ------------------------------------------------------------------ */
    function bindFilterControls() {
        const dForm = document.getElementById('desktop-search-form');
        const dInput = document.getElementById('desktop-search-input');
        const mForm = document.getElementById('mobile-search-form');
        const mInput = document.getElementById('mobile-search-input');

        const handleSearch = (val, scroll) => {
            searchQuery = val;
            if (dInput && dInput.value !== val) dInput.value = val;
            if (mInput && mInput.value !== val) mInput.value = val;
            renderProductGrid();
            if (scroll) {
                const el = document.getElementById('collections');
                if (el) el.scrollIntoView({ behavior: 'smooth' });
            }
        };

        if (dInput) dInput.addEventListener('input', () => handleSearch(dInput.value, false));
        if (mInput) mInput.addEventListener('input', () => handleSearch(mInput.value, false));
        if (dForm) dForm.addEventListener('submit', (e) => { e.preventDefault(); handleSearch(dInput.value, true); });
        if (mForm) mForm.addEventListener('submit', (e) => { e.preventDefault(); handleSearch(mInput.value, true); });

        const sortSelect = document.getElementById('sort-select');
        if (sortSelect) {
            sortSelect.addEventListener('change', () => {
                sortMode = sortSelect.value;
                renderProductGrid();
            });
        }

        const gridBtn = document.getElementById('view-grid-btn');
        const listBtn = document.getElementById('view-list-btn');
        const grid = document.getElementById('home-products-grid');
        if (gridBtn && listBtn && grid) {
            gridBtn.addEventListener('click', () => {
                grid.classList.remove('list-view');
                gridBtn.classList.add('active');
                listBtn.classList.remove('active');
            });
            listBtn.addEventListener('click', () => {
                grid.classList.add('list-view');
                listBtn.classList.add('active');
                gridBtn.classList.remove('active');
            });
        }

        const viewAllBtn = document.getElementById('cat-view-all-btn');
        if (viewAllBtn) viewAllBtn.addEventListener('click', () => selectCategory('All', true));

        document.querySelectorAll('[data-footer-cat]').forEach(link => {
            link.addEventListener('click', () => selectCategory(link.dataset.footerCat, true));
        });
    }

    /* ------------------------------------------------------------------
       Cart & Wishlist State + Slide-Over Drawers
       ------------------------------------------------------------------ */
    function updateBadges(popCart) {
        const cartBadge = document.getElementById('cart-count-badge');
        const drawerCount = document.getElementById('cart-drawer-count');
        const wishBadge = document.getElementById('wishlist-count-badge');
        const totalQty = cart.reduce((sum, item) => sum + item.qty, 0);

        if (cartBadge) {
            cartBadge.textContent = totalQty;
            if (popCart) {
                cartBadge.classList.remove('pop');
                void cartBadge.offsetWidth;
                cartBadge.classList.add('pop');
            }
        }
        if (drawerCount) drawerCount.textContent = totalQty;
        if (wishBadge) wishBadge.textContent = wishlist.size;
    }

    function addToCart(productId, qty) {
        const count = Math.max(1, parseInt(qty, 10) || 1);
        const existing = cart.find(x => x.id === productId);
        if (existing) existing.qty += count;
        else cart.push({ id: productId, qty: count });
        saveJson(CART_KEY, cart);
        updateBadges(true);
        renderCartDrawer();
        const p = products.find(x => x.id === productId);
        showToast(`Added ${count} × ${p ? p.name : 'item'} to cart`);
    }

    function renderCartDrawer() {
        const container = document.getElementById('cart-drawer-items');
        const totalEl = document.getElementById('cart-drawer-total');
        if (!container || !totalEl) return;

        if (cart.length === 0) {
            container.innerHTML = '<p style="text-align:center;color:var(--color-text-muted);margin-top:40px;">Your cart is empty. Add products to order via WhatsApp.</p>';
            totalEl.textContent = '₹0.00';
            return;
        }

        let numericTotal = 0;
        let hasQuote = false;
        container.innerHTML = '';

        cart.forEach(item => {
            const p = products.find(x => x.id === item.id);
            if (!p) return;
            const unit = parsePrice(p.price);
            if (unit !== null) numericTotal += unit * item.qty;
            else hasQuote = true;

            const row = document.createElement('div');
            row.className = 'drawer-item';
            row.innerHTML = `
                <img src="${(p.images && p.images[0]) || 'Imges/2nd.jpg'}" alt="${p.name}" onerror="this.src='Imges/2nd.jpg'">
                <div style="flex:1;min-width:0;">
                    <div style="font-size:0.88rem;font-weight:700;margin-bottom:4px;">${p.name}</div>
                    <div style="font-size:0.82rem;font-weight:700;color:var(--color-primary);margin-bottom:8px;">${p.price}</div>
                    <div class="qty-stepper">
                        <button type="button" data-delta="-1" aria-label="Decrease">-</button>
                        <span>${item.qty}</span>
                        <button type="button" data-delta="1" aria-label="Increase">+</button>
                    </div>
                </div>
                <button type="button" class="drawer-close-btn" aria-label="Remove item" title="Remove">
                    <i class="fas fa-trash-alt" style="font-size:0.85rem;"></i>
                </button>
            `;
            row.querySelectorAll('.qty-stepper button').forEach(btn => {
                btn.addEventListener('click', () => {
                    item.qty += parseInt(btn.dataset.delta, 10);
                    if (item.qty <= 0) cart = cart.filter(x => x.id !== item.id);
                    saveJson(CART_KEY, cart);
                    updateBadges(false);
                    renderCartDrawer();
                });
            });
            row.querySelector('.drawer-close-btn').addEventListener('click', () => {
                cart = cart.filter(x => x.id !== item.id);
                saveJson(CART_KEY, cart);
                updateBadges(false);
                renderCartDrawer();
            });
            container.appendChild(row);
        });

        totalEl.textContent = hasQuote && numericTotal === 0
            ? 'Quote on WhatsApp'
            : (hasQuote ? `₹${numericTotal.toFixed(2)} + Quote items` : `₹${numericTotal.toFixed(2)}`);
    }

    function toggleWishlist(productId) {
        if (wishlist.has(productId)) {
            wishlist.delete(productId);
            showToast('Removed from wishlist');
        } else {
            wishlist.add(productId);
            showToast('Saved to wishlist');
        }
        saveJson(WISH_KEY, [...wishlist]);
        updateBadges(false);
        renderProductGrid();
        renderWishlistDrawer();
        if (currentModalProduct && currentModalProduct.id === productId) {
            updateModalWishlistBtn();
        }
    }

    function renderWishlistDrawer() {
        const container = document.getElementById('wishlist-drawer-items');
        if (!container) return;
        if (wishlist.size === 0) {
            container.innerHTML = '<p style="text-align:center;color:var(--color-text-muted);margin-top:40px;">No saved items yet.</p>';
            return;
        }
        container.innerHTML = '';
        wishlist.forEach(id => {
            const p = products.find(x => x.id === id);
            if (!p) return;
            const row = document.createElement('div');
            row.className = 'drawer-item';
            row.innerHTML = `
                <img src="${(p.images && p.images[0]) || 'Imges/2nd.jpg'}" alt="${p.name}" onerror="this.src='Imges/2nd.jpg'">
                <div style="flex:1;min-width:0;">
                    <div style="font-size:0.88rem;font-weight:700;">${p.name}</div>
                    <div style="font-size:0.82rem;font-weight:700;color:var(--color-primary);margin:4px 0 8px;">${p.price}</div>
                    <button type="button" class="btn btn-primary" style="padding:6px 14px;font-size:0.78rem;">Add to Cart</button>
                </div>
                <button type="button" class="drawer-close-btn" aria-label="Remove">&times;</button>
            `;
            row.querySelector('.btn-primary').addEventListener('click', () => addToCart(p.id, 1));
            row.querySelector('.drawer-close-btn').addEventListener('click', () => toggleWishlist(p.id));
            container.appendChild(row);
        });
    }

    function checkoutWhatsApp() {
        if (cart.length === 0) {
            showToast('Your cart is empty');
            return;
        }
        const lines = ['Hello Thanmathi Exports! I would like to order:'];
        cart.forEach(item => {
            const p = products.find(x => x.id === item.id);
            if (p) lines.push(`- ${p.name} (Qty: ${item.qty}) — ${p.price}`);
        });
        window.open(`https://wa.me/${phone}?text=${encodeURIComponent(lines.join('\n'))}`, '_blank');
    }

    function openDrawer(drawerId, backdropId) {
        document.getElementById(backdropId)?.classList.add('open');
        document.getElementById(drawerId)?.classList.add('open');
        document.body.style.overflow = 'hidden';
    }

    function closeAllOverlays() {
        ['cart-drawer', 'cart-backdrop', 'wishlist-drawer', 'wishlist-backdrop', 'pv-modal', 'pv-backdrop', 'mobile-drawer', 'mobile-drawer-backdrop']
            .forEach(id => document.getElementById(id)?.classList.remove('open'));
        document.body.style.overflow = '';
    }

    /* ------------------------------------------------------------------
       Product Detail Quick-View Modal
       ------------------------------------------------------------------ */
    function updateModalWishlistBtn() {
        const btn = document.getElementById('pv-wishlist-btn');
        if (!btn || !currentModalProduct) return;
        const wished = wishlist.has(currentModalProduct.id);
        btn.innerHTML = `<i class="${wished ? 'fas' : 'far'} fa-heart" style="color:${wished ? 'var(--color-badge-sale)' : 'inherit'};"></i>`;
    }

    function renderModalTab(tab) {
        const content = document.getElementById('pv-tab-content');
        if (!content || !currentModalProduct) return;
        document.querySelectorAll('.pv-tab-btn').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));

        if (tab === 'desc') {
            content.textContent = currentModalProduct.description;
        } else if (tab === 'specs') {
            content.textContent = `Category: ${currentModalProduct.category} • Crafted by Thanmathi Exports, Southern Tamil Nadu, India. Eco-friendly, sustainable & natural.`;
        } else {
            content.textContent = `Order directly via WhatsApp (+91 99404 15151) or email info@thanmathiexports.com for retail and wholesale inquiries.`;
        }
    }

    function openProductModal(productId) {
        const p = products.find(x => x.id === productId);
        if (!p) return;
        currentModalProduct = p;
        modalQty = 1;

        document.getElementById('pv-cat').textContent = p.category;
        document.getElementById('pv-title').textContent = p.name;
        document.getElementById('pv-price').textContent = p.price;
        document.getElementById('pv-qty-val').textContent = '1';

        const imgs = (p.images && p.images.length) ? p.images : ['Imges/2nd.jpg'];
        const mainImg = document.getElementById('pv-main-img');
        mainImg.src = imgs[0];
        mainImg.alt = p.name;

        const thumbsDiv = document.getElementById('pv-thumbs');
        thumbsDiv.innerHTML = '';
        if (imgs.length > 1) {
            imgs.forEach((src, i) => {
                const t = document.createElement('img');
                t.src = src;
                t.alt = `${p.name} view ${i + 1}`;
                t.className = `pv-thumb ${i === 0 ? 'active' : ''}`;
                t.addEventListener('click', () => {
                    mainImg.src = src;
                    thumbsDiv.querySelectorAll('.pv-thumb').forEach(x => x.classList.remove('active'));
                    t.classList.add('active');
                });
                thumbsDiv.appendChild(t);
            });
        }

        const msg = encodeURIComponent(`Hello Thanmathi Exports! I am interested in:\n\n*Item:* ${p.name}\n*Price:* ${p.price}`);
        document.getElementById('pv-whatsapp-link').href = `https://wa.me/${phone}?text=${msg}`;

        updateModalWishlistBtn();
        renderModalTab('desc');
        openDrawer('pv-modal', 'pv-backdrop');
    }

    function bindModalAndDrawers() {
        document.getElementById('open-cart-btn')?.addEventListener('click', () => { renderCartDrawer(); openDrawer('cart-drawer', 'cart-backdrop'); });
        document.getElementById('open-wishlist-btn')?.addEventListener('click', () => { renderWishlistDrawer(); openDrawer('wishlist-drawer', 'wishlist-backdrop'); });

        document.getElementById('cart-close-btn')?.addEventListener('click', closeAllOverlays);
        document.getElementById('cart-backdrop')?.addEventListener('click', closeAllOverlays);
        document.getElementById('wishlist-close-btn')?.addEventListener('click', closeAllOverlays);
        document.getElementById('wishlist-backdrop')?.addEventListener('click', closeAllOverlays);
        document.getElementById('pv-close')?.addEventListener('click', closeAllOverlays);
        document.getElementById('pv-backdrop')?.addEventListener('click', closeAllOverlays);

        document.getElementById('cart-clear-btn')?.addEventListener('click', () => {
            cart = [];
            saveJson(CART_KEY, cart);
            updateBadges(false);
            renderCartDrawer();
        });
        document.getElementById('cart-whatsapp-checkout')?.addEventListener('click', checkoutWhatsApp);

        document.getElementById('pv-qty-minus')?.addEventListener('click', () => {
            modalQty = Math.max(1, modalQty - 1);
            document.getElementById('pv-qty-val').textContent = modalQty;
        });
        document.getElementById('pv-qty-plus')?.addEventListener('click', () => {
            modalQty += 1;
            document.getElementById('pv-qty-val').textContent = modalQty;
        });
        document.getElementById('pv-add-cart')?.addEventListener('click', () => {
            if (currentModalProduct) addToCart(currentModalProduct.id, modalQty);
        });
        document.getElementById('pv-wishlist-btn')?.addEventListener('click', () => {
            if (currentModalProduct) toggleWishlist(currentModalProduct.id);
        });
        document.querySelectorAll('.pv-tab-btn').forEach(btn => {
            btn.addEventListener('click', () => renderModalTab(btn.dataset.tab));
        });

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                closeAllOverlays();
                toggleHeaderDropdown(false);
            }
        });
    }

    /* ------------------------------------------------------------------
       Hero Carousel, Mobile Menu, Scroll Reveal & Contact Form
       ------------------------------------------------------------------ */
    function initHeroCarousel() {
        const featuredRotations = [
            { cat: 'Cooking Oil', label: 'Featured: Cooking Oil', icon: '🥥', img: 'products images for shop/coconut oil.jpg' },
            { cat: 'Areca Plates', label: 'Featured: Areca Plates', icon: '🍽️', img: 'products images for shop/areca plates 12 8 5 inch.jpg' },
            { cat: 'Coconut Shells', label: 'Featured: Coconut Shells', icon: '🥥', img: 'products images for shop/coconut shell.jpg' },
            { cat: 'Agarbathi', label: 'Featured: Agarbathi', icon: '🪔', img: 'products images for shop/panjakavya agarbatti info.jpg' },
            { cat: 'Roll On Perfume', label: 'Featured: Roll On Perfume', icon: '🌸', img: 'products images for shop/halo pure chandana roll on perfume.jpg' }
        ];

        const navBtn = document.getElementById('nav-rotating-product');
        const navLabel = document.getElementById('nav-rot-label');
        const navIcon = navBtn ? navBtn.querySelector('.nav-rot-icon') : null;
        const heroCard = document.getElementById('hero-rotator-card');
        const heroImg = document.getElementById('hero-rotator-img');
        const heroCaption = document.getElementById('hero-rotator-caption');

        let rotIdx = 0;
        function applyRotation(idx) {
            const item = featuredRotations[idx % featuredRotations.length];
            if (navLabel) navLabel.textContent = item.label;
            if (navIcon) navIcon.textContent = item.icon;
            if (heroImg) heroImg.src = item.img;
            if (heroCaption) heroCaption.textContent = item.cat;
        }

        if (navBtn) {
            navBtn.addEventListener('click', () => {
                selectCategory(featuredRotations[rotIdx % featuredRotations.length].cat, true);
            });
        }
        if (heroCard) {
            heroCard.addEventListener('click', (e) => {
                e.preventDefault();
                selectCategory(featuredRotations[rotIdx % featuredRotations.length].cat, true);
            });
        }

        if (navBtn || heroCard) {
            applyRotation(0);
            setInterval(() => {
                rotIdx = (rotIdx + 1) % featuredRotations.length;
                applyRotation(rotIdx);
            }, 3500);
        }

        const slides = document.querySelectorAll('.hero-slide');
        const dots = document.querySelectorAll('.hero-dot');
        if (!slides.length) return;
        let idx = 0;

        function show(n) {
            idx = (n + slides.length) % slides.length;
            slides.forEach((s, i) => s.classList.toggle('active', i === idx));
            dots.forEach((d, i) => d.classList.toggle('active', i === idx));
        }

        document.getElementById('hero-prev')?.addEventListener('click', () => show(idx - 1));
        document.getElementById('hero-next')?.addEventListener('click', () => show(idx + 1));
        dots.forEach(d => d.addEventListener('click', () => show(parseInt(d.dataset.slide, 10))));
        setInterval(() => show(idx + 1), 6000);
    }

    function initMobileControls() {
        document.getElementById('mobile-menu-btn')?.addEventListener('click', () => openDrawer('mobile-drawer', 'mobile-drawer-backdrop'));
        document.getElementById('mobile-drawer-close')?.addEventListener('click', closeAllOverlays);
        document.getElementById('mobile-drawer-backdrop')?.addEventListener('click', closeAllOverlays);
        document.querySelectorAll('.mobile-drawer-links a').forEach(a => a.addEventListener('click', closeAllOverlays));

        document.getElementById('mobile-search-toggle')?.addEventListener('click', () => {
            document.getElementById('mobile-search-bar')?.classList.toggle('open');
        });
    }

    function initScrollReveal() {
        const els = document.querySelectorAll('.reveal');
        if ('IntersectionObserver' in window) {
            const obs = new IntersectionObserver((entries, observer) => {
                entries.forEach(entry => {
                    if (!entry.isIntersecting) return;
                    entry.target.classList.add('is-visible');
                    observer.unobserve(entry.target);
                });
            }, { threshold: 0.1 });
            els.forEach(el => obs.observe(el));
        } else {
            els.forEach(el => el.classList.add('is-visible'));
        }
    }

    function initContactForm() {
        const form = document.getElementById('contactForm');
        const status = document.getElementById('formStatus');
        if (!form || !status) return;

        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            const btn = form.querySelector('button[type="submit"]');
            if (btn) { btn.disabled = true; btn.textContent = 'Sending...'; }

            try {
                const res = await fetch(form.action, {
                    method: 'POST',
                    body: new FormData(form),
                    headers: { Accept: 'application/json' }
                });
                const data = await res.json();
                status.style.display = 'block';
                if (res.ok && data.success) {
                    status.style.background = '#E8F3E8';
                    status.style.color = '#1B5E20';
                    status.textContent = 'Thank you! Your inquiry has been sent to Thanmathi Exports.';
                    form.reset();
                } else {
                    throw new Error('Submission failed');
                }
            } catch {
                status.style.display = 'block';
                status.style.background = '#FDECEA';
                status.style.color = '#B71C1C';
                status.textContent = 'Could not send right now. Please contact us via WhatsApp (+91 99404 15151).';
            } finally {
                if (btn) { btn.disabled = false; btn.textContent = 'Send Inquiry →'; }
            }
        });
    }

    window.handleMailClick = function (event, email) {
        const isMobile = /Android|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
        if (!isMobile) {
            event.preventDefault();
            window.open('https://mail.google.com/mail/?view=cm&fs=1&to=' + encodeURIComponent(email), '_blank');
        }
    };

    // Initialize everything
    buildCategoryUI();
    bindFilterControls();
    bindModalAndDrawers();
    initHeroCarousel();
    initMobileControls();
    initScrollReveal();
    initContactForm();
    updateBadges(false);
    renderProductGrid();
})();
