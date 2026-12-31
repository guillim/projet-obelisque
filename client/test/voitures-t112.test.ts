// T112 — lot visuel des voitures (B136, B137, B133, B108), sans navigateur : la géométrie des deux modèles et la règle de niveau.
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';

// `buildFleet` dessine deux petites textures sur un canevas (halos des feux, taches d'ombre) : canevas factice, rien n'est dessiné
const ctx2d = () => new Proxy({ createImageData: (w: number, h: number) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }), createRadialGradient: () => ({ addColorStop() {} }) } as Record<string, unknown>,
  { get: (o, k: string) => o[k] ?? (() => undefined), set: () => true });
(globalThis as unknown as Record<string, unknown>).document ??= { createElement: () => ({ width: 0, height: 0, style: {}, getContext: ctx2d, addEventListener() {} }) };

import { AMBER, buildFleet, buildModel, estFeuStop, GLASS, GLASS_COTE, ALPHA_COTE, STOP_RAPPORT, TAIL } from '../src/cars';
import { COQUE_DIST, COQUE_HYST, enCoque, maillageLoin } from '../src/cars-coque';

const lin = (hex: number) => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255].map(v => Math.pow(v / 255, 2.2));
const proche = (a: number[], b: number[]) => a.every((v, k) => Math.abs(v - b[k]) < 1e-4);
const sommets = (g: THREE.BufferGeometry) => { const P = g.attributes.position, C = g.attributes.color, N = g.attributes.normal, K = g.attributes.aPiece, R = g.attributes.rm;
  return Array.from({ length: P.count }, (_, i) => ({ p: [P.getX(i), P.getY(i), P.getZ(i)], n: [N.getX(i), N.getY(i), N.getZ(i)], c: [C.getX(i), C.getY(i), C.getZ(i)], a: C.itemSize === 4 ? C.getW(i) : 1, piece: K.getX(i), rm: R ? [Math.round(R.getX(i) * 255), Math.round(R.getY(i) * 255)] : null })); };
const boite = (v: { p: number[] }[]) => [0, 1, 2].map(k => [Math.min(...v.map(q => q.p[k])), Math.max(...v.map(q => q.p[k]))]);
const G = [0, 1].map(buildModel), TRIS = [162, 162];

describe('B136 — les clignotants avant ne sont pas des feux stop', () => {
  for (const k of [0, 1]) it(`modèle ${k} : l'orange reste hors du masque, le rouge y est`, () => {
    const v = sommets(G[k].lamps), orange = v.filter(q => proche(q.c, lin(AMBER))), rouge = v.filter(q => proche(q.c, lin(TAIL)));
    expect(orange.length).toBeGreaterThan(0); expect(rouge.length).toBeGreaterThan(0);
    expect(orange.some(q => estFeuStop(q.c[0], q.c[1]))).toBe(false);
    expect(rouge.every(q => estFeuStop(q.c[0], q.c[1]))).toBe(true);
    // seuls des sommets rouges s'allument : le rouge domine le vert et le bleu d'un facteur STOP_RAPPORT au moins
    for (const q of v) if (estFeuStop(q.c[0], q.c[1])) expect(q.c[0]).toBeGreaterThan(q.c[1] * STOP_RAPPORT);
  });
  it('l\'ancien rapport de 3 allumait l\'orange (le défaut de B136)', () => { const [r, g] = lin(AMBER); expect(r >= g * 3 + 0.02).toBe(true); expect(estFeuStop(r, g)).toBe(false); });
});

describe('B137 — vitres latérales moins réfléchissantes, de côté seulement', () => {
  const lum = (c: number[]) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  for (const k of [0, 1]) it(`modèle ${k}`, () => {
    const v = sommets(G[k].glass), cote = v.filter(q => q.piece === 3), pare = v.filter(q => q.piece === 2);
    expect(cote.length).toBeGreaterThan(0); expect(pare.length).toBeGreaterThan(0);
    expect(cote.every(q => proche(q.c, lin(GLASS_COTE)) && Math.abs(q.a - ALPHA_COTE) < 1e-6)).toBe(true);
    expect(pare.every(q => proche(q.c, lin(GLASS)) && Math.abs(q.a - 0.42) < 1e-6)).toBe(true);
  });
  it('réflectance de face au plus 45 % de celle du pare-brise, et verre plus transparent qu\'avant (0,58)', () => {
    expect(lum(lin(GLASS_COTE)) / lum(lin(GLASS))).toBeLessThan(0.45); expect(ALPHA_COTE).toBeLessThan(0.5); expect(ALPHA_COTE).toBeGreaterThan(0.35);
  });
});

