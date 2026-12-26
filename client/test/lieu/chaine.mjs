// T381 : ce qu'un lieu doit déclarer pour s'ouvrir derrière un autre (docs/domaines/zones.md, « Chained zones »). Lu par la règle
// `catalogue` du contrôle des lieux et par zones-chaine.test.mjs.
import { boiteAire } from '@shared/zones';

/** Distance entre deux portes d'une même zone au-delà de laquelle l'une part sans qu'on le voie quand l'autre charge (VUE_M +
 *  REGLES.PRES). Plus près, elles doivent se cacher l'une à l'autre, à SEPAREES m au moins (sinon aucune des deux zones ne cède). */
export const ENTRE_PORTES = 210, SEPAREES = 70;
/** Vrai si un joueur à la porte de a voit celle de b (celle-ci sur 8 m de part et d'autre), les bords des aires étant des murs. */
function enVue(zones, a, b) {
  const px = a.x - a.nx * 1.5, py = a.y - a.ny * 1.5;
  return [0, 8, -8].some(k => { const dx = b.x - b.ny * k - px, dy = b.y + b.nx * k - py, n = Math.ceil(Math.hypot(dx, dy) / 2);
    for (let i = 1; i < n; i++) if (!zones.some(z => dans(z, px + dx * i / n, py + dy * i / n, 0))) return false; return true; });
}
const dans = (z, x, y, m = 1) => z.aire.map(boiteAire).some(b => { const dx = x - b.x, dy = y - b.y, c = b.ca ?? 1, s = b.sa ?? 0; return Math.abs(dx * c + dy * s) <= b.hw - m && Math.abs(dy * c - dx * s) <= b.hh - m; });
/** `garees(nom)` : vrai si le lieu a des voitures garées prenables. */
export function defautsChaine(zones, garees = () => false) {
  const faux = [], dire = (z, t) => faux.push(`${z.nom} : ${t}`);
  zones.forEach((z, k) => {
    if (z.parent === undefined) { if (z.fermeture === 'barriere') dire(z, 'fermeture barriere sans parent'); return; }
    const p = zones.find(q => q.nom === z.parent);
    if (!p || zones.indexOf(p) >= k) { dire(z, `parent ${z.parent} absent ou rangé après elle (rang)`); return; }
    if (z.fermeture !== 'barriere' || z.porte !== -2) dire(z, 'fermeture barriere et porte -2 attendues');
    if (z.proto < p.proto) dire(z, `proto ${z.proto} sous celui de ${p.nom} (${p.proto})`);
    // T494 : derrière un lieu à pied, une voiture ne vient pas du parent : il lui faut des voitures garées ou une autre porte carrossable
    if (p.pietons && !z.pietons && !garees(z.nom) && !zones.some(q => q.parent === z.nom && !q.pietons)) dire(z, `ouverte aux voitures derrière ${p.nom}, à pied, sans voiture garée ni autre porte carrossable`);
    if (Math.abs(Math.hypot(z.nx, z.ny) - 1) > 1e-4) dire(z, 'direction de porte non normée');
    // une voiture (1 m de rayon) tient des deux côtés de la porte dans l'aire qu'elle quitte et dans celle où elle entre
    if (!dans(p, z.x - z.nx * 1.5, z.y - z.ny * 1.5)) dire(z, `porte hors de l'aire de ${p.nom}`);
    if (dans(p, z.x, z.y)) dire(z, `l'aire de ${p.nom} dépasse sa porte de plus d'un mètre : on y entrerait la barrière dressée`);
    if (!dans(z, z.x - z.nx * 1.5, z.y - z.ny * 1.5) || !dans(z, z.x + z.nx * 2, z.y + z.ny * 2)) dire(z, 'porte hors de son aire (3 m de recouvrement en deçà de la porte)');
    const autres = [...(p.parent === undefined ? [] : [p]), ...zones.filter(q => q !== z && q.parent === z.parent)];
    for (const q of autres) { const d = Math.hypot(q.x - z.x, q.y - z.y);
      if (d < SEPAREES || (d < ENTRE_PORTES && (enVue(zones, z, q) || enVue(zones, q, z)))) dire(z, `porte à ${Math.round(d)} m de celle de ${q.nom} : ${ENTRE_PORTES} m, ou ${SEPAREES} m et cachées l'une à l'autre`); }
    let dite = z; while (dite && dite.sansPlace === undefined) dite = zones.find(q => q.nom === dite.parent);
    if (!dite) dire(z, 'sansPlace à déclarer : profondeur d\'où la place ne se voit plus');
  });
  return faux;
}
