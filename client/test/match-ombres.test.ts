// T1403 : les ombres des joueurs (match/ombres.ts) dans le jeu réel, sans navigateur : la même pose que le corps, la boîte recadrée puis rendue à
// Paris, le toit du stade, aucun programme ni objet de plus. Retirer `monterOmbres` ou `imageOmbres` fait échouer ce fichier.
import { PROGRAMMES } from './faux-page';
import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { N_CORPS, SITE, type Match } from '@shared/match-types';
import { chargerPaquet } from './banc-tenue';
import { objets, reguliers } from './jauge-alloc';
import { TACHE } from '../src/contact';
import { partSoleil } from '../src/personnages/materiaux';
import { OMBRE_CENTRE, SH, ombreStade, soleilStade } from '../src/soleil';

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
let paris: number[];

beforeAll(async () => {
  M = await import('../src/jeu/monde'); D = await import('../src/decor/devant'); await import('../src/jeu/crochets'); O = await import('../src/match/ombres'); M.world.hater();
  await chargerPaquet({ P: M.people, J: new Float32Array(0), S: M.scene }, true);
  rendu = new THREE.WebGLRenderer({ canvas: document.createElement('canvas') }); rendu.shadowMap.enabled = M.renderer.shadowMap.enabled; rendu.shadowMap.type = M.renderer.shadowMap.type; rendu.toneMapping = M.renderer.toneMapping; compiler(); paris = boite();
  for (let i = 0; i < N_CORPS; i++) placer(i, i % 6 * 4 - 8, Math.floor(i / 6) * 4 - 4, i % 4 * 2);
  c = (await import('../src/match/corps')).monterCorps(M.SLOT_SPEC)!; for (let k = 0; k < 4; k++) image();
}, 120000);

describe('T1403 : les ombres des joueurs', () => {
  it('un corps par joueur dans la carte d\'ombre seulement, et aucun programme de plus', () => {
    const o = objet('match-ombres-corps'); expect(o.castShadow).toBe(true); expect(o.count).toBe(0);
    (o.onBeforeShadow as () => void)(); expect(o.count).toBe(N_CORPS * 13); expect(o.count * o.geometry.index!.count / 3).toBeLessThan(12000); (o.onAfterShadow as () => void)(); expect(o.count).toBe(0);
    expect(compiler()).toBe(0);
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
    const js = ombreStade('gs').replace(/gs\.x/g, 'X').replace(/gs\.y/g, 'Y'), g = new Function('X', 'Y', `const abs=Math.abs,pow=Math.pow,step=(a,b)=>b>=a?1:0,clamp=(v,a,b)=>Math.min(b,Math.max(a,v));return ${js}`) as (x: number, y: number) => number;
    for (let x = -60; x <= 60; x += 1.3) for (let y = -40; y <= 40; y += 1.7) expect(1 - g(SITE.x + x, SITE.y + y)).toBeCloseTo(soleilStade(SITE.x + x, SITE.y + y), 2);
    for (const [x, y] of [[0, 0], [-130, 90], [600, -700], [0, -1900]]) { expect(g(x, y)).toBe(0); expect(soleilStade(x, y)).toBe(1); } expect(partSoleil('gs')).toContain(ombreStade('gs'));
  });
  it('aucun objet par image', () => {
    const o = reguliers(() => { O.imageOmbres(0, 9, 'jeu'); }, 300, 1500, 3), garde: number[][] = []; console.log(`ombres : ${o.parAppel.toFixed(3)} objet par image`); expect(o.parAppel).toBeLessThan(0.5);
    expect(objets(() => { O.imageOmbres(0, 9, 'jeu'); garde[0] = [1, 2]; }).parAppel, 'témoin').toBeGreaterThan(0.9);
  }, 60_000);
  it('à la sortie tout est retiré et Paris retrouve sa carte d\'ombre', () => {
    image(0, 9, 'pres'); expect(boite()).not.toEqual(paris); c.rendre(); expect(boite()).toEqual(paris); for (const n of ['match-ombres', 'match-ombres-corps', 'match-ombres-sol']) expect(objet(n)).toBeUndefined(); O.imageOmbres(0, 0, 'pres'); expect(boite()).toEqual(paris);
  });
});
