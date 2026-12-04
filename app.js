/* ==========================================================================
   HORECA UNIVERSAL TEMPLATE — Strict Data-Driven Engine (app.js)
   Правило: нет данных в config.js -> поле пустое, блок/секция/кнопка скрывается.
   Никаких выдуманных цен, отзывов, акций или контактов.
   ========================================================================== */

(function () {
  const settings = window.HORECA_TEMPLATE_SETTINGS || { defaultPreset: "grill", showTemplateBar: false };
  const presets = window.TEMPLATE_PRESETS || {};

  let activePresetKey = settings.defaultPreset;
  let config = presets[activePresetKey] || Object.values(presets)[0];

  let activeCategory = "all";
  let cart = [];
  let appliedPromo = null;
  let deliveryMode = "delivery";

  let calcState = {
    units: 8,
    packageId: "",
    extraIds: new Set()
  };

  const $ = (id) => document.getElementById(id);
  const hasText = (v) => typeof v === "string" && v.trim().length > 0;
  const hasNum = (v) => typeof v === "number" && !Number.isNaN(v);
  const fmt = (n) => `${Math.round(n).toLocaleString("ru-RU")} ₽`;

  function toggleEl(el, show) {
    if (!el) return;
    el.hidden = !show;
  }

  function toggleNavHref(href, show) {
    document.querySelectorAll(`a[href="${href}"]`).forEach((a) => {
      a.hidden = !show;
    });
  }

  let toastTimer;
  function showToast(msg) {
    const el = $("toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("is-visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("is-visible"), 2600);
  }

  function applyTheme(themeName, fontPair) {
    if (themeName) document.documentElement.setAttribute("data-theme", themeName);
    if (fontPair) document.documentElement.setAttribute("data-font-pair", fontPair);
    document.querySelectorAll("[data-theme-pick]").forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.themePick === themeName);
    });
  }

  // --- Hydrate Entire Page Strictly from Config ---
  function hydrateSite(presetKey) {
    activePresetKey = presetKey;
    config = presets[presetKey] || {};
    activeCategory = "all";
    cart = [];
    appliedPromo = null;

    const brand = config.brand || {};
    const contacts = config.contacts || {};
    const hero = config.hero || {};
    const legal = config.legal || {};
    const menuList = Array.isArray(config.menu) ? config.menu : [];
    const hasMenu = menuList.length > 0;

    applyTheme(config.theme || "obsidian-amber", config.fontPair || "street");

    // SEO & Schema.org (only verified fields)
    document.title = [brand.name, brand.city].filter(hasText).join(" — ") || "Сайт";
    if ($("metaDesc")) $("metaDesc").setAttribute("content", brand.tagline || brand.name || "");
    if ($("ogTitle")) $("ogTitle").setAttribute("content", document.title);
    if ($("ogDesc")) $("ogDesc").setAttribute("content", brand.tagline || "");

    const schema = { "@context": "https://schema.org", "@type": "FoodEstablishment" };
    if (hasText(brand.name)) schema.name = brand.name;
    if (hasText(contacts.phone)) schema.telephone = contacts.phone;
    if (hasText(brand.workingHours)) schema.openingHours = brand.workingHours;
    if (hasText(brand.city) || hasText(contacts.address)) {
      schema.address = {
        "@type": "PostalAddress",
        ...(hasText(brand.city) ? { addressLocality: brand.city } : {}),
        ...(hasText(contacts.address) ? { streetAddress: contacts.address } : {})
      };
    }
    if ($("schemaLd")) $("schemaLd").textContent = JSON.stringify(schema);

    // Header
    if ($("brandLogoMark")) {
      $("brandLogoMark").textContent = brand.logoMark || (brand.name ? brand.name.slice(0, 2).toUpperCase() : "");
      toggleEl($("brandLogoMark"), hasText($("brandLogoMark").textContent));
    }
    if ($("brandName")) $("brandName").textContent = brand.name || "";
    const subBrand = [brand.city, brand.workingHours].filter(hasText).join(" · ");
    if ($("brandCityHours")) {
      $("brandCityHours").textContent = subBrand;
      toggleEl($("brandCityHours"), hasText(subBrand));
    }

    const hasPhone = hasText(contacts.phone) && hasText(contacts.phoneHref);
    if ($("headerPhone")) {
      $("headerPhone").textContent = contacts.phone || "";
      $("headerPhone").href = contacts.phoneHref || "#";
      toggleEl($("headerPhone"), hasPhone);
    }
    if ($("mobilePhone")) {
      $("mobilePhone").textContent = contacts.phone || "";
      $("mobilePhone").href = contacts.phoneHref || "#";
      toggleEl($("mobilePhone"), hasPhone);
    }
    toggleEl($("openCartBtn"), hasMenu);

    // Hero
    if ($("heroEyebrow")) {
      $("heroEyebrow").textContent = hero.eyebrow || "";
      toggleEl($("heroEyebrow"), hasText(hero.eyebrow));
    }
    if ($("heroTitle")) $("heroTitle").textContent = hero.headline || brand.name || "";
    if ($("heroSubtitle")) {
      $("heroSubtitle").textContent = hero.subheadline || "";
      toggleEl($("heroSubtitle"), hasText(hero.subheadline));
    }
    if ($("heroCtaPrimary")) {
      $("heroCtaPrimary").textContent = hero.ctaPrimary || "Смотреть меню";
      toggleEl($("heroCtaPrimary"), hasMenu && hasText(hero.ctaPrimary));
    }

    const stats = Array.isArray(hero.stats) ? hero.stats.filter((s) => hasText(s.value)) : [];
    if ($("heroStats")) {
      toggleEl($("heroStats"), stats.length > 0);
      $("heroStats").innerHTML = stats
        .map(
          (s) => `
          <div class="hero-stat">
            <strong class="ads-tabular">${s.value}</strong>
            <span>${s.label || ""}</span>
          </div>`
        )
        .join("");
    }

    const hasHeroImage = hasText(hero.image);
    const heroVisualFrame = $("heroImage")?.closest(".hero-image-frame");
    toggleEl(heroVisualFrame, hasHeroImage);
    if (hasHeroImage && $("heroImage")) {
      $("heroImage").src = hero.image;
      $("heroImage").alt = brand.name || "";
    }
    if ($("heroTopBadge")) {
      $("heroTopBadge").textContent = hero.badge || "";
      toggleEl($("heroTopBadge"), hasText(hero.badge));
    }

    const feat = hero.featuredItem && hasText(hero.featuredItem.name) ? hero.featuredItem : null;
    const featCard = $("featuredName")?.closest(".hero-featured-card");
    toggleEl(featCard, Boolean(feat));
    if (feat) {
      if ($("featuredBadge")) {
        $("featuredBadge").textContent = feat.badge || "";
        toggleEl($("featuredBadge"), hasText(feat.badge));
      }
      if ($("featuredWeight")) {
        $("featuredWeight").textContent = feat.weight || "";
        toggleEl($("featuredWeight"), hasText(feat.weight));
      }
      if ($("featuredName")) $("featuredName").textContent = feat.name;
      if ($("featuredDesc")) {
        $("featuredDesc").textContent = feat.desc || "";
        toggleEl($("featuredDesc"), hasText(feat.desc));
      }
      if ($("featuredPrice")) {
        $("featuredPrice").textContent = hasNum(feat.price) ? fmt(feat.price) : "";
        toggleEl($("featuredPrice"), hasNum(feat.price));
      }
      toggleEl($("featuredAddBtn"), hasNum(feat.price));
    }

    const heroVisualCol = document.querySelector(".hero-visual");
    toggleEl(heroVisualCol, hasHeroImage || Boolean(feat));

    // Promo Banner
    const promo = config.promoBanner && config.promoBanner.enabled && hasText(config.promoBanner.code)
      ? config.promoBanner
      : null;
    toggleEl($("promoSection"), Boolean(promo));
    const promoInputRow = $("promoInput")?.closest(".promo-input-row");
    toggleEl(promoInputRow, Boolean(promo));
    toggleEl($("promoStatus"), Boolean(promo));
    if (promo) {
      $("promoBadge").textContent = promo.badge || "";
      toggleEl($("promoBadge"), hasText(promo.badge));
      $("promoText").textContent = promo.text || "";
      $("promoCodeLabel").textContent = promo.code;
      $("promoInput").placeholder = `Промокод (${promo.code})`;
    }
    if ($("promoInput")) $("promoInput").value = "";
    if ($("promoStatus")) {
      $("promoStatus").textContent = "";
      $("promoStatus").className = "promo-status";
    }

    // Menu Section
    toggleEl($("menu"), hasMenu);
    toggleNavHref("#menu", hasMenu);
    if (hasMenu) {
      renderCategories();
      renderMenu();
    }
    renderUpsells();

    // Calculator Section
    const calcEnabled = Boolean(
      config.calculator &&
      config.calculator.enabled &&
      Array.isArray(config.calculator.packages) &&
      config.calculator.packages.length > 0
    );
    toggleEl($("calculator"), calcEnabled);
    toggleNavHref("#calculator", calcEnabled);
    if ($("heroCtaSecondary")) {
      $("heroCtaSecondary").textContent = hero.ctaSecondary || "Калькулятор";
      toggleEl($("heroCtaSecondary"), calcEnabled && hasText(hero.ctaSecondary));
    }
    if (calcEnabled) initCalculator();

    // Benefits Section
    const benefits = Array.isArray(config.benefits) ? config.benefits.filter((b) => hasText(b.title)) : [];
    toggleEl($("benefits"), benefits.length > 0);
    toggleNavHref("#benefits", benefits.length > 0);
    if ($("benefitsGrid") && benefits.length > 0) {
      $("benefitsGrid").innerHTML = benefits
        .map(
          (b, idx) => `
          <article class="benefit-item">
            <div class="benefit-num">${b.number || String(idx + 1).padStart(2, "0")}</div>
            <h3>${b.title}</h3>
            ${hasText(b.text) ? `<p>${b.text}</p>` : ""}
          </article>`
        )
        .join("");
    }

    // Reviews Section
    const reviews = Array.isArray(config.reviews) ? config.reviews.filter((r) => hasText(r.text)) : [];
    toggleEl($("reviews"), reviews.length > 0);
    toggleNavHref("#reviews", reviews.length > 0);
    if (reviews.length > 0) {
      if ($("reviewsRating")) {
        $("reviewsRating").textContent = brand.rating || "";
        toggleEl($("reviewsRating"), hasText(brand.rating));
      }
      if ($("reviewsCountLabel")) {
        $("reviewsCountLabel").textContent = brand.reviewsCount || "";
        toggleEl($("reviewsCountLabel"), hasText(brand.reviewsCount));
      }
      $("reviewsGrid").innerHTML = reviews
        .map(
          (r) => `
          <article class="review-card">
            <div class="review-meta">
              <span class="review-source">${r.source || ""}</span>
              <span class="review-date">${r.date || ""}</span>
            </div>
            <p class="review-text">«${r.text}»</p>
            ${hasText(r.author) ? `<div class="review-author">${r.author}</div>` : ""}
          </article>`
        )
        .join("");
    }

    // Contacts & Delivery Section
    const branches = Array.isArray(contacts.branches) ? contacts.branches.filter((b) => hasText(b.title)) : [];
    const hasTg = hasText(contacts.telegramUsername);
    const hasWa = hasText(contacts.whatsappPhone);
    const hasVk = hasText(contacts.vkUrl);
    const hasEmail = hasText(contacts.email);
    const hasContactsData = hasText(contacts.address) || hasPhone || hasTg || hasWa || hasVk || hasEmail || branches.length > 0;
    toggleEl($("contacts"), hasContactsData);
    toggleNavHref("#contacts", hasContactsData);

    if ($("contactsMainAddress")) {
      $("contactsMainAddress").textContent = contacts.address || "";
      toggleEl($("contactsMainAddress"), hasText(contacts.address));
    }

    if ($("branchesList")) {
      toggleEl($("branchesList"), branches.length > 0);
      $("branchesList").innerHTML = branches
        .map(
          (br) => `
          <div class="branch-card">
            <strong>${br.title}</strong>
            ${hasText(br.address) || hasText(br.hours) ? `<p>${[br.address, br.hours].filter(hasText).join(" · ")}</p>` : ""}
            ${hasText(br.note) ? `<small>${br.note}</small>` : ""}
          </div>`
        )
        .join("");
    }

    if ($("contactCallBtn")) {
      $("contactCallBtn").href = contacts.phoneHref || "#";
      toggleEl($("contactCallBtn"), hasPhone);
    }
    if ($("contactTgBtn")) {
      $("contactTgBtn").href = hasTg ? `https://t.me/${contacts.telegramUsername}` : "#";
      toggleEl($("contactTgBtn"), hasTg);
    }
    if ($("contactWaBtn")) {
      $("contactWaBtn").href = hasWa ? `https://wa.me/${contacts.whatsappPhone}` : "#";
      toggleEl($("contactWaBtn"), hasWa);
    }
    if ($("contactVkBtn")) {
      $("contactVkBtn").href = hasVk ? contacts.vkUrl : "#";
      toggleEl($("contactVkBtn"), hasVk);
    }
    if ($("contactEmailBtn")) {
      $("contactEmailBtn").href = hasEmail ? `mailto:${contacts.email}` : "#";
      $("contactEmailBtn").textContent = hasEmail ? contacts.email : "Написать на почту";
      toggleEl($("contactEmailBtn"), hasEmail);
    }

    // Delivery info card — show ONLY if real delivery conditions exist
    const hasDeliveryCard =
      hasNum(brand.minOrder) || hasNum(brand.freeDeliveryFrom) || hasText(brand.deliveryTime);
    const deliveryCard = document.querySelector(".delivery-card");
    toggleEl(deliveryCard, hasDeliveryCard);
    if (hasDeliveryCard) {
      if ($("deliveryTimeTag")) {
        $("deliveryTimeTag").textContent = brand.deliveryTime || "";
        toggleEl($("deliveryTimeTag"), hasText(brand.deliveryTime));
      }
      if ($("minOrderText")) $("minOrderText").textContent = hasNum(brand.minOrder) ? fmt(brand.minOrder) : "";
      if ($("freeDeliveryText")) $("freeDeliveryText").textContent = hasNum(brand.freeDeliveryFrom) ? fmt(brand.freeDeliveryFrom) : "";
      const delCopy = document.querySelector(".delivery-copy");
      toggleEl(delCopy, hasNum(brand.minOrder) && hasNum(brand.freeDeliveryFrom));
      if ($("mapPinLabel")) {
        $("mapPinLabel").textContent = [brand.city, brand.deliveryTime].filter(hasText).join(" · ");
      }
    }

    // Checkout channel buttons — hide channels without real credentials
    toggleEl($("sendTgOrderBtn"), hasTg);
    toggleEl($("sendWaOrderBtn"), hasWa);
    if ($("receiptCallBtn")) {
      $("receiptCallBtn").href = contacts.phoneHref || "#";
      toggleEl($("receiptCallBtn"), hasPhone);
    }

    // Footer
    if ($("footerBrandName")) $("footerBrandName").textContent = brand.name || "";
    const legalLine = [legal.companyName, legal.inn].filter(hasText).join(" · ");
    if ($("footerLegal")) {
      $("footerLegal").textContent = legalLine;
      toggleEl($("footerLegal"), hasText(legalLine));
    }

    document.querySelectorAll("[data-preset-pick]").forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.presetPick === presetKey);
    });

    renderCart();
  }

  // --- Categories & Menu ---
  function renderCategories() {
    const cats = Array.isArray(config.categories) ? config.categories : [];
    toggleEl($("categoryTabs"), cats.length > 1);
    $("categoryTabs").innerHTML = cats
      .map(
        (c) => `
        <button type="button" role="tab" aria-selected="${c.id === activeCategory}"
          class="cat-tab ${c.id === activeCategory ? "is-active" : ""}" data-cat="${c.id}">
          ${c.label}
        </button>`
      )
      .join("");
  }

  function getItemQty(id) {
    const found = cart.find((item) => item.id === id);
    return found ? found.qty : 0;
  }

  function renderMenu() {
    const menuList = Array.isArray(config.menu) ? config.menu : [];
    const items =
      activeCategory === "all"
        ? menuList
        : menuList.filter((item) => item.category === activeCategory);

    $("menuGrid").innerHTML = items
      .map((item) => {
        const isOut = item.available === false;
        const qty = getItemQty(item.id);
        const canOrder = hasNum(item.price) && !isOut;
        const actionHtml = isOut
          ? `<button type="button" class="ads-btn ads-btn-secondary" disabled>Нет в наличии</button>`
          : !canOrder
            ? ""
            : qty > 0
              ? `<div class="qty-stepper" data-id="${item.id}">
                   <button type="button" class="qty-btn" data-delta="-1" aria-label="Уменьшить">−</button>
                   <span class="qty-val ads-tabular">${qty}</span>
                   <button type="button" class="qty-btn" data-delta="1" aria-label="Увеличить">+</button>
                 </div>`
              : `<button type="button" class="ads-btn ads-btn-primary" data-add-id="${item.id}">+ В корзину</button>`;

        const badgeHtml = isOut
          ? `<span class="menu-card-badge is-out">Нет в наличии</span>`
          : hasText(item.badge)
            ? `<span class="menu-card-badge">${item.badge}</span>`
            : "";

        return `
          <article class="menu-card ${isOut ? "is-unavailable" : ""}">
            ${
              hasText(item.image)
                ? `<div class="menu-card-media">
                     <img src="${item.image}" alt="${item.name}" />
                     ${badgeHtml}
                   </div>`
                : ""
            }
            <div class="menu-card-body">
              <div class="menu-card-top">
                <h3 class="menu-card-title">${item.name}</h3>
                ${hasText(item.weight) ? `<span class="menu-card-weight ads-tabular">${item.weight}</span>` : ""}
              </div>
              ${hasText(item.desc) ? `<p class="menu-card-desc">${item.desc}</p>` : `<div style="flex:1;"></div>`}
              <div class="menu-card-footer">
                <div class="price-wrap ads-tabular">
                  ${hasNum(item.price) ? `<span class="price-now">${fmt(item.price)}</span>` : ""}
                  ${hasNum(item.oldPrice) ? `<span class="price-old">${fmt(item.oldPrice)}</span>` : ""}
                </div>
                ${actionHtml}
              </div>
            </div>
          </article>`;
      })
      .join("");
  }

  function renderUpsells() {
    const list = Array.isArray(config.upsells) ? config.upsells.filter((u) => hasText(u.name) && hasNum(u.price)) : [];
    toggleEl($("upsellBlock"), list.length > 0);
    if (list.length === 0) return;
    $("upsellList").innerHTML = list
      .map(
        (u) => `
        <button type="button" class="upsell-item" data-upsell-id="${u.id}">
          <span>${u.name}${hasText(u.weight) ? ` (${u.weight})` : ""}</span>
          <strong class="ads-tabular">+ ${fmt(u.price)}</strong>
        </button>`
      )
      .join("");
  }

  // --- Cart Operations ---
  function addToCart(itemObj) {
    const existing = cart.find((c) => c.id === itemObj.id);
    if (existing) {
      existing.qty += 1;
    } else {
      cart.push({
        id: itemObj.id,
        name: itemObj.name,
        weight: itemObj.weight || "",
        price: itemObj.price,
        qty: 1
      });
    }
    renderMenu();
    renderCart();
    showToast(`Добавлено: ${itemObj.name}`);
  }

  function updateCartQty(id, delta) {
    const idx = cart.findIndex((c) => c.id === id);
    if (idx === -1) return;
    cart[idx].qty += delta;
    if (cart[idx].qty <= 0) cart.splice(idx, 1);
    renderMenu();
    renderCart();
  }

  function computeTotals() {
    const subtotal = cart.reduce((sum, item) => sum + item.price * item.qty, 0);
    const discount = appliedPromo ? Math.round((subtotal * appliedPromo.discountPercent) / 100) : 0;
    const afterDiscount = Math.max(0, subtotal - discount);
    const hasDeliveryRules = hasNum(config.brand?.freeDeliveryFrom);
    const deliveryFee =
      !hasDeliveryRules || deliveryMode === "pickup" || afterDiscount === 0 || afterDiscount >= config.brand.freeDeliveryFrom
        ? 0
        : 200;
    const total = afterDiscount + deliveryFee;
    const totalQty = cart.reduce((sum, item) => sum + item.qty, 0);
    return { subtotal, discount, deliveryFee, total, totalQty, hasDeliveryRules };
  }

  function renderCart() {
    const { subtotal, discount, deliveryFee, total, totalQty, hasDeliveryRules } = computeTotals();
    if ($("headerCartBadge")) $("headerCartBadge").textContent = totalQty;

    const mobileBar = $("mobileCartBar");
    if (mobileBar) {
      mobileBar.hidden = totalQty === 0;
      $("mobileCartSummary").textContent = `${totalQty} шт · ${fmt(total)}`;
    }

    if ($("drawerFreeDeliveryHint")) {
      if (totalQty === 0) {
        $("drawerFreeDeliveryHint").textContent = "Добавьте блюда из меню";
      } else if (deliveryMode === "pickup") {
        $("drawerFreeDeliveryHint").textContent = "Самовывоз";
      } else if (hasDeliveryRules) {
        const freeFrom = config.brand.freeDeliveryFrom;
        if (subtotal - discount >= freeFrom) {
          $("drawerFreeDeliveryHint").textContent = "Бесплатная доставка активирована";
        } else {
          $("drawerFreeDeliveryHint").textContent = `До бесплатной доставки ещё ${fmt(freeFrom - (subtotal - discount))}`;
        }
      } else {
        $("drawerFreeDeliveryHint").textContent = "Стоимость доставки уточнит оператор";
      }
    }

    if ($("cartItemsList")) {
      if (cart.length === 0) {
        $("cartItemsList").innerHTML = `<div class="cart-empty">Корзина пока пуста. Выберите блюда из меню.</div>`;
      } else {
        $("cartItemsList").innerHTML = cart
          .map(
            (item) => `
            <div class="cart-item">
              <div class="cart-item-info">
                <strong>${item.name}</strong>
                <small class="ads-tabular">${hasText(item.weight) ? item.weight + " · " : ""}${fmt(item.price)}</small>
              </div>
              <div class="qty-stepper" data-id="${item.id}">
                <button type="button" class="qty-btn" data-delta="-1" aria-label="Уменьшить">−</button>
                <span class="qty-val ads-tabular">${item.qty}</span>
                <button type="button" class="qty-btn" data-delta="1" aria-label="Увеличить">+</button>
              </div>
            </div>`
          )
          .join("");
      }
    }

    if ($("subtotalVal")) $("subtotalVal").textContent = fmt(subtotal);
    toggleEl($("discountLine"), discount > 0);
    if ($("discountVal")) $("discountVal").textContent = `−${fmt(discount)}`;
    if ($("deliveryVal")) {
      if (!hasDeliveryRules && deliveryMode === "delivery") {
        $("deliveryVal").textContent = "Уточнит оператор";
      } else {
        $("deliveryVal").textContent = deliveryFee === 0 ? "Бесплатно" : fmt(deliveryFee);
      }
    }
    if ($("finalTotalVal")) $("finalTotalVal").textContent = fmt(total);
  }

  function openCart() {
    if (cart.length > 0) resetReceiptView();
    $("cartOverlay").hidden = false;
    $("cartDrawer").hidden = false;
    document.body.style.overflow = "hidden";
  }

  function closeCart() {
    $("cartOverlay").hidden = true;
    $("cartDrawer").hidden = true;
    document.body.style.overflow = "";
  }

  // --- Calculator ---
  function initCalculator() {
    const c = config.calculator;
    calcState = {
      units: c.defaultUnits,
      packageId: c.packages[0].id,
      extraIds: new Set()
    };

    $("calcEyebrow").textContent = c.eyebrow || "";
    $("calcTitle").textContent = c.title || "";
    $("calcSubtitle").textContent = c.subtitle || "";
    $("calcUnitLabel").textContent = c.unitLabel || "";

    const range = $("calcUnitsRange");
    range.min = c.minUnits;
    range.max = c.maxUnits;
    range.step = c.step;
    range.value = c.defaultUnits;

    $("calcMinLabel").textContent = `${c.minUnits} ${c.unitSuffix}`;
    $("calcMaxLabel").textContent = `${c.maxUnits} ${c.unitSuffix}`;
    $("calcAddBtn").textContent = c.ctaLabel || "Добавить в корзину";

    renderCalculator();
  }

  function renderCalculator() {
    const c = config.calculator;
    if (!c) return;
    const pkg = c.packages.find((p) => p.id === calcState.packageId) || c.packages[0];

    $("calcUnitsDisplay").textContent = `${calcState.units} ${c.unitSuffix}`;

    $("calcPackages").innerHTML = c.packages
      .map(
        (p) => `
        <button type="button" class="calc-pkg-btn ${p.id === pkg.id ? "is-active" : ""}" data-pkg-id="${p.id}">
          <div>
            <strong>${p.label}</strong>
            ${hasText(p.desc) ? `<small>${p.desc}</small>` : ""}
          </div>
          <span class="calc-pkg-price ads-tabular">${fmt(p.pricePerUnit)} / ${c.unitSuffix.replace(".", "")}</span>
        </button>`
      )
      .join("");

    const extras = Array.isArray(c.extras) ? c.extras : [];
    $("calcExtras").innerHTML = extras
      .map((ex) => {
        const checked = calcState.extraIds.has(ex.id);
        const costLabel =
          ex.pricePerUnit !== undefined
            ? `+${fmt(ex.pricePerUnit)} / ${c.unitSuffix.replace(".", "")}`
            : ex.flatPrice === 0
              ? "Бесплатно"
              : `+${fmt(ex.flatPrice)}`;
        return `
          <label class="calc-extra-item">
            <span class="calc-extra-left">
              <input type="checkbox" data-extra-id="${ex.id}" ${checked ? "checked" : ""} />
              <span>${ex.label}</span>
            </span>
            <span class="calc-extra-cost ads-tabular">${costLabel}</span>
          </label>`;
      })
      .join("");

    const baseSum = pkg.pricePerUnit * calcState.units;
    const lines = [{ label: `${pkg.label} × ${calcState.units} ${c.unitSuffix}`, sum: baseSum }];
    let total = baseSum;

    extras.forEach((ex) => {
      if (!calcState.extraIds.has(ex.id)) return;
      const exSum = ex.pricePerUnit !== undefined ? ex.pricePerUnit * calcState.units : ex.flatPrice || 0;
      total += exSum;
      lines.push({ label: ex.label, sum: exSum });
    });

    $("calcPerUnit").textContent = `${fmt(total / calcState.units)} / ${c.unitSuffix.replace(".", "")}`;
    $("calcSelectedTitle").textContent = pkg.label;
    $("calcSelectedDesc").textContent = pkg.desc || "";
    $("calcBreakdown").innerHTML = lines
      .map((l) => `<li><span>${l.label}</span><span>${l.sum === 0 ? "Бесплатно" : fmt(l.sum)}</span></li>`)
      .join("");
    $("calcTotalPrice").textContent = fmt(total);
  }

  // --- Live Menu Loader (Server api.php -> localStorage -> config.js) ---
  async function loadLiveMenuOverrides() {
    const localKey = `horeca_menu_${config.id || "default"}`;
    let overrideMenu = null;

    try {
      const res = await fetch("./api.php?action=menu", { cache: "no-store" });
      if (res.ok) {
        const ct = res.headers.get("content-type") || "";
        if (ct.includes("application/json")) {
          const data = await res.json();
          if (data && data.ok && Array.isArray(data.menu)) {
            overrideMenu = data.menu;
          }
        }
      }
    } catch (_) {}

    if (!overrideMenu) {
      try {
        const raw = localStorage.getItem(localKey);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) overrideMenu = parsed;
        }
      } catch (_) {}
    }

    if (overrideMenu) {
      config.menu = overrideMenu;
      toggleEl($("menu"), overrideMenu.length > 0);
      toggleNavHref("#menu", overrideMenu.length > 0);
      toggleEl($("openCartBtn"), overrideMenu.length > 0);
      renderMenu();
    }
  }

  async function sendOrderToServer(orderRecord) {
    try {
      const res = await fetch("./api.php?action=create_order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(orderRecord)
      });
      if (res.ok) {
        const ct = res.headers.get("content-type") || "";
        if (ct.includes("application/json")) {
          const data = await res.json();
          return Boolean(data && data.ok);
        }
      }
    } catch (_) {}
    return false;
  }

  // --- Order Persistence & Owner Telegram Bot Delivery ---
  function getOrdersKey() {
    return `horeca_orders_${config.id || "default"}`;
  }

  function getBotSettings() {
    let saved = {};
    try {
      saved = JSON.parse(localStorage.getItem(`horeca_bot_${config.id || "default"}`) || "{}");
    } catch (_) {}
    return {
      token: (saved.token || config.owner?.telegramBotToken || "").trim(),
      chatId: (saved.chatId || config.owner?.telegramChatId || "").trim()
    };
  }

  function saveOrderLocally(order) {
    try {
      const key = getOrdersKey();
      const list = JSON.parse(localStorage.getItem(key) || "[]");
      list.unshift(order);
      localStorage.setItem(key, JSON.stringify(list.slice(0, 200)));
    } catch (_) {}
  }

  async function sendToTelegramBot(text) {
    const { token, chatId } = getBotSettings();
    if (!token || !chatId) return { sent: false, reason: "not_configured" };
    try {
      const res = await fetch(`https://api.telegram.org/bot${encodeURIComponent(token)}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chat_id: chatId, text })
      });
      return { sent: res.ok };
    } catch (_) {
      return { sent: false, reason: "network" };
    }
  }

  // --- Order Message Builder ---
  function buildOrderMessage(orderId) {
    const name = $("custName").value.trim();
    const phone = $("custPhone").value.trim();
    const address = $("custAddress").value.trim();
    const comment = $("custComment").value.trim();
    const { subtotal, discount, deliveryFee, total, hasDeliveryRules } = computeTotals();

    const lines = [
      `Заказ #${orderId || "НОВЫЙ"} — ${config.brand?.name || ""}`,
      `Способ: ${deliveryMode === "delivery" ? "Доставка" : "Самовывоз"}`,
      `Имя: ${name}`,
      `Телефон: ${phone}`
    ];
    if (deliveryMode === "delivery" && address) lines.push(`Адрес: ${address}`);
    if (comment) lines.push(`Комментарий: ${comment}`);
    lines.push("", "Состав заказа:");
    cart.forEach((item, i) => {
      lines.push(`${i + 1}. ${item.name} × ${item.qty} — ${fmt(item.price * item.qty)}`);
    });
    lines.push("", `Товары: ${fmt(subtotal)}`);
    if (discount > 0 && appliedPromo) {
      lines.push(`Промокод ${appliedPromo.code}: −${fmt(discount)}`);
    }
    if (hasDeliveryRules) {
      lines.push(`Доставка: ${deliveryFee === 0 ? "Бесплатно" : fmt(deliveryFee)}`);
    }
    lines.push(`ИТОГО: ${fmt(total)}`);
    return lines.join("\n");
  }

  function validateCheckout() {
    const err = $("formError");
    err.textContent = "";
    if (cart.length === 0) {
      err.textContent = "Добавьте хотя бы одну позицию в корзину.";
      return false;
    }
    if (!$("custName").value.trim()) {
      err.textContent = "Укажите ваше имя.";
      $("custName").focus();
      return false;
    }
    if ($("custPhone").value.trim().length < 7) {
      err.textContent = "Укажите корректный номер телефона.";
      $("custPhone").focus();
      return false;
    }
    if (deliveryMode === "delivery" && !$("custAddress").value.trim()) {
      err.textContent = "Укажите адрес доставки (или выберите «Самовывоз»).";
      $("custAddress").focus();
      return false;
    }
    if (!$("custConsent").checked) {
      err.textContent = "Подтвердите согласие на обработку персональных данных.";
      return false;
    }
    return true;
  }

  let lastReceiptText = "";

  async function submitPrimaryOrder() {
    if (!validateCheckout()) return;
    const btn = $("submitOrderBtn");
    if (btn) {
      btn.disabled = true;
      btn.textContent = "Отправляем заказ...";
    }

    const orderId = String(Math.floor(1000 + Math.random() * 9000));
    const totals = computeTotals();
    const text = buildOrderMessage(orderId);
    lastReceiptText = text;

    const orderRecord = {
      id: orderId,
      createdAt: new Date().toISOString(),
      status: "new",
      mode: deliveryMode,
      name: $("custName").value.trim(),
      phone: $("custPhone").value.trim(),
      address: deliveryMode === "delivery" ? $("custAddress").value.trim() : "",
      comment: $("custComment").value.trim(),
      items: cart.map((i) => ({ ...i })),
      subtotal: totals.subtotal,
      discount: totals.discount,
      deliveryFee: totals.deliveryFee,
      total: totals.total
    };

    saveOrderLocally(orderRecord);
    const [serverSaved, tgRes] = await Promise.all([
      sendOrderToServer(orderRecord),
      sendToTelegramBot(text)
    ]);

    if (btn) {
      btn.disabled = false;
      btn.textContent = "Оформить заказ";
    }

    // Show Receipt inside drawer
    if ($("orderReceipt")) {
      $("receiptTitle").textContent = `Заказ #${orderId} оформлен`;
      $("receiptSubtitle").textContent = tgRes.sent
        ? "Заказ мгновенно отправлен на кухню в Telegram. Ожидайте звонка оператора."
        : serverSaved
          ? "Заказ отправлен в панель менеджера. Ожидайте звонка оператора для подтверждения."
          : "Заказ сохранён. Для быстрого подтверждения можно позвонить оператору.";
      $("receiptSummary").textContent = text;
      $("checkoutForm").hidden = true;
      $("cartItemsList").hidden = true;
      toggleEl($("upsellBlock"), false);
      $("orderReceipt").hidden = false;
    }

    cart = [];
    renderMenu();
    renderCart();
    showToast(`Заказ #${orderId} оформлен`);
  }

  function resetReceiptView() {
    if ($("orderReceipt")) $("orderReceipt").hidden = true;
    if ($("checkoutForm")) $("checkoutForm").hidden = false;
    if ($("cartItemsList")) $("cartItemsList").hidden = false;
    renderUpsells();
  }

  function sendOrder(channel) {
    if (!validateCheckout()) return;
    const text = buildOrderMessage();

    if (channel === "copy") {
      navigator.clipboard?.writeText(text).catch(() => {});
      showToast("Текст заказа скопирован");
      return;
    }

    if (channel === "telegram" && hasText(config.contacts?.telegramUsername)) {
      const url = `https://t.me/${config.contacts.telegramUsername}?text=${encodeURIComponent(text)}`;
      window.open(url, "_blank", "noopener,noreferrer");
      showToast("Открываем Telegram с готовым заказом");
      return;
    }

    if (channel === "whatsapp" && hasText(config.contacts?.whatsappPhone)) {
      const url = `https://wa.me/${config.contacts.whatsappPhone}?text=${encodeURIComponent(text)}`;
      window.open(url, "_blank", "noopener,noreferrer");
      showToast("Открываем WhatsApp с готовым заказом");
    }
  }

  // --- Legal Modal ---
  function openLegal(type) {
    const isPrivacy = type === "privacy";
    const legalTitle = [config.legal?.companyName || config.brand?.name, config.legal?.inn].filter(hasText).join(" · ");
    $("legalModalTitle").textContent = isPrivacy ? "Политика конфиденциальности" : "Публичная оферта";
    $("legalModalBody").innerHTML = isPrivacy
      ? `<p>${hasText(legalTitle) ? `Оператор персональных данных: <strong>${legalTitle}</strong>.` : ""}</p>
         <p>Указанные имя, телефон и адрес используются исключительно для подтверждения и выдачи вашего заказа в соответствии с ФЗ-152 «О персональных данных».</p>`
      : `<p>${hasText(legalTitle) ? `Продавец: <strong>${legalTitle}</strong>.` : ""}</p>
         <p>Оформление заказа на сайте является запросом на приготовление блюд по актуальным ценам, указанным в меню. Окончательное подтверждение наличия и времени выдачи поступает от оператора.</p>`;
    $("legalOverlay").hidden = false;
  }

  // --- Init Demo Switcher & Events ---
  function initTemplateBar() {
    if (!settings.showTemplateBar) return;
    $("templateBar").hidden = false;
    $("presetButtons").innerHTML = Object.values(presets)
      .map((p) => `<button type="button" class="template-pill" data-preset-pick="${p.id}">${p.presetLabel}</button>`)
      .join("");

    $("presetButtons").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-preset-pick]");
      if (!btn) return;
      hydrateSite(btn.dataset.presetPick);
      showToast(`Включён пресет: ${config.presetLabel}`);
    });

    $("themeButtons").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-theme-pick]");
      if (!btn) return;
      applyTheme(btn.dataset.themePick);
    });
  }

  function bindEvents() {
    $("mobileMenuBtn")?.addEventListener("click", () => {
      const nav = $("mobileNav");
      const open = nav.hidden;
      nav.hidden = !open;
      $("mobileMenuBtn").setAttribute("aria-expanded", String(open));
    });
    $("mobileNav")?.addEventListener("click", (e) => {
      if (e.target.tagName === "A") $("mobileNav").hidden = true;
    });

    $("featuredAddBtn")?.addEventListener("click", () => {
      const feat = config.hero?.featuredItem;
      if (feat && hasNum(feat.price)) {
        addToCart({ id: feat.id, name: feat.name, weight: feat.weight, price: feat.price });
      }
    });

    $("copyPromoBtn")?.addEventListener("click", () => {
      const promo = config.promoBanner;
      if (!promo || !hasText(promo.code)) return;
      navigator.clipboard?.writeText(promo.code).catch(() => {});
      $("promoInput").value = promo.code;
      appliedPromo = { code: promo.code, discountPercent: promo.discountPercent };
      $("promoStatus").textContent = `Промокод ${promo.code} применён (−${promo.discountPercent}%)`;
      $("promoStatus").className = "promo-status is-ok";
      renderCart();
      showToast(`Промокод ${promo.code} скопирован и применён`);
    });

    $("categoryTabs")?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-cat]");
      if (!btn) return;
      activeCategory = btn.dataset.cat;
      renderCategories();
      renderMenu();
    });

    $("menuGrid")?.addEventListener("click", (e) => {
      const addBtn = e.target.closest("[data-add-id]");
      if (addBtn) {
        const item = (config.menu || []).find((m) => m.id === addBtn.dataset.addId);
        if (item) addToCart(item);
        return;
      }
      const stepBtn = e.target.closest(".qty-btn");
      if (stepBtn) {
        const id = stepBtn.closest(".qty-stepper").dataset.id;
        updateCartQty(id, Number(stepBtn.dataset.delta));
      }
    });

    $("openCartBtn")?.addEventListener("click", openCart);
    $("mobileCartOpenBtn")?.addEventListener("click", openCart);
    $("closeCartBtn")?.addEventListener("click", closeCart);
    $("cartOverlay")?.addEventListener("click", closeCart);

    $("cartItemsList")?.addEventListener("click", (e) => {
      const stepBtn = e.target.closest(".qty-btn");
      if (!stepBtn) return;
      const id = stepBtn.closest(".qty-stepper").dataset.id;
      updateCartQty(id, Number(stepBtn.dataset.delta));
    });

    $("upsellList")?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-upsell-id]");
      if (!btn) return;
      const u = (config.upsells || []).find((x) => x.id === btn.dataset.upsellId);
      if (u) addToCart(u);
    });

    $("applyPromoBtn")?.addEventListener("click", () => {
      const val = $("promoInput").value.trim().toUpperCase();
      const promo = config.promoBanner;
      if (promo && promo.enabled && hasText(promo.code) && val === promo.code.toUpperCase()) {
        appliedPromo = { code: promo.code, discountPercent: promo.discountPercent };
        $("promoStatus").textContent = `Промокод ${promo.code} применён (−${promo.discountPercent}%)`;
        $("promoStatus").className = "promo-status is-ok";
      } else {
        appliedPromo = null;
        $("promoStatus").textContent = "Промокод не найден";
        $("promoStatus").className = "promo-status is-err";
      }
      renderCart();
    });

    document.querySelector(".delivery-toggle")?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-mode]");
      if (!btn) return;
      deliveryMode = btn.dataset.mode;
      document.querySelectorAll(".toggle-opt").forEach((b) => {
        b.classList.toggle("is-active", b.dataset.mode === deliveryMode);
      });
      $("addressField").hidden = deliveryMode === "pickup";
      renderCart();
    });

    $("checkoutForm")?.addEventListener("submit", (e) => {
      e.preventDefault();
      submitPrimaryOrder();
    });
    $("sendTgOrderBtn")?.addEventListener("click", () => sendOrder("telegram"));
    $("sendWaOrderBtn")?.addEventListener("click", () => sendOrder("whatsapp"));
    $("copyOrderBtn")?.addEventListener("click", () => sendOrder("copy"));
    $("receiptCopyBtn")?.addEventListener("click", () => {
      navigator.clipboard?.writeText(lastReceiptText).catch(() => {});
      showToast("Чек скопирован");
    });
    $("receiptNewOrderBtn")?.addEventListener("click", () => {
      resetReceiptView();
      closeCart();
    });

    $("calcUnitsRange")?.addEventListener("input", (e) => {
      calcState.units = Number(e.target.value);
      renderCalculator();
    });
    $("calcPackages")?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-pkg-id]");
      if (!btn) return;
      calcState.packageId = btn.dataset.pkgId;
      renderCalculator();
    });
    $("calcExtras")?.addEventListener("change", (e) => {
      const id = e.target.dataset.extraId;
      if (!id) return;
      if (e.target.checked) calcState.extraIds.add(id);
      else calcState.extraIds.delete(id);
      renderCalculator();
    });
    $("calcAddBtn")?.addEventListener("click", () => {
      const c = config.calculator;
      if (!c) return;
      const pkg = c.packages.find((p) => p.id === calcState.packageId) || c.packages[0];
      let total = pkg.pricePerUnit * calcState.units;
      (c.extras || []).forEach((ex) => {
        if (calcState.extraIds.has(ex.id)) {
          total += ex.pricePerUnit !== undefined ? ex.pricePerUnit * calcState.units : ex.flatPrice || 0;
        }
      });
      addToCart({
        id: `calc-${pkg.id}-${calcState.units}-${Date.now()}`,
        name: `${pkg.label} (${calcState.units} ${c.unitSuffix})`,
        weight: "",
        price: Math.round(total)
      });
      openCart();
    });

    // Copy phone & show toast on desktop when clicking tel: links
    ["headerPhone", "mobilePhone", "contactCallBtn", "receiptCallBtn"].forEach((id) => {
      $(id)?.addEventListener("click", () => {
        const phone = config.contacts?.phone;
        if (!phone) return;
        navigator.clipboard?.writeText(phone).catch(() => {});
        showToast(`Номер ${phone} скопирован`);
      });
    });

    document.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-legal]");
      if (btn) openLegal(btn.dataset.legal);
    });
    $("closeLegalBtn")?.addEventListener("click", () => ($("legalOverlay").hidden = true));
    $("legalOverlay")?.addEventListener("click", (e) => {
      if (e.target === $("legalOverlay")) $("legalOverlay").hidden = true;
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        closeCart();
        if ($("legalOverlay")) $("legalOverlay").hidden = true;
      }
    });
  }

  initTemplateBar();
  bindEvents();
  hydrateSite(activePresetKey);
  loadLiveMenuOverrides();
})();
