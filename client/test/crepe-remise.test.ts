// B313 : la crêpe passe de la main du vendeur à celle du client sans sauter, lue dans le maillage dessiné, avec la vraie file.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { buildCrepes } from '../src/crepes';
import type { People } from '../src/people';
import { COUNTER, makeCrepes, stepCrepes, VENDOR, VENDOR_AREA } from '@shared/crepes';
import { makePeds } from '@shared/peds';

// toile factice : l'atlas est dessiné sans navigateur
beforeAll(() => {
  const rien: unknown = new Proxy(() => rien, { get: (_o, k) => k === Symbol.toPrimitive ? () => 0 : rien, set: () => true });
  vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => rien }) });
});

const SLOT = 1, ME_SLOT = 0;
// les deux mains, à 90 cm l'une de l'autre, comme de part et d'autre du comptoir
const MAIN_V = new THREE.Vector3(50.9, 1.45, 39.3), MAIN_C = new THREE.Vector3(50.0, 1.05, 39.45);
function joue(hz: number, moi: boolean, coupe?: (q: ReturnType<typeof makeCrepes>, k: number) => void) {
  const scene = new THREE.Scene(), vue = buildCrepes(scene), mesh = scene.children[1] as THREE.Mesh, pos = mesh.geometry.getAttribute('position');
  const peds = makePeds(36), q = makeCrepes(36), k = moi ? q.n : 3, v = peds[VENDOR];
  Object.assign(v.st, { x: VENDOR_AREA[0] + 0.1, y: -39.3, vx: 0, vy: 0 });
  const me = { x: COUNTER.x, y: COUNTER.y, vx: 0, vy: 0 };
  if (!moi) Object.assign(peds[k].st, { x: COUNTER.x, y: COUNTER.y, vx: 0, vy: 0 });
  q.line = [k]; q.arr[k] = q.clock - 30; q.leave[k] = q.clock + 0.5; q.lastLeave = -1e9;
  const slot = moi ? ME_SLOT : SLOT + k;
  const people = { hand: (s: number, o: THREE.Vector3) => { o.copy(s === SLOT + VENDOR ? MAIN_V : MAIN_C); return s === SLOT + VENDOR || s === slot; }, crepeCachee: () => 0 } as unknown as People;
  const cam = new THREE.PerspectiveCamera(), go = new Array(36).fill(null);
  const vues: (THREE.Vector3 | null)[] = [];
  const image = (t: number) => { vue.update(t, cam, q, people, 36, SLOT, moi ? ME_SLOT : -1); };
  // sommets toujours dessinés : 8 quadrilatères de décor, puis, après les crêpes, 6 bouffées de vapeur
  const fixe = 48, vapeur = 6 * 6;
  for (let n = 1; n < 3 * hz; n++) {
    go.fill(null); stepCrepes(q, peds, 36, go, me, 1 / hz); if (!moi) Object.assign(peds[k].st, { x: COUNTER.x, y: COUNTER.y });
    Object.assign(v.st, { x: VENDOR_AREA[0] + 0.1, y: -39.3 });
    if (q.served) coupe?.(q, k);
    image(n / hz);
    vues.push(mesh.geometry.drawRange.count > fixe + vapeur ? new THREE.Vector3().fromBufferAttribute(pos, fixe) : null);
  }
  return { q, vues };
}
const pas = (v: (THREE.Vector3 | null)[]) => Math.max(0, ...v.slice(1).map((p, i) => p && v[i] ? p.distanceTo(v[i]!) : 0));

describe('B313 : la remise de la crêpe', () => {
  for (const hz of [60, 120]) for (const moi of [false, true]) it(`${moi ? 'à moi' : 'à un promeneur'}, ${hz} Hz : du vendeur au client sans saut`, () => {
    const { q, vues } = joue(hz, moi), v = vues.filter(p => p) as THREE.Vector3[];
    expect(q.served).toBe(1);
    // dans la main du vendeur, puis dans celle du client (la pointe du cornet est 7 cm sous la main)
    expect(Math.hypot(v[0].x - MAIN_V.x, v[0].z - MAIN_V.z)).toBeLessThan(0.02);
    expect(Math.hypot(v[v.length - 1].x - MAIN_C.x, v[v.length - 1].z - MAIN_C.z)).toBeLessThan(0.02);
    // le premier geste de la remise ne la fait pas disparaître ; au plus 2 m/s en moyenne, 3 m/s au plus vite
    expect(vues.slice(vues.indexOf(v[0])).every(p => p)).toBe(true);
    expect(pas(vues)).toBeLessThan(3 / hz);
  });
  it('crêpe tombée pendant la remise : elle disparaît, sans repartir ensuite', () => {
    const r = joue(120, false, (q, k) => { q.hold[k] = 0; });
    expect(r.vues[r.vues.length - 1]).toBe(null); expect(pas(r.vues)).toBeLessThan(3 / 120);
  });
});
