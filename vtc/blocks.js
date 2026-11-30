/* Les blocs de la page publique d'une société VTC qui vont au-delà de ses textes : véhicules, tarifs, forfaits, commentaires, photos,
   questions fréquentes et mentions légales, avec leurs éditeurs, et le cadrage de la photo de couverture. vtc/page.js les assemble. */

const money = (n) => new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(n);
const plural = (n, word) => `${n} ${word}${n > 1 ? "s" : ""}`;
/* un texte à compléter porte des crochets : il n'est pas publié ainsi */
const unfinished = (text) => /\[[^\]]*\]/.test(text || "");
const QUESTIONS = [
  { q: "Puis-je annuler ma réservation ?", a: "Oui, sans frais jusqu'à [délai] avant la prise en charge. Passé ce délai, [montant ou conditions]." },
  { q: "Que se passe-t-il si mon vol ou mon train a du retard ?", a: "Indiquez le numéro à la réservation. Votre chauffeur attend [durée] sans supplément après l'arrivée." },
  { q: "Comment puis-je payer ?", a: "Nous acceptons [moyens de paiement acceptés]." },
  { q: "Combien de temps à l'avance faut-il réserver ?", a: "Nous conseillons de réserver au moins [délai] à l'avance." },
  { q: "Proposez-vous un siège enfant ?", a: "[Équipements disponibles et leur prix éventuel]." },
];
const TERMS = `Réservation : toute course est confirmée par la société après vérification. Le prix est indiqué avant la course.

Annulation : [délai d'annulation sans frais, puis montant retenu].

Attente et retards : [durée d'attente comprise, en ville et à l'arrivée d'un vol ou d'un train].

Paiement : [moyens de paiement acceptés, acompte éventuel].

Réclamations : écrivez-nous à l'adresse indiquée dans les mentions légales. Sans réponse satisfaisante, vous pouvez saisir le médiateur de la consommation indiqué sur cette page.`;

/* Ce que ces blocs ajoutent à la liste « à faire ». */
export const contentChecklist = (page) => [
  ["vehicles", "véhicules", page.vehicles?.length],
  ["faq", "questions fréquentes", page.faq?.length],
  ["legal", "mentions, médiateur et conditions", page.publicationDirector && page.mediatorName && page.terms],
];

export const vehiclesHtml = (vehicles, esc) => `<ul class="vtc-vehicles">${vehicles.map((v) => `<li>${v.photoUrl ? `<img src="${esc(v.photoUrl)}" alt="${esc(v.name)}" loading="lazy" />` : ""}<h3>${esc(v.name)}</h3><p class="vtc-muted">${[v.seats ? plural(v.seats, "passager") : "", v.luggage !== null && v.luggage !== undefined ? plural(v.luggage, "bagage") : ""].filter(Boolean).join(" · ")}</p></li>`).join("")}</ul>`;

export function tariffsHtml(t) {
  const rows = [["Course à partir de", t.minimum], ["Prise en charge", t.pickup], ["Par kilomètre", t.km], ["Par minute", t.minute], ["Mise à disposition, l'heure", t.hourly]].filter(([, v]) => v !== null && v !== undefined);
  return `<dl class="vtc-prices">${rows.map(([l, v]) => `<div><dt>${l}</dt><dd>${money(v)}</dd></div>`).join("")}</dl>
    <p class="vtc-muted">Prix TTC (TVA ${t.vatRate.toLocaleString("fr-FR")} %) donnés à titre indicatif, péages en plus.${t.hourly && t.minHours ? ` Mise à disposition : ${t.minHours.toLocaleString("fr-FR")} h au minimum.` : ""} Le prix de votre course est confirmé à la réservation.</p>`;
}

export const flatRatesHtml = (rates, esc) => `<dl class="vtc-prices is-list">${rates.map((r) => `<div><dt>${esc(r.label)}</dt><dd>${money(r.price)}</dd></div>`).join("")}</dl><p class="vtc-muted">Prix TTC.</p>`;

