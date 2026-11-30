/* La page publique d'une société VTC HERO (vtc/?s=<adresse>). Tout le monde la lit par la fonction vtcPublicPage. L'administrateur de la
   société, connecté avec son compte Google Poksol, la modifie sur place : un crayon par bloc, les changements partent à poksolAction et la
   page se recharge. Rien n'est public tant que la page est désactivée ; l'administrateur la voit quand même, avec un bandeau qui dit aussi
   ce qu'il reste à compléter. Un bloc vide n'est pas montré aux visiteurs. Les couleurs sont celles que la société a choisies dans
   l'application, calculées comme sur son formulaire de réservation. */
import { initializeApp } from "https://www.gstatic.com/firebasejs/11.9.1/firebase-app.js";
import { getAuth, onAuthStateChanged, signInWithPopup, GoogleAuthProvider } from "https://www.gstatic.com/firebasejs/11.9.1/firebase-auth.js";
import { vehiclesHtml, tariffsHtml, flatRatesHtml, reviewsHtml, galleryHtml, faqHtml, legalHtml, contentEditors, contentChecklist, coverEditor } from "./blocks.js?v=20261201-1";

const firebaseConfig = {
  apiKey: "AIzaSyCRhBXuuJhbSDo9e4kQEEvc1x28HfxAi_E",
  authDomain: "restaurantpos-7a4f0d11.firebaseapp.com",
  projectId: "restaurantpos-7a4f0d11",
  storageBucket: "restaurantpos-7a4f0d11.firebasestorage.app",
  messagingSenderId: "486823214144",
  appId: "1:486823214144:web:a6253af9f0821929e8f3a5"
};
const FUNCTIONS = "https://europe-west9-vtc-hero-prod.cloudfunctions.net";
const VTC = "https://vtc.poksol.com";
const SERVICES = { transfer: "Trajets de A à B", airport: "Aéroports", station: "Gares", disposal: "Mise à disposition", event: "Événements, mariages", business: "Déplacements professionnels", tourism: "Excursions, tourisme", night: "Service de nuit", luggage: "Bagages volumineux", child_seat: "Siège enfant", pmr: "Accès PMR", pets: "Animaux acceptés" };
const DAYS = [["mon", "Lundi"], ["tue", "Mardi"], ["wed", "Mercredi"], ["thu", "Jeudi"], ["fri", "Vendredi"], ["sat", "Samedi"], ["sun", "Dimanche"]];
/* Les textes proposés à la société qui n'a encore rien écrit : elle les adapte avant d'enregistrer. */
const SUGGESTED = {
  headline: "Votre chauffeur privé, sur réservation",
  description: (name) => `${name} vous propose un service de voiture avec chauffeur sur réservation.\n\nIndiquez votre adresse, votre horaire et le nombre de passagers dans le formulaire : nous vous répondons pour confirmer votre course.`,
};

/* La même page est servie par poksol.com/vtc/?s=<adresse> et, pour le partage, par vtc.poksol.com/c/<adresse> (fonction companyPage de
   VTC HERO), qui charge ce script depuis poksol.com : les liens du site partent donc de l'adresse du script, et la modification reste sur poksol.com. */
const SITE = new URL("../", import.meta.url).href;
const slug = (new URLSearchParams(location.search).get("s") || location.pathname.match(/^\/c\/([a-z0-9-]+)\/?$/i)?.[1] || "").trim().toLowerCase();
const elsewhere = location.origin !== new URL(SITE).origin;
const main = document.querySelector("[data-vtc-page]");
const bar = document.querySelector("[data-vtc-admin-bar]");
const auth = getAuth(initializeApp(firebaseConfig));
const state = { page: null, admin: null, editing: false, user: null };

