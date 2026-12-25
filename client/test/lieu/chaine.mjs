// T381 : ce qu'un lieu doit déclarer pour s'ouvrir derrière un autre (docs/domaines/zones.md, « Chained zones »). Lu par la règle
// `catalogue` du contrôle des lieux et par zones-chaine.test.mjs.
import { boiteAire } from '@shared/zones';

/** Distance entre deux portes d'une même zone sous laquelle l'une se verrait partir quand l'autre charge (VUE_M + REGLES.PRES). */
export const ENTRE_PORTES = 210;
const dans = (z, x, y) => z.aire.map(boiteAire).some(b => { const dx = x - b.x, dy = y - b.y, c = b.ca ?? 1, s = b.sa ?? 0; return Math.abs(dx * c + dy * s) <= b.hw - 1 && Math.abs(dy * c - dx * s) <= b.hh - 1; });
export function defautsChaine(zones) {
  const faux = [], dire = (z, t) => faux.push(`${z.nom} : ${t}`);
  zones.forEach((z, k) => {
    if (z.parent === undefined) { if (z.fermeture === 'barriere') dire(z, 'fermeture barriere sans parent'); return; }
    const p = zones.find(q => q.nom === z.parent);
    if (!p || zones.indexOf(p) >= k) { dire(z, `parent ${z.parent} absent ou rangé après elle (rang)`); return; }
    if (z.fermeture !== 'barriere' || z.porte !== -2) dire(z, 'fermeture barriere et porte -2 attendues');
    if (z.proto < p.proto) dire(z, `proto ${z.proto} sous celui de ${p.nom} (${p.proto})`);
    if (p.pietons && !z.pietons) dire(z, `ouverte aux voitures derrière ${p.nom}, à pied`);
    if (Math.abs(Math.hypot(z.nx, z.ny) - 1) > 1e-4) dire(z, 'direction de porte non normée');
    // une voiture (1 m de rayon) tient des deux côtés de la porte dans l'aire qu'elle quitte et dans celle où elle entre
    if (!dans(p, z.x - z.nx * 1.5, z.y - z.ny * 1.5)) dire(z, `porte hors de l'aire de ${p.nom}`);
    if (dans(p, z.x, z.y)) dire(z, `l'aire de ${p.nom} dépasse sa porte de plus d'un mètre : on y entrerait la barrière dressée`);
    if (!dans(z, z.x - z.nx * 1.5, z.y - z.ny * 1.5) || !dans(z, z.x + z.nx * 2, z.y + z.ny * 2)) dire(z, 'porte hors de son aire (3 m de recouvrement en deçà de la porte)');
    const autres = [...(p.parent === undefined ? [] : [p]), ...zones.filter(q => q !== z && q.parent === z.parent)];
    for (const q of autres) if (Math.hypot(q.x - z.x, q.y - z.y) < ENTRE_PORTES) dire(z, `porte à moins de ${ENTRE_PORTES} m de celle de ${q.nom}`);
    if (z.sansPlace === undefined && p.sansPlace === undefined) dire(z, 'sansPlace à déclarer : profondeur d\'où la place ne se voit plus');
  });
  return faux;
}
