/* Enregistre une page vue ou une action d'un visiteur (appel, email, demande…).
 * Appelée par js/main.js avec navigator.sendBeacon — voir netlify/lib/audience.mjs. */
import { getStore } from "@netlify/blobs";
import {
  STORE, parisDate, cleanPath, cleanHost, cleanText, cleanAction, deviceOf,
  isBot, hitKey, dailySalt, sha256
} from "../lib/audience.mjs";

const OK = () => new Response(null, { status: 204, headers: { "cache-control": "no-store" } });

export default async (req, context) => {
  if (req.method !== "POST") return new Response("Méthode non autorisée", { status: 405 });
  // Les aperçus (deploy previews) partagent le magasin de production : on n'y enregistre rien.
  if (context.deploy && context.deploy.context && context.deploy.context !== "production" && context.deploy.context !== "dev") return OK();

  const ua = req.headers.get("user-agent") || "";
  if (isBot(ua)) return OK();
  // Uniquement les visites venues du site lui-même
  const origin = req.headers.get("origin") || req.headers.get("referer") || "";
  const host = new URL(req.url).hostname;
  try { if (origin && new URL(origin).hostname !== host) return OK(); } catch { return OK(); }

  let body;
  try {
    const text = await req.text();
    if (text.length > 2000) return OK();
    body = JSON.parse(text);
  } catch { return OK(); }

  const kind = body.k === "e" ? "e" : "v";
  const action = kind === "e" ? cleanAction(body.e) : "";
  if (kind === "e" && !action) return OK();

  const date = parisDate();
  const store = getStore(STORE);
  const salt = await dailySalt(store, date);
  const visitor = (await sha256(`${salt}|${context.ip || ""}|${ua}`)).slice(0, 12);
  const src = cleanHost(body.r);
  const geo = context.geo || {};

  const hit = {
    k: kind,
    id: visitor,
    s: body.s ? 1 : 0,
    p: cleanPath(body.p),
    src: src && src !== host.replace(/^www\./, "") ? src : "",
    d: deviceOf(body.w),
    c: cleanText(geo.country && geo.country.code, 2).toUpperCase(),
    v: cleanText(geo.city, 50),
    e: action,
    l: cleanText(body.l, 80)
  };
  await store.set(hitKey(date, hit), "");
  return OK();
};

export const config = { path: "/api/hit", method: "POST" };
