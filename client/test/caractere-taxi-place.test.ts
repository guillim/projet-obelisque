// B1234 : sa voiture prise, le taxi qui râle la retrouve. Toute l'histoire avec les vrais pas du jeu (voitures garées, personnages,
// promeneurs) : elle est cognée, prise, emmenée ; on s'éloigne ; la place se regarnit ; on revient.
import { describe, expect, it, vi } from 'vitest';
const jeu = vi.hoisted(() => ({ mode: 'foot', driving: -1, chocs: 0 }));
vi.mock('../src/jeu/monde', async () => {
  const { makePeds } = await import('@shared/peds'), { makeCar } = await import('@shared/car'), { CAR_SLOTS } = await import('@shared/proto');
  const peds = makePeds(42);
  return { AI_N: 14, ai: Array.from({ length: 14 }, () => ({ gone: 1, st: { x: 0, y: 0 } })), cars: CAR_SLOTS.map(([x, y, h]) => ({ s: makeCar(x, y, h), px: x, py: y, ph: h, remote: false, touched: 0 })),
    carSrc: CAR_SLOTS.map(() => -1), fleetColors: [], fleetModels: [], DT: 1 / 60, TOUCH_MS: 1000, peds, pedSt: peds.map(p => p.st), pedGo: new Array(42).fill(null), PED_N: 42, pedVus: 42, shown: () => true,
    walker: { x: 0, y: 0, h: 0, vx: 0, vy: 0 }, meBody: { lg: { t: 0, dur: 0 } }, allCarStates: [], world: { props: [] }, vie: { vols: [] } };
});
vi.mock('../src/jeu/voiture', () => ({ get mode() { return jeu.mode; }, get driving() { return jeu.driving; } }));
vi.mock('../src/jeu/trottinette', () => ({ enTrott: () => false, maTrott: { genre: 0 } }));
vi.mock('../src/jeu/batte', () => ({ batteEnMain: () => false }));
vi.mock('../src/jeu/siege', () => ({ jeSuisAssis: () => false, monSiege: { siege: null } }));
vi.mock('../src/decor/noel', () => ({ enNoel: () => false }));
vi.mock('../src/decor/sol-garees', () => ({ ombreGaree: () => {} }));
vi.mock('../src/audio', () => ({ honk: () => {} }));
vi.mock('../src/cars', () => ({ TRAFFIC_COLORS: [0] }));
vi.mock('../src/net', () => ({ net: { online: false, carOwner: [] } }));
vi.mock('../src/zones/zones', () => ({ gareesOuvertes: () => null }));
vi.mock('../src/jeu/gp-etat', () => ({ enGp: () => false }));
vi.mock('../src/jeu/explosions', () => ({ chocsDe: () => 0, horsService: () => false, neuve: () => {}, prendDegats: () => {} }));
vi.mock('../src/jeu/etat', () => ({ nowMs: 0 }));
vi.mock('../src/jeu/reseau', () => ({ remotes: [] }));

import { BODY_R, knockPed, stepPeds } from '@shared/peds';
import { makeCar } from '@shared/car';
import { POSTES, RANGS, TAXI, TAXI_GAREE } from '@shared/comportements/caracteres/postes';
import { FLANE, GARDE } from '@shared/comportements/caracteres/taxi';
import { G, PHRASES } from '@shared/comportements/caracteres/textes';
import { makeProps, PARKED, staticGap, STATICS } from '@shared/world';
import { caracteres, degats } from '../src/jeu/caracteres';
import { pasCaracteres } from '../src/jeu/caracteres-pas';
import { adopter, placeDe, reservePour, stepGarees } from '../src/jeu/garees';
import { AI_N, cars, DT, pedGo, peds, walker } from '../src/jeu/monde';

