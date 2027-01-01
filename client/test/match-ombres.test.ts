// T1403 : les ombres des joueurs (match/ombres.ts) dans le jeu réel, sans navigateur : la même pose que le corps, la boîte recadrée puis rendue à
// Paris, le toit du stade, aucun programme ni objet de plus. Retirer `monterOmbres` ou `imageOmbres` fait échouer ce fichier.
// @ts-expect-error module Node, absent des types du client
import { readFileSync } from 'node:fs';
import { PROGRAMMES } from './faux-page';
import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { N_CORPS, SITE, type Match } from '@shared/match-types';
import { chargerPaquet } from './banc-tenue';
import { objets, reguliers } from './jauge-alloc';
import { TACHE } from '../src/contact';
import { OMBRE_U } from '../src/decor/sol-texture';
import { OMBRE_K, partSoleil } from '../src/personnages/materiaux';
import { OMBRE_CENTRE, SH, soleilStade } from '../src/soleil';

let M: typeof import('../src/jeu/monde'), D: typeof import('../src/decor/devant'), O: typeof import('../src/match/ombres'), c: import('../src/match/types').CorpsMatch, rendu: THREE.WebGLRenderer, t = 10;
const F = () => new Float32Array(N_CORPS);
const m = { x: F(), y: F(), h: F(), v: F(), px: F(), py: F(), ph: F(), geste: new Uint8Array(N_CORPS), gesteT: F(), gesteD: F(), gesteK: F(), balle: { x: 0, y: 0, z: 0.11, vx: 0, vy: 0, vz: 0, px: 0, py: 0, pz: 0.11, porteur: -1 } } as unknown as Match;
const placer = (i: number, x: number, y: number, v = 0) => { m.x[i] = m.px[i] = x; m.y[i] = m.py[i] = y; m.v[i] = v; };
const cam = new THREE.PerspectiveCamera(30, 844 / 390, 0.1, 500); cam.position.set(SITE.x, 13, -SITE.y + 46); cam.lookAt(SITE.x, 0.9, -SITE.y); cam.updateMatrixWorld();
const image = (x = 0, y = 9, cadre: keyof typeof O.BOITE = 'jeu') => { c.poser(m, 1, 1 / 60, t += 1 / 60); O.imageOmbres(x, y, cadre); M.people.commit(cam.position.x, cam.position.z, cam); };
const objet = (n: string) => M.scene.getObjectByName(n) as THREE.InstancedMesh, soleil = () => M.scene.children.find(o => (o as THREE.DirectionalLight).isDirectionalLight && o.castShadow) as THREE.DirectionalLight;
const boite = () => { const s = soleil(), k = s.shadow.camera; return [k.left, k.right, k.bottom, k.top, s.shadow.radius]; };
const compiler = () => { const a = PROGRAMMES.length; D.inscrire(M.scene); D.avecTrame(true, () => { rendu.compile(M.scene, M.camera); }); rendu.compile(M.scene, M.camera); return PROGRAMMES.length - a; };
/** Points du fuseau `f` du corps `i`, dans le monde. */
function points(i: number, f: number): THREE.Vector3[] {
  const o = objet('match-ombres-corps'), M4 = new THREE.Matrix4(), p = o.geometry.attributes.position; o.getMatrixAt(i * 13 + f, M4); return Array.from({ length: p.count }, (_, k) => new THREE.Vector3().fromBufferAttribute(p, k).applyMatrix4(M4));
}
const corpsDe = (i: number) => Array.from({ length: 13 }, (_, f) => points(i, f)).flat();
const sol = () => { const o = objet('match-ombres-sol'), T = o.userData.taches.array as Float32Array, k = new THREE.Matrix4(); return Array.from({ length: o.count }, (_, i) => { o.getMatrixAt(i, k); const e = k.elements; return { t: T[i], x: e[12] - SITE.x, y: -e[14] - SITE.y, l: Math.hypot(e[0], e[2]), e: Math.hypot(e[8], e[10]) }; }); };
let paris: number[], pelouse0: number[][], couche: THREE.Texture, echelle: number[], parc: import('../src/match/types').Parc;

