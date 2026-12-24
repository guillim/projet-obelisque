// T56a (relecture) : l'escalade dans l'ordre du jeu (tickActor, stepEscalade, stepPied : pas.ts appelle les mêmes), verrou compris.
import { describe, expect, it } from 'vitest';
import { AUCUN, libreAuSol, makeGrimpe, PUSH_VOITURE, stepEscalade, stepPied, type Entour, type Grimpe, type Pied } from '../../shared/escalade';
import { makeBody, type Ped } from '../../shared/peds';
import { beginKick, tickActor } from '../../shared/actor';
import { makeWalker, DEFAULT_WALKER } from '../../shared/walker';
import { BALUSTRADES, makeProps, PARKED, PK, STONE_BLOCKS, type Prop } from '../../shared/world';
import { STAGE } from '../../shared/concert';
import { makeCar } from '../../shared/car';
import * as det from '../../shared/maths';

const DT = 1 / 60;
const vide = (o: Partial<Entour> = {}): Entour => ({ voitures: [], cars: [], props: [], gens: [], ...o });
const jeu: Pied = { conduit: false, gele: false, vol() {}, repousse() {}, percute() {} };
interface Essai { g: Grimpe; p: Ped; e: Entour; gestes: number[]; saut: number; zMax: number; t: number; debut: number }
const essai = (x: number, y: number, h: number, e = vide()): Essai => ({ g: makeGrimpe(), p: makeBody(makeWalker(x, y, h)), e, gestes: [], saut: 0, zMax: 0, t: 0, debut: -1 });
function pas(a: Essai, mx: number, my: number): void {
  const { p } = a, x = p.st.x, y = p.st.y, avant = a.g.mv;
  tickActor(p, DT);
  const grimpe = stepEscalade(a.g, p, mx, my, DEFAULT_WALKER, a.e, false, DT);
  stepPied(p, grimpe, mx, my, DEFAULT_WALKER, a.e.cars, a.e.props as Prop[], jeu, DT);
  a.t += DT;
  if (a.g.mv !== avant && a.g.mv !== AUCUN) { a.gestes.push(a.g.mv); if (a.debut < 0) a.debut = a.t; }
  a.saut = Math.max(a.saut, det.hypot(p.st.x - x, p.st.y - y)); a.zMax = Math.max(a.zMax, p.fly.alt);
}
const marche = (a: Essai, mx: number, my: number, s: number): Essai => { for (let i = 0; i < Math.round(s / DT); i++) pas(a, mx, my); return a; };
// pousse jusqu'à la fin du premier geste, puis lâche
function monte(a: Essai, mx: number, my: number, s: number): Essai {
  let fini = false;
  for (let i = 0; i < Math.round(s / DT); i++) { const avant = a.g.mv; pas(a, fini ? 0 : mx, fini ? 0 : my); if (avant !== AUCUN && a.g.mv === AUCUN) fini = true; }
  return a;
}
const bal = BALUSTRADES.map(([x, y, hw, hh]) => ({ x, y, hw, hh })).find(b => b.hh > 3 && b.hw < 1 && libreAuSol(b.x - 2, b.y, vide()) && libreAuSol(b.x + 2, b.y, vide()))!;
const auto = PARKED[0], nx = -det.sin(auto.h), ny = det.cos(auto.h), cote = libreAuSol(auto.x + nx * 2.4, auto.y + ny * 2.4, vide()) ? 1 : -1;
const versGaree = () => ({ a: essai(auto.x + nx * 2.4 * cote - det.cos(auto.h) * 0.6, auto.y + ny * 2.4 * cote - det.sin(auto.h) * 0.6, 0), mx: -nx * cote, my: -ny * cote });
const arretee = () => { const c = makeCar(40, 0, 0); return essai(40, -2.5, 0, vide({ voitures: [{ st: c, model: 0 }], cars: [c] })); };
const scene = () => essai(STAGE.x - STAGE.hw - 2, STAGE.y, 0);
const bloc = STONE_BLOCKS[0];

