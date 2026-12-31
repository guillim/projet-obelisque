// T1245 : funiculaire et manège de la butte sur l'heure commune : même heure même place, croisement au milieu, bornes, continuité, aucun objet par image.
import './faux-page';
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { angleManege, ARRET, CYCLE_FUNICULAIRE, placeCabine, RAMPE, TOUR_MANEGE, TRAJET } from '@shared/butte-mobiles';
import { animerButte } from '../src/zones/butte-mobiles';
import { objets } from './jauge-alloc';

const CAP = 0.528, COURSE = Math.hypot(97.6, 31.9367), Y = new THREE.Vector3(0, 1, 0), U = new THREE.Vector3(1, 1, 1);
/** Deux cabines posées comme par le paquet : voies à 6 m, 97,6 m en plan, 31,9 m de haut, au cap du lieu, et un manège. */
function scene() {
  const boite = (n: number) => new THREE.InstancedMesh(new THREE.BoxGeometry(2.4, 3, 8.4), new THREE.MeshBasicMaterial(), n), cab = boite(2), man = boite(1), q = new THREE.Quaternion().setFromAxisAngle(Y, CAP), m = new THREE.Matrix4();
  const pose = (x: number, h: number, y: number) => new THREE.Vector3(x, h, -y).applyQuaternion(q).add(new THREE.Vector3(500, 0, -2600));
  cab.setMatrixAt(0, m.compose(pose(-3, 11, 5), q, U)); cab.setMatrixAt(1, m.compose(pose(3, 11 + 31.9367, 102.6), q, U)); man.setMatrixAt(0, m.compose(pose(40, 7, 0), q, U));
  const lire = (w: THREE.InstancedMesh, i: number) => { const k = new THREE.Matrix4(); w.getMatrixAt(i, k); return k; };
  return { cab, man, lire, pas: animerButte(cab, man), place: (i: number) => new THREE.Vector3().setFromMatrixPosition(lire(cab, i)) };
}

