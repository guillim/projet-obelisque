// T252 — objets vus de près et tour lointaine : boîtes aux arêtes abattues et moulures (`decor/volumes.ts`), abri de bus
// (`decor/abri.ts`), piédestal mouluré des chevaux (`decor/chevaux.ts`), tour métallique du panorama et ses lumières de nuit
// (`lointain.ts`). Sans navigateur : géométries construites comme dans le jeu, sur un canevas factice pour le lointain.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { SHELTERS } from '@shared/world';
import { ABRI, abriBus } from '../src/decor/abri';
import { groupe, PIEDESTAL, SOCLE, TEINTES } from '../src/decor/chevaux';
import { biseau, cadre, moulure } from '../src/decor/volumes';
import { PLACE, ROYALE_MURS, ZONES } from '@shared/zones';
import { buildLointain, decalagePanorama, GRUE_Y, lointainNuit, plierGrue, TOUR } from '../src/lointain';
import { SH } from '../src/soleil';

const ctx2d = () => new Proxy({ createImageData: (w: number, h: number) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }), getImageData: (_x: number, _y: number, w: number, h: number) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
  createRadialGradient: () => ({ addColorStop() {} }), createLinearGradient: () => ({ addColorStop() {} }), measureText: () => ({ width: 10 }) } as Record<string, unknown>, { get: (o, k: string) => o[k] ?? (() => undefined), set: () => true });
(globalThis as unknown as Record<string, unknown>).document ??= { createElement: () => ({ width: 0, height: 0, style: {}, getContext: ctx2d, addEventListener() {} }) };

const tri = (g: THREE.BufferGeometry) => (g.index ? g.index.count : g.attributes.position.count) / 3;
/** Triangles [centre, normale géométrique, normale stockée] d'une géométrie. */
function triangles(g0: THREE.BufferGeometry): { c: THREE.Vector3; n: THREE.Vector3; ns: THREE.Vector3 }[] {
  const g = g0.index ? g0.toNonIndexed() : g0, p = g.attributes.position, nn = g.attributes.normal, out = [];
  for (let i = 0; i < p.count; i += 3) { const a = new THREE.Vector3().fromBufferAttribute(p, i), b = new THREE.Vector3().fromBufferAttribute(p, i + 1), c = new THREE.Vector3().fromBufferAttribute(p, i + 2);
    out.push({ c: a.clone().add(b).add(c).divideScalar(3), n: b.clone().sub(a).cross(c.clone().sub(a)).normalize(), ns: new THREE.Vector3().fromBufferAttribute(nn, i) }); }
  return out;
}
const boite = (g: THREE.BufferGeometry) => { g.computeBoundingBox(); return [...g.boundingBox!.min.toArray(), ...g.boundingBox!.max.toArray()].map(v => +v.toFixed(3) + 0); };

describe('T252 : volumes à arêtes abattues et moulures', () => {
  it('biseau : l\'enveloppe de la boîte, des chanfreins sur les arêtes, toutes les faces vers l\'extérieur, pas de fond', () => {
    const g = biseau(2, 1, 3, 0.1, 5, 6, 7), T = triangles(g), O = new THREE.Vector3(5, 6, 7);
    expect(boite(g)).toEqual([4, 5.5, 5.5, 6, 6.5, 8.5]); expect(tri(g)).toBe(42); expect(tri(biseau(2, 1, 3, 0.1, 0, 0, 0, 0))).toBe(30);
    for (const t of T) { expect(t.n.dot(t.c.clone().sub(O))).toBeGreaterThan(0); expect(t.n.dot(t.ns)).toBeGreaterThan(0.999); }
    // 12 arêtes et 8 coins abattus : des normales qui ne suivent aucun axe (la boîte nue n'en a pas) ; rien ne regarde le sol au ras du bas
    expect(T.filter(t => Math.max(Math.abs(t.n.x), Math.abs(t.n.y), Math.abs(t.n.z)) < 0.99).length).toBe(32);
    expect(T.filter(t => t.n.y < -0.99).length).toBe(0);
  });
  it('moulure et cadre : pans tournés vers l\'extérieur de l\'axe, larmier vers le bas, panneau en creux derrière son bandeau', () => {
    const m = moulure(2, 4, [[0.3, 0], [0.3, 0.5], [0, 0.6], [0, 2], [0.4, 2], [0.4, 2.3]]), T = triangles(m);
    expect(tri(m)).toBe(5 * 8 + 2); expect(boite(m)).toEqual([-1.4, 0, -2.4, 1.4, 2.3, 2.4]);
    for (const t of T) expect(t.n.x * t.c.x + t.n.z * t.c.z).toBeGreaterThanOrEqual(-1e-6);
    expect(T.filter(t => t.n.y < -0.99 && Math.abs(t.c.y - 2) < 1e-6).length).toBe(8);   // le dessous du larmier
    expect(T.filter(t => t.n.y > 0.99 && Math.abs(t.c.y - 2.3) < 1e-6).length).toBe(2);   // le dessus
    const c = cadre(3, 2, 0.4, 0.1), C = triangles(c);
    expect(tri(c)).toBe(18); expect(boite(c)).toEqual([-1.5, -1, -0.1, 1.5, 1, 0]);
    for (const t of C) expect(t.n.z).toBeGreaterThan(0.5);
    expect(C.filter(t => Math.abs(t.c.z + 0.1) < 1e-6).length).toBe(2); expect(C.filter(t => t.n.z < 0.99).length).toBe(8);
  });
});

