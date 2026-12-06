// =============================================
// CircuitTESCo - Lógica Principal del Marketplace
// Tecnológico de Estudios Superiores de Coacalco
// =============================================

(function() {
  'use strict';

  const STORAGE_KEYS = {
    USER: 'circuittesco_user',
    ACCOUNTS: 'circuittesco_accounts',
    USER_PRODUCTS: 'circuittesco_user_products',
    CHATS: 'circuittesco_chats',
    WISHLIST: 'circuittesco_wishlist'
  };

  // ---- Estado Global ----
  const AppState = {
    user: JSON.parse(localStorage.getItem(STORAGE_KEYS.USER) || 'null'),
    accounts: JSON.parse(localStorage.getItem(STORAGE_KEYS.ACCOUNTS) || '[]'),
    userProducts: JSON.parse(localStorage.getItem(STORAGE_KEYS.USER_PRODUCTS) || '[]'),
    chats: JSON.parse(localStorage.getItem(STORAGE_KEYS.CHATS) || 'null'),
    wishlist: JSON.parse(localStorage.getItem(STORAGE_KEYS.WISHLIST) || '[]'),
    activeChatId: null,
    currentBanner: 0,
    bannerInterval: null,
    authTab: 'login'
  };

  // Inicializar chats de demostración si no hay guardados
  if (!Array.isArray(AppState.chats)) {
    AppState.chats = JSON.parse(JSON.stringify(STORE_DATA.initialChats || []));
    localStorage.setItem(STORAGE_KEYS.CHATS, JSON.stringify(AppState.chats));
  }

  // Fusionar publicaciones creadas por usuarios con el catálogo base
  function loadUserProductsIntoStore() {
    if (!Array.isArray(AppState.userProducts) || AppState.userProducts.length === 0) return;
    const existingIds = new Set(STORE_DATA.products.map(p => p.id));
    const toPrepend = AppState.userProducts.filter(p => !existingIds.has(p.id));
    if (toPrepend.length > 0) {
      STORE_DATA.products = [...toPrepend, ...STORE_DATA.products];
    }
  }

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
  function saveChats() {
    localStorage.setItem(STORAGE_KEYS.CHATS, JSON.stringify(AppState.chats));
    updateMessagesUI();
  }

  function saveUserProducts() {
    localStorage.setItem(STORAGE_KEYS.USER_PRODUCTS, JSON.stringify(AppState.userProducts));
  }

  function saveAccounts() {
    localStorage.setItem(STORAGE_KEYS.ACCOUNTS, JSON.stringify(AppState.accounts));
  }

  function saveUser() {
    if (AppState.user) {
      localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(AppState.user));
    } else {
      localStorage.removeItem(STORAGE_KEYS.USER);
    }
    updateUserUI();
  }

  function saveWishlist() {
    localStorage.setItem(STORAGE_KEYS.WISHLIST, JSON.stringify(AppState.wishlist));
  }

  // ---- Helpers generales ----
  function formatPrice(price) {
    return new Intl.NumberFormat('es-MX', {
      style: 'currency',
      currency: 'MXN',
      minimumFractionDigits: 0,
    }).format(Number(price) || 0);
  }

  function generateStars(rating) {
    let stars = '';
    for (let i = 1; i <= 5; i++) {
      stars += i <= Math.floor(rating || 5) ? '★' : '☆';
    }
    return stars;
  }

  function getProduct(id) {
    return STORE_DATA.products.find(p => p.id === id);
  }

  function escapeHTML(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getCurrentTime() {
    const now = new Date();
    return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  }

  function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  }

  function isInstitutionalEmail(email) {
    return /@tesco\.(edomex\.gob|edu)\.mx$/i.test(String(email || '').trim());
  }

  function showToast(message, type = 'success', duration = 3200) {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const icons = { success: '✅', error: '❌', warning: '⚠️', info: 'ℹ️' };
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `
      <span class="toast-icon">${icons[type] || icons.info}</span>
      <span class="toast-message">${escapeHTML(message)}</span>
      <button class="toast-close" onclick="this.parentElement.remove()">✕</button>
    `;

    container.appendChild(toast);

    setTimeout(() => {
      toast.style.animation = 'slideOutRight 0.3s ease forwards';
      setTimeout(() => toast.remove(), 300);
    }, duration);
  }

  // ---- Favoritos / Guardar publicación ----
  function isInWishlist(productId) {
    return AppState.wishlist.includes(productId);
  }

  function toggleWishlist(productId) {
    const index = AppState.wishlist.indexOf(productId);
    if (index > -1) {
      AppState.wishlist.splice(index, 1);
      showToast('Publicación quitada de guardados', 'info');
    } else {
      AppState.wishlist.push(productId);
      const product = getProduct(productId);
      showToast(`${product?.name || 'Artículo'} guardado ❤️`, 'success');
    }
    saveWishlist();
    document.querySelectorAll(`[data-wishlist-btn="${productId}"]`).forEach(btn => {
      const saved = AppState.wishlist.includes(productId);
      btn.classList.toggle('active', saved);
      btn.textContent = saved ? '❤️' : '🤍';
      btn.title = saved ? 'Quitar de guardados' : 'Guardar publicación';
    });
  }

  // ---- Tarjeta de Producto (Estilo Marketplace) ----
  function createProductCard(product, options = {}) {
    const isPreview = Boolean(options.preview);
    const saved = !isPreview && isInWishlist(product.id);
    const condition = product.condition || 'Nuevo';
    const conditionClass = condition === 'Nuevo' ? 'badge-new' : 'badge-warning';
    const discountBadge = product.discount > 0
      ? `<span class="badge badge-sale">-${product.discount}%</span>` : '';
    const userBadge = product.isUserListing
      ? `<span class="badge badge-success">📣 Publicado</span>` : '';

    const sellerName = product.seller?.name || 'Comunidad TESCo';
    const sellerAvatar = product.seller?.avatar || '🧑‍🎓';
    const campusSpot = product.campusLocation || 'Campus TESCo';

    const priceSection = product.originalPrice && product.originalPrice > product.price
      ? `<div class="product-price-row">
          <span class="product-price">${formatPrice(product.price)}</span>
          <span class="product-price-original">${formatPrice(product.originalPrice)}</span>
          ${product.discount ? `<span class="product-discount">-${product.discount}%</span>` : ''}
         </div>`
      : `<div class="product-price-row">
          <span class="product-price">${formatPrice(product.price)}</span>
         </div>`;

    const actionAttrs = isPreview
      ? 'disabled style="opacity:0.9;cursor:default;"'
      : `onclick="window.contactSeller(${product.id})"`;

    const quickActions = isPreview ? '' : `
      <div class="product-quick-actions">
        <button class="quick-action-btn ${saved ? 'active' : ''}"
          data-wishlist-btn="${product.id}"
          onclick="window.toggleWishlist(${product.id})"
          title="${saved ? 'Quitar de guardados' : 'Guardar publicación'}">
          ${saved ? '❤️' : '🤍'}
        </button>
        <button class="quick-action-btn" onclick="window.openQuickView(${product.id})" title="Ver detalles">
          👁️
        </button>
        <button class="quick-action-btn" onclick="window.shareProduct(${product.id})" title="Compartir">
          🔗
        </button>
      </div>
      <div class="product-view-overlay">
        <button class="btn-quick-view" onclick="window.openQuickView(${product.id})">
          👁️ Ver Detalles
        </button>
      </div>
    `;

    const deleteButton = (!isPreview && product.isUserListing)
      ? `<button type="button" class="btn btn-ghost btn-sm" style="width:100%;margin-top:6px;color:var(--color-danger);" onclick="window.deleteUserProduct(${product.id})">🗑️ Eliminar mi publicación</button>`
      : '';

    return `
      <div class="product-card" data-product-id="${product.id}">
        <div class="product-badges">
          <span class="badge ${conditionClass}">${escapeHTML(condition)}</span>
          ${discountBadge}
          ${userBadge}
        </div>
        <div class="product-image-wrapper" style="background:${product.imageColor || 'var(--color-gray-50)'}">
          <div class="product-image" style="display:flex;align-items:center;justify-content:center;font-size:78px;">
            ${product.image || '📦'}
          </div>
          ${quickActions}
        </div>
        <div class="product-info">
          <div class="product-brand">${escapeHTML(product.brand || 'TESCo')}</div>
          <div class="product-name">${escapeHTML(product.name || 'Nombre del producto')}</div>
          ${priceSection}
          <div class="product-marketplace-meta">
            <div class="product-seller-line">
              <span>${sellerAvatar}</span>
              <span><strong>${escapeHTML(sellerName)}</strong></span>
            </div>
            <div class="product-campus-line">
              <span>📍</span>
              <span>${escapeHTML(campusSpot)}</span>
            </div>
          </div>
        </div>
        <div class="product-card-footer">
          <button class="btn-add-cart" ${actionAttrs}>
            💬 Enviar Mensaje
          </button>
          ${deleteButton}
        </div>
      </div>
    `;
  }

  // ---- Ventana Flotante de Mensajes (Reemplaza Carrito) ----
  function getUnreadMessagesCount() {
    return AppState.chats.reduce((sum, chat) => sum + (chat.unread || 0), 0);
  }

  function updateMessagesUI() {
    const unread = getUnreadMessagesCount();
    document.querySelectorAll('.messages-count, .cart-count').forEach(el => {
      el.textContent = unread;
      el.style.display = unread > 0 ? 'flex' : 'none';
    });
    const headerBadge = document.getElementById('messages-count-badge');
    if (headerBadge) {
      headerBadge.textContent = AppState.chats.length;
    }
  }

  function ensureMessagesDrawer() {
    let drawer = document.getElementById('messages-drawer') || document.getElementById('cart-drawer');
    let overlay = document.getElementById('messages-overlay') || document.getElementById('cart-overlay');

    if (!overlay) {
      overlay = document.createElement('div');
      overlay.className = 'cart-overlay';
      overlay.id = 'messages-overlay';
      document.body.appendChild(overlay);
    }

    if (!drawer) {
      drawer = document.createElement('aside');
      drawer.className = 'cart-drawer messages-drawer';
      drawer.id = 'messages-drawer';
      drawer.setAttribute('aria-label', 'Mensajes del Marketplace');
      document.body.appendChild(drawer);
    } else {
      drawer.id = 'messages-drawer';
      drawer.classList.add('messages-drawer');
    }

    drawer.innerHTML = `
      <div class="cart-header">
        <div class="cart-title">
          📨 Mensajes
          <span class="cart-count-badge" id="messages-count-badge">${AppState.chats.length}</span>
        </div>
        <button class="cart-close" id="messages-close" aria-label="Cerrar mensajes">✕</button>
      </div>
      <div class="messages-body" id="messages-drawer-body"></div>
    `;

    document.getElementById('messages-close')?.addEventListener('click', closeMessagesDrawer);
    overlay.addEventListener('click', closeMessagesDrawer);
  }

  function openMessagesDrawer(chatId = null) {
    ensureMessagesDrawer();
    const drawer = document.getElementById('messages-drawer');
    const overlay = document.getElementById('messages-overlay') || document.getElementById('cart-overlay');
    if (!drawer) return;

    drawer.classList.add('open');
    overlay?.classList.add('active');
    document.body.style.overflow = 'hidden';

    if (chatId) {
      openChatThread(chatId);
    } else {
      AppState.activeChatId = null;
      renderMessagesList();
    }
  }

  function closeMessagesDrawer() {
    const drawer = document.getElementById('messages-drawer') || document.getElementById('cart-drawer');
    const overlay = document.getElementById('messages-overlay') || document.getElementById('cart-overlay');
    drawer?.classList.remove('open');
    overlay?.classList.remove('active');
    document.body.style.overflow = '';
  }

  function renderMessagesList() {
    const body = document.getElementById('messages-drawer-body');
    if (!body) return;

    updateMessagesUI();

    if (AppState.chats.length === 0) {
      body.innerHTML = `
        <div class="cart-empty">
          <div class="cart-empty-icon">💬</div>
          <h3>No tienes mensajes aún</h3>
          <p>Elige un producto del catálogo y presiona "Enviar Mensaje" para contactar al vendedor en el TESCo.</p>
          <button class="btn btn-primary" onclick="closeMessagesDrawer()">Explorar Marketplace</button>
        </div>
      `;
      return;
    }

    body.innerHTML = `
      <div class="chat-list-view">
        <div style="font-size:.78rem;color:var(--text-muted);padding:0 4px;">
          Selecciona una conversación para chatear dentro del campus TESCo:
        </div>
        ${AppState.chats.map(chat => {
          const product = getProduct(chat.productId);
          const lastMsg = chat.messages[chat.messages.length - 1];
          const productTitle = product ? `${product.image} ${product.name}` : (chat.productName || 'Artículo CircuitTESCo');
          return `
            <button type="button" class="chat-thread-item" onclick="window.openChatThread('${chat.id}')">
              <div class="chat-thread-avatar">${chat.participantAvatar || '👤'}</div>
              <div class="chat-thread-info">
                <div class="chat-thread-top">
                  <span class="chat-thread-name">${escapeHTML(chat.participantName)}</span>
                  <span class="chat-thread-time">${escapeHTML(lastMsg?.time || '')}</span>
                </div>
                <div class="chat-thread-product">${escapeHTML(productTitle)}</div>
                <div class="chat-thread-preview">${lastMsg?.sender === 'me' ? 'Tú: ' : ''}${escapeHTML(lastMsg?.text || 'Inicia la conversación')}</div>
              </div>
              ${chat.unread > 0 ? `<span class="chat-unread-pill">${chat.unread}</span>` : ''}
            </button>
          `;
        }).join('')}
      </div>
    `;
  }

  function openChatThread(chatId) {
    const chat = AppState.chats.find(c => c.id === chatId);
    const body = document.getElementById('messages-drawer-body');
    if (!chat || !body) return;

    AppState.activeChatId = chatId;
    chat.unread = 0;
    saveChats();

    const product = getProduct(chat.productId);
    const prodImg = product?.image || chat.productImage || '📦';
    const prodName = product?.name || chat.productName || 'Artículo CircuitTESCo';
    const prodPrice = product ? formatPrice(product.price) : formatPrice(chat.productPrice || 0);
    const prodSpot = product?.campusLocation || chat.campusSpot || 'Campus TESCo';

    body.innerHTML = `
      <div class="chat-conversation-view">
        <div class="chat-conv-subbar">
          <button type="button" class="chat-back-btn" id="chat-back-to-list" title="Volver a chats">←</button>
          <div class="chat-thread-avatar" style="width:38px;height:38px;font-size:18px;">${chat.participantAvatar || '👤'}</div>
          <div style="min-width:0;flex:1;">
            <div style="font-weight:700;font-size:.92rem;color:var(--text-primary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
              ${escapeHTML(chat.participantName)}
            </div>
            <div style="font-size:.74rem;color:var(--color-success);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
              ● ${escapeHTML(chat.participantEmail || 'Comunidad TESCo')}
            </div>
          </div>
        </div>

        <div class="chat-product-banner">
          <div class="chat-product-thumb">${prodImg}</div>
          <div style="min-width:0;flex:1;">
            <div style="font-size:.82rem;font-weight:700;color:var(--text-primary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
              ${escapeHTML(prodName)}
            </div>
            <div style="font-size:.75rem;color:var(--text-muted);">
              <strong style="color:var(--color-primary);">${prodPrice}</strong> · 📍 ${escapeHTML(prodSpot)}
            </div>
          </div>
        </div>

        <div class="chat-messages-scroll" id="chat-messages-scroll">
          ${chat.messages.map(m => `
            <div class="chat-bubble-row ${m.sender === 'me' ? 'me' : 'them'}">
              <div class="chat-bubble">${escapeHTML(m.text)}</div>
              <div class="chat-time">${escapeHTML(m.time)}</div>
            </div>
          `).join('')}
        </div>

        <div class="chat-quick-replies">
          <button type="button" class="chat-quick-chip" data-quick-msg="Hola, ¿sigue disponible este artículo?">¿Sigue disponible?</button>
          <button type="button" class="chat-quick-chip" data-quick-msg="¿En qué edificio del TESCo entregas?">¿Dónde entregas?</button>
          <button type="button" class="chat-quick-chip" data-quick-msg="¿Nos vemos hoy saliendo de clases?">¿Nos vemos hoy?</button>
        </div>

        <form class="chat-composer" id="chat-composer-form">
          <input type="text" class="chat-composer-input" id="chat-composer-input"
            placeholder="Escribe un mensaje al vendedor..." autocomplete="off" required>
          <button type="submit" class="btn btn-primary btn-sm" style="border-radius:var(--radius-full);padding:.65rem 1rem;">
            Enviar ➤
          </button>
        </form>
      </div>
    `;

    const scrollBox = document.getElementById('chat-messages-scroll');
    if (scrollBox) scrollBox.scrollTop = scrollBox.scrollHeight;

    document.getElementById('chat-back-to-list')?.addEventListener('click', () => {
      AppState.activeChatId = null;
      renderMessagesList();
    });

    body.querySelectorAll('.chat-quick-chip').forEach(chip => {
      chip.addEventListener('click', () => {
        sendChatMessage(chatId, chip.dataset.quickMsg);
      });
    });

    document.getElementById('chat-composer-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const input = document.getElementById('chat-composer-input');
      const text = input?.value.trim();
      if (!text) return;
      input.value = '';
      sendChatMessage(chatId, text);
    });

    setTimeout(() => document.getElementById('chat-composer-input')?.focus(), 100);
  }

  function sendChatMessage(chatId, text) {
    const chat = AppState.chats.find(c => c.id === chatId);
    if (!chat || !text) return;

    chat.messages.push({
      id: `m-${Date.now()}`,
      sender: 'me',
      text,
      time: getCurrentTime()
    });

    // Mover chat al inicio de la lista
    AppState.chats = [chat, ...AppState.chats.filter(c => c.id !== chatId)];
    saveChats();
    openChatThread(chatId);

    // Respuesta automática simulada del vendedor para demostración académica
    const sellerName = chat.participantName;
    const spot = chat.campusSpot || 'el Edificio de Sistemas';
    setTimeout(() => {
      const targetChat = AppState.chats.find(c => c.id === chatId);
      if (!targetChat) return;

      const lower = text.toLowerCase();
      let reply = `¡Recibido! Soy ${sellerName}. Con gusto nos ponemos de acuerdo para vernos en ${spot} en el TESCo.`;
      if (lower.includes('disponible')) {
        reply = `¡Hola! Sí, todavía lo tengo disponible. Podemos acordar entrega hoy en ${spot}.`;
      } else if (lower.includes('donde') || lower.includes('dónde') || lower.includes('edificio') || lower.includes('entreg')) {
        reply = `Normalmente entrego en ${spot} o en la Cafetería Central del TESCo entre clases.`;
      } else if (lower.includes('hoy') || lower.includes('hora')) {
        reply = `Hoy estoy en el campus hasta las 18:00 hrs. Dime a qué hora sales de clase y te lo llevo.`;
      }

      targetChat.messages.push({
        id: `m-${Date.now() + 1}`,
        sender: 'them',
        text: reply,
        time: getCurrentTime()
      });

      const drawerOpen = document.getElementById('messages-drawer')?.classList.contains('open');
      if (!drawerOpen || AppState.activeChatId !== chatId) {
        targetChat.unread = (targetChat.unread || 0) + 1;
      }

      saveChats();

      if (drawerOpen && AppState.activeChatId === chatId) {
        openChatThread(chatId);
      } else if (drawerOpen && !AppState.activeChatId) {
        renderMessagesList();
      }
    }, 900);
  }

  function contactSeller(productId) {
    const product = getProduct(productId);
    if (!product) return;

    let chat = AppState.chats.find(c => c.productId === productId);
    if (!chat) {
      const sellerName = product.seller?.name || 'Vendedor TESCo';
      chat = {
        id: `chat-${productId}-${Date.now()}`,
        productId: product.id,
        productName: product.name,
        productPrice: product.price,
        productImage: product.image,
        participantName: sellerName,
        participantEmail: product.seller?.email || 'comunidad@tesco.edomex.gob.mx',
        participantRole: product.seller?.role || 'Comunidad TESCo',
        participantAvatar: product.seller?.avatar || '🧑‍🎓',
        campusSpot: product.campusLocation || 'Campus TESCo',
        unread: 0,
        messages: [
          {
            id: `m-init-${Date.now()}`,
            sender: 'them',
            text: `¡Hola! Publicación activa: ${product.name} (${formatPrice(product.price)}). Escríbeme si te interesa verlo en ${product.campusLocation || 'el TESCo'}.`,
            time: getCurrentTime()
          }
        ]
      };
      AppState.chats.unshift(chat);
      saveChats();
    }

    openMessagesDrawer(chat.id);
  }

  // ---- Modales Globales: Vender, Cuenta, QuickView ----
  function ensureGlobalModals() {
    // Modal Vender (Plantilla para publicar en catálogo)
    if (!document.getElementById('sell-modal')) {
      const sellEl = document.createElement('div');
      sellEl.className = 'modal-backdrop';
      sellEl.id = 'sell-modal';
      sellEl.setAttribute('role', 'dialog');
      sellEl.setAttribute('aria-modal', 'true');
      sellEl.innerHTML = `
        <div class="modal modal-lg">
          <div class="modal-header">
            <h2 class="modal-title">📣 Publicar Artículo en CircuitTESCo</h2>
            <button class="modal-close" onclick="closeModal('sell-modal')" aria-label="Cerrar">✕</button>
          </div>
          <div class="modal-body" id="sell-modal-body"></div>
        </div>
      `;
      document.body.appendChild(sellEl);
    }

    // Modal Cuenta
    if (!document.getElementById('account-modal')) {
      const accountEl = document.createElement('div');
      accountEl.className = 'modal-backdrop';
      accountEl.id = 'account-modal';
      accountEl.setAttribute('role', 'dialog');
      accountEl.setAttribute('aria-modal', 'true');
      accountEl.innerHTML = `
        <div class="modal">
          <div class="modal-header">
            <h2 class="modal-title">👤 Cuenta CircuitTESCo</h2>
            <button class="modal-close" onclick="closeModal('account-modal')" aria-label="Cerrar">✕</button>
          </div>
          <div class="modal-body" id="account-modal-body"></div>
        </div>
      `;
      document.body.appendChild(accountEl);
    }
  }

  // ---- Función VENDER: Plantilla interactiva con vista previa tipo catálogo ----
  function openSellModal() {
    ensureGlobalModals();
    renderSellModal();
    openModal('sell-modal');
  }

  function renderSellModal() {
    const body = document.getElementById('sell-modal-body');
    if (!body) return;

    const currentSellerName = AppState.user?.name || 'Estudiante TESCo';
    const currentSellerEmail = AppState.user?.email || 'alumno@tesco.edomex.gob.mx';
    const emojis = ['🔌', '📡', '🌐', '⚡', '🛠️', '📦', '🧠', '🔋', '🔥', '🖥️'];

    body.innerHTML = `
      <div class="sell-layout">
        <form id="sell-product-form" style="display:flex;flex-direction:column;gap:.85rem;">
          <div class="form-group">
            <label class="form-label">Nombre del producto *</label>
            <input type="text" class="form-control" id="sell-name"
              placeholder="Ej. Arduino Mega 2560 + Cable USB" maxlength="70" required>
          </div>

          <div style="display:grid;grid-template-columns:1fr 1fr;gap:.75rem;">
            <div class="form-group">
              <label class="form-label">Precio (MXN) *</label>
              <input type="number" class="form-control" id="sell-price"
                placeholder="250" min="1" step="1" required>
            </div>
            <div class="form-group">
              <label class="form-label">Condición *</label>
              <select class="form-control" id="sell-condition">
                <option value="Nuevo">Nuevo</option>
                <option value="Seminuevo">Seminuevo</option>
                <option value="Usado - Buen estado">Usado - Buen estado</option>
              </select>
            </div>
          </div>

          <div style="display:grid;grid-template-columns:1fr 1fr;gap:.75rem;">
            <div class="form-group">
              <label class="form-label">Categoría *</label>
              <select class="form-control" id="sell-category">
                ${STORE_DATA.categories.map(c =>
                  `<option value="${c.id}">${c.icon} ${c.name}</option>`
                ).join('')}
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">Marca / Modelo</label>
              <input type="text" class="form-control" id="sell-brand" placeholder="Arduino, Steren, Uni-T...">
            </div>
          </div>

          <div class="form-group">
            <label class="form-label">Punto de entrega en TESCo *</label>
            <select class="form-control" id="sell-campus">
              <option value="Edificio de Sistemas (ISC/TIC)">Edificio de Sistemas (ISC/TIC)</option>
              <option value="Cafetería Central TESCo">Cafetería Central TESCo</option>
              <option value="Lab. de Electrónica">Lab. de Electrónica</option>
              <option value="Edificio de Redes / CISCO">Edificio de Redes / CISCO</option>
              <option value="Biblioteca TESCo">Biblioteca TESCo</option>
              <option value="Explanada Principal TESCo">Explanada Principal TESCo</option>
            </select>
          </div>

          <div class="form-group">
            <label class="form-label">Ícono de tu publicación</label>
            <div class="emoji-picker-row" id="sell-emoji-picker">
              ${emojis.map((em, i) => `
                <button type="button" class="emoji-choice ${i === 0 ? 'selected' : ''}" data-emoji="${em}">${em}</button>
              `).join('')}
            </div>
            <input type="hidden" id="sell-emoji" value="${emojis[0]}">
          </div>

          <div class="form-group">
            <label class="form-label">Información adicional / Detalles *</label>
            <textarea class="form-control" id="sell-desc" rows="2"
              placeholder="Ej. Funciona al 100%, incluye jumpers. Entrego entre clases." required></textarea>
          </div>

          ${AppState.user ? `
            <div style="font-size:.8rem;color:var(--color-success);background:#eefbf3;padding:.6rem .85rem;border-radius:var(--radius-md);">
              ✅ Publicando como <strong>${escapeHTML(currentSellerName)}</strong> (${escapeHTML(currentSellerEmail)})
            </div>
          ` : `
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:.75rem;">
              <div class="form-group">
                <label class="form-label">Tu nombre *</label>
                <input type="text" class="form-control" id="sell-seller-name" placeholder="Tu nombre" required>
              </div>
              <div class="form-group">
                <label class="form-label">Correo @tesco.edomex.gob.mx *</label>
                <input type="email" class="form-control" id="sell-seller-email" placeholder="nombre@tesco.edomex.gob.mx" required>
              </div>
            </div>
          `}

          <button type="submit" class="btn btn-primary btn-lg w-full">
            🚀 Publicar en el Catálogo
          </button>
        </form>

        <div class="sell-preview-panel">
          <div class="sell-preview-label">
            <span>👁️ Vista previa en catálogo</span>
            <span class="badge badge-primary">Plantilla</span>
          </div>
          <div id="sell-live-preview"></div>
        </div>
      </div>
    `;

    function getDraftProduct() {
      const nameVal = document.getElementById('sell-name')?.value.trim() || 'Nombre de tu producto';
      const priceVal = parseFloat(document.getElementById('sell-price')?.value) || 0;
      const condVal = document.getElementById('sell-condition')?.value || 'Nuevo';
      const catVal = document.getElementById('sell-category')?.value || 'microcontroladores';
      const brandVal = document.getElementById('sell-brand')?.value.trim() || 'TESCo';
      const campusVal = document.getElementById('sell-campus')?.value || 'Campus TESCo';
      const emojiVal = document.getElementById('sell-emoji')?.value || '🔌';
      const descVal = document.getElementById('sell-desc')?.value.trim() || 'Agrega detalles de tu artículo.';
      const sellerName = AppState.user?.name || document.getElementById('sell-seller-name')?.value.trim() || 'Alumno TESCo';

      return {
        id: 0,
        name: nameVal,
        brand: brandVal,
        category: catVal,
        price: priceVal,
        originalPrice: null,
        discount: 0,
        rating: 5.0,
        reviews: 1,
        stock: 1,
        condition: condVal,
        campusLocation: campusVal,
        seller: {
          name: sellerName,
          avatar: AppState.user?.avatar || '🧑‍🎓',
          email: AppState.user?.email || currentSellerEmail
        },
        isUserListing: true,
        image: emojiVal,
        imageColor: '#f0f5ff',
        description: descVal,
        specs: [
          `Condición: ${condVal}`,
          `Entrega: ${campusVal}`,
          descVal
        ]
      };
    }

    function updatePreview() {
      const previewEl = document.getElementById('sell-live-preview');
      if (previewEl) {
        previewEl.innerHTML = createProductCard(getDraftProduct(), { preview: true });
      }
    }

    // Bind emoji choices
    body.querySelectorAll('.emoji-choice').forEach(btn => {
      btn.addEventListener('click', () => {
        body.querySelectorAll('.emoji-choice').forEach(b => b.classList.remove('selected'));
        btn.classList.add('selected');
        document.getElementById('sell-emoji').value = btn.dataset.emoji;
        updatePreview();
      });
    });

    // Live updates on form fields
    ['sell-name', 'sell-price', 'sell-condition', 'sell-category', 'sell-brand', 'sell-campus', 'sell-desc', 'sell-seller-name']
      .forEach(id => {
        const el = document.getElementById(id);
        el?.addEventListener('input', updatePreview);
        el?.addEventListener('change', updatePreview);
      });

    updatePreview();

    document.getElementById('sell-product-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = document.getElementById('sell-name').value.trim();
      const price = parseFloat(document.getElementById('sell-price').value);
      const desc = document.getElementById('sell-desc').value.trim();

      if (!name || !price || price <= 0 || !desc) {
        showToast('Completa nombre, precio válido y descripción', 'error');
        return;
      }

      let sellerName = AppState.user?.name;
      let sellerEmail = AppState.user?.email;
      let sellerRole = AppState.user?.role || 'Comunidad TESCo';

      if (!AppState.user) {
        sellerName = document.getElementById('sell-seller-name')?.value.trim();
        sellerEmail = document.getElementById('sell-seller-email')?.value.trim();
        if (!sellerName || !isValidEmail(sellerEmail)) {
          showToast('Ingresa tu nombre y correo válido para publicar', 'error');
          return;
        }
        if (!isInstitutionalEmail(sellerEmail)) {
          showToast('Tip: Usa tu correo @tesco.edomex.gob.mx para insignia institucional', 'warning', 3500);
        }
      }

      const newProduct = {
        id: Date.now(),
        name,
        brand: document.getElementById('sell-brand').value.trim() || 'TESCo',
        category: document.getElementById('sell-category').value,
        price: Math.round(price),
        originalPrice: null,
        discount: 0,
        rating: 5.0,
        reviews: 1,
        stock: 1,
        condition: document.getElementById('sell-condition').value,
        campusLocation: document.getElementById('sell-campus').value,
        seller: {
          id: `seller-${Date.now()}`,
          name: sellerName,
          email: sellerEmail,
          role: sellerRole,
          avatar: '🧑‍🎓'
        },
        isNew: true,
        isFeatured: true,
        isBestseller: false,
        isUserListing: true,
        image: document.getElementById('sell-emoji').value || '📦',
        imageColor: '#eef4ff',
        description: desc,
        specs: [
          `Condición: ${document.getElementById('sell-condition').value}`,
          `Punto de entrega: ${document.getElementById('sell-campus').value}`,
          `Vendedor: ${sellerName} (${sellerEmail})`,
          desc
        ],
        tags: [document.getElementById('sell-condition').value, 'Campus TESCo']
      };

      AppState.userProducts.unshift(newProduct);
      saveUserProducts();
      STORE_DATA.products.unshift(newProduct);

      // Refrescar grillas visibles en la página actual
      renderFeaturedProducts();
      renderBestsellerProducts();
      renderNewProducts();
      if (typeof window.renderProducts === 'function') {
        window.renderProducts();
      }

      closeModal('sell-modal');
      showToast(`¡"${newProduct.name}" ya está publicado en el catálogo! 📣`, 'success', 4000);
    });
  }

  function deleteUserProduct(productId) {
    AppState.userProducts = AppState.userProducts.filter(p => p.id !== productId);
    saveUserProducts();
    STORE_DATA.products = STORE_DATA.products.filter(p => p.id !== productId);

    renderFeaturedProducts();
    renderBestsellerProducts();
    renderNewProducts();
    if (typeof window.renderProducts === 'function') {
      window.renderProducts();
    }
    showToast('Publicación eliminada del catálogo', 'info');
  }

  // ---- Función CUENTA: Iniciar sesión, Registrarse, Entrar con Google, Cerrar sesión ----
  function openUserMenu() {
    ensureGlobalModals();
    renderAccountModal();
    openModal('account-modal');
  }

  function getGoogleIconSVG() {
    return `<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M23.745 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-8.97z"/>
      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"/>
      <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"/>
      <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"/>
    </svg>`;
  }

  function renderAccountModal() {
    const body = document.getElementById('account-modal-body');
    if (!body) return;

    if (AppState.user) {
      const myPostsCount = AppState.userProducts.filter(
        p => p.seller?.email === AppState.user.email
      ).length;
      const verified = isInstitutionalEmail(AppState.user.email);

      body.innerHTML = `
        <div class="account-profile-card">
          <div class="account-avatar-lg">${AppState.user.avatar || '👤'}</div>
          <div style="min-width:0;">
            <div style="font-weight:700;font-size:1.1rem;color:var(--text-primary);">${escapeHTML(AppState.user.name)}</div>
            <div style="font-size:.82rem;color:var(--text-muted);word-break:break-all;">${escapeHTML(AppState.user.email)}</div>
            <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:.45rem;">
              <span class="badge ${verified ? 'badge-success' : 'badge-primary'}">
                ${verified ? '🎓 Institucional TESCo' : '👤 Cuenta Activa'}
              </span>
              ${AppState.user.provider === 'google' ? '<span class="badge badge-new">Google</span>' : ''}
            </div>
          </div>
        </div>

        <div class="account-stats-grid">
          <div class="account-stat-card" onclick="closeModal('account-modal'); openSellModal();">
            <div style="font-size:1.5rem;font-weight:800;color:var(--color-primary);">${myPostsCount}</div>
            <div style="font-size:.8rem;color:var(--text-muted);">📣 Mis Publicaciones</div>
          </div>
          <div class="account-stat-card" onclick="closeModal('account-modal'); openMessagesDrawer();">
            <div style="font-size:1.5rem;font-weight:800;color:var(--color-primary);">${AppState.chats.length}</div>
            <div style="font-size:.8rem;color:var(--text-muted);">📨 Mis Chats</div>
          </div>
        </div>

        <div style="display:flex;flex-direction:column;gap:.65rem;">
          <button type="button" class="btn btn-primary w-full" onclick="closeModal('account-modal'); openSellModal();">
            📣 Publicar Nuevo Producto
          </button>
          <button type="button" class="btn btn-outline w-full" id="account-logout-btn">
            🚪 Cerrar Sesión
          </button>
        </div>
      `;

      document.getElementById('account-logout-btn')?.addEventListener('click', () => {
        AppState.user = null;
        saveUser();
        renderAccountModal();
        showToast('Sesión cerrada correctamente', 'info');
      });
      return;
    }

    const isRegister = AppState.authTab === 'register';

    body.innerHTML = `
      <div class="auth-tabs">
        <button type="button" class="auth-tab ${!isRegister ? 'active' : ''}" data-auth-tab="login">
          Iniciar Sesión
        </button>
        <button type="button" class="auth-tab ${isRegister ? 'active' : ''}" data-auth-tab="register">
          Registrarse
        </button>
      </div>

      <button type="button" class="btn-google" id="btn-google-login">
        ${getGoogleIconSVG()}
        <span>Continuar con Google (@tesco.edomex.gob.mx)</span>
      </button>

      <div id="google-chooser" style="display:none;margin-top:.75rem;padding:.75rem;background:var(--color-gray-50);border:1px solid var(--color-gray-200);border-radius:var(--radius-lg);">
        <div style="font-size:.78rem;font-weight:700;color:var(--text-secondary);margin-bottom:.5rem;">
          Elige una cuenta Google institucional:
        </div>
        <div style="display:flex;flex-direction:column;gap:.45rem;">
          <button type="button" class="btn btn-ghost btn-sm" style="justify-content:flex-start;background:white;border:1px solid var(--color-gray-200);"
            data-google-account="Estudiante TESCo|estudiante.tic@tesco.edomex.gob.mx|Alumno ITIC · TESCo">
            👤 Estudiante TESCo · estudiante.tic@tesco.edomex.gob.mx
          </button>
          <button type="button" class="btn btn-ghost btn-sm" style="justify-content:flex-start;background:white;border:1px solid var(--color-gray-200);"
            data-google-account="Docente Laboratorio|lab.sistemas@tesco.edomex.gob.mx|Personal Docente · TESCo">
            👩‍🏫 Docente Lab · lab.sistemas@tesco.edomex.gob.mx
          </button>
        </div>
      </div>

      <div class="auth-divider">o con tu correo institucional</div>

      ${!isRegister ? `
        <form id="account-login-form" style="display:flex;flex-direction:column;gap:.9rem;">
          <div class="form-group">
            <label class="form-label">Correo institucional *</label>
            <input type="email" class="form-control" id="login-email"
              placeholder="alumno@tesco.edomex.gob.mx" required>
          </div>
          <div class="form-group">
            <label class="form-label">Contraseña *</label>
            <input type="password" class="form-control" id="login-password"
              placeholder="••••••••" required>
          </div>
          <button type="submit" class="btn btn-primary w-full btn-lg">🔓 Iniciar Sesión</button>
        </form>
      ` : `
        <form id="account-register-form" style="display:flex;flex-direction:column;gap:.85rem;">
          <div class="form-group">
            <label class="form-label">Nombre completo *</label>
            <input type="text" class="form-control" id="reg-name" placeholder="Ej. Ana López" required>
          </div>
          <div class="form-group">
            <label class="form-label">Correo institucional *</label>
            <input type="email" class="form-control" id="reg-email"
              placeholder="tu.nombre@tesco.edomex.gob.mx" required>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:.75rem;">
            <div class="form-group">
              <label class="form-label">Carrera / Área</label>
              <select class="form-control" id="reg-role">
                <option value="Alumno ITIC · TESCo">ITIC</option>
                <option value="Alumno ISC · TESCo">ISC</option>
                <option value="Alumno Industrial · TESCo">Industrial</option>
                <option value="Personal / Docente · TESCo">Personal / Docente</option>
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">Matrícula / N° Emp.</label>
              <input type="text" class="form-control" id="reg-id" placeholder="202623001">
            </div>
          </div>
          <div class="form-group">
            <label class="form-label">Contraseña *</label>
            <input type="password" class="form-control" id="reg-password" placeholder="Mínimo 4 caracteres" required>
          </div>
          <button type="submit" class="btn btn-primary w-full btn-lg">📝 Crear Cuenta TESCo</button>
        </form>
      `}
    `;

    body.querySelectorAll('[data-auth-tab]').forEach(tab => {
      tab.addEventListener('click', () => {
        AppState.authTab = tab.dataset.authTab;
        renderAccountModal();
      });
    });

    document.getElementById('btn-google-login')?.addEventListener('click', () => {
      const chooser = document.getElementById('google-chooser');
      if (chooser) {
        chooser.style.display = chooser.style.display === 'none' ? 'block' : 'none';
      }
    });

    body.querySelectorAll('[data-google-account]').forEach(btn => {
      btn.addEventListener('click', () => {
        const [name, email, role] = btn.dataset.googleAccount.split('|');
        AppState.user = {
          name,
          email,
          role,
          avatar: '🎓',
          provider: 'google'
        };
        saveUser();
        renderAccountModal();
        showToast(`Sesión iniciada con Google como ${name} 🎓`, 'success');
      });
    });

    document.getElementById('account-login-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const email = document.getElementById('login-email')?.value.trim();
      const password = document.getElementById('login-password')?.value;

      if (!isValidEmail(email) || !password) {
        showToast('Ingresa un correo y contraseña válidos', 'error');
        return;
      }

      const existing = AppState.accounts.find(a => a.email.toLowerCase() === email.toLowerCase());
      if (existing && existing.password !== password) {
        showToast('Contraseña incorrecta', 'error');
        return;
      }

      const derivedName = existing?.name || email.split('@')[0].replace(/[._-]/g, ' ');
      AppState.user = {
        name: derivedName.replace(/\b\w/g, c => c.toUpperCase()),
        email,
        role: existing?.role || 'Comunidad TESCo',
        studentId: existing?.studentId || '',
        avatar: '👤',
        provider: 'email'
      };
      saveUser();
      renderAccountModal();
      showToast(`¡Bienvenido(a), ${AppState.user.name}! 🎓`, 'success');
    });

    document.getElementById('account-register-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = document.getElementById('reg-name')?.value.trim();
      const email = document.getElementById('reg-email')?.value.trim();
      const role = document.getElementById('reg-role')?.value || 'Alumno TESCo';
      const studentId = document.getElementById('reg-id')?.value.trim();
      const password = document.getElementById('reg-password')?.value;

      if (!name || !isValidEmail(email) || !password || password.length < 4) {
        showToast('Completa todos los campos (contraseña mín. 4 caracteres)', 'error');
        return;
      }

      if (!isInstitutionalEmail(email)) {
        showToast('Se recomienda usar tu correo institucional @tesco.edomex.gob.mx', 'warning', 3500);
      }

      const newAcc = { name, email, role, studentId, password };
      AppState.accounts = [
        newAcc,
        ...AppState.accounts.filter(a => a.email.toLowerCase() !== email.toLowerCase())
      ];
      saveAccounts();

      AppState.user = {
        name,
        email,
        role,
        studentId,
        avatar: '🎓',
        provider: 'email'
      };
      saveUser();
      renderAccountModal();
      showToast(`¡Cuenta creada! Bienvenido(a), ${name} 🎓`, 'success');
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

  // ---- Quick View Modal ----
  window.openQuickView = function(productId) {
    const product = getProduct(productId);
    if (!product) return;

    const modal = document.getElementById('quick-view-modal');
    if (!modal) return;

    const saved = isInWishlist(product.id);
    const sellerName = product.seller?.name || 'Comunidad TESCo';
    const campusSpot = product.campusLocation || 'Campus TESCo';

    modal.querySelector('.qv-brand').textContent = `${product.brand} · ${product.condition || 'Nuevo'}`;
    modal.querySelector('.qv-name').textContent = product.name;
    modal.querySelector('.qv-price').textContent = formatPrice(product.price);
    const origEl = modal.querySelector('.qv-original');
    if (origEl) origEl.textContent = product.originalPrice ? formatPrice(product.originalPrice) : '';
    const discEl = modal.querySelector('.qv-discount');
    if (discEl) {
      discEl.textContent = product.discount ? `-${product.discount}%` : '';
      discEl.style.display = product.discount ? 'inline-block' : 'none';
    }
    modal.querySelector('.qv-image').textContent = product.image;

    const ratingEl = modal.querySelector('.qv-rating-text');
    if (ratingEl) ratingEl.textContent = `👤 ${sellerName} · 📍 ${campusSpot}`;

    const specsEl = modal.querySelector('.qv-features');
    if (specsEl && product.specs) {
      specsEl.innerHTML = product.specs.slice(0, 5).map(spec =>
        `<div class="qv-feature"><span class="qv-feature-icon">✓</span> ${escapeHTML(spec)}</div>`
      ).join('');
    }

    const addBtn = modal.querySelector('.qv-add-cart');
    if (addBtn) {
      addBtn.textContent = '💬 Enviar Mensaje al Vendedor';
      addBtn.onclick = () => {
        closeModal('quick-view-modal');
        contactSeller(product.id);
      };
    }

    const wishBtn = modal.querySelector('.qv-wishlist');
    if (wishBtn) {
      wishBtn.textContent = saved ? '❤️ Guardado' : '🤍 Guardar';
      wishBtn.onclick = () => {
        toggleWishlist(product.id);
        wishBtn.textContent = isInWishlist(product.id) ? '❤️ Guardado' : '🤍 Guardar';
      };
    }

    openModal('quick-view-modal');
  };

  // ---- Modales genéricos ----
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

  document.addEventListener('click', (e) => {
    if (e.target.classList.contains('modal-backdrop')) {
      closeModal(e.target.id);
    }
  });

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

      if (titleEl) titleEl.innerHTML = `${escapeHTML(banner.title)}<br><span class="accent">${escapeHTML(banner.subtitle)}</span>`;
      if (subtitleEl) subtitleEl.textContent = banner.description;
      if (badgeEl) badgeEl.innerHTML = `<span class="hero-eyebrow-dot"></span>${escapeHTML(banner.badge)}`;
      if (priceEl) priceEl.innerHTML = `${escapeHTML(banner.priceLabel)} <strong style="color:white;font-size:1.5rem;">${escapeHTML(banner.price)}</strong> MXN`;
      if (emojiEl) emojiEl.textContent = banner.emoji;
      if (ctaBtn) {
        ctaBtn.textContent = banner.cta;
        ctaBtn.onclick = () => contactSeller(banner.productId);
      }

      document.querySelectorAll('.hero-dot').forEach((dot, i) => {
        dot.classList.toggle('active', i === index);
      });
    }

    function goTo(index) {
      AppState.currentBanner = (index + banners.length) % banners.length;
      renderBanner(AppState.currentBanner);
    }

    document.querySelectorAll('.hero-dot').forEach((dot, i) => {
      dot.addEventListener('click', () => {
        clearInterval(AppState.bannerInterval);
        goTo(i);
        AppState.bannerInterval = setInterval(() => goTo(AppState.currentBanner + 1), 5000);
      });
    });

    renderBanner(0);
    AppState.bannerInterval = setInterval(() => goTo(AppState.currentBanner + 1), 5000);
  }

  // ---- Productos en Home ----
  function renderFeaturedProducts() {
    const container = document.getElementById('featured-products-grid');
    if (!container) return;
    const featured = STORE_DATA.products.filter(p => p.isFeatured || p.isUserListing).slice(0, 8);
    container.innerHTML = featured.map(p => createProductCard(p)).join('');
  }

  function renderBestsellerProducts() {
    const container = document.getElementById('bestsellers-grid');
    if (!container) return;
    const bestsellers = STORE_DATA.products.filter(p => p.isBestseller).slice(0, 8);
    container.innerHTML = bestsellers.map(p => createProductCard(p)).join('');
  }

  function renderNewProducts() {
    const container = document.getElementById('new-products-grid');
    if (!container) return;
    const newProds = STORE_DATA.products.filter(p => p.isNew || p.isUserListing).slice(0, 8);
    container.innerHTML = newProds.map(p => createProductCard(p)).join('');
  }

  // ---- Navbar Scroll & Scroll Top ----
  function initNavbarScroll() {
    const navbar = document.querySelector('.navbar');
    if (!navbar) return;
    window.addEventListener('scroll', () => {
      navbar.classList.toggle('scrolled', window.scrollY > 10);
    });
  }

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

  // ---- Mobile Menu (activado desde botón Menú del dock flotante) ----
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
      if (menu?.classList.contains('open')) closeMenuFn();
      else openMenu();
    }

    openMobileMenuFn = openMenu;
    closeMobileMenuFn = closeMenuFn;
    toggleMobileMenuFn = toggleMenu;

    toggle?.addEventListener('click', openMenu);
    close?.addEventListener('click', closeMenuFn);
    overlay?.addEventListener('click', closeMenuFn);

    menu?.querySelector('.mobile-user-info')?.addEventListener('click', () => {
      closeMenuFn();
      openUserMenu();
    });

    document.querySelectorAll('.mobile-nav-parent').forEach(item => {
      item.addEventListener('click', () => {
        const sub = item.nextElementSibling;
        sub?.classList.toggle('open');
        const arrow = item.querySelector('.mobile-nav-arrow');
        if (arrow) arrow.style.transform = sub?.classList.contains('open') ? 'rotate(90deg)' : '';
      });
    });
  }

  // ---- Floating Mobile Dock (Inicio, Vender, Cuenta, Mensajes, Menú) ----
  function initFloatingDock() {
    const dock = document.getElementById('mobile-floating-dock');
    if (!dock) return;

    const items = Array.from(dock.querySelectorAll('.dock-item'));

    function clearMagnify() {
      items.forEach(item => item.classList.remove('dock-magnify', 'dock-neighbor'));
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

    dock.addEventListener('touchend', () => setTimeout(clearMagnify, 180), { passive: true });
    dock.addEventListener('touchcancel', clearMagnify, { passive: true });

    items.forEach(item => {
      item.addEventListener('click', () => {
        const action = item.dataset.dock;
        clearMagnify();

        if (action === 'inicio') {
          closeMobileMenuFn();
          closeMessagesDrawer();
          closeModal('sell-modal');
          closeModal('account-modal');
          if (!isInPagesDir()) {
            window.scrollTo({ top: 0, behavior: 'smooth' });
          } else {
            window.location.href = toRootPath('index.html');
          }
        } else if (action === 'vender') {
          closeMobileMenuFn();
          closeMessagesDrawer();
          openSellModal();
        } else if (action === 'cuenta') {
          closeMobileMenuFn();
          closeMessagesDrawer();
          openUserMenu();
        } else if (action === 'mensajes') {
          closeMobileMenuFn();
          closeModal('sell-modal');
          closeModal('account-modal');
          openMessagesDrawer();
        } else if (action === 'menu') {
          closeMessagesDrawer();
          closeModal('sell-modal');
          closeModal('account-modal');
          toggleMobileMenuFn();
        }
      });
    });

    if (!isInPagesDir()) {
      dock.querySelector('[data-dock="inicio"]')?.classList.add('active');
    }
  }

  // ---- Search (con expansión móvil que oculta nombre y mantiene logo) ----
  function initSearch() {
    const navbar = document.querySelector('.navbar');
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
            <div class="suggestion-name">${escapeHTML(p.name)}</div>
            <div class="suggestion-category">${escapeHTML(p.brand)} · ${formatPrice(p.price)}</div>
          </div>
        </div>
      `).join('');

      suggestions.classList.add('active');
    }, 280));

    document.addEventListener('click', (e) => {
      if (!e.target.closest('.search-bar')) {
        suggestions.classList.remove('active');
        if (isMobileViewport() && navbar?.classList.contains('search-expanded') && !e.target.closest('.navbar')) {
          collapseMobileSearch();
        }
      }
    });

    searchInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        executeSearch();
      } else if (e.key === 'Escape' && isMobileViewport()) {
        collapseMobileSearch();
      }
    });

    window.addEventListener('resize', () => {
      if (!isMobileViewport()) navbar?.classList.remove('search-expanded');
    });
  }

  // ---- Announcement Bar & Newsletter ----
  function initAnnouncementBar() {
    const closeBtn = document.querySelector('.announcement-close');
    const bar = document.querySelector('.announcement-bar');
    if (!closeBtn || !bar) return;
    if (sessionStorage.getItem('announcement_closed')) {
      bar.style.display = 'none';
      return;
    }
    closeBtn.addEventListener('click', () => {
      bar.style.display = 'none';
      sessionStorage.setItem('announcement_closed', '1');
    });
  }

  function initNewsletter() {
    document.querySelectorAll('.newsletter-form').forEach(form => {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const input = form.querySelector('input[type="email"]');
        const email = input?.value.trim();
        if (!email || !isValidEmail(email)) {
          showToast('Ingresa un correo electrónico válido', 'error');
          return;
        }
        showToast(`¡Suscrito con ${email}! Recibirás novedades de CircuitTESCo 🚀`, 'success', 4000);
        if (input) input.value = '';
      });
    });
  }

  function debounce(fn, delay) {
    let timer;
    return function(...args) {
      clearTimeout(timer);
      timer = setTimeout(() => fn.apply(this, args), delay);
    };
  }

  // ---- Product Navigation & Share ----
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
        text: `Mira este artículo en CircuitTESCo: ${product.name} - ${formatPrice(product.price)}`,
        url: window.location.href,
      }).catch(() => {});
    } else {
      navigator.clipboard?.writeText(window.location.href).then(() => {
        showToast('Enlace copiado al portapapeles 📋', 'info');
      });
    }
  };

  // ---- Exponer funciones globales (incluyendo alias compatibles) ----
  window.openSellModal = openSellModal;
  window.toggleWishlistPanel = openSellModal; // Alias si algún botón previo lo llama
  window.openUserMenu = openUserMenu;
  window.openMessagesDrawer = openMessagesDrawer;
  window.closeMessagesDrawer = closeMessagesDrawer;
  window.openChatThread = openChatThread;
  window.openCart = () => openMessagesDrawer(); // Alias compatible
  window.closeCart = closeMessagesDrawer;
  window.contactSeller = contactSeller;
  window.deleteUserProduct = deleteUserProduct;
  window.toggleWishlist = toggleWishlist;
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
    loadUserProductsIntoStore();
    ensureMessagesDrawer();
    ensureGlobalModals();
    updateMessagesUI();
    updateUserUI();

    initNavbarScroll();
    initScrollTop();
    initMobileMenu();
    initFloatingDock();
    initSearch();
    initAnnouncementBar();
    initNewsletter();
    initHeroSlider();

    renderFeaturedProducts();
    renderBestsellerProducts();
    renderNewProducts();

    console.log('⚡ CircuitTESCo Marketplace inicializado correctamente');
  });

})();