beforeAll(async () => {
  M = await import('../src/jeu/monde'); D = await import('../src/decor/devant'); await import('../src/jeu/crochets'); O = await import('../src/match/ombres'); M.world.hater();
  await chargerPaquet({ P: M.people, J: new Float32Array(0), S: M.scene }, true);
  rendu = new THREE.WebGLRenderer({ canvas: document.createElement('canvas') }); rendu.shadowMap.enabled = M.renderer.shadowMap.enabled; rendu.shadowMap.type = M.renderer.shadowMap.type; rendu.toneMapping = M.renderer.toneMapping; compiler(); paris = boite();
  const { lireParc, monterParc, PARC } = await import('../src/decor/parc'), q = await lireParc(readFileSync(new URL(`../public/match/${PARC.FICHIER}`, import.meta.url), 'latin1')); let r: typeof parc | null = null; while (!r) r = monterParc(q, 50); parc = r; M.scene.add(parc.groupe); compiler();
  const I = (objet('parc-pelouse') as unknown as THREE.Mesh).geometry.index!; pelouse0 = Array.from({ length: I.count / 3 }, (_, t) => [0, 1, 2].map(k => I.getX(t * 3 + k))); couche = OMBRE_U.value; echelle = OMBRE_K.value.toArray();
  for (let i = 0; i < N_CORPS; i++) placer(i, i % 6 * 4 - 8, Math.floor(i / 6) * 4 - 4, i % 4 * 2);
  c = (await import('../src/match/corps')).monterCorps(M.SLOT_SPEC)!; for (let k = 0; k < 4; k++) image();
}, 120000);

