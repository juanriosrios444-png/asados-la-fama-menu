(function () {
  "use strict";

  const DEFAULTS = {
    nombre_restaurante: "Asados La Fama",
    eslogan: "Sabor y calidad",
    whatsapp: "573053864006",
    mensaje_whatsapp: "Hola, vi el menú digital de Asados La Fama y quiero hacer un pedido.",
    direccion: "Centro Comercial La Gran Manzana\nSegundo piso, local 227\nItagüí, Antioquia",
    horario: "Consulta nuestro horario por WhatsApp",
    texto_domicilios: "Domicilios disponibles",
    instagram: "https://instagram.com/asadoslafamaoficial",
    estado_restaurante: "abierto",
    mensaje_destacado: ""
  };
  const CONFIG = Object.assign({ PRODUCTS_CSV_URL: "", SETTINGS_CSV_URL: "", LOCAL_FALLBACK_URL: "menu-ejemplo.json", LOCAL_EXTRAS_URL: "menu-adiciones.json", CACHE_MINUTES: 5 }, window.MENU_CONFIG || {});
  const PRODUCT_IMAGES = {
    "sin-alcohol-01": "assets/img/bebidas/marca-sin-alcohol-01.jpg",
    "sin-alcohol-02": "assets/img/bebidas/marca-sin-alcohol-02.jpg",
    "sin-alcohol-03": "assets/img/bebidas/marca-sin-alcohol-03.jpg",
    "sin-alcohol-04": "assets/img/bebidas/marca-sin-alcohol-04.jpg",
    "sin-alcohol-05": "assets/img/bebidas/marca-sin-alcohol-05.jpg",
    "sin-alcohol-06": "assets/img/bebidas/marca-sin-alcohol-06.jpg",
    "sin-alcohol-07": "assets/img/bebidas/marca-sin-alcohol-07.jpg",
    "sin-alcohol-08": "assets/img/bebidas/marca-sin-alcohol-08.jpg",
    "sin-alcohol-09": "assets/img/bebidas/marca-sin-alcohol-09.jpg",
    "sin-alcohol-10": "assets/img/bebidas/marca-sin-alcohol-10.jpg",
    "sin-alcohol-11": "assets/img/bebidas/marca-sin-alcohol-11.jpg",
    "cerveza-01": "assets/img/bebidas/marca-cerveza-01.jpg",
    "cerveza-02": "assets/img/bebidas/marca-cerveza-02.jpg",
    "cerveza-03": "assets/img/bebidas/marca-cerveza-03.jpg",
    "cerveza-04": "assets/img/bebidas/marca-cerveza-04.jpg",
    "cerveza-05": "assets/img/bebidas/marca-cerveza-05.jpg",
    "cerveza-06": "assets/img/bebidas/marca-cerveza-06.jpg",
    "cerveza-07": "assets/img/bebidas/marca-cerveza-07.jpg",
    "otra-01": "assets/img/bebidas/marca-otra-01.jpg",
    "otra-02": "assets/img/bebidas/marca-otra-02.jpg",
    "otra-14": "assets/img/bebidas/marca-otra-14.jpg",
    "otra-15": "assets/img/bebidas/marca-otra-15.jpg",
    "otra-03": "assets/img/bebidas/ref-otra-03.jpg",
    "otra-05": "assets/img/bebidas/ref-otra-05.jpg",
    "otra-07": "assets/img/bebidas/ref-otra-07.jpg",
    "otra-08": "assets/img/bebidas/ref-otra-08.jpg",
    "otra-09": "assets/img/bebidas/ref-otra-09.jpg",
    "otra-10": "assets/img/bebidas/ref-otra-10.jpg",
    "otra-11": "assets/img/bebidas/ref-otra-11.jpg",
    "otra-12": "assets/img/bebidas/ref-otra-12.jpg",
    "otra-13": "assets/img/bebidas/ref-otra-13.jpg",
    "otra-04": "assets/img/bebidas/ref-otra-04.jpg",
    "otra-06": "assets/img/bebidas/ref-otra-11.jpg"
  };
  const state = { products: [], settings: { ...DEFAULTS }, category: "Todos", query: "" };
  const $ = (selector) => document.querySelector(selector);

  document.addEventListener("DOMContentLoaded", init);

  async function init() {
    setupEvents();
    setupLogoFallback();
    const [productsResult, settingsResult] = await Promise.allSettled([loadProducts(), loadSettings()]);
    if (settingsResult.status === "fulfilled") state.settings = { ...DEFAULTS, ...settingsResult.value };
    applySettings();
    if (productsResult.status === "fulfilled" && productsResult.value.products.length) {
      state.products = productsResult.value.products;
      if (productsResult.value.fallback) showSourceNotice("Mostramos el menú de respaldo porque Google Sheets no respondió. Puedes seguir consultando y haciendo pedidos.");
      renderAll();
    } else {
      showFatalError();
    }
    $("#loadingState").hidden = true;
  }

  function setupEvents() {
    $("#searchInput").addEventListener("input", (event) => { state.query = normalize(event.target.value); renderProducts(); });
    $("#categoryFilters").addEventListener("click", (event) => {
      const button = event.target.closest("button[data-category]");
      if (!button) return;
      state.category = button.dataset.category;
      renderFilters(); renderProducts();
    });
    $("#backToTop").addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));
    window.addEventListener("scroll", () => $("#backToTop").classList.toggle("is-visible", window.scrollY > 520), { passive: true });
  }

  function setupLogoFallback() {
    const logo = $("#logo");
    const fallback = $("#brandFallback");
    logo.addEventListener("error", () => { logo.hidden = true; fallback.hidden = false; });
  }

  async function loadProducts() {
    const remoteUrl = cleanUrl(CONFIG.PRODUCTS_CSV_URL);
    const extras = await loadLocalExtras();
    if (remoteUrl) {
      try {
        const rows = await fetchCsv(remoteUrl);
        const products = rows.map(normalizeProduct).filter((p) => p.id && p.nombre);
        if (products.length) return { products: sortProducts(groupBeverageCategories(mergeLocalProducts(products, extras))), fallback: false };
        throw new Error("La hoja de productos no contiene filas válidas.");
      } catch (error) { console.warn("No se pudo cargar Google Sheets; se usará el respaldo local.", error); }
    }
    const response = await fetch(CONFIG.LOCAL_FALLBACK_URL, { cache: "no-store" });
    if (!response.ok) throw new Error("No se pudo cargar el menú local.");
    const data = await response.json();
    const products = (data.productos || data).map(normalizeProduct).filter((p) => p.id && p.nombre);
    return { products: sortProducts(groupBeverageCategories(mergeLocalProducts(products, extras))), fallback: Boolean(remoteUrl) };
  }

  async function loadLocalExtras() {
    if (!CONFIG.LOCAL_EXTRAS_URL) return [];
    try {
      const response = await fetch(CONFIG.LOCAL_EXTRAS_URL, { cache: "no-store" });
      if (!response.ok) return [];
      const data = await response.json();
      return (data.productos || data).map(normalizeProduct).filter((p) => p.id && p.nombre);
    } catch (error) {
      console.warn("No se pudieron cargar las adiciones locales del menu.", error);
      return [];
    }
  }

  function mergeLocalProducts(products, extras) {
    const merged = new Map(products.map((product) => [product.id, product]));
    extras.forEach((product) => merged.set(product.id, product));
    return Array.from(merged.values());
  }

  function groupBeverageCategories(products) {
    const beersAndWines = new Set(["otra-07", "otra-08", "otra-09"]);
    const sodasAndLemonades = new Set(["otra-03", "otra-04", "otra-05", "otra-06", "otra-10", "otra-11", "otra-12", "otra-13"]);
    const juicesWatersAndSoftDrinks = new Set(["otra-01", "otra-02", "otra-14", "otra-15"]);
    return products.map((product) => {
      const id = normalize(product.id);
      if (normalize(product.categoria) === "nuevo") return product;
      if (id.startsWith("cerveza-") || beersAndWines.has(id)) return { ...product, categoria: "Cervezas y vinos" };
      if (sodasAndLemonades.has(id)) return { ...product, categoria: "Sodas y limonadas" };
      if (id.startsWith("sin-alcohol-") || juicesWatersAndSoftDrinks.has(id)) return { ...product, categoria: "Jugos, aguas y gaseosas" };
      return product;
    });
  }

  async function loadSettings() {
    const remoteUrl = cleanUrl(CONFIG.SETTINGS_CSV_URL);
    if (!remoteUrl) return DEFAULTS;
    try {
      const rows = await fetchCsv(remoteUrl);
      return rows.reduce((acc, row) => {
        const key = normalizeKey(row.clave || row.campo || row.key || "");
        const value = row.valor ?? row.value ?? "";
        if (key) acc[key] = String(value).trim();
        return acc;
      }, {});
    } catch (error) {
      console.warn("No se pudo cargar la configuración remota; se usarán los datos predeterminados.", error);
      return DEFAULTS;
    }
  }

  async function fetchCsv(url) {
    const separator = url.includes("?") ? "&" : "?";
    const cacheMs = Math.max(1, Number(CONFIG.CACHE_MINUTES) || 5) * 60000;
    const response = await fetch(`${url}${separator}_=${Math.floor(Date.now() / cacheMs)}`, { cache: "no-store" });
    if (!response.ok) throw new Error(`Google Sheets respondió ${response.status}.`);
    return csvToObjects(await response.text());
  }

  function csvToObjects(text) {
    const rows = []; let row = []; let field = ""; let quoted = false;
    const source = String(text).replace(/^\uFEFF/, "");
    for (let i = 0; i < source.length; i += 1) {
      const char = source[i];
      if (char === '"' && quoted && source[i + 1] === '"') { field += '"'; i += 1; }
      else if (char === '"') quoted = !quoted;
      else if (char === "," && !quoted) { row.push(field); field = ""; }
      else if ((char === "\n" || char === "\r") && !quoted) {
        if (char === "\r" && source[i + 1] === "\n") i += 1;
        row.push(field); field = ""; if (row.some((cell) => cell.trim() !== "")) rows.push(row); row = [];
      } else field += char;
    }
    row.push(field); if (row.some((cell) => cell.trim() !== "")) rows.push(row);
    if (rows.length < 2) return [];
    const headers = rows[0].map(normalizeKey);
    return rows.slice(1).map((cells) => headers.reduce((obj, header, index) => { if (header) obj[header] = (cells[index] || "").trim(); return obj; }, {}));
  }

  function normalizeProduct(raw) {
    return {
      id: String(raw.id || "").trim(), categoria: String(raw.categoria || "Sin categoría").trim(),
      nombre: String(raw.nombre || "").trim(), descripcion: String(raw.descripcion || "").trim(),
      precio: parsePrice(raw.precio), imagen: safeImageUrl(raw.imagen || PRODUCT_IMAGES[String(raw.id || "").trim()]), disponible: parseBoolean(raw.disponible, true),
      etiqueta: String(raw.etiqueta || "").trim(), destacado: parseBoolean(raw.destacado, false),
      orden: Number.parseFloat(String(raw.orden || "9999").replace(",", ".")) || 9999,
      nuevo: parseBoolean(raw.nuevo, false), orden_nuevo: Number.parseFloat(String(raw.orden_nuevo || "9999").replace(",", ".")) || 9999,
      agotado_modo: normalize(raw.agotado_modo || "mostrar")
    };
  }

  function sortProducts(products) { return products.sort((a, b) => a.orden - b.orden || a.nombre.localeCompare(b.nombre, "es")); }
  function parseBoolean(value, fallback) { if (value === undefined || value === null || value === "") return fallback; return ["si", "sí", "true", "1", "yes", "x"].includes(normalize(value)); }
  function parsePrice(value) { const digits = String(value ?? "0").replace(/[^0-9-]/g, ""); return Number(digits) || 0; }
  function safeImageUrl(value) { const url = String(value || "").trim(); return /^(https?:\/\/|assets\/img\/)/i.test(url) ? url : ""; }
  function cleanUrl(value) { const url = String(value || "").trim(); return !url || url.includes("PEGA_AQUI") ? "" : url; }
  function normalize(value) { return String(value || "").trim().toLocaleLowerCase("es").normalize("NFD").replace(/[\u0300-\u036f]/g, ""); }
  function normalizeKey(value) { return normalize(value).replace(/\s+/g, "_"); }
  function formatPrice(value) { return new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(value).replace(/\s/g, ""); }
  function escapeHtml(value) { return String(value ?? "").replace(/[&<>'"]/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" })[char]); }

  function applySettings() {
    const s = state.settings;
    document.title = `${s.nombre_restaurante} | Menú digital`;
    ["#restaurantName", "#footerName"].forEach((id) => $(id).textContent = s.nombre_restaurante);
    $("#slogan").textContent = s.eslogan; $("#footerSlogan").textContent = s.eslogan;
    $("#address").innerHTML = escapeHtml(s.direccion).replace(/\n/g, "<br>");
    $("#schedule").textContent = s.horario; $("#deliveryText").textContent = s.texto_domicilios;
    const daily = $("#dailyMessage"); daily.textContent = s.mensaje_destacado; daily.hidden = !s.mensaje_destacado;
    const status = $("#openStatus"); const isOpen = normalize(s.estado_restaurante) === "abierto";
    status.textContent = isOpen ? "● Abierto hoy" : "● Cerrado en este momento — puedes consultar el menú";
    status.classList.toggle("is-open", isOpen); status.hidden = false;
    const phone = String(s.whatsapp).replace(/\D/g, "") || DEFAULTS.whatsapp;
    const whatsappUrl = `https://wa.me/${phone}?text=${encodeURIComponent(s.mensaje_whatsapp)}`;
    ["#heroWhatsapp", "#footerWhatsapp", "#floatingWhatsapp", "#weeklyWhatsapp"].forEach((id) => $(id).href = whatsappUrl);
    $("#footerWhatsapp").textContent = `WhatsApp: ${formatPhone(phone)}`;
    const instagram = $("#instagramLink"); if (/^https?:\/\//i.test(s.instagram)) { instagram.href = s.instagram; instagram.textContent = "@asadoslafamaoficial"; instagram.hidden = false; }
  }

  function formatPhone(phone) { const local = phone.startsWith("57") ? phone.slice(2) : phone; return local.replace(/(\d{3})(\d{3})(\d{4})/, "$1 $2 $3"); }
  function renderAll() { renderFilters(); renderWeeklySpecial(); renderProducts(); }
  function visibleProducts() { return state.products.filter((p) => p.disponible || p.agotado_modo !== "ocultar"); }

  function renderWeeklySpecial() {
    const product = visibleProducts().find((p) => normalize(p.id) === "especial-semana");
    const section = $("#weeklySection");
    const daily = $("#dailyMessage");
    if (!product) {
      section.hidden = true;
      if (daily && /plato especial|champi/.test(normalize(daily.textContent))) daily.hidden = true;
      return;
    }
    if (daily && normalize(daily.textContent).includes("plato especial")) daily.textContent = daily.textContent.replace(/\$\s?[\d.]+/, formatPrice(product.precio));
    const media = $("#weeklyMedia");
    const image = $("#weeklyImage");
    if (product.imagen) {
      image.src = product.imagen;
      image.alt = product.nombre;
      image.onerror = () => { media.hidden = true; section.classList.remove("has-image"); };
      media.hidden = false;
      section.classList.add("has-image");
    } else {
      image.removeAttribute("src");
      image.alt = "";
      media.hidden = true;
      section.classList.remove("has-image");
    }
    $("#weeklyTitle").textContent = product.nombre;
    $("#weeklyDescription").textContent = product.descripcion || "Cada semana preparamos una opción diferente con el sabor de la casa.";
    $("#weeklyPrice").textContent = formatPrice(product.precio);
    $("#weeklyBadge").textContent = product.disponible ? (product.etiqueta || "Especial") : "Agotado";
    section.classList.toggle("is-sold-out", !product.disponible);
    section.hidden = false;
  }

  function menuCategories(products) {
    const preferred = ["RES", "CERDO Y POLLO", "HAMBURGUESAS", "PICADAS"];
    const present = [...new Set(products.map((product) => product.categoria))];
    return [...preferred.filter((category) => present.includes(category)), ...present.filter((category) => !preferred.includes(category))];
  }

  function renderFilters() {
    const products = visibleProducts().filter((product) => normalize(product.id) !== "especial-semana");
    const categories = ["Todos", ...(products.some((product) => product.nuevo) ? ["NUEVO"] : []), ...menuCategories(products)];
    $("#categoryFilters").innerHTML = categories.map((category) => `<button class="category-button" type="button" data-category="${escapeHtml(category)}" aria-pressed="${state.category === category}">${escapeHtml(category)}</button>`).join("");
  }

  function categorySection(category, products) {
    return `<section class="category-section" aria-labelledby="cat-${slugify(category)}"><h3 class="category-title" id="cat-${slugify(category)}">${escapeHtml(category)}</h3><div class="product-grid">${products.map(productCard).join("")}</div></section>`;
  }

  function renderProducts() {
    const products = visibleProducts()
      .filter((product) => normalize(product.id) !== "especial-semana")
      .filter((product) => !state.query || normalize(`${product.nombre} ${product.descripcion} ${product.categoria} ${product.etiqueta}`).includes(state.query));
    const newProducts = (state.category === "Todos" || state.category === "NUEVO")
      ? products.filter((product) => product.nuevo).sort((a, b) => a.orden_nuevo - b.orden_nuevo)
      : [];
    const regularProducts = state.category === "NUEVO"
      ? []
      : products.filter((product) => state.category === "Todos" || product.categoria === state.category);
    $("#newSection").innerHTML = newProducts.length ? categorySection("NUEVO", newProducts) : "";
    $("#newSection").hidden = newProducts.length === 0;
    $("#featuredSection").hidden = true;
    $("#featuredGrid").innerHTML = "";
    $("#menuSections").innerHTML = menuCategories(regularProducts)
      .map((category) => categorySection(category, regularProducts.filter((product) => product.categoria === category))).join("");
    $("#emptyState").hidden = newProducts.length > 0 || regularProducts.length > 0;
    attachImageFallbacks();
  }

  function productCard(product) {
    const sold = !product.disponible;
    const label = sold ? "Agotado" : product.etiqueta;
    const image = product.imagen ? `<img src="${escapeHtml(product.imagen)}" alt="${escapeHtml(product.nombre)}" loading="lazy" decoding="async">` : "";
    return `<article class="product-card${sold ? " is-sold-out" : ""}"><div class="product-card__media${image ? " has-image" : ""}${product.imagen.includes("assets/img/bebidas/marca-") ? " product-card__media--packaged" : ""}" data-icon="${categoryIcon(product.categoria)}">${image}${label ? `<span class="badge${sold ? " badge--sold" : ""}">${escapeHtml(label)}</span>` : ""}</div><div class="product-card__body"><div class="product-card__top"><h3>${escapeHtml(product.nombre)}</h3><span class="product-card__price">${formatPrice(product.precio)}</span></div>${product.descripcion ? `<p class="product-card__description">${escapeHtml(product.descripcion)}</p>` : ""}</div></article>`;
  }

  function categoryIcon(category) {
    const value = normalize(category);
    if (value.includes("hamburguesa")) return "🍔";
    if (value.includes("cerveza") || value.includes("vino")) return "🍺";
    if (value.includes("jugo") || value.includes("agua") || value.includes("gaseosa")) return "🧃";
    if (value.includes("soda")) return "🥤";
    return "🍖";
  }

  function attachImageFallbacks() { document.querySelectorAll(".product-card__media img").forEach((img) => img.addEventListener("error", () => { img.parentElement.classList.remove("has-image"); img.remove(); }, { once: true })); }
  function slugify(value) { return normalize(value).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "categoria"; }
  function showSourceNotice(message) { const notice = $("#sourceNotice"); notice.textContent = message; notice.hidden = false; }
  function showFatalError() { showSourceNotice("No pudimos cargar el menú en este momento. Intenta recargar la página o escríbenos por WhatsApp."); $("#menuSections").innerHTML = ""; }
})();
