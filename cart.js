// Shared E-Commerce Cart, Wishlist, Card Renderer & Toast Controller
(function () {
    const CART_KEY = 'thanmathi_cart_v1';
    const WISH_KEY = 'thanmathi_wishlist_v1';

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
            // Ignore storage quota errors
        }
    }

    let cart = loadJson(CART_KEY, []);
    let wishlist = new Set(loadJson(WISH_KEY, []));

    function showToast(msg) {
        let toast = document.getElementById('ecom-toast');
        if (!toast) {
            toast = document.createElement('div');
            toast.id = 'ecom-toast';
            toast.className = 'ecom-toast';
            document.body.appendChild(toast);
        }
        toast.textContent = msg;
        toast.classList.add('show');
        clearTimeout(toast._timer);
        toast._timer = setTimeout(() => toast.classList.remove('show'), 2600);
    }

    function parsePrice(priceStr) {
        const match = String(priceStr || '').replace(/,/g, '').match(/[\d.]+/);
        return match ? parseFloat(match[0]) : null;
    }

    function ensureCartUI() {
        if (document.getElementById('ecom-cart-drawer')) return;

        const fab = document.createElement('button');
        fab.id = 'ecom-cart-fab';
        fab.className = 'ecom-cart-fab';
        fab.type = 'button';
        fab.innerHTML = '<span>🛒 Cart</span><span class="ecom-cart-badge" id="ecom-cart-count">0</span>';
        fab.addEventListener('click', openCart);

        const backdrop = document.createElement('div');
        backdrop.id = 'ecom-cart-backdrop';
        backdrop.className = 'ecom-cart-backdrop';
        backdrop.addEventListener('click', closeCart);

        const drawer = document.createElement('aside');
        drawer.id = 'ecom-cart-drawer';
        drawer.className = 'ecom-cart-drawer';
        drawer.innerHTML = `
            <div class="ecom-cart-header">
                <h3>Your Shopping Cart</h3>
                <button type="button" class="ecom-cart-close" aria-label="Close cart">&times;</button>
            </div>
            <div class="ecom-cart-items" id="ecom-cart-items"></div>
            <div class="ecom-cart-footer">
                <div class="ecom-cart-total-row">
                    <span>Estimated Total</span>
                    <span id="ecom-cart-total">₹0.00</span>
                </div>
                <button type="button" class="ecom-whatsapp-checkout" id="ecom-whatsapp-checkout">
                    Order via WhatsApp
                </button>
            </div>
        `;
        drawer.querySelector('.ecom-cart-close').addEventListener('click', closeCart);
        drawer.querySelector('#ecom-whatsapp-checkout').addEventListener('click', checkoutWhatsApp);

        document.body.appendChild(fab);
        document.body.appendChild(backdrop);
        document.body.appendChild(drawer);
    }

    function openCart() {
        ensureCartUI();
        document.getElementById('ecom-cart-backdrop').classList.add('open');
        document.getElementById('ecom-cart-drawer').classList.add('open');
        document.body.style.overflow = 'hidden';
    }

    function closeCart() {
        const backdrop = document.getElementById('ecom-cart-backdrop');
        const drawer = document.getElementById('ecom-cart-drawer');
        if (backdrop) backdrop.classList.remove('open');
        if (drawer) drawer.classList.remove('open');
        document.body.style.overflow = '';
    }

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') closeCart();
    });

    function renderCart() {
        ensureCartUI();
        const totalItems = cart.reduce((sum, item) => sum + item.qty, 0);
        const badge = document.getElementById('ecom-cart-count');
        if (badge) badge.textContent = totalItems;

        const container = document.getElementById('ecom-cart-items');
        const totalEl = document.getElementById('ecom-cart-total');
        if (!container || !totalEl) return;

        if (cart.length === 0) {
            container.innerHTML = '<p style="text-align:center;color:#6b7280;margin-top:40px;">Your cart is empty. Add products to inquire or order.</p>';
            totalEl.textContent = '₹0.00';
            return;
        }

        let numericTotal = 0;
        let hasQuoteItems = false;
        container.innerHTML = '';

        cart.forEach(item => {
            const p = (typeof catalogProducts !== 'undefined') ? catalogProducts.find(x => x.id === item.id) : null;
            if (!p) return;
            const unit = parsePrice(p.price);
            if (unit !== null) numericTotal += unit * item.qty;
            else hasQuoteItems = true;

            const row = document.createElement('div');
            row.className = 'ecom-cart-item';
            row.innerHTML = `
                <img src="${p.images[0]}" alt="${p.name}" class="ecom-cart-item-img" onerror="this.src='Imges/2nd.jpg'">
                <div class="ecom-cart-item-info">
                    <div class="ecom-cart-item-name">${p.name}</div>
                    <div class="ecom-cart-item-price">${p.price}</div>
                    <div class="ecom-drawer-qty">
                        <button type="button" class="drawer-dec" aria-label="Decrease">-</button>
                        <span>${item.qty}</span>
                        <button type="button" class="drawer-inc" aria-label="Increase">+</button>
                    </div>
                </div>
                <button type="button" class="ecom-cart-remove" aria-label="Remove item">&times;</button>
            `;
            row.querySelector('.drawer-dec').addEventListener('click', () => {
                if (item.qty > 1) item.qty -= 1;
                else cart = cart.filter(x => x.id !== item.id);
                saveJson(CART_KEY, cart);
                renderCart();
            });
            row.querySelector('.drawer-inc').addEventListener('click', () => {
                item.qty += 1;
                saveJson(CART_KEY, cart);
                renderCart();
            });
            row.querySelector('.ecom-cart-remove').addEventListener('click', () => {
                cart = cart.filter(x => x.id !== item.id);
                saveJson(CART_KEY, cart);
                renderCart();
            });
            container.appendChild(row);
        });

        totalEl.textContent = hasQuoteItems && numericTotal === 0
            ? 'Quote on WhatsApp'
            : (hasQuoteItems ? `₹${numericTotal.toFixed(2)} + Quote items` : `₹${numericTotal.toFixed(2)}`);
    }

    function addToCart(productId, qty) {
        const count = Math.max(1, parseInt(qty, 10) || 1);
        const existing = cart.find(x => x.id === productId);
        if (existing) existing.qty += count;
        else cart.push({ id: productId, qty: count });
        saveJson(CART_KEY, cart);
        renderCart();

        const badge = document.getElementById('ecom-cart-count');
        if (badge) {
            badge.classList.remove('pop');
            void badge.offsetWidth;
            badge.classList.add('pop');
        }

        const p = (typeof catalogProducts !== 'undefined') ? catalogProducts.find(x => x.id === productId) : null;
        showToast(`Added ${count} × ${p ? p.name : 'item'} to cart`);
    }

    function checkoutWhatsApp() {
        if (cart.length === 0) {
            showToast('Your cart is empty');
            return;
        }
        const phone = (typeof whatsappNumber !== 'undefined') ? whatsappNumber : '919942415151';
        const lines = ['Hello Thanmathi Exports! I would like to order:'];
        cart.forEach(item => {
            const p = (typeof catalogProducts !== 'undefined') ? catalogProducts.find(x => x.id === item.id) : null;
            if (p) lines.push(`- ${p.name} (Qty: ${item.qty}) — ${p.price}`);
        });
        const url = `https://wa.me/${phone}?text=${encodeURIComponent(lines.join('\n'))}`;
        window.open(url, '_blank');
    }

    function createProductCard(product, index) {
        const card = document.createElement('div');
        card.className = 'ecom-product-card';
        card.style.animationDelay = `${Math.min(index, 12) * 0.045}s`;
        const isWished = wishlist.has(product.id);

        card.innerHTML = `
            <div class="ecom-product-stage">
                <div class="ecom-stage-actions">
                    <button type="button" class="ecom-icon-btn ${isWished ? 'wishlisted' : ''}" aria-label="Wishlist" title="Save to wishlist">♥</button>
                    <button type="button" class="ecom-icon-btn" aria-label="Share" title="Share product">↗</button>
                </div>
                <a href="product.html?id=${product.id}" class="ecom-card-link" style="display:flex;align-items:center;justify-content:center;width:100%;height:100%;">
                    <img src="${product.images[0]}" alt="${product.name}" loading="lazy" onerror="this.src='Imges/2nd.jpg'">
                </a>
            </div>
            <div class="ecom-card-body">
                <span class="ecom-card-cat">${product.category}</span>
                <a href="product.html?id=${product.id}" class="ecom-card-link">
                    <h3 class="ecom-card-title">${product.name}</h3>
                </a>
                <div class="ecom-card-price">${product.price}</div>
                <div class="ecom-card-controls">
                    <div class="ecom-qty-box">
                        <button type="button" class="ecom-qty-btn" data-delta="-1" aria-label="Decrease quantity">-</button>
                        <span class="ecom-qty-val">1</span>
                        <button type="button" class="ecom-qty-btn" data-delta="1" aria-label="Increase quantity">+</button>
                    </div>
                    <button type="button" class="ecom-add-btn">Add to Cart</button>
                </div>
                <a href="product.html?id=${product.id}" class="ecom-view-btn">View Cart</a>
            </div>
        `;

        const [wishBtn, shareBtn] = card.querySelectorAll('.ecom-icon-btn');
        wishBtn.addEventListener('click', () => {
            if (wishlist.has(product.id)) {
                wishlist.delete(product.id);
                wishBtn.classList.remove('wishlisted');
                showToast('Removed from wishlist');
            } else {
                wishlist.add(product.id);
                wishBtn.classList.add('wishlisted');
                showToast('Saved to wishlist');
            }
            saveJson(WISH_KEY, [...wishlist]);
        });

        shareBtn.addEventListener('click', () => {
            const shareUrl = `${window.location.origin}/product.html?id=${product.id}`;
            if (navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText(shareUrl).then(() => showToast('Product link copied!'));
            } else {
                showToast('Share: ' + product.name);
            }
        });

        let qty = 1;
        const qtyVal = card.querySelector('.ecom-qty-val');
        card.querySelectorAll('.ecom-qty-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                qty = Math.max(1, qty + parseInt(btn.dataset.delta, 10));
                qtyVal.textContent = qty;
            });
        });

        card.querySelector('.ecom-add-btn').addEventListener('click', () => addToCart(product.id, qty));
        return card;
    }

    window.ThanmathiEcom = {
        createProductCard,
        addToCart,
        openCart,
        showToast
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', renderCart);
    } else {
        renderCart();
    }
})();
