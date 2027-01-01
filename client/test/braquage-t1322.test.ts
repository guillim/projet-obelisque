// T1322 — roues avant : l'angle dessiné (une loi pour ma voiture, les concurrents, les autres joueurs), sa borne tirée des géométries, son lissage,
// la direction de la moto d'une pièce avec sa roue, et le même angle de part et d'autre d'un changement de niveau de détail. Sans rendu.
/// <reference types="vite/client" />
import { expect, it } from 'vitest';
import * as THREE from 'three';
import { BRAQUE, BRAQUE_LISSE, BRAQUE_NORMALE, BRAQUE_SOMMET, braquageVu, chiffrer, FOURCHE, PIECE_DIRECTION } from '../src/braquage';
import { buildFleet, buildModel, PIECE_ROUE } from '../src/cars';
import { buildF1 } from '../src/cars-f1';
import { buildMoto, buildPilote } from '../src/cars-moto';
import { MOTO_CAR } from '../../shared/car';
import { courir } from './gp-banc';
import rendu from '../src/jeu/rendu.ts?raw';
import autos from '../src/cars.ts?raw';

const ctx2d = () => new Proxy({ createImageData: (w: number, h: number) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }), createRadialGradient: () => ({ addColorStop() {} }) } as any, { get: (o: any, k: string) => o[k] ?? (() => undefined), set: () => true });
(globalThis as any).document ??= { createElement: () => ({ width: 0, height: 0, style: {}, getContext: ctx2d, addEventListener() {} }) };
const DEG = 180 / Math.PI, V = THREE.Vector3, axeU = new V(...FOURCHE.u), axeO = new V(FOURCHE.x, FOURCHE.y, 0);

/** Une voiture seule, vue de `d` mètres ; `angle` : celui de la roue avant dessinée, séparée (près) ou cuite (loin : lu dans l'attribut du shader). */
function banc(modele: number) {
  const scene = new THREE.Scene(), f = buildFleet(scene, [modele], [0xffffff]), cam = new THREE.PerspectiveCamera(55, 2, 0.3, 900), m = new THREE.Matrix4();
  const voir = (d = 6, x = 0, y = 0) => { cam.position.set(x - d, 3, -y); cam.lookAt(x, 0.8, -y); cam.updateMatrixWorld(true); scene.onBeforeRender(null as never, scene, cam, null as never, null as never, null as never); };
  const visibles = () => scene.children.filter(o => (o as THREE.InstancedMesh).isInstancedMesh && (o as THREE.InstancedMesh).count > 0) as THREE.InstancedMesh[];
  const roue = () => visibles().find(o => o.geometry.attributes.aTour);
  const cuit = () => { const a = visibles().find(o => o.userData.casse && o.geometry.attributes.aPiece)!.userData.casse.array[8] as number; return (a - Math.round(a)) * 2.5; };
  // la roue de gauche est retournée d'un demi-tour : angle ramené sur un demi-cercle
  const angle = () => { const im = roue(); if (!im) return cuit(); im.getMatrixAt(0, m); const e = m.elements, a = Math.atan2(e[8], e[10]); return Math.abs(a) > Math.PI / 2 ? a - Math.sign(a) * Math.PI : a; };
  const tenir = (s: number, n = 60) => { for (let i = 0; i < n; i++) { f.set(0, 0, 0, 0, s); f.commit(1 / 60); } };
  return { f, voir, angle, tenir, roue, visibles, cuit };
}

it('monoplace : braquage franc en course, et le même sens que la simulation', () => {
  const b = banc(2), A = (v: number, manche: number) => { b.tenir(0.62 / (1 + v / 15) * manche ** 1.35); b.voir(); return b.angle() * DEG; };
  expect(A(0, 1)).toBeGreaterThan(22); expect(A(30, 1)).toBeGreaterThan(19); expect(A(56, 1)).toBeGreaterThan(15); expect(A(30, 0.5)).toBeGreaterThan(10);
  expect(A(56, 0.5)).toBeLessThan(A(56, 1)); b.tenir(-0.2); b.voir(); expect(b.angle() * DEG).toBeLessThan(-18); b.tenir(0); b.voir(); expect(Math.abs(b.angle())).toBeLessThan(1e-6);
});

it('la loi est continue, croissante, impaire et bornée pour chaque modèle', () => {
  BRAQUE.forEach((q, k) => { let p = braquageVu(k, -0.62); for (let s = -0.619; s <= 0.62; s += 0.001) { const a = braquageVu(k, s); expect(a).toBeGreaterThan(p); expect(a - p).toBeLessThan(0.0011 * q.gain); expect(Math.abs(a)).toBeLessThan(q.max); expect(a).toBeCloseTo(-braquageVu(k, -s), 12); p = a; } });
});

