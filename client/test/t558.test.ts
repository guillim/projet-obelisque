// T558 — édifices que l'on reconnaît autour de la place : musée d'Orsay et ambassade des États-Unis dans la ville lointaine, dôme des
// Invalides et tour Eiffel à leur vraie place dans l'horizon peint. Sans navigateur ; chaque contrôle lit la géométrie construite.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { OSM_REF } from '@shared/map-data';
import { ambassade, AMBASSADE, ORSAY, peindreDome, VRAIS } from '../src/decor/notables-loin';
import { LIEUX } from '@shared/lieux';
import { suitesDe } from '../src/decor/fenetre';
import { trianglesRive } from '../src/decor/rive-loin';
import { SH } from '../src/soleil';

const muet = () => new Proxy({ createImageData: (w: number, h: number) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }), getImageData: (_x: number, _y: number, w: number, h: number) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
  createRadialGradient: () => ({ addColorStop() {} }), createLinearGradient: () => ({ addColorStop() {} }), measureText: () => ({ width: 10 }) } as Record<string, unknown>, { get: (o, k: string) => o[k] ?? (() => undefined), set: () => true });
(globalThis as unknown as Record<string, unknown>).document ??= { createElement: () => ({ width: 0, height: 0, style: {}, getContext: muet, addEventListener() {} }) };
const { buildLointain, Maille } = await import('../src/lointain');

const scene = new THREE.Scene(); buildLointain(scene, SH, 0xc4d4e4, OSM_REF.south.bankY, OSM_REF.south.farBankY);
const ville = scene.getObjectByName('lointain-ville') as THREE.Mesh, musee = scene.getObjectByName('orsay-loin') as THREE.Mesh, pano = scene.getObjectByName('lointain-panorama') as THREE.Mesh, Q0 = OSM_REF.south.farBankY - 14;
type Tri = { c: THREE.Vector3; n: THREE.Vector3; aire: number; l: number; bleu: boolean; rouge: boolean };
const T: Tri[] = [];
// l'indice de la ville est écrit deux fois (secteurs)
for (const [o, part] of [[ville, 2], [musee, 1]] as const) { const p = o.geometry.attributes.position, k = o.geometry.attributes.color, i = o.geometry.index!, v = (q: number) => new THREE.Vector3().fromBufferAttribute(p, i.getX(q));
  for (let q = 0; q < i.count / part; q += 3) { const a = v(q), b = v(q + 1), c = v(q + 2), n = b.clone().sub(a).cross(c.clone().sub(a)), s = i.getX(q), [r, g, bl] = [k.getX(s), k.getY(s), k.getZ(s)];
    T.push({ c: a.add(b).add(c).divideScalar(3), aire: n.length() / 2, n: n.normalize(), l: (r + g + bl) / 3, bleu: bl > 2.5 * r && bl > 2 * g, rouge: r > 4 * g && r > 4 * bl }); } }
/** Triangles dont le centre est dans la boîte x0…x1, y0…y1 (simulation), h0…h1, tournés vers (0, ny) si donné. */
const dans = (x0: number, x1: number, y0: number, y1: number, h0: number, h1: number, ny = 0) => T.filter(t => t.c.x > x0 && t.c.x < x1 && -t.c.z > y0 && -t.c.z < y1 && t.c.y > h0 && t.c.y < h1 && (!ny || -t.n.z * ny > 0.99));
const aire = (q: Tri[]) => q.reduce((s, t) => s + t.aire, 0);