describe('dans l’ordre du jeu : on monte et on reste', () => {
  const tops: [string, () => Essai][] = [
    ['la scène', () => monte(scene(), 1, 0, 2.5)],
    ['un bloc de pierre', () => monte(essai(bloc[0], bloc[1] - 2, Math.PI / 2), 0, 1, 2)],
    ['le toit d’une voiture garée', () => { const v = versGaree(); return monte(v.a, v.mx, v.my, 3); }],
    ['le toit d’une voiture arrêtée', () => monte(arretee(), 0, 1, 3)],
  ];
  for (const [nom, joue] of tops) it(nom, () => {
    const a = joue();
    expect(a.gestes.length).toBeGreaterThan(0);
    expect(a.p.fly.alt).toBeGreaterThan(0.4);
    expect(a.saut).toBeLessThanOrEqual(0.2);
    const { x, y } = a.p.st, z = a.p.fly.alt;
    marche(a, 0, 0, 1);
    expect(a.p.fly.alt).toBe(z);
    expect(det.hypot(a.p.st.x - x, a.p.st.y - y)).toBeLessThan(0.05);
  });
});

describe('dans l’ordre du jeu : on passe par-dessus sans saut', () => {
  const props = makeProps();
  const vauban = props.findIndex(q => q.kind === PK.VAUBAN && libreAuSol(q.x - 2 * -det.sin(q.h), q.y - 2 * det.cos(q.h), vide({ props })) && libreAuSol(q.x + 2 * -det.sin(q.h), q.y + 2 * det.cos(q.h), vide({ props })));
  const cas: [string, () => Essai, (a: Essai) => number][] = [
    ['la ligne Heras', () => marche(essai(102.8, 90, 0), 1, 0, 1.6), a => a.p.st.x - 105],
    ['une balustrade', () => marche(essai(bal.x - 2, bal.y, 0), 1, 0, 1.2), a => a.p.st.x - (bal.x + bal.hw)],
    ['une barrière Vauban', () => { const q = props[vauban], ux = -det.sin(q.h), uy = det.cos(q.h); return marche(essai(q.x - 2 * ux, q.y - 2 * uy, 0, vide({ props })), ux, uy, 1.2); },
      a => { const q = props[vauban]; return (a.p.st.x - q.x) * -det.sin(q.h) + (a.p.st.y - q.y) * det.cos(q.h); }],
  ];
  for (const [nom, joue, passe] of cas) it(nom, () => {
    const a = joue();
    expect(a.gestes.length).toBe(1);
    expect(passe(a)).toBeGreaterThan(0);
    expect(a.p.fly.alt).toBe(0);
    expect(a.saut).toBeLessThanOrEqual(0.2);
  });
});

describe('pas de geste pendant un autre', () => {
  it('un coup de pied en cours n’est pas écrasé par la grimpe ; fini, on grimpe', () => {
    const a = marche(scene(), 1, 0, 0.3), p = a.p;
    expect(a.gestes).toEqual([]);
    beginKick(p, p.st.x + 1, p.st.y);
    let n = 0;
    while (p.lock > 0 && n++ < 120) pas(a, 1, 0);
    expect(a.gestes).toEqual([]);
    marche(a, 1, 0, 1.5);
    expect(a.gestes.length).toBeGreaterThan(0);
  });
});

