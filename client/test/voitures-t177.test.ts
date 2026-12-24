// T177 — voitures, lot 1 du carnet (B311, B320, B321, B314, B303), sans navigateur : géométrie des modèles, règles pures, flotte réelle.
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';

// `buildFleet` dessine deux petites textures sur un canevas (halos des feux, taches d'ombre) : canevas factice, rien n'est dessiné
const ctx2d = () => new Proxy({ createImageData: (w: number, h: number) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }), createRadialGradient: () => ({ addColorStop() {} }) } as Record<string, unknown>,
  { get: (o, k: string) => o[k] ?? (() => undefined), set: () => true });
(globalThis as unknown as Record<string, unknown>).document ??= { createElement: () => ({ width: 0, height: 0, style: {}, getContext: ctx2d, addEventListener() {} }) };

import { beltAt, buildModel, CAR_MODELS, makeBody } from '../src/cars';

interface Som { p: number[]; n: number[]; c: number[] }
const sommets = (g: THREE.BufferGeometry): Som[] => { const P = g.attributes.position, C = g.attributes.color, N = g.attributes.normal;
  return Array.from({ length: P.count }, (_, i) => ({ p: [P.getX(i), P.getY(i), P.getZ(i)], n: [N.getX(i), N.getY(i), N.getZ(i)], c: C ? [C.getX(i), C.getY(i), C.getZ(i)] : [1, 1, 1] })); };
const G = [0, 1].map(buildModel);
const blanc = (q: Som) => Math.min(...q.c) > 0.99;

describe('B311 — le flanc renvoie le soleil au même endroit aux niveaux proche et intermédiaire', () => {
  // Inclinaison de la normale du flanc vers le haut (degrés) selon la hauteur, à une station commune aux niveaux (premier montant) :
  // c'est elle qui place le reflet du soleil (30° de haut : il brille là où elle vaut une quinzaine de degrés).
  const profil = (v: Som[], x: number, hw: number) => { const m = new Map<number, number>();
    for (const q of v) if (Math.abs(q.p[0] - x) < 1e-4 && q.p[2] > 0.6 * hw && Math.abs(q.n[0]) < 0.5) m.set(Math.round(q.p[1] * 1e4), Math.atan2(q.n[1], q.n[2]) * 180 / Math.PI);
    const pts = [...m].sort((a, b) => a[0] - b[0]).map(([y, a]) => [y / 1e4, a]);
    return (y: number) => { const j = Math.max(1, pts.findIndex(q => q[0] >= y)); const [a, b] = [pts[j - 1], pts[j]]; return a[1] + (b[1] - a[1]) * (y - a[0]) / (b[0] - a[0]); }; };
  for (const k of [0, 1]) it(`modèle ${k} : entre le milieu du flanc et la ceinture, l'écart d'inclinaison reste sous 4°`, () => {
    const s = CAR_MODELS[k], B = makeBody(s), x = s.pillars[0][0], c = B.sec(x), yb = beltAt(B, x)[0];
    const pr = profil(sommets(G[k].paint), x, c.hw), ecart = (g: THREE.BufferGeometry) => { const pm = profil(sommets(g).filter(blanc), x, c.hw);
      let e = 0; for (let i = 0; i <= 20; i++) { const y = c.yc + (yb - 0.002 - c.yc) * i / 20; e = Math.max(e, Math.abs(pm(y) - pr(y))); } return e; };
    // mesuré : moins de 0,02° aux deux niveaux et sur les deux modèles ; 10,3° avant T177 (points tous les 30°, corde de ±30°)
    const em = ecart(G[k].mid), ef = ecart(G[k].far); expect(em).toBeLessThan(1); expect(ef).toBeLessThan(1);
  });
});

describe('B320 — pas de marche au pied de la lunette', () => {
  // Sur l'axe de la voiture, de la base de la lunette au haut de la lunette, rien du pavillon (tôle ou vitrage) n'est sous le faîte
  // de la malle. Les deux parois verticales qui ferment la caisse (normale le long de x) ne comptent pas.
  for (const k of [0, 1]) for (const niveau of ['proche', 'mid', 'far'] as const) it(`modèle ${k}, niveau ${niveau}`, () => {
    const s = CAR_MODELS[k], B = makeBody(s), g = G[k];
    const v = niveau === 'proche' ? [...sommets(g.paint), ...sommets(g.glass)] : sommets(g[niveau]);
    const axe = v.filter(q => Math.abs(q.p[2]) < 1e-3 && q.p[0] >= s.gR - 1e-4 && q.p[0] <= s.rTop && Math.abs(q.n[0]) < 0.999 && q.p[1] > beltAt(B, q.p[0])[0] - 0.02);
    expect(axe.length).toBeGreaterThan(2);
    const marche = Math.max(...axe.map(q => B.sec(q.p[0]).top - q.p[1]));
    // avant T177 : 13,7 cm (SUV) et 10,9 cm (citadine) au pied de la lunette
    expect(marche).toBeLessThan(0.002);
  });
});
