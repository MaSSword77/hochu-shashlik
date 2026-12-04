/* ==========================================================================
   ХОЧУ ШАШЛЫК (Муром) — Только проверенные данные из открытых источников.
   Пустые поля и блоки без данных автоматически скрываются движком app.js.
   ========================================================================== */

const HOCHU_SHASHLYK_CONFIG = {
  id: "hochu-shashlyk",
  presetLabel: "Хочу шашлык · Муром",
  theme: "obsidian-amber",
  fontPair: "street",
  brand: {
    name: "ХОЧУ ШАШЛЫК",
    shortName: "ХОЧУ ШАШЛЫК",
    tagline: "Блюда на мангале, шашлык, люля-кебаб и шаурма в Муроме",
    city: "Муром",
    logoMark: "ХШ",
    rating: "",
    reviewsCount: "",
    deliveryTime: "",
    minOrder: null,
    freeDeliveryFrom: null,
    workingHours: "Ежедневно 11:00 – 23:00"
  },
  contacts: {
    phone: "+7 (999) 774-65-55",
    phoneHref: "tel:+79997746555",
    telegramUsername: "",
    whatsappPhone: "",
    vkUrl: "",
    address: "г. Муром, ул. Карла Маркса, 69А",
    branches: [
      {
        title: "ул. Карла Маркса, 69А",
        address: "Рядом с ТЦ «Тибор» и автовокзалом",
        hours: "Ежедневно 11:00 – 23:00",
        note: "Награда «Хорошее место» на Яндекс Картах"
      }
    ]
  },
  promoBanner: null,
  hero: {
    eyebrow: "МУРОМ · УЛ. КАРЛА МАРКСА, 69А · «ХОРОШЕЕ МЕСТО»",
    headline: "ХОЧУ ШАШЛЫК",
    subheadline: "Блюда на мангале: шашлык из свиной шеи, люля-кебаб, шаурма и овощи на гриле.",
    image: "./assets/images/hero-shashlik.jpg",
    badge: "Хорошее место · Яндекс Карты",
    ctaPrimary: "Открыть меню",
    ctaSecondary: "",
    stats: [
      { value: "11:00 – 23:00", label: "Ежедневно" },
      { value: "Карла Маркса, 69А", label: "Муром" }
    ],
    featuredItem: null
  },
  categories: [
    { id: "all", label: "Всё меню" },
    { id: "mangal", label: "Шашлык и люля" },
    { id: "shawarma", label: "Шаурма" },
    { id: "sides", label: "На гриле и углях" }
  ],
  menu: [
    {
      id: "pork-neck",
      category: "mangal",
      name: "Шашлык из свиной шеи",
      desc: "",
      weight: "100 г",
      price: 200,
      image: "./assets/images/hero-shashlik.jpg"
    },
    {
      id: "lula-classic",
      category: "mangal",
      name: "Люля-кебаб",
      desc: "",
      weight: "1 шт.",
      price: 300,
      image: "./assets/images/menu-lula.jpg"
    },
    {
      id: "lula-lamb",
      category: "mangal",
      name: "Люля-кебаб из баранины",
      desc: "",
      weight: "170 г",
      price: 380,
      image: "./assets/images/menu-lula.jpg"
    },
    {
      id: "shawarma-chicken",
      category: "shawarma",
      name: "Шаурма с курицей",
      desc: "В классическом или сырном лаваше",
      weight: "300 г",
      price: 350,
      image: "./assets/images/menu-chicken.jpg"
    },
    {
      id: "shawarma-pork",
      category: "shawarma",
      name: "Шаурма со свининой",
      desc: "",
      weight: "300 г",
      price: 350,
      image: "./assets/images/menu-beef.jpg"
    },
    {
      id: "shawarma-lula",
      category: "shawarma",
      name: "Шаурма с люля-кебаб",
      desc: "",
      weight: "",
      price: 380,
      image: "./assets/images/menu-beef.jpg"
    },
    {
      id: "shawarma-big",
      category: "shawarma",
      name: "Шаурма BIG",
      desc: "",
      weight: "500 г",
      price: 450,
      image: "./assets/images/hero-shawarma.jpg"
    },
    {
      id: "veg-grill",
      category: "sides",
      name: "Овощи на гриле",
      desc: "",
      weight: "240 г",
      price: 290,
      image: "./assets/images/menu-falafel.jpg"
    },
    {
      id: "potato-coal",
      category: "sides",
      name: "Картофель на углях",
      desc: "",
      weight: "420 г",
      price: 260,
      image: "./assets/images/menu-potato.jpg"
    },
    {
      id: "mushrooms-grill",
      category: "sides",
      name: "Шампиньоны на гриле",
      desc: "",
      weight: "130 г",
      price: 240,
      image: "./assets/images/menu-potato.jpg"
    }
  ],
  upsells: [],
  calculator: null,
  benefits: [],
  reviews: [],
  legal: {
    companyName: "«Хочу шашлык»",
    inn: ""
  },
  owner: {
    pin: "1234",
    telegramBotToken: "",
    telegramChatId: ""
  }
};

window.HORECA_TEMPLATE_SETTINGS = {
  defaultPreset: "hochu-shashlyk",
  showTemplateBar: false
};

window.TEMPLATE_PRESETS = {
  "hochu-shashlyk": HOCHU_SHASHLYK_CONFIG
};