describe('T252 : piédestal des chevaux', () => {
  const g = groupe(), T = triangles(g), { l, p, de: [y0, y1], creux, ombre } = PIEDESTAL;
  it('base moulurée, dé à quatre panneaux en creux, corniche ; même enveloppe que la boîte de toujours', () => {
    expect(tri(g)).toBe(146); expect(boite(g)).toEqual([-1.9, 0, -3, 1.9, SOCLE, 3]);
    // un fond de panneau par face du dé, en retrait de `creux`, à mi-hauteur
    const ym = (y0 + y1) / 2, fonds = [[l / 2 - creux, 0], [-(l / 2 - creux), 0], [0, p / 2 - creux], [0, -(p / 2 - creux)]];
    for (const [x, z] of fonds) expect(T.filter(t => Math.abs(t.c.y - ym) < 0.7 && (x ? Math.abs(t.c.x - x) < 1e-4 : Math.abs(t.c.z - z) < 1e-4)).length).toBe(2);
    // moulures : au moins quatre inclinaisons de pan sous le dé et trois au-dessus (une boîte n'en a qu'une)
    const pentes = (a: number, b: number) => new Set(T.filter(t => t.c.y > a && t.c.y < b && t.c.z > 2.8 && Math.abs(t.n.x) < 0.01).map(t => t.n.y.toFixed(2))).size;
    expect(pentes(0, y0)).toBeGreaterThanOrEqual(4); expect(pentes(y1, SOCLE - 0.01)).toBeGreaterThanOrEqual(3);
  });
  it('l\'ombre de la corniche est cuite en haut du dé et sous les moulures, la pierre garde sa teinte ailleurs', () => {
    const P = g.attributes.position, C = g.attributes.color, N = g.attributes.normal, pierre = new THREE.Color(TEINTES.piedestal);
    let haut = 0, plein = 0;
    for (let i = 0; i < P.count; i++) { const y = P.getY(i), k = C.getX(i) / pierre.r;
      if (Math.abs(y - y1) < 1e-4 && Math.abs(N.getY(i)) < 0.01) { expect(k).toBeCloseTo(ombre, 3); haut++; }
      if (Math.abs(y - y0) < 1e-4 && Math.abs(N.getY(i)) < 0.01 && Math.abs(N.getZ(i)) > 0.99) { expect(k).toBeCloseTo(1, 3); plein++; }
      if (N.getY(i) < -0.3) expect(C.getX(i)).toBeLessThan(pierre.r * 0.8); }
    expect(haut).toBeGreaterThanOrEqual(16); expect(plein).toBeGreaterThanOrEqual(8); expect(ombre).toBeLessThan(0.8); expect(ombre).toBeGreaterThan(0.65);
  });
});