describe('pas d’escalade par accident', () => {
  // instant où le corps touche (vitesse cassée), puis délai avant le geste
  function delai(a: Essai, mx: number, my: number): number {
    let contact = -1;
    for (let i = 0; i < 240 && a.debut < 0; i++) { const x = a.p.st.x, y = a.p.st.y; pas(a, mx, my); if (contact < 0 && i > 10 && det.hypot(a.p.st.x - x, a.p.st.y - y) < 2 * DT) contact = a.t; }
    return a.debut - (contact < 0 ? a.debut : contact);
  }
  it('courir vers une voiture et s’arrêter à la portière : rien ; il faut pousser 0,5 s au contact', () => {
    const a = arretee();
    while (a.p.st.y < -1.45) pas(a, 0, 1);
    marche(a, 0, 1, 0.25);
    marche(a, 0, 0, 0.5);
    expect(a.gestes).toEqual([]);
    const b = arretee();
    expect(delai(b, 0, 1)).toBeGreaterThanOrEqual(PUSH_VOITURE - 0.1);
    expect(b.gestes.length).toBeGreaterThan(0);
    const v = versGaree();
    expect(delai(v.a, v.mx, v.my)).toBeGreaterThanOrEqual(PUSH_VOITURE - 0.1);
    expect(v.a.gestes.length).toBeGreaterThan(0);
  });
  // vitesse du corps au départ du geste : nulle ou presque pour un obstacle qu'il faut toucher
  const vitesse = (a: Essai, mx: number, my: number) => { let v = 0; for (let i = 0; i < 240 && a.debut < 0; i++) { const x = a.p.st.x, y = a.p.st.y; const s = v; pas(a, mx, my); if (a.debut >= 0) return s; v = det.hypot(a.p.st.x - x, a.p.st.y - y) / DT; } return -1; };
  it('obstacle haut : seulement au contact ; moyen : en courant si on arrive presque droit (rien de bas sur la carte)', () => {
    expect(vitesse(essai(102.8, 90, 0), 1, 0)).toBeLessThan(2);
    expect(vitesse(essai(bal.x - 3, bal.y, 0), 1, 0)).toBeGreaterThan(4);
    const biais = det.cos(0.52), lat = det.sin(0.52);
    expect(vitesse(essai(bal.x - 3, bal.y - 1.6, 0), biais, lat)).toBeLessThan(5);
  });
});

describe('interrompu : aucun bond', () => {
  it('coup reçu debout sur la scène, au milieu : il titube là-haut, sans bond (B247)', () => {
    const a = monte(scene(), 1, 0, 2.5);
    marche(a, 1, 0, 0.6);
    const z = a.p.fly.alt;
    expect(z).toBeGreaterThan(1);
    a.saut = 0; a.p.stag = 0.6;
    marche(a, 0, 0, 1.5);
    expect(a.saut).toBeLessThanOrEqual(0.2);
    expect([a.p.fly.alt, a.p.z, a.g.sortie]).toEqual([z, 0, false]);
  });
  it('en plein geste vers la scène : il lâche, au sol en moins de 1,5 s, 0,2 m par pas au plus', () => {
    const a = scene();
    for (let i = 0; i < 200 && !(a.g.mv !== AUCUN && a.g.t > 0.7); i++) pas(a, 1, 0);
    expect(a.g.mv).not.toBe(AUCUN);
    a.saut = 0; a.p.stag = 0.6;
    marche(a, 0, 0, 1.5);
    expect(a.saut).toBeLessThanOrEqual(0.2);
    expect([a.p.fly.alt, a.p.z, a.g.sortie]).toEqual([0, 0, false]);
    expect(libreAuSol(a.p.st.x, a.p.st.y, a.e)).toBe(true);
  });
});

describe('redescendre d’un capot', () => {
  it('monté par l’avant, on redescend dans les 32 directions en 6 s', () => {
    const restes: number[] = [];
    for (let k = 0; k < 32; k++) {
      const c = makeCar(40, 0, 0), e = vide({ voitures: [{ st: c, model: 0 }], cars: [c] });
      const a = monte(essai(44.5, 0, Math.PI, e), -1, 0, 3);
      expect(a.p.fly.alt).toBeGreaterThan(0.8);
      const x = det.cos(k * Math.PI / 16), y = det.sin(k * Math.PI / 16);
      let sol = false;
      for (let i = 0; i < 360 && !sol; i++) { pas(a, x, y); sol = a.p.fly.alt === 0 && a.g.mv === AUCUN; }
      if (!sol) restes.push(k);
      else expect(a.saut).toBeLessThanOrEqual(0.2);
    }
    expect(restes).toEqual([]);
  });
});