describe('funiculaire et manège de la butte', () => {
  it('même heure, même place, d’un cycle à l’autre et dans n’importe quel ordre', () => {
    const t0 = 1767000000 - (1767000000 % CYCLE_FUNICULAIRE), A = scene(), B = scene();
    for (let t = 0; t < CYCLE_FUNICULAIRE; t += 3.7) {
      expect(placeCabine(t0 + t)).toBeCloseTo(placeCabine(t), 6);
      // l'un a tourné depuis le début, l'autre arrive à l'instant
      A.pas(t); B.pas(t + 55); B.pas(t); expect(Array.from(A.cab.instanceMatrix.array)).toEqual(Array.from(B.cab.instanceMatrix.array)); expect(Array.from(A.man.instanceMatrix.array)).toEqual(Array.from(B.man.instanceMatrix.array));
    }
  });
  it('arrêt aux deux bouts, départ et arrivée doux, vitesse bornée', () => {
    expect([placeCabine(0), placeCabine(ARRET), placeCabine(ARRET + TRAJET), placeCabine(2 * ARRET + TRAJET), placeCabine(CYCLE_FUNICULAIRE)]).toEqual([0, 0, 1, 1, 0]);
    const h = 1 / 60, v = (t: number) => (placeCabine(t + h) - placeCabine(t)) * COURSE / h; let pire = 0, coup = 0;
    for (let t = 0; t < CYCLE_FUNICULAIRE; t += h) { pire = Math.max(pire, Math.abs(v(t))); coup = Math.max(coup, Math.abs(v(t + h) - v(t)) / h); }
    // allure de croisière et accélération attendues, à 2 % près
    const croisiere = COURSE / (TRAJET - RAMPE); expect(pire).toBeGreaterThan(croisiere * 0.98); expect(pire).toBeLessThan(croisiere * 1.02); expect(coup).toBeLessThan(croisiere / RAMPE * 1.02);
  });
  it('les cabines suivent leur voie, échangent leurs bouts et se croisent au milieu, à 6 m l’une de l’autre', () => {
    const s = scene(), a0 = s.place(0), b0 = s.place(1), x = new THREE.Vector3(1, 0, 0).applyAxisAngle(Y, CAP);
    for (let t = 0; t < CYCLE_FUNICULAIRE; t += 0.9) { s.pas(t); expect(s.place(0).sub(a0).dot(x)).toBeCloseTo(0, 3); expect(s.place(1).sub(b0).dot(x)).toBeCloseTo(0, 3); }
    s.pas(ARRET + TRAJET / 2); expect(s.place(0).y).toBeCloseTo(s.place(1).y, 3); expect(s.place(0).distanceTo(s.place(1))).toBeCloseTo(6, 3);
    s.pas(ARRET + TRAJET + 1); expect(s.place(0).y).toBeCloseTo(b0.y, 3); expect(s.place(1).y).toBeCloseTo(a0.y, 3); expect(s.place(0).distanceTo(b0)).toBeCloseTo(6, 3);
  });
  it('le manège tourne sur place, sans saut, et garde le cap de sa pose', () => {
    const s = scene(), avant = s.lire(s.man, 0), p = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Vector3(); let dernier: THREE.Quaternion | null = null;
    s.pas(0); s.lire(s.man, 0).elements.forEach((v, i) => expect(v).toBeCloseTo(avant.elements[i], 5));
    for (let t = 0; t < 2 * TOUR_MANEGE; t += 0.1) {
      s.pas(t); s.lire(s.man, 0).decompose(p, q, e); expect(e.x).toBeCloseTo(1, 5); expect(p.distanceTo(new THREE.Vector3().setFromMatrixPosition(avant))).toBeLessThan(1e-6);
      const vrai = new THREE.Quaternion().setFromAxisAngle(Y, CAP + angleManege(t)); expect(q.angleTo(vrai)).toBeLessThan(1e-3);
      if (dernier) expect(q.angleTo(dernier)).toBeLessThan(2 * Math.PI * 0.1 / TOUR_MANEGE + 1e-3); dernier = q.clone();
    }
  });
  it('les bornes couvrent tout le trajet : aucune cabine ne disparaît au milieu de la voie', () => {
    const s = scene(), g = s.cab.geometry; g.computeBoundingBox(); const b = new THREE.Box3();
    for (let t = 0; t < CYCLE_FUNICULAIRE; t += 1.3) { s.pas(t); for (const i of [0, 1]) { b.copy(g.boundingBox!).applyMatrix4(s.lire(s.cab, i)); expect(s.cab.boundingBox!.containsBox(b)).toBe(true); for (const c of [b.min, b.max]) expect(s.cab.boundingSphere!.containsPoint(c)).toBe(true); } }
  });
  it('rien n’est envoyé à la carte pour des cabines à l’arrêt', () => {
    const s = scene(); s.pas(ARRET + TRAJET + 1); const v = s.cab.instanceMatrix.version, w = s.man.instanceMatrix.version; s.pas(ARRET + TRAJET + 2);
    expect(s.cab.instanceMatrix.version).toBe(v); expect(s.man.instanceMatrix.version).toBe(w + 1); s.pas(2 * ARRET + TRAJET + 3); expect(s.cab.instanceMatrix.version).toBe(v + 1);
  });
  it('n’alloue rien par image, et son coût est affiché', () => {
    const s = scene(); let t = 0; const o = objets(() => { t += 1 / 60; s.pas(t + ARRET + 3); }, 1000), temoin: unknown[] = [], trop = objets(() => { t += 1 / 60; s.pas(t); temoin[0] = { t, u: [t] }; });
    const n = 200000, d = performance.now(); for (let i = 0; i < n; i++) s.pas(i / 60);
    console.log(`butte : ${o.parAppel.toFixed(2)} objet par image (${o.ou}), témoin ${trop.parAppel.toFixed(2)}, ${((performance.now() - d) / n * 1000).toFixed(2)} µs par image dans Node`);
    expect(o.parAppel).toBeLessThan(0.5); expect(trop.parAppel).toBeGreaterThanOrEqual(1);
  });
});