/* Les commentaires dont les auteurs ont accepté la publication. L'administrateur les voit tous, avec le bouton qui les masque. */
export const reviewsHtml = (reviews, esc, date, admin) => (reviews.length ? `<ul class="vtc-reviews">${reviews.map((r) => `<li class="${r.hidden ? "is-hidden" : ""}"><p><span class="vtc-stars" role="img" aria-label="${r.stars} sur 5">${"★".repeat(r.stars)}${"☆".repeat(5 - r.stars)}</span> <strong>${esc(r.name || "Client")}</strong> <span class="vtc-muted">${esc(date(r.at))}</span></p><p>${esc(r.comment)}</p>${admin ? `<button type="button" class="vtc-inline-btn" data-edit="review" data-id="${esc(r.id)}" data-hidden="${r.hidden ? 1 : 0}">${r.hidden ? "Afficher sur la page" : "Masquer de la page"}</button>` : ""}</li>`).join("")}</ul>` : "");

export const galleryHtml = (photos, name, esc) => `<ul class="vtc-gallery">${photos.map((url, i) => `<li><a href="${esc(url)}" target="_blank" rel="noopener"><img src="${esc(url)}" alt="${esc(name)}, photo ${i + 1}" loading="lazy" /></a></li>`).join("")}</ul>`;

