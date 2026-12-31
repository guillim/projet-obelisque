// T1285 : la place rangée autour de l'Arc (zones/tour.ts), avec le vrai moteur et le vrai paquet. Rien de visible ne manque : chaque triangle à l'image
// est tracé, et ce que l'Arc cache l'est vraiment, rayon par rayon.
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { ARC } from '@shared/arc';
import { derriere, horsChamp } from '../src/zones/inst';
import { derrierePlein, MONUMENTS, plageDuTour, SECTEURS, type Tour } from '../src/zones/tour';
import { placeArc, type PlaceArc } from './arc-place';

const camera = new THREE.PerspectiveCamera(60, 844 / 390, 0.1, 5000), arc = MONUMENTS.get('etoile')!, B = (o: THREE.Mesh) => o.geometry.boundingBox!;
let p: PlaceArc; beforeAll(async () => { p = await placeArc(camera); }, 60_000); afterAll(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });
/** L'œil à (`x`, `y`) du centre de l'Arc et `h` du sol, tourné de `a` rad depuis le mur, penché de `b`. */
function oeil(x: number, y: number, h: number, a: number, b = 0): void { const c = Math.atan2(-y, -x) + a; camera.position.set(ARC.x + x, h, -ARC.y - y); camera.lookAt(camera.position.x + Math.cos(c), h + b, camera.position.z - Math.sin(c)); camera.updateMatrixWorld(true); }
const YEUX: [number, number][] = [[16, 11], [16, -14], [-17, 10], [2, 28], [-3, -28]];
const secteurs = () => p.mailles.filter(o => o.userData.secteurs).map(o => ({ o, t: o.userData.secteurs as Tour }));

