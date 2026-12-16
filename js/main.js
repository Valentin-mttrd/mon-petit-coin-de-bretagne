/* Mon Petit Coin de Bretagne — interactions et animations
 *
 * Tout ce qui est ajouté ici l'est au chargement de la page, sans modifier
 * les fichiers HTML : l'outil de gestion (/admin) continue d'éditer des pages
 * simples, et le site reste lisible sans JavaScript.
 *
 * - menu mobile
 * - en-tête transparent sur la grande photo, vitré puis masqué au défilement
 * - titres principaux qui montent mot à mot
 * - vagues animées en bas des grandes photos
 * - apparitions au défilement, photos qui s'ouvrent comme des volets
 * - chiffres clés qui défilent
 * - reflets d'eau sur les photos de la piscine, lumière du matin sur celles du petit-déjeuner
 * - léger parallaxe des grandes photos, bandeau défilant, rose des vents du pied de page
 * Les mouvements sont coupés si le visiteur a demandé à les limiter.
 */
(function () {
  "use strict";

  var root = document.documentElement;
  root.classList.add("js");
  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var isSmall = function () { return window.innerWidth < 700; };
  var $$ = function (sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); };

  /* ---------------- Menu mobile ---------------- */
  var toggle = document.querySelector("[data-nav-toggle]");
  var mobileNav = document.querySelector("[data-nav-mobile]");
  var closeBtn = document.querySelector("[data-nav-close]");
  function openNav() {
    if (!mobileNav) return;
    mobileNav.classList.add("is-open");
    document.body.style.overflow = "hidden";
    if (toggle) toggle.setAttribute("aria-expanded", "true");
    if (closeBtn) setTimeout(function () { closeBtn.focus(); }, 50);
  }
  function closeNav() {
    if (!mobileNav || !mobileNav.classList.contains("is-open")) return;
    mobileNav.classList.remove("is-open");
    document.body.style.overflow = "";
    if (toggle) { toggle.setAttribute("aria-expanded", "false"); toggle.focus(); }
  }
  if (toggle) toggle.addEventListener("click", openNav);
  if (closeBtn) closeBtn.addEventListener("click", closeNav);
  if (mobileNav) {
    $$("a", mobileNav).forEach(function (a) { a.addEventListener("click", closeNav); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeNav(); });
  }

  /* ---------------- En-tête ---------------- */
  var header = document.querySelector(".site-header");
  var main = document.getElementById("main");
  var firstSection = main && main.firstElementChild;
  var hasHero = !!(firstSection && (firstSection.classList.contains("hero") || firstSection.classList.contains("page-hero")));
  if (hasHero) document.body.classList.add("has-hero");
  var lastY = window.scrollY;
  function onHeaderScroll() {
    if (!header) return;
    placeHeader();
    var y = window.scrollY;
    header.classList.toggle("is-scrolled", y > 40);
    var navOpen = mobileNav && mobileNav.classList.contains("is-open");
    if (!navOpen && y > 500 && y > lastY + 4) header.classList.add("is-hidden");
    else if (y < lastY - 4 || y <= 500) header.classList.remove("is-hidden");
    lastY = y;
  }
  /* Bandeau d'annonce (js/annonces.js) au-dessus d'une page à grande photo :
     l'en-tête, fixe, se place juste dessous tant que le bandeau est visible */
  var bandeau = null;
  function placeHeader() {
    if (!header || !hasHero) return;
    if (bandeau && !bandeau.isConnected) bandeau = null;
    if (!bandeau) bandeau = document.querySelector(".mpcb-bandeau");
    var h = bandeau ? bandeau.offsetHeight : 0;
    header.style.top = h ? Math.max(0, h - window.scrollY) + "px" : "";
  }
  if (header) {
    header.addEventListener("focusin", function () { header.classList.remove("is-hidden"); });
    if (hasHero && "MutationObserver" in window) new MutationObserver(placeHeader).observe(document.body, { childList: true });
    window.addEventListener("resize", placeHeader);
    onHeaderScroll();
  }

  /* ---------------- Titres mot à mot ---------------- */
  function splitWords(el) {
    var i = 0;
    (function walk(node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (child) {
        if (child.nodeType === 3) {
          var parts = child.nodeValue.split(/(\s+)/);
          var frag = document.createDocumentFragment();
          parts.forEach(function (p) {
            if (!p) return;
            if (/^\s+$/.test(p)) { frag.appendChild(document.createTextNode(p)); return; }
            var w = document.createElement("span");
            w.className = "w";
            var inner = document.createElement("span");
            inner.style.setProperty("--i", i++);
            inner.textContent = p;
            w.appendChild(inner);
            frag.appendChild(w);
          });
          node.replaceChild(frag, child);
        } else if (child.nodeType === 1 && child.tagName !== "BR") {
          walk(child);
        }
      });
    })(el);
    el.classList.add("split-words");
  }
  if (!reduceMotion) $$(".hero h1, .page-hero h1").forEach(splitWords);

  /* ---------------- Vagues ---------------- */
  var SVGNS = "http://www.w3.org/2000/svg";
  function wavePath(base, amp, period) {
    var d = "M0 " + base + " Q" + period / 4 + " " + (base - amp) + " " + period / 2 + " " + base;
    for (var x = period; x <= 2880; x += period / 2) d += " T" + x + " " + base;
    return d + " V100 H0Z";
  }
  function bgOf(el) {
    while (el) {
      var c = getComputedStyle(el).backgroundColor;
      if (c && c !== "transparent" && !/rgba\(0, 0, 0, 0\)/.test(c)) return c;
      el = el.parentElement;
    }
    return getComputedStyle(document.body).backgroundColor;
  }
  var waves = [];
  function paintWaves() {
    waves.forEach(function (w) {
      var color = w.next ? bgOf(w.next) : getComputedStyle(document.body).backgroundColor;
      w.paths.forEach(function (p) { p.setAttribute("fill", color); });
    });
  }
  document.addEventListener("mpcb:theme", paintWaves);
  $$(".hero, .page-hero, .cta-band").forEach(function (sec) {
    var next = sec.nextElementSibling || (sec.parentElement && sec.parentElement.nextElementSibling);
    var color = next ? bgOf(next) : getComputedStyle(document.body).backgroundColor;
    var wrap = document.createElement("div");
    wrap.className = "wave";
    wrap.setAttribute("aria-hidden", "true");
    var svg = document.createElementNS(SVGNS, "svg");
    svg.setAttribute("viewBox", "0 0 2880 100");
    svg.setAttribute("preserveAspectRatio", "none");
    var back = document.createElementNS(SVGNS, "path");
    back.setAttribute("class", "wave__back");
    back.setAttribute("d", wavePath(48, 26, 960));
    back.setAttribute("fill", color);
    var front = document.createElementNS(SVGNS, "path");
    front.setAttribute("class", "wave__front");
    front.setAttribute("d", wavePath(62, 22, 720));
    front.setAttribute("fill", color);
    svg.appendChild(back); svg.appendChild(front);
    waves.push({ next: next, paths: [back, front] });
    wrap.appendChild(svg);
    sec.appendChild(wrap);
  });

  /* ---------------- Reflets d'eau / lumière du matin ---------------- */
  if (!reduceMotion) {
    $$(".hero__media, .page-hero__media, .card__media, .split__media, .cta-band__media").forEach(function (box) {
      var img = box.querySelector("img");
      if (!img) return;
      var alt = (img.getAttribute("alt") || "").toLowerCase();
      var fx = null;
      if (/piscine/.test(alt)) fx = "caustics";
      else if (/petit-d[ée]j|table du petit/.test(alt)) fx = "morning-light";
      if (!fx) return;
      var s = document.createElement("span");
      s.className = fx;
      s.setAttribute("aria-hidden", "true");
      img.insertAdjacentElement("afterend", s);
    });
  }

  /* ---------------- Bandeau défilant ---------------- */
  if (!reduceMotion) {
    $$(".marquee").forEach(function (m) {
      var text = m.querySelector(".marquee__text");
      if (!text || m.querySelector(".marquee__track")) return;
      var track = document.createElement("div");
      track.className = "marquee__track";
      text.parentNode.insertBefore(track, text);
      track.appendChild(text);
      for (var k = 0; k < 3; k++) {
        var c = text.cloneNode(true);
        c.setAttribute("aria-hidden", "true");
        track.appendChild(c);
      }
    });
  }

  /* ---------------- Chiffres clés ---------------- */
  function countUp(el) {
    var txt = el.textContent;
    var m = txt.match(/^(\s*)(\d+)(?:,(\d+))?(.*)$/);
    if (!m) return;
    var whole = parseInt(m[2], 10), dec = m[3] || "", rest = m[4];
    var target = whole + (dec ? parseInt(dec, 10) / Math.pow(10, dec.length) : 0);
    var start = null, dur = 1600;
    el.setAttribute("aria-label", txt.trim());
    function frame(t) {
      if (!start) start = t;
      var p = Math.min(1, (t - start) / dur);
      var e = 1 - Math.pow(1 - p, 3);
      var v = target * e;
      var s = dec ? v.toFixed(dec.length).replace(".", ",") : String(Math.round(v));
      el.textContent = m[1] + s + rest;
      if (p < 1) requestAnimationFrame(frame); else el.textContent = txt;
    }
    requestAnimationFrame(frame);
  }

  /* ---------------- Apparitions au défilement ---------------- */
  var revealEls = $$(".reveal");
  revealEls.forEach(function (el) {
    if (el.matches(".grid, .trust-bar, .nearby-teaser")) {
      Array.prototype.forEach.call(el.children, function (c, i) { c.style.setProperty("--d", Math.min(i * 0.11, 0.66) + "s"); });
    }
    if (el.matches(".gallery")) {
      $$("img", el).forEach(function (img, i) { img.style.setProperty("--d", (i % 3) * 0.12 + "s"); });
    }
  });
  function show(el) {
    el.classList.add("is-visible");
    if (!reduceMotion) $$(".trust-item strong", el).forEach(countUp);
  }
  if ("IntersectionObserver" in window && revealEls.length) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) { show(entry.target); io.unobserve(entry.target); }
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -8% 0px" });
    revealEls.forEach(function (el) { io.observe(el); });
  } else {
    revealEls.forEach(function (el) { el.classList.add("is-visible"); });
  }

  /* ---------------- Rose des vents du pied de page ---------------- */
  var footer = document.querySelector(".site-footer");
  var compass = null;
  if (footer) {
    compass = document.createElement("div");
    compass.className = "compass";
    compass.setAttribute("aria-hidden", "true");
    var ticks = "";
    for (var a = 0; a < 360; a += 7.5) {
      var long = a % 45 === 0;
      var r1 = long ? 84 : 89, rad = a * Math.PI / 180;
      ticks += '<line x1="' + (100 + r1 * Math.sin(rad)).toFixed(2) + '" y1="' + (100 - r1 * Math.cos(rad)).toFixed(2) +
        '" x2="' + (100 + 94 * Math.sin(rad)).toFixed(2) + '" y2="' + (100 - 94 * Math.cos(rad)).toFixed(2) + '"/>';
    }
    compass.innerHTML = '<svg viewBox="0 0 200 200" fill="none" stroke="currentColor" stroke-width="0.8">' +
      '<circle cx="100" cy="100" r="96"/><circle cx="100" cy="100" r="80"/><circle cx="100" cy="100" r="40" stroke-dasharray="2 3"/>' + ticks +
      '<path d="M100 14 L110 90 L100 100 L90 90Z M186 100 L110 110 L100 100 L110 90Z M100 186 L90 110 L100 100 L110 110Z M14 100 L90 90 L100 100 L90 110Z" fill="currentColor" fill-opacity="0.35"/>' +
      '<path d="M100 40 L105 95 L100 100 L95 95Z M160 100 L105 105 L100 100 L105 95Z M100 160 L95 105 L100 100 L105 105Z M40 100 L95 95 L100 100 L95 105Z" transform="rotate(45 100 100)"/>' +
      '<text x="100" y="9" fill="currentColor" stroke="none" font-size="9" text-anchor="middle" font-family="Georgia, serif">N</text></svg>';
    footer.appendChild(compass);
  }

  /* ---------------- Mouvements liés au défilement ---------------- */
  var heroImg = document.querySelector(".hero__media img");
  var parallaxImgs = $$(".page-hero__media img, .cta-band__media img");
  var ticking = false;
  function onScroll() {
    onHeaderScroll();
    if (reduceMotion || ticking) return;
    ticking = true;
    requestAnimationFrame(function () {
      ticking = false;
      var vh = window.innerHeight;
      if (!isSmall()) {
        parallaxImgs.forEach(function (img) {
          var r = img.parentElement.getBoundingClientRect();
          if (r.bottom < 0 || r.top > vh) return;
          var p = (r.top + r.height / 2 - vh / 2) / (vh / 2 + r.height / 2);
          img.style.transform = "translate3d(0," + (p * -46).toFixed(1) + "px,0) scale(1.14)";
        });
      }
      if (compass) {
        var fr = footer.getBoundingClientRect();
        if (fr.top < vh) compass.style.transform = "rotate(" + ((vh - fr.top) * 0.08).toFixed(1) + "deg)";
      }
    });
  }
  document.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll);
  onScroll();

  /* ---------------- Mesure d'audience (anonyme, sans cookie) ----------------
   * Chaque page vue et quelques actions (appel, email, Booking.com, bouton
   * « Réserver », itinéraire, demande envoyée, annonces) sont envoyées à
   * /api/hit (netlify/functions/collect.mjs). Rien n'est stocké sur l'appareil
   * du visiteur, hormis un repère de session effacé à la fermeture de l'onglet.
   * Les visites depuis un appareil connecté à l'outil de gestion ne sont pas comptées. */
  var track = function () {};
  (function () {
    var off = false;
    try { off = !!(localStorage.getItem("mpcb-admin-token") || localStorage.getItem("mpcb-no-stats")); } catch (e) {}
    if (off || location.protocol.indexOf("http") !== 0 || !(navigator.sendBeacon || window.fetch)) return;
    var width = window.innerWidth || 0;
    function send(data) {
      data.p = location.pathname;
      data.w = width;
      var body = JSON.stringify(data);
      try { if (navigator.sendBeacon && navigator.sendBeacon("/api/hit", new Blob([body], { type: "text/plain" }))) return; } catch (e) {}
      try { fetch("/api/hit", { method: "POST", body: body, keepalive: true, headers: { "content-type": "text/plain" } }); } catch (e) {}
    }
    var session = null, first = false;
    try { session = JSON.parse(sessionStorage.getItem("mpcb-session") || "null"); } catch (e) {}
    if (!session) {
      first = true;
      var ref = "";
      try { ref = document.referrer ? new URL(document.referrer).hostname.replace(/^www\./, "") : ""; } catch (e) {}
      if (ref === location.hostname.replace(/^www\./, "")) ref = "";
      var utm = (location.search.match(/[?&]utm_source=([^&#]+)/) || [])[1];
      session = { src: utm ? decodeURIComponent(utm).toLowerCase() : ref, entree: location.pathname, vues: {} };
    }
    send({ k: "v", s: first ? 1 : 0, r: first ? session.src : "" });
    function save() { try { sessionStorage.setItem("mpcb-session", JSON.stringify(session)); } catch (e) {} }
    save();
    track = function (e, l) { send({ k: "e", e: e, l: l || "" }); };

    /* Provenance jointe à la demande de séjour (champ caché du formulaire, visible dans l'email) */
    var origine = document.querySelector('[data-contact-form] input[name="origine"]');
    if (origine) {
      var s = session.src, nom = !s ? "Accès direct" : /google/.test(s) ? "Google" : /facebook|fb\./.test(s) ? "Facebook" : /instagram/.test(s) ? "Instagram" :
        /booking/.test(s) ? "Booking.com" : /tripadvisor/.test(s) ? "Tripadvisor" : /bing/.test(s) ? "Bing" : s;
      origine.value = nom + " — page d'arrivée : " + session.entree;
    }

    document.addEventListener("click", function (ev) {
      var a = ev.target.closest && ev.target.closest("a[href]");
      if (!a || a.closest(".mpcb-popup, .mpcb-bandeau")) return;
      var href = a.getAttribute("href") || "";
      if (/^tel:/i.test(href)) track("tel");
      else if (/^mailto:/i.test(href)) track("mail");
      else if (/booking\.com/i.test(href)) track("booking");
      else if (/google\.[a-z.]+\/maps|maps\.google|maps\.app\.goo\.gl|goo\.gl\/maps|waze\.com/i.test(href)) track("itineraire");
      else if (/contact\.html/i.test(href) && /r[ée]serv/i.test(a.textContent)) track("reserver");
    }, true);

    /* Annonces (js/annonces.js) : affichage compté une fois par visite, et clics */
    document.addEventListener("mpcb:annonce", function (ev) {
      var d = ev.detail || {}, titre = String(d.titre || "Annonce").slice(0, 80);
      if (d.action === "vue") {
        if (session.vues[titre]) return;
        session.vues[titre] = 1; save();
        track("annonce-vue", titre);
      } else if (d.action === "clic") {
        track("annonce-clic", titre);
      }
    });
  })();
  window.MPCB_track = function (e, l) { track(e, l); };

  /* Grande photo d'accueil : respiration lente, comme la surface de l'eau, et léger parallaxe */
  if (heroImg && !reduceMotion && !isSmall()) {
    var t0 = Date.now();
    (function frame() {
      var y = window.scrollY;
      if (y < window.innerHeight * 1.2) {
        var breathe = 1.08 + Math.sin((Date.now() - t0) / 9000) * 0.02;
        heroImg.style.transform = "translate3d(0," + Math.min(y * 0.18, 160).toFixed(1) + "px,0) scale(" + breathe.toFixed(4) + ")";
      }
      requestAnimationFrame(frame);
    })();
  }
})();
