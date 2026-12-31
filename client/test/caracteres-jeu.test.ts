// La colle des personnages à caractère (T856a) : ce que jeu/caracteres-pas.ts passe à leur conduite (joueur, véhicule, chocs, émoticône,
// klaxon, caméra), le silence autour de qui parle, et rien pendant le monde de Noël. Les vrais promeneurs, sans rendu.
import { beforeEach, describe, expect, it, vi } from 'vitest';
const jeu = vi.hoisted(() => ({ mode: 'foot', driving: 0, noel: false, trott: false, genre: 0, batte: false, assis: false }));
vi.mock('../src/jeu/monde', async () => {
  const { makePeds } = await import('@shared/peds'), { makeCar } = await import('@shared/car'), { CAR_SLOTS } = await import('@shared/proto');
  return { AI_N: 14, cars: CAR_SLOTS.map(([x, y, h]) => ({ s: makeCar(x, y, h) })), DT: 1 / 60,
    pedGo: new Array(42).fill(null), peds: makePeds(42), pedVus: 42, walker: { x: 0, y: 0, h: 0, vx: 0, vy: 0 }, meBody: { lg: { t: 0, dur: 0 } }, allCarStates: [], world: { props: [] }, vie: { vols: [] } };
});
vi.mock('../src/jeu/voiture', () => ({ get mode() { return jeu.mode; }, get driving() { return jeu.driving; } }));
vi.mock('../src/jeu/trottinette', () => ({ enTrott: () => jeu.trott, maTrott: { get genre() { return jeu.genre; } } }));
vi.mock('../src/jeu/batte', () => ({ batteEnMain: () => jeu.batte }));
vi.mock('../src/jeu/siege', () => ({ jeSuisAssis: () => jeu.assis, monSiege: { siege: { x: 1, y: 2, h: 0, z: 0.46, dx: 1, dy: 3 } } }));
vi.mock('../src/decor/noel', () => ({ enNoel: () => jeu.noel }));
const klaxons = vi.hoisted(() => [] as number[]);
vi.mock('../src/audio', () => ({ honk: (volume: number) => { klaxons.push(volume); } }));

import { partie } from '@shared/comportements/caracteres/boulistes';
import { solDe } from '@shared/comportements/caracteres/sol';
import { E_HELLO } from '@shared/emote';
import { CONDUITES } from '@shared/comportements/caracteres/registre';
import { type Conduite, type Entree, V_COURSE, V_MOTO, V_PIED, V_TROTT, V_VOITURE } from '@shared/comportements/caracteres/etat';
import { type Poste, POSTES, RANGS, SERVEUR, TAXI, TAXI_GAREE } from '@shared/comportements/caracteres/postes';
import { F1_SLOT, MOTO_SLOT } from '@shared/proto';
import { PARKED } from '@shared/world';
import { PerspectiveCamera } from 'three';
import { caracteres, degats, deZone, entree, noteCamera, noteCoupe, noteEmote, noteKlaxon, silence, sortie } from '../src/jeu/caracteres';
import { pasCaracteres } from '../src/jeu/caracteres-pas';
import { AI_N, cars, pedGo, vie, walker } from '../src/jeu/monde';

/** Ce que le taxi a reçu au dernier pas : sa conduite est remplacée par une oreille. */
let recu: Entree | null = null;
const oreille: Conduite = (_s, _c, _p, e) => { recu = { ...e }; };
(CONDUITES as Conduite[])[TAXI] = oreille;
const T = POSTES[TAXI], W = POSTES[SERVEUR];
const pas = () => { recu = null; pasCaracteres(); return recu as Entree | null; };
beforeEach(() => { Object.assign(jeu, { mode: 'foot', driving: 0, noel: false, trott: false }); Object.assign(walker, { x: T.x, y: T.y - 8, h: 1, vx: 3, vy: 4 }); degats.de = () => 0; });

