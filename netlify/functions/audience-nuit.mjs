/* Chaque nuit : résume les journées passées, efface les entrées détaillées et les
 * sels des jours précédents (les empreintes de visiteurs deviennent anonymes).
 * 2 h 17 UTC = 3 h 17 à Paris en hiver, 4 h 17 en été. */
import { getStore } from "@netlify/blobs";
import { STORE, parisDate, rawDay, mergeDays, listKeys, inBatches } from "../lib/audience.mjs";

export default async () => {
  const store = getStore(STORE);
  const today = parisDate();
  const dirs = await store.list({ prefix: "h/", directories: true });
  const dates = (dirs.directories || []).map((d) => d.replace(/^h\//, "").replace(/\/$/, "")).filter((d) => d < today).sort();
  for (const date of dates) {
    const { keys, day } = await rawDay(store, date);
    if (!day) continue;
    const before = await store.get(`jour/${date}`, { type: "json", consistency: "strong" });
    await store.setJSON(`jour/${date}`, before ? mergeDays(before, day) : day);
    await inBatches(keys, 25, (k) => store.delete(k));
    console.log(`Résumé du ${date} : ${day.vues} pages vues, ${day.visiteurs} visiteurs`);
  }
  const salts = (await listKeys(store, "sel/")).filter((k) => k.slice(4) < today);
  await inBatches(salts, 25, (k) => store.delete(k));
};

export const config = { schedule: "17 2 * * *" };
