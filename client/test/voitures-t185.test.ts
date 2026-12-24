// T185 — voitures, lot 2 du carnet (B412 : bascule de 32 à 37 m), sans navigateur : géométrie des niveaux d'un seul tenant, règle de l'ombre.
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';

// `buildFleet` dessine deux petites textures sur un canevas (halos des feux, taches d'ombre) : canevas factice, rien n'est dessiné
const ctx2d = () => new Proxy({ createImageData: (w: number, h: number) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }), createRadialGradient: () => ({ addColorStop() {} }) } as Record<string, unknown>,
  { get: (o, k: string) => o[k] ?? (() => undefined), set: () => true });
(globalThis as unknown as Record<string, unknown>).document ??= { createElement: () => ({ width: 0, height: 0, style: {}, getContext: ctx2d, addEventListener() {} }) };

import { buildModel, dansOmbreDyn, GLASS_FAR, JANTE_CUITE, JANTE_LOIN, PIECE_ROUE, VITRE_CUITE, vitreCuite } from '../src/cars';
import { BARRE_LOIN } from '../src/cars-hd';
import { SH } from '../src/soleil';
import ciel from '../src/decor/ciel.ts?raw';

const G = [0, 1].map(buildModel);
// le tampon des voitures convertit ses teintes sRGB par une puissance 2,2 (`Buf.v`)
const lin = (hex: number) => [16, 8, 0].map(d => Math.pow(((hex >> d) & 255) / 255, 2.2));
const tri = (g: THREE.BufferGeometry) => g.attributes.position.count / 3;
const proche = (c: number[], hex: number, tol = 1) => [16, 8, 0].every((d, k) => Math.abs(Math.round(255 * Math.pow(c[k], 1 / 2.2)) - ((hex >> d) & 255)) <= tol);
interface Som { p: THREE.Vector3; n: THREE.Vector3; c: number[]; piece: number }
const sommets = (g: THREE.BufferGeometry): Som[] => { const P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color, K = g.attributes.aPiece;
  return Array.from({ length: P.count }, (_, i) => ({ p: new THREE.Vector3().fromBufferAttribute(P, i), n: new THREE.Vector3().fromBufferAttribute(N, i), c: [C.getX(i), C.getY(i), C.getZ(i)], piece: Math.round(K.getX(i)) })); };
// la règle du shader qui reconnaît le vitrage cuit (VITRAGE_LOIN, VERNIS_LOIN de cars.ts), sur des couleurs linéaires
const vitrage = (c: number[]) => c[0] * 1.5 <= c[2] && c[2] >= 0.03;

describe('B412 — jantes cuites du niveau intermédiaire', () => {
  it('flasque en dégradé du moyeu sombre au bord clair, des deux côtés, sans triangle de plus', () => {
    const lum = (c: number[]) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    for (const m of [0, 1]) { const sp = G[m].spec, rim = sp.wr * [0.74, 0.66][m];
      // flasque : sommets des roues cuites tournés vers l'extérieur, dans le rayon de la jante, hors pneu et dos sombres
      const v = sommets(G[m].mid).filter(q => q.piece >= PIECE_ROUE && q.piece <= PIECE_ROUE + 1 && q.n.z * q.p.z > 0.99 * Math.abs(q.p.z) && lum(q.c) > 0.015);
      const r = (q: Som) => Math.min(Math.hypot(q.p.x - sp.axF, q.p.y - sp.wr), Math.hypot(q.p.x - sp.axR, q.p.y - sp.wr));
      const centre = v.filter(q => r(q) < 1e-4), bord = v.filter(q => Math.abs(r(q) - rim) < 1e-4);
      // 4 roues (2 cuites et leur miroir) × 10 triangles : un sommet au centre, deux au bord
      expect(v.length).toBe(120); expect(centre.length).toBe(40); expect(bord.length).toBe(80);
      expect(centre.filter(q => q.p.z > 0).length).toBe(20); expect(bord.filter(q => q.p.z < 0).length).toBe(40);
      // le bord est plus clair que le centre (le disque uni d'avant T185 échoue ici) ; la moyenne sur la surface (centre + 2/3 de
      // l'écart) est la teinte unie de la jante du niveau lointain à 20 % près
      const c = lum(centre[0].c), b = lum(bord[0].c); expect(b).toBeGreaterThan(1.25 * c); expect(b).toBeGreaterThan(c + 0.1);
      const loin = sommets(G[m].far).filter(q => q.piece >= PIECE_ROUE && q.n.z * q.p.z > 0.99 * Math.abs(q.p.z)), f = Math.max(...loin.map(q => lum(q.c)));
      expect((c + (b - c) * 2 / 3) / f).toBeGreaterThan(0.8); expect((c + (b - c) * 2 / 3) / f).toBeLessThan(1.2);
      // ni peinture (blanc pur, teinté par instance) ni vitrage : aucun sommet de roue n'est pris par la règle du shader
      for (const q of sommets(G[m].mid).filter(q => q.piece >= PIECE_ROUE)) { expect(vitrage(q.c)).toBe(false); expect(Math.min(...q.c)).toBeLessThan(0.99); }
      for (const h of [...JANTE_CUITE[m], JANTE_LOIN[m]]) expect(vitrage(lin(h))).toBe(false);
    }
  });
  it('triangles des niveaux d\'un seul tenant : citadine inchangée, SUV + 16 (barres de toit) au niveau intermédiaire seulement', () => {
    expect(tri(G[0].mid)).toBe(2318 + 16); expect(tri(G[1].mid)).toBe(2002); expect(tri(G[0].far)).toBe(880); expect(tri(G[1].far)).toBe(824); expect(tri(G[0].coque!)).toBe(162); expect(tri(G[1].coque!)).toBe(162);
  });
});

