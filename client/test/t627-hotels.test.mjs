// T627 : les quatorze hôtels des Maréchaux de la place de l'Étoile sont montés sur l'atlas des façades (tools/lieux/commun/hittorff.py),
// dans les murs du lieu : pièces de l'atlas (porte-fenêtre à imposte, pilastre cannelé), comble de zinc à joints debout. Sur le paquet v3
// (hôtels en aplats dans les volumes) trois des quatre essais échouent, rejoués le 27 déc. : aucune de ces pièces n'y est lue (le premier ne lit que la fiche).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { charger } from './lieu/index.mjs';

const fiche = JSON.parse(readFileSync(new URL('../../tools/lieux/etoile/fiche.json', import.meta.url), 'utf8')), ST = fiche.paquet.style;
// repère du lieu (origine à la porte, cap 180°) vers le jeu ; atlas des façades : 23 m sur 46 (tools/map/zones_royale_facades.py)
const [X0, Y0] = ST.repere, jeu = ([x, y]) => ({ x: X0 - y, y: Y0 + x }), AL = 23, AH = 46;
const HOTELS = ST.volumes.find(v => v.genre === 'marechal').dans.map(jeu);
// pièces de l'atlas, en mètres (facade_gare.py : Z0 = 28,5 ; zones_royale_facades.py : zinc de 43,9 à 45)
// T683 : ardoise à lucarnes de 40,2 à 43,9, une lucarne peinte par travée de 3,83 m
const BAIE = [6, 7.8, 28.5, 31.5], CANNELE = [8, 8.8, 28.5, 31.5], ARDOISE = [-1, 99, 40.2, 43.9], TRAVEE = 23 / 6;
const lu = charger('etoile').then(({ paquet: P }) => {
  const r = [];
  for (const m of P.mailles.filter(m => /etoile-murs/.test(m.nom))) {
    const p = m.att.position.a, t = m.att.uv.a;
    for (let i = 0; i + 2 < m.idx.length; i += 3) r.push([0, 1, 2].map(k => { const j = m.idx[i + k]; return { x: p[3 * j], y: -p[3 * j + 2], z: p[3 * j + 1], u: t[2 * j] * AL, v: t[2 * j + 1] * AH }; }));
  }
  return { murs: r, noms: P.mailles.map(m => m.nom) };
});
const dans = ([u0, u1, v0, v1]) => T => T.every(q => q.u >= u0 && q.u <= u1 && q.v >= v0 && q.v <= v1);
const pres = (h, d) => T => T.every(q => Math.hypot(q.x - h.x, q.y - h.y) < d);

describe("T627 : les hôtels des Maréchaux sur l'atlas des façades", () => {
  it('quatorze emprises au relevé de la fiche (T702 : douze hôtels, deux paires se touchent)', () => { expect(HOTELS.length).toBe(14); });
  // T683 (photos de l'anneau, docs/details-etoile-photos.md §3) : haut comble d'ardoise à lucarnes à la place de la balustrade et du zinc bas.
  // T702 : un pan d'ardoise par travée, pris entre deux lucarnes peintes de l'atlas (les lucarnes sont en relief : t702-hotels.test.mjs).
  it("chaque hôtel a son brisis d'ardoise nue, du dessus de la corniche (15 m) à 18,9 m, un pan par travée, et plus de balustrade", async () => {
    const { murs } = await lu, brisis = murs.filter(dans(ARDOISE)).filter(T => Math.max(...T.map(q => q.z)) > 18.89 && Math.min(...T.map(q => q.z)) < 15.01);
    // hittorff.py, `NU` : l'ardoise sans lucarne peinte, entre la fin de l'une et le début de la suivante
    expect(brisis.filter(T => T.some(q => q.u < 0.5 * TRAVEE + 1.04 || q.u > 1.5 * TRAVEE - 0.97)).length).toBe(0);
    // le bord bas d'un pan : le triangle à deux sommets à 15 m
    for (const h of HOTELS) expect(brisis.filter(T => T.filter(q => q.z < 15.01).length === 2 && T.some(q => Math.hypot(q.x - h.x, q.y - h.y) < 30)).length).toBeGreaterThanOrEqual(12);
    const balustres = murs.filter(dans([9, 15, 28.5, 29.5])).filter(T => HOTELS.some(h => pres(h, 30)(T)) && Math.min(...T.map(q => q.z)) > 14.99);
    expect(balustres.length).toBe(0);
  });
  it("chaque hôtel a ses portes-fenêtres à imposte au rez-de-chaussée (0 à 4,2 m) et ses pilastres cannelés sur deux étages", async () => {
    const { murs } = await lu, portes = murs.filter(dans(BAIE)).filter(T => Math.max(...T.map(q => q.z)) < 4.21), pilastres = murs.filter(dans(CANNELE)).filter(T => Math.min(...T.map(q => q.z)) > 5.4 && Math.max(...T.map(q => q.z)) < 14.31);
    for (const h of HOTELS) { expect(portes.filter(pres(h, 26)).length).toBeGreaterThanOrEqual(2 * 8); expect(pilastres.filter(pres(h, 26)).length).toBeGreaterThanOrEqual(2 * 5); }
    // les fronts font l'anneau, de 129 à 138 m du centre de l'Arc (docs/details-arc.md) : la porte-fenêtre la plus proche de chaque hôtel
    const CX = -2124.7, CY = -3.5, fronts = HOTELS.map(h => Math.min(...portes.filter(pres(h, 26)).flat().map(q => Math.hypot(q.x - CX, q.y - CY))));
    expect(Math.min(...fronts)).toBeGreaterThan(129); expect(Math.max(...fronts)).toBeLessThan(138);
  });
  it('les hôtels ne sont plus dans les volumes en aplats : aucun mur de volume entre 5 et 15 m de haut dans leur emprise', async () => {
    const { paquet: P } = await charger('etoile'); let n = 0;
    for (const m of P.mailles.filter(m => /etoile-volumes\d$/.test(m.nom))) {
      const p = m.att.position.a;
      for (let i = 0; i + 2 < m.idx.length; i += 3) { const S = [0, 1, 2].map(k => { const j = m.idx[i + k]; return { x: p[3 * j], y: -p[3 * j + 2], z: p[3 * j + 1] }; }); if (S.every(q => q.z > 5 && q.z < 15) && HOTELS.some(h => pres(h, 26)(S))) n++; }
    }
    expect(n).toBe(0);
  });
});