// la table réduite aux six de la place : sans tour de places, le taxi garde son rang d'un bout à l'autre
caracteres.c.splice(6); Object.assign(caracteres, { tourne: false });
const T = POSTES[TAXI], AUTO = PARKED[TAXI_GAREE], props = makeProps(), c = caracteres.c[TAXI], p = peds[RANGS[TAXI]];
const ronds = STATICS.filter(s => s.tag === 'garee' && Math.hypot(s.x - AUTO.x, s.y - AUTO.y) < 1.5);
degats.de = i => (i === cars.length + AI_N + TAXI_GAREE ? jeu.chocs : 0);
const dit: number[] = [];
function pas(): void {
  pedGo.fill(null); stepGarees(jeu.driving); pasCaracteres(); stepPeds(peds, [{ x: walker.x, y: walker.y, fast: false }], DT, pedGo, props, 42);
  if (c.phrase >= 0 && c.tp === 0) dit.push(c.phrase);
}
const run = (s: number, chaque?: () => void) => { for (let n = Math.round(s / DT); n > 0; n--) { pas(); chaque?.(); } };
const va = (x: number, y: number) => { walker.x = x; walker.y = y; };
/** La distance de son corps à la carrosserie revenue : négative, elle est sur lui. */
const jour = () => Math.min(...ronds.map(r => staticGap(r, p.st.x, p.st.y))) - BODY_R;

describe('sa voiture prise, emmenée, puis revenue (B1234)', () => {
  it('elle revient hors de vue sans apparaître sur lui, il reprend son numéro et sa note', () => {
    expect(ronds).toHaveLength(3);
    // cognée : la note
    va(T.x, T.y + 4); run(9); jeu.chocs = 1; run(40); expect(c.note).toBe(1); expect(c.e).toBe(FLANE);
    // prise, et emmenée à l'autre bout
    const j = reservePour(-1); adopter(placeDe(TAXI_GAREE)!, TAXI_GAREE, j); jeu.mode = 'car'; jeu.driving = j; va(AUTO.x, AUTO.y); run(10);
    expect(AUTO.vide).toBe(true); expect(c.e).toBe(GARDE);
    for (let y = AUTO.y; y > 40; y -= 0.25) { Object.assign(cars[j].s, makeCar(AUTO.x - 12, y, -Math.PI / 2)); va(AUTO.x - 12, y); pas(); }
    // descendu, on s'en va à l'autre bout : la voiture abandonnée rentre
    jeu.mode = 'foot'; jeu.driving = -1; jeu.chocs = 0; va(20, -170);
    let auRetour = 9;
    run(120, () => { if (auRetour === 9 && !AUTO.vide) auRetour = jour(); });
    expect(AUTO.vide).toBe(false); expect(auRetour).toBeGreaterThan(0); expect(jour()).toBeGreaterThan(0);
    // on revient : le lumineux, et le choc suivant double la note
    va(T.x, T.y + 4); run(9); expect(c.e).toBe(FLANE); expect(c.rouge).toBe(true); expect(c.geste).not.toBe(G.GARDE_PLACE);
    jeu.chocs = 0.125; run(40); expect(c.note).toBe(2); expect(PHRASES[dit[dit.length - 1]].texte).toBe('Deux mille quatre.');
  });
  it('au sol dans la place, il la retient : elle ne revient pas sur un corps à terre', () => {
    const j = reservePour(-1); adopter(placeDe(TAXI_GAREE)!, TAXI_GAREE, j); jeu.driving = -1; va(20, -170);
    // la réserve reprise : seule la présence de quelqu'un retient la place
    Object.assign(cars[j].s, makeCar(0, -600, 0)); Object.assign(p.st, { x: AUTO.x, y: AUTO.y + 1.5, vx: 0, vy: 0 });
    knockPed(p, 0, 0.1); run(1); expect(p.down).toBeGreaterThan(0); expect(AUTO.vide).toBe(true);
    run(60); expect(AUTO.vide).toBe(false); expect(jour()).toBeGreaterThan(0);
  });
});