describe('T558 : musée d\'Orsay', () => {
  it('un maillage à lui, qu\'un lieu peut remplacer, sur le matériau de la ville, et moins de 2 000 triangles avec l\'ambassade', () => {
    expect(musee.material).toBe(ville.material); musee.geometry.computeBoundingBox(); const b = musee.geometry.boundingBox!; expect(b.min.x).toBeGreaterThan(ORSAY.x0 - 2); expect(b.max.x).toBeLessThan(ORSAY.x1 + 2);
    // dessiné avec les autres pièces lointaines : pas d'appel à lui (`reunirLieux`)
    const buf = (o: THREE.Object3D | undefined) => (o as THREE.Mesh).geometry.attributes.position.array.buffer; expect(buf(musee)).toBe(buf(scene.getObjectByName('lieux-loin'))); expect(musee.layers.mask).toBe(0);
    const m = new Maille(() => [1, 1, 1]); ambassade(m, []); expect(musee.geometry.index!.count / 3 + m.i.length / 3).toBeLessThan(2000);
  });
  it('il se replie et revient avec le front de la rive gauche (`rive-loin`), pas ses voisins de `lieux-loin`', () => {
    const lieux = scene.getObjectByName('lieux-loin') as THREE.Mesh, p = lieux.geometry.attributes.position, ix = lieux.geometry.index!, premier = p.count - musee.geometry.attributes.position.count;
    const cam = new THREE.PerspectiveCamera(60, 2, 0.5, 1600); cam.position.set(640, 6, 190); cam.lookAt(640, 10, 350); cam.updateMatrixWorld();
    const muette = { getContext: () => ({ drawElementsInstanced() {} }), extensions: { has: () => false }, info: { update() {} } } as unknown as THREE.WebGLRenderer;
    /** Triangles envoyés : ceux du musée, les autres. */
    const envoyes = (): [number, number] => { const vide = null as never; lieux.onBeforeRender(vide, scene, cam, lieux.geometry, lieux.material as THREE.Material, vide); const n: [number, number] = [0, 0];
      for (const [d, k] of suitesDe(lieux)) for (let i = d; i < Math.min(ix.count, d + k); i += 3) n[ix.getX(i) >= premier ? 0 : 1]++; lieux.onAfterRender(muette, scene, cam, lieux.geometry, lieux.material as THREE.Material, vide); return n; };
    const tout = envoyes(); expect(tout[0]).toBeGreaterThan(500);
    const rive = new THREE.Object3D(); rive.name = 'rive-loin'; scene.add(rive); expect(envoyes()).toEqual(tout);
    rive.visible = false; expect(envoyes()).toEqual([0, tout[1]]); rive.visible = true; expect(envoyes()).toEqual(tout);
    rive.userData.zc = 1; expect(envoyes()).toEqual([0, tout[1]]); rive.userData.zc = 0; expect(envoyes()).toEqual(tout); scene.remove(rive);
  });
  it('jamais deux musées : tout lieu qui remplace le quai lointain cite `rive-loin`, et la ville ne garde rien d\'Orsay ni de ses voisins', () => {
    const quais = LIEUX.filter(z => z.remplace?.includes('quai-loin')); expect(quais.map(z => z.nom).sort()).toEqual(['galerie', 'quai']);
    for (const z of quais) expect(z.remplace, z.nom).toContain('rive-loin');
    const g = ville.geometry, i = g.index!, p = g.attributes.position, plies = new Set(trianglesRive(g)); let murs = 0;
    for (let q = 0; q < i.count; q += 3) { let h = 0, n = 0; for (let c = 0; c < 3; c++) { const v = i.getX(q + c); h = Math.max(h, p.getY(v)); if (p.getX(v) > 425 && p.getX(v) < 805 && -p.getZ(v) > Q0 - 76 && -p.getZ(v) < Q0 + 6) n++; }
      if (n === 3 && h > 6) { murs++; expect(plies.has(q)).toBe(true); } }
    expect(murs).toBeGreaterThan(50);
  });
  it('deux grands cadrans sombres cerclés de clair, aux places relevées, face à la Seine', () => {
    for (const x of ORSAY.horloges) { const F = dans(x - 6, x + 6, Q0 + 3.5, Q0 + 5, ORSAY.cadran - 6, ORSAY.cadran + 6, 1), d = (t: Tri) => Math.hypot(t.c.x - x, t.c.y - ORSAY.cadran), R = ORSAY.rayon;
      const verre = F.filter(t => d(t) < R && t.l < 0.2), cercle = F.filter(t => d(t) > R && d(t) < R + 1.1 && t.l > 0.5);
      expect(aire(verre) / (Math.PI * R * R)).toBeGreaterThan(0.9); expect(aire(cercle) / (Math.PI * ((R + 1.1) ** 2 - R * R))).toBeGreaterThan(0.9);
      // au-dessus du cadran : fronton, toit d'ardoise et flèche
      expect(Math.max(...dans(x - 10, x + 10, Q0 - 20, Q0 + 5, 25, 60).map(t => t.c.y))).toBeGreaterThan(38); }
  });
  it('sept baies en plein cintre entre les pavillons, aux places relevées, et la longue toiture derrière', () => {
    for (const x of ORSAY.baies) { const V = dans(x - 5, x + 5, Q0 + 0.9, Q0 + 1.3, 5, 14, 1).filter(t => t.l < 0.45 && t.aire < 60); expect(aire(V), `baie ${x}`).toBeGreaterThan(60); expect(aire(V)).toBeLessThan(90); }
    const toit = dans(ORSAY.horloges[0], ORSAY.horloges[1], Q0 - ORSAY.prof, Q0, ORSAY.corniche + 2, ORSAY.faite + 1).filter(t => t.n.y > 0.3); expect(aire(toit)).toBeGreaterThan(5000);
  });
  it('rien de l\'horizon peint ne passe devant depuis la place : l\'anneau proche est ouvert vers lui', () => {
    const p = pano.geometry.attributes.position, i = pano.geometry.index!, ray = new THREE.Ray(), h = new THREE.Vector3();
    const m = new THREE.Mesh(pano.geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), rc = new THREE.Raycaster(); expect(p.count).toBeGreaterThan(100); expect(i.count % 3).toBe(0);
    for (const [ox, oy] of [[-100, 165], [0, 0], [100, -165], [-100, -165], [60, 60]]) for (const x of [530, ...ORSAY.horloges, 714]) { const o = new THREE.Vector3(ox, 2, -oy), but = new THREE.Vector3(x, 20, -(Q0 + 4)); h.copy(but).sub(o); ray.set(o, h.clone().normalize());
      rc.set(o, ray.direction); rc.far = h.length() - 1; expect(rc.intersectObject(m).length, `de ${ox}, ${oy} vers ${x}`).toBe(0); }
  });
});

