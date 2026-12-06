// =============================================
// TESCo Tech Store - Lógica Principal
// =============================================

(function() {
  'use strict';

  // ---- Estado Global de la App ----
  const AppState = {
    cart: JSON.parse(localStorage.getItem('tesco_cart') || '[]'),
    wishlist: JSON.parse(localStorage.getItem('tesco_wishlist') || '[]'),
    user: JSON.parse(localStorage.getItem('tesco_user') || 'null'),
    currentBanner: 0,
    bannerInterval: null,
    activeCategory: 'all',
    searchQuery: '',
  };

  // ---- Helpers de Rutas ----
  function isInPagesDir() {
    return /[/\\]pages[/\\]/i.test(window.location.pathname);
  }

  function toRootPath(relPath) {
    return isInPagesDir() ? `../${relPath}` : relPath;
  }

  function toPagesPath(relPath) {
    return isInPagesDir() ? relPath : `pages/${relPath}`;
  }

  // ---- Persistencia ----
  function saveCart() {
    localStorage.setItem('tesco_cart', JSON.stringify(AppState.cart));
    updateCartUI();
  }

  function saveWishlist() {
    localStorage.setItem('tesco_wishlist', JSON.stringify(AppState.wishlist));
    updateWishlistUI();
    renderWishlistModal();
  }

  function saveUser() {
    if (AppState.user) {
      localStorage.setItem('tesco_user', JSON.stringify(AppState.user));
    } else {
      localStorage.removeItem('tesco_user');
    }
    updateUserUI();
  }

  // ---- Helpers ----
  function formatPrice(price) {
    return new Intl.NumberFormat('es-MX', {
      style: 'currency',
      currency: 'MXN',
      minimumFractionDigits: 0,
    }).format(price);
  }

  function generateStars(rating) {
    let stars = '';
    for (let i = 1; i <= 5; i++) {
      if (i <= Math.floor(rating)) {
        stars += '★';
      } else if (i - 0.5 <= rating) {
        stars += '★'; // podría ser ½ star con CSS
      } else {
        stars += '☆';
      }
    }
    return stars;
  }

  function getProduct(id) {
    return STORE_DATA.products.find(p => p.id === id);
  }

  function showToast(message, type = 'success', duration = 3000) {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const icons = { success: '✅', error: '❌', warning: '⚠️', info: 'ℹ️' };
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `
      <span class="toast-icon">${icons[type] || icons.info}</span>
      <span class="toast-message">${message}</span>
      <button class="toast-close" onclick="this.parentElement.remove()">✕</button>
    `;

    container.appendChild(toast);

    setTimeout(() => {
      toast.style.animation = 'slideOutRight 0.3s ease forwards';
      setTimeout(() => toast.remove(), 300);
    }, duration);
  }

  // ---- Carrito ----
  function addToCart(productId, quantity = 1) {
    const product = getProduct(productId);
    if (!product) return;

    if (product.stock === 0) {
      showToast('Producto sin stock disponible', 'error');
      return;
    }

    const existing = AppState.cart.find(item => item.id === productId);

    if (existing) {
      const newQty = existing.quantity + quantity;
      if (newQty > product.stock) {
        showToast(`Solo hay ${product.stock} unidades disponibles`, 'warning');
        existing.quantity = product.stock;
      } else {
        existing.quantity = newQty;
      }
    } else {
      AppState.cart.push({ id: productId, quantity });
    }

    saveCart();
    showToast(`${product.name} agregado al carrito 🛒`, 'success');
    openCart();
  }

  function removeFromCart(productId) {
    AppState.cart = AppState.cart.filter(item => item.id !== productId);
    saveCart();
    renderCartItems();
    showToast('Producto eliminado del carrito', 'info');
  }

  function updateCartQty(productId, newQty) {
    const product = getProduct(productId);
    if (!product) return;

    if (newQty <= 0) {
      removeFromCart(productId);
      return;
    }

    const item = AppState.cart.find(i => i.id === productId);
    if (item) {
      item.quantity = Math.min(newQty, product.stock);
      saveCart();
      renderCartItems();
    }
  }

  function getCartTotal() {
    return AppState.cart.reduce((total, item) => {
      const product = getProduct(item.id);
      return total + (product ? product.price * item.quantity : 0);
    }, 0);
  }

  function getCartCount() {
    return AppState.cart.reduce((count, item) => count + item.quantity, 0);
  }

  function clearCart() {
    AppState.cart = [];
    saveCart();
    renderCartItems();
  }

  // ---- Wishlist ----
  function toggleWishlist(productId) {
    const index = AppState.wishlist.indexOf(productId);
    if (index > -1) {
      AppState.wishlist.splice(index, 1);
      showToast('Eliminado de favoritos', 'info');
    } else {
      AppState.wishlist.push(productId);
      const product = getProduct(productId);
      showToast(`${product?.name} guardado en favoritos ❤️`, 'success');
    }
    saveWishlist();
    // Actualizar botones de wishlist visibles
    document.querySelectorAll(`[data-wishlist-btn="${productId}"]`).forEach(btn => {
      const isInWishlist = AppState.wishlist.includes(productId);
      btn.classList.toggle('active', isInWishlist);
      btn.title = isInWishlist ? 'Quitar de favoritos' : 'Agregar a favoritos';
    });
  }

  function isInWishlist(productId) {
    return AppState.wishlist.includes(productId);
  }

  // ---- UI: Carrito ----
  function updateCartUI() {
    const count = getCartCount();
    document.querySelectorAll('.cart-count').forEach(el => {
      el.textContent = count;
      el.style.display = count > 0 ? 'flex' : 'none';
    });
  }

  function updateWishlistUI() {
    const count = AppState.wishlist.length;
    document.querySelectorAll('.wishlist-count').forEach(el => {
      el.textContent = count;
      el.style.display = count > 0 ? 'flex' : 'none';
    });
  }

  function openCart() {
    const drawer = document.getElementById('cart-drawer');
    const overlay = document.getElementById('cart-overlay');
    if (drawer) {
      drawer.classList.add('open');
      overlay?.classList.add('active');
      renderCartItems();
      document.body.style.overflow = 'hidden';
    }
  }

  function closeCart() {
    const drawer = document.getElementById('cart-drawer');
    const overlay = document.getElementById('cart-overlay');
    drawer?.classList.remove('open');
    overlay?.classList.remove('active');
    document.body.style.overflow = '';
  }

  function renderCartItems() {
    const container = document.getElementById('cart-items-container');
    const totalEl = document.getElementById('cart-total');
    const subtotalEl = document.getElementById('cart-subtotal');
    const countEl = document.getElementById('cart-count-badge');

    if (!container) return;

    const count = getCartCount();
    if (countEl) countEl.textContent = count;

    if (AppState.cart.length === 0) {
      container.innerHTML = `
        <div class="cart-empty">
          <div class="cart-empty-icon">🛒</div>
          <h3>Tu carrito está vacío</h3>
          <p>Agrega productos para continuar con tu compra</p>
          <button class="btn btn-primary" onclick="closeCart()">Explorar Productos</button>
        </div>
      `;
      if (totalEl) totalEl.textContent = formatPrice(0);
      if (subtotalEl) subtotalEl.textContent = formatPrice(0);
      return;
    }

    const total = getCartTotal();
    const shipping = total >= STORE_DATA.shipping.freeThreshold ? 0 : STORE_DATA.shipping.standardCost;

    container.innerHTML = AppState.cart.map(item => {
      const product = getProduct(item.id);
      if (!product) return '';
      const itemTotal = product.price * item.quantity;
      return `
        <div class="cart-item" data-cart-item="${item.id}">
          <div class="cart-item-image">${product.image}</div>
          <div class="cart-item-info">
            <div class="cart-item-name">${product.name}</div>
            <div class="cart-item-variant">${product.brand} · ${formatPrice(product.price)}/u</div>
            <div class="cart-item-controls">
              <div class="qty-control">
                <button class="qty-btn" onclick="window.updateCartQty(${item.id}, ${item.quantity - 1})">−</button>
                <input class="qty-input" type="number" value="${item.quantity}" min="1" max="${product.stock}"
                  onchange="window.updateCartQty(${item.id}, parseInt(this.value))">
                <button class="qty-btn" onclick="window.updateCartQty(${item.id}, ${item.quantity + 1})">+</button>
              </div>
              <div class="cart-item-price">${formatPrice(itemTotal)}</div>
              <button class="cart-item-remove" onclick="window.removeFromCart(${item.id})" title="Eliminar">🗑️</button>
            </div>
          </div>
        </div>
      `;
    }).join('');

    // Resumen
    if (subtotalEl) subtotalEl.textContent = formatPrice(total);
    if (totalEl) totalEl.textContent = formatPrice(total + shipping);

    const shippingEl = document.getElementById('cart-shipping');
    if (shippingEl) {
      shippingEl.textContent = shipping === 0 ? 'GRATIS 🎉' : formatPrice(shipping);
      shippingEl.style.color = shipping === 0 ? 'var(--color-success)' : '';
    }

    const freeShipEl = document.getElementById('cart-free-shipping-msg');
    if (freeShipEl) {
      if (shipping > 0) {
        const remaining = STORE_DATA.shipping.freeThreshold - total;
        freeShipEl.textContent = `Agrega ${formatPrice(remaining)} más para envío GRATIS`;
        freeShipEl.style.display = 'block';
      } else {
        freeShipEl.style.display = 'none';
      }
    }
  }

  // ---- Product Cards ----
  function createProductCard(product) {
    const inWishlist = isInWishlist(product.id);
    const discountBadge = product.discount > 0
      ? `<span class="badge badge-sale">-${product.discount}%</span>` : '';
    const newBadge = product.isNew
      ? `<span class="badge badge-new">✨ Nuevo</span>` : '';
    const bestsellerBadge = product.isBestseller
      ? `<span class="badge badge-primary">🔥 Bestseller</span>` : '';

    const stockText = product.stock === 0
      ? `<div class="product-stock stock-out"><span class="stock-dot"></span> Sin stock</div>`
      : product.stock <= 5
      ? `<div class="product-stock stock-low"><span class="stock-dot"></span> ¡Solo quedan ${product.stock}!</div>`
      : `<div class="product-stock"><span class="stock-dot"></span> En stock</div>`;

    const priceSection = product.originalPrice
      ? `<div class="product-price-row">
          <span class="product-price">${formatPrice(product.price)}</span>
          <span class="product-price-original">${formatPrice(product.originalPrice)}</span>
          ${product.discount ? `<span class="product-discount">-${product.discount}%</span>` : ''}
         </div>`
      : `<div class="product-price-row">
          <span class="product-price">${formatPrice(product.price)}</span>
         </div>`;

    return `
      <div class="product-card" data-product-id="${product.id}">
        <div class="product-badges">
          ${newBadge}${discountBadge}${bestsellerBadge}
        </div>
        <div class="product-image-wrapper" style="background:${product.imageColor || 'var(--color-gray-50)'}">
          <div class="product-image" style="display:flex;align-items:center;justify-content:center;font-size:80px;">
            ${product.image}
          </div>
          <div class="product-quick-actions">
            <button class="quick-action-btn ${inWishlist ? 'active' : ''}"
              data-wishlist-btn="${product.id}"
              onclick="window.toggleWishlist(${product.id})"
              title="${inWishlist ? 'Quitar de favoritos' : 'Agregar a favoritos'}">
              ${inWishlist ? '❤️' : '🤍'}
            </button>
            <button class="quick-action-btn" onclick="window.openQuickView(${product.id})" title="Vista rápida">
              👁️
            </button>
            <button class="quick-action-btn" onclick="window.shareProduct(${product.id})" title="Compartir">
              🔗
            </button>
          </div>
          <div class="product-view-overlay">
            <button class="btn-quick-view" onclick="window.openQuickView(${product.id})">
              👁️ Vista Rápida
            </button>
          </div>
        </div>
        <div class="product-info">
          <div class="product-brand">${product.brand}</div>
          <div class="product-name">${product.name}</div>
          <div class="product-rating">
            <span class="rating-stars">${generateStars(product.rating)}</span>
            <span class="rating-count">${product.rating} (${product.reviews.toLocaleString()})</span>
          </div>
          ${priceSection}
          ${stockText}
        </div>
        <div class="product-card-footer">
          <button class="btn-add-cart ${product.stock === 0 ? 'disabled' : ''}"
            onclick="window.addToCart(${product.id})"
            ${product.stock === 0 ? 'disabled' : ''}>
            ${product.stock === 0 ? '❌ Agotado' : '🛒 Agregar al Carrito'}
          </button>
        </div>
      </div>
    `;
  }

  // ---- Hero Slider ----
  function initHeroSlider() {
    const banners = STORE_DATA.heroBanners;
    if (!banners || banners.length === 0) return;

    const heroSection = document.getElementById('hero-section');
    if (!heroSection) return;

    function renderBanner(index) {
      const banner = banners[index];
      if (!banner) return;

      heroSection.style.background = banner.bgGradient;

      const titleEl = heroSection.querySelector('.hero-title');
      const subtitleEl = heroSection.querySelector('.hero-subtitle');
      const badgeEl = heroSection.querySelector('.hero-eyebrow');
      const priceEl = heroSection.querySelector('.hero-price-display');
      const emojiEl = heroSection.querySelector('.hero-product-emoji');
      const ctaBtn = heroSection.querySelector('.hero-cta-btn');

      if (titleEl) titleEl.innerHTML = `${banner.title}<br><span class="accent">${banner.subtitle}</span>`;
      if (subtitleEl) subtitleEl.textContent = banner.description;
      if (badgeEl) badgeEl.innerHTML = `<span class="hero-eyebrow-dot"></span>${banner.badge}`;
      if (priceEl) priceEl.textContent = `${banner.priceLabel} ${banner.price}`;
      if (emojiEl) emojiEl.textContent = banner.emoji;
      if (ctaBtn) {
        ctaBtn.textContent = banner.cta;
        ctaBtn.setAttribute('data-product-id', banner.productId);
      }

      // Update dots
      document.querySelectorAll('.hero-dot').forEach((dot, i) => {
        dot.classList.toggle('active', i === index);
      });
    }

    function goTo(index) {
      AppState.currentBanner = (index + banners.length) % banners.length;
      renderBanner(AppState.currentBanner);
    }

    // Click en dots
    document.querySelectorAll('.hero-dot').forEach((dot, i) => {
      dot.addEventListener('click', () => {
        clearInterval(AppState.bannerInterval);
        goTo(i);
        AppState.bannerInterval = setInterval(() => goTo(AppState.currentBanner + 1), 5000);
      });
    });

    // Auto-advance
    renderBanner(0);
    AppState.bannerInterval = setInterval(() => goTo(AppState.currentBanner + 1), 5000);
  }

  // ---- Productos Destacados ----
  function renderFeaturedProducts() {
    const container = document.getElementById('featured-products-grid');
    if (!container) return;

    const featured = STORE_DATA.products.filter(p => p.isFeatured).slice(0, 8);
    container.innerHTML = featured.map(createProductCard).join('');
  }

  function renderBestsellerProducts() {
    const container = document.getElementById('bestsellers-grid');
    if (!container) return;

    const bestsellers = STORE_DATA.products.filter(p => p.isBestseller).slice(0, 8);
    container.innerHTML = bestsellers.map(createProductCard).join('');
  }

  function renderNewProducts() {
    const container = document.getElementById('new-products-grid');
    if (!container) return;

    const newProds = STORE_DATA.products.filter(p => p.isNew).slice(0, 8);
    container.innerHTML = newProds.map(createProductCard).join('');
  }

  // ---- Countdown Timer ----
  function initCountdown(endTime, container) {
    if (!container) return;

    function update() {
      const now = new Date().getTime();
      const distance = endTime - now;

      if (distance < 0) {
        container.innerHTML = '<div style="color:white;font-weight:bold">¡Oferta terminada!</div>';
        return;
      }

      const hours = Math.floor(distance / (1000 * 60 * 60));
      const minutes = Math.floor((distance % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((distance % (1000 * 60)) / 1000);

      const hoursEl = container.querySelector('.countdown-hours');
      const minsEl = container.querySelector('.countdown-minutes');
      const secsEl = container.querySelector('.countdown-seconds');

      if (hoursEl) hoursEl.textContent = String(hours).padStart(2, '0');
      if (minsEl) minsEl.textContent = String(minutes).padStart(2, '0');
      if (secsEl) secsEl.textContent = String(seconds).padStart(2, '0');
    }

    update();
    setInterval(update, 1000);
  }

  // ---- Oferta del Día ----
  function renderDealOfDay() {
    const dealContainer = document.getElementById('deal-product');
    if (!dealContainer) return;

    const deal = STORE_DATA.flashDeals[0];
    if (!deal) return;

    const product = getProduct(deal.productId);
    if (!product) return;

    // Renderizar info del producto
    const nameEl = document.getElementById('deal-product-name');
    const priceEl = document.getElementById('deal-product-price');
    const origEl = document.getElementById('deal-product-original');
    const savingsEl = document.getElementById('deal-savings');
    const imgEl = document.getElementById('deal-product-img');

    if (nameEl) nameEl.textContent = product.name;
    if (priceEl) priceEl.textContent = formatPrice(product.price);
    if (origEl) origEl.textContent = formatPrice(product.originalPrice);
    if (imgEl) imgEl.textContent = product.image;

    const savings = product.originalPrice - product.price;
    if (savingsEl) savingsEl.textContent = `¡Ahorra ${formatPrice(savings)} (${product.discount}% OFF)!`;

    // Countdown
    const countdownEl = document.getElementById('deal-countdown');
    if (countdownEl) {
      initCountdown(deal.endsAt.getTime(), countdownEl);
    }

    // CTA button
    const ctaBtn = document.getElementById('deal-cta');
    if (ctaBtn) {
      ctaBtn.onclick = () => addToCart(product.id);
    }
  }

  // ---- Filtros de Categoría (Home) ----
  function initCategoryTabs() {
    const tabs = document.querySelectorAll('[data-category-tab]');
    const containers = {
      featured: document.getElementById('featured-products-grid'),
      bestsellers: document.getElementById('bestsellers-grid'),
    };

    tabs.forEach(tab => {
      tab.addEventListener('click', () => {
        const category = tab.dataset.categoryTab;
        const targetContainer = tab.closest('[data-tabs-container]')
          ?.querySelector('.products-grid-container');

        tabs.forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        AppState.activeCategory = category;
      });
    });
  }

  // ---- Quick View Modal ----
  window.openQuickView = function(productId) {
    const product = getProduct(productId);
    if (!product) return;

    const modal = document.getElementById('quick-view-modal');
    if (!modal) return;

    const inWishlist = isInWishlist(product.id);

    modal.querySelector('.qv-brand').textContent = product.brand;
    modal.querySelector('.qv-name').textContent = product.name;
    modal.querySelector('.qv-price').textContent = formatPrice(product.price);
    modal.querySelector('.qv-original').textContent = product.originalPrice
      ? formatPrice(product.originalPrice) : '';
    modal.querySelector('.qv-discount').textContent = product.discount
      ? `-${product.discount}%` : '';
    modal.querySelector('.qv-image').textContent = product.image;

    // Stars
    const starsEl = modal.querySelector('.qv-stars');
    if (starsEl) starsEl.textContent = generateStars(product.rating);
    const ratingEl = modal.querySelector('.qv-rating-text');
    if (ratingEl) ratingEl.textContent = `${product.rating} (${product.reviews.toLocaleString()} reseñas)`;

    // Specs
    const specsEl = modal.querySelector('.qv-features');
    if (specsEl && product.specs) {
      specsEl.innerHTML = product.specs.slice(0, 5).map(spec =>
        `<div class="qv-feature"><span class="qv-feature-icon">✓</span> ${spec}</div>`
      ).join('');
    }

    // Buttons
    const addBtn = modal.querySelector('.qv-add-cart');
    if (addBtn) {
      addBtn.onclick = () => { addToCart(product.id); closeModal('quick-view-modal'); };
    }

    const wishBtn = modal.querySelector('.qv-wishlist');
    if (wishBtn) {
      wishBtn.textContent = inWishlist ? '❤️ En Favoritos' : '🤍 Favoritos';
      wishBtn.onclick = () => {
        toggleWishlist(product.id);
        wishBtn.textContent = isInWishlist(product.id) ? '❤️ En Favoritos' : '🤍 Favoritos';
      };
    }

    openModal('quick-view-modal');
  };

  // ---- Modales ----
  function openModal(id) {
    const modal = document.getElementById(id);
    if (modal) {
      modal.classList.add('active');
      document.body.style.overflow = 'hidden';
    }
  }

  function closeModal(id) {
    const modal = document.getElementById(id);
    if (modal) {
      modal.classList.remove('active');
      document.body.style.overflow = '';
    }
  }

  window.closeModal = closeModal;

  // Click en backdrop cierra modal
  document.addEventListener('click', (e) => {
    if (e.target.classList.contains('modal-backdrop')) {
      closeModal(e.target.id);
    }
  });

  // ---- Navbar: Scroll ----
  function initNavbarScroll() {
    const navbar = document.querySelector('.navbar');
    if (!navbar) return;

    window.addEventListener('scroll', () => {
      navbar.classList.toggle('scrolled', window.scrollY > 10);
    });
  }

  // ---- Scroll to Top ----
  function initScrollTop() {
    const btn = document.getElementById('scroll-top');
    if (!btn) return;

    window.addEventListener('scroll', () => {
      btn.classList.toggle('visible', window.scrollY > 300);
    });

    btn.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  // ---- Mobile Menu (activado desde el dock) ----
  let openMobileMenuFn = () => {};
  let closeMobileMenuFn = () => {};
  let toggleMobileMenuFn = () => {};

  function initMobileMenu() {
    const toggle = document.getElementById('mobile-menu-toggle');
    const menu = document.getElementById('mobile-menu');
    const overlay = document.getElementById('mobile-overlay');
    const close = document.getElementById('mobile-menu-close');

    function syncDockMenuState(isOpen) {
      document.querySelectorAll('[data-dock="menu"]').forEach(btn => {
        btn.classList.toggle('active', isOpen);
      });
    }

    function openMenu() {
      menu?.classList.add('open');
      overlay?.classList.add('active');
      document.body.style.overflow = 'hidden';
      syncDockMenuState(true);
    }

    function closeMenuFn() {
      menu?.classList.remove('open');
      overlay?.classList.remove('active');
      document.body.style.overflow = '';
      syncDockMenuState(false);
    }

    function toggleMenu() {
      if (menu?.classList.contains('open')) {
        closeMenuFn();
      } else {
        openMenu();
      }
    }

    openMobileMenuFn = openMenu;
    closeMobileMenuFn = closeMenuFn;
    toggleMobileMenuFn = toggleMenu;

    toggle?.addEventListener('click', openMenu);
    close?.addEventListener('click', closeMenuFn);
    overlay?.addEventListener('click', closeMenuFn);

    // Clic en "Mi Cuenta" dentro del menú móvil
    menu?.querySelector('.mobile-user-info')?.addEventListener('click', () => {
      closeMenuFn();
      openUserMenu();
    });

    // Mobile nav sub-items
    document.querySelectorAll('.mobile-nav-parent').forEach(item => {
      item.addEventListener('click', () => {
        const sub = item.nextElementSibling;
        sub?.classList.toggle('open');
        const arrow = item.querySelector('.mobile-nav-arrow');
        if (arrow) arrow.style.transform = sub?.classList.contains('open')
          ? 'rotate(90deg)' : '';
      });
    });
  }

  // ---- Floating Mobile Dock (Inicio, Favoritos, Cuenta, Carrito, Menú) ----
  function initFloatingDock() {
    const dock = document.getElementById('mobile-floating-dock');
    if (!dock) return;

    const items = Array.from(dock.querySelectorAll('.dock-item'));

    function clearMagnify() {
      items.forEach(item => {
        item.classList.remove('dock-magnify', 'dock-neighbor');
      });
    }

    function applyMagnifyAt(targetItem) {
      clearMagnify();
      if (!targetItem) return;
      const idx = items.indexOf(targetItem);
      if (idx === -1) return;
      targetItem.classList.add('dock-magnify');
      if (items[idx - 1]) items[idx - 1].classList.add('dock-neighbor');
      if (items[idx + 1]) items[idx + 1].classList.add('dock-neighbor');
    }

    // Efecto lupa táctil en móviles
    dock.addEventListener('touchstart', (e) => {
      const touch = e.touches[0];
      const el = document.elementFromPoint(touch.clientX, touch.clientY)?.closest('.dock-item');
      applyMagnifyAt(el);
    }, { passive: true });

    dock.addEventListener('touchmove', (e) => {
      const touch = e.touches[0];
      const el = document.elementFromPoint(touch.clientX, touch.clientY)?.closest('.dock-item');
      applyMagnifyAt(el);
    }, { passive: true });

    dock.addEventListener('touchend', () => {
      setTimeout(clearMagnify, 180);
    }, { passive: true });

    dock.addEventListener('touchcancel', clearMagnify, { passive: true });

    // Acciones de los 5 botones del dock
    items.forEach(item => {
      item.addEventListener('click', () => {
        const action = item.dataset.dock;
        clearMagnify();

        if (action === 'inicio') {
          closeMobileMenuFn();
          closeCart();
          closeModal('wishlist-modal');
          closeModal('account-modal');
          if (!isInPagesDir()) {
            window.scrollTo({ top: 0, behavior: 'smooth' });
          } else {
            window.location.href = toRootPath('index.html');
          }
        } else if (action === 'favoritos') {
          closeMobileMenuFn();
          closeCart();
          toggleWishlistPanel();
        } else if (action === 'cuenta') {
          closeMobileMenuFn();
          closeCart();
          openUserMenu();
        } else if (action === 'carrito') {
          closeMobileMenuFn();
          closeModal('wishlist-modal');
          closeModal('account-modal');
          openCart();
        } else if (action === 'menu') {
          closeCart();
          closeModal('wishlist-modal');
          closeModal('account-modal');
          toggleMobileMenuFn();
        }
      });
    });

    // Marcar activo Inicio si estamos en index.html
    if (!isInPagesDir()) {
      dock.querySelector('[data-dock="inicio"]')?.classList.add('active');
    }
  }

  // ---- Modales de Favoritos y Cuenta ----
  function ensureGlobalModals() {
    if (!document.getElementById('wishlist-modal')) {
      const wishlistEl = document.createElement('div');
      wishlistEl.className = 'modal-backdrop';
      wishlistEl.id = 'wishlist-modal';
      wishlistEl.setAttribute('role', 'dialog');
      wishlistEl.setAttribute('aria-modal', 'true');
      wishlistEl.innerHTML = `
        <div class="modal">
          <div class="modal-header">
            <h2 class="modal-title">❤️ Mis Favoritos</h2>
            <button class="modal-close" onclick="closeModal('wishlist-modal')" aria-label="Cerrar">✕</button>
          </div>
          <div class="modal-body" id="wishlist-modal-body"></div>
          <div class="modal-footer">
            <button class="btn btn-ghost" onclick="closeModal('wishlist-modal')">Cerrar</button>
          </div>
        </div>
      `;
      document.body.appendChild(wishlistEl);
    }

    if (!document.getElementById('account-modal')) {
      const accountEl = document.createElement('div');
      accountEl.className = 'modal-backdrop';
      accountEl.id = 'account-modal';
      accountEl.setAttribute('role', 'dialog');
      accountEl.setAttribute('aria-modal', 'true');
      accountEl.innerHTML = `
        <div class="modal">
          <div class="modal-header">
            <h2 class="modal-title">👤 Mi Cuenta</h2>
            <button class="modal-close" onclick="closeModal('account-modal')" aria-label="Cerrar">✕</button>
          </div>
          <div class="modal-body" id="account-modal-body"></div>
        </div>
      `;
      document.body.appendChild(accountEl);
    }
  }

  function renderWishlistModal() {
    const body = document.getElementById('wishlist-modal-body');
    if (!body) return;

    if (AppState.wishlist.length === 0) {
      body.innerHTML = `
        <div style="text-align:center;padding:2rem 1rem;color:var(--text-muted);">
          <div style="font-size:56px;margin-bottom:.75rem;">🤍</div>
          <h3 style="margin-bottom:.5rem;color:var(--text-primary);">Aún no tienes favoritos</h3>
          <p style="font-size:.9rem;margin-bottom:1.5rem;">Guarda los productos que más te gusten para verlos después.</p>
          <a href="${toPagesPath('products.html')}" class="btn btn-primary" onclick="closeModal('wishlist-modal')">Explorar Catálogo</a>
        </div>
      `;
      return;
    }

    body.innerHTML = `
      <div class="wishlist-modal-list">
        ${AppState.wishlist.map(id => {
          const p = getProduct(id);
          if (!p) return '';
          return `
            <div class="wishlist-modal-item">
              <div class="wishlist-modal-img">${p.image}</div>
              <div class="wishlist-modal-info">
                <div class="wishlist-modal-name">${p.name}</div>
                <div class="wishlist-modal-meta">${p.brand}</div>
                <div class="wishlist-modal-price">${formatPrice(p.price)}</div>
              </div>
              <div class="wishlist-modal-actions">
                <button class="btn btn-primary btn-sm" onclick="addToCart(${p.id}); closeModal('wishlist-modal');">🛒 Agregar</button>
                <button class="btn btn-ghost btn-icon-sm" onclick="toggleWishlist(${p.id})" title="Quitar de favoritos">🗑️</button>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  function renderAccountModal() {
    const body = document.getElementById('account-modal-body');
    if (!body) return;

    if (AppState.user) {
      body.innerHTML = `
        <div class="account-profile-card">
          <div class="account-avatar-lg">👤</div>
          <div>
            <div style="font-weight:700;font-size:1.1rem;color:var(--text-primary);">${AppState.user.name}</div>
            <div style="font-size:.85rem;color:var(--text-muted);">${AppState.user.email}</div>
            <span class="badge badge-primary" style="margin-top:.4rem;">🎓 Comunidad TESCo</span>
          </div>
        </div>
        <div class="account-stats-grid">
          <div class="account-stat-card" onclick="closeModal('account-modal'); toggleWishlistPanel();">
            <div style="font-size:1.5rem;font-weight:800;color:var(--color-primary);">${AppState.wishlist.length}</div>
            <div style="font-size:.8rem;color:var(--text-muted);">❤️ Favoritos</div>
          </div>
          <div class="account-stat-card" onclick="closeModal('account-modal'); openCart();">
            <div style="font-size:1.5rem;font-weight:800;color:var(--color-primary);">${getCartCount()}</div>
            <div style="font-size:.8rem;color:var(--text-muted);">🛒 En carrito</div>
          </div>
        </div>
        <div style="padding:.85rem 1rem;background:var(--color-gray-50);border-radius:var(--radius-lg);margin-bottom:1.25rem;font-size:.85rem;color:var(--text-secondary);">
          🔖 Tu código estudiantil activo: <strong>ESTUDIANTE15</strong> (15% de descuento)
        </div>
        <button class="btn btn-outline w-full" id="account-logout-btn">🚪 Cerrar Sesión</button>
      `;

      document.getElementById('account-logout-btn')?.addEventListener('click', () => {
        AppState.user = null;
        saveUser();
        renderAccountModal();
        showToast('Sesión cerrada correctamente', 'info');
      });
      return;
    }

    body.innerHTML = `
      <div style="display:flex;align-items:center;gap:1rem;margin-bottom:1.25rem;padding:1rem;background:var(--color-gray-50);border-radius:var(--radius-xl);">
        <div class="account-avatar-lg">👤</div>
        <div>
          <div style="font-weight:700;font-size:1rem;">Mi Cuenta TESCo Tech</div>
          <div style="font-size:.85rem;color:var(--text-muted);">Inicia sesión para más beneficios</div>
        </div>
      </div>
      <form id="account-login-form" style="display:flex;flex-direction:column;gap:1rem;">
        <div class="form-group">
          <label class="form-label">Nombre completo *</label>
          <input type="text" class="form-control" id="account-name-input" placeholder="Ej. Ana López" required>
        </div>
        <div class="form-group">
          <label class="form-label">Correo electrónico *</label>
          <input type="email" class="form-control" id="account-email-input" placeholder="alumno@tesco.edomex.gob.mx" required>
        </div>
        <div class="form-group">
          <label class="form-label">Matrícula TESCo (opcional)</label>
          <input type="text" class="form-control" id="account-id-input" placeholder="Ej. 202423001">
        </div>
        <button type="submit" class="btn btn-primary w-full btn-lg">🔓 Iniciar Sesión</button>
      </form>
    `;

    document.getElementById('account-login-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = document.getElementById('account-name-input')?.value.trim();
      const email = document.getElementById('account-email-input')?.value.trim();
      const studentId = document.getElementById('account-id-input')?.value.trim();

      if (!name || !isValidEmail(email)) {
        showToast('Ingresa un nombre y correo válido', 'error');
        return;
      }

      AppState.user = { name, email, studentId };
      saveUser();
      renderAccountModal();
      showToast(`¡Bienvenido(a), ${name}! 🎓`, 'success');
    });
  }

  function updateUserUI() {
    document.querySelectorAll('.mobile-user-info').forEach(box => {
      const titleEl = box.querySelector('[data-user-title]') || box.querySelector('div > div:first-child');
      const subEl = box.querySelector('[data-user-subtitle]') || box.querySelector('div > div:last-child');
      if (AppState.user) {
        if (titleEl) titleEl.textContent = AppState.user.name;
        if (subEl) subEl.textContent = AppState.user.email;
      } else {
        if (titleEl) titleEl.textContent = 'Mi Cuenta';
        if (subEl) subEl.textContent = 'Inicia sesión para más beneficios';
      }
    });
  }

  function toggleWishlistPanel() {
    ensureGlobalModals();
    renderWishlistModal();
    openModal('wishlist-modal');
  }

  function openUserMenu() {
    ensureGlobalModals();
    renderAccountModal();
    openModal('account-modal');
  }

  // ---- Search ----
  function initSearch() {
    const navbar = document.querySelector('.navbar');
    const searchBar = document.querySelector('.search-bar');
    const searchInput = document.querySelector('.search-input');
    const searchSelect = document.querySelector('.search-select');
    const searchBtn = document.querySelector('.search-btn');
    const searchCloseBtn = document.querySelector('.search-close-btn');
    const suggestions = document.querySelector('.search-suggestions');

    if (!searchInput || !suggestions) return;

    const isMobileViewport = () => window.matchMedia('(max-width: 1024px)').matches;

    function expandMobileSearch() {
      if (!navbar || !isMobileViewport()) return;
      navbar.classList.add('search-expanded');
      setTimeout(() => searchInput.focus(), 120);
    }

    function collapseMobileSearch() {
      if (!navbar) return;
      navbar.classList.remove('search-expanded');
      suggestions.classList.remove('active');
      searchInput.blur();
    }

    function executeSearch() {
      const query = searchInput.value.trim();
      const cat = searchSelect?.value || '';
      if (query) {
        const params = new URLSearchParams({ q: query });
        if (cat) params.set('cat', cat);
        window.location.href = `${toPagesPath('products.html')}?${params.toString()}`;
      } else if (cat) {
        window.location.href = `${toPagesPath('products.html')}?cat=${encodeURIComponent(cat)}`;
      } else {
        searchInput.focus();
      }
    }

    searchBtn?.addEventListener('click', (e) => {
      e.preventDefault();
      if (isMobileViewport() && navbar && !navbar.classList.contains('search-expanded')) {
        expandMobileSearch();
        return;
      }
      executeSearch();
    });

    searchCloseBtn?.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      searchInput.value = '';
      collapseMobileSearch();
    });

    searchInput.addEventListener('input', debounce(function() {
      const query = this.value.trim().toLowerCase();

      if (query.length < 2) {
        suggestions.classList.remove('active');
        return;
      }

      const results = STORE_DATA.products
        .filter(p =>
          p.name.toLowerCase().includes(query) ||
          p.brand.toLowerCase().includes(query) ||
          p.category.toLowerCase().includes(query)
        )
        .slice(0, 6);

      if (results.length === 0) {
        suggestions.classList.remove('active');
        return;
      }

      suggestions.innerHTML = results.map(p => `
        <div class="suggestion-item" onclick="window.goToProduct(${p.id})">
          <div class="suggestion-icon">${p.image}</div>
          <div>
            <div class="suggestion-name">${p.name}</div>
            <div class="suggestion-category">${p.brand} · ${formatPrice(p.price)}</div>
          </div>
        </div>
      `).join('');

      suggestions.classList.add('active');
    }, 300));

    // Cerrar sugerencias y colapsar barra móvil al hacer clic fuera
    document.addEventListener('click', (e) => {
      if (!e.target.closest('.search-bar')) {
        suggestions.classList.remove('active');
        if (isMobileViewport() && navbar?.classList.contains('search-expanded') && !e.target.closest('.navbar')) {
          collapseMobileSearch();
        }
      }
    });

    // Buscar con Enter o colapsar con Escape
    searchInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        executeSearch();
      } else if (e.key === 'Escape' && isMobileViewport()) {
        collapseMobileSearch();
      }
    });

    window.addEventListener('resize', () => {
      if (!isMobileViewport()) {
        navbar?.classList.remove('search-expanded');
      }
    });
  }

  // ---- Announcement Bar ----
  function initAnnouncementBar() {
    const closeBtn = document.querySelector('.announcement-close');
    const bar = document.querySelector('.announcement-bar');

    if (!closeBtn || !bar) return;

    // Check if previously closed
    if (sessionStorage.getItem('announcement_closed')) {
      bar.style.display = 'none';
      return;
    }

    closeBtn.addEventListener('click', () => {
      bar.style.display = 'none';
      sessionStorage.setItem('announcement_closed', '1');
    });
  }

  // ---- Newsletter ----
  function initNewsletter() {
    const forms = document.querySelectorAll('.newsletter-form');
    forms.forEach(form => {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const input = form.querySelector('input[type="email"]');
        const email = input?.value.trim();

        if (!email || !isValidEmail(email)) {
          showToast('Ingresa un correo electrónico válido', 'error');
          return;
        }

        // Simular registro
        showToast(`¡Suscrito con ${email}! 🎉 Recibirás las mejores ofertas.`, 'success', 4000);
        if (input) input.value = '';
      });
    });
  }

  function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  }

  // ---- Utilities ----
  function debounce(fn, delay) {
    let timer;
    return function(...args) {
      clearTimeout(timer);
      timer = setTimeout(() => fn.apply(this, args), delay);
    };
  }

  // ---- Promo Code ----
  function applyPromoCode(code) {
    const promoCodes = {
      'TESCO10': { type: 'percent', value: 10, label: '10% de descuento' },
      'ESTUDIANTE15': { type: 'percent', value: 15, label: '15% descuento estudiantil' },
      'TESCO50': { type: 'fixed', value: 50, label: '$50 de descuento' },
      'BIENVENIDO': { type: 'percent', value: 5, label: '5% de bienvenida' },
    };

    const promo = promoCodes[code?.toUpperCase()];
    if (!promo) {
      showToast('Código de promoción inválido', 'error');
      return;
    }

    showToast(`✅ Código "${code.toUpperCase()}" aplicado: ${promo.label}`, 'success');

    const discountEl = document.getElementById('cart-discount');
    const total = getCartTotal();
    const discount = promo.type === 'percent'
      ? (total * promo.value / 100)
      : promo.value;

    if (discountEl) {
      discountEl.textContent = `-${formatPrice(discount)}`;
      discountEl.closest('.cart-summary-row')?.classList.remove('hidden');
    }
  }

  // ---- Product Navigation ----
  window.goToProduct = function(id) {
    const product = getProduct(id);
    document.querySelector('.search-suggestions')?.classList.remove('active');
    if (document.getElementById('quick-view-modal')) {
      window.openQuickView(id);
      return;
    }
    if (product) {
      window.location.href = `${toPagesPath('products.html')}?q=${encodeURIComponent(product.name)}`;
    }
  };

  window.shareProduct = function(id) {
    const product = getProduct(id);
    if (!product) return;

    if (navigator.share) {
      navigator.share({
        title: product.name,
        text: `Mira este producto en TESCo Tech: ${product.name} - ${formatPrice(product.price)}`,
        url: window.location.href,
      }).catch(() => {});
    } else {
      navigator.clipboard.writeText(window.location.href).then(() => {
        showToast('Enlace copiado al portapapeles 📋', 'info');
      });
    }
  };

  // ---- Expose global functions ----
  window.addToCart = addToCart;
  window.removeFromCart = removeFromCart;
  window.updateCartQty = updateCartQty;
  window.toggleWishlist = toggleWishlist;
  window.toggleWishlistPanel = toggleWishlistPanel;
  window.openUserMenu = openUserMenu;
  window.openCart = openCart;
  window.closeCart = closeCart;
  window.clearCart = clearCart;
  window.applyPromoCode = applyPromoCode;
  window.formatPrice = formatPrice;
  window.createProductCard = createProductCard;
  window.showToast = showToast;
  window.generateStars = generateStars;
  window.getProduct = getProduct;
  window.openMobileMenu = () => openMobileMenuFn();
  window.closeMobileMenu = () => closeMobileMenuFn();
  window.toggleMobileMenu = () => toggleMobileMenuFn();

  // ---- Init ----
  document.addEventListener('DOMContentLoaded', () => {
    // UI state
    updateCartUI();
    updateWishlistUI();
    updateUserUI();

    // Componentes
    ensureGlobalModals();
    initNavbarScroll();
    initScrollTop();
    initMobileMenu();
    initFloatingDock();
    initSearch();
    initAnnouncementBar();
    initNewsletter();
    initHeroSlider();
    initCategoryTabs();

    // Renderizar secciones
    renderFeaturedProducts();
    renderBestsellerProducts();
    renderNewProducts();
    renderDealOfDay();

    // Cart events
    document.getElementById('cart-close')?.addEventListener('click', closeCart);
    document.getElementById('cart-overlay')?.addEventListener('click', closeCart);

    document.getElementById('cart-promo-apply')?.addEventListener('click', () => {
      const input = document.getElementById('cart-promo-input');
      applyPromoCode(input?.value);
    });

    document.getElementById('btn-checkout')?.addEventListener('click', () => {
      if (AppState.cart.length === 0) {
        showToast('Tu carrito está vacío', 'warning');
        return;
      }
      window.location.href = toPagesPath('checkout.html');
    });

    // Announcement bar close
    document.querySelector('.announcement-close')?.addEventListener('click', function() {
      this.closest('.announcement-bar')?.remove();
    });

    console.log('🚀 TESCo Tech Store inicializado correctamente');
  });

})();
