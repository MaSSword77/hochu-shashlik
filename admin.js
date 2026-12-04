/* ==========================================================================
   HORECA MANAGER PANEL (admin.js)
   - Заказы со всех устройств (авто-синхронизация через api.php на Timeweb)
   - Полный редактор меню: фото, цены, граммовка, стоп-лист, добавление/удаление
   - Автоматический fallback на localStorage для демо на GitHub Pages
   ========================================================================== */

(function () {
  const settings = window.HORECA_TEMPLATE_SETTINGS || { defaultPreset: "grill" };
  const presets = window.TEMPLATE_PRESETS || {};
  const config = presets[settings.defaultPreset] || Object.values(presets)[0] || {};

  const $ = (id) => document.getElementById(id);
  const fmt = (n) => `${Math.round(n || 0).toLocaleString("ru-RU")} ₽`;

  const ordersKey = `horeca_orders_${config.id || "default"}`;
  const menuKey = `horeca_menu_${config.id || "default"}`;
  const botKey = `horeca_bot_${config.id || "default"}`;
  const sessionKey = `horeca_admin_auth_${config.id || "default"}`;
  const validPin = String(config.owner?.pin || "1234");

  let statusFilter = "all";
  let serverAvailable = false;
  let currentOrders = [];
  let editableMenu = [];
  let pollTimer = null;

  document.documentElement.setAttribute("data-theme", config.theme || "obsidian-amber");
  document.documentElement.setAttribute("data-font-pair", config.fontPair || "street");

  if ($("adminLogoMark")) $("adminLogoMark").textContent = config.brand?.logoMark || "ХШ";
  if ($("adminBrandName")) $("adminBrandName").textContent = `${config.brand?.name || "САЙТ"} · МЕНЕДЖЕР`;

  let toastTimer;
  function showToast(msg) {
    const el = $("toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("is-visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("is-visible"), 2600);
  }

  // --- API Helpers (auto-detects PHP server api.php) ---
  async function apiFetch(action, options = {}) {
    const headers = { ...(options.headers || {}), "X-Manager-Pin": validPin };
    const res = await fetch(`./api.php?action=${encodeURIComponent(action)}`, {
      cache: "no-store",
      ...options,
      headers
    });
    const ct = res.headers.get("content-type") || "";
    if (!ct.includes("application/json")) {
      throw new Error("NOT_PHP");
    }
    const data = await res.json();
    if (!res.ok || !data.ok) {
      throw new Error(data.error || "API_ERROR");
    }
    return data;
  }

  async function detectServer() {
    try {
      const data = await apiFetch("ping");
      serverAvailable = Boolean(data && data.server);
    } catch (_) {
      serverAvailable = false;
    }
    updateSyncBadge();
  }

  function updateSyncBadge() {
    if ($("kpiSyncMode")) {
      $("kpiSyncMode").textContent = serverAvailable ? "Сервер (все устройства)" : "Локально (демо)";
      $("kpiSyncMode").style.color = serverAvailable ? "var(--success)" : "var(--warning)";
    }
    if ($("serverModeSub")) {
      $("serverModeSub").textContent = serverAvailable
        ? "Общий сервер подключён · заказы со всех устройств"
        : "Демо-режим браузера · для всех устройств загрузите на Timeweb";
    }
  }

  // --- Orders Data Layer ---
  async function loadOrders() {
    if (serverAvailable) {
      try {
        const data = await apiFetch("orders");
        currentOrders = Array.isArray(data.orders) ? data.orders : [];
        renderOrders();
        return;
      } catch (_) {}
    }
    try {
      currentOrders = JSON.parse(localStorage.getItem(ordersKey) || "[]");
    } catch (_) {
      currentOrders = [];
    }
    renderOrders();
  }

  async function updateOrderStatus(id, status, isDelete = false) {
    if (serverAvailable) {
      try {
        const data = await apiFetch("update_order", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(isDelete ? { id, delete: true } : { id, status })
        });
        currentOrders = data.orders || [];
        renderOrders();
        return;
      } catch (err) {
        showToast(`Ошибка сервера: ${err.message}`);
        return;
      }
    }

    const idx = currentOrders.findIndex((o) => String(o.id) === String(id));
    if (idx === -1) return;
    if (isDelete) currentOrders.splice(idx, 1);
    else currentOrders[idx].status = status;
    localStorage.setItem(ordersKey, JSON.stringify(currentOrders));
    renderOrders();
  }

  function statusLabel(st) {
    if (st === "cooking") return "Готовится";
    if (st === "done") return "Выдан";
    return "Новый";
  }

  function renderOrders() {
    const newCount = currentOrders.filter((o) => o.status === "new").length;
    const revenue = currentOrders.reduce((s, o) => s + (o.total || 0), 0);

    $("kpiNew").textContent = newCount;
    $("kpiTotal").textContent = currentOrders.length;
    $("kpiRevenue").textContent = fmt(revenue);

    const filtered =
      statusFilter === "all" ? currentOrders : currentOrders.filter((o) => o.status === statusFilter);
    if (filtered.length === 0) {
      $("ordersList").innerHTML = `<div class="cart-empty">Заказов в этой категории пока нет. Оформите заказ на сайте или нажмите «+ Тестовый заказ».</div>`;
      return;
    }

    $("ordersList").innerHTML = filtered
      .map((o) => {
        const dt = new Date(o.createdAt);
        const timeStr = isNaN(dt.getTime())
          ? ""
          : dt.toLocaleString("ru-RU", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
        const cleanPhone = String(o.phone || "").replace(/[^\d+]/g, "");
        const itemsHtml = (o.items || [])
          .map(
            (i) => `
            <div class="order-item-row ads-tabular">
              <span>${i.name} × ${i.qty}</span>
              <strong>${fmt(i.price * i.qty)}</strong>
            </div>`
          )
          .join("");

        return `
          <article class="order-card status-${o.status}" data-order-id="${o.id}">
            <div class="order-head">
              <div class="order-id-wrap">
                <strong class="order-id ads-tabular">Заказ #${o.id}</strong>
                <span class="status-pill is-${o.status}">${statusLabel(o.status)}</span>
              </div>
              <span style="font-size:13px; color:var(--muted);" class="ads-tabular">${timeStr}</span>
            </div>

            <div class="order-meta-grid">
              <div>Клиент: <strong>${o.name || "—"}</strong></div>
              <div>Телефон: <a href="tel:${cleanPhone}" style="color:var(--accent); font-weight:700;" class="ads-tabular">${o.phone || "—"}</a></div>
              <div>Получение: <strong>${o.mode === "pickup" ? "Самовывоз" : "Доставка"}</strong></div>
              ${o.address ? `<div>Адрес: <strong>${o.address}</strong></div>` : ""}
              ${o.comment ? `<div>Комментарий: <strong>${o.comment}</strong></div>` : ""}
            </div>

            <div class="order-items-box">${itemsHtml}</div>

            <div class="order-foot">
              <strong style="font-family:var(--font-display); font-size:24px;" class="ads-tabular">Итого: ${fmt(o.total)}</strong>
              <div class="order-actions">
                ${cleanPhone ? `<a href="tel:${cleanPhone}" class="ads-btn ads-btn-secondary">Позвонить</a>` : ""}
                ${o.status === "new" ? `<button type="button" class="ads-btn ads-btn-primary" data-set-status="cooking">Принять в работу</button>` : ""}
                ${o.status === "cooking" ? `<button type="button" class="ads-btn ads-btn-primary" data-set-status="done">Отметить выданным</button>` : ""}
                <button type="button" class="ads-btn btn-danger-ghost" data-delete-order="1">Удалить</button>
              </div>
            </div>
          </article>`;
      })
      .join("");
  }

  // --- Menu Editor Data Layer ---
  async function loadEditableMenu() {
    let loaded = null;
    if (serverAvailable) {
      try {
        const data = await apiFetch("menu");
        if (Array.isArray(data.menu)) loaded = data.menu;
      } catch (_) {}
    }
    if (!loaded) {
      try {
        const raw = localStorage.getItem(menuKey);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) loaded = parsed;
        }
      } catch (_) {}
    }
    const base = loaded || config.menu || [];
    editableMenu = base.map((item) => ({
      id: item.id || `dish-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      category: item.category || getRealCategories()[0]?.id || "all",
      name: item.name || "",
      desc: item.desc || "",
      weight: item.weight || "",
      price: Number(item.price) || 0,
      image: item.image || "",
      available: item.available !== false
    }));
    renderMenuEditor();
  }

  function getRealCategories() {
    return (config.categories || []).filter((c) => c.id !== "all");
  }

  function renderMenuEditor() {
    const cats = getRealCategories();
    if (editableMenu.length === 0) {
      $("menuEditorList").innerHTML = `<div class="cart-empty">В меню пока нет блюд. Нажмите «+ Добавить блюдо».</div>`;
      return;
    }

    $("menuEditorList").innerHTML = editableMenu
      .map((item, idx) => {
        const catOptions = cats
          .map((c) => `<option value="${c.id}" ${c.id === item.category ? "selected" : ""}>${c.label}</option>`)
          .join("");

        return `
          <article class="dish-edit-card ${item.available ? "" : "is-out"}" data-idx="${idx}">
            <div class="dish-photo-col">
              <div class="dish-thumb">
                ${item.image ? `<img src="${item.image}" alt="${item.name}" />` : `<span>Нет фото</span>`}
              </div>
              <label class="upload-btn-label">
                Загрузить фото
                <input type="file" accept="image/*" data-upload-idx="${idx}" hidden />
              </label>
              <input type="text" class="ads-input" style="font-size:12px; padding:6px 8px;" data-field="image" value="${escapeAttr(item.image)}" placeholder="или URL фото" />
            </div>

            <div>
              <div class="dish-fields-grid">
                <div class="form-field dish-field-full">
                  <label>Название блюда</label>
                  <input type="text" class="ads-input" data-field="name" value="${escapeAttr(item.name)}" placeholder="Например: Шашлык из свиной шеи" />
                </div>

                <div class="form-field">
                  <label>Цена (₽)</label>
                  <input type="number" min="0" step="10" class="ads-input ads-tabular" data-field="price" value="${item.price}" />
                </div>

                <div class="form-field">
                  <label>Граммовка / вес</label>
                  <input type="text" class="ads-input" data-field="weight" value="${escapeAttr(item.weight)}" placeholder="250 г / 1 шт." />
                </div>

                ${
                  cats.length > 0
                    ? `<div class="form-field">
                         <label>Категория</label>
                         <select class="ads-input" data-field="category">${catOptions}</select>
                       </div>`
                    : ""
                }

                <div class="form-field dish-field-full">
                  <label>Описание (необязательно)</label>
                  <input type="text" class="ads-input" data-field="desc" value="${escapeAttr(item.desc)}" placeholder="Состав или особенность подачи" />
                </div>
              </div>

              <div class="dish-controls-row">
                <button type="button" class="avail-btn ${item.available ? "is-in" : "is-out"}" data-toggle-avail="${idx}">
                  ${item.available ? "В наличии" : "Нет в наличии (стоп-лист)"}
                </button>
                <button type="button" class="ads-btn btn-danger-ghost" data-remove-dish="${idx}">Удалить блюдо</button>
              </div>
            </div>
          </article>`;
      })
      .join("");
  }

  function escapeAttr(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/"/g, "&quot;")
      .replace(/</g, "&lt;");
  }

  // Compress uploaded image for localStorage fallback mode
  function fileToCompressedDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const maxW = 800;
          const scale = img.width > maxW ? maxW / img.width : 1;
          const canvas = document.createElement("canvas");
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL("image/jpeg", 0.8));
        };
        img.onerror = reject;
        img.src = reader.result;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  async function handleImageUpload(idx, file) {
    if (!file) return;
    if (serverAvailable) {
      try {
        const fd = new FormData();
        fd.append("image", file);
        const res = await fetch("./api.php?action=upload_image", {
          method: "POST",
          headers: { "X-Manager-Pin": validPin },
          body: fd
        });
        const data = await res.json();
        if (res.ok && data.ok && data.url) {
          editableMenu[idx].image = data.url;
          renderMenuEditor();
          showToast("Фото загружено на сервер");
          return;
        }
        showToast(data.error || "Ошибка загрузки фото");
        return;
      } catch (_) {}
    }

    // Fallback for GitHub Pages / local preview
    try {
      const dataUrl = await fileToCompressedDataUrl(file);
      editableMenu[idx].image = dataUrl;
      renderMenuEditor();
      showToast("Фото обновлено (нажмите «Сохранить меню»)");
    } catch (_) {
      showToast("Не удалось обработать фото");
    }
  }

  async function saveMenuChanges() {
    const cleaned = editableMenu
      .filter((item) => String(item.name || "").trim().length > 0)
      .map((item) => ({
        id: item.id,
        category: item.category,
        name: String(item.name).trim(),
        desc: String(item.desc || "").trim(),
        weight: String(item.weight || "").trim(),
        price: Math.max(0, Number(item.price) || 0),
        image: String(item.image || "").trim(),
        available: item.available !== false
      }));

    try {
      localStorage.setItem(menuKey, JSON.stringify(cleaned));
    } catch (_) {}

    if (serverAvailable) {
      try {
        await apiFetch("save_menu", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ menu: cleaned })
        });
        showToast("Меню сохранено на сервере — обновилось у всех клиентов");
        return;
      } catch (err) {
        showToast(`Ошибка сохранения на сервер: ${err.message}`);
        return;
      }
    }

    showToast("Меню сохранено локально (откройте сайт для проверки)");
  }

  // --- Bot Settings ---
  function getBotSettings() {
    let saved = {};
    try {
      saved = JSON.parse(localStorage.getItem(botKey) || "{}");
    } catch (_) {}
    return {
      token: (saved.token || config.owner?.telegramBotToken || "").trim(),
      chatId: (saved.chatId || config.owner?.telegramChatId || "").trim()
    };
  }

  // --- Auth & Boot ---
  async function unlock() {
    sessionStorage.setItem(sessionKey, "1");
    $("pinScreen").hidden = true;
    $("adminMain").hidden = false;
    $("logoutBtn").hidden = false;

    const bot = getBotSettings();
    $("botTokenInput").value = bot.token;
    $("botChatIdInput").value = bot.chatId;

    await detectServer();
    await Promise.all([loadOrders(), loadEditableMenu()]);

    clearInterval(pollTimer);
    if (serverAvailable) {
      pollTimer = setInterval(loadOrders, 15000);
    }
  }

  $("pinForm").addEventListener("submit", (e) => {
    e.preventDefault();
    if ($("pinInput").value.trim() === validPin) {
      $("pinError").textContent = "";
      unlock();
    } else {
      $("pinError").textContent = "Неверный PIN-код";
    }
  });

  $("logoutBtn").addEventListener("click", () => {
    clearInterval(pollTimer);
    sessionStorage.removeItem(sessionKey);
    $("adminMain").hidden = true;
    $("logoutBtn").hidden = true;
    $("pinScreen").hidden = false;
    $("pinInput").value = "";
  });

  // Tab switcher
  document.querySelectorAll("[data-admin-view]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const view = btn.dataset.adminView;
      document.querySelectorAll("[data-admin-view]").forEach((b) => b.classList.toggle("is-active", b === btn));
      $("ordersView").hidden = view !== "orders";
      $("menuView").hidden = view !== "menu";
      $("telegramView").hidden = view !== "telegram";
      $("ordersToolbarActions").hidden = view !== "orders";
    });
  });

  // Orders events
  $("statusFilterBar").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-status-filter]");
    if (!btn) return;
    statusFilter = btn.dataset.statusFilter;
    document.querySelectorAll("[data-status-filter]").forEach((b) => b.classList.toggle("is-active", b === btn));
    renderOrders();
  });

  $("ordersList").addEventListener("click", (e) => {
    const card = e.target.closest(".order-card");
    if (!card) return;
    const id = card.dataset.orderId;
    const stBtn = e.target.closest("[data-set-status]");
    if (stBtn) {
      updateOrderStatus(id, stBtn.dataset.setStatus, false);
      showToast(`Заказ #${id}: ${statusLabel(stBtn.dataset.setStatus)}`);
      return;
    }
    if (e.target.closest("[data-delete-order]")) {
      updateOrderStatus(id, "", true);
      showToast(`Заказ #${id} удалён`);
    }
  });

  $("refreshOrdersBtn").addEventListener("click", async () => {
    await loadOrders();
    showToast("Список заказов обновлён");
  });

  $("demoOrderBtn").addEventListener("click", async () => {
    const firstDish = editableMenu[0] || { id: "demo", name: "Шашлык из свиной шеи", price: 200 };
    const demo = {
      id: String(Math.floor(1000 + Math.random() * 9000)),
      createdAt: new Date().toISOString(),
      status: "new",
      mode: "pickup",
      name: "Тестовый клиент",
      phone: "+7 (999) 000-00-00",
      address: "",
      comment: "Тестовый заказ из панели",
      items: [{ id: firstDish.id, name: firstDish.name, price: firstDish.price, qty: 2 }],
      total: firstDish.price * 2
    };
    if (serverAvailable) {
      try {
        await fetch("./api.php?action=create_order", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(demo)
        });
        await loadOrders();
        showToast(`Создан тестовый заказ #${demo.id}`);
        return;
      } catch (_) {}
    }
    currentOrders.unshift(demo);
    localStorage.setItem(ordersKey, JSON.stringify(currentOrders));
    renderOrders();
    showToast(`Добавлен тестовый заказ #${demo.id}`);
  });

  // Menu editor events
  $("addDishBtn").addEventListener("click", () => {
    editableMenu.unshift({
      id: `dish-${Date.now()}`,
      category: getRealCategories()[0]?.id || "all",
      name: "Новое блюдо",
      desc: "",
      weight: "250 г",
      price: 300,
      image: "",
      available: true
    });
    renderMenuEditor();
    showToast("Новое блюдо добавлено вверху списка");
  });

  $("saveMenuBtn").addEventListener("click", saveMenuChanges);

  $("resetMenuBtn").addEventListener("click", async () => {
    if (!confirm("Вернуть исходное меню из настроек сайта?")) return;
    localStorage.removeItem(menuKey);
    editableMenu = (config.menu || []).map((item) => ({ ...item, available: true }));
    renderMenuEditor();
    await saveMenuChanges();
  });

  $("menuEditorList").addEventListener("input", (e) => {
    const card = e.target.closest(".dish-edit-card");
    if (!card) return;
    const idx = Number(card.dataset.idx);
    const field = e.target.dataset.field;
    if (!field || !editableMenu[idx]) return;
    editableMenu[idx][field] = field === "price" ? Number(e.target.value) : e.target.value;
    if (field === "image") {
      const thumb = card.querySelector(".dish-thumb");
      if (thumb) {
        const val = e.target.value.trim();
        thumb.innerHTML = val ? `<img src="${escapeAttr(val)}" alt="" />` : `<span>Нет фото</span>`;
      }
    }
  });

  $("menuEditorList").addEventListener("change", (e) => {
    const uploadIdx = e.target.dataset.uploadIdx;
    if (uploadIdx !== undefined && e.target.files?.[0]) {
      handleImageUpload(Number(uploadIdx), e.target.files[0]);
      return;
    }
    const card = e.target.closest(".dish-edit-card");
    if (!card) return;
    const idx = Number(card.dataset.idx);
    const field = e.target.dataset.field;
    if (field === "category" && editableMenu[idx]) {
      editableMenu[idx].category = e.target.value;
    }
  });

  $("menuEditorList").addEventListener("click", (e) => {
    const toggleBtn = e.target.closest("[data-toggle-avail]");
    if (toggleBtn) {
      const idx = Number(toggleBtn.dataset.toggleAvail);
      editableMenu[idx].available = !editableMenu[idx].available;
      renderMenuEditor();
      return;
    }
    const removeBtn = e.target.closest("[data-remove-dish]");
    if (removeBtn) {
      const idx = Number(removeBtn.dataset.removeDish);
      const name = editableMenu[idx]?.name || "блюдо";
      if (!confirm(`Удалить «${name}» из меню?`)) return;
      editableMenu.splice(idx, 1);
      renderMenuEditor();
      showToast("Блюдо удалено (нажмите «Сохранить меню»)");
    }
  });

  // Telegram bot form
  $("tgBotForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const token = $("botTokenInput").value.trim();
    const chatId = $("botChatIdInput").value.trim();
    const status = $("botSaveStatus");
    if (!token || !chatId) {
      status.textContent = "Укажите и Bot Token, и Chat ID.";
      status.className = "promo-status is-err";
      return;
    }
    localStorage.setItem(botKey, JSON.stringify({ token, chatId }));
    status.textContent = "Отправляем тестовое сообщение в Telegram...";
    status.className = "promo-status";
    try {
      const res = await fetch(`https://api.telegram.org/bot${encodeURIComponent(token)}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: chatId,
          text: `Тест подключения — ${config.brand?.name || "Сайт"}\nУведомления о новых заказах подключены!`
        })
      });
      if (res.ok) {
        status.textContent = "Готово! Тестовое сообщение отправлено в Telegram.";
        status.className = "promo-status is-ok";
      } else {
        status.textContent = "Ошибка Telegram API: проверьте токен и нажмите /start в боте.";
        status.className = "promo-status is-err";
      }
    } catch (_) {
      status.textContent = "Не удалось соединиться с Telegram API.";
      status.className = "promo-status is-err";
    }
  });

  $("clearBotBtn").addEventListener("click", () => {
    localStorage.removeItem(botKey);
    $("botTokenInput").value = "";
    $("botChatIdInput").value = "";
    $("botSaveStatus").textContent = "Бот отключён.";
    $("botSaveStatus").className = "promo-status";
  });

  window.addEventListener("storage", (e) => {
    if (e.key === ordersKey && !serverAvailable) loadOrders();
  });

  if (sessionStorage.getItem(sessionKey) === "1") {
    unlock();
  }
})();
