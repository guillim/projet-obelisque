// T670 : côté jeu des pentes : la voiture entre au pied d'une face sans sursaut, la caméra reste près de qui tourne le dos à la pointe,
// on remonte dans une voiture laissée en travers, la voiture est roulée comme on le lui dit et le looping garde son ordre d'angles.
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';

const M = vi.hoisted(() => ({ cars: [] as unknown[], DT: 1 / 60, fx: { puff() {} }, meBody: { fly: { ph: 0 } }, walker: {} }));
vi.mock('../src/jeu/monde', () => M);
vi.mock('../src/audio', () => ({ thud() {} }));
vi.mock('../src/jeu/etat', () => ({ setShake() {}, shake: 0, nowMs: 0 }));
// `buildFleet` dessine deux petites textures sur un canevas : canevas factice, rien n'est dessiné
const ctx2d = () => new Proxy({ createImageData: (w: number, h: number) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }), createRadialGradient: () => ({ addColorStop() {} }) } as Record<string, unknown>,
  { get: (o, k: string) => o[k] ?? (() => undefined), set: () => true });
(globalThis as unknown as Record<string, unknown>).document ??= { createElement: () => ({ width: 0, height: 0, style: {}, getContext: ctx2d, addEventListener() {} }) };

import { buildFleet } from '../src/cars';
import { reliefDe, suivreRelief } from '../src/jeu/relief';
import { camPente, memeHauteur, surPente } from '../src/jeu/assiette';
import { DEFAULT_CAR, makeCar, stepCar } from '@shared/car';
import { appui, DEMI_AUTO, hauteurPente, PENTES, tangageVol, type Relief } from '@shared/pentes';
import { car as carCfg, suivreVite } from '../src/tuning';
import type { Pose } from '../src/people';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';
import { nomPaquet, ZONES } from '@shared/zones';
import { fermerZone, ouvrirZone } from '@shared/world';

const textes = import.meta.glob<string>('../public/zones/*.txt', { query: '?raw', import: 'default', eager: true });
const Z = ZONES.find(z => z.nom === 'louvre')!;
beforeAll(async () => {
  const texte = textes['../public/zones/' + nomPaquet(Z)];
  ouvrirZone(lirePaquet(await decompresser(deBase64(texte)), Z, texte.length).sim, Z.porte);
});
afterAll(() => fermerZone(Z.nom, Z.porte));

const P = PENTES[0], lieu = (u: number, v: number): [number, number] => [P.x + u * P.ca - v * P.sa, P.y + u * P.sa + v * P.ca];
const EST = Math.atan2(P.sa, P.ca);