const esc = (v = "") => String(v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const hours = (v) => (v === "closed" ? "Fermé" : v === "24h" ? "24 h / 24" : v.replace("-", " – "));
const initials = (name) => String(name || "?").trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
const date = (iso) => (iso ? new Date(iso).toLocaleDateString("fr-FR", { dateStyle: "long" }) : "");
/* Le numéro tel que WhatsApp le veut (indicatif sans « + ») ; un numéro français à 10 chiffres prend le 33. '' quand ce n'est pas un numéro. */
const waNumber = (phone) => {
  let digits = String(phone || "").replace("(0)", "").replace(/[^\d+]/g, "");
  if (digits.startsWith("+")) digits = digits.slice(1);
  else if (digits.startsWith("00")) digits = digits.slice(2);
  else if (digits.length === 10 && digits.startsWith("0")) digits = `33${digits.slice(1)}`;
  return /^\d{8,15}$/.test(digits) ? digits : "";
};

/* ---- les couleurs : les mêmes calculs que l'application (shared/brand_color.dart, app/theme.dart) */
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const mix = (a, b, t) => `#${rgb(a).map((v, i) => Math.round(v + (rgb(b)[i] - v) * t).toString(16).padStart(2, "0")).join("")}`;
const luminance = (hex) => {
  const [r, g, b] = rgb(hex).map((v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => { const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x); return (high + 0.05) / (low + 0.05); };
const textOn = (background) => (luminance(background) < 0.4 ? "#FFFFFF" : "#14110A");
function palette(brand = {}) {
  const [accent, bg, text, surface, surfaceText] = ["color", "background", "text", "surface", "surfaceText"].map((key) => (/^#[0-9a-f]{6}$/i.test(brand[key] || "") ? brand[key] : ""));
  /* aucune couleur choisie : le thème de la plateforme, bleu nuit et orange */
  const platform = !accent && !bg && !text && !surface && !surfaceText;
  const c = { accent: accent || "#F59E2F", bg: bg || "#0C0E1F" };
  c.text = platform ? "#F1F3FF" : text || textOn(c.bg);
  c.surface = platform ? "#14172E" : surface || mix(c.bg, c.text, 0.09);
  c.surfaceText = surfaceText || (contrast(c.text, c.surface) >= 4.5 ? c.text : textOn(c.surface));
  c.onAccent = platform ? "#2B1700" : textOn(c.accent);
  c.muted = platform ? "#D2D7EE" : mix(c.text, c.bg, 0.18);
  c.surfaceMuted = mix(c.surfaceText, c.surface, 0.18);
  c.border = platform ? "#2E3458" : mix(c.bg, c.text, 0.22);
  return c;
}
function paint(brand) {
  const colors = palette(brand);
  Object.entries(colors).forEach(([name, value]) => document.body.style.setProperty(`--vtc-${name}`, value));
  document.body.style.colorScheme = luminance(colors.bg) < 0.4 ? "dark" : "light";
}

async function loadPublic() {
  const r = await fetch(`${FUNCTIONS}/vtcPublicPage?s=${encodeURIComponent(slug)}`);
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`Erreur ${r.status}`);
  return (await r.json()).page;
}
async function api(path, { method = "GET", query = {}, body } = {}) {
  const token = await state.user.getIdToken();
  const url = new URL(`${FUNCTIONS}/${path}`);
  Object.entries(query).forEach(([k, v]) => url.searchParams.set(k, v));
  const r = await fetch(url, { method, headers: { Authorization: `Bearer ${token}`, ...(body ? { "Content-Type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(data.error || `Erreur ${r.status}`), { reason: data.reason, status: r.status });
  return data;
}
/* L'administrateur de CETTE société, si la personne connectée l'est : sa page telle qu'il la voit (même désactivée). */
async function loadAdmin() {
  if (!state.user) return null;
  try {
    const { data } = await api("poksolDashboard", { query: { view: "page" } });
    return data.slug === slug ? data : null;
  } catch { return null; }
}
const act = (body) => api("poksolAction", { method: "POST", body }).then((r) => r.result);
/* Le lien des avis Google et le bouton WhatsApp existent quand la fonction de VTC HERO les connaît : sinon ils ne sont pas proposés. */
const supportsReviews = () => "googleReviewUrl" in (state.admin?.page || {});

/* Les véhicules, tarifs, photos, questions et mentions arrivent avec la même version de la fonction : sinon ils ne sont pas proposés. */
const supportsContent = () => "vehicles" in (state.admin?.page || {});

/* La page vue par l'administrateur, même désactivée, a la forme de la page publique. */
function adminAsPublic(a) {
  const shown = (a.reviews || []).filter((r) => !r.hidden);
  return { slug: a.slug, name: a.name, brand: a.brand, ...a.page, phone: a.page.showPhone ? "(votre téléphone)" : "", email: a.page.showEmail ? "(votre e-mail)" : "", rating: a.rating, posts: a.posts, reservePath: `/reserve/${a.slug}`, hidden: !a.page.enabled, legal: a.legal, tariffs: a.page.showTariffs ? a.tariffs : null, reviews: shown, hiddenReviews: (a.reviews || []).length - shown.length };
}

/* Ce qui rend la page complète : le crayon qui le remplit, son nom, ce qui est déjà là. */
function checklist() {
  const page = state.admin.page;
  return [
    ["cover", "photo de couverture", page.coverUrl],
    ["headline", "accroche", page.headline],
    ["description", "présentation", page.description],
    ["services", "services", page.services?.length],
    ["zone", "zone desservie", page.zone],
    ["hours", "horaires", Object.keys(page.hours || {}).length],
    ["contact", "téléphone ou e-mail", page.showPhone || page.showEmail],
    ...(supportsReviews() ? [["reviews", "lien de vos avis Google", page.googleReviewUrl]] : []),
    ...(supportsContent() ? contentChecklist(page) : []),
  ];
}

function render() {
  const p = state.page;
  const edit = Boolean(state.editing && state.admin);
  if (!p) {
    paint();
    main.innerHTML = `<p class="vtc-empty"><strong>Cette société n'a pas encore de page.</strong><br>${slug ? `Vous pouvez réserver directement : <a href="${VTC}/reserve/${encodeURIComponent(slug)}">formulaire de réservation</a>.` : "Aucune société indiquée."}</p>`;
    return;
  }
  /* sur l'adresse partagée, le titre préparé par la fonction reste */
  if (!elsewhere) document.title = `${p.name} | Poksol`;
  paint(p.brand);
  const pencil = (what, label) => (edit && what ? `<button class="vtc-pencil" type="button" data-edit="${what}" aria-label="${esc(label)}" title="${esc(label)}">✎</button>` : "");
  const hint = (text) => `<p class="vtc-muted">${esc(text)}</p>`;
  /* un bloc vide : l'administrateur en modification voit ce qu'il peut y mettre, le visiteur ne le voit pas */
  const block = (id, title, filled, body, what, label) => (filled || edit ? `<section class="vtc-card" id="${id}">${pencil(what, label)}<h2>${esc(title)}</h2>${body}</section>` : "");

  const reserve = `${VTC}${esc(p.reservePath)}`;
  const tel = String(p.phone || "").replace(/[^\d+]/g, "");
  const wa = waNumber(p.whatsapp);
  const posts = p.posts || [];
  const days = DAYS.filter(([d]) => p.hours?.[d]);
  /* les blocs du contenu : modifiables quand la fonction les connaît ; l'administrateur voit tous les commentaires, et ses tarifs même masqués */
  const content = edit && supportsContent();
  const vehicles = p.vehicles || [], flatRates = p.flatRates || [], gallery = p.gallery || [], faq = p.faq || [];
  const tariffs = content ? state.admin.tariffs : p.tariffs;
  const reviews = content ? state.admin.reviews || [] : p.reviews || [];
  const extra = (id, title, filled, body, what, label) => (filled || content ? block(id, title, true, body, content ? what : "", label) : "");
  const hasReviews = Boolean(p.rating || p.googleReviewUrl || reviews.length);
  const score = p.rating ? p.rating.average.toLocaleString("fr-FR") : "";
  const googleButton = p.googleReviewUrl
    ? `<p><a class="vtc-action" href="${esc(p.googleReviewUrl)}" target="_blank" rel="noopener noreferrer">Voir ou laisser un avis sur Google</a></p>`
    : edit && supportsReviews() ? hint("Ajoutez le lien de vos avis Google : vos visiteurs pourront les lire et en laisser un.") : "";
  const hidden = p.hiddenReviews ? `<p class="vtc-muted">La société a masqué ${p.hiddenReviews} commentaire${p.hiddenReviews > 1 ? "s" : ""}.</p>` : "";
  const nav = [["presentation", "Présentation", p.description], ["vehicules", "Véhicules", vehicles.length], ["tarifs", "Tarifs", p.tariffs || flatRates.length], ["services", "Services", p.services?.length], ["avis", "Avis", hasReviews], ["photos", "Photos", gallery.length], ["actualites", "Actualités", posts.length], ["questions", "Questions", faq.length], ["contact", "Contact", true]].filter(([, , shown]) => shown);

  main.innerHTML = `
    <header class="vtc-cover" style="${p.coverUrl ? `background-image:url('${esc(p.coverUrl)}')` : ""}">${edit ? `<button class="vtc-inline-btn vtc-edit-cover" type="button" data-edit="cover">${p.coverUrl ? "Changer la photo" : "Ajouter une photo de couverture"}</button>` : ""}</header>
    <div class="vtc-head">
      ${p.brand?.logoUrl ? `<img class="vtc-logo" src="${esc(p.brand.logoUrl)}" alt="Logo ${esc(p.name)}" />` : `<div class="vtc-logo">${esc(initials(p.name))}</div>`}
      <div class="vtc-title"><h1>${esc(p.name)}</h1>${p.headline || edit ? `<p class="vtc-headline">${esc(p.headline || "Ajoutez une accroche")} ${pencil("headline", "Modifier l'accroche")}</p>` : ""}${p.rating ? `<a class="vtc-rating" href="#avis">★ ${score} <span class="vtc-muted">· ${p.rating.count} avis</span></a>` : ""}</div>
      <div class="vtc-head-actions"><a class="vtc-reserve" href="${reserve}">Réserver</a>${/\d{6}/.test(tel) ? `<a class="vtc-action" href="tel:${esc(tel)}">Appeler</a>` : ""}${wa ? `<a class="vtc-action" href="https://wa.me/${wa}" target="_blank" rel="noopener">WhatsApp</a>` : ""}</div>
    </div>
    <nav class="vtc-nav" aria-label="Sections de la page">${nav.map(([id, label]) => `<a href="#${id}">${label}</a>`).join("")}</nav>
    <div class="vtc-grid">
      <div class="vtc-column">
        ${block("presentation", "Présentation", p.description, p.description ? `<p>${esc(p.description)}</p>` : hint("Présentez votre société : depuis quand, vos véhicules, ce qui vous distingue."), "description", "Modifier la présentation")}
        ${extra("vehicules", "Nos véhicules", vehicles.length, vehicles.length ? vehiclesHtml(vehicles, esc) : hint("Montrez vos véhicules : photo, places et bagages."), "vehicles", "Modifier les véhicules")}
        ${extra("tarifs", "Tarifs", p.tariffs, tariffs ? `${content && !p.showTariffs ? hint("Vos visiteurs ne voient pas ces tarifs : le crayon permet de les afficher.") : ""}${tariffsHtml(tariffs)}` : hint("Aucun tarif enregistré dans l'application : réglez vos prix, puis affichez-les ici."), "tariffs", "Afficher ou masquer les tarifs")}
        ${extra("forfaits", "Forfaits", flatRates.length, flatRates.length ? flatRatesHtml(flatRates, esc) : hint("Vos prix fixes : aéroports, gares, trajets fréquents."), "flatRates", "Modifier les forfaits")}
        ${block("avis", "Avis des clients", hasReviews, `${p.rating ? `<p class="vtc-score"><strong>${score}</strong> sur 5 · ${p.rating.count} avis</p><p class="vtc-muted">Notes données par des clients après leur course.</p>` : edit ? hint("Les notes de vos clients s'afficheront ici après leurs courses.") : ""}${reviewsHtml(reviews, esc, date, content)}${hidden}${googleButton}`, supportsReviews() ? "reviews" : "", "Lien des avis Google")}
        ${extra("photos", "Photos", gallery.length, gallery.length ? galleryHtml(gallery, p.name, esc) : hint("Ajoutez jusqu'à 12 photos : véhicules, intérieurs, événements."), "gallery", "Modifier les photos")}
        ${posts.length || edit ? `<section class="vtc-posts" id="actualites">
          <div class="vtc-posts-head"><h2>Actualités</h2>${edit ? `<button class="vtc-inline-btn" type="button" data-edit="new-post">+ Publier</button>` : ""}</div>
          ${posts.map((post) => `<article class="vtc-card vtc-post">${edit ? `<div class="vtc-row-actions vtc-post-tools"><button type="button" data-edit="post" data-id="${esc(post.id)}">Modifier</button><button type="button" class="is-danger" data-edit="delete-post" data-id="${esc(post.id)}">Supprimer</button></div>` : ""}<time>${esc(date(post.createdAt))}</time>${post.title ? `<h3>${esc(post.title)}</h3>` : ""}${post.text ? `<p>${esc(post.text)}</p>` : ""}${post.photoUrl ? `<img src="${esc(post.photoUrl)}" alt="" loading="lazy" />` : ""}</article>`).join("") || hint("Aucune actualité : publiez la première.")}
        </section>` : ""}
        ${extra("questions", "Questions fréquentes", faq.length, faq.length ? faqHtml(faq, esc) : hint("Annulation, attente, paiement : répondez une fois pour toutes."), "faq", "Modifier les questions")}
      </div>
      <aside class="vtc-column">
        ${block("services", "Services", p.services?.length, p.services?.length ? `<ul class="vtc-chips">${p.services.map((s) => `<li class="vtc-chip">${esc(SERVICES[s] || s)}</li>`).join("")}</ul>` : hint("Cochez vos services."), "services", "Modifier les services")}
        ${block("zone", "Zone desservie", p.zone, p.zone ? `<p>${esc(p.zone)}</p>` : hint("Ex. : Nice, Monaco, aéroport de Nice Côte d'Azur"), "zone", "Modifier la zone")}
        ${block("horaires", "Horaires", days.length, days.length ? `<dl class="vtc-hours">${days.map(([d, l]) => `<dt>${l}</dt><dd>${esc(hours(p.hours[d]))}</dd>`).join("")}</dl>` : hint("Indiquez vos horaires."), "hours", "Modifier les horaires")}
        ${block("contact", "Contact", true, `${p.phone ? `<p>${tel ? `<a href="tel:${esc(tel)}">${esc(p.phone)}</a>` : esc(p.phone)}</p>` : ""}${p.email ? `<p><a href="mailto:${esc(p.email)}">${esc(p.email)}</a></p>` : ""}${p.address ? `<p class="vtc-muted">${esc(p.address)}</p>` : ""}<p><a href="${reserve}">Réserver en ligne</a></p>${edit && !p.phone && !p.email ? hint("Choisissez ce qui s'affiche.") : ""}`, "contact", "Choisir les coordonnées affichées")}
      </aside>
    </div>
    ${p.legal ? legalHtml(p.legal, esc, pencil(content ? "legal" : "", "Modifier les mentions, le médiateur et les conditions")) : ""}
    <footer class="vtc-footer">Page propulsée par <a href="${SITE}">Poksol</a></footer>`;
  renderBar();
}

function renderBar() {
  if (!state.admin) { bar.innerHTML = ""; return; }
  const hidden = state.page.hidden;
  const items = checklist();
  const missing = items.filter(([, , done]) => !done);
  const percent = Math.round(((items.length - missing.length) / items.length) * 100);
  bar.innerHTML = `<div class="vtc-admin-bar"><strong>${hidden ? "Votre page est désactivée : vous seul la voyez." : "Votre page est en ligne."}</strong>
      ${state.editing ? `<button type="button" data-bar="view">Voir comme un visiteur</button>` : `<button type="button" class="is-primary" data-bar="edit">Modifier la page</button>`}
      <button type="button" data-bar="toggle">${hidden ? "Mettre en ligne" : "Désactiver"}</button><a href="${SITE}vtc-dashboard.html">Dashboard</a></div>
    ${missing.length ? `<div class="vtc-todo"><span>Page complète à <strong>${percent} %</strong>. À faire :</span>${missing.map(([what, label]) => `<button type="button" data-todo="${what}">${esc(label)}</button>`).join("")}</div>` : ""}`;
}

/* ---- les messages, sans fenêtre du navigateur */
function toast(text) {
  document.querySelector("[data-vtc-toast]")?.remove();
  if (!text) return;
  const el = Object.assign(document.createElement("div"), { className: "vtc-toast", textContent: text });
  el.dataset.vtcToast = "";
  el.setAttribute("role", "alert");
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 6000);
}

/* ---- les éditeurs en place */
function editor(section, bodyHtml, onSave) {
  // les crayons du bloc disparaissent le temps de l'édition (leur display CSS l'emporterait sur `hidden`)
  section.querySelectorAll(".vtc-pencil, [data-edit]").forEach((b) => (b.style.display = "none"));
  const form = document.createElement("form");
  form.className = "vtc-editor";
  form.innerHTML = `${bodyHtml}<div class="vtc-form-actions"><button class="vtc-reserve" type="submit">Enregistrer</button><button type="button" class="vtc-inline-btn" data-cancel>Annuler</button></div><div data-msg role="status"></div>`;
  section.appendChild(form);
  form.querySelector("[data-cancel]").onclick = () => render();
  form.onsubmit = async (e) => {
    e.preventDefault();
    form.querySelector("[data-msg]").innerHTML = `<p class="vtc-note">Enregistrement…</p>`;
    try { await onSave(form); await refresh(); } catch (error) { form.querySelector("[data-msg]").innerHTML = `<p class="vtc-error">${esc(error.message)}</p>`; }
  };
  form.querySelector("input, textarea, select")?.focus();
  return form;
}
const setPage = (page) => act({ action: "setPublicPage", page });
/* ---- les photos : choisies sur l'appareil, redimensionnées dans le navigateur (1600 px au plus, JPEG), puis envoyées à la fonction qui les
   range dans le Storage de la société */
const pickFiles = (multiple) => new Promise((resolve) => {
  const input = Object.assign(document.createElement("input"), { type: "file", accept: "image/*", multiple });
  input.onchange = () => resolve([...input.files]);
  input.click();
});
const uploadCanvas = (canvas, kind) => act({ action: "uploadImage", kind, contentType: "image/jpeg", data: canvas.toDataURL("image/jpeg", 0.85).split(",")[1] });
async function uploadFile(kind, file) {
  const bitmap = await createImageBitmap(file).catch(() => { throw new Error("Cette image n'est pas lisible : choisissez une photo JPEG ou PNG."); });
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = Object.assign(document.createElement("canvas"), { width: Math.round(bitmap.width * scale), height: Math.round(bitmap.height * scale) });
  canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return uploadCanvas(canvas, kind);
}
async function pickImage(kind) {
  const [file] = await pickFiles(false);
  if (!file) return null;
  toast("Envoi de la photo…");
  const image = await uploadFile(kind, file);
  toast("");
  return image;
}

/* Les horaires : pour chaque jour un choix, et deux heures quand la société est ouverte. */
function hoursFields(saved) {
  return DAYS.map(([d, label]) => {
    const value = saved[d] || "";
    const mode = value.includes("-") ? "open" : value;
    const [from, to] = mode === "open" ? value.split("-") : ["08:00", "20:00"];
    return `<fieldset class="vtc-day" data-day="${d}"><legend>${label}</legend>
      <select name="${d}" aria-label="${label}">${[["", "Non précisé"], ["open", "Ouvert"], ["24h", "24 h / 24"], ["closed", "Fermé"]].map(([v, t]) => `<option value="${v}" ${mode === v ? "selected" : ""}>${t}</option>`).join("")}</select>
      <span class="vtc-times" ${mode === "open" ? "" : "hidden"}><input type="time" name="${d}_from" value="${esc(from)}" aria-label="${label}, début" /> à <input type="time" name="${d}_to" value="${esc(to)}" aria-label="${label}, fin" /></span></fieldset>`;
  }).join("") + `<button type="button" class="vtc-inline-btn" data-copy-monday>Copier le lundi sur tous les jours</button>`;
}
function hoursValue(form) {
  return Object.fromEntries(DAYS.map(([d, label]) => {
    const mode = form[d].value;
    if (mode !== "open") return [d, mode];
    const from = form[`${d}_from`].value, to = form[`${d}_to`].value;
    if (!from || !to) throw new Error(`Indiquez l'heure de début et de fin du ${label.toLowerCase()}.`);
    return [d, `${from}-${to}`];
  }));
}
/* Un champ texte, avec la proposition de départ à portée de bouton. */
function textEditor(section, field, label, current, suggestion) {
  const input = field === "description" ? `<textarea name="v" maxlength="2000">${esc(current)}</textarea>` : `<input name="v" maxlength="120" value="${esc(current)}" />`;
  const form = editor(section, `<label>${label}${input}</label><button type="button" class="vtc-inline-btn" data-suggest>Proposer un texte</button>`, (f) => setPage({ [field]: f.v.value }));
  form.querySelector("[data-suggest]").onclick = () => { if (!form.v.value.trim() || confirm("Remplacer votre texte par la proposition ?")) form.v.value = suggestion; };
}

const EDIT = {
  cover: () => coverEditor({ main, editor, setPage, pickFiles, uploadCanvas, refresh, toast, colors: palette(state.page.brand), current: state.admin.page.coverUrl }),
  headline: (el) => textEditor(el.closest(".vtc-title"), "headline", "Accroche (une ligne)", state.admin.page.headline, SUGGESTED.headline),
  description: (el) => textEditor(el.closest(".vtc-card"), "description", "Présentation", state.admin.page.description, SUGGESTED.description(state.page.name)),
  zone: (el) => editor(el.closest(".vtc-card"), `<label>Zone desservie<input name="v" maxlength="200" value="${esc(state.admin.page.zone)}" placeholder="Nice, Monaco, aéroport de Nice Côte d'Azur" /></label>`, (f) => setPage({ zone: f.v.value })),
  services: (el) => editor(el.closest(".vtc-card"), Object.entries(SERVICES).map(([k, v]) => `<label class="vtc-check"><input type="checkbox" name="s" value="${k}" ${state.admin.page.services.includes(k) ? "checked" : ""} /> ${v}</label>`).join(""), (f) => setPage({ services: [...f.querySelectorAll('[name="s"]:checked')].map((i) => i.value) })),
  hours: (el) => {
    const form = editor(el.closest(".vtc-card"), hoursFields(state.admin.page.hours || {}), (f) => setPage({ hours: hoursValue(f) }));
    const showTimes = (day) => { day.querySelector(".vtc-times").hidden = day.querySelector("select").value !== "open"; };
    form.addEventListener("change", (e) => { if (e.target.tagName === "SELECT") showTimes(e.target.closest("[data-day]")); });
    form.querySelector("[data-copy-monday]").onclick = () => DAYS.slice(1).forEach(([d]) => {
      ["", "_from", "_to"].forEach((part) => { form[`${d}${part}`].value = form[`mon${part}`].value; });
      showTimes(form[d].closest("[data-day]"));
    });
  },
  contact: (el) => editor(el.closest(".vtc-card"), `<label class="vtc-check"><input type="checkbox" name="phone" ${state.admin.page.showPhone ? "checked" : ""} /> Afficher le téléphone de la société</label>${supportsReviews() ? `<label class="vtc-check"><input type="checkbox" name="whatsapp" ${state.admin.page.showWhatsapp ? "checked" : ""} /> Bouton WhatsApp sur ce numéro</label>` : ""}<label class="vtc-check"><input type="checkbox" name="email" ${state.admin.page.showEmail ? "checked" : ""} /> Afficher l'adresse e-mail</label><p class="vtc-note">Le numéro, l'e-mail et l'adresse viennent de votre fiche société ; les visiteurs peuvent toujours réserver par le formulaire.</p>`, (f) => setPage({ showPhone: f.phone.checked, showEmail: f.email.checked, ...(f.whatsapp ? { showWhatsapp: f.whatsapp.checked } : {}) })),
  reviews: (el) => editor(el.closest(".vtc-card"), `<label>Lien de vos avis Google<input name="v" type="url" maxlength="500" value="${esc(state.admin.page.googleReviewUrl)}" placeholder="https://g.page/r/…/review" /></label><p class="vtc-note">Où le trouver : ouvrez votre fiche d'établissement Google, « Lire les avis », puis « Obtenir plus d'avis », et copiez le lien. Laissez vide pour retirer le bouton.</p>`, (f) => setPage({ googleReviewUrl: f.v.value.trim() })),
  "new-post": (el) => postEditor(el.closest(".vtc-posts"), null),
  post: (el) => postEditor(el.closest(".vtc-post"), state.admin.posts.find((p) => p.id === el.dataset.id)),
  "delete-post": async (el) => { if (confirm("Supprimer cette actualité ?")) { await act({ action: "deletePost", postId: el.dataset.id }); await refresh(); } },
};
function postEditor(section, post) {
  let photoUrl = post?.photoUrl || "";
  const preview = () => (photoUrl ? `<img src="${esc(photoUrl)}" alt="" class="vtc-photo-preview" />` : "");
  const form = editor(section, `<label>Titre<input name="title" maxlength="120" value="${esc(post?.title || "")}" /></label><label>Texte<textarea name="text" maxlength="3000">${esc(post?.text || "")}</textarea></label><div class="vtc-row-actions"><button type="button" class="vtc-inline-btn" data-photo>${photoUrl ? "Changer la photo" : "Ajouter une photo"}</button>${photoUrl ? `<button type="button" class="vtc-inline-btn" data-nophoto>Retirer la photo</button>` : ""}</div><div data-photo-preview>${preview()}</div>`, async (f) => {
    const body = { title: f.title.value, text: f.text.value, photoUrl };
    await act(post ? { action: "updatePost", postId: post.id, post: body } : { action: "addPost", post: body });
  });
  form.querySelector("[data-photo]").onclick = async () => { try { const img = await pickImage("post"); if (img) { photoUrl = img.url; form.querySelector("[data-photo-preview]").innerHTML = preview(); } } catch (error) { toast(error.message); } };
  form.querySelector("[data-nophoto]")?.addEventListener("click", () => { photoUrl = ""; form.querySelector("[data-photo-preview]").innerHTML = ""; });
}
/* les éditeurs des blocs de vtc/blocks.js ; « review » masque ou affiche un commentaire */
Object.assign(EDIT, contentEditors({ esc, editor, setPage, pickFiles, uploadFile, act, refresh: () => refresh(), toast, page: () => state.admin.page }));
main.addEventListener("click", async (e) => {
  const btn = e.target.closest("[data-edit]");
  if (!btn || !state.admin) return;
  e.preventDefault();
  try { await EDIT[btn.dataset.edit]?.(btn); } catch (error) { toast(error.message); }
});
bar.addEventListener("click", async (e) => {
  const todo = e.target.closest("[data-todo]");
  if (todo) {
    /* la liste « à faire » ouvre le bloc concerné, en modification */
    state.editing = true;
    render();
    const target = main.querySelector(`[data-edit="${todo.dataset.todo}"]`);
    target?.scrollIntoView({ block: "center" });
    target?.click();
    return;
  }
  const b = e.target.closest("[data-bar]");
  if (!b) return;
  if (b.dataset.bar === "edit") { state.editing = true; render(); }
  if (b.dataset.bar === "view") { state.editing = false; render(); }
  if (b.dataset.bar === "toggle") { try { await setPage({ enabled: Boolean(state.page.hidden) }); await refresh(); } catch (error) { toast(error.message); } }
});

async function refresh() {
  state.admin = await loadAdmin();
  state.page = state.admin ? adminAsPublic(state.admin) : await loadPublic();
  if (state.admin && !state.page.hidden) {
    /* l'administrateur voit la vraie page publique (coordonnées réelles), avec ses outils */
    const pub = await loadPublic();
    if (pub) state.page = { ...pub, hidden: false };
  }
  render();
}
const started = (user) => (async () => {
  state.user = user;
  try { await refresh(); } catch (error) { paint(); main.innerHTML = `<p class="vtc-empty">${esc(error.message)}</p>`; }
  /* un lien « se connecter » discret pour l'administrateur qui arrive sur sa page sans être connecté */
  if (!user && state.page) main.insertAdjacentHTML("beforeend", `<p class="vtc-empty vtc-login"><small>${elsewhere ? `<a href="${SITE}vtc/?s=${encodeURIComponent(slug)}">Vous êtes cette société ? Modifiez la page sur poksol.com.</a>` : `<a href="#" data-admin-login>Vous êtes cette société ? Connectez-vous pour modifier la page.</a>`}</small></p>`);
})();
if (window.__vtcPreviewUser) started(window.__vtcPreviewUser); else if (elsewhere) started(null); else onAuthStateChanged(auth, started);
main.addEventListener("click", (e) => { if (e.target.closest("[data-admin-login]")) { e.preventDefault(); signInWithPopup(auth, new GoogleAuthProvider()).catch((error) => toast(error.message)); } });