/** Points de la caisse, tous les 1,2 cm environ, autour de la roue avant droite. */
function points(gs: THREE.BufferGeometry[], boite: THREE.Box3): number[] {
  const o: number[] = [], T = [new V(), new V(), new V()], P = new V(), bb = new THREE.Box3();
  for (const g of gs) { const p = g.attributes.position, ix = g.index, n = ix ? ix.count : p.count;
    for (let i = 0; i < n; i += 3) { T.forEach((t, k) => t.fromBufferAttribute(p, ix ? ix.getX(i + k) : i + k)); if (!bb.setFromPoints(T).intersectsBox(boite)) continue;
      const N = Math.max(1, Math.min(80, Math.ceil(Math.max(T[0].distanceTo(T[1]), T[1].distanceTo(T[2]), T[2].distanceTo(T[0])) / 0.012)));
      for (let u = 0; u <= N; u++) for (let v = 0; v <= N - u; v++) { P.set(0, 0, 0).addScaledVector(T[0], 1 - (u + v) / N).addScaledVector(T[1], u / N).addScaledVector(T[2], v / N); if (boite.containsPoint(P)) o.push(P.x, P.y, P.z); } } }
  return o;
}
/** Combien de points, libres roue droite, entrent de plus de 2 mm dans le pneu braqué de `a`. */
function coupe(g: ReturnType<typeof buildModel>, pts: number[], a: number, jante: number): number {
  const s = g.spec, dans = (i: number, an: number) => { const dx = pts[i] - s.axF, dz = pts[i + 2] - s.wz, c = Math.cos(an), q = Math.sin(an), r = Math.hypot(dx * c - dz * q, pts[i + 1] - s.wr);
    // flancs arrondis sur 3 cm
    return r > jante && r < s.wr && s.tw / 2 - Math.max(0, r - s.wr + 0.03) - Math.abs(dx * q + dz * c) > 0.002; };
  let n = 0; for (let i = 0; i < pts.length; i += 3) if (dans(i, a) && !dans(i, 0)) n++; return n;
}
const autour = (g: ReturnType<typeof buildModel>) => new THREE.Box3(new V(g.spec.axF - 0.6, 0, 0), new V(g.spec.axF + 0.6, 0.9, 1.1));
it('borne : le pneu de la monoplace ne coupe ni aileron, ni caisse, ni suspension ; celui des autres ne perce pas la tôle', () => {
  const f = buildF1(), pf = points([f.paint, f.trim, f.trimHD, f.lamps, f.glass], autour(f)), b = BRAQUE[2].max; expect(pf.length).toBeGreaterThan(3000);
  for (const a of [b / 3, b / 2, b * 0.75, b]) for (const s of [1, -1]) expect(coupe(f, pf, a * s, 0.2), `monoplace ${a * s}`).toBe(0);
  // témoin : l'angle de la simulation à l'arrêt les coupe
  expect(coupe(f, pf, 0.62, 0.2) + coupe(f, pf, -0.62, 0.2)).toBeGreaterThan(0);
  // à l'arrêt, manche à fond, une voiture ordinaire braque autant que sa simulation (35,5°), jamais plus
  for (const k of [0, 1]) { const fond = braquageVu(k, 0.62); expect(fond * DEG).toBeGreaterThan(35); expect(fond).toBeLessThanOrEqual(0.62); const g = buildModel(k as 0 | 1), p = points([g.paint], autour(g)); expect(p.length).toBeGreaterThan(300); for (const s of [1, -1]) for (const t of [0.25, 0.5, 0.75, 1]) expect(coupe(g, p, fond * t * s, g.spec.wr * 0.72), `modèle ${k}`).toBe(0); }
}, 30000);