describe('pentes, côté jeu', () => {
  it.each([3, 8])('une voiture qui entre au pied d\'une face à %i m/s monte sans sursaut ni redescente', v => {
    const [x, y] = lieu(-22, 8), s = makeCar(x, y, EST);
    const c = { s, px: x, py: y, pitch: 0, pose: { z: 0, p: 0, l: 0 } as { z: number; z0?: number; p: number; l: number; r?: number } };
    let avant = 0, saut = 0, recul = 0, n = 0;
    for (; n < 600 && s.x < lieu(-12, 8)[0]; n++) {
      c.px = s.x; c.py = s.y; s.vx = Math.cos(EST) * v; s.vy = Math.sin(EST) * v;
      stepCar(s, { steer: 0, throttle: 0, brake: 0, handbrake: false }, DEFAULT_CAR, 1 / 60);
      suivreRelief(c as unknown as Parameters<typeof suivreRelief>[0], false);
      saut = Math.max(saut, c.pose.z - avant); recul = Math.max(recul, avant - c.pose.z); avant = c.pose.z;
    }
    expect(avant).toBeGreaterThan(5);
    // la plus haute marche du pied sous un train (0,28 m, à moitié) et la montée d'un pas
    expect(saut).toBeLessThan(0.16 + v * 1.21 / 60);
    expect(recul).toBeLessThan(0.02);
  });
  it('à pied, le dos à la pointe : la caméra se rapproche au lieu de monter à dix mètres', () => {
    const [x, y] = lieu(-12, 6), h = hauteurPente(x, y);
    const pos = { x: 0, y: 0, z: 0 }, vise = { y: 0 };
    for (let i = 0; i < 120; i++) {
      const [cx, cy] = lieu(-6, 6); pos.x = cx; pos.z = -cy; pos.y = h + 2.6;
      camPente(pos, vise, 0, 1 / 60, x, y);
    }
    expect(Math.hypot(pos.x - x, -pos.z - y)).toBeLessThan(3.4);
    expect(pos.y - h).toBeLessThan(5.9);
    expect(pos.y).toBeGreaterThan(hauteurPente(pos.x, -pos.z) + 0.8);
    // à plat, loin de tout : rien ne change
    for (let i = 0; i < 240; i++) { pos.x = 0; pos.y = 2.6; pos.z = 0; camPente(pos, vise, 0, 1 / 60, 6, 0); }
    expect([pos.x, pos.y, pos.z]).toEqual([0, 2.6, 0]);
  });
  it('en voiture sur une face, le nez en bas : la caméra se rapproche et plonge sur elle', () => {
    const [x, y] = lieu(12, 6), z = hauteurPente(x, y), pos = { x: 0, y: 0, z: 0 }, vise = { y: 0 };
    for (let i = 0; i < 120; i++) {
      const [cx, cy] = lieu(5, 6); pos.x = cx; pos.z = -cy; pos.y = 3; vise.y = 1;
      camPente(pos, vise, z, 1 / 60, x, y, 4.5);
    }
    expect(Math.hypot(pos.x - x, -pos.z - y)).toBeLessThan(4.7);
    expect(pos.y).toBeGreaterThan(hauteurPente(pos.x, -pos.z) + 0.8);
    // le regard monte à la hauteur de la voiture, pas plus
    expect(vise.y).toBeCloseTo(1 + z, 1);
  });
  it('une voiture laissée en travers d\'une face se reprend ; en vol, non', () => {
    // moi à la portière, deux mètres plus bas sur la face
    const [cx, cy] = lieu(-9, 6), [x, y] = lieu(-11, 6), cz = appui(cx, cy, EST + Math.PI / 2, DEMI_AUTO), z = hauteurPente(x, y);
    expect(cz - z).toBeGreaterThan(1.5);
    expect(memeHauteur(cz, cx, cy, z, x, y)).toBe(true);
    expect(memeHauteur(cz + 4, cx, cy, z, x, y)).toBe(false);
  });
  it('à terre sur une face, le corps est marqué pour s\'y coucher ; en l\'air ou à plat, non', () => {
    const [x, y] = lieu(-9, 6), h = hauteurPente(x, y);
    const q = (z: number, px = x, py = y) => surPente({ x: px, y: py, h: 0, phase: 0, speed: 0 } as Pose, px, py, z);
    expect(Math.hypot(q(h).incline!.gx, q(h).incline!.gy)).toBeGreaterThan(1.1);
    expect(q(h + 2).incline).toBeUndefined();
    expect(q(0, 0, 0).incline).toBeUndefined();
  });
  it('la flotte roule la voiture comme on le lui dit, et sans roulis le looping garde ses angles (ZYX)', () => {
    const scene = new THREE.Scene(), flotte = buildFleet(scene, [0, 1], [0xffffff, 0xffffff], 2, 2);
    const cam = new THREE.PerspectiveCamera(55, 844 / 390, 0.3, 900); cam.position.set(0, 1, 0); cam.lookAt(1, 1, 0); cam.updateMatrixWorld(true);
    const peinture = scene.children.filter(o => (o as THREE.InstancedMesh).isInstancedMesh && ((o as THREE.InstancedMesh).material as THREE.Material).name === 't38-peinture')[0] as THREE.InstancedMesh;
    const m = new THREE.Matrix4(), lu = new THREE.Quaternion(), p = new THREE.Vector3(), e = new THREE.Vector3();
    for (const r of [0, 0.6]) {
      flotte.set(0, 6, 0, 0.3); flotte.set(1, -300, 0, 0); flotte.tour(0, 3, 1.9, 0.2, r);
      scene.onBeforeRender(null as never, scene, cam, null as never, null as never, null as never);
      peinture.getMatrixAt(0, m); m.decompose(p, lu, e);
      const attendu = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), 0.3).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(r, 0.2, 1.9, 'ZYX')));
      expect(lu.angleTo(attendu)).toBeLessThan(0.002);
    }
  });
  it('un rebond de 1,5 m ne cabre pas la voiture ; un envol ordinaire garde le nez dans sa trajectoire (B1125)', () => {
    const vol = (r: object): Relief => ({ z: 1, vz: 0, air: true, choc: 0, pente: 0, nb: 0, ...r });
    for (const [vz, v] of [[4, 2], [8, 12], [-6, 18]]) expect(tangageVol(vol({ vz }), v, 0.7)).toBe(Math.atan2(vz, Math.max(4, v)));
    // au vrai pas du jeu, en plein air : 5,4 m/s vers le haut, 2,8 m/s à plat
    const tangage = (rebond: object): number[] => {
      const s = makeCar(400, 400, 0.3), c = { s, px: 400, py: 400, pitch: 0, pose: { z: 1, p: 0, l: 0 } } as unknown as Parameters<typeof suivreRelief>[0], r = reliefDe(c), suite = [0];
      Object.assign(r, vol({ vz: 5.4, ...rebond }));
      s.vx = 2.8 * Math.cos(0.3); s.vy = 2.8 * Math.sin(0.3); s.vol = true;
      for (let i = 0; i < 40 && r.air; i++) { suivreRelief(c, true); suite.push(c.pose.p); }
      return suite;
    };
    const pire = (l: number[]): number => Math.max(...l.map(Math.abs)), pas = (l: number[]): number => Math.max(...l.slice(1).map((p, i) => Math.abs(p - l[i])));
    const doux = tangage({ bx: 2.8 * Math.cos(0.3), by: 2.8 * Math.sin(0.3) }), raide = tangage({});
    expect(doux.length).toBeGreaterThan(20); expect(pire(doux)).toBeLessThanOrEqual(0.2); expect(pas(doux)).toBeLessThan(0.02);
    expect(pire(raide)).toBeGreaterThan(0.6); expect(pas(raide)).toBeGreaterThan(0.1);
  });
  it('la caméra suit la vitesse au volant telle quelle, et rattrape en douceur un arrêt net (B1125)', () => {
    const s = makeCar(0, 60, 0), part = (): number => Math.min(1, Math.abs(s.vf) / carCfg.maxSpeed); let vue = 0, vite = 0;
    for (let i = 0; i < 900; i++) {
      stepCar(s, { steer: 0, throttle: i < 600 ? 1 : 0, brake: i < 600 ? 0 : 1, handbrake: false }, DEFAULT_CAR, 1 / 60);
      s.x = 0; s.y = 60;
      vue = suivreVite(vue, part(), 1 / 60); vite = Math.max(vite, vue); expect(Math.abs(vue - part())).toBeLessThan(0.02);
    }
    expect(vite).toBeGreaterThan(0.8);
    let n = 0; for (vue = 1; vue > 0; n++) { const v = suivreVite(vue, 0, 1 / 60); expect(vue - v).toBeLessThanOrEqual(1 / 60 + 1e-9); vue = v; }
    expect(n).toBeLessThanOrEqual(61);
  });
});