export const faqHtml = (faq, esc) => faq.map((f) => `<details class="vtc-faq"><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join("");

/* Les mentions légales, le médiateur et les conditions : repliés en bas de page. */
export function legalHtml(legal, esc, pencil) {
  const rows = [["Raison sociale", legal.legalName], ["Forme", legal.legalForm], ["Capital", legal.shareCapital], ["Siège", legal.address], ["SIRET", legal.siret], ["RCS", legal.rcsCity], ["Registre des VTC", legal.revtcNumber], ["N° de TVA", legal.vatNumber], ["E-mail", legal.email], ["Téléphone", legal.phone], ["Directeur de la publication", legal.publicationDirector], ["Hébergement de la page", "GitHub Pages (GitHub, Inc.), pour la plateforme Poksol (contact@poksol.com)"]].filter(([, v]) => v);
  const m = legal.mediator;
  return `<section class="vtc-card vtc-legal" id="mentions">${pencil}
    <details><summary>Mentions légales</summary><dl>${rows.map(([l, v]) => `<div><dt>${l}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl></details>
    ${m ? `<details><summary>Médiateur de la consommation</summary><p>${esc(m.name)}${m.address ? `\n${esc(m.address)}` : ""}</p>${m.url ? `<p><a href="${esc(m.url)}" target="_blank" rel="noopener noreferrer">${esc(m.url)}</a></p>` : ""}</details>` : ""}
    ${legal.terms ? `<details><summary>Conditions de vente</summary><p>${esc(legal.terms)}</p></details>` : ""}
  </section>`;
}

/* Les éditeurs de ces blocs. `tools` : ce que page.js prête (le cadre d'édition, l'envoi à la fonction, les photos, les messages). */
export function contentEditors({ esc, editor, setPage, pickFiles, uploadFile, act, refresh, toast, page }) {
  const thumb = (url) => (url ? `<img src="${esc(url)}" alt="" class="vtc-photo-preview" />` : "");
  /* une liste de lignes à remplir : ajouter, retirer, avec au besoin une photo et des propositions */
  function listEditor(section, { key, fields, max, photo, suggestions, check }) {
    const row = (item = {}) => `<fieldset class="vtc-row" data-row>${fields.map(([name, label, attrs]) => `<label>${label}${attrs === "textarea" ? `<textarea data-f="${name}" maxlength="1000">${esc(item[name] ?? "")}</textarea>` : `<input data-f="${name}" ${attrs} value="${esc(item[name] ?? "")}" />`}</label>`).join("")}
      ${photo ? `<div data-photo-preview>${thumb(item.photoUrl)}</div><input type="hidden" data-f="photoUrl" value="${esc(item.photoUrl || "")}" /><button type="button" class="vtc-inline-btn" data-row-photo>${item.photoUrl ? "Changer la photo" : "Ajouter une photo"}</button>` : ""}
      <button type="button" class="vtc-inline-btn" data-row-remove>Retirer cette ligne</button></fieldset>`;
    const saved = page()[key] || [];
    const form = editor(section, `<div data-rows>${(saved.length ? saved : [{}]).map(row).join("")}</div><div class="vtc-row-actions"><button type="button" class="vtc-inline-btn" data-row-add>+ Ajouter</button>${suggestions ? `<button type="button" class="vtc-inline-btn" data-row-suggest>Ajouter les questions courantes</button>` : ""}</div>`, (f) => {
      const rows = [...f.querySelectorAll("[data-row]")].map((el) => Object.fromEntries([...el.querySelectorAll("[data-f]")].map((i) => [i.dataset.f, i.value.trim()]))).filter((r) => Object.values(r).some(Boolean));
      check?.(rows);
      return setPage({ [key]: rows });
    });
    const rows = form.querySelector("[data-rows]");
    const add = (item) => {
      if (rows.children.length >= max) { toast(`${max} lignes au plus.`); return; }
      rows.insertAdjacentHTML("beforeend", row(item));
    };
    form.addEventListener("click", async (e) => {
      if (e.target.closest("[data-row-add]")) add();
      if (e.target.closest("[data-row-remove]")) e.target.closest("[data-row]").remove();
      if (e.target.closest("[data-row-suggest]")) {
        /* les lignes vides laissent la place, les questions déjà là ne sont pas répétées */
        rows.querySelectorAll("[data-row]").forEach((el) => { if (![...el.querySelectorAll("[data-f]")].some((i) => i.value.trim())) el.remove(); });
        const asked = new Set([...rows.querySelectorAll('[data-f="q"]')].map((i) => i.value.trim()));
        suggestions.filter((s) => !asked.has(s.q)).forEach(add);
      }
      const photoButton = e.target.closest("[data-row-photo]");
      if (photoButton) {
        const target = photoButton.closest("[data-row]");
        try {
          const [file] = await pickFiles(false);
          if (!file) return;
          toast("Envoi de la photo…");
          const img = await uploadFile("vehicle", file);
          target.querySelector('[data-f="photoUrl"]').value = img.url;
          target.querySelector("[data-photo-preview]").innerHTML = thumb(img.url);
          toast("Photo ajoutée : enregistrez pour la publier.");
        } catch (error) { toast(error.message); }
      }
    });
  }

  return {
    vehicles: (el) => listEditor(el.closest(".vtc-card"), { key: "vehicles", max: 10, photo: true, fields: [["name", "Véhicule", 'maxlength="80" placeholder="Berline, van…"'], ["seats", "Passagers", 'type="number" min="1" max="60"'], ["luggage", "Bagages", 'type="number" min="0" max="60"']] }),
    flatRates: (el) => listEditor(el.closest(".vtc-card"), { key: "flatRates", max: 20, fields: [["label", "Trajet", 'maxlength="120" placeholder="Aéroport – centre-ville"'], ["price", "Prix TTC (€)", 'type="number" min="0.01" step="0.01"']] }),
    faq: (el) => listEditor(el.closest(".vtc-card"), { key: "faq", max: 15, suggestions: QUESTIONS, fields: [["q", "Question", 'maxlength="160"'], ["a", "Réponse", "textarea"]], check: (rows) => { if (rows.some((r) => unfinished(r.a))) throw new Error("Complétez les passages entre crochets avant d'enregistrer."); } }),
    gallery: (el) => {
      const photos = [...(page().gallery || [])];
      const thumbs = () => photos.map((url, i) => `<li>${thumb(url)}<button type="button" class="vtc-inline-btn" data-gallery-remove="${i}">Retirer</button></li>`).join("");
      const form = editor(el.closest(".vtc-card"), `<ul class="vtc-gallery" data-thumbs>${thumbs()}</ul><button type="button" class="vtc-inline-btn" data-gallery-add>Ajouter des photos</button><p class="vtc-note">12 photos au plus. Une photo retirée est effacée.</p>`, () => setPage({ gallery: photos }));
      const draw = () => { form.querySelector("[data-thumbs]").innerHTML = thumbs(); };
      form.addEventListener("click", async (e) => {
        const remove = e.target.closest("[data-gallery-remove]");
        if (remove) { photos.splice(Number(remove.dataset.galleryRemove), 1); draw(); }
        if (!e.target.closest("[data-gallery-add]")) return;
        try {
          const files = (await pickFiles(true)).slice(0, 12 - photos.length);
          for (const [index, file] of files.entries()) {
            toast(`Envoi de la photo ${index + 1} sur ${files.length}…`);
            photos.push((await uploadFile("gallery", file)).url);
            draw();
          }
          toast(files.length ? "Photos ajoutées : enregistrez pour les publier." : "12 photos au plus.");
        } catch (error) { toast(error.message); }
      });
    },
    tariffs: (el) => editor(el.closest(".vtc-card"), `<label class="vtc-check"><input type="checkbox" name="show" ${page().showTariffs ? "checked" : ""} /> Afficher mes tarifs sur la page</label><p class="vtc-note">Les prix viennent de votre tarif par défaut dans l'application, la TVA ajoutée. Ils se modifient dans l'application.</p>`, (f) => setPage({ showTariffs: f.show.checked })),
    legal: (el) => {
      const p = page();
      const form = editor(el.closest(".vtc-card"), `<label>Directeur de la publication<input name="publicationDirector" maxlength="120" value="${esc(p.publicationDirector)}" placeholder="Votre nom" /></label>
        <label>Médiateur de la consommation : nom<input name="mediatorName" maxlength="120" value="${esc(p.mediatorName)}" /></label><label>Adresse du médiateur<input name="mediatorAddress" maxlength="200" value="${esc(p.mediatorAddress)}" /></label><label>Site du médiateur<input name="mediatorUrl" type="url" maxlength="200" value="${esc(p.mediatorUrl)}" placeholder="https://…" /></label>
        <label>Conditions de vente (annulation, attente, paiement)<textarea name="terms" maxlength="5000">${esc(p.terms)}</textarea></label><button type="button" class="vtc-inline-btn" data-model>Proposer un modèle</button>
        <p class="vtc-note">La raison sociale, le SIRET, l'adresse et les autres informations viennent de votre fiche société, dans l'application. Le modèle est un point de départ : faites valider vos conditions par un professionnel.</p>`, (f) => {
        if (unfinished(f.terms.value)) throw new Error("Complétez les passages entre crochets avant d'enregistrer.");
        return setPage({ publicationDirector: f.publicationDirector.value, mediatorName: f.mediatorName.value, mediatorAddress: f.mediatorAddress.value, mediatorUrl: f.mediatorUrl.value.trim(), terms: f.terms.value });
      });
      form.querySelector("[data-model]").onclick = () => { if (!form.terms.value.trim() || confirm("Remplacer votre texte par le modèle ?")) form.terms.value = TERMS; };
    },
    review: async (el) => { await act({ action: "setReviewHidden", ratingId: el.dataset.id, hidden: el.dataset.hidden !== "1" }); await refresh(); },
  };
}

/* ---- la photo de couverture : de l'appareil, de la bibliothèque (une photo et des fonds aux couleurs de la société), puis cadrée */
const WIDTH = 1600, HEIGHT = 600;
const LIBRARY_PHOTO = new URL("../assets/vtc-hero/vtc-hero-poster.jpg", import.meta.url).href;
const PATTERNS = {
  gradient: ["Dégradé", (ctx, accent, bg) => {
    const g = ctx.createLinearGradient(0, 0, WIDTH, HEIGHT);
    g.addColorStop(0, accent); g.addColorStop(1, bg);
    ctx.fillStyle = g; ctx.fillRect(0, 0, WIDTH, HEIGHT);
  }],
  stripes: ["Lignes", (ctx, accent, bg) => {
    ctx.fillStyle = bg; ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.strokeStyle = accent; ctx.lineWidth = 26;
    for (let x = 700; x < WIDTH + HEIGHT; x += 120) { ctx.globalAlpha = Math.min(1, (x - 600) / 1200); ctx.beginPath(); ctx.moveTo(x, -20); ctx.lineTo(x - HEIGHT, HEIGHT + 20); ctx.stroke(); }
    ctx.globalAlpha = 1;
  }],
  rings: ["Cercles", (ctx, accent, bg) => {
    ctx.fillStyle = bg; ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.strokeStyle = accent; ctx.lineWidth = 3;
    for (let r = 60; r < 1100; r += 56) { ctx.globalAlpha = Math.max(0.08, 1 - r / 1100); ctx.beginPath(); ctx.arc(1330, 480, r, 0, Math.PI * 2); ctx.stroke(); }
    ctx.globalAlpha = 1;
  }],
};

export function coverEditor({ main, editor, setPage, pickFiles, uploadCanvas, refresh, toast, colors, current }) {
  main.querySelector(".vtc-cover-editor")?.remove();
  const host = Object.assign(document.createElement("section"), { className: "vtc-card vtc-cover-editor" });
  main.querySelector(".vtc-cover").after(host);
  let bitmap = null;
  const slider = (name, label, min, max, step, value) => `<label>${label}<input type="range" name="${name}" min="${min}" max="${max}" step="${step}" value="${value}" /></label>`;
  const form = editor(host, `<p class="vtc-muted">Choisissez une image, puis cadrez-la.</p>
    <div class="vtc-row-actions"><button type="button" class="vtc-inline-btn" data-cover-file>Depuis mon appareil</button><button type="button" class="vtc-inline-btn" data-cover-photo>Photo : berline de nuit</button>${Object.entries(PATTERNS).map(([key, [label]]) => `<button type="button" class="vtc-inline-btn" data-cover-pattern="${key}">Fond : ${label.toLowerCase()}</button>`).join("")}${current ? `<button type="button" class="vtc-inline-btn" data-cover-remove>Retirer la photo actuelle</button>` : ""}</div>
    <canvas class="vtc-crop" width="${WIDTH}" height="${HEIGHT}" hidden aria-label="Aperçu de la couverture"></canvas>
    <div class="vtc-crop-tools" hidden>${slider("zoom", "Zoom", 1, 3, 0.05, 1)}${slider("posx", "Gauche – droite", 0, 100, 1, 50)}${slider("posy", "Haut – bas", 0, 100, 1, 50)}</div>`, async () => {
    if (!bitmap) throw new Error("Choisissez d'abord une image.");
    const img = await uploadCanvas(form.querySelector("canvas"), "cover");
    await setPage({ coverUrl: img.url });
  });
  const canvas = form.querySelector("canvas");
  const draw = () => {
    const scale = Math.max(WIDTH / bitmap.width, HEIGHT / bitmap.height) * Number(form.zoom.value);
    const w = bitmap.width * scale, h = bitmap.height * scale;
    canvas.getContext("2d").drawImage(bitmap, ((WIDTH - w) * form.posx.value) / 100, ((HEIGHT - h) * form.posy.value) / 100, w, h);
  };
  const use = (next) => {
    bitmap = next;
    canvas.hidden = false;
    form.querySelector(".vtc-crop-tools").hidden = false;
    draw();
  };
  form.addEventListener("input", () => { if (bitmap) draw(); });
  form.addEventListener("click", async (e) => {
    try {
      if (e.target.closest("[data-cover-file]")) {
        const [file] = await pickFiles(false);
        if (file) use(await createImageBitmap(file).catch(() => { throw new Error("Cette image n'est pas lisible : choisissez une photo JPEG ou PNG."); }));
      }
      if (e.target.closest("[data-cover-photo]")) use(await createImageBitmap(await (await fetch(LIBRARY_PHOTO)).blob()));
      const pattern = e.target.closest("[data-cover-pattern]");
      if (pattern) {
        const drawing = Object.assign(document.createElement("canvas"), { width: WIDTH, height: HEIGHT });
        PATTERNS[pattern.dataset.coverPattern][1](drawing.getContext("2d"), colors.accent, colors.bg);
        use(await createImageBitmap(drawing));
      }
      if (e.target.closest("[data-cover-remove]")) { await setPage({ coverUrl: "" }); await refresh(); }
    } catch (error) { toast(error.message); }
  });
  host.scrollIntoView({ block: "nearest" });
}
