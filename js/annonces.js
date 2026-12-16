/* Mon Petit Coin de Bretagne — annonces (pop-up d'événement et bandeau)
 *
 * Les annonces se gèrent depuis l'espace d'administration (/admin/) :
 * elles sont enregistrées dans /content/annonces.json, que ce script lit
 * à chaque visite. Aucune modification des pages n'est nécessaire.
 *
 * Schéma d'une annonce :
 *   { id, actif, type: "popup" | "bandeau", titre, texte, image,
 *     bouton: { texte, lien }, debut: "AAAA-MM-JJ", fin: "AAAA-MM-JJ",
 *     pages: "toutes" | "accueil", frequence: "visite" | "une-fois" | "toujours",
 *     delai: secondes }
 */
(function () {
  "use strict";

  var STYLE_ID = "mpcb-annonces-style";
  var CSS = [
    ".mpcb-bandeau{position:relative;z-index:150;background:var(--navy,#0f3247);color:var(--lagoon,#bfe0ec);font:500 0.92rem/1.45 var(--font-body,Inter,sans-serif);padding:0.65rem 3rem 0.65rem 1rem;text-align:center}",
    ".mpcb-bandeau a{color:#fff;font-weight:600;text-decoration:underline;text-underline-offset:3px;margin-left:0.5rem;white-space:nowrap}",
    ".mpcb-bandeau button{position:absolute;right:0.5rem;top:50%;transform:translateY(-50%);width:2.2rem;height:2.2rem;border:0;border-radius:50%;background:transparent;color:inherit;font-size:1.4rem;line-height:1;cursor:pointer}",
    ".mpcb-bandeau button:hover,.mpcb-bandeau button:focus-visible{background:rgba(255,255,255,0.12)}",
    ".mpcb-popup{position:fixed;inset:0;z-index:1000;display:flex;align-items:center;justify-content:center;padding:1.25rem;background:rgba(6,20,32,0.55);opacity:0;transition:opacity .35s ease}",
    ".mpcb-popup.is-open{opacity:1}",
    ".mpcb-popup__box{position:relative;width:min(460px,100%);max-height:calc(100vh - 2.5rem);overflow:auto;background:#fff;border-radius:var(--radius-lg,20px);box-shadow:0 30px 70px -30px rgba(6,20,32,.6);transform:translateY(14px) scale(.98);transition:transform .45s cubic-bezier(.22,1,.36,1)}",
    ".mpcb-popup.is-open .mpcb-popup__box{transform:none}",
    ".mpcb-popup__img{display:block;width:100%;height:auto;max-height:min(62vh,560px);object-fit:contain;background:var(--linen,#e3eef2);border-radius:var(--radius-lg,20px) var(--radius-lg,20px) 0 0}",
    ".mpcb-popup__body{padding:1.6rem 1.6rem 1.75rem}",
    ".mpcb-popup__body h2{margin:0 0 .6rem;font-family:var(--font-title,Georgia,serif);font-size:1.55rem;line-height:1.2;color:var(--navy,#0f3247)}",
    ".mpcb-popup__body p{margin:0;color:var(--ink,#0b1a22);font-size:1rem;line-height:1.6}",
    ".mpcb-popup__body .btn{margin-top:1.3rem}",
    ".mpcb-popup__close{position:absolute;top:.7rem;right:.7rem;width:2.4rem;height:2.4rem;border:0;border-radius:50%;background:rgba(255,255,255,.92);color:var(--navy,#0f3247);font-size:1.5rem;line-height:1;cursor:pointer;box-shadow:0 4px 14px -6px rgba(6,20,32,.5)}",
    ".mpcb-popup__close:focus-visible{outline:2px solid var(--azure,#3f8aa6);outline-offset:2px}",
    "@media (prefers-reduced-motion:reduce){.mpcb-popup,.mpcb-popup__box{transition:none}}"
  ].join("\n");

  function today() {
    var d = new Date();
    var m = String(d.getMonth() + 1).padStart(2, "0");
    var j = String(d.getDate()).padStart(2, "0");
    return d.getFullYear() + "-" + m + "-" + j;
  }

  function isHome() {
    var p = location.pathname;
    return p === "/" || p === "/index.html";
  }

  function isLive(a) {
    if (!a || !a.actif) return false;
    var t = today();
    if (a.debut && t < a.debut) return false;
    if (a.fin && t > a.fin) return false;
    if (a.pages === "accueil" && !isHome()) return false;
    return true;
  }

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function text(s) { return esc(s).replace(/\n/g, "<br>"); }
  function safeUrl(u) {
    u = String(u || "").trim();
    if (!u) return "";
    if (/^data:image\//i.test(u)) return u;
    if (/^(https?:|mailto:|tel:|\/|#)/i.test(u)) return u;
    if (/^[a-z0-9][\w\-./]*(\.html?)?(#.*)?$/i.test(u)) return "/" + u.replace(/^\/+/, "");
    return "";
  }

  var store = {
    get: function (kind, key) { try { return window[kind].getItem(key); } catch (e) { return null; } },
    set: function (kind, key, v) { try { window[kind].setItem(key, v); } catch (e) {} }
  };

  function addStyle() {
    if (document.getElementById(STYLE_ID)) return;
    var s = document.createElement("style");
    s.id = STYLE_ID;
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  // Prévient la mesure d'audience (js/main.js) qu'une annonce est vue ou cliquée
  function signal(action, titre) {
    try { document.dispatchEvent(new CustomEvent("mpcb:annonce", { detail: { action: action, titre: titre } })); } catch (e) {}
  }

  function showBandeau(a) {
    var key = "mpcb-bandeau-ferme-" + a.id;
    if (store.get("sessionStorage", key)) return;
    var el = document.createElement("div");
    el.className = "mpcb-bandeau";
    el.setAttribute("role", "region");
    el.setAttribute("aria-label", "Annonce");
    var url = safeUrl(a.bouton && a.bouton.lien);
    el.innerHTML = "<span>" + text(a.texte) + "</span>" +
      (url && a.bouton.texte ? '<a href="' + esc(url) + '">' + esc(a.bouton.texte) + "</a>" : "") +
      '<button type="button" aria-label="Fermer l\'annonce">×</button>';
    el.querySelector("button").addEventListener("click", function () {
      store.set("sessionStorage", key, "1");
      el.remove();
    });
    var titreB = String(a.texte || "Bandeau").replace(/\s+/g, " ").slice(0, 60);
    var lienB = el.querySelector("a");
    if (lienB) lienB.addEventListener("click", function () { signal("clic", titreB); });
    document.body.insertBefore(el, document.body.firstChild);
    signal("vue", titreB);
  }

  function showPopup(a) {
    var key = "mpcb-popup-vu-" + a.id;
    if (a.frequence === "une-fois" && store.get("localStorage", key)) return;
    if (a.frequence !== "toujours" && a.frequence !== "une-fois" && store.get("sessionStorage", key)) return;

    var delay = Math.max(0, Math.min(30, Number(a.delai) || 0)) * 1000;
    setTimeout(function () {
      var lastFocus = document.activeElement;
      var url = safeUrl(a.bouton && a.bouton.lien);
      var wrap = document.createElement("div");
      wrap.className = "mpcb-popup";
      wrap.setAttribute("role", "dialog");
      wrap.setAttribute("aria-modal", "true");
      wrap.setAttribute("aria-labelledby", "mpcb-popup-titre-" + a.id);
      wrap.innerHTML =
        '<div class="mpcb-popup__box">' +
        '<button type="button" class="mpcb-popup__close" aria-label="Fermer">×</button>' +
        (a.image ? '<img class="mpcb-popup__img" src="' + esc(safeUrl(a.image)) + '" alt="">' : "") +
        '<div class="mpcb-popup__body">' +
        '<h2 id="mpcb-popup-titre-' + esc(a.id) + '">' + esc(a.titre || "") + "</h2>" +
        (a.texte ? "<p>" + text(a.texte) + "</p>" : "") +
        (url && a.bouton.texte ? '<a class="btn btn-primary" href="' + esc(url) + '">' + esc(a.bouton.texte) + "</a>" : "") +
        "</div></div>";

      function close() {
        wrap.classList.remove("is-open");
        document.removeEventListener("keydown", onKey);
        setTimeout(function () { wrap.remove(); }, 300);
        if (lastFocus && lastFocus.focus) lastFocus.focus();
      }
      function onKey(e) {
        if (e.key === "Escape") close();
        if (e.key === "Tab") {
          var f = wrap.querySelectorAll("button, a[href]");
          if (!f.length) return;
          var first = f[0], last = f[f.length - 1];
          if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
          else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
        }
      }
      wrap.addEventListener("click", function (e) { if (e.target === wrap) close(); });
      wrap.querySelector(".mpcb-popup__close").addEventListener("click", close);
      document.addEventListener("keydown", onKey);
      var titreP = String(a.titre || "Pop-up").slice(0, 60);
      var lienP = wrap.querySelector(".mpcb-popup__body a");
      if (lienP) lienP.addEventListener("click", function () { signal("clic", titreP); });
      document.body.appendChild(wrap);
      requestAnimationFrame(function () { wrap.classList.add("is-open"); });
      if (!window.MPCB_ANNONCES_APERCU) signal("vue", titreP);
      if (!window.MPCB_ANNONCES_APERCU) wrap.querySelector(".mpcb-popup__close").focus();

      if (a.frequence === "une-fois") store.set("localStorage", key, "1");
      else if (a.frequence !== "toujours") store.set("sessionStorage", key, "1");
    }, delay);
  }

  function run(data) {
    var list = (data && data.annonces) || [];
    var live = list.filter(isLive);
    if (!live.length) return;
    addStyle();
    live.filter(function (a) { return a.type === "bandeau"; }).forEach(showBandeau);
    var popup = live.filter(function (a) { return a.type !== "bandeau"; })[0];
    if (popup) showPopup(popup);
  }

  // Aperçu depuis l'espace d'administration (pas de requête réseau)
  if (window.MPCB_ANNONCES_APERCU) { run(window.MPCB_ANNONCES_APERCU); return; }

  fetch("/content/annonces.json", { cache: "no-cache" })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(run)
    .catch(function () { /* pas d'annonce : rien à afficher */ });
})();