describe('B133 — les garnitures qui brillent sont communes aux deux niveaux proches', () => {
  const chrome = (q: { rm: number[] | null }) => !!q.rm && q.rm[1] === 255 && q.rm[0] === 18, alu = (q: { rm: number[] | null }) => !!q.rm && q.rm[1] === 255 && q.rm[0] === 77;
  const cle = (q: { p: number[] }) => q.p.map(x => x.toFixed(4)).join();
  for (const k of [0, 1]) it(`modèle ${k} : chaque sommet chromé ou alu du niveau ordinaire existe à l'identique au niveau détaillé`, () => {
    const ord = sommets(G[k].trim), hd = sommets(G[k].trimHD), brillants = ord.filter(q => chrome(q) || alu(q)), dansHD = new Set(hd.filter(q => chrome(q) || alu(q)).map(cle));
    expect(ord[0].rm).not.toBeNull();
    // poignées et glace de rétroviseur à part (formes propres à chaque niveau) : au moins 85 % des sommets brillants sont partagés (mesuré : 89 % sur la citadine)
    const partages = brillants.filter(q => dansHD.has(cle(q))).length;
    expect(brillants.length).toBeGreaterThan(300); expect(partages / brillants.length).toBeGreaterThan(0.85);
    // entourage de vitres : du chrome le long de la ceinture des deux côtés, au niveau ordinaire
    const s = G[k].spec, jonc = ord.filter(q => chrome(q) && q.p[0] < s.sail && q.p[0] > s.rearPaint && Math.abs(q.p[2]) > 0.5 && q.p[1] > 0.9);
    expect(jonc.some(q => q.p[2] > 0)).toBe(true); expect(jonc.some(q => q.p[2] < 0)).toBe(true);
  });
  it('SUV : les barres de toit sont au niveau ordinaire (alu au-dessus de la peinture du toit, à 8 cm près)', () => {
    const toit = boite(sommets(G[0].paint))[1][1], barres = sommets(G[0].trim).filter(q => alu(q) && q.p[1] > toit - 0.08 && Math.abs(q.p[2]) > 0.4);
    expect(barres.length).toBeGreaterThan(50);
  });
});

