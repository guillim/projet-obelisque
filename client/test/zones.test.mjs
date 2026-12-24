// T180 : zones au-delà de la place, côté simulation (docs/domaines/zones.md). Le vrai paquet de la rue Royale est lu sur le
// disque et décodé par le code de la page ; la zone est ouverte et refermée par les fonctions que le jeu appelle. Chaque essai
// de passage a son témoin zone fermée (ou solide retiré). En .mjs : besoin de node:fs.
import { afterEach, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { AIRES, admettre, borner, bornerCorps, horsAire, margeAire, nomPaquet, PLACE, ROYALE_MURS, zoneEn, ZONES } from '@shared/zones';
import { fermerZone, GATE_LIFT, groundAt, LANES, ouvrirZone, PORTE_MIN, porteBaissee, SLAB_H, SOLIDS, staticGap, STATICS, stepClosures, surfaceAt, WORLD } from '@shared/world';
import { DEFAULT_WALKER, makeWalker, stepWalker, WALKER_R } from '@shared/walker';
import { DEFAULT_CAR, makeCar, stepCar } from '@shared/car';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';

const DT = 1 / 60, CAT = ZONES[0], FICHIER = path.resolve(import.meta.dirname, '../public/zones', nomPaquet(CAT));
const texte = fs.readFileSync(FICHIER, 'utf8'), paquet = lirePaquet(await decompresser(deBase64(texte)), CAT, texte.length);
const N0 = STATICS.length, S0 = SOLIDS.length, avant = STATICS.slice();
function ouvrir() { ouvrirZone(paquet.sim, CAT.porte); for (let i = 0; i < 60; i++) stepClosures([], DT); }
function fermer() { PORTE_MIN[CAT.porte] = 0; for (let i = 0; i < 120 && !porteBaissee(CAT.porte); i++) stepClosures([], DT); fermerZone(CAT.nom, CAT.porte); }
afterEach(fermer);
/** Marche tout droit `s` secondes ; renvoie le marcheur et le plus grand déplacement d'un pas. */
function marche(x, y, dx, dy, s) {
  const w = makeWalker(x, y, Math.atan2(dy, dx)); let saut = 0;
  for (let i = 0; i < s * 60; i++) { const x0 = w.x, y0 = w.y; stepWalker(w, dx, dy, DEFAULT_WALKER, [], DT); stepClosures([], DT); saut = Math.max(saut, Math.hypot(w.x - x0, w.y - y0)); }
  return { w, saut };
}
function roule(x, y, h, v, s) {
  const c = makeCar(x, y, h); c.vx = Math.cos(h) * v; c.vy = Math.sin(h) * v; c.vf = v; let saut = 0;
  for (let i = 0; i < s * 60; i++) { const x0 = c.x, y0 = c.y; stepCar(c, { throttle: 1, brake: 0, steer: 0, handbrake: false }, DEFAULT_CAR, DT); stepClosures([], DT); saut = Math.max(saut, Math.hypot(c.x - x0, c.y - y0)); }
  return { c, saut };
}

describe('paquet de la rue Royale', () => {
  it('tient dans le budget et dit la même aire que le catalogue', () => {
    expect(texte.length).toBeLessThanOrEqual(CAT.octetsMax);
    expect(texte.length).toBeLessThan(100 * 1024);   // le pilote : des volumes simples
    expect(paquet.sim.aire.map(b => [b.x, b.y, b.hw, b.hh])).toEqual(CAT.aire);
    // les murs du lointain de la place et l'aire de la zone sont le même relevé
    const rue = CAT.aire[1], nord = CAT.aire[3];
    expect([-(rue[0] - rue[2]), rue[0] + rue[2]]).toEqual([ROYALE_MURS[0][2], ROYALE_MURS[0][3]].map(v => expect.closeTo(v, 2)));
    expect([-(nord[0] - nord[2]), nord[0] + nord[2]]).toEqual([ROYALE_MURS[1][2], ROYALE_MURS[1][3]].map(v => expect.closeTo(v, 2)));
  });
  it('maillages cuits : normales et couleurs à trois composantes pour chaque sommet, matériau de la place, sous 60 000 triangles', () => {
    let tri = 0;
    for (const m of paquet.mailles) {
      expect(m.mat).toBe('vcFlat'); expect(m.nor.length).toBe(m.pos.length); expect(m.col.length).toBe(m.pos.length);
      expect(Math.max(...m.idx)).toBeLessThan(m.pos.length / 3); expect(m.idx.length).toBe(m.tri * 3); tri += m.tri;
    }
    expect(paquet.mailles.length).toBeLessThanOrEqual(40); expect(tri).toBeGreaterThan(500); expect(tri).toBeLessThanOrEqual(60000);
  });
  it('porte les emplacements de vie (vides pour le pilote) et le crédit OpenStreetMap', () => {
    expect(paquet.vie).toEqual({ gens: [], garees: [], mobilier: [] }); expect(paquet.source).toContain('OpenStreetMap');
  });
  it('un paquet abîmé, d\'une autre zone ou d\'une autre version est refusé', async () => {
    const brut = await decompresser(deBase64(texte));
    expect(() => lirePaquet(brut.slice(0, 200), CAT)).toThrow(); expect(() => lirePaquet(brut, { ...CAT, version: 2 })).toThrow(); expect(() => lirePaquet(brut, { ...CAT, nom: 'autre' })).toThrow();
    const faux = brut.slice(); faux[1] = 0x58; expect(() => lirePaquet(faux, CAT)).toThrow();
  });
});

describe('sans zone ouverte : la place d\'avant', () => {
  it('bornage du marcheur, d\'un corps et d\'une voiture : mêmes nombres que les formules d\'avant T180, au bit près', () => {
    expect(AIRES.length).toBe(0);
    let g = 12345; const r = () => (g = (g * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (let i = 0; i < 4000; i++) {
      const x = (r() - 0.5) * 260, y = (r() - 0.5) * 420, vx = (r() - 0.5) * 8, vy = (r() - 0.5) * 8, R = 0.42;
      const a = { x, y, vx, vy }, b = { x, y, vx, vy }, mxw = WORLD.halfW - R, myw = WORLD.halfH - R;
      if (b.x > mxw) { b.x = mxw; b.vx = Math.min(0, b.vx); } if (b.x < -mxw) { b.x = -mxw; b.vx = Math.max(0, b.vx); }
      if (b.y > myw) { b.y = myw; b.vy = Math.min(0, b.vy); } if (b.y < -myw) { b.y = -myw; b.vy = Math.max(0, b.vy); }
      borner(a, R); if (a.x !== b.x || a.y !== b.y || a.vx !== b.vx || a.vy !== b.vy) expect(a).toEqual(b);
      const c = { x, y }; bornerCorps(c, 1);
      const cx = Math.max(-WORLD.halfW + 1, Math.min(WORLD.halfW - 1, x)), cy = Math.max(-WORLD.halfH + 1, Math.min(WORLD.halfH - 1, y));
      if (c.x !== cx || c.y !== cy) expect(c).toEqual({ x: cx, y: cy });
      const h = horsAire(x, y, 0.95), h0 = Math.max(Math.abs(x) - WORLD.halfW + 0.95, Math.abs(y) - WORLD.halfH + 0.95); if (h !== h0) expect(h).toBe(h0);
      const m = margeAire(x, y), m0 = Math.min(WORLD.halfW - Math.abs(x), WORLD.halfH - Math.abs(y)); if (m !== m0) expect(m).toBe(m0);
    }
    expect(WORLD).toBe(PLACE);
  });
  it('porte fermée : un marcheur et une voiture à 16 m/s s\'arrêtent à la barrière (témoin des passages ci-dessous)', () => {
    expect(marche(3, 162, 0, 1, 6).w.y).toBeLessThan(170.3);
    expect(roule(3.2, 150, Math.PI / 2, 16, 4).c.y).toBeLessThan(171);
  });
  it('signe de chargement : lisses levées à 0,22 au plus, la porte arrête toujours marcheur et voiture ; tenue à 1 sans zone, c\'est le bord de la place qui arrête', () => {
    PORTE_MIN[CAT.porte] = 0.22;
    try { expect(marche(3, 162, 0, 1, 6).w.y).toBeLessThan(170.6); expect(GATE_LIFT[0]).toBeCloseTo(0.22, 5); expect(roule(3.2, 150, Math.PI / 2, 16, 4).c.y).toBeLessThan(171); }
    finally { PORTE_MIN[CAT.porte] = 0; for (let i = 0; i < 120; i++) stepClosures([], DT); }
    expect(porteBaissee(CAT.porte)).toBe(true);
  });
});

describe('zone ouverte puis refermée', () => {
  it('on entre par la chaussée, à pied et en voiture, sans saut ; refermée, on ne passe plus et tout est comme avant', () => {
    ouvrir();
    expect(GATE_LIFT[0]).toBe(1); expect(GATE_LIFT[1]).toBe(1); expect(STATICS.length).toBe(N0 + paquet.sim.solides.length);
    const a = marche(3, 162, 0, 1, 12); expect(a.w.y).toBeGreaterThan(190); expect(a.saut).toBeLessThan(0.25);
    const b = roule(3.2, 150, Math.PI / 2, 16, 4); expect(b.c.y).toBeGreaterThan(200); expect(b.saut).toBeLessThan(62 * DT + 0.05);
    // l'emprise de chantier du trottoir barre toujours le trottoir : on entre par la chaussée
    expect(marche(9, 162, 0, 1, 6).w.y).toBeLessThan(170.3);
    fermer();
    expect(AIRES.length).toBe(0); expect(STATICS.length).toBe(N0); expect(SOLIDS.length).toBe(S0); expect(STATICS.every((s, i) => s === avant[i])).toBe(true);
    expect(marche(3, 162, 0, 1, 6).w.y).toBeLessThan(170.3);
    expect(roule(3.2, 150, Math.PI / 2, 16, 4).c.y).toBeLessThan(171);
  });
  it('toute la rue à pied : de la porte à la place de la Madeleine sans un pas de plus de 0,25 m, puis arrêt contre l\'église', () => {
    ouvrir();
    const a = marche(3, 168, 0, 1, 80); expect(a.saut).toBeLessThan(0.25); expect(a.w.y).toBeGreaterThan(460);
    const egl = paquet.sim.solides.find(s => s.tag === 'zone-eglise'), face = egl.y - egl.hh;
    const b = marche(0, 470, 0, 1, 12); expect(b.w.y).toBeLessThan(face - WALKER_R + 0.02); expect(b.w.y).toBeGreaterThan(face - WALKER_R - 0.1);
    // témoin : sans le solide de l'église, le même marcheur la traverse
    const i = STATICS.indexOf(egl); STATICS.splice(i, 1);
    try { expect(marche(0, 470, 0, 1, 12).w.y).toBeGreaterThan(face + 5); } finally { STATICS.splice(i, 0, egl); }
  });
  it('les murs de la rue arrêtent marcheur et voiture au plan de façade du relevé ; au carrefour on va plus loin, jusqu\'aux séparateurs', () => {
    ouvrir();
    const [, , xo, xe] = ROYALE_MURS[0];
    const e = marche(0, 300, 1, 0, 8), o = marche(0, 300, -1, 0, 8);
    expect(e.w.x).toBeCloseTo(xe - WALKER_R, 2); expect(o.w.x).toBeCloseTo(-xo + WALKER_R, 2);
    const v = roule(0, 300, 0, 12, 3); expect(horsAire(v.c.x, v.c.y, 0.5)).toBeLessThan(1.6); expect(v.c.x).toBeLessThan(xe); expect(v.c.x).toBeGreaterThan(xe - 4);
    const c = marche(0, 356, 1, 0, 10); expect(c.w.x).toBeGreaterThan(xe + 8); expect(c.w.x).toBeLessThan(xe + 12);
    // fond de la place : la file de séparateurs, puis rien
    const n = marche(40, 590, 0, 1, 8); expect(n.w.y).toBeLessThan(606); expect(n.w.y).toBeGreaterThan(603);
    // le décrochement des façades (199,5 m) ne retient personne : en biais le long du mur, on continue
    expect(marche(10.5, 190, 0.3, 1, 10).w.y).toBeGreaterThan(215);
  });
  it('sol : trottoirs surélevés et chaussée dans la zone ouverte ; sur la place rien ne change', () => {
    const pts = []; for (let x = -100; x <= 100; x += 7) for (let y = -170; y <= 170; y += 7) pts.push([x, y]);
    const s0 = pts.map(([x, y]) => surfaceAt(x, y));
    expect(surfaceAt(8, 300)).toBe('road');
    ouvrir();
    expect(surfaceAt(8, 300)).toBe('walk'); expect(groundAt(8, 300)).toBe(SLAB_H); expect(surfaceAt(0, 300)).toBe('road'); expect(groundAt(0, 300)).toBe(0);
    expect(surfaceAt(0, 356)).toBe('road'); expect(surfaceAt(-18, 420)).toBe('walk');
    expect(pts.map(([x, y]) => surfaceAt(x, y))).toEqual(s0);
  });
  it('les files des voitures automatiques restent dans l\'aire, à 1,2 m des murs au moins, hors de tout solide de la zone', () => {
    ouvrir(); let n = 0;
    for (const l of LANES) for (let i = 0; i < l.n; i++) {
      if (l.y[i] <= WORLD.halfH + 0.5) continue; n++;
      if (!(margeAire(l.x[i], l.y[i]) >= 1.2)) expect(margeAire(l.x[i], l.y[i])).toBeGreaterThanOrEqual(1.2);
      for (const s of paquet.sim.solides) if (!(staticGap(s, l.x[i], l.y[i]) > 1.2)) expect(staticGap(s, l.x[i], l.y[i])).toBeGreaterThan(1.2);
    }
    expect(n).toBeGreaterThan(20);
  });
});

describe('catalogue lu par le serveur', () => {
  it('une position dans une zone est admise telle quelle, zone ouverte ou non ; ailleurs elle est ramenée sur la place', () => {
    const o = { x: 0, y: 0 };
    expect(zoneEn(0, 300)?.nom).toBe('royale'); expect(zoneEn(40, 300)).toBeNull(); expect(zoneEn(0, 100)).toBeNull();
    admettre(2, 300, o); expect(o).toEqual({ x: 2, y: 300 });
    admettre(40, 300, o); expect(o).toEqual({ x: 40, y: 172 });
    admettre(0, 900, o); expect(o).toEqual({ x: 0, y: 172 });
    admettre(-300, -20, o); expect(o).toEqual({ x: -106.5, y: -20 });
  });
});
