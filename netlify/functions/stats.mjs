/* Statistiques pour le tableau de bord de l'outil de gestion (/admin).
 * Accès réservé : la clé GitHub de l'outil doit pouvoir modifier le dépôt du site.
 * GET /api/stats?jours=7|30|90|365 */
import { getStore } from "@netlify/blobs";
import { STORE, parisDate, addDays, loadDays, loadDemandes, mergeDays, emptyDay, sha256, inBatches } from "../lib/audience.mjs";

const REPO = "Valentin-mttrd/mon-petit-coin-de-bretagne";
const verified = new Map(); // empreinte de la clé -> expiration

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "private, no-store" } });
}

async function authorized(req) {
  const m = (req.headers.get("authorization") || "").match(/^Bearer\s+(\S{20,})$/);
  if (!m) return false;
  const fp = await sha256(m[1]);
  if ((verified.get(fp) || 0) > Date.now()) return true;
  const r = await fetch(`https://api.github.com/repos/${REPO}`, {
    headers: { authorization: `Bearer ${m[1]}`, accept: "application/vnd.github+json", "user-agent": "mpcb-stats" }
  });
  if (!r.ok) return false;
  const repo = await r.json();
  let ok = !!(repo.permissions && (repo.permissions.push || repo.permissions.admin || repo.permissions.maintain));
  if (!repo.permissions) {
    // Certaines clés ne renvoient pas les droits : on vérifie alors que c'est bien le propriétaire du dépôt
    const u = await fetch("https://api.github.com/user", { headers: { authorization: `Bearer ${m[1]}`, accept: "application/vnd.github+json", "user-agent": "mpcb-stats" } });
    ok = u.ok && (await u.json()).login === REPO.split("/")[0];
  }
  if (ok) verified.set(fp, Date.now() + 10 * 60 * 1000);
  return ok;
}

const top = (obj, n) => Object.entries(obj || {}).sort((a, b) => b[1] - a[1]).slice(0, n);

function totals(days, demandesParJour) {
  const t = { vues: 0, visiteurs: 0, sessions: 0, demandes: 0, appels: 0, mails: 0, booking: 0, reserver: 0, itineraire: 0 };
  for (const d of days) {
    t.vues += d.vues; t.visiteurs += d.visiteurs; t.sessions += d.sessions;
    t.demandes += Math.max(demandesParJour[d.date] || 0, d.actions.formulaire || 0);
    t.appels += d.actions.tel || 0; t.mails += d.actions.mail || 0; t.booking += d.actions.booking || 0;
    t.reserver += d.actions.reserver || 0; t.itineraire += d.actions.itineraire || 0;
  }
  return t;
}

export default async (req) => {
  if (!(await authorized(req))) return json({ erreur: "Accès refusé" }, 401);
  const url = new URL(req.url);
  const n = [7, 30, 90, 365].includes(Number(url.searchParams.get("jours"))) ? Number(url.searchParams.get("jours")) : 30;
  const store = getStore(STORE);
  const fin = parisDate(), debut = addDays(fin, -(n - 1));
  const finAvant = addDays(debut, -1), debutAvant = addDays(finAvant, -(n - 1));

  const [periode, avant, demandes] = await Promise.all([
    loadDays(store, debut, fin), loadDays(store, debutAvant, finAvant), loadDemandes(store)
  ]);
  const parJour = {};
  for (const d of demandes) parJour[d.date] = (parJour[d.date] || 0) + 1;

  const total = periode.days.reduce((acc, d) => mergeDays(acc, d), emptyDay(""));
  const recentes = demandes.filter((d) => d.date >= debut).slice(-15).reverse();
  const details = await inBatches(recentes, 10, async (d) => {
    const data = await store.get(d.key, { type: "json" }).catch(() => null);
    return data ? { recue: d.iso, ...data } : null;
  });

  return json({
    debut, fin, jours: n,
    depuis: periode.first,
    serie: periode.days.map((d) => ({
      date: d.date, visiteurs: d.visiteurs, vues: d.vues,
      demandes: Math.max(parJour[d.date] || 0, d.actions.formulaire || 0), appels: d.actions.tel || 0
    })),
    totaux: totals(periode.days, parJour),
    precedent: totals(avant.days, parJour),
    pages: top(total.pages, 12),
    entrees: top(total.entrees, 8),
    sources: top(total.sources, 12),
    sites: top(total.sites, 10),
    appareils: total.appareils,
    pays: top(total.pays, 8),
    villes: top(total.villes, 10),
    annonces: Object.entries(total.annonces).map(([titre, v]) => ({ titre, vues: v.vues, clics: v.clics })).sort((a, b) => b.vues - a.vues),
    demandesRecentes: details.filter(Boolean)
  });
};

export const config = { path: "/api/stats", method: "GET" };
