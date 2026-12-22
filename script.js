// Modular Category Dropdown Filter Controller
(function () {
    const dropdown = document.getElementById('category-dropdown');
    const trigger = document.getElementById('category-dropdown-trigger');
    const label = document.getElementById('category-dropdown-label');
    const menu = document.getElementById('category-dropdown-menu');
    const gridDiv = document.getElementById('home-products-grid');

    if (!dropdown || !trigger || !label || !menu || !gridDiv) return;

    const options = Array.from(menu.querySelectorAll('.category-dropdown-option'));

    function renderHomeProducts(items) {
        gridDiv.innerHTML = '';
        items.forEach((product, idx) => {
            if (window.ThanmathiEcom) {
                gridDiv.appendChild(window.ThanmathiEcom.createProductCard(product, idx));
            }
        });
    }

    function setOpen(open) {
        dropdown.classList.toggle('is-open', open);
        trigger.setAttribute('aria-expanded', String(open));
        if (open) {
            menu.removeAttribute('hidden');
        } else {
            menu.setAttribute('hidden', '');
        }
    }

    function selectOption(optionEl) {
        const category = optionEl.dataset.category || 'All';
        options.forEach(opt => {
            const isSelected = opt === optionEl;
            opt.classList.toggle('is-active', isSelected);
            opt.setAttribute('aria-selected', String(isSelected));
        });

        label.textContent = optionEl.textContent.trim();

        if (typeof catalogProducts !== 'undefined') {
            const filtered = category === 'All'
                ? catalogProducts
                : catalogProducts.filter(p => p.category === category);
            renderHomeProducts(filtered);
        }

        setOpen(false);
    }

    // Ensure closed state on initial load
    setOpen(false);
    if (typeof catalogProducts !== 'undefined') {
        renderHomeProducts(catalogProducts);
    }

    // Toggle strictly on click
    trigger.addEventListener('click', (e) => {
        e.stopPropagation();
        const isOpen = trigger.getAttribute('aria-expanded') === 'true';
        setOpen(!isOpen);
    });

    // Keyboard support on trigger
    trigger.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setOpen(true);
            const active = menu.querySelector('.category-dropdown-option.is-active') || options[0];
            if (active) active.focus();
        }
    });

    // Option click & keyboard navigation
    options.forEach((opt, idx) => {
        opt.addEventListener('click', () => {
            selectOption(opt);
            trigger.focus();
        });

        opt.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                selectOption(opt);
                trigger.focus();
            } else if (e.key === 'ArrowDown') {
                e.preventDefault();
                options[(idx + 1) % options.length].focus();
            } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                options[(idx - 1 + options.length) % options.length].focus();
            } else if (e.key === 'Escape') {
                e.preventDefault();
                setOpen(false);
                trigger.focus();
            }
        });
    });

    // Close on outside click
    document.addEventListener('click', (e) => {
        if (!dropdown.contains(e.target)) {
            setOpen(false);
        }
    });

    // Close on Escape anywhere
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && trigger.getAttribute('aria-expanded') === 'true') {
            setOpen(false);
            trigger.focus();
        }
    });
})();