describe('T252 : abri de bus', () => {
  const g = abriBus(), P = g.attributes.position, C = g.attributes.color;
  it('tient dans son solide sous le toit, toit mince en débord, moins de 420 triangles', () => {
    const s = SHELTERS[0], hl = Math.max(s.hw, s.hh), hp = Math.min(s.hw, s.hh);
    let ymax = 0;
    for (let i = 0; i < P.count; i++) { const y = P.getY(i); ymax = Math.max(ymax, y); expect(y).toBeGreaterThanOrEqual(0);
      if (y < ABRI.toit - 0.1) { expect(Math.abs(P.getX(i))).toBeLessThanOrEqual(hl + 1e-6); expect(Math.abs(P.getZ(i))).toBeLessThanOrEqual(hp + 1e-6); } }
    expect(ymax).toBeLessThan(ABRI.toit + 0.03); expect(ymax).toBeGreaterThan(2.4);
    expect(tri(g)).toBeLessThanOrEqual(420); expect(tri(g)).toBeGreaterThan(200);
  });
  it('vitrages : sombres au pied, reflet du ciel en haut ; feuille d\'information à lignes, sans grand panneau blanc', () => {
    const bas = new THREE.Color(ABRI.vitre.bas), haut = new THREE.Color(ABRI.vitre.haut), feuille = new THREE.Color(ABRI.feuille);
    const pres = (i: number, c: THREE.Color) => Math.abs(C.getX(i) - c.r) + Math.abs(C.getY(i) - c.g) + Math.abs(C.getZ(i) - c.b) < 1e-3;
    let nb = 0, nh = 0, yb = 0, yh = 0, blanc = 0; const teintes = new Set<string>();
    for (let i = 0; i < P.count; i++) { if (pres(i, bas)) { nb++; yb = Math.max(yb, P.getY(i)); } if (pres(i, haut)) { nh++; yh = Math.max(yh, P.getY(i)); }
      if (P.getX(i) > 2) teintes.add([C.getX(i), C.getY(i), C.getZ(i)].map(v => v.toFixed(2)).join());
      if (pres(i, feuille)) blanc++; }
    // 4 vitrages × 2 faces : un rang de sommets au pied, un en haut (4 et 4 par face, non indexé : 12 par rang de deux triangles)
    expect(nb).toBeGreaterThanOrEqual(8 * 3); expect(nh).toBeGreaterThanOrEqual(8 * 3); expect(yb).toBeLessThan(0.3); expect(yh).toBeGreaterThan(2.2);
    expect(haut.b).toBeGreaterThan(bas.b * 3); expect(haut.b).toBeGreaterThan(haut.r);
    expect(teintes.size).toBeGreaterThanOrEqual(7);   // cadre, feuille, bandeau, plan, trois lignes, horaires
    expect(blanc).toBe(12);                             // la feuille pâle : deux faces du caisson seulement (2 × 6 sommets)
  });
});