describe('B412 — vitrage cuit par vitre', () => {
  it('chaque teinte reste reconnue par la règle du shader (épave noircie, reflet du ciel) et les vitres latérales ne sont plus le bleu nuit', () => {
    const toutes = [VITRE_CUITE.cote, ...VITRE_CUITE.avant, VITRE_CUITE.arriere, VITRE_CUITE.toit];
    for (const h of toutes) expect(vitrage(lin(h))).toBe(true);
    const lum = (h: number) => { const [r, g, b] = lin(h); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    expect(lum(VITRE_CUITE.cote)).toBeGreaterThan(1.8 * lum(GLASS_FAR)); expect(lum(VITRE_CUITE.toit)).toBeGreaterThan(3 * lum(GLASS_FAR));
    // gris à peine bleuté : le bleu ne dépasse pas 1,6 fois le rouge (GLASS_FAR : 3,2)
    expect(lin(VITRE_CUITE.cote)[2] / lin(VITRE_CUITE.cote)[0]).toBeLessThan(1.6); expect(lin(GLASS_FAR)[2] / lin(GLASS_FAR)[0]).toBeGreaterThan(3);
  });
  it('niveaux intermédiaire, lointain et coque : vitres latérales, pare-brise, lunette et toit vitré à leur teinte', () => {
    const hex = (c: number[]) => c.map(x => Math.round(255 * Math.pow(x, 1 / 2.2)).toString(16)).join('');
    for (const m of [0, 1]) for (const lv of ['mid', 'far'] as const) { // hors marque de vitre (pièce 0), seul le toit compte : plus bas, la règle prend aussi la glace des phares, inchangée
      const v = sommets(G[m][lv]).filter(q => vitrage(q.c) && q.piece < PIECE_ROUE && (q.piece > 0 || q.p.y > 1.2)), faux: string[] = [];
      const de = (piece: number) => v.filter(q => q.piece === piece), attendu = [VITRE_CUITE.toit, 0, vitreCuite(m, 'avant'), VITRE_CUITE.cote, GLASS_FAR];
      for (const q of v) if (!proche(q.c, attendu[q.piece])) faux.push(`${lv} ${m} pièce ${q.piece} ${hex(q.c)}`);
      expect([...new Set(faux)]).toEqual([]);
      expect(de(3).length).toBeGreaterThan(20); expect(de(2).length).toBeGreaterThan(5); expect(de(4).length).toBeGreaterThan(5);
      if (m === 0) expect(de(0).length).toBeGreaterThan(5); else expect(de(0).length).toBe(0);
    }
    // coque : mêmes teintes (pas de marque de vitre : on compte les teintes présentes)
    for (const m of [0, 1]) { const v = sommets(G[m].coque!).filter(q => vitrage(q.c) && q.piece < PIECE_ROUE), permis = [VITRE_CUITE.cote, vitreCuite(m, 'avant'), GLASS_FAR, ...(m === 0 ? [VITRE_CUITE.toit] : [])];
      for (const h of permis) expect(v.some(q => proche(q.c, h)), hex(lin(h))).toBe(true);
      expect([...new Set(v.filter(q => !permis.some(h => proche(q.c, h))).map(q => hex(q.c)))]).toEqual([]); }
  });
});

describe('B412 — barres de toit du SUV au niveau intermédiaire', () => {
  const barres = (g: THREE.BufferGeometry) => sommets(g).filter(q => proche(q.c, BARRE_LOIN, 0));
  it('16 triangles, les deux côtés, tournés vers l\'extérieur, au-dessus du toit ; rien sur la citadine ni au niveau lointain', () => {
    const v = barres(G[0].mid); expect(v.length).toBe(48); expect(v.filter(q => q.p.z > 0).length).toBe(24);
    for (let k = 0; k < v.length; k += 3) { const gn = v[k + 1].p.clone().sub(v[k].p).cross(v[k + 2].p.clone().sub(v[k].p)); expect(gn.dot(v[k].n)).toBeGreaterThan(0); }
    // même tracé que les barres proches : celles-ci sont l'alu le plus haut des garnitures, à |z| > 0,4
    const T = G[0].trim, P = T.attributes.position; let haut = 0, x0 = 9, x1 = -9; for (let i = 0; i < P.count; i++) if (Math.abs(P.getZ(i)) > 0.4 && P.getY(i) > haut) haut = P.getY(i);
    for (let i = 0; i < P.count; i++) if (Math.abs(P.getZ(i)) > 0.4 && P.getY(i) > haut - 0.06) { x0 = Math.min(x0, P.getX(i)); x1 = Math.max(x1, P.getX(i)); }
    const hm = Math.max(...v.map(q => q.p.y)); expect(Math.abs(hm - haut)).toBeLessThan(0.02);
    expect(Math.min(...v.map(q => q.p.x))).toBeGreaterThan(x0 - 0.01); expect(Math.max(...v.map(q => q.p.x))).toBeLessThan(x1 + 0.01);
    expect(barres(G[1].mid).length).toBe(0); expect(barres(G[0].far).length).toBe(0);
  });
});

describe('B412 — une voiture proche n\'a pas deux ombres : la tache étirée suit la vraie boîte de l\'ombre dynamique', () => {
  // demi-côté de la boîte de l'ombre dynamique, lu dans le code qui règle la lumière
  const demi = +(/sc\.right = sc\.top = (\d+)/.exec(ciel)?.[1] ?? NaN);
  const sinH = 1 / Math.sqrt(1 + SH.k * SH.k);
  it('dans la boîte : 28,5 m dans l\'axe du soleil (le cercle de 23 m d\'avant disait dehors) ; hors de la boîte : 23 m en travers', () => {
    expect(demi).toBe(24);
    expect(dansOmbreDyn(SH.dx * 28.5, SH.dy * 28.5)).toBe(true); expect(dansOmbreDyn(-SH.dx * 40, -SH.dy * 40)).toBe(true);
    expect(dansOmbreDyn(SH.dy * 22.9, -SH.dx * 22.9)).toBe(false); expect(dansOmbreDyn(SH.dy * 21, -SH.dx * 21)).toBe(true);
  });
  it('tout point déclaré dedans tient dans la boîte de la lumière avec la voiture (2,6 m) et son ombre (2,6 m de plus en long)', () => {
    for (let a = 0; a < 360; a += 3) for (let d = 0; d < 60; d += 0.2) { const dx = Math.cos(a * Math.PI / 180) * d, dy = Math.sin(a * Math.PI / 180) * d;
      if (!dansOmbreDyn(dx, dy)) continue;
      expect(Math.abs(dx * SH.dy - dy * SH.dx) + 2.6).toBeLessThanOrEqual(demi + 1e-9); expect((Math.abs(dx * SH.dx + dy * SH.dy) + 5.2) * sinH).toBeLessThanOrEqual(demi + 1e-9); }
  });
  it('pas à pas de 0,2 m sur chaque azimut : dedans puis dehors, une seule fois', () => {
    for (let a = 0; a < 360; a += 5) { let n = 0, avant = true; for (let d = 0; d < 70; d += 0.2) { const e = dansOmbreDyn(Math.cos(a * Math.PI / 180) * d, Math.sin(a * Math.PI / 180) * d); if (e !== avant) n++; avant = e; } expect(n).toBe(1); expect(avant).toBe(false); }
  });
});
