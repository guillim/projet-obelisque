// B322 : dos tout près d'un monument, là où la vue de jeu est dedans, avec les vrais solides de la place et le cube de la nuit :
// la caméra passe devant le visage à toutes les images sans jamais être dans un solide, et revient.
import { describe, expect, it } from 'vitest';
import { STATICS, staticGap } from '@shared/world';
import { boitesCube, CUBE, CUBE_DEMI } from '@shared/cube';
import { creerVueSelfie, type Moi } from '../src/jeu/selfie-vue';

type Solide = (typeof STATICS)[number];
const DT = 1 / 120, H = 1.75, MARGE = 0.25;
const libreDe = (solides: readonly Solide[]) => (x: number, y: number) => solides.every(s => staticGap(s, x, y) >= MARGE);
function essai(solides: readonly Solide[], x: number, y: number, h: number) {
  const libre = libreDe(solides);
  const voit = (cx: number, cy: number) => { const L = Math.hypot(x - cx, y - cy); for (let u = 0; u < L - 0.5; u += 0.25) if (!libre(cx + (x - cx) * u / L, cy + (y - cy) * u / L)) return false; return true; };
  const v = creerVueSelfie({ libre: (a, b) => libre(a, b), voit: (a, b) => voit(a, b) });
  const moi: Moi = { geste: 1, t: 0, coupe: false, x, y, h, sol: 0, taille: H };
  const base = () => ({ x: x - Math.cos(h) * 6, y: 2.9, z: -(y - Math.sin(h) * 6) });
  let plein = 0, dedans = 0, sauts = 0, avant = base(), dernier = avant;
  for (let t = 0; t < 3.5; t += DT) {
    moi.t = t; if (t >= 2.75) moi.geste = -1;
    const cam = base(), vise = { x: x + Math.cos(h) * 2, y: 1.5, z: -(y + Math.sin(h) * 2) }, k = v.image(moi, cam, vise, DT);
    if (k > 0.999) plein++;
    if (k > 0.15 && !libre(cam.x, -cam.z)) dedans++;
    if (Math.hypot(cam.x - avant.x, cam.y - avant.y, cam.z - avant.z) > 1) sauts++;
    avant = dernier = cam;
  }
  return { plein: plein * DT, dedans, sauts, fin: dernier, base: base() };
}

describe('B322 : selfie dos à un monument', () => {
  const cas: [string, Solide[], number, number, number][] = [
    ...[0, 1, 2, 3].map(q => { const a = q * Math.PI / 2; return [`obélisque à 8 m, côté ${q}`, STATICS, Math.cos(a) * 8, Math.sin(a) * 8, a] as [string, Solide[], number, number, number]; }),
    ['cube de la nuit à 1,7 m', [...STATICS, ...boitesCube()], CUBE.x, CUBE.y - CUBE_DEMI - 1.7, -Math.PI / 2],
  ];
  for (const [nom, solides, x, y, h] of cas) it(`${nom} : devant le visage, jamais dans un solide, au plus un saut à l'aller et un au retour`, () => {
    // témoin : la vue de jeu, elle, est dans le monument ou tout contre
    const loin = [1, 0.8, 0.6, 0.4].some(k => !libreDe(solides)(x - Math.cos(h) * 6 * k, y - Math.sin(h) * 6 * k));
    expect(loin).toBe(true);
    const r = essai(solides, x, y, h);
    expect(r.plein).toBeGreaterThan(1.2); expect(r.dedans).toBe(0); expect(r.sauts).toBeLessThanOrEqual(2); expect(r.fin).toEqual(r.base);
  });
});