describe('T558 : ambassade des États-Unis', () => {
  const A = AMBASSADE;
  it('façade sud de treize travées sur quatre rangs, porte en plein cintre, avant-corps', () => {
    const pas = A.l / A.travees;
    for (let i = 0; i < A.travees; i++) { const x = A.x + (i + 0.5) * pas, B = dans(x - 0.8, x + 0.8, A.y - 1.3, A.y, 0, A.haut - 1.6, -1).filter(t => t.l < 0.2); for (const h of [2.7, 8.2, 12.2, 17]) expect(B.some(t => Math.abs(t.c.y - h) < 1.6), `travée ${i} à ${h} m`).toBe(true); }
    expect(aire(dans(A.x, A.x + A.l, A.y - 1, A.y - 0.8, 0, A.haut, -1).filter(t => t.aire > 50))).toBeGreaterThan(300);
  });
  it('drapeau au-dessus du toit : canton bleu et bandes rouges, des deux côtés', () => {
    for (const ny of [1, -1]) { const D = T.filter(t => t.c.y > A.haut + 4 && Math.abs(t.c.x - (A.x + A.l / 2)) < 8 && Math.abs(-t.c.z - A.y - 3) < 1 && -t.n.z * ny > 0.5);
      expect(aire(D.filter(t => t.bleu))).toBeGreaterThan(4); expect(new Set(D.filter(t => t.rouge).map(t => Math.round((t.c.y - A.haut - 5.4) * 13 / 3.4 / 2 - 0.25))).size).toBeGreaterThanOrEqual(7); }
  });
  it('portail : une pile de pierre de part et d\'autre de l\'allée, sur la ligne de la grille', () => {
    const [[x0, y0], [x1, y1]] = A.grille;
    for (const x of A.portail) { const y = y0 + (y1 - y0) * (x - x0) / (x1 - x0); expect(dans(x - 1.3, x + 1.3, y - 1.3, y + 1.3, 0.5, 7).length).toBeGreaterThan(20); }
  });
});