it('les grands maillages du tour sont rangés, sans triangle perdu ni doublé', () => {
  const l = secteurs(); expect(l.map(({ o }) => o.name.slice(12)).sort()).toEqual(expect.arrayContaining(['etoile-mobilier1', 'etoile-mobilier2', 'etoile-murs', 'etoile-murs-dos', 'etoile-pierre', 'etoile-platanes']));
  for (const { o, t } of l) for (const s of t.peu ? [t.tout, t.peu] : [t.tout]) {
    const n = s.reduce((k, q) => k + q.nb, 0), a = o.geometry.index!.array; expect(s.length).toBe(SECTEURS); expect(n % 3).toBe(0);
    // la seconde écriture d'une suite est la même que la première : la couture ne se voit pas
    expect(a.slice(s[0].debut, s[0].debut + n)).toEqual(a.slice(s[0].debut + n, s[0].debut + 2 * n));
  }
});
it('à toute hauteur, chaque secteur visible est dans la plage tracée', () => {
  let coupes = 0;
  for (const [x, y] of YEUX) for (const h of [3, 13, 25, 41, 45, 51]) for (const a of [-2.5, -0.9, 0, 0.9, 2.5]) for (const b of [0, 0.5, -0.6]) {
    oeil(x, y, h, a, b); p.cadrer();
    for (const { o, t } of secteurs()) {
      const peu = !!t.peu && h >= 42, l = peu ? t.peu! : t.tout, n = l.reduce((k, q) => k + q.nb, 0), { start, count } = o.geometry.drawRange;
      for (const s of l) {
        if (!s.nb || derriere(camera, s.boite) || horsChamp(camera, s.boite) || h > 12 && (horsChamp(camera, s.boite, true) || derrierePlein(arc, camera.position, s.boite))) continue;
        expect(o.visible, o.name).toBe(true); expect([s.debut, s.debut + n].some(d => d >= start && d + s.nb <= start + count), `${o.name} ${x} ${y} ${h}`).toBe(true);
      }
      if (o.visible && count < n) coupes++;
    }
  }
  expect(coupes).toBeGreaterThan(500);
});
it('ce que l’Arc est dit cacher l’est par ses vraies faces, et ses passages restent ouverts', () => {
  const murs = p.mailles.filter(o => /-arc(-dos)?$/.test(o.name)).map(o => { const g = o.geometry.clone(), m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); g.setDrawRange(0, Infinity); m.updateMatrixWorld(true); return m; });
  expect(murs.length).toBe(2); const R = new THREE.Raycaster(), D = new THREE.Vector3(); let cachees = 0;
  const boites = p.mailles.flatMap(o => o.userData.secteurs ? (o.userData.secteurs as Tour).tout.filter(s => s.nb).map(s => s.boite) : o instanceof THREE.InstancedMesh && o.boundingBox && /ilots|fronts|cimes/.test(o.name) ? [o.boundingBox] : []);
  for (const [x, y] of YEUX) for (const h of [13, 25, 41]) {
    oeil(x, y, h, 0);
    boites.forEach((b, i) => {
      if (!derrierePlein(arc, camera.position, b)) return; cachees++; if ((cachees + i) % 7) return;
      for (let k = 0; k < 12; k++) { D.set(k & 1 ? b.max.x : b.min.x, b.min.y + (b.max.y - b.min.y) * (k >> 2) / 2, k & 2 ? b.max.z : b.min.z).sub(camera.position); R.far = D.length(); R.set(camera.position, D.normalize()); expect(R.intersectObjects(murs).length, `${x} ${y} ${h} ${i} ${k}`).toBeGreaterThan(0); }
    });
  }
  expect(cachees).toBeGreaterThan(200);
  // dans l'axe de la grande arche, une petite boîte au loin reste vue ; derrière une pile, non ; un œil dans la pierre ne cache rien
  const loin = (x: number, y: number) => new THREE.Box3(new THREE.Vector3(ARC.x + x - 1, 2, -ARC.y - y - 1), new THREE.Vector3(ARC.x + x + 1, 6, -ARC.y - y + 1)), v = (x: number, h: number, y: number) => new THREE.Vector3(ARC.x + x, h, -ARC.y - y);
  expect(derrierePlein(arc, v(20, 13, 0), loin(-120, 0))).toBe(false); expect(derrierePlein(arc, v(20, 13, 15), loin(-120, 15))).toBe(true); expect(derrierePlein(arc, v(5, 40, 0), loin(-120, 0))).toBe(false);
}, 60_000);
it('une plage : tout, rien, ou une suite à cheval sur la couture', () => {
  const l = Array.from({ length: SECTEURS }, (_, i) => ({ debut: i * 3, nb: 3, boite: new THREE.Box3(new THREE.Vector3(i, 0, 0), new THREE.Vector3(i, 1, 1)) })), r: [number, number] = [0, 0], N = SECTEURS;
  expect(plageDuTour(l, () => false, r)).toEqual([0, 3 * N]); expect(plageDuTour(l, () => true, r)[1]).toBe(0);
  expect(plageDuTour(l, b => b.min.x > 1 && b.min.x < N - 2, r)).toEqual([3 * (N - 2), 12]); expect(plageDuTour(l, b => b.min.x !== 5, r)).toEqual([15, 3]);
});
it('le mobilier remplacé de près s’efface dans chaque copie de ses indices, et revient quand on s’éloigne', async () => {
  const plats = () => { let n = 0; for (const { o, t } of secteurs()) if (/mobilier/.test(o.name)) for (const s of [t.tout, t.peu!]) {
    const a = o.geometry.index!.array, nb = s.reduce((c, q) => c + q.nb, 0), d = s[0].debut; for (let i = 0; i < nb; i++) expect(a[d + i]).toBe(a[d + nb + i]);
    for (let i = 0; i < nb; i += 3) n += +(a[d + i] === a[d + i + 1] && a[d + i] === a[d + i + 2]);
  } return n; };
  await p.image(ARC.x, ARC.y); const avant = plats(); let pire = avant;
  for (let k = 0; k < 12; k++) { const c = k * Math.PI / 6; for (let i = 0; i < 3; i++) await p.image(ARC.x + 78 * Math.cos(c), ARC.y + 78 * Math.sin(c)); pire = Math.max(pire, plats()); }
  expect(pire).toBeGreaterThan(avant + 100); for (let i = 0; i < 3; i++) await p.image(ARC.x, ARC.y); expect(plats()).toBe(avant);
}, 60_000);
it('la ville qui se lève garde sa vraie boîte : un îlot de 42 m tient dedans, et sa hauteur suit la montée', () => {
  const G = new THREE.Box3(), M = new THREE.Matrix4();
  for (const o of p.mailles) if (o instanceof THREE.InstancedMesh && o.count && o.userData.haut?.leve) for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, M); expect(o.boundingBox!.containsBox(G.copy(B(o)).applyMatrix4(M)), o.name).toBe(true); }
});