describe('B108 — coque des voitures garées très loin', () => {
  // aire (m²) des triangles d'un flanc (z > 0, normale surtout latérale) dont la couleur passe le filtre
  const aire = (v: ReturnType<typeof sommets>, garde: (c: number[]) => boolean) => { let a = 0;
    for (let i = 0; i < v.length; i += 3) { const [p, q, r] = [v[i].p, v[i + 1].p, v[i + 2].p]; if (p[2] <= 0 || Math.abs(v[i].n[2]) < 0.6 || !garde(v[i].c)) continue;
      const u = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], w = [r[0] - p[0], r[1] - p[1], r[2] - p[2]]; a += Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]) / 2; }
    return a; };
  const vitre = (c: number[]) => c[2] > c[0] * 1.5 && c[2] > 0.03, peint = (c: number[]) => Math.min(...c) > 0.99;
  for (const k of [0, 1]) it(`modèle ${k} : moins du quart du niveau lointain, même encombrement, même vitrage de côté`, () => {
    const c = sommets(G[k].coque!), f = sommets(G[k].far), bc = boite(c), bf = boite(f);
    expect(c.length / 3).toBe(TRIS[k]); expect(c.length).toBeLessThan(f.length / 4);
    expect(Math.abs(bc[0][0] - bf[0][0])).toBeLessThan(0.05); expect(Math.abs(bc[0][1] - bf[0][1])).toBeLessThan(0.05);   // longueur
    expect(Math.abs(bc[1][1] - bf[1][1])).toBeLessThan(0.06); expect(bc[1][0]).toBeLessThan(0.02);                         // hauteur du toit, roues au sol
    expect(Math.abs(bc[2][1] - bf[2][1])).toBeLessThan(0.05);                                                               // largeur
    // revue du 23 déc. : la première coque avait 0,70 m² de vitrage par flanc contre 1,02 (SUV), 0,62 contre 0,72 (citadine)
    const rv = aire(c, vitre) / aire(f, vitre), rp = aire(c, peint) / aire(f, peint);
    expect(rv).toBeGreaterThan(0.9); expect(rv).toBeLessThan(1.1); expect(rp).toBeGreaterThan(0.85); expect(rp).toBeLessThan(1.15);
    for (const q of c) expect(Math.hypot(q.n[0], q.n[1], q.n[2])).toBeCloseTo(1, 5);
    // jantes à la teinte du niveau lointain (elles étaient noires) : la couleur la plus claire des roues y est aussi
    const roue = (v: ReturnType<typeof sommets>) => v.filter(q => q.p[1] < G[k].spec.wr * 1.6 && Math.abs(q.n[2]) > 0.99 && !peint(q.c)), clair = (v: ReturnType<typeof sommets>) => Math.max(...roue(v).map(q => q.c[1]));
    expect(Math.abs(clair(c) / clair(f) - 1)).toBeLessThan(0.03); expect(clair(c)).toBeGreaterThan(0.08);   // 3 % : le niveau lointain repasse ses teintes par un arrondi sRGB
  });
  it('bascule avec hystérésis : pas à pas de 0,2 m, un seul changement par sens, aux bons seuils', () => {
    let e = false; const sorties: number[] = [], retours: number[] = [];
    for (let d = 70; d <= 90.001; d += 0.2) { const n = enCoque(d, e); if (n !== e) sorties.push(d); e = n; }
    for (let d = 90; d >= 69.999; d -= 0.2) { const n = enCoque(d, e); if (n !== e) retours.push(d); e = n; }
    expect(sorties.length).toBe(1); expect(sorties[0]).toBeGreaterThan(COQUE_DIST + COQUE_HYST); expect(sorties[0]).toBeLessThan(COQUE_DIST + COQUE_HYST + 0.21);
    expect(retours.length).toBe(1); expect(retours[0]).toBeLessThanOrEqual(COQUE_DIST); expect(retours[0]).toBeGreaterThan(COQUE_DIST - 0.21);
  });
  it('aucun clignotement à ±0,2 m de chaque seuil, quel que soit l\'état de départ', () => {
    for (const seuil of [COQUE_DIST, COQUE_DIST + COQUE_HYST]) for (const depart of [false, true]) {
      let e = depart, n = 0; for (let i = 0; i < 200; i++) { const s = enCoque(seuil + (i % 2 ? 0.2 : -0.2), e); if (s !== e) n++; e = s; }
      expect(n).toBeLessThanOrEqual(1);
    }
    expect(COQUE_HYST).toBeGreaterThanOrEqual(2);
  });
  // Le câblage dans la flotte réelle (`buildFleet`, sans navigateur) : une voiture garée est dessinée par un seul maillage, le bon
  it('flotte : lointain puis coque puis lointain, jamais les deux, et jamais de coque pour une voiture qui roule', () => {
    const scene = new THREE.Scene(), flotte = buildFleet(scene, [0, 1, 0, 1], [0xffffff, 0xffffff, 0xffffff, 0xffffff], 2, 2);
    const cam = new THREE.PerspectiveCamera(55, 844 / 390, 0.3, 900); cam.position.set(0, 0.8, 0); cam.lookAt(1, 0.8, 0); cam.updateMatrixWorld(true);
    // les maillages de la flotte, retrouvés par leur nombre de sommets ; les deux coques ont le même : dans l'ordre des modèles
    const mailles = (k: number, cle: 'coque' | 'far') => (scene.children.filter(o => (o as THREE.InstancedMesh).isInstancedMesh) as THREE.InstancedMesh[]).filter(o => (o.geometry.index ?? o.geometry.attributes.position).count === G[k][cle]!.attributes.position.count);
    const vu = (k: number) => { const c = mailles(k, 'coque'), f = mailles(k, 'far'); expect(c.length).toBe(2); expect(f.length).toBe(1); return [f[0].count, c[k].count]; };
    const image = (pos: number[][]) => { pos.forEach(([x, y], i) => flotte.set(i, x, y, 0, 0)); scene.onBeforeRender(null as never, scene, cam, null as never, null as never, null as never); };
    const derriere = [-300, 0];
    // la voiture garée 2 (SUV) seule devant la caméra, à d mètres ; les autres derrière elle
    const suite = [70, 79.8, 80.2, 85, 75.2, 74.8].map(d => { image([derriere, derriere, [d, 0], derriere]); return [...vu(0), ...vu(1), flotte.lod(2)].join(); });
    expect(suite).toEqual(['1,0,0,0,0', '1,0,0,0,0', '0,1,0,0,-1', '0,1,0,0,-1', '0,1,0,0,-1', '1,0,0,0,0']);
    // la voiture garée 3 (citadine) à 90 m : sa coque à elle, pas celle du SUV
    image([derriere, derriere, derriere, [90, 0]]); expect([...vu(0), ...vu(1)].join()).toBe('0,0,0,1');
    // une voiture qui roule (0, SUV) à 90 m : niveau lointain, jamais la coque
    image([[90, 0], derriere, derriere, derriere]); expect([...vu(0), ...vu(1), flotte.lod(0)].join()).toBe('1,0,0,0,0');
    expect(maillageLoin(true, false, 0)).toBe('far'); expect(maillageLoin(true, true, 1)).toBe('coque'); expect(maillageLoin(false, true, 1)).toBe('mid');
  });
});