describe('T252 : tour métallique du panorama', () => {
  const scene = new THREE.Scene(); buildLointain(scene, SH, 0xd6dbdc, -260, -400);
  const pano = scene.getObjectByName('lointain-panorama') as THREE.Mesh, g = pano.geometry, P = g.attributes.position, C = g.attributes.color, n = P.count;
  it('profil réel : il s\'affine sans cesse, pieds de 125 m pour 330 m ; brun-gris moins voilé au sommet qu\'au pied', () => {
    for (let k = 1; k < TOUR.profil.length; k++) { expect(TOUR.profil[k][0]).toBeGreaterThan(TOUR.profil[k - 1][0]); expect(TOUR.profil[k][1]).toBeLessThanOrEqual(TOUR.profil[k - 1][1]); }
    expect(TOUR.profil[0][1] * 2).toBe(125); expect(TOUR.profil[TOUR.profil.length - 1][0]).toBe(TOUR.haut);
    const c = new THREE.Color(TOUR.brun); expect(c.r).toBeGreaterThan(c.g); expect(c.g).toBeGreaterThan(c.b); expect(0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b).toBeLessThan(0.08);
    expect(TOUR.voile[0]).toBeLessThan(TOUR.voile[2]); expect(TOUR.voile[2]).toBeLessThan(0.52);
  });
  it('T442 : la grue du nord-ouest se replie passé son seuil, sans hésiter ; rien d\'autre ne bouge', () => {
    // surface des cartes de l'horizon, et celle de la grue (azimut 116,6° du jeu, 64 m)
    const aire = (grue: boolean) => { let s = 0; const I = g.index!; for (let i = 0; i < I.count; i += 3) { const [a, b, c] = [0, 1, 2].map(k => new THREE.Vector3().fromBufferAttribute(P, I.getX(i + k))), m = a.clone().add(b).add(c).divideScalar(3), t = b.clone().sub(a).cross(c.clone().sub(a)).length() / 2;
      if ((Math.hypot(m.x + 150, m.z + 300) < 40) === grue) s += t; } return s; };
    const [carte, reste] = [aire(true), aire(false)]; expect(carte).toBeCloseTo(64 * 64, 0);
    plierGrue(g, -(GRUE_Y - 0.2)); expect(aire(true)).toBeCloseTo(carte, 3);
    plierGrue(g, -(GRUE_Y + 0.2)); expect(aire(true)).toBeLessThan(1); expect(aire(false)).toBeCloseTo(reste, 3);
    for (const d of [-0.2, 0.2, -1]) { plierGrue(g, -(GRUE_Y + d)); expect(aire(true), `${d}`).toBeLessThan(1); }
    plierGrue(g, 0); expect(aire(true)).toBeCloseTo(carte, 3);
  });
  it('T678 : au seuil, les murs de la rue Royale cachent toute la carte de la grue ; sur la place elle reste dessinée', () => {
    // le sommet de la carte (64 m), décalé comme le panorama, vu de tout point de la bande du seuil (marge de 3 m comprise), d'un mur à
    // l'autre, l'œil à pied (2,35 m) ou au ballon tenu (3,4 m) : la ligne de vue coupe le mur ouest dans un tronçon bâti, sous les 17 m
    // déclarés (`ecran.haut` ; les façades en font 19 et plus). Mesuré : 1,08 m de marge au pire, l'œil à 3,4 m contre le mur est
    const royale = ZONES.find(z => z.nom === 'royale')!, haut = royale.ecran!.haut;
    const pire = (seuil: number) => { let marge = Infinity;
      for (let cy = seuil - 3.2; cy <= seuil + 0.21; cy += 0.2) for (const [y0, y1, a, b] of ROYALE_MURS) { if (cy < y0 || cy > y1) continue; const demi = Math.max(a, b);
        for (let cx = -demi + 0.85; cx <= demi - 0.85; cx += 0.5) for (const oeil of [2.35, 3.4]) for (const k of [-1, 0, 1]) {
          const [dx, dz] = decalagePanorama(cx, -cy, PLACE.halfW, PLACE.halfH), d = Math.hypot(150, 300), px = -150 + k * 300 / d * 32 + dx, py = 300 + k * 150 / d * 32 - dz;
          const t = (-demi - cx) / (px - cx), ym = cy + t * (py - cy), hm = oeil + t * (64 - oeil);
          marge = Math.min(marge, ym > y0 && ym < y1 ? haut - hm : -Infinity);
        } }
      return marge; };
    expect(pire(GRUE_Y)).toBeGreaterThan(1);
    // témoins : l'ancien seuil n'a aucun mur de la rue autour de lui ; au nord du carrefour, la rue est trop large pour cacher le sommet
    expect(pire(800)).toBe(Infinity); expect(pire(400)).toBeLessThan(0);
    // la place et ses abords : la carte est entière pour toute caméra jusqu'au bord nord de la place
    const I = g.index!, avant = Array.from(I.array as ArrayLike<number>);
    for (const y of [-PLACE.halfH, 0, PLACE.halfH, PLACE.halfH + 20]) { plierGrue(g, -y); expect(Array.from(I.array as ArrayLike<number>)).toEqual(avant); }
    expect(GRUE_Y - 3).toBeGreaterThan(PLACE.halfH + 20);
  });
  it('à son azimut et à sa taille apparente : 248° vrais, 330 m vus de 2,1 km', () => {
    // la carte des lumières (les quatre derniers sommets) est posée sur celle de la tour
    const x = (P.getX(n - 4) + P.getX(n - 3)) / 2, y = -(P.getZ(n - 4) + P.getZ(n - 3)) / 2, d = Math.hypot(x, y), h = P.getY(n - 1) - P.getY(n - 4), w = Math.hypot(P.getX(n - 3) - P.getX(n - 4), P.getZ(n - 3) - P.getZ(n - 4));
    const azimut = ((Math.atan2(x, y) * 180 / Math.PI + 25.8) % 360 + 360) % 360;
    expect(Math.abs(azimut - 247.7)).toBeLessThan(1.5); expect(d).toBeGreaterThan(880); expect(d).toBeLessThanOrEqual(901);
    expect(Math.abs(h / d - 330 / 2112) / (330 / 2112)).toBeLessThan(0.03); expect(Math.abs(w / h - 125 / 330) / (125 / 330)).toBeLessThan(0.03);
    let jumelle = false;
    for (let i = 0; i + 3 < n - 4; i++) if ([0, 1, 2, 3].every(k => Math.abs(P.getX(i + k) - P.getX(n - 4 + k)) + Math.abs(P.getY(i + k) - P.getY(n - 4 + k)) + Math.abs(P.getZ(i + k) - P.getZ(n - 4 + k)) < 1e-4)) jumelle = true;
    expect(jumelle).toBe(true);
  });
  it('ses lumières : hors de la plage dessinée le jour, dessinées la nuit, de la teinte voulue quelle que soit celle du panorama', () => {
    const total = g.index!.count, m = pano.material as THREE.MeshBasicMaterial, camera = new THREE.PerspectiveCamera(), rendre = () => (pano.onBeforeRender as unknown as (r: null, s: null, c: THREE.Camera) => void)(null, null, camera);
    expect(g.drawRange.count).toBe(total - 6); rendre();
    for (let i = n - 4; i < n; i++) expect(C.getX(i) + C.getY(i) + C.getZ(i)).toBe(0);
    for (const teinte of [0x120f1c, 0x39456f]) { m.color.setHex(teinte); lointainNuit(true); expect(g.drawRange.count).toBe(total); rendre();
      for (let i = n - 4; i < n; i++) { expect(C.getX(i) * m.color.r).toBeCloseTo(TOUR.or[0], 4); expect(C.getY(i) * m.color.g).toBeCloseTo(TOUR.or[1], 4); expect(C.getZ(i) * m.color.b).toBeCloseTo(TOUR.or[2], 4); } }
    lointainNuit(false); expect(g.drawRange.count).toBe(total - 6);
    // les autres cartes ne changent pas de teinte
    expect(C.getX(n - 5)).toBeGreaterThan(0.5);
  });
});
