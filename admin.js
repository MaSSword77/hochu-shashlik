/* ==========================================================================
   HORECA OWNER PANEL (admin.js)
   Просмотр заказов, смена статусов, быстрая связь с клиентом и Telegram-бот.
   ========================================================================== */

(function () {
  const settings = window.HORECA_TEMPLATE_SETTINGS || { defaultPreset: "grill" };
  const presets = window.TEMPLATE_PRESETS || {};
  const config = presets[settings.defaultPreset] || Object.values(presets)[0] || {};

  const $ = (id) => document.getElementById(id);
  const fmt = (n) => `${Math.round(n || 0).toLocaleString("ru-RU")} ₽`;

  const ordersKey = `horeca_orders_${config.id || "default"}`;
  const botKey = `horeca_bot_${config.id || "default"}`;
  const sessionKey = `horeca_admin_auth_${config.id || "default"}`;
  const validPin = String(config.owner?.pin || "1234");

  let statusFilter = "all";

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

  function getOrders() {
    try {
      return JSON.parse(localStorage.getItem(ordersKey) || "[]");
    } catch (_) {
      return [];
    }
  }

  function saveOrders(list) {
    localStorage.setItem(ordersKey, JSON.stringify(list));
  }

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

  function statusLabel(st) {
    if (st === "cooking") return "Готовится";
    if (st === "done") return "Выдан";
    return "Новый";
  }

  function renderDashboard() {
    const orders = getOrders();
    const newCount = orders.filter((o) => o.status === "new").length;
    const revenue = orders.reduce((s, o) => s + (o.total || 0), 0);
    const bot = getBotSettings();

    $("kpiNew").textContent = newCount;
    $("kpiTotal").textContent = orders.length;
    $("kpiRevenue").textContent = fmt(revenue);
    $("kpiBotStatus").textContent = bot.token && bot.chatId ? "Подключён" : "Не подключён";
    $("kpiBotStatus").style.color = bot.token && bot.chatId ? "var(--success)" : "var(--muted)";

    const filtered = statusFilter === "all" ? orders : orders.filter((o) => o.status === statusFilter);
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
                <button type="button" class="ads-btn ads-btn-secondary" data-delete-order="1">Удалить</button>
              </div>
            </div>
          </article>`;
      })
      .join("");
  }

  function unlock() {
    sessionStorage.setItem(sessionKey, "1");
    $("pinScreen").hidden = true;
    $("adminMain").hidden = false;
    $("logoutBtn").hidden = false;

    const bot = getBotSettings();
    $("botTokenInput").value = bot.token;
    $("botChatIdInput").value = bot.chatId;
    renderDashboard();
  }

  // Events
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
    sessionStorage.removeItem(sessionKey);
    $("adminMain").hidden = true;
    $("logoutBtn").hidden = true;
    $("pinScreen").hidden = false;
    $("pinInput").value = "";
  });

  document.querySelectorAll("[data-admin-view]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const view = btn.dataset.adminView;
      document.querySelectorAll("[data-admin-view]").forEach((b) => b.classList.toggle("is-active", b === btn));
      $("ordersView").hidden = view !== "orders";
      $("telegramView").hidden = view !== "telegram";
    });
  });

  $("statusFilterBar").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-status-filter]");
    if (!btn) return;
    statusFilter = btn.dataset.statusFilter;
    document.querySelectorAll("[data-status-filter]").forEach((b) => b.classList.toggle("is-active", b === btn));
    renderDashboard();
  });

  $("ordersList").addEventListener("click", (e) => {
    const card = e.target.closest(".order-card");
    if (!card) return;
    const id = card.dataset.orderId;
    const orders = getOrders();
    const idx = orders.findIndex((o) => o.id === id);
    if (idx === -1) return;

    const stBtn = e.target.closest("[data-set-status]");
    if (stBtn) {
      orders[idx].status = stBtn.dataset.setStatus;
      saveOrders(orders);
      renderDashboard();
      showToast(`Заказ #${id}: ${statusLabel(orders[idx].status)}`);
      return;
    }

    if (e.target.closest("[data-delete-order]")) {
      orders.splice(idx, 1);
      saveOrders(orders);
      renderDashboard();
      showToast(`Заказ #${id} удалён`);
    }
  });

  $("refreshOrdersBtn").addEventListener("click", () => {
    renderDashboard();
    showToast("Лента заказов обновлена");
  });

  $("demoOrderBtn").addEventListener("click", () => {
    const firstDish = (config.menu || [])[0] || { id: "demo", name: "Шашлык из свиной шеи", price: 200 };
    const secondDish = (config.menu || [])[3] || { id: "demo2", name: "Шаурма BIG", price: 450 };
    const demo = {
      id: String(Math.floor(1000 + Math.random() * 9000)),
      createdAt: new Date().toISOString(),
      status: "new",
      mode: "pickup",
      name: "Тестовый клиент",
      phone: "+7 (999) 000-00-00",
      address: "",
      comment: "Заберу через 20 минут",
      items: [
        { id: firstDish.id, name: firstDish.name, price: firstDish.price, qty: 2 },
        { id: secondDish.id, name: secondDish.name, price: secondDish.price, qty: 1 }
      ],
      total: firstDish.price * 2 + secondDish.price
    };
    const orders = getOrders();
    orders.unshift(demo);
    saveOrders(orders);
    renderDashboard();
    showToast(`Добавлен тестовый заказ #${demo.id}`);
  });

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
          text: `Тест подключения — ${config.brand?.name || "Сайт"}\nУведомления о новых заказах успешно подключены!`
        })
      });
      if (res.ok) {
        status.textContent = "Готово! Тестовое сообщение отправлено в ваш Telegram.";
        status.className = "promo-status is-ok";
        renderDashboard();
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
    renderDashboard();
  });

  window.addEventListener("storage", (e) => {
    if (e.key === ordersKey) renderDashboard();
  });

  if (sessionStorage.getItem(sessionKey) === "1") {
    unlock();
  }
})();
