/* Mesure d'audience de Mon Petit Coin de Bretagne — logique commune aux fonctions.
 *
 * Principe (sans cookie, anonyme) :
 * - chaque page vue ou action (appel, email, demande…) est enregistrée comme une
 *   entrée à part dans le magasin Netlify Blobs « audience », sous une clé qui
 *   contient toute l'information : on n'écrit jamais deux fois au même endroit
 *   (pas de compteur partagé, donc pas de conflit entre visiteurs simultanés) ;
 * - le visiteur n'est reconnu que pendant une journée, par une empreinte
 *   (adresse IP + navigateur + « sel » aléatoire du jour) ; le sel est effacé le
 *   lendemain, l'empreinte devient alors impossible à relier à qui que ce soit ;
 * - chaque nuit, la fonction planifiée résume la veille (jour/AAAA-MM-JJ) et efface
 *   les entrées détaillées.
 *
 * Clés du magasin :
 *   h/AAAA-MM-JJ/<horodatage>|<type>|<visiteur>|<nouvelle session>|<page>|<provenance>|<appareil>|<pays>|<ville>|<action>|<libellé>
 *   jour/AAAA-MM-JJ            résumé d'une journée (JSON)
 *   sel/AAAA-MM-JJ             sel du jour
 *   demandes/<date ISO>-<x>    demande de séjour reçue (JSON : chambre, dates, provenance — ni nom ni email)
 */

export const STORE = "audience";
export const TZ = "Europe/Paris";

const FIELDS = ["t", "k", "id", "s", "p", "src", "d", "c", "v", "e", "l"];
const ACTIONS = ["tel", "mail", "booking", "reserver", "formulaire", "itineraire", "annonce-vue", "annonce-clic"];

