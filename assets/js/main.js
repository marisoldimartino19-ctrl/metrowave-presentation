/* =========================================================
   METROWAVE — interazioni
   Presentazione a slide: ogni [data-section] è una schermata.
   Navigazione: frecce tastiera, pulsanti, indice, swipe — mai
   lo scroll di pagina (ogni slide scorre solo al proprio interno).
   ========================================================= */
(() => {
  const STATIONS = window.METROWAVE_STATIONS;
  const PRIMARY = window.METROWAVE_PRIMARY;
  const PAIRINGS = window.METROWAVE_PAIRINGS;
  const NIGHT = "#000000";

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const pad = (n) => String(n).padStart(2, "0");

  // Colore del testo leggibile su un fondo: tra nero e bianco, quello con il
  // rapporto di contrasto WCAG più alto
  const luminance = (hex) => {
    const [r, g, b] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contrast = (a, b) => {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
  };
  const ink = (hex) => (contrast(hex, NIGHT) >= contrast(hex, "#FFFFFF") ? NIGHT : "#FFFFFF");

  // Colore del simbolo sui fondi scuri (card): il colore della stazione,
  // schiarito verso il bianco solo se non raggiunge 3:1 di contrasto
  const ABYSS = "#0A0F2E";
  const mixWhite = (hex, t) =>
    "#" + [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - t) + 255 * t).toString(16).padStart(2, "0")).join("");
  const symbolColor = (hex) => {
    let t = 0;
    while (Math.min(contrast(mixWhite(hex, t), NIGHT), contrast(mixWhite(hex, t), ABYSS)) < 3) t += 0.01;
    return mixWhite(hex, t);
  };

  // Simbolo della stazione, oppure lo spazio predisposto se non c'è ancora
  // (SVG inline da symbols.js: eredita il colore con currentColor, così in hover segue --ink)
  const SYMBOLS = window.METROWAVE_SYMBOLS || {};
  const symbolSlot = (s, cls = "") =>
    s.symbol && SYMBOLS[s.symbol]
      ? `<span class="symbol ${cls}" style="--sym:${symbolColor(s.color)}">${SYMBOLS[s.symbol]}</span>`
      : `<span class="symbol-slot ${cls}" aria-label="Spazio per il simbolo di ${s.name}"><span>Simbolo<br/>${s.num}</span></span>`;

  // Simbolo usato come geometria di sfondo (monocromo, bassa opacità: il
  // colore lo decide il CSS del contenitore, non symbolColor — qui non deve
  // garantire contrasto, deve restare uno sfondo)
  const bgSymbol = (stationId) => {
    const s = STATIONS.find((st) => st.id === stationId);
    return s && SYMBOLS[s.symbol] ? `<span class="symbol">${SYMBOLS[s.symbol]}</span>` : "";
  };

  /* ---------- COVER: campo di simboli originali dietro METRO/WAVE ----------
     Tre forme diverse (cerchio, nodo, quadrato annidato), nessuna in
     particolare: la cover è dell'intero festival, non di una stazione. */
  function initHeroField() {
    const field = $("#hero-field");
    if (!field) return;
    field.innerHTML = ["piscinola", "rione-alto", "centro-direzionale"].map(bgSymbol).join("");
  }

  /* ---------- COVER: titolo a onda ---------- */
  function initHero() {
    const title = $("#hero-title");
    $$("[data-split]", title).forEach((word, w) => {
      const chars = word.textContent.trim(); // il testo reale resta nel markup: se lo script non parte, la cover è comunque completa
      word.innerHTML = [...chars]
        .map((ch, i) => `<span class="hero-letter" style="--i:${i + w * 5}">${ch}</span>`)
        .join("");
    });

    const letters = $$(".hero-letter", title);
    const hero = $("#hero");
    let idleTimer;

    hero.addEventListener("pointermove", (e) => {
      title.classList.remove("hero-idle");
      letters.forEach((l) => {
        const r = l.getBoundingClientRect();
        const dx = e.clientX - (r.left + r.width / 2);
        const dy = e.clientY - (r.top + r.height / 2);
        const f = Math.max(0, 1 - Math.hypot(dx, dy * 0.6) / 420);
        l.style.setProperty("--f", f.toFixed(3));
        l.classList.toggle("is-hot", f > 0.55);
      });
      clearTimeout(idleTimer);
      idleTimer = setTimeout(resetLetters, 1800);
    });
    hero.addEventListener("pointerleave", resetLetters);

    function resetLetters() {
      letters.forEach((l) => { l.style.setProperty("--f", 0); l.classList.remove("is-hot"); });
      title.classList.add("hero-idle");
    }

    // Mini linea con i colori delle 20 stazioni
    $("#hero-line").innerHTML = STATIONS.map(
      (s) => `<button type="button" title="${s.num} ${s.name} · ${s.genre}" class="block w-2.5 h-2.5 md:w-3.5 md:h-3.5 rounded-full ring-2 ring-night hover:scale-150 transition-transform" style="background:${s.color}"></button>`
    ).join("");

    const clock = $("#clock");
    const tick = () => {
      clock.textContent = new Date().toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Rome" });
    };
    tick();
    setInterval(tick, 10_000);
  }

  /* ---------- MARQUEE generi ---------- */
  function initMarquee() {
    const items = STATIONS.map(
      (s) => `<span class="inline-flex items-center gap-4 px-4">${s.genre}<span class="inline-block w-4 h-4 md:w-5 md:h-5 border-2 border-night" style="background:${s.color}"></span></span>`
    ).join("");
    $("#marquee-genres").innerHTML = `<div class="marquee__track">${items}${items}</div>`;
  }

  /* ---------- 04 · STAZIONI (griglia 5x2, ogni cella alla stessa posizione) ----------
     Ogni card resta nella sua cella fissa — lettura rigorosamente numerica
     grazie al semplice ordine del DOM (01→10, poi 11→20), nessuna consultazione
     compromessa. Dentro quella stessa griglia, una stazione per riga (quelle col
     simbolo più riconoscibile a colpo d'occhio) ha il simbolo scalato più grande:
     non venti card tutte identiche, ma nemmeno una gerarchia che nasconde le altre. */
  const FEATURED_STATIONS = new Set(["03", "09", "16", "20"]);
  const stationCard = (s) => {
    const style = `--c:${s.color};--ink:${ink(s.color)}`;
    const featured = FEATURED_STATIONS.has(s.num) ? " station-card--feature" : "";
    return `
      <button type="button" class="station-card station-card--grid${featured} reveal text-left bg-night flex flex-col" style="${style}">
        <div class="flex justify-between items-baseline gap-3">
          <span class="font-display leading-none station-card--num">${s.num}</span>
          <span class="t-label opacity-60">L1</span>
        </div>
        <div class="flex-1 flex items-center justify-center min-h-0">
          ${symbolSlot(s, "station-card--symbol")}
        </div>
        <div class="mt-auto">
          <h3 class="font-display uppercase leading-[0.95] station-card--name">${s.name}</h3>
          <p class="t-label mt-1 leading-relaxed">${s.genre}</p>
        </div>
      </button>`;
  };

  function initStationsGrid() {
    $("#stations-grid").innerHTML = STATIONS.slice(0, 10).map(stationCard).join("");
    const gridB = $("#stations-grid-2");
    if (gridB) gridB.innerHTML = STATIONS.slice(10, 20).map(stationCard).join("");
  }

  /* ---------- 03 · PALETTE (spettro continuo, non un elenco di swatch) ----------
     Le 20 stazioni diventano un'unica fascia continua, in ordine di linea:
     il colore del genere riempie quasi tutta la cella, una striscia sottile
     in basso porta il colore di abbinamento (nero/bianco/verde) — due
     informazioni in un solo oggetto visivo, leggibile a colpo d'occhio
     invece che in tre griglie separate. */
  function initPalette() {
    $("#palette-primary").innerHTML = PRIMARY.map(
      (p) => `
      <button type="button" data-copy="${p.hex}" class="palette-primary-tile flex-1 flex flex-col justify-between text-left" style="background:${p.hex};color:${ink(p.hex)}" title="${p.name} · ${p.hex}">
        <span class="t-label opacity-70">Primario</span>
        <span>
          <span class="block font-display uppercase palette-primary-tile__name">${p.name}</span>
          <span class="block font-mono palette-primary-tile__hex opacity-80">${p.hex}</span>
        </span>
      </button>`
    ).join("");

    $("#palette-spectrum").innerHTML = STATIONS.map((s) => {
      const p = PAIRINGS[s.pairing];
      return `
      <button type="button" data-copy="${s.color}" class="palette-band flex flex-col text-left" title="${s.num} · ${s.name} — ${s.genre}">
        <span class="palette-band__fill" style="background:${s.color};color:${ink(s.color)}">
          <span class="font-mono palette-band__num">${s.num}</span>
          <span class="font-display uppercase palette-band__name">${s.name}</span>
          <span class="font-mono palette-band__hex">${s.color}</span>
        </span>
        <span class="palette-band__pair" style="background:${p.hex}"></span>
      </button>`;
    }).join("");

    // Clic su un colore: copia l'HEX negli appunti
    document.addEventListener("click", (e) => {
      const el = e.target.closest("[data-copy]");
      if (!el) return;
      const hex = el.dataset.copy;
      navigator.clipboard?.writeText(hex).then(() => toast(`${hex} copiato`), () => toast(hex));
    });
  }

  let toastTimer;
  function toast(msg) {
    const t = $("#toast");
    t.textContent = msg;
    t.classList.add("is-on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("is-on"), 1600);
  }

  /* ---------- 08 · USER FLOW — prototipo reale Spotify × MetroWave, in un
     iframe su assets invariati (spotify-experience/). L'iframe ha una
     dimensione nativa fissa, sempre oltre la soglia di 820px alla quale il
     prototipo passerebbe al proprio layout mobile a schermo pieno: così resta
     sempre nel suo layout "desktop" con il bezel del telefono, e lo adattiamo
     noi allo spazio disponibile scalandolo per intero (mai ritagliato, mai
     deformato: niente crop, scala uniforme su entrambi gli assi). */
  const SE_NATIVE_W = 824, SE_NATIVE_H = 1004;
  const SE_SRC = "spotify-experience/";

  // Anteprima nella slide: solo il telefono. Nel layout nativo 824×1004 il
  // prototipo mette il telefono (440×956 + anello di 12px) al centro con 24px
  // di margine: ritagliamo quel riquadro e rendiamo trasparente il resto.
  const SE_CROP = { x: 180, y: 12, w: 464, h: 980 };

  function seSizeFrame(frameEl, iframeEl, crop) {
    if (!frameEl || !iframeEl) return;
    const w = frameEl.getBoundingClientRect().width;
    if (!w) return;
    iframeEl.style.width = `${SE_NATIVE_W}px`;
    iframeEl.style.height = `${SE_NATIVE_H}px`;
    iframeEl.style.transform = crop
      ? `scale(${w / crop.w}) translate(${-crop.x}px, ${-crop.y}px)`
      : `scale(${w / SE_NATIVE_W})`;
  }
  // Nell'anteprima nasconde fondo e selettore della demo: resta il telefono
  function seEmbedOnlyPhone(iframeEl) {
    try {
      const d = iframeEl.contentDocument;
      const st = d.createElement("style");
      st.textContent = "html,body{background:transparent!important}.phasesw{display:none!important}";
      d.head.appendChild(st);
    } catch (_) {}
  }

  let SE_FS_LAST_FOCUS = null;
  let SE_FS_IFRAME = null;
  const seFsBox = () => $("#spotify-fs");

  function seOpenFullscreen() {
    const box = seFsBox();
    SE_FS_LAST_FOCUS = document.activeElement;
    const phoneSlot = $("#spotify-fs-phone");
    if (!SE_FS_IFRAME) {
      // Istanza separata dall'anteprima inline, creata una sola volta: se si
      // chiude e si riapre lo schermo intero, il prototipo resta dov'era
      // (stessa schermata/modalità), comodo durante una demo dal vivo.
      SE_FS_IFRAME = document.createElement("iframe");
      SE_FS_IFRAME.src = SE_SRC;
      SE_FS_IFRAME.title = "Prototipo interattivo MetroWave nell'app Spotify, a schermo intero";
      // Stesso dominio dell'iframe: appena il focus è dentro il prototipo,
      // Esc non arriverebbe più al documento principale, quindi lo
      // intercettiamo anche nel documento dell'iframe stesso.
      SE_FS_IFRAME.addEventListener("load", () => {
        try { SE_FS_IFRAME.contentWindow.addEventListener("keydown", (e) => {
          if (e.key === "Escape") seCloseFullscreen();
        }); } catch (_) {}
      });
      phoneSlot.appendChild(SE_FS_IFRAME);
    }
    box.hidden = false;
    document.body.classList.add("overlay-open");
    void box.offsetWidth;
    box.classList.add("is-open");
    seSizeFrame(phoneSlot, SE_FS_IFRAME);
    $("[data-spotify-close]", box).focus();
  }
  function seCloseFullscreen() {
    const box = seFsBox();
    box.classList.remove("is-open");
    document.body.classList.remove("overlay-open");
    setTimeout(() => (box.hidden = true), 250);
    SE_FS_LAST_FOCUS?.focus();
  }
  (function initSpotifyEmbed() {
    const phone = $("#spotify-embed-phone");
    const iframe = $("#spotify-embed-iframe");
    const box = seFsBox();
    if (!phone || !iframe || !box) return;

    seSizeFrame(phone, iframe, SE_CROP);
    iframe.addEventListener("load", () => seEmbedOnlyPhone(iframe));
    if (iframe.contentDocument?.readyState === "complete") seEmbedOnlyPhone(iframe);
    window.addEventListener("resize", () => {
      seSizeFrame(phone, iframe, SE_CROP);
      if (!box.hidden) seSizeFrame($("#spotify-fs-phone"), SE_FS_IFRAME);
    });

    phone.addEventListener("click", seOpenFullscreen);
    $("#spotify-embed-open")?.addEventListener("click", seOpenFullscreen);
    phone.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); seOpenFullscreen(); }
    });

    box.addEventListener("click", (e) => {
      if (e.target.closest("[data-spotify-close]")) seCloseFullscreen();
    });
    document.addEventListener("keydown", (e) => {
      if (box.hidden) return;
      if (e.key === "Escape") seCloseFullscreen();
    });
  })();

  /* ---------- LIGHTBOX GENERICO: condiviso da Promo, User Flow e Ambient ---------- */
  const lbItemImg = (item, cls, lazy) =>
    `<img src="${item.src}" alt="${item.title}: ${item.caption}" class="${cls}"${lazy ? ' loading="lazy"' : ""} />`;

  let LB_ITEMS = [];
  let LB_INDEX = 0;
  let LB_LAST_FOCUS = null;
  const lbBox = () => $("#lightbox");

  function lbShow(i) {
    LB_INDEX = (i + LB_ITEMS.length) % LB_ITEMS.length;
    const item = LB_ITEMS[LB_INDEX];
    $("#lightbox-media").innerHTML = lbItemImg(item, "block object-contain");
    $("#lightbox-count").textContent = `${pad(LB_INDEX + 1)} / ${pad(LB_ITEMS.length)}`;
    $("#lightbox-place").textContent = item.place;
    $("#lightbox-title").textContent = item.title;
    $("#lightbox-text").textContent = item.caption;
  }
  function lbOpen(items, i) {
    LB_ITEMS = items;
    LB_LAST_FOCUS = document.activeElement;
    const box = lbBox();
    lbShow(i);
    box.hidden = false;
    document.body.classList.add("lightbox-open");
    void box.offsetWidth; // applica display prima della dissolvenza
    box.classList.add("is-open");
    $("[data-close]", box).focus();
  }
  function lbClose() {
    const box = lbBox();
    box.classList.remove("is-open");
    document.body.classList.remove("lightbox-open");
    setTimeout(() => (box.hidden = true), 250);
    LB_LAST_FOCUS?.focus();
  }
  (function initLightbox() {
    const box = lbBox();
    // Un click ovunque chiude, tranne sulle frecce
    box.addEventListener("click", (e) => {
      const nav = e.target.closest("[data-step]");
      if (nav) lbShow(LB_INDEX + Number(nav.dataset.step));
      else lbClose();
    });
    document.addEventListener("keydown", (e) => {
      if (box.hidden) return;
      if (e.key === "Escape") lbClose();
      else if (e.key === "ArrowRight") lbShow(LB_INDEX + 1);
      else if (e.key === "ArrowLeft") lbShow(LB_INDEX - 1);
      else if (e.key === "Tab") {
        // focus intrappolato nel lightbox
        const items = $$("button", box);
        const k = items.indexOf(document.activeElement);
        e.preventDefault();
        items[(k + (e.shiftKey ? -1 : 1) + items.length) % items.length].focus();
      }
    });
  })();

  /* ---------- VISTA DI APPROFONDIMENTO: schermata dedicata per categoria
     (Promo, Ambient) — diversa dal lightbox: ha titolo di categoria, può
     mostrare un placeholder senza immagine, e naviga fra più materiali
     futuri della stessa categoria senza dover ricostruire l'interfaccia. */
  let DV_CATEGORY = null;
  let DV_INDEX = 0;
  let DV_LAST_FOCUS = null;
  const dvBox = () => $("#detail-view");

  function dvRenderStage() {
    const cat = DV_CATEGORY;
    const items = cat.items || [];
    const multi = items.length > 1;
    if (cat.type === "placeholder") {
      $("#detail-stage").innerHTML = `
        <div class="detail-placeholder">
          <span class="detail-placeholder__glyph" aria-hidden="true">▶</span>
          <span class="t-label">${cat.placeholderLabel}</span>
        </div>`;
      $("#detail-count").textContent = "";
      $("#detail-caption").textContent = cat.description;
    } else {
      const item = items[DV_INDEX];
      const cls = cat.type === "portrait" ? "detail-media--portrait" : "detail-media--contain";
      $("#detail-stage").innerHTML = lbItemImg(item, cls, false);
      $("#detail-count").textContent = multi ? `${pad(DV_INDEX + 1)} / ${pad(items.length)}` : "";
      $("#detail-caption").textContent = item.caption || cat.description || "";
    }
    $$("[data-detail-step]", dvBox()).forEach((b) => (b.hidden = !multi));
  }

  function dvShow(i) {
    const len = (DV_CATEGORY.items || []).length || 1;
    DV_INDEX = (i + len) % len;
    dvRenderStage();
  }
  function dvOpen(category, i = 0) {
    DV_CATEGORY = category;
    DV_LAST_FOCUS = document.activeElement;
    const box = dvBox();
    $("#detail-num").textContent = category.num;
    $("#detail-title").textContent = category.title;
    dvShow(i);
    box.hidden = false;
    document.body.classList.add("overlay-open");
    void box.offsetWidth;
    box.classList.add("is-open");
    $("[data-detail-close]", box).focus();
  }
  function dvClose() {
    const box = dvBox();
    box.classList.remove("is-open");
    document.body.classList.remove("overlay-open");
    setTimeout(() => (box.hidden = true), 250);
    DV_LAST_FOCUS?.focus();
  }
  (function initDetailView() {
    const box = dvBox();
    box.addEventListener("click", (e) => {
      const nav = e.target.closest("[data-detail-step]");
      if (nav) { dvShow(DV_INDEX + Number(nav.dataset.detailStep)); return; }
      if (e.target.closest("[data-detail-close]") || e.target === box) dvClose();
    });
    document.addEventListener("keydown", (e) => {
      if (box.hidden) return;
      if (e.key === "Escape") dvClose();
      else if (e.key === "ArrowRight") dvShow(DV_INDEX + 1);
      else if (e.key === "ArrowLeft") dvShow(DV_INDEX - 1);
      else if (e.key === "Tab") {
        const items = $$("button", box).filter((b) => !b.hidden);
        const k = items.indexOf(document.activeElement);
        e.preventDefault();
        items[(k + (e.shiftKey ? -1 : 1) + items.length) % items.length].focus();
      }
    });
  })();

  /* ---------- 05 · COMUNICAZIONI (01–02/05) · AFFISSIONI IN METRO:
     due formati reali della campagna affissioni — la locandina verticale
     70×100 (banchine/corridoi) e il maxi poster orizzontale 6×3 (ingressi/
     spazi esterni, non entra fisicamente in banchina). Due gallerie
     separate, stessa vista di approfondimento condivisa con Ambient e
     Pop-up Spotify. ---------- */
  const AFFISSIONI_70X100_CATEGORY = {
    id: "affissioni-70x100", num: "05", title: "Affissioni in metro — formato 70×100",
    description: "Locandina verticale 70×100 cm, il formato standard per banchine e corridoi della metro.",
    type: "gallery",
    items: [
      { src: "assets/images/posters/01-piscinola-print.jpg", title: "01 · Piscinola", caption: "Hip Hop / Rap — locandina 70×100, banchine e corridoi della metro." },
      { src: "assets/images/posters/08-medaglie-d-oro-print.jpg", title: "08 · Medaglie d'Oro", caption: "Pop — locandina 70×100, banchine e corridoi della metro." },
      { src: "assets/images/posters/09-vanvitelli-print.jpg", title: "09 · Vanvitelli", caption: "Jazz — locandina 70×100, banchine e corridoi della metro." },
    ],
  };
  const AFFISSIONI_6X3_CATEGORY = {
    id: "affissioni-6x3", num: "05", title: "Affissioni in metro — formato 6×3",
    description: "Maxi poster orizzontale 6×3 m, per ingressi e spazi esterni alla stazione.",
    type: "gallery",
    items: [
      { src: "assets/images/posters/01-piscinola-affissione.jpg", title: "01 · Piscinola", caption: "Hip Hop / Rap — maxi poster 6×3, ingressi e spazi esterni della stazione." },
      { src: "assets/images/posters/08-medaglie-d-oro-affissione.jpg", title: "08 · Medaglie d'Oro", caption: "Pop — maxi poster 6×3, ingressi e spazi esterni della stazione." },
      { src: "assets/images/posters/09-vanvitelli-affissione.jpg", title: "09 · Vanvitelli", caption: "Jazz — maxi poster 6×3, ingressi e spazi esterni della stazione." },
    ],
  };

  function initAffissioniFormatGallery(containerId, category, wrapClass) {
    const html = category.items.map((item, i) => `
      <button type="button" class="comms-photo" data-item="${i}" aria-label="Apri a tutto schermo: ${item.title}">
        ${lbItemImg(item, "w-full h-full block object-cover", true)}
        <span class="comms-photo__open" aria-hidden="true">⤢</span>
      </button>`).join("");
    $(containerId).innerHTML = wrapClass ? `<div class="${wrapClass}">${html}</div>` : html;
    $(containerId).addEventListener("click", (e) => {
      const btn = e.target.closest("[data-item]");
      if (btn) dvOpen(category, Number(btn.dataset.item));
    });
  }

  function initAffissioniGallery() {
    initAffissioniFormatGallery("#affissioni-gallery-70x100", AFFISSIONI_70X100_CATEGORY);
    initAffissioniFormatGallery("#affissioni-gallery-6x3", AFFISSIONI_6X3_CATEGORY, "affissioni-feature");
  }

  /* ---------- 05 · COMUNICAZIONI (05/05) · POP-UP SPOTIFY: singolo
     screenshot verticale, mostrato intero (object-fit: contain). ---------- */
  const SPOTIFY_PROMO_CATEGORY = {
    id: "spotify", num: "05", title: "Pop-up Spotify",
    description: "Annunci e inviti direttamente nell'app, per aprire la prevendita del Wave Pass.",
    type: "portrait",
    items: [{ src: "assets/images/promo/pop-up-spotify.png", title: "Pop-up Spotify", caption: "Pop-up nell'app Spotify: da 7 giorni prima del festival invita ad acquistare il Wave Pass." }],
  };

  function initSpotifyPromoGallery() {
    $("#promo-spotify-gallery").innerHTML = `
      <button type="button" class="comms-photo comms-photo--contain" aria-label="Apri a tutto schermo: Pop-up Spotify">
        ${lbItemImg(SPOTIFY_PROMO_CATEGORY.items[0], "w-full h-full block object-contain", true)}
        <span class="comms-photo__open" aria-hidden="true">⤢</span>
      </button>`;
    $("#promo-spotify-gallery").addEventListener("click", () => dvOpen(SPOTIFY_PROMO_CATEGORY));
  }

  /* ---------- 05 · COMUNICAZIONI (03/05) · MOCKUP: la campagna negli spazi reali della metro.
     Tre scatti — il primo protagonista a sinistra, gli altri due
     impilati a destra; ognuno si apre a tutto schermo nella vista di
     approfondimento, con frecce per scorrere fra i tre. ---------- */
  const MOCKUP_CATEGORY = {
    id: "mockup", num: "05", title: "Mockup",
    description: "Le affissioni MetroWave negli spazi reali della linea.",
    type: "gallery",
    items: [
      { src: "assets/images/mockup/01-vagone-70x100.jpg", title: "Dentro il vagone", caption: "Locandina 70×100 incorniciata sulla parete del vagone, accanto alle porte." },
      { src: "assets/images/mockup/02-banchina-totem.jpg", title: "In banchina", caption: "Totem retroilluminato al centro della banchina, fra i due binari." },
      { src: "assets/images/mockup/03-corridoio-6x3.jpg", title: "Nel corridoio d'accesso", caption: "Maxi poster orizzontale nel corridoio, fra le scale mobili d'ingresso." },
    ],
  };

  function initMockupGallery() {
    $("#mockup-gallery").innerHTML = MOCKUP_CATEGORY.items.map((item, i) => `
      <button type="button" class="comms-photo mockup-photo mockup-photo--${i + 1}" data-item="${i}" aria-label="Apri a tutto schermo: ${item.title}">
        ${lbItemImg(item, "w-full h-full block object-cover", true)}
        <span class="mockup-photo__tag t-label">${item.title}</span>
        <span class="comms-photo__open" aria-hidden="true">⤢</span>
      </button>`).join("");
    $("#mockup-gallery").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-item]");
      if (btn) dvOpen(MOCKUP_CATEGORY, Number(btn.dataset.item));
    });
  }

  /* ---------- BIGLIETTO CARTACEO vs DIGITALE: due gallerie affiancate, per confronto ---------- */
  const TICKET_GALLERY = [
    { src: "assets/images/tickets/biglietto-cartaceo-fronte.png", place: "Fronte", title: "Biglietto cartaceo", caption: "Tagliando ANM, in vendita alle biglietterie automatiche di ogni stazione." },
    { src: "assets/images/tickets/biglietto-cartaceo-retro.png", place: "Retro", title: "Biglietto cartaceo", caption: "Convalida al tornello della prima stazione, poi QR da scansionare con Spotify per collegare il pass all'app." },
  ];
  const TICKET_DIGITAL = [
    { src: "assets/images/tickets/biglietto-digitale.jpg", place: "Digitale", title: "Biglietto digitale", caption: "Wave Pass nell'app Spotify: stesso accesso di una notte, QR generato nell'app." },
  ];

  function initTicketGallery() {
    const classes = ["ticket-big--fronte", "ticket-big--retro"];
    $("#ticket-showcase").innerHTML = TICKET_GALLERY.map((item, i) => `
      <button type="button" class="ticket-big ${classes[i]}" data-item="${i}" aria-label="Apri a tutto schermo: ${item.title}, ${item.place}">
        <span class="ticket-big__media">${lbItemImg(item, "w-full h-full block object-cover", true)}</span>
        <span class="ticket-big__tag t-label">${item.place}</span>
      </button>`).join("");
    $("#ticket-showcase").addEventListener("click", (e) => {
      const tile = e.target.closest("[data-item]");
      if (tile) lbOpen(TICKET_GALLERY, Number(tile.dataset.item));
    });

    $("#ticket-showcase-digital").innerHTML = TICKET_DIGITAL.map((item, i) => `
      <button type="button" class="ticket-big ticket-big--digitale" data-item="${i}" aria-label="Apri a tutto schermo: ${item.title}">
        <span class="ticket-big__media">${lbItemImg(item, "w-full h-full block object-cover", true)}</span>
      </button>`).join("");
    $("#ticket-showcase-digital").addEventListener("click", (e) => {
      const tile = e.target.closest("[data-item]");
      if (tile) lbOpen(TICKET_DIGITAL, Number(tile.dataset.item));
    });
  }

  /* ---------- 05 · COMUNICAZIONI (04/05) · AMBIENT: una sola fotografia
     protagonista, colonna fotografica separata dal testo — struttura ad
     array per poter aggiungere altri materiali Ambient in futuro senza
     ricostruire la vista. ---------- */
  const AMBIENT_CATEGORY = {
    id: "ambient-toledo", num: "05", title: "Toledo — Installazione Ambient",
    description: "All'uscita della stazione Toledo, una teca insonorizzata ospita un live: la musica si sente solo collegando le cuffie.",
    type: "gallery",
    items: [{ src: "assets/images/activation/toledo-ambient.webp", title: "Toledo", caption: "L'installazione Ambient all'uscita della stazione Toledo: la musica dal vivo si sente solo in cuffia, grazie al totem Spotify NFC." }],
  };

  function initActivation() {
    $("#activation-gallery").innerHTML = `
      <button type="button" class="comms-photo" aria-label="Apri a tutto schermo: fotografia dell'installazione Ambient a Toledo">
        ${lbItemImg(AMBIENT_CATEGORY.items[0], "w-full h-full block object-cover", true)}
        <span class="comms-photo__open" aria-hidden="true">⤢</span>
      </button>`;
    $("#activation-gallery").addEventListener("click", () => dvOpen(AMBIENT_CATEGORY));
  }

  /* ---------- 07 · ALLESTIMENTO: stessa struttura della galleria Ambient —
     una sola fotografia, qui della stazione Toledo (prima stazione mostrata,
     altre potranno aggiungersi in futuro con lo stesso formato). Palco fisso
     all'interno della metro, non in banchina; niente artisti/performer qui,
     saranno materia di una slide futura. ---------- */
  const SETUP_CATEGORY = {
    id: "setup-toledo", num: "07", title: "Toledo — Allestimento di palco",
    description: "Luci, palco e segnaletica MetroWave trasformano gli spazi della metropolitana per la notte del festival.",
    type: "gallery",
    items: [{ src: "assets/images/setup/toledo-allestimento.jpg", title: "Toledo", caption: "Esempio di allestimento, stazione Toledo." }],
  };

  function initSetupGallery() {
    $("#setup-gallery").innerHTML = `
      <button type="button" class="setup-photo" aria-label="Apri a tutto schermo: fotografia dell'allestimento scenico a Toledo">
        ${lbItemImg(SETUP_CATEGORY.items[0], "w-full h-full block object-cover", true)}
        <span class="setup-photo__open" aria-hidden="true">⤢</span>
      </button>`;
    $("#setup-gallery").addEventListener("click", () => dvOpen(SETUP_CATEGORY));
  }

  /* ---------- 08 · GADGET: i 6 premi reali del prototipo Spotify (GADGETS
     in spotify-experience/js/data.js), mostrati come fermate lungo la
     linea: punti sopra, nome e descrizione sotto, nessuna icona. Le tappe
     con una foto (photo) si aprono nella vista a tutto schermo. ---------- */
  const GADGETS = [
    { p: 300, t: "Spilla smaltata", d: "Nel colore della tua stazione",
      photo: { src: "assets/images/gadget/spille.webp", title: "Spilla smaltata", caption: "Le 20 spille MetroWave, una per stazione: lo stesso simbolo del genere, smaltato nel suo colore." } },
    { p: 600, t: "Portachiavi apribottiglie", d: "Uno per stazione, nel colore del suo genere",
      photo: { src: "assets/images/gadget/portachiavi.jpg", title: "Portachiavi apribottiglie", caption: "Portachiavi MetroWave in alluminio anodizzato con logo inciso: uno per ogni stazione, nel colore del suo genere." } },
    { p: 1000, t: "Tote bag MetroWave", d: "Serigrafia della Linea 1", i: "bag",
      photo: { src: "assets/images/gadget/totebag.jpg", title: "Tote bag MetroWave", caption: "Tote bag MetroWave in cotone nero, serigrafate con i simboli delle stazioni nel colore del loro genere." } },
    { p: 1800, t: "Poster Linea 1", d: "Tiratura numerata 50×70", i: "map",
      photo: { src: "assets/images/gadget/poster.jpg", title: "Poster Linea 1", caption: "Poster MetroWave 50×70 in tiratura numerata: ogni stazione con il proprio simbolo, nel colore del suo genere." } },
    { p: 2500, t: "Cuffie MetroWave", d: "Edizione limitata", i: "phones",
      photo: { src: "assets/images/gadget/cuffie.jpg", title: "Cuffie MetroWave", caption: "Cuffie MetroWave in edizione limitata: padiglioni e confezione con i simboli delle stazioni, nel colore del loro genere." } },
    { p: 3500, t: 'Vinile "Live\u00a0from\u00a0Linea\u00a01"', d: "I set migliori della notte", i: "disc",
      photo: { src: "assets/images/gadget/vinili.webp", title: 'Vinile "Live from Linea 1"', caption: "I vinili da collezione: un disco per stazione, con la copertina nel colore e nel simbolo del suo genere." } },
  ];

  /* il simbolo ⤢ resta attaccato all'ultima parola: non va mai a capo da solo */
  const openName = (t) => {
    const k = t.lastIndexOf(" ");
    return `${t.slice(0, k + 1)}<span class="whitespace-nowrap">${t.slice(k + 1)}<span class="gadget-stop__open" aria-hidden="true">⤢</span></span>`;
  };

  function initGadgetLine() {
    const field = $("#gadget-line");
    if (!field) return;
    field.innerHTML = GADGETS.map((g, i) => {
      const isLast = i === GADGETS.length - 1;
      const tag = g.photo ? "button" : "div";
      const attrs = g.photo ? ` type="button" data-gadget="${i}" aria-label="Apri la foto: ${g.t}"` : "";
      return `
      <${tag}${attrs} class="gadget-stop${isLast ? " gadget-stop--last" : ""}${g.photo ? " gadget-stop--photo" : ""}" role="listitem">
        <span class="gadget-stop__pt">${g.p}<small>pt</small></span>
        <span class="gadget-stop__dot" aria-hidden="true"></span>
        <span class="gadget-stop__name font-display uppercase">${g.photo ? openName(g.t) : g.t}</span>
        <span class="gadget-stop__desc">${g.d}</span>
        ${g.soldout ? '<span class="gadget-stop__tag t-label">Esaurite</span>' : ""}
      </${tag}>`;
    }).join("");
    // Le tappe con una foto reale si aprono nella vista a tutto schermo
    field.addEventListener("click", (e) => {
      const stop = e.target.closest("[data-gadget]");
      if (!stop) return;
      const g = GADGETS[Number(stop.dataset.gadget)];
      dvOpen({ id: "gadget", num: "08", title: `Gadget — ${g.t}`, type: "gallery", items: [g.photo] });
    });
  }

  /* ---------- DECK: motore di navigazione a slide ---------- */
  function initDeck() {
    const slides = $$("[data-section]");
    const total = slides.length;
    const progress = $("#progress");
    const navLinks = $$("[data-nav]");
    const prevBtn = $("#nav-prev");
    const nextBtn = $("#nav-next");
    let current = 0;
    let animating = false;

    // una fermata della Linea 1 per ogni slide
    progress.insertAdjacentHTML("beforeend", slides.map(() => '<i class="l1-progress__stop"></i>').join(""));
    const stops = $$(".l1-progress__stop", progress);

    const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

    // Il contenitore del deck non deve mai scorrere da solo (focus, ancore)
    const frame = $(".deck");
    frame?.addEventListener("scroll", () => { frame.scrollLeft = 0; frame.scrollTop = 0; });

    function revealIn(slide) {
      $$(".reveal", slide).forEach((el) => el.classList.add("is-in"));
    }

    function goTo(target, { silent } = {}) {
      const idx = typeof target === "number" ? target : slides.findIndex((s) => s.id === target);
      if (idx < 0 || idx === current || idx >= total) return;
      const dir = idx > current ? 1 : -1;
      const prevSlide = slides[current];
      const nextSlide = slides[idx];

      prevSlide.classList.remove("is-active");
      prevSlide.classList.toggle("is-prev-dir", dir > 0);
      nextSlide.classList.remove("is-prev-dir");
      // force reflow così il browser applica lo stato "entrante" prima di animare
      void nextSlide.offsetWidth;
      nextSlide.classList.add("is-active");
      revealIn(nextSlide);

      current = idx;
      updateChrome();
      if (!silent) nextSlide.querySelector("h1, h2")?.setAttribute("tabindex", "-1");
    }

    function updateChrome() {
      // niente contatore numerico: i pallini della linea mostrano già a che punto si è;
      // il numero resta solo per chi usa uno screen reader
      progress.setAttribute("aria-label", `Slide ${current + 1} di ${total}`);
      progress.style.setProperty("--p", total > 1 ? current / (total - 1) : 0);
      stops.forEach((st, i) => { st.classList.toggle("is-past", i < current); st.classList.toggle("is-current", i === current); });
      prevBtn.disabled = current === 0;
      nextBtn.disabled = current === total - 1;
      const activeId = slides[current].id;
      const group = activeId.startsWith("flow-") ? "flow-1" : activeId === "concept-2" ? "concept" : activeId === "stazioni-2" ? "stazioni" : ["affissioni-6x3", "mockup", "ambient", "promo-spotify"].includes(activeId) ? "affissioni" : activeId;
      navLinks.forEach((l) => l.classList.toggle("text-wred", l.dataset.gotoSlide === group));
    }

    prevBtn.addEventListener("click", () => goTo(current - 1));
    nextBtn.addEventListener("click", () => goTo(current + 1));

    document.addEventListener("click", (e) => {
      const el = e.target.closest("[data-goto-slide]");
      if (!el) return;
      e.preventDefault();
      goTo(el.dataset.gotoSlide);
    });

    document.addEventListener("keydown", (e) => {
      if (e.target.closest("input, textarea")) return;
      if (document.body.classList.contains("lightbox-open") || document.body.classList.contains("overlay-open")) return;
      if (["ArrowRight", "PageDown"].includes(e.key)) { e.preventDefault(); goTo(current + 1); }
      else if (["ArrowLeft", "PageUp"].includes(e.key)) { e.preventDefault(); goTo(current - 1); }
      else if (e.key === "Home") { e.preventDefault(); goTo(0); }
      else if (e.key === "End") { e.preventDefault(); goTo(total - 1); }
    });

    // Swipe touch (mobile): orizzontale, soglia 48px, ignora gesti verticali
    // (così lo scroll interno di una slide lunga resta libero).
    let touchStartX = 0, touchStartY = 0;
    document.addEventListener("touchstart", (e) => {
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
    }, { passive: true });
    document.addEventListener("touchend", (e) => {
      const dx = e.changedTouches[0].clientX - touchStartX;
      const dy = e.changedTouches[0].clientY - touchStartY;
      if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy)) return;
      if (dx < 0) goTo(current + 1); else goTo(current - 1);
    }, { passive: true });

    // Riapri su un hash diretto (#concept…) alla prima apertura
    const startId = location.hash?.slice(1);
    const startIdx = startId ? slides.findIndex((s) => s.id === startId) : 0;
    slides.forEach((s, i) => s.classList.toggle("is-active", i === (startIdx >= 0 ? startIdx : 0)));
    current = startIdx >= 0 ? startIdx : 0;
    revealIn(slides[current]);
    updateChrome();

    window.MetrowaveDeck = { goTo, get current() { return current; } };
  }

  function initCursor() {
    const c = $(".cursor");
    window.addEventListener("pointermove", (e) => {
      c.style.left = `${e.clientX}px`;
      c.style.top = `${e.clientY}px`;
      c.classList.toggle("is-big", !!e.target.closest("a, button, input"));
    });
  }

  initHero();
  initHeroField();
  initMarquee();
  initStationsGrid();
  initPalette();
  initTicketGallery();
  initAffissioniGallery();
  initActivation();
  initSpotifyPromoGallery();
  initMockupGallery();
  initSetupGallery();
  initGadgetLine();
  initDeck();
  initCursor();
})();
