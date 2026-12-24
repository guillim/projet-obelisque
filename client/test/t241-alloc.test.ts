// T241 (B452) : les couches de pose et la vue du concert ne créent presque plus d'objets à chaque image. Les fonctions qui en créaient sont
// comptées par leur nom (jauge-alloc.ts) : le reste, celui de l'essai lui-même et des nombres mis en boîte, dépend de la version de Node.
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { makeCrowd } from '@shared/concert';
import { addAmbient } from '@shared/ambiance';
import { makeProps } from '@shared/world';
import { banc, type Banc } from './banc-pose';
import { chargerPaquet } from './main-tenue.test';
import { buildConcertView } from '../src/concert';
import type { Pose } from '../src/people';
import { objets } from './jauge-alloc';

let b: Banc, t = 0; beforeAll(async () => { b = await banc(30); await chargerPaquet(b); });
const NOMS = ['run', 'pieds', 'next', 'end', 'update', 'humeur', 'lire'];
const compte = (f: () => void, n: number, chauffe: number) => { const r = objets(() => { t += 1 / 60; f(); }, n, chauffe); return NOMS.reduce((s, k) => s + (r.par.get(k) ?? 0), 0); };
describe('allocations des poses (B452)', () => {
  it('par personne posée : debout, en marche, en coup de batte, en étreinte', () => {
    const q = (o: Partial<Pose>): Pose => ({ x: 0, y: 0, h: 0, phase: 0, speed: 0, ...o }), D = q({}), M = q({ speed: 1.4 }), F = q({ x: 9, batte: true, batteV: 1 }), A = q({ x: 30, hug: true, avec: 13 }), Z = q({ x: 30.33, y: -0.1, h: Math.PI, hug: true, avec: 12 });
    const l = [compte(() => b.P.pose(0, D, t), 60, 900), compte(() => { M.x = 3 + 1.4 * t; b.P.pose(1, M, t); }, 60, 900), compte(() => { F.batteT = t % 1; b.P.pose(7, F, t); }, 60, 900), compte(() => { b.P.pose(12, A, t); b.P.pose(13, Z, t); }, 60, 900)];
    console.log('B452 par image : debout, marche, batte, étreinte à deux :', l.map(x => x.toFixed(1)).join(', '));
    // avant T241 : 22, 41, 33 et 157
    expect(l[0]).toBeLessThan(8); expect(l[1]).toBeLessThan(18); expect(l[2]).toBeLessThan(12); expect(l[3]).toBeLessThan(40);
  });
  it('la vue du concert, 24 spectateurs dessinés en entier', () => {
    const c = addAmbient(makeCrowd(), makeProps()), v = buildConcertView(b.P, c, b.P.crowd(c.n), 0, 1, 24), cam = new THREE.PerspectiveCamera(60, 667 / 297, 0.5, 1500);
    cam.position.set(c.hx[70], 2.9, -c.hy[70] + 8); cam.lookAt(c.hx[70], 1.2, -c.hy[70]);
    const n = compte(() => v.update(t, cam, 150, t), 60, 400); console.log('B452 concert :', n.toFixed(0));
    // avant T241 : 550
    expect(v.near.filter(i => i >= 0).length).toBe(24); expect(n).toBeLessThan(280);
  });
});