/* ---------- Dates (jours à l'heure de Paris) ---------- */
const dayFmt = new Intl.DateTimeFormat("fr-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" });
export function parisDate(d = new Date()) { return dayFmt.format(d); }
export function addDays(iso, n) {
  const d = new Date(iso + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export function daysBetween(from, to) {
  const out = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
}

/* ---------- Nettoyage des valeurs reçues du navigateur ---------- */
export function cleanPath(p) {
  p = String(p || "/").split(/[?#]/)[0].toLowerCase();
  if (!p.startsWith("/")) p = "/" + p;
  p = p.replace(/[^a-z0-9/._-]/g, "").replace(/\/{2,}/g, "/").slice(0, 100);
  if (p === "/index.html") p = "/";
  if (p.endsWith("/index.html")) p = p.slice(0, -10);
  return p || "/";
}
export function cleanHost(h) {
  h = String(h || "").toLowerCase().trim();
  if (!h) return "";
  try { if (/^[a-z][a-z0-9+.-]*:\/\//.test(h)) h = new URL(h).hostname; } catch { return ""; }
  return h.replace(/^www\./, "").replace(/[^a-z0-9.-]/g, "").slice(0, 80);
}
export function cleanText(s, max) {
  return String(s || "").normalize("NFC").replace(/[\u0000-\u001f|]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
}
export function deviceOf(width) {
  const w = Number(width) || 0;
  return w && w < 700 ? "m" : w && w < 1100 ? "t" : "o";
}
export function cleanAction(e) {
  e = String(e || "");
  return ACTIONS.includes(e) ? e : "";
}

const BOT = /bot|crawl|spider|slurp|scrape|headless|lighthouse|pagespeed|preview|facebookexternalhit|embedly|whatsapp|monitor|uptime|curl|wget|python|httpclient|java\//i;
export function isBot(ua) { return !ua || BOT.test(ua); }

/* ---------- Clé d'une entrée ---------- */
export function hitKey(date, hit) {
  const stamp = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const parts = FIELDS.map((f) => (f === "t" ? stamp : encodeURIComponent(hit[f] == null ? "" : String(hit[f]))));
  return `h/${date}/` + parts.join("|");
}
export function parseHitKey(key) {
  const rest = key.slice(key.indexOf("/", 2) + 1);
  const parts = rest.split("|");
  if (parts.length !== FIELDS.length) return null;
  const hit = {};
  FIELDS.forEach((f, i) => { try { hit[f] = decodeURIComponent(parts[i]); } catch { hit[f] = ""; } });
  return hit;
}

/* ---------- Sources de trafic ---------- */
const SOURCES = [
  [/(^|\.)google\.|googlequicksearchbox/, "Google"],
  [/(^|\.)bing\.com$/, "Bing"],
  [/qwant|duckduckgo|ecosia|yahoo|search\.brave|lilo\.org|startpage|yandex|baidu/, "Autres moteurs de recherche"],
  [/(^|\.)booking\.com$/, "Booking.com"],
  [/facebook|fb\.com|fb\.me/, "Facebook"],
  [/instagram/, "Instagram"],
  [/tripadvisor/, "Tripadvisor"],
  [/airbnb/, "Airbnb"],
  [/(^|\.)t\.co$|twitter|x\.com$/, "X (Twitter)"],
  [/linkedin|lnkd\.in/, "LinkedIn"],
  [/pinterest/, "Pinterest"],
  [/mail\.|outlook|gmail|webmail|newsletter/, "Emails"]
];
export function sourceLabel(src) {
  if (!src) return "Accès direct";
  for (const [re, label] of SOURCES) if (re.test(src)) return label;
  return "Autres sites";
}

/* ---------- Résumé d'une journée ---------- */
export function emptyDay(date) {
  return {
    date, vues: 0, visiteurs: 0, sessions: 0,
    pages: {}, entrees: {}, sources: {}, sites: {}, appareils: { m: 0, t: 0, o: 0 },
    pays: {}, villes: {}, actions: {}, annonces: {}
  };
}
const inc = (obj, key, n = 1) => { if (key) obj[key] = (obj[key] || 0) + n; };

export function summarizeHits(date, hits) {
  const day = emptyDay(date);
  const ids = new Set();
  for (const h of hits) {
    if (!h) continue;
    if (h.id) ids.add(h.id);
    if (h.k === "v") {
      day.vues++;
      inc(day.pages, h.p);
      if (h.s === "1") {
        day.sessions++;
        inc(day.entrees, h.p);
        inc(day.sources, sourceLabel(h.src));
        if (h.src) inc(day.sites, h.src);
        if (h.d in day.appareils) day.appareils[h.d]++;
        inc(day.pays, h.c);
        if (h.v) inc(day.villes, h.v);
      }
    } else if (h.k === "e" && h.e) {
      if (h.e === "annonce-vue" || h.e === "annonce-clic") {
        const a = day.annonces[h.l || "Annonce"] || (day.annonces[h.l || "Annonce"] = { vues: 0, clics: 0 });
        a[h.e === "annonce-vue" ? "vues" : "clics"]++;
      } else {
        inc(day.actions, h.e);
      }
    }
  }
  day.visiteurs = ids.size;
  return day;
}

/* Additionne deux résumés (même jour : entrées arrivées après le résumé de la nuit) */
export function mergeDays(a, b) {
  const out = emptyDay(a.date || b.date);
  for (const k of ["vues", "visiteurs", "sessions"]) out[k] = (a[k] || 0) + (b[k] || 0);
  for (const k of ["pages", "entrees", "sources", "sites", "appareils", "pays", "villes", "actions"]) {
    for (const src of [a[k] || {}, b[k] || {}]) for (const [key, n] of Object.entries(src)) out[k][key] = (out[k][key] || 0) + n;
  }
  for (const src of [a.annonces || {}, b.annonces || {}]) {
    for (const [label, v] of Object.entries(src)) {
      const t = out.annonces[label] || (out.annonces[label] = { vues: 0, clics: 0 });
      t.vues += v.vues || 0; t.clics += v.clics || 0;
    }
  }
  return out;
}

/* ---------- Lecture / écriture dans le magasin ---------- */
export async function listKeys(store, prefix) {
  const { blobs } = await store.list({ prefix });
  return blobs.map((b) => b.key);
}

export async function rawDay(store, date) {
  const keys = await listKeys(store, `h/${date}/`);
  return { keys, day: keys.length ? summarizeHits(date, keys.map(parseHitKey)) : null };
}

/* Sel du jour : créé une seule fois (onlyIfNew), puis relu */
const saltCache = new Map();
export async function dailySalt(store, date) {
  if (saltCache.has(date)) return saltCache.get(date);
  const fresh = crypto.randomUUID() + crypto.randomUUID();
  const { modified } = await store.set(`sel/${date}`, fresh, { onlyIfNew: true });
  const salt = modified ? fresh : await store.get(`sel/${date}`, { consistency: "strong" });
  if (salt) { saltCache.clear(); saltCache.set(date, salt); }
  return salt || fresh;
}

export async function sha256(text) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}

/* Exécute des promesses par paquets (le magasin n'aime pas des centaines d'appels simultanés) */
export async function inBatches(items, size, fn) {
  const out = [];
  for (let i = 0; i < items.length; i += size) out.push(...(await Promise.all(items.slice(i, i + size).map(fn))));
  return out;
}

/* Résumés d'une période : résumé de nuit + entrées pas encore résumées */
export async function loadDays(store, from, to) {
  const summaries = new Set(await listKeys(store, "jour/"));
  const dirs = await store.list({ prefix: "h/", directories: true });
  const rawDates = new Set((dirs.directories || []).map((d) => d.replace(/^h\//, "").replace(/\/$/, "")));
  const dates = daysBetween(from, to);
  const days = await inBatches(dates, 24, async (date) => {
    let day = null;
    if (summaries.has(`jour/${date}`)) day = await store.get(`jour/${date}`, { type: "json" });
    if (rawDates.has(date)) {
      const raw = (await rawDay(store, date)).day;
      if (raw) day = day ? mergeDays(day, raw) : raw;
    }
    return day || emptyDay(date);
  });
  return { days, first: [...summaries].map((k) => k.slice(5)).concat([...rawDates]).sort()[0] || null };
}

export async function loadDemandes(store) {
  const keys = (await listKeys(store, "demandes/")).sort();
  return keys.map((k) => {
    const iso = k.slice(9, 33);
    const t = Date.parse(iso);
    return { key: k, date: isNaN(t) ? null : parisDate(new Date(t)), iso };
  }).filter((d) => d.date);
}
