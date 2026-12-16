/* Déclenchée par Netlify à chaque demande envoyée avec le formulaire « reservation »
 * (contact.html), après le filtre anti-spam. On garde pour le tableau de bord la
 * chambre, les dates et la provenance — ni le nom, ni l'email, ni le message, qui
 * restent dans l'email reçu et dans l'espace Formulaires de Netlify. */
import { getStore } from "@netlify/blobs";
import { STORE, cleanText } from "../lib/audience.mjs";

export default async (req) => {
  let payload;
  try { ({ payload } = await req.json()); } catch { return new Response("", { status: 400 }); }
  if (!payload || (payload.form_name && payload.form_name !== "reservation")) return new Response(null, { status: 204 });
  const data = payload.data || {};
  const recue = new Date(Date.parse(payload.created_at) || Date.now()).toISOString();
  await getStore(STORE).setJSON(`demandes/${recue}-${Math.random().toString(36).slice(2, 6)}`, {
    chambre: cleanText(data.chambre, 80),
    arrivee: cleanText(data.arrivee, 60),
    depart: cleanText(data.depart, 60),
    origine: cleanText(data.origine, 160)
  });
  return new Response(null, { status: 204 });
};
