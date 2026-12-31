// T1080 — une voiture garée suit les distances de la circulation (proche à 32 m, détaillée à 16 m), dix voitures proches au plus, sans
// navigateur : la flotte réelle (`buildFleet`), voitures devant la caméra, niveau lu par `lod` et exemplaires comptés dans les maillages.
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';

// `buildFleet` dessine deux petites textures sur un canevas : canevas factice, rien n'est dessiné
const ctx2d = () => new Proxy({ createImageData: (w: number, h: number) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }), createRadialGradient: () => ({ addColorStop() {} }) } as Record<string, unknown>,
  { get: (o, k: string) => o[k] ?? (() => undefined), set: () => true });
(globalThis as unknown as Record<string, unknown>).document ??= { createElement: () => ({ width: 0, height: 0, style: {}, getContext: ctx2d, addEventListener() {} }) };

import { soudee } from '../src/decor/fusion';
import { ALLEGE, ALLEGE_HYST, buildFleet, buildModel, HD_DIST, HD_HYST, HD_MAX, NEAR_DIST, NEAR_MAX } from '../src/cars';

const LOIN = 200;
/** n voitures, garées à partir de `garees` ; `image(d)` pose chacune à d[i] m de la caméra (écartées d'un éventail étroit) et rend les niveaux. */
function flotte(n: number, garees: number, modeles = Array.from({ length: n }, (_, i) => i % 2), y0 = 0) {
  const scene = new THREE.Scene(), f = buildFleet(scene, modeles, Array(n).fill(0xffffff), garees, garees);
  const cam = new THREE.PerspectiveCamera(55, 844 / 390, 0.3, 900); cam.position.set(0, 0.8, -y0); cam.lookAt(1, 0.8, -y0); cam.updateMatrixWorld(true);
  const image = (d: number[]) => {
    d.forEach((r, i) => { const a = (i - (n - 1) / 2) * 0.06; f.set(i, r * Math.cos(a), y0 + r * Math.sin(a), 0, 0); });
    scene.onBeforeRender(null as never, scene, cam, null as never, null as never, null as never);
    return d.map((_, i) => f.lod(i));
  };
  /** exemplaires de la peinture proche : dessinés à l'écran, et dans la carte d'ombre */
  const peinture = () => { let vus = 0, ombre = 0; scene.traverse(o => { const m = o as THREE.InstancedMesh;
    if (!m.isInstancedMesh || m.userData.muets === undefined || (m.material as THREE.Material).transparent) return;
    vus += m.count; (m.onBeforeShadow as () => void)(); ombre += m.count;
    (m.onAfterShadow as () => void)(); }); return { vus, ombre }; };
  /** triangles envoyés par la flotte, et exemplaires du modèle allégé et des roues vues de dos */
  const [g] = [buildModel(0)], tri = (q: THREE.BufferGeometry) => q.attributes.position.count / 3;
  const compte = () => { let total = 0, allegees = 0, dos = 0; scene.traverse(o => { const m = o as THREE.InstancedMesh; if (!m.isInstancedMesh || !m.geometry.attributes.aPiece) return;
    const n = (m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3; total += n * m.count; if (n === tri(g.paintA!)) allegees += m.count; if (n === tri(g.roueDos!)) dos += m.count; }); return { total, allegees, dos }; };
  const regarder = (c: THREE.Camera) => scene.onBeforeRender(null as never, scene, c, null as never, null as never, null as never);
  return { f, image, peinture, compte, regarder };
}
/** niveau de la voiture 0 aux distances données, à la suite */
const suite = (t: ReturnType<typeof flotte>, ds: number[]) => ds.map(d => t.image([d])[0]);
const autour = (d: number) => [d - 0.2, d + 0.2, d - 0.2, d + 0.2];

describe('T1080 : niveaux de détail des voitures garées', () => {
  it('garée : proche à 32 m, détaillée à 16 m, intermédiaire à 45 m, comme une voiture de la circulation', () => {
    expect([NEAR_DIST, NEAR_MAX, HD_DIST, HD_HYST, HD_MAX]).toEqual([32, 10, 16, 4, 2]);
    const ds = [60, 45.2, 44.8, 32.2, 31.8, 16.2, 15.8, 19.8, 20.2, 36.8, 37.2, 49.8, 50.2];
    const garee = suite(flotte(1, 0), ds);
    expect(garee).toEqual([0, 0, 1, 1, 2, 2, 3, 3, 2, 2, 1, 1, 0]);
    // la même suite pour une voiture de la circulation : aiFrom 0, stillFrom au-delà
    const scene = new THREE.Scene(), f = buildFleet(scene, [0], [0xffffff], 1, 0), cam = new THREE.PerspectiveCamera(55, 844 / 390, 0.3, 900);
    cam.position.set(0, 0.8, 0); cam.lookAt(1, 0.8, 0); cam.updateMatrixWorld(true);
    expect(ds.map(d => { f.set(0, d, 0, 0, 0); scene.onBeforeRender(null as never, scene, cam, null as never, null as never, null as never); return f.lod(0); })).toEqual(garee);
  });
  it('à ±0,2 m de chaque seuil, le niveau change une fois au plus', () => {
    for (const [seuil, avant, apres] of [[32, 1, 2], [16, 2, 3], [45, 0, 1]]) {
      const t = flotte(1, 0); t.image([seuil + 3]);
      expect([t.image([seuil + 0.2])[0], ...suite(t, autour(seuil))], `entrée à ${seuil} m`).toEqual([avant, apres, apres, apres, apres]);
    }
    for (const [seuil, depuis, avant, apres] of [[37, 30, 2, 1], [20, 10, 3, 2], [50, 40, 1, 0]]) {
      const t = flotte(1, 0); t.image([depuis]);
      expect(suite(t, [...autour(seuil), seuil + 0.2]), `sortie à ${seuil} m`).toEqual([avant, apres, apres, apres, apres]);
    }
  });
  it('dix voitures proches et deux détaillées au plus ; celle dont on s’approche prend la place de la plus lointaine', () => {
    const t = flotte(14, 0), d = Array.from({ length: 14 }, (_, i) => 12 + i * 0.5);
    const n = (l: number[]) => [l.filter(v => v >= 2).length, l.filter(v => v === 3).length];
    expect(n(t.image(d))).toEqual([10, 2]);
    expect(t.peinture().vus).toBe(10);
    // toutes à 25 m et plus : les dix premières gardent leur place, la dernière à 24 m n'en prend pas, à 19 m elle en prend une
    const loin = Array.from({ length: 14 }, (_, i) => 25 + i * 0.1); t.image(Array(14).fill(LOIN));
    const depart = t.image(loin); expect([t.peinture().vus, t.compte().allegees]).toEqual([0, 5]); expect(depart.map(v => v === 2)).toEqual(loin.map((_, i) => i < 10));
    loin[13] = 24; expect(t.image(loin)).toEqual(depart);
    loin[13] = 19; const pris = t.image(loin); expect(pris[13]).toBe(2); expect(n(pris)[0]).toBe(10);
    // et elle la garde quand on s'en éloigne un peu
    for (const r of [19.8, 20.2, 19.8, 23]) { loin[13] = r; expect(t.image(loin)).toEqual(pris); }
  });
  it('la voiture que je conduis reste détaillée au milieu de douze garées plus proches de la caméra', () => {
    const t = flotte(13, 1); t.image([LOIN, ...Array(12).fill(5)]); t.f.suivie(0);
    expect(t.image([8, ...Array(12).fill(5)])[0]).toBe(3);
  });
  // Caméra du jeu : derrière le joueur, à 4,4 m, tournée comme lui ; `recule` : rapprochée par un mur
  const RECUL = 4.4, vue = (x: number, y: number, a: number, recul = RECUL) => { const c = new THREE.PerspectiveCamera(55, 844 / 390, 0.3, 900), cx = Math.cos(a), cy = Math.sin(a);
    c.position.set(x - cx * recul, 2.4, -(y - cy * recul)); c.lookAt(x + cx * 2, 1.5, -(y + cy * 2)); c.updateMatrixWorld(true); return c; };
  // deux files de voitures garées le long d'une rue, de chaque côté : quatorze à moins de 32 m du joueur
  const RUE = Array.from({ length: 24 }, (_, i) => [i % 2 ? 7.5 : -7.5, (Math.floor(i / 2) - 5.5) * 7.3]);
  const rue = () => { const t = flotte(RUE.length, 0); RUE.forEach(([x, y], i) => t.f.set(i, x, y, Math.PI / 2, 0)); return t; };
  it('tourner sur place ne change le niveau d’aucune garée, avec plus de dix voitures à moins de 32 m', () => {
    expect(RUE.filter(([x, y]) => Math.hypot(x, y) < NEAR_DIST).length).toBeGreaterThan(NEAR_MAX);
    for (const [x, y] of [[0, 0], [-3.8, 4], [2, -9.5]]) for (const mur of [false, true]) {
      const t = rue(), vus = new Map<string, number>(); let change = 0, dessinees = 0;
      const allure = () => RUE.map((_, i) => t.f.lod(i));
      for (let k = 0; k <= 240; k++) { const a = k * Math.PI / 60, recul = mur && k % 40 > 20 ? 1.2 : RECUL;
        const cam = vue(x, y, a, recul), fr = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
        t.f.centre(x, y, RECUL); t.regarder(cam); const l = allure(); dessinees = Math.max(dessinees, t.peinture().vus + t.compte().allegees);
        RUE.forEach(([u, v], i) => { if (!fr.intersectsSphere(new THREE.Sphere(new THREE.Vector3(u, 0.8, -v), 3.2))) return; const n = `${i}`; if (vus.has(n) && vus.get(n) !== l[i]) change++; vus.set(n, l[i]); }); }
      expect(change, `en (${x}, ${y})${mur ? ', un mur derrière' : ''}`).toBe(0); expect(vus.size).toBe(RUE.length); expect(dessinees).toBeLessThanOrEqual(NEAR_MAX);
      // la plus proche du joueur est détaillée, où qu'il regarde
      const pres = RUE.map(([u, v], i) => [Math.hypot(u - x, v - y), i]).sort((p, q) => p[0] - q[0])[0][1]; expect(t.f.lod(pres)).toBe(3);
    }
  });
  it('en marchant dans la rue, aller et retour, aucune garée vue ne fait un aller-retour de niveau', () => {
    const t = rue(); let retours = 0;
    for (const sens of [1, -1]) { const suites = RUE.map(() => [] as number[]);
      for (let k = 0; k <= 700; k++) { const y = sens * (k * 0.1 - 35); t.f.centre(0.5, y, RECUL); t.regarder(vue(0.5, y, sens * Math.PI / 2)); RUE.forEach((_, i) => { const l = t.f.lod(i), s = suites[i]; if (s[s.length - 1] !== l) s.push(l); }); }
      // monte puis redescend : jamais deux fois le même niveau du même côté du sommet
      for (const s of suites) { const m = s.indexOf(Math.max(...s)); if (s.some((l, k) => k > 0 && (k <= m ? l < s[k - 1] : l > s[k - 1]))) retours++; } }
    expect(retours).toBe(0);
  });
  it('vue imposée loin du joueur : la distance redevient celle de la caméra', () => {
    const t = flotte(1, 0); t.f.centre(300, 300, RECUL); expect(t.image([31.8])[0]).toBe(2); expect(t.image([15.8])[0]).toBe(3);
  });
  it('prises dans la glace de Noël : les seuils d’avant, 9 m et 26 m', () => {
    const t = flotte(1, 0); t.f.figees(true);
    expect(suite(t, [40, 26.2, 25.8, 15, 9.2, 8.8, 13.8, 14.2, 30.8, 31.2])).toEqual([0, 0, 1, 1, 1, 3, 3, 1, 1, 0]);
    // la glace partie, elle revient aux distances communes
    t.f.figees(false); expect(suite(t, [31.8])).toEqual([2]);
  });
  it.each([['sur la place', 0], ['dans une rue', 278]])('%s, une garée au-delà de 9 m n’est pas redessinée dans la carte d’ombre ; une voiture qui roule, si', (_, y0) => {
    const t = flotte(2, 1, [0, 0], y0);
    // voiture 0 : roule ; voiture 1 : garée, même modèle
    const ombre = (d: number[]) => { t.image(d); const p = t.peinture(); return [p.vus, p.ombre]; };
    expect(ombre([25, LOIN])).toEqual([1, 1]);
    expect(ombre([LOIN, 18])).toEqual([1, 0]);
    // la garée plus près que celle qui roule : c'est bien elle qui est retirée, pas l'autre
    expect(ombre([25, 12])).toEqual([2, 1]);
    expect(ombre([LOIN, 8.8])).toEqual([1, 1]); expect(ombre([LOIN, 13.8])).toEqual([1, 1]); expect(ombre([LOIN, 14.2])).toEqual([1, 0]);
  });
  it('garée à plus de 19 m : modèle allégé, sans clignoter au seuil ; jamais pour une voiture qui roule ou abîmée', () => {
    expect([ALLEGE, ALLEGE_HYST]).toEqual([19, 3]);
    const t = flotte(1, 0, [0]), lu = (d: number) => { t.image([d]); return t.compte().allegees; };
    // la détaillée le reste jusqu'à 20 m, puis passe à l'allégée ; elle ne repasse au modèle entier qu'à 16 m
    expect([31.8, 19.2, 18.8, 16.2, 15.8, 16.2, 19.2, 19.8, 20.2, 19.8, 20.2, 18.8].map(lu)).toEqual([1, 1, 1, 1, 0, 0, 0, 0, 1, 1, 1, 1]);
    lu(25); const intacte = t.compte().total; t.f.degats(0, 1); expect(lu(25)).toBe(0); expect(t.compte().total).toBeGreaterThan(intacte * 2);
    const r = flotte(1, 1, [0]); r.image([25]); expect(r.compte().allegees).toBe(0);
  });
  it('les deux roues dont la face tourne le dos à la caméra perdent leur jante, garée intacte seulement', () => {
    const dos = (y: number, garees = 0, abime = false) => { const t = flotte(1, garees, [0]); if (abime) t.f.degats(0, 1); t.f.set(0, 10, y, 0, 0);
      const cam = new THREE.PerspectiveCamera(55, 844 / 390, 0.3, 900); cam.position.set(0, 0.8, 0); cam.lookAt(1, 0.8, 0); cam.updateMatrixWorld(true); t.regarder(cam); return t.compte().dos; };
    expect(dos(3)).toBe(2); expect(dos(-3)).toBe(2);
    // dans l'axe : les quatre faces tournent le dos à la caméra
    expect(dos(0)).toBe(4);
    expect(dos(3, 1)).toBe(0); expect(dos(3, 0, true)).toBe(0);
  });
  it('maillages indexés : chaque triangle a les mêmes sommets qu’avant, à l’octet près, avec deux fois moins de sommets au moins', () => {
    const G = [buildModel(0), buildModel(1)] as unknown as Record<string, THREE.BufferGeometry>[];
    for (const g of G) for (const nom of ['paint', 'glass', 'trim', 'wheel', 'trimHD', 'wheelHD', 'mid', 'far']) {
      const a = g[nom], b = soudee(a), n = a.attributes.position.count; expect(b.index!.count, nom).toBe(n); expect(b.attributes.position.count * 2, nom).toBeLessThan(n);
      for (const c of Object.keys(a.attributes)) { const p = a.attributes[c], q = b.attributes[c], e = p.itemSize; let faux = 0;
        for (let i = 0; i < n; i++) for (let k = 0; k < e; k++) if (p.array[i * e + k] !== q.array[b.index!.array[i] * e + k]) faux++;
        expect(faux, `${nom} ${c}`).toBe(0); expect(q.normalized).toBe((p as THREE.BufferAttribute).normalized); } }
    // et la flotte s'en sert
    const scene = new THREE.Scene(); buildFleet(scene, [0, 1], [0, 0], 1, 1); let sans = 0; scene.traverse(o => { const m = o as THREE.InstancedMesh; if (m.isInstancedMesh && m.geometry.attributes.aPiece && !m.geometry.index) sans++; }); expect(sans).toBeLessThanOrEqual(2);
  });
});