describe('ce que le jeu leur passe', () => {
  it('le joueur qui marche sur le cochonnet le pousse', () => {
    const q = partie(caracteres); Object.assign(walker, { x: q.x, y: q.y - 8, vx: 0, vy: 0 }); pas(); const x = q.x, y = q.y;
    Object.assign(walker, { x: x - 0.2, y, vx: 1.5, vy: 0 }); pas(); pas();
    expect(q.x).toBeGreaterThan(x);
  });
  it('à pied, en trottinette, et dans chaque sorte de voiture', () => {
    expect(pas()).toMatchObject({ x: T.x, y: T.y - 8, h: 1, v: 5, vehicule: V_PIED, voiture: -1, chocs: 0 });
    jeu.trott = true; expect(pas()!.vehicule).toBe(V_TROTT); jeu.trott = false;
    jeu.mode = 'car'; degats.de = i => (i === jeu.driving ? 4 : 0);
    for (const [k, sorte] of [[0, V_VOITURE], [F1_SLOT, V_COURSE], [MOTO_SLOT, V_MOTO]]) {
      jeu.driving = k; Object.assign(cars[k].s, { x: T.x + 1, y: T.y - 9, vx: 0, vy: -2 });
      expect(pas()).toMatchObject({ x: T.x + 1, y: T.y - 9, v: 2, vehicule: sorte, voiture: k, chocs: 4 });
    }
  });
  it('le siège, la batte, la course, le vélo, le sol et les volées (T865)', () => {
    walker.vx = walker.vy = 0; const rien = pas()!; expect([rien.siege, rien.batte, rien.court, rien.cycle]).toEqual([null, false, false, false]);
    Object.assign(walker, { x: T.x, y: T.y - 6, vx: 6, vy: 0 }); jeu.batte = true; jeu.assis = true;
    const a = pas()!; expect([a.batte, a.court, a.cycle, a.sol]).toEqual([true, true, false, solDe(T.x, T.y - 6)]); expect(a.siege).toMatchObject({ dx: 1, dy: 3 }); expect(a.vols).toBe(vie.vols);
    jeu.batte = jeu.assis = false; jeu.trott = true; jeu.genre = 1;
    const v = pas()!; expect([v.court, v.cycle]).toEqual([false, true]); jeu.genre = 0; expect(pas()!.cycle).toBe(false); jeu.trott = false; walker.vx = 0;
  });
  it('les chocs de la voiture garée du taxi, et son absence', () => {
    degats.de = i => (i === cars.length + AI_N + TAXI_GAREE ? 2 : 0); expect(pas()).toMatchObject({ taxiChocs: 2, chocs: 0, taxiLa: true });
    const v = PARKED[TAXI_GAREE] as { vide?: boolean }; v.vide = true; try { expect(pas()!.taxiLa).toBe(false); } finally { delete v.vide; }
  });
  it('une émoticône et un coup de klaxon sont vus un pas, puis oubliés', () => {
    noteEmote(E_HELLO); noteKlaxon(); noteKlaxon(); expect(pas()).toMatchObject({ emote: E_HELLO, klaxon: 2 }); expect(pas()).toMatchObject({ emote: -1, klaxon: 0 });
  });
  it('la caméra : où elle est, et où elle regarde', () => {
    const camera = new PerspectiveCamera(); camera.position.set(10, 5, -20); camera.lookAt(10, 5, -120); camera.updateMatrixWorld(); noteCamera(camera.matrixWorld.elements);
    const e = pas()!; expect(e.cx).toBeCloseTo(10); expect(e.cy).toBeCloseTo(20); expect(e.cdx).toBeCloseTo(0); expect(e.cdy).toBeCloseTo(1);
    camera.lookAt(110, 5, -20); camera.updateMatrixWorld(); noteCamera(camera.matrixWorld.elements); expect(pas()!.cdx).toBeCloseTo(1);
  });
  it('chaque place a sa consigne, celles des autres promeneurs ne sont pas touchées', () => {
    pedGo.fill(null); pas(); expect(pedGo.map((g, i) => (g ? i : -1)).filter(i => i >= 0)).toEqual(RANGS.filter((_, k) => POSTES[k].lieu === undefined).sort((a, b) => a - b));
  });
});
describe('dans le jeu', () => {
  it('chaque coup de klaxon du taxi sonne une fois, à sa voiture, moins fort de loin, plus du tout à 40 m', () => {
    const a = PARKED[TAXI_GAREE], t = caracteres.c[TAXI], v: number[] = [];
    for (const d of [4, 20, 60]) { walker.x = a.x; walker.y = a.y + d; klaxons.length = 0; t.klaxons++; pas(); pas(); expect(klaxons.length).toBe(1); v.push(klaxons[0]); }
    expect(v[0]).toBeGreaterThan(v[1]); expect(v[1]).toBeGreaterThan(0); expect(v[2]).toBe(0);
  });
  it('on se tait autour de qui parle, à 10 m, et seulement pendant qu\'il parle', () => {
    expect(silence(W.x + 2, W.y)).toBe(false); caracteres.parleur = SERVEUR;
    expect(silence(W.x + 2, W.y)).toBe(true); expect(silence(W.x + 11, W.y)).toBe(false); caracteres.parleur = -1;
  });
  it('monde de Noël : rien ne tourne, et ce qu\'on y a fait n\'est pas compté au retour', () => {
    jeu.noel = true; const t = caracteres.t; noteEmote(E_HELLO); expect(pas()).toBe(null); expect(caracteres.t).toBe(t); caracteres.parleur = SERVEUR; expect(silence(W.x, W.y)).toBe(false); caracteres.parleur = -1;
    jeu.noel = false; expect(entree.emote).toBe(-1); expect(pas()!.emote).toBe(-1);
  });
  it('T856c : l\'image coupée est dite une fois, et au retour de Noël ; un personnage d\'une zone sort de terre et ne la retient pas', () => {
    expect(pas()!.coupe).toBe(false); noteCoupe(); expect(pas()!.coupe).toBe(true); expect(pas()!.coupe).toBe(false);
    jeu.noel = true; pas(); jeu.noel = false; expect(pas()!.coupe).toBe(true); expect(pas()!.coupe).toBe(false);
    const c = caracteres.c[SERVEUR] as { poste: Poste; rang: number; paru: number }, q = c.poste; expect(deZone(c.rang)).toBe(false); c.poste = { ...q, lieu: 'royale' }; c.paru = 0.25;
    try { expect([deZone(c.rang), deZone(0), deZone(RANGS[TAXI])]).toEqual([true, false, false]); expect([sortie(c.rang), sortie(0), sortie(RANGS[TAXI])]).toEqual([0.25, 1, 1]); } finally { c.poste = q; c.paru = 1; }
  });
});
