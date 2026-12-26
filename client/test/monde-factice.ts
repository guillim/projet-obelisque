// Le module jeu/monde.ts sans page ni carte graphique, pour essayer jeu/noel.ts, jeu/elephants.ts et jeu/foule.ts : mêmes promeneurs, même
// foule et mêmes places de réserve que le jeu (T170). À employer par vi.mock('../src/jeu/monde', …).
import * as THREE from 'three';
import { makeCar } from '@shared/car';
import { addAmbient } from '@shared/ambiance';
import { makeCrowd } from '@shared/concert';
import { makeBody, makePeds, type PedGo } from '@shared/peds';
import { makeGoals } from '@shared/but';
import { makeMind } from '@shared/npc';
import { makeProps } from '@shared/world';
import { makeWalker } from '@shared/walker';
import { MOTO_SLOT } from '@shared/proto';

export function mondeFactice() {
  const rien = () => {}, PED_AMB = 36, PROMO_N = 6, PED_N = PED_AMB + PROMO_N, props = makeProps(), peds = makePeds(PED_N), crowd = addAmbient(makeCrowd(), props), promo = new Array<number>(PROMO_N).fill(-1), PARK = [0, -400];
  for (let k = PED_AMB; k < PED_N; k++) { peds[k].st.x = PARK[0]; peds[k].st.y = PARK[1]; }
  const meBody = makeBody(makeWalker(-60, -100, 0)), os = new THREE.Vector3(0.05, 1.2, 0.05);
  const cars = Array.from({ length: MOTO_SLOT + 1 }, (_, i) => ({ s: makeCar(-70, -130 + 8 * i, 0), px: 0, py: 0, ph: 0, remote: false, cabre: { a: 0 }, tour: null, roll: 0, pitch: 0 }));
  const coins = { show: rien }, coinGot = Array.from({ length: 14 }, () => false);
  return {
    AI_N: 0, DT: 1 / 60, PED_AMB, PED_N, PROMO_N, PARK, SLOT_ME: PED_N, SLOT_PED: 0, SLOT_SINGER: PED_N + 1, SLOT_SPEC: PED_N + 2, NEAR_SPEC: 24, TEST: true, ai: [], ambShown: 1e9, specShown: 1e9, avoid: [], body: { classList: { toggle: rien, contains: () => false } },
    camera: new THREE.PerspectiveCamera(60, 2, 0.5, 1200), cars, coins, coinGot, crowd, crepes: { hold: new Float32Array(PED_N + 1) }, el: () => ({ querySelector: () => null, classList: { add: rien, remove: rien, toggle: rien }, firstElementChild: {}, lastElementChild: {} }), renderer: { toneMappingExposure: 1 }, concertView: { near: Int16Array.from({ length: 24 }, (_, k) => k < 12 ? k : -1), tenues: { t: new Float32Array(crowd.n * 13).fill(0.2) }, look: rien, sortir: rien, pas: () => 0, montre: () => true }, crowdShown: PED_AMB, pedVus: PED_AMB, setPedVus: rien, fleet: { figees: rien }, fx: { puff: rien, vider: rien }, goals: makeGoals(PED_AMB), meBody, walker: meBody.st, wPrev: { x: 0, y: 0, h: 0 },
    minds: peds.map((_, i) => makeMind(i)), pedGo: new Array<PedGo | null>(PED_N).fill(null), peds, pedSt: peds.map(p => p.st), promo, promoCalm: new Float32Array(PROMO_N), refreshPedOn: rien, scene: new THREE.Scene(),
    people: { detaillees: rien, hiver: rien, entree: rien, hide: rien, pose: rien, height: () => 1.7, code: (i: number) => (i % 7) + 0.01, coiffe: () => false, os: (_s: number, _b: number, m: THREE.Matrix4, r: THREE.Vector3) => { m.identity(); r.copy(os); return true; } },
    shown: (i: number) => i < PED_AMB || promo[i - PED_AMB] >= 0, specPos: Array.from({ length: crowd.n }, (_, i) => ({ x: crowd.hx[i], y: crowd.hy[i] })), world: { props },
  };
}
export type Factice = ReturnType<typeof mondeFactice>;
