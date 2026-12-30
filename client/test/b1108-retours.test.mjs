// B1108 (docs/lieux/devantures-hd.md) : les deux bouts de chaque devanture proche entrent dans la pierre d'à côté. Rue d'Amsterdam, la pierre est 6 à 7 cm derrière la façade : arrêtés à 3 cm comme ailleurs, les retours laissaient voir le ciel sur toute la hauteur.
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { nomPaquet, paquetPres, ZONES } from '@shared/zones';
import { autos } from './pres-auto.mjs';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';

const lire = async f => { const t = fs.readFileSync(new URL(`../public/zones/${nomPaquet(f)}`, import.meta.url), 'utf8'); return lirePaquet(await decompresser(deBase64(t)), f, t.length); };
/** Triangles d'un maillage dans le repère d'une devanture : le long (0 au milieu), devant (> 0 : la rue), hauteur. `jusque` : sans les bouts coupés. */
const locaux = (m, p, jusque = m.idx.length) => { const P = m.att.position.a, r = []; for (let i = 0; i < jusque; i += 3) r.push([0, 1, 2].map(k => { const v = 3 * m.idx[i + k], x = P[v] - p.x, y = -P[v + 2] - p.y; return [y * p.nx - x * p.ny, x * p.nx + y * p.ny, P[v + 1]]; })); return r; };
/** Poids du point (a, b) dans un triangle vu selon les axes i et j ; rien s'il est dehors. */
const poids = (T, i, j, a, b) => { const [A, B, C] = T, D = (B[i] - A[i]) * (C[j] - A[j]) - (C[i] - A[i]) * (B[j] - A[j]); if (Math.abs(D) < 1e-9) return null; const v = ((a - A[i]) * (C[j] - A[j]) - (C[i] - A[i]) * (b - A[j])) / D, w = ((B[i] - A[i]) * (b - A[j]) - (a - A[i]) * (B[j] - A[j])) / D; return v >= -1e-4 && w >= -1e-4 && v + w <= 1.0001 ? [1 - v - w, v, w] : null; };

/** Son soubassement avance de 6 cm, son encadrement de 2,3 cm : ce n'est pas un trou, le mur continue derrière lui et le retour le touche. */
// Les quatre hôtels de la rue des Mathurins (T1063) : leur façade de pierre est à 2 cm du mur, le socle des maisons d'à côté à 6.
const SOUBASSEMENTS = new Set(['christelle', 'mtophelie', 'mtophelie2', 'mttrinitaires', 'mtcanberra']);

describe('B1108 : les bouts des devantures proches entrent dans la pierre', () => {
  for (const z of ZONES) for (const p of z.pres ?? []) it(`${z.nom}, ${p.cle}`, async () => {
    const lieu = await lire(z), dehors = locaux((await lire(paquetPres(z.nom, p))).mailles[0], p), trous = []; let vus = 0;
    const pris = mailles => mailles.flatMap(m => locaux(m, p, m.idx.length - 3 * (m.coupes ?? []).reduce((n, [cle, k]) => n + (cle === `pres/${p.cle}` ? k : 0), 0)))
      .filter(T => T.some(q => Math.abs(q[0]) < p.demi + 1) && T.some(q => Math.abs(q[1]) < 0.3));
    const proches = pris(lieu.mailles.filter(m => !/loin|repli|verre/.test(m.nom)));
    // T995 : posée toute seule, elle garde les retours de la devanture simple, qui restent avec elle. Eux seuls comptent, pas le mur d'à côté : il se toucherait lui-même (T1053).
    if (autos(z.nom).has(p.cle)) dehors.push(...pris(lieu.mailles.filter(m => /-boutiques-(ombre|soleil|relief)|-mobilier/.test(m.nom))));
    for (const cote of [-1, 1]) {
      const bout = dehors.filter(T => T.every(q => Math.abs(q[0] - cote * p.demi) < 0.03));    // 3 cm : les bossages de Théma sont en retrait de 1 cm ; leurs joints, hauts de 2 cm, ne comptent pas pour un trou
      for (let h = 0.3; h < 3.2; h += 0.1) {
        const plans = []; let pierre = -Infinity; for (const T of proches) { const w = poids(T, 0, 2, cote * (p.demi + 0.03), h); if (w) { const d = w.reduce((s, k, i) => s + k * T[i][1], 0); if (d < 0.08) { plans.push(d); pierre = Math.max(pierre, d); } } }
        if (pierre < -0.3) continue;                                   // une porte, un passage : pas de pierre à toucher
        const touche = SOUBASSEMENTS.has(p.cle) && h < 0.6 ? plans.filter(d => d > -0.03) : [pierre];
        vus++; if (![h, h + 0.03].some(k => touche.some(d => bout.some(T => poids(T, 1, 2, d + 0.002, k))))) trous.push(`${cote < 0 ? 'début' : 'fin'} à ${h.toFixed(1)} m, pierre à ${pierre.toFixed(3)}`);
      }
    }
    expect(vus).toBeGreaterThan(20); expect(trous).toEqual([]);
  });
});
