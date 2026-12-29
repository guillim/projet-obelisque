// T702, étape 2 : les fronts des hôtels des Maréchaux lus sur le paquet : sept travées par front de 20 m, groupées 2 + 3 + 2 (photos,
// docs/details-etoile-photos.md §3), une lucarne en relief dans l'axe de chacune, et plus de pignon nu au bout des avenues vues de l'anneau.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { charger } from './lieu/index.mjs';

const fiche = JSON.parse(readFileSync(new URL('../../tools/lieux/etoile/fiche.json', import.meta.url), 'utf8')), ST = fiche.paquet.style;
// repère du lieu vers le jeu ; atlas des façades : 23 m sur 46 ; centre de l'Arc (docs/details-arc.md)
const [X0, Y0] = ST.repere, AL = 23, AH = 46, CX = -2124.7, CY = -3.5;
const HOTELS = ST.volumes.find(v => v.genre === 'marechal').dans.map(([x, y]) => ({ x: X0 - y, y: Y0 + x }));
// pièces de l'atlas, en mètres : imposte en éventail (facade_gare.py), ardoise à lucarnes et croisées (maisons.py)
const BAIE = [6, 7.8, 28.5, 31.5], ARDOISE = [-1, 99, 40.2, 43.9];
// hittorff.py : sommet du cintre d'une arcade (3,5 + 0,68) et du fronton d'une lucarne (15,35 + 0,8 × 2,64)
const CINTRE = 4.18, FRONTON = 17.462;
// les trois pignons nus de la v11, d'un bout à l'autre, en coordonnées du jeu ; le premier est celui qu'on voit de (-2240 ; -3,5)
const PIGNONS = [[[-2294.3, 33.8], [-2290.6, 47.2]], [[-2281.3, -77.8], [-2291.0, -52.8]], [[-2298.7, -90], [-2281.3, -77.8]]];
const triangles = (P, motif) => P.mailles.filter(m => motif.test(m.nom)).flatMap(m => {
  const p = m.att.position.a, t = m.att.uv?.a, r = [];
  for (let i = 0; i + 2 < m.idx.length; i += 3) r.push([0, 1, 2].map(k => { const j = m.idx[i + k]; return { x: p[3 * j], y: -p[3 * j + 2], z: p[3 * j + 1], u: t ? t[2 * j] * AL : 0, v: t ? t[2 * j + 1] * AH : 0 }; }));
  return r;
});
const lu = charger('etoile').then(({ paquet: P }) => ({ murs: triangles(P, /^etoile-murs/), volumes: triangles(P, /^etoile-volumes\d$/) }));
const dans = ([u0, u1, v0, v1]) => T => T.every(q => q.u >= u0 && q.u <= u1 && q.v >= v0 && q.v <= v1);
const rayon = q => Math.hypot(q.x - CX, q.y - CY), ecart = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
/** Les sommets de `T` à la hauteur `z`, sans doublon, près d'un hôtel. */
function sommets(T, z) {
  const r = [];
  for (const q of T.flat()) if (Math.abs(q.z - z) < 0.02 && HOTELS.some(h => ecart(h, q) < 30) && !r.some(p => ecart(p, q) < 0.4)) r.push(q);
  return r;
}
/** Les fronts : arcades percées (le cintre du mur, 0,3 m devant l'imposte), rangées autour de l'Arc, coupées où l'écart passe 5 m. */
async function fronts() {
  const { murs } = await lu, devant = murs.flat().filter(q => Math.abs(q.z - CINTRE) < 0.02), F = [];
  const A = sommets(murs.filter(dans(BAIE)), CINTRE).filter(q => devant.some(p => Math.abs(ecart(p, q) - 0.3) < 0.02 && rayon(p) < rayon(q))).sort((p, q) => Math.atan2(p.y - CY, p.x - CX) - Math.atan2(q.y - CY, q.x - CX));
  A.forEach((q, i) => { if (i && ecart(A[i - 1], q) < 5) F.at(-1).push(q); else F.push([q]); });
  if (F.length > 1 && ecart(A[0], A.at(-1)) < 5) F[0].unshift(...F.pop());
  return F;
}

describe("T702 : les fronts des hôtels des Maréchaux et les pignons du bout des avenues", () => {
  it('douze fronts percés : huit de sept travées, quatre de quatorze, groupées 2 + 3 + 2', async () => {
    const F = await fronts(); expect(F.map(f => f.length).sort((a, b) => a - b)).toEqual([7, 7, 7, 7, 7, 7, 7, 7, 14, 14, 14, 14]);
    for (const f of F) {
      // l'écart d'une travée à la suivante : large (un trumeau à pilastre de 1,3 m en plus) après les travées 2, 5 et 7
      const e = f.slice(1).map((q, i) => ecart(f[i], q)), pas = Math.min(...e);
      e.forEach((d, i) => expect(Math.abs(d - pas - ([1, 4, 6].includes(i % 7) ? 1.3 : 0))).toBeLessThan(0.05));
    }
  });
  it("une lucarne en relief dans l'axe de chaque baie du rez-de-chaussée", async () => {
    const { murs } = await lu, A = sommets(murs.filter(dans(BAIE)), CINTRE), L = sommets(murs.filter(dans(ARDOISE)), FRONTON);
    expect(A.length).toBeGreaterThanOrEqual(200); expect(A.filter(q => !L.some(p => ecart(p, q) < 0.6))).toEqual([]);
    // 112 sur les fronts, 5 par flanc
    expect(L.length).toBe(112 + 24 * 5);
  });
  it.each(PIGNONS)("le pignon de %j à %j porte une façade d'immeuble, plus un mur de volume nu", async (a, b) => {
    const { murs, volumes } = await lu, l = Math.hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    const long = q => (q.x - a[0]) * t[0] + (q.y - a[1]) * t[1], sur = T => T.every(q => Math.abs((q.y - a[1]) * t[0] - (q.x - a[0]) * t[1]) < 1 && long(q) > -1 && long(q) < l + 1);
    const debout = T => Math.max(...T.map(q => q.z)) - Math.min(...T.map(q => q.z)) > 4, S = murs.filter(sur).filter(debout).flat().map(long);
    expect(volumes.filter(sur).filter(debout).length).toBe(0); expect(Math.max(...S) - Math.min(...S)).toBeGreaterThan(l * 0.9);
  });
});
