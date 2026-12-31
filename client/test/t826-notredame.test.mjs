// T826 : un modèle posé une seule fois (la cathédrale de `notredame`, 134 m de long) garde sa vraie boîte : gardé à 8 m de son pied, il disparaissait dès que ce pied sortait du champ.
import { expect, it } from 'vitest';
import * as THREE from 'three';
import { derriere, monterCopies } from '../src/zones/inst';
import { BAS, charger, controler, preparer } from './lieu/index.mjs';
import { enTravers } from './lieu/passage.mjs';

const monter = poses => {
  const scene = new THREE.Scene(), mat = new THREE.MeshBasicMaterial({ name: 'bois' }), geo = new THREE.BoxGeometry(134, 96, 48).translate(67, 48, 0);
  const place = new THREE.InstancedMesh(new THREE.BoxGeometry(), mat, 1); place.name = 'place'; scene.add(place);
  return monterCopies(scene, 'essai', [{ nom: 'nef', modele: 'nef', niveaux: [], poses: new Float32Array(poses) }], new Map([['nef', { geo, mat: 'bois', ordre: 0, ombre: false }]]), () => mat, () => 'bois').mailles[0];
};

it('la boîte et la sphère couvrent tout le monument, à son échelle et à son cap', () => {
  const w = monter([100, 0, 20, 0, 2]), b = w.boundingBox;
  expect(b.max.x).toBeCloseTo(368, 3); expect(b.max.y).toBeCloseTo(192, 3); expect(b.min.x).toBeCloseTo(92, 3);
  for (const [x, y, z] of [[368, 192, 68], [368, 0, -28], [100, 192, 20]]) expect(w.boundingSphere.containsPoint(new THREE.Vector3(x, y, z))).toBe(true);
});

it('pied derrière la caméra, le corps devant : il reste dessiné', () => {
  const cam = new THREE.PerspectiveCamera(60, 2, 0.1, 1000); cam.position.set(60, 2, 0); cam.lookAt(200, 2, 0); cam.updateMatrixWorld();
  expect(derriere(cam, monter([0, 0, 0, 0, 1]).boundingBox)).toBe(false);
  // témoin : le même, tourné d'un demi-tour, est tout entier derrière
  expect(derriere(cam, monter([0, 0, 0, Math.PI, 1]).boundingBox)).toBe(true);
});

it('le contrôle du lieu voit les murs du monument : le renfoncement de l\'Hôtel-Dieu et la façade ouest sont dessinés, et sans le modèle les arrêts ne le sont plus', async () => {
  const { cat, paquet } = await charger('notredame'), k = preparer(cat, paquet), pres = (x, y) => { let n = 0; k.G.autour(x, y, 0.6, c => { if (k.d[c] & BAS) n++; }); return n; };
  expect(pres(2357, -284.6)).toBeGreaterThan(0); expect(pres(2438, -340)).toBeGreaterThan(0);
  expect(Object.values(controler(k, ['marche-mur-invisible', 'marche-corps'])).every(r => r.ok)).toBe(true);
  const nu = preparer(cat, { ...paquet, inst: paquet.inst.filter(i => !['cathedrale', 'masses'].includes(i.modele)) });
  expect(Object.values(controler(nu, ['marche-mur-invisible']))[0].ok).toBe(false);
});

// les bouts de rue où le marcheur s'arrête, et le cap vers lequel il regarde
const BOUTS = [['Cité', 2286, -231.7, 0, 1], ['Arcole', 2428, -232.4, 0, 1], ['Cloître', 2639.6, -294, 1, 0], ['square', 2639.6, -341.9, 1, 0], ['promenade', 2639.6, -390.9, 1, 0]];

it('aucun bout de rue n\'est fermé par une façade : la vue porte à 40 m, et le sol continue', async () => {
  const { paquet } = await charger('notredame');
  const sols = paquet.mailles.filter(m => /-(volumes\d*|sol)$/.test(m.nom) && !/repli/.test(m.nom)), sous = (x, y) => sols.some(({ att, idx }) => {
    const p = att.position.a, c = (a, b) => (p[3 * b] - p[3 * a]) * (-y - p[3 * a + 2]) - (p[3 * b + 2] - p[3 * a + 2]) * (x - p[3 * a]);
    for (let i = 0; i < idx.length; i += 3) {
      const [a, b, d] = idx.subarray(i, i + 3); if ([a, b, d].some(k => p[3 * k + 1] < 0 || p[3 * k + 1] > 0.4)) continue;
      const u = c(a, b), v = c(b, d), w = c(d, a); if (u * v > 0 && v * w > 0) return true;
    }
    return false;
  });
  for (const [nom, x, y, ux, uy] of BOUTS) {
    const axe = Array.from({ length: 40 }, (_, k) => [x + ux * (k + 1), y + uy * (k + 1)]);
    expect(enTravers(paquet, axe, 1.5), nom).toEqual([]);
    for (const d of [4, 15, 27]) expect(sous(x + ux * d, y + uy * d), `${nom}, sol à ${d} m`).toBe(true);
    // témoin : une façade à 10 m est vue
    const [cx, cy] = [x + ux * 10, y + uy * 10], pts = [[-3, 0], [3, 0], [3, 12], [-3, 12]].flatMap(([l, z]) => [cx - uy * l, z, -(cy + ux * l)]);
    expect(enTravers({ ...paquet, mailles: [{ nom: 'essai-mur', mat: 'z-mur', att: { position: { a: new Float32Array(pts) } }, idx: new Uint16Array([0, 1, 2, 0, 2, 3]) }] }, axe, 1.5).length, nom).toBeGreaterThan(0);
  }
});
