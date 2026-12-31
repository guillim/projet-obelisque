// T506 et T572 ensemble, à la vraie caméra à pied (bras raccourci contre un palais, glissement contre une façade) : le long mur que je longe et le
// palais contre lequel je marche restent entiers. Témoins : les mêmes solides sous une autre étiquette, que ni l'une ni l'autre règle ne reconnaît.
import { beforeAll, describe, expect, it } from 'vitest';
import { staticGap } from '@shared/world';
import { dansAire } from '@shared/zones';
import { chargerLieux, ouvrir, points, poser } from './lieu/cadre.mjs';
import { etatDevant } from '../src/decor/devant';

let lieux;
beforeAll(async () => { lieux = await chargerLieux(); });
const suite = (a, b, pas) => Array.from({ length: Math.floor((b - a) / pas) + 1 }, (_, i) => a + i * pas);
/** Parmi ces poses, combien le joueur peut prendre, et combien ouvrent tout l'avant-plan. */
function ouvertes(nom, P, caps) {
  const o = ouvrir(nom); let n = 0, ouv = 0;
  for (const [x, y] of P) { if (!dansAire(x, y, 0.3) || o.solides.some(s => staticGap(s, x, y) < 0.3)) continue; for (const h of caps) { poser(o, x, y, h * Math.PI / 180); n++; if (etatDevant().envahi) ouv++; } }
  return { n, ouv };
}
/** La même mesure, les solides `tag` de ce lieu devenus ordinaires. */
function temoin(nom, tag, P, caps) {
  const S = lieux.get(nom).sim.solides.filter(s => s.tag === tag); for (const s of S) s.tag = 'essai';
  try { return ouvertes(nom, P, caps); } finally { for (const s of S) s.tag = tag; }
}

describe('T506 et T572 : le mur que je longe reste, avec le bras de caméra', () => {
  for (const [nom, tag, x0, x1, Y, caps] of [['quai', 'zone-terrasse', 200, 555, [-158, -159], [0, 180]], ['rivoli', 'zone-grille', 207, 540, [169, 170], [0]]]) it(`${nom} : le long du mur, il ne s'ouvre nulle part`, () => {
    const P = suite(x0, x1, 5).flatMap(x => Y.map(y => [x, y])), r = ouvertes(nom, P, caps), t = temoin(nom, tag, P, caps);
    expect(r.n).toBeGreaterThan(80); expect(r.ouv).toBe(0); expect(t.ouv, 'témoin').toBeGreaterThan(0.35 * t.n);
  });
  // T1120 : témoin 0,39 au quai avec la caméra à 2,6 m (plus de la moitié à 4,7 m)
  it('champs : contre les palais, dans tous les sens, au moins quatre ouvertures sur cinq en moins', () => {
    const pal = lieux.get('champs').sim.solides.filter(s => s.tag === 'zone-palais'), P = points('champs', 1.5, 3).filter(([x, y]) => pal.some(s => staticGap(s, x, y) < 4)), caps = suite(0, 330, 30);
    const r = ouvertes('champs', P, caps), t = temoin('champs', 'zone-palais', P, caps);
    expect(r.n).toBeGreaterThan(3000); expect(r.ouv / r.n).toBeLessThan(0.01); expect(t.ouv, `${r.ouv} contre ${t.ouv} sur ${r.n}`).toBeGreaterThan(5 * r.ouv);
  });
});