describe('T558 : horizon à la vraie place', () => {
  const pos = pano.geometry.attributes.position, vrais = pano.geometry.userData.vrais as [typeof VRAIS.dome, number][];
  const rendre = (x: number, y: number, h: number) => { const cam = new THREE.PerspectiveCamera(); cam.position.set(x, h, -y); (pano.onBeforeRender as unknown as (r: null, s: null, c: THREE.Camera) => void)(null, null, cam); };
  /** Cap et élévation (degrés) du haut, et largeur apparente, de la carte qui commence au sommet s. */
  const vue = (s: number, x: number, y: number, h: number) => { const q = (k: number) => new THREE.Vector3().fromBufferAttribute(pos, s + k).add(pano.position).sub(new THREE.Vector3(x, h, -y)), a = q(2), b = q(3), m = a.clone().add(b).multiplyScalar(0.5); return { cap: Math.atan2(-m.z, m.x) * 180 / Math.PI, haut: Math.atan2(m.y, Math.hypot(m.x, m.z)) * 180 / Math.PI, large: a.clone().setY(0).angleTo(b.clone().setY(0)) * 180 / Math.PI, dist: Math.hypot(m.x, m.z), gauche: b.clone().cross(a).y < 0 }; };
  it('le dôme et la tour dans leur direction, à leur hauteur et à leur largeur, de la place, du pont et de l\'avenue Winston-Churchill', () => {
    expect(vrais.map(v => v[0])).toEqual([VRAIS.tour, VRAIS.dome, VRAIS.tour]);
    for (const [x, y, h] of [[0, 0, 2.4], [-100, 160, 2.4], [0, -170, 2.4], [-509, -140, 2.4], [560, -100, 2.4], [40, 60, 45]]) { rendre(x, y, h);
      for (const [e, s] of vrais) { const v = vue(s, x, y, h), d = Math.hypot(e.x - x, e.y - y), dc = (v.cap - Math.atan2(e.y - y, e.x - x) * 180 / Math.PI + 540) % 360 - 180;
        expect(Math.abs(dc)).toBeLessThan(0.02); expect(Math.abs(v.haut - Math.atan2(e.h - h, d) * 180 / Math.PI)).toBeLessThan(0.02); expect(Math.abs(v.large - 2 * Math.atan(e.l / 2 / d) * 180 / Math.PI)).toBeLessThan(0.05); expect(v.dist).toBeLessThan(1000); expect(v.gauche).toBe(true); } }
  });
  it('la carte ne saute pas : d\'un pas de 0,2 m à l\'autre, elle tourne de moins de 0,02° ; caméra fixe, rien n\'est renvoyé', () => {
    const s = vrais[1][1]; let avant: number | null = null;
    for (let k = 0; k < 40; k++) { const x = -114 + 0.2 * k; rendre(x, -120, 2.4); const c = vue(s, x, -120, 2.4).cap; if (avant !== null) expect(Math.abs(c - avant)).toBeLessThan(0.02); avant = c; }
    const n = (pos as THREE.BufferAttribute).version; for (let k = 0; k < 5; k++) rendre(-106.2, -120, 2.4); expect((pos as THREE.BufferAttribute).version).toBe(n);
  });
  it('le dôme est peint d\'or : la calotte et la flèche lisent une teinte franche, pas la brume', () => {
    const couleurs: string[] = [], g = new Proxy({} as Record<string, unknown>, { get: (o, k: string) => k === 'createLinearGradient' ? () => ({ addColorStop: (_q: number, c: string) => couleurs.push(c) }) : o[k] ?? (() => undefined), set: () => true });
    peindreDome(g as unknown as CanvasRenderingContext2D, 250, 250, (hex, k) => [16, 8, 0].map((s, i) => Math.round((hex >> s & 255) + ([0xc4, 0xd4, 0xe4][i] - (hex >> s & 255)) * k)).join());
    const or = couleurs.map(c => c.split(',').map(Number)).filter(([r, v, b]) => r > 170 && r - b > 90 && v > b); expect(or.length).toBeGreaterThanOrEqual(5);
  });
});
