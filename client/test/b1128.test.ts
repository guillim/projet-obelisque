// B1128 : le saut hors du verre et des bassins, par le vrai pas du jeu (jeu/pas.ts, puis jeu/relief.ts) : la pédale tenue l'appelle, des appuis
// brefs jamais ; et le recul de la caméra repart de la voiture où l'on monte.
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { F1_CAR, makeCar } from '@shared/car';
import { makeBalloons } from '@shared/balloon';
import { makeBody } from '@shared/peds';
import { makeWalker } from '@shared/walker';
import { makeLap } from '@shared/lap';
import { fermerZone, ouvrirZone } from '@shared/world';
import { nomPaquet, ZONES } from '@shared/zones';
import { setNowMs } from '../src/jeu/etat';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';

const H = vi.hoisted(() => ({ mode: 'car' as 'car' | 'foot', gaz: 0, volant: 0 }));
const M = vi.hoisted(() => ({ world: { props: [] } }) as Record<string, any>);
const rien = vi.hoisted(() => () => {});
vi.mock('../src/jeu/monde', async () => (await import('./module-souple')).souple(M));
vi.mock('../src/jeu/pnj', () => ({ huggable: () => false, stepNpcs: rien }));
vi.mock('../src/jeu/voiture', () => ({ get mode() { return H.mode; }, driving: 0, carFree: () => true, knockPropBy: rien, myState: () => ({}) }));
vi.mock('../src/jeu/looping', () => ({ enLAir: () => false, entreLooping: rien, looping: () => false }));
vi.mock('../src/jeu/elephants', () => ({ placerElephants: rien, stepElephants: rien }));
vi.mock('../src/jeu/noel', async () => { const { foot } = await import('../src/tuning'); return { garerCirculation: rien, gelee: () => false, marche: () => foot, pasGlisse: rien, patiner: rien, retenir: rien }; });
vi.mock('../src/jeu/biathlon', () => ({ enTir: () => false, stepBiathlon: rien }));
vi.mock('../src/jeu/stade', () => ({ guider: () => false, pasStade: rien }));
// l'escalade (T56) coupée : seul le vol est en jeu
vi.mock('../src/jeu/escalade', () => ({ annoncerGrimpe: rien, escalader: () => false, grimpeurs: undefined, enChemin: () => false, majEntour: rien, garde: rien, niveauDistant: () => true, pasDe: () => undefined }));
vi.mock('../src/jeu/emoticones', () => ({ npcReact: rien }));
vi.mock('../src/jeu/coups', () => ({ acts: new Map(), stepImpacts: rien, K_ME: -2, NOBODY: -1, bodyOf: () => M.meBody, keyOfHug: () => -1, recoitAuSol: rien }));
vi.mock('../src/jeu/plaquage', async () => {
  const { knockPed } = await import('@shared/peds');
  return { canAct: () => false, duoCamStep: rien, knockKey: (k: number, vx: number, vy: number) => knockPed(M.peds[k], vx, vy), stepDuos: rien };
});
vi.mock('../src/jeu/explosions', () => ({ crash: rien, derive: () => 0, enVrille: () => false, horsService: () => false, obstacle: rien, parkedHit: () => -1, reglages: () => M.cfg, stepEpaves: rien, tonneau: rien, vrille: rien }));
vi.mock('../src/jeu/reseau', () => ({ remotes: [], simulated: () => true }));
vi.mock('../src/jeu/foule', () => ({ promote: rien, specSkip: () => true, specSkipEnf: () => true, stepConcert: rien }));
vi.mock('../src/jeu/actions', () => ({ touchesActions: rien, pasActions: rien }));
vi.mock('../src/jeu/passage', () => ({ stepPassage: () => false }));
vi.mock('../src/people', () => ({ ACT_TAKE: 1 }));
vi.mock('../src/input', () => ({ readCarInput: () => ({ steer: H.volant, throttle: H.gaz, brake: 0, handbrake: false }), readStick: () => ({ x: 0, y: 0 }), releaseAll: rien }));
vi.mock('../src/audio', () => ({ ding: rien, honk: rien, thud: rien }));
vi.mock('../src/net', () => ({ net: { online: false, id: 1 }, sendBalloon: rien, sendHug: rien, sendNpc: rien, sendHit: rien, sendLap: rien, sendState: rien }));