/** Angle où un gant du pilote entre dans la tôle de la moto, en braquant de `sens` ; pas de 0,01 rad. */
function gant(sens: number): number {
  const g = buildMoto().paint, q = buildPilote().geo, lire = (b: THREE.BufferGeometry, garde: (x: number, y: number) => boolean) => { const p = b.attributes.position, a = b.attributes.aPiece, o: THREE.Vector3[][] = [], n = b.index?.count ?? p.count;
    for (let i = 0; i < n; i += 3) { const I = [0, 1, 2].map(k => b.index?.getX(i + k) ?? i + k); if (I.every(j => garde(a.getX(j), a.getY(j)))) o.push(I.map(j => new V().fromBufferAttribute(p, j))); } return o; };
  const tole = lire(g, x => x === 0).filter(t => t.some(v => v.x > 0 && v.y > 0.6)), mains = lire(q, (x, y) => x === PIECE_DIRECTION && y === 1).flat(); expect(tole.length).toBeGreaterThan(100); expect(mains.length).toBeGreaterThan(100);
  const ou = (v: THREE.Vector3, a: number) => v.clone().sub(axeO).applyAxisAngle(axeU, a * sens).add(axeO), ray = new THREE.Ray(), h = new V();
  for (let a = 0.01; a < 0.6; a += 0.01) for (const v of mains) { const p = ou(v, a - 0.01), d = ou(v, a).sub(p), l = d.length(); ray.set(p, d.normalize()); if (tole.some(t => ray.intersectTriangle(t[0], t[1], t[2], false, h) && h.distanceTo(p) <= l)) return a; }
  return 0.6;
}
it('borne de la moto : le gant du pilote arrive au réservoir juste après la butée', () => {
  // à fond à l'arrêt, le plus grand braquage simulé (shared/car.ts)
  const fond = braquageVu(3, MOTO_CAR.steerMax);
  for (const s of [1, -1]) { const a = gant(s); console.log(`gant : ${a.toFixed(2)} rad, butée ${fond.toFixed(3)}`); expect(a).toBeGreaterThan(fond); expect(a).toBeLessThan(fond + 0.05); }
}, 30000);

it('une voiture validée avant d\'avoir été placée garde des roues dessinables', () => {
  for (const k of [0, 2, 3]) { const b = banc(k), fini = () => b.visibles().every(im => (im.instanceMatrix.array as Float32Array).slice(0, im.count * 16).every(Number.isFinite));
    b.f.commit(1 / 60); b.voir(); expect(b.roue(), `modèle ${k}`).toBeTruthy(); expect(fini(), `modèle ${k}`).toBe(true); b.tenir(0.3); b.voir(); expect(fini()).toBe(true); expect(b.angle()).toBeCloseTo(braquageVu(k, 0.3), 1); }
  // placée pour la première fois : ses roues sont d'emblée au bon angle
  const b = banc(2); b.f.set(0, 0, 0, 0, 0.2); b.f.commit(1 / 60); b.voir(); expect(b.angle()).toBeCloseTo(braquageVu(2, 0.2), 6);
});

it('lissé : un à-coup du réseau ou du manche se fond, aussi loin que tombe l\'image', () => {
  const b = banc(2); b.tenir(0); b.voir(); let p = b.angle(), pire = 0; const but = braquageVu(2, 0.2);
  for (let i = 0; i < 40; i++) { b.f.set(0, 0, 0, 0, 0.2); b.f.commit(1 / 60); b.voir(); const a = b.angle(); expect(a).toBeGreaterThanOrEqual(p - 1e-9); pire = Math.max(pire, a - p); p = a; }
  expect(pire).toBeLessThan(but * 0.25); expect(p).toBeGreaterThan(but * 0.99);
  // image redessinée sans que le temps avance : rien ne bouge
  b.f.commit(0); b.voir(); expect(b.angle()).toBeCloseTo(p, 9);
});

it('les concurrents braquent pour de vrai, sans trembler', () => {
  // le rendu leur donne le braquage de leur simulation, et à moi celui de la grille en plus
  expect(rendu).toMatch(/fleet\.set\([^;]*enGp\(\) \? ai\[i\]\.st\.steer : undefined\)/); expect(rendu).toMatch(/i === F1_SLOT && enGp\(\) \? s\.steer \+ braquageGrille\(\) : s\.steer/);
  const vus = new Map<object, number>(), k = 1 - Math.exp(-BRAQUE_LISSE / 60); let pire = 0, max = 0, signes = 0, n = 0; const sens = new Map<object, number>();
  courir(60, (_s, _e, v, a) => { const d = vus.get(a) ?? 0, e = d + (braquageVu(2, a.steer) - d) * k; vus.set(a, e); if (v < 5) return; n++; pire = Math.max(pire, Math.abs(e - d)); max = Math.max(max, Math.abs(e)); const q = Math.sign(e - d); if (Math.abs(e - d) > 0.5 / DEG && q !== sens.get(a)) { signes++; sens.set(a, q); } });
  console.log(`concurrents : ${(max * DEG).toFixed(1)}° au plus, ${(pire * DEG).toFixed(2)}°/image au pire, ${(signes / (n / 60)).toFixed(2)} retournement/s`);
  expect(max * DEG).toBeGreaterThan(10); expect(pire * DEG).toBeLessThan(4); expect(signes / (n / 60)).toBeLessThan(2);
}, 30000);

