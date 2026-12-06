/* Mon Petit Coin de Bretagne — thèmes saisonniers (Noël, Halloween, Été…)
 *
 * Les thèmes se programment depuis l'espace d'administration (/admin/, onglet
 * « Thèmes ») : ils sont enregistrés dans /content/theme.json. Ce script, chargé
 * dans le <head> de chaque page, choisit le thème du jour et l'applique :
 *   - couleurs d'accent et teinte des grandes photos (css/themes.css, chargé
 *     seulement quand un thème est actif) ;
 *   - effet animé léger (neige, feuilles, pétales, cœurs, chauves-souris…),
 *     dessiné dans un canevas qui ne gêne ni la lecture ni les clics, coupé si
 *     le visiteur a demandé à limiter les animations.
 *
 * Schéma de /content/theme.json :
 *   { version: 1, themes: [ { id, theme: "noel", debut: "AAAA-MM-JJ", fin: "AAAA-MM-JJ",
 *                              effet: true, actif: true } ] }
 * Quand plusieurs thèmes programmés tombent le même jour, le plus court l'emporte
 * (ex. Halloween pendant l'Automne). Aperçu sans rien publier : ajouter
 * ?theme=noel (ou ?theme=aucun) à l'adresse d'une page.
 */
(function () {
  "use strict";

  var THEMES = [
    { id: "noel", nom: "Noël", effet: "neige", periode: ["12-01", "12-26"], couleurs: ["#a51f2b", "#c9a24b", "#1d5a45"],
      desc: "Neige qui tombe doucement, guirlande lumineuse sous le menu, touches rouge et or." },
    { id: "nouvel-an", nom: "Nouvel An", effet: "confettis", periode: ["12-27", "01-06"], couleurs: ["#8a6a1c", "#f1dc9f", "#0f3247"],
      desc: "Confettis et paillettes dorées, guirlande dorée sous le menu." },
    { id: "hiver", nom: "Hiver", effet: "neige", periode: ["01-07", "03-19"], couleurs: ["#2c6a86", "#d7f0fb", "#5aa7c7"],
      desc: "Flocons de neige et bleus glacés, sans référence aux fêtes." },
    { id: "saint-valentin", nom: "Saint-Valentin", effet: "coeurs", periode: ["02-07", "02-15"], couleurs: ["#b02a52", "#f6bfd0", "#d4577b"],
      desc: "Petits cœurs qui s'envolent, touches rose framboise." },
    { id: "printemps", nom: "Printemps", effet: "petales", periode: ["03-20", "06-20"], couleurs: ["#3f7a3a", "#f5c6d6", "#d97a9a"],
      desc: "Pétales de fleurs portés par le vent, vert tendre et rose." },
    { id: "ete", nom: "Été", effet: "soleil", periode: ["06-21", "09-21"], couleurs: ["#b8501f", "#ffd98a", "#1fa0a8"],
      desc: "Reflets de soleil qui scintillent, lumière dorée sur les photos." },
    { id: "automne", nom: "Automne", effet: "feuilles", periode: ["09-22", "11-30"], couleurs: ["#9a4a17", "#f2c27a", "#c98a2c"],
      desc: "Feuilles qui tombent en tourbillonnant, roux et ambre." },
    { id: "halloween", nom: "Halloween", effet: "chauves-souris", periode: ["10-15", "11-01"], couleurs: ["#b5480f", "#5b2a86", "#1a1024"],
      desc: "Chauves-souris qui traversent l'écran, pleine lune orange, violet et citrouille." }
  ];
  window.MPCB_THEMES = THEMES;
  if (window.MPCB_THEMES_CATALOGUE) return; // l'outil de gestion n'a besoin que de la liste

  var root = document.documentElement;
  var CACHE = "mpcb-theme", PREVIEW = "mpcb-theme-apercu";
  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var current = null, fx = null;

  function byId(id) { for (var i = 0; i < THEMES.length; i++) if (THEMES[i].id === id) return THEMES[i]; return null; }
  function today() {
    var d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  function store(kind, key, val) { try { if (val == null) window[kind].removeItem(key); else window[kind].setItem(key, JSON.stringify(val)); } catch (e) {} }
  function read(kind, key) { try { return JSON.parse(window[kind].getItem(key)); } catch (e) { return null; } }

  /* Thème du jour : actif, dans ses dates ; le plus court l'emporte */
  function pick(list) {
    var t = today(), best = null, bestLen = Infinity;
    (list || []).forEach(function (p) {
      if (!p || !p.actif || !byId(p.theme)) return;
      if (p.debut && t < p.debut) return;
      if (p.fin && t > p.fin) return;
      var len = p.debut && p.fin ? (Date.parse(p.fin) - Date.parse(p.debut)) : Infinity;
      if (best === null || len < bestLen) { best = p; bestLen = len; }
    });
    return best ? { theme: best.theme, effet: best.effet !== false, fin: best.fin || "" } : null;
  }

  function ensureCss() {
    if (document.getElementById("mpcb-themes-css")) return;
    var l = document.createElement("link");
    l.id = "mpcb-themes-css"; l.rel = "stylesheet"; l.href = "/css/themes.css";
    l.onload = notify;
    document.head.appendChild(l);
  }

  function notify() { try { document.dispatchEvent(new CustomEvent("mpcb:theme")); } catch (e) {} }

  function apply(sel) {
    var key = sel ? sel.theme + "|" + sel.effet : "";
    if (key === (current || "")) return;
    current = key;
    if (fx) { fx.stop(); fx = null; }
    if (!sel) { root.removeAttribute("data-theme"); notify(); return; }
    ensureCss();
    root.setAttribute("data-theme", sel.theme);
    notify();
    if (sel.effet && !reduceMotion) {
      var start = function () { if (current === key) fx = Effects(byId(sel.theme).effet); };
      if (document.body) start(); else document.addEventListener("DOMContentLoaded", start);
    }
  }

  /* ---------------- Aperçu (?theme=…) ---------------- */
  var m = location.search.match(/[?&]theme=([a-z-]+)/);
  if (m) store("sessionStorage", PREVIEW, m[1] === "aucun" || m[1] === "fin" ? null : m[1]);
  var preview = read("sessionStorage", PREVIEW);
  if (m && m[1] === "aucun") preview = "aucun";

  if (preview && (byId(preview) || preview === "aucun")) {
    apply(preview === "aucun" ? null : { theme: preview, effet: true });
    if (preview !== "aucun") document.addEventListener("DOMContentLoaded", function () {
      var bar = document.createElement("div");
      bar.setAttribute("role", "status");
      bar.style.cssText = "position:fixed;left:16px;bottom:16px;z-index:1200;display:flex;gap:12px;align-items:center;padding:10px 16px;border-radius:999px;background:#061420;color:#fff;font:500 14px/1.3 Inter,system-ui,sans-serif;box-shadow:0 12px 30px -12px rgba(0,0,0,.5)";
      bar.innerHTML = "Aperçu du thème « " + byId(preview).nom + " »";
      var a = document.createElement("a");
      a.href = location.pathname + "?theme=fin"; a.textContent = "Quitter l'aperçu";
      a.style.cssText = "color:#9cd2e3;font-weight:600;text-decoration:underline";
      bar.appendChild(a); document.body.appendChild(bar);
    });
    return;
  }

  /* ---------------- Thème programmé ---------------- */
  var cached = read("localStorage", CACHE);
  if (cached && cached.theme && (!cached.fin || today() <= cached.fin)) apply(cached);
  fetch("/content/theme.json", { cache: "no-cache" })
    .then(function (r) { return r.ok ? r.json() : { themes: [] }; })
    .then(function (data) {
      var sel = pick(data && data.themes);
      store("localStorage", CACHE, sel);
      apply(sel);
    })
    .catch(function () {});

  /* ---------------- Effets animés ---------------- */
  function Effects(kind) {
    var canvas = document.createElement("canvas");
    canvas.className = "theme-fx";
    canvas.setAttribute("aria-hidden", "true");
    canvas.style.cssText = "position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:90";
    document.body.appendChild(canvas);
    var ctx = canvas.getContext("2d");
    var W = 0, H = 0, dpr = Math.min(window.devicePixelRatio || 1, 2);
    var parts = [], raf = 0, last = 0, running = true;
    var palette = {
      neige: ["#ffffff"],
      confettis: ["#c9a24b", "#f1dc9f", "#ffffff", "#2b6980", "#e9c46a"],
      coeurs: ["#d4577b", "#b02a52", "#f6bfd0", "#e98aa5"],
      petales: ["#f5c6d6", "#f9dbe5", "#e7a6b8", "#ffffff"],
      soleil: ["#ffe7a8", "#ffd27a", "#fff4d6"],
      feuilles: ["#b5652b", "#d9a441", "#9a4a17", "#c98a2c", "#7d6b2a"],
      "chauves-souris": ["#1a1024", "#2a1838"]
    }[kind] || ["#ffffff"];
    var rnd = function (a, b) { return a + Math.random() * (b - a); };

    function size() {
      W = window.innerWidth; H = window.innerHeight;
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    function count() {
      if (kind === "chauves-souris") return W < 700 ? 3 : 6;
      var n = Math.round(W * H / (kind === "soleil" ? 30000 : 26000));
      return Math.max(W < 700 ? 12 : 18, Math.min(n, W < 700 ? 26 : 56));
    }
    function make(initial) {
      var p = { x: rnd(0, W), y: initial ? rnd(0, H) : -20, s: rnd(0.6, 1.2), a: rnd(0, Math.PI * 2), va: rnd(-0.03, 0.03),
        ph: rnd(0, Math.PI * 2), c: palette[Math.floor(Math.random() * palette.length)], o: rnd(0.55, 0.95) };
      if (kind === "neige") { p.r = rnd(1.4, 4.2); p.vy = rnd(0.35, 1.1) * (p.r / 3); p.vx = 0; }
      else if (kind === "coeurs") { p.y = initial ? rnd(0, H) : H + 20; p.r = rnd(6, 13); p.vy = -rnd(0.35, 0.85); p.vx = 0; }
      else if (kind === "petales") { p.r = rnd(5, 9); p.vy = rnd(0.5, 1.1); p.vx = rnd(0.3, 0.9); p.x = initial ? rnd(0, W) : rnd(-W * 0.3, W); }
      else if (kind === "feuilles") { p.r = rnd(8, 15); p.vy = rnd(0.6, 1.25); p.vx = rnd(-0.3, 0.5); }
      else if (kind === "confettis") { p.r = rnd(3, 6); p.vy = rnd(0.7, 1.5); p.vx = rnd(-0.3, 0.3); p.va = rnd(-0.12, 0.12); }
      else if (kind === "soleil") { p.r = rnd(1.5, 4); p.y = initial ? rnd(0, H) : H + 10; p.vy = -rnd(0.12, 0.35); p.vx = rnd(-0.1, 0.1); p.tw = rnd(0.02, 0.05); }
      else if (kind === "chauves-souris") {
        p.dir = Math.random() < 0.5 ? 1 : -1; p.r = rnd(10, 20); p.vx = p.dir * rnd(0.9, 1.9); p.vy = 0;
        p.x = initial ? rnd(0, W) : (p.dir > 0 ? -60 : W + 60); p.y = rnd(H * 0.06, H * 0.6); p.base = p.y; p.flap = rnd(0.18, 0.3);
      }
      return p;
    }
    function heart(r) {
      ctx.beginPath();
      ctx.moveTo(0, r * 0.35);
      ctx.bezierCurveTo(-r * 1.1, -r * 0.35, -r * 0.45, -r * 1.05, 0, -r * 0.45);
      ctx.bezierCurveTo(r * 0.45, -r * 1.05, r * 1.1, -r * 0.35, 0, r * 0.35);
      ctx.fill();
    }
    function leaf(r) {
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.quadraticCurveTo(r * 0.75, -r * 0.2, 0, r);
      ctx.quadraticCurveTo(-r * 0.75, -r * 0.2, 0, -r);
      ctx.fill();
      ctx.strokeStyle = "rgba(0,0,0,0.18)"; ctx.lineWidth = 0.8;
      ctx.beginPath(); ctx.moveTo(0, -r * 0.8); ctx.lineTo(0, r * 1.15); ctx.stroke();
    }
    function bat(r, flap) {
      var w = Math.sin(flap) * 0.7 + 0.3; // battement d'ailes
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.18);
      ctx.quadraticCurveTo(-r * 0.5, -r * 0.55 * w - r * 0.2, -r * 1.25, -r * 0.35 * w);
      ctx.quadraticCurveTo(-r * 0.95, -r * 0.05, -r * 0.82, r * 0.22);
      ctx.quadraticCurveTo(-r * 0.6, r * 0.02, -r * 0.42, r * 0.22);
      ctx.quadraticCurveTo(-r * 0.25, r * 0.05, 0, r * 0.32);
      ctx.quadraticCurveTo(r * 0.25, r * 0.05, r * 0.42, r * 0.22);
      ctx.quadraticCurveTo(r * 0.6, r * 0.02, r * 0.82, r * 0.22);
      ctx.quadraticCurveTo(r * 0.95, -r * 0.05, r * 1.25, -r * 0.35 * w);
      ctx.quadraticCurveTo(r * 0.5, -r * 0.55 * w - r * 0.2, 0, -r * 0.18);
      ctx.fill();
      ctx.beginPath(); ctx.ellipse(0, 0, r * 0.18, r * 0.3, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-r * 0.14, -r * 0.22); ctx.lineTo(-r * 0.08, -r * 0.42); ctx.lineTo(0, -r * 0.24); ctx.lineTo(r * 0.08, -r * 0.42); ctx.lineTo(r * 0.14, -r * 0.22); ctx.fill();
    }
    function star(r) {
      ctx.beginPath();
      for (var i = 0; i < 8; i++) {
        var ang = i * Math.PI / 4, rr = i % 2 ? r * 0.32 : r * 1.6;
        ctx.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
      }
      ctx.closePath(); ctx.fill();
    }
    function draw(p, t) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.globalAlpha = p.o;
      ctx.fillStyle = p.c;
      if (kind === "neige") {
        ctx.beginPath(); ctx.arc(0, 0, p.r, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "rgba(43,105,128,0.28)"; ctx.lineWidth = 0.7; ctx.stroke();
      } else if (kind === "coeurs") {
        ctx.rotate(Math.sin(p.ph + t * 0.002) * 0.25); heart(p.r);
      } else if (kind === "petales") {
        ctx.rotate(p.a); ctx.scale(1, Math.abs(Math.cos(p.ph + t * 0.003)) * 0.8 + 0.2);
        ctx.beginPath(); ctx.ellipse(0, 0, p.r, p.r * 0.55, 0, 0, Math.PI * 2); ctx.fill();
      } else if (kind === "feuilles") {
        ctx.rotate(p.a); ctx.scale(Math.cos(p.ph + t * 0.0025), 1); leaf(p.r);
      } else if (kind === "confettis") {
        ctx.rotate(p.a); ctx.scale(1, Math.cos(p.ph + t * 0.006));
        if (p.s > 1) star(p.r * 0.7); else ctx.fillRect(-p.r / 2, -p.r, p.r, p.r * 2);
      } else if (kind === "soleil") {
        ctx.globalAlpha = p.o * (0.45 + 0.55 * Math.abs(Math.sin(p.ph + t * p.tw * 0.05)));
        star(p.r);
        ctx.globalAlpha *= 0.35; ctx.beginPath(); ctx.arc(0, 0, p.r * 3, 0, Math.PI * 2); ctx.fill();
      } else if (kind === "chauves-souris") {
        ctx.scale(p.dir, 1); bat(p.r, p.ph + t * p.flap * 0.06);
      }
      ctx.restore();
    }
    function step(t) {
      if (!running) return;
      raf = requestAnimationFrame(step);
      var dt = last ? Math.min((t - last) / 16.7, 3) : 1; last = t;
      ctx.clearRect(0, 0, W, H);
      for (var i = 0; i < parts.length; i++) {
        var p = parts[i];
        p.ph += 0.01 * dt; p.a += p.va * dt;
        if (kind === "chauves-souris") {
          p.x += p.vx * dt; p.y = p.base + Math.sin(p.ph * 2.2) * 26;
          if ((p.dir > 0 && p.x > W + 80) || (p.dir < 0 && p.x < -80)) parts[i] = make(false);
        } else {
          p.x += (p.vx + Math.sin(p.ph * 1.3) * (kind === "neige" ? 0.35 : 0.5)) * dt;
          p.y += p.vy * dt;
          if (p.y > H + 30 || p.y < -40 || p.x > W + 40 || p.x < -60) parts[i] = make(false);
        }
        draw(parts[i], t);
      }
    }
    function onVis() {
      if (document.hidden) { running = false; cancelAnimationFrame(raf); }
      else if (!running) { running = true; last = 0; raf = requestAnimationFrame(step); }
    }
    size();
    for (var i = 0, n = count(); i < n; i++) parts.push(make(true));
    var onResize = function () {
      size();
      var n = count();
      while (parts.length < n) parts.push(make(true));
      parts.length = n;
    };
    window.addEventListener("resize", onResize);
    document.addEventListener("visibilitychange", onVis);
    raf = requestAnimationFrame(step);
    return {
      stop: function () {
        running = false; cancelAnimationFrame(raf);
        window.removeEventListener("resize", onResize);
        document.removeEventListener("visibilitychange", onVis);
        if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
      }
    };
  }
})();