import { step } from '../src/jeu/pas';
import { reliefDe } from '../src/jeu/relief';
import rendu from '../src/jeu/rendu.ts?raw';

const textes = import.meta.glob<string>('../public/zones/*.txt', { query: '?raw', import: 'default', eager: true });
const Z = ZONES.find(z => z.nom === 'louvre')!;
beforeAll(async () => {
  const texte = textes['../public/zones/' + nomPaquet(Z)];
  ouvrirZone(lirePaquet(await decompresser(deBase64(texte)), Z, texte.length).sim, Z.porte);
});
afterAll(() => fermerZone(Z.nom, Z.porte));

let horloge = 1e6;
/** La voiture de course posée au repos, conduite par `gaz(i)` pendant `n` pas : au bout de combien elle quitte le sol (-1 : jamais). */
function conduire(x: number, y: number, h: number, n: number, gaz: (i: number) => number): number {
  const s = makeCar(x, y, h), me = makeBody(makeWalker(x + 40, y, 0));
  const c = { s, px: x, py: y, ph: h, yawRate: 0, accel: 0, touched: 0, remote: false, rvx: 0, rvy: 0, cabre: { a: 0 }, drift: { t: 0 }, patine: { on: false, k: 0, w: 0 }, tour: null, pose: { z: 0, p: 0, l: 0 } };
  Object.assign(M, {
    cfg: F1_CAR, ai: [], AI_N: 0, allCarStates: [s], avoid: [], crepes: { passe: -1 }, balloons: makeBalloons(), cars: [c], coinGot: [], coins: { show: rien },
    crowd: { n: 0, box: [1e6, 1e6, 1e6, 1e6] }, DT: 1 / 60, folk: [], fx: { puff: rien }, honkAt: [], lap: makeLap(), meBody: me, minds: [], obstacles: [], PED_N: 0, pedCars: [],
    pedFlyIn: new Map(), pedGo: [], peds: [], pedSt: [], shown: () => true, specPos: [], TOUCH_MS: 500, walker: me.st, world: { props: [] }, wPrev: { x: 0, y: 0, h: 0 }, pedVus: 0,
  });
  for (let i = 0; i < n; i++) { H.gaz = gaz(i); setNowMs(horloge += 1000 / 60); step(); if (reliefDe(c as unknown as Parameters<typeof reliefDe>[0]).air) return i; }
  return -1;
}
// le coin entre deux bassins, au sol ; et sur le verre, contre la margelle
const COIN: [number, number, number] = [1207.47, 43.22, 2.69], VERRE: [number, number, number] = [1204.3, 40.97, 4.54];

it('dans le jeu, gaz tenus : elle saute du coin entre deux bassins et du verre ; sans les gaz, jamais', () => {
  for (const p of [COIN, VERRE]) { const n = conduire(...p, 180, () => 1); expect(n).toBeGreaterThan(36); expect(conduire(...p, 180, () => 0)).toBe(-1); }
});

it('des appuis de 10 pas, 60 pas relâchés, ne s\'additionnent pas', () => {
  expect(conduire(...COIN, 1500, i => (i % 70 < 10 ? 1 : 0))).toBe(-1);
});

it('monté dans une autre voiture, le recul de la caméra part de sa vitesse, pas de celle de la dernière', () => {
  expect(rendu).toContain('sp = camVite = camAuto === driving ? suivreVite(camVite, vite, dt) : vite;');
  expect(rendu).toMatch(/\n    camAuto = driving;\n/); expect(rendu).toMatch(/\} else \{\n    camAuto = -1;\n/);
});