it('moto : roue, fourche, garde-boue, étriers et guidon tournent ensemble ; béquille, repose-pieds et étrier arrière non', () => {
  const g = buildMoto(), mobiles: THREE.Vector3[] = []; let arriere = 0;
  for (const q of [g.paint, g.trim, g.trimHD]) { const p = q.attributes.position, a = q.attributes.aPiece; for (let i = 0; i < p.count; i++) if (a.getX(i) === PIECE_DIRECTION) { const v = new V().fromBufferAttribute(p, i); mobiles.push(v); if (v.x < 0.3) arriere++; expect(a.getY(i)).toBe(1); } }
  const a = (f: (v: THREE.Vector3) => boolean) => mobiles.filter(f).length;
  expect(arriere).toBe(0); expect(a(v => Math.abs(v.z) > 0.08 && v.y > 0.28 && v.y < 0.4)).toBeGreaterThan(20); expect(a(v => Math.hypot(v.x - 0.72, v.y - 0.31) < 0.36 && Math.abs(v.z) < 0.02)).toBeGreaterThan(5); expect(a(v => v.y > 0.84 && Math.abs(v.z) > 0.3)).toBeGreaterThan(20);
  // le shader fait tourner la fourche autour du même axe, du même angle que la roue séparée : le moyeu garde sa distance au pied de fourche, dans l'axe de la roue
  const b = banc(3), m = new THREE.Matrix4(), pied = new V(0.712, 0.31, 0.112); let droit = 0;
  for (const s of [0, 0.15, 0.62, -0.62]) { b.tenir(s); b.voir(); b.roue()!.getMatrixAt(0, m); const caisse = new THREE.Matrix4(); b.visibles().find(o => o.userData.casse)!.getMatrixAt(0, caisse);
    const an = b.cuit(), P = pied.clone().sub(axeO).applyAxisAngle(axeU, an).add(axeO).applyMatrix4(caisse), d = P.distanceTo(new V(0, 0, 0).applyMatrix4(m)), axe = P.sub(new V(0, 0, 0).applyMatrix4(m)).normalize().dot(new V(0, 0, 1).transformDirection(m));
    if (s === 0) droit = Math.abs(axe); else expect(Math.abs(an)).toBeGreaterThan(0.1); expect(d).toBeCloseTo(Math.hypot(0.008, 0.112), 2); expect(Math.abs(axe)).toBeCloseTo(droit, 3); }
  // écrit dans le shader avec le même axe, avant les bosses ; l'angle se lit dans la partie fractionnaire de l'état du pare-brise, qui reste lisible
  expect(autos).toContain('abs( aPiece.x ) < 0.5 && aPiece.y > 0.5');
  expect(BRAQUE_NORMALE).toContain(FOURCHE.u[1].toFixed(5)); expect(BRAQUE_SOMMET).toContain('transformed'); for (const e of [0, 1, 2, 3]) for (const s of [0.62, -0.62]) expect(Math.round(e + chiffrer(s)) + 0).toBe(e);
});

it('loin, la roue cuite braque comme la roue séparée : rien ne saute au changement de niveau', () => {
  for (const k of [0, 1, 2, 3]) { const b = banc(k); b.tenir(0.3); const vu = braquageVu(k, 0.3); let avant = NaN; const niveaux = new Set<number>();
    for (let d = 6; d < 90; d += 0.2) { b.voir(d); const a = b.roue() && k === 3 ? b.cuit() : b.angle(); niveaux.add(b.f.lod(0)); if (!Number.isNaN(avant)) expect(Math.abs(a - avant), `modèle ${k} à ${d} m`).toBeLessThan(0.0025); expect(Math.abs(a - vu)).toBeLessThan(0.0025); avant = a; }
    // détaillé (3), proche, intermédiaire et lointain ont tous été vus : tous les seuils sont passés
    expect([...niveaux].sort(), `modèle ${k}`).toEqual([0, 1, 2, 3]); }
  // ce que porte une roue cuite : où elle tourne (`placeRoue`), lu comme dans le shader
  for (const g of [buildModel(0), buildModel(1), buildF1()]) { const p = g.far.attributes.aPiece; let n = 0; for (let i = 0; i < p.count; i++) if (p.getX(i) === PIECE_ROUE) { n++; const y = p.getY(i); expect((y - Math.floor(y)) * 10).toBeCloseTo(g.spec.axF, 2); expect(Math.floor(y) / 100).toBeCloseTo(g.spec.wz, 2); } expect(n).toBeGreaterThan(50); }
});