describe('T1403 : les ombres des joueurs', () => {
  it('un corps par joueur dans la carte d\'ombre seulement, et aucun programme de plus', () => {
    const o = objet('match-ombres-corps'); expect(o.castShadow).toBe(true); expect(o.count).toBe(0);
    (o.onBeforeShadow as () => void)(); expect(o.count).toBe(N_CORPS * 13); expect(o.count * o.geometry.index!.count / 3).toBeLessThan(4000); (o.onAfterShadow as () => void)(); expect(o.count).toBe(0);
    expect(objet('parc-pelouse-ombres')).toBeDefined(); expect(compiler()).toBe(0);
  });
  it('les fuseaux ont la taille du joueur, des semelles à la tête, et le suivent', () => {
    for (const i of [0, 9, 14, 22]) { const b = new THREE.Box3().setFromPoints(corpsDe(i)); expect(b.min.y).toBeGreaterThan(-0.06); expect(b.min.y).toBeLessThan(0.12); expect(b.max.y).toBeGreaterThan(1.6); expect(b.max.y).toBeLessThan(2.1); const q = b.getCenter(new THREE.Vector3()); expect(Math.hypot(q.x - SITE.x - m.x[i], -q.z - SITE.y - m.y[i])).toBeLessThan(0.45); }
  });
  it('une tache sous chaque chaussure posée ; en l\'air elles s\'effacent', () => {
    m.v.fill(0); for (let k = 0; k < 90; k++) image(); const P = sol().filter(s => s.t === TACHE.PIEDS), a = P.filter(s => Math.hypot(s.x - m.x[7], s.y - m.y[7]) < 0.6); expect(P.length).toBe(N_CORPS * 2); expect(a.length).toBe(2); expect(a[0].l).toBeGreaterThan(0.3);
    // la joie du buteur saute (geste 11) : ni tache ni silhouette pour lui, et son corps quitte le sol
    m.geste[7] = 11; m.gesteD[7] = 3; let haut = 0, min = 9; for (let k = 0; k < 180; k++) { m.gesteT[7] = k / 60; image(); haut = Math.max(haut, Math.min(...corpsDe(7).map(p => p.y))); min = Math.min(min, sol().filter(s => Math.hypot(s.x - m.x[7], s.y - m.y[7]) < 0.8).length); } m.geste[7] = 0;
    expect(haut).toBeGreaterThan(0.2); expect(min).toBe(0);
  });
  it('la boîte suit l\'action sans scintiller, et une silhouette prend la suite au-delà du bord', () => {
    image(); const s = soleil(), cible = s.target.position, a = cible.clone(); image(0.01, 9); expect(cible.distanceTo(a)).toBe(0); image(30, 9); const e = 2 * 44 / s.shadow.mapSize.x; expect(Math.abs(cible.x - a.x - 30)).toBeLessThan(e);
    expect(new THREE.Vector3().subVectors(s.position, cible).normalize().dot(new THREE.Vector3(-SH.dx * SH.k, 1, SH.dy * SH.k).normalize())).toBeCloseTo(1, 6);
    image(0, 9); const n = () => sol().filter(q => q.t === TACHE.CORPS).length; expect(n()).toBe(0); image(0, 90); expect(n()).toBeGreaterThan(5); image(0, 9); expect(n()).toBe(0);
    OMBRE_CENTRE.on = false; image(); expect(n()).toBe(N_CORPS); OMBRE_CENTRE.on = true; image(); expect(n()).toBe(0);
  });
  it('le bord du toit passe du soleil à l\'ombre en un mètre environ, le même sur l\'écran et dans le calcul ; rien à Paris', () => {
    // limites de tools/parc/parc.py, `ombre` nul : (x, 0) et (0, y)
    for (const [x, y, dx, dy] of [[-17.9, 0, 1, 0], [20, -26.5, 0, 1], [40, -26.7, 0, 1]]) { const f = (d: number) => soleilStade(SITE.x + x + dx * d, SITE.y + y + dy * d); expect(Math.abs(f(0) - 0.5)).toBeLessThan(0.1); expect(f(1)).toBe(1); expect(f(-1)).toBe(0); for (let d = -1; d < 1; d += 0.05) expect(f(d + 0.05) - f(d)).toBeLessThan(0.06); }
    // la tête sort de l'ombre avant les pieds
    expect(soleilStade(SITE.x - 19.5, SITE.y, 1.7)).toBeGreaterThan(soleilStade(SITE.x - 19.5, SITE.y, 0));
    // ce que les corps lisent : la couche du match, à la place de celle de Paris, filtrée comme la carte graphique
    const T = OMBRE_U.value.image as unknown as { data: Uint8Array; width: number; height: number }, px = (i: number, j: number) => T.data[Math.min(T.height - 1, Math.max(0, j)) * T.width + Math.min(T.width - 1, Math.max(0, i))] / 255, clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
    const lue = new Function('gs', 'uOmbreK', 'texture2D', 'vec2', 'uOmbre', 'clamp', 'abs', 'return ' + partSoleil('gs')) as (...a: unknown[]) => number, g = (x: number, y: number) => lue({ x: SITE.x + x, y: SITE.y + y }, OMBRE_K.value, (_: unknown, [u, v]: number[]) => { const a = u * T.width - 0.5, b = v * T.height - 0.5, i = Math.floor(a), j = Math.floor(b), p = a - i, q = b - j; return { r: (px(i, j) * (1 - p) + px(i + 1, j) * p) * (1 - q) + (px(i, j + 1) * (1 - p) + px(i + 1, j + 1) * p) * q }; }, (u: number, v: number) => [u, v], 0, clamp, Math.abs);
    let pire = 0; for (let x = -56; x <= 56; x += 0.9) for (let y = -37; y <= 37; y += 0.7) pire = Math.max(pire, Math.abs(g(x, y) - soleilStade(SITE.x + x, SITE.y + y))); console.log(`toit : écart de la couche au calcul ${pire.toFixed(2)}`); expect(pire, 'un demi-mètre au plus sur un passage de 1,2 m').toBeLessThan(0.5);
    expect([g(5, 5), g(30, -10), g(-30, 0), g(10, -34)].map(v => +v.toFixed(3))).toEqual([1, 1, 0, 0]); for (let x = -24; x < -12; x += 0.1) { expect(g(x + 0.1, 0) - g(x, 0)).toBeLessThan(0.08); expect(g(x + 0.1, 0)).toBeGreaterThanOrEqual(g(x, 0) - 1e-6); }
    expect(soleilStade(0, 0)).toBe(1); expect(partSoleil('gs'), 'rien de plus à Paris').not.toMatch(/max|pow|step/);
  });
  it('la pelouse ne lit la carte que là où une ombre peut tomber : toute l\'ombre y est, peu de surface avec, aucun triangle perdu', () => {
    for (let i = 0; i < N_CORPS; i++) { placer(i, i * 2.6 - 28, i % 5 * 9 - 18, i % 4 * 2); } soleil().shadow.mapSize.set(1024, 1024); m.geste[11] = 8; m.gesteT[11] = 0.45; m.gesteD[11] = 1; for (let k = 0; k < 30; k++) image();
    const L = objet('parc-pelouse-ombres') as unknown as THREE.Mesh, R = objet('parc-pelouse') as unknown as THREE.Mesh, P = L.geometry.attributes.position; expect([L.receiveShadow, R.receiveShadow]).toEqual([true, false]); expect(L.material).toBe(R.material);
    const tri = (o: THREE.Mesh) => { const g = o.geometry, r = g.drawRange, l: number[][] = []; for (let i = r.start; i < r.start + r.count; i += 3) l.push([0, 1, 2].map(k => g.index!.getX(i + k))); return l; }, lus = tri(L), autres = tri(R), clef = (l: number[][]) => l.map(t => t.join()).sort(); expect(clef([...lus, ...autres])).toEqual(clef(pelouse0));
    const aire = (l: number[][]) => l.reduce((s, [a, b, c]) => s + Math.abs((P.getX(b) - P.getX(a)) * (P.getZ(c) - P.getZ(a)) - (P.getX(c) - P.getX(a)) * (P.getZ(b) - P.getZ(a))) / 2, 0), part = aire(lus) / aire(pelouse0); console.log(`pelouse : ${(100 * part).toFixed(0)} % lit la carte`); expect(part).toBeLessThan(0.25);
    const dans = (x: number, z: number, l: number[][]) => l.some(([a, b, c]) => { const s = (i: number, j: number) => Math.sign((P.getX(j) - P.getX(i)) * (z - P.getZ(i)) - (P.getZ(j) - P.getZ(i)) * (x - P.getX(i))), q = [s(a, b), s(b, c), s(c, a)]; return !(q.includes(1) && q.includes(-1)); });
    for (let i = 0; i < N_CORPS; i++) for (const p of corpsDe(i)) { const x = p.x + SH.dx * SH.k * p.y - SITE.x, z = p.z - SH.dy * SH.k * p.y + SITE.y; if (Math.abs(x) < 54 && Math.abs(z) < 36) expect(dans(x, z, autres) && !dans(x, z, lus), `corps ${i}`).toBe(false); }
    OMBRE_CENTRE.on = false; image(); expect(tri(R)).toHaveLength(pelouse0.length); expect(L.visible).toBe(false); OMBRE_CENTRE.on = true; image(); expect(L.visible).toBe(true); m.geste[11] = 0;
  });
  it('un corps dont l\'ombre n\'atteint pas la boîte ne coûte aucun fuseau, et les autres gardent les leurs', () => {
    const o = objet('match-ombres-corps'), compte = () => { (o.onBeforeShadow as () => void)(); const n = o.count; (o.onAfterShadow as () => void)(); return n; };
    for (let i = 0; i < N_CORPS; i++) placer(i, i % 6 * 3 - 8, i % 4 * 3 - 5, 0); image(); expect(compte()).toBe(N_CORPS * 13);
    placer(0, 50, 30, 0); image(); expect(compte()).toBe((N_CORPS - 1) * 13); const q = new THREE.Box3().setFromPoints(corpsDe(N_CORPS - 2)).getCenter(new THREE.Vector3()); expect(Math.hypot(q.x - SITE.x - m.x[N_CORPS - 1], -q.z - SITE.y - m.y[N_CORPS - 1])).toBeLessThan(0.6);
  });
  it('aucun objet par image', () => {
    const o = reguliers(() => { O.imageOmbres(0, 9, 'jeu'); }, 300, 1500, 3), garde: number[][] = []; console.log(`ombres : ${o.parAppel.toFixed(3)} objet par image`); expect(o.parAppel).toBeLessThan(0.5);
    expect(objets(() => { O.imageOmbres(0, 9, 'jeu'); garde[0] = [1, 2]; }).parAppel, 'témoin').toBeGreaterThan(0.9);
  }, 60_000);
  it('à la sortie tout est retiré et Paris retrouve sa carte d\'ombre', () => {
    image(0, 9, 'pres'); expect(boite()).not.toEqual(paris); c.rendre(); expect(boite()).toEqual(paris); for (const n of ['match-ombres', 'match-ombres-corps', 'match-ombres-sol']) expect(objet(n)).toBeUndefined(); O.imageOmbres(0, 0, 'pres'); expect(boite()).toEqual(paris);
    const o = objet('parc-pelouse') as unknown as THREE.Mesh; expect(objet('parc-pelouse-ombres')).toBeUndefined(); expect(o.receiveShadow).toBe(true); expect([o.geometry.index!.count / 3, o.geometry.drawRange.count]).toEqual([pelouse0.length, Infinity]); expect(OMBRE_U.value).toBe(couche); expect(OMBRE_K.value.toArray()).toEqual(echelle); M.scene.remove(parc.groupe); parc.liberer();
  });
});
