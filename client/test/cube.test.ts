// T64d — le cube arc-en-ciel : place, solides, escalade dans l'ordre du jeu (tickActor, stepEscalade, stepPied), horloge et lumière.
import { afterEach, describe, expect, it } from 'vitest';
import { AUCUN, DESCENDRE, GRIMPER, libreAuSol, makeGrimpe, stepEscalade, stepPied, type Entour, type Grimpe, type Pied } from '../../shared/escalade';
import { makeBody, type Ped } from '../../shared/peds';
import { tickActor } from '../../shared/actor';
import { DEFAULT_WALKER, makeWalker, stepWalker, WALKER_R } from '../../shared/walker';
import { BALLOON_SPOTS, LANES, makeProps, PARKED, SOLIDS, STATICS, surfaceAt, type Prop } from '../../shared/world';
import { CAR_SPAWNS, COINS } from '../../shared/proto';
import { BOUCLES, cerclesFestival, longueurBoucle, surBoucle } from '../../shared/festival';
import { CABINES, devantPorte, SECRETE } from '../../shared/passage';
import { makeCrowd, specX, specY, STAGE } from '../../shared/concert';
import { addAmbient } from '../../shared/ambiance';
import { slot } from '../../shared/comportements/file-places';
import { flightFloor } from '../../shared/balloon';
import { DEFAULT_CAR, makeCar, stepCar } from '../../shared/car';
import { VUES } from '../src/jeu/banc-parcours';
import * as det from '../../shared/maths';
import { boitesCube, cacheParCube, vueCube, ESC_FOND, ESCALIER, marcheAllumee, type Boite, CHUTE, coup, CUBE, CUBE_DEMI, CUBE_H, cubePose, CYCLE, eclat, energie, hauteurCube, horsCube, instant, lumiereCube, MONTEE, niveauTechno, onde, PAUSE, PORTEE_CUBE, poserCube, sectionDe, sousLAutre, teinte, type Instant, type Onde } from '../../shared/cube';
import { BAR } from '../../shared/concert';
import { foot } from '../src/tuning';

const DT = 1 / 60, C = CUBE.c;
const vide = (o: Partial<Entour> = {}): Entour => ({ voitures: [], cars: [], props: [], gens: [], ...o });
const jeu: Pied = { conduit: false, gele: false, vol() {}, repousse() {}, percute() {} };
interface Essai { g: Grimpe; p: Ped; e: Entour; gestes: number[]; t: number; dedans: number; gene: boolean }
const essai = (x: number, y: number, h = 0, e = vide()): Essai => ({ g: makeGrimpe(), p: makeBody(makeWalker(x, y, h)), e, gestes: [], t: 0, dedans: 0, gene: false });
// Le pas du jeu ; `dedans` retient la plus grande hauteur de cellule au-dessus des pieds d'un corps dont le centre est dans le cube
function pas(a: Essai, mx: number, my: number, boites?: readonly Boite[]): void {
  const { p } = a, avant = a.g.mv;
  tickActor(p, DT);
  const grimpe = stepEscalade(a.g, p, mx, my, DEFAULT_WALKER, a.e, a.gene, DT);
  stepPied(p, grimpe, mx, my, DEFAULT_WALKER, a.e.cars, a.e.props as Prop[], jeu, DT);
  a.t += DT;
  if (a.g.mv !== avant && a.g.mv !== AUCUN) a.gestes.push(a.g.mv);
  // pendant un geste le corps franchit l'arête (limite connue de T56c) : on juge debout, en marche ou en chute
  if (a.g.mv === AUCUN) a.dedans = Math.max(a.dedans, hauteurCube(p.st.x, p.st.y, 0, boites) - Math.max(p.fly.alt, p.z));
}
const pieds = (a: Essai) => a.p.fly.alt + a.p.z;
function jusqua(a: Essai, mx: number, my: number, z: number, s = 6): boolean {
  for (let i = 0; i < Math.round(s / DT); i++) { pas(a, mx, my); if (a.g.mv === AUCUN && Math.abs(a.p.fly.alt - z) < 1e-6) return true; }
  return false;
}
// L'escalier : toute la face sud. Départ au sol à 1,5 m devant, à u m du milieu ; on pousse vers le nord, marche après marche
const SUD = CUBE.y - CUBE_DEMI, M = ESCALIER.marches;
const depart = (u = 0.6, e = vide()) => essai(CUBE.x + u, SUD - 1.5, Math.PI / 2, e);
function monter(jusque = M + 1, u = 0.6): Essai {
  const a = depart(u);
  for (let m = 1; m <= jusque; m++) if (!jusqua(a, 0, 1, m * C)) break;
  return a;
}
const temoin = boitesCube(false);
afterEach(() => { poserCube(false); poserCube(false, temoin); });
describe('cube : la place', () => {
  const props = makeProps(), foule = addAmbient(makeCrowd(), props);
  const vers = (x: number, y: number, r = 0) => det.hypot(Math.max(0, Math.abs(x - CUBE.x) - CUBE_DEMI), Math.max(0, Math.abs(y - CUBE.y) - CUBE_DEMI)) - r;
  it('8 m de côté, sur la demi-place pavée, de nuit seulement', () => {
    expect(CUBE_H).toBeCloseTo(8, 6);
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]]) expect(surfaceAt(CUBE.x + a * (CUBE_DEMI + 2), CUBE.y + b * (CUBE_DEMI + 2))).toBe('plaza');
    expect(cubePose()).toBe(false);
    expect(STATICS.some(s => s.tag === 'cube')).toBe(false);
  });
  it('dégagé du décor, du mobilier, des voitures, des pièces, des ballons, des voies et des autres pièces du festival', () => {
    const mini = (l: number[]) => Math.min(...l);
    const d = {
      decor: mini(STATICS.map(s => vers(s.x, s.y, s.kind === 'circle' ? s.r : det.hypot(s.hw, s.hh)))),
      mobilier: mini(props.map(p => vers(p.x, p.y, Math.max(p.r, p.l)))),
      garees: mini(PARKED.map(p => vers(p.x, p.y, 2.3))), departs: mini(CAR_SPAWNS.map(([x, y]) => vers(x, y, 2.3))),
      pieces: mini(COINS.map(([x, y]) => vers(x, y))), ballons: mini(BALLOON_SPOTS.map(([x, y]) => vers(x, y))),
      voies: mini(LANES.flatMap(l => Array.from({ length: l.n }, (_, i) => vers(l.x[i], l.y[i])))),
      festival: mini(cerclesFestival().map(c => vers(c.x, c.y, c.r))),
      velos: mini(BOUCLES.flatMap((_, b) => Array.from({ length: Math.ceil(longueurBoucle(b) * 4) }, (_, i) => { const q = surBoucle(b, i / 4); return vers(q.x, q.y); }))),
      scene: vers(STAGE.x, STAGE.y, det.hypot(STAGE.hw, STAGE.hh)),
      file: mini(Array.from({ length: 4 }, (_, k) => { const q = slot(k, { x: 0, y: 0 }); return vers(q.x, q.y); })),
      banc: mini(VUES.map(v => { const q = v.pose(2.5); return vers(q.x, q.y); })),
    };
    console.log('cube, dégagements (m) :', JSON.stringify(Object.fromEntries(Object.entries(d).map(([k, v]) => [k, +v.toFixed(2)]))));
    expect(d.decor).toBeGreaterThan(5); expect(d.mobilier).toBeGreaterThan(5); expect(d.garees).toBeGreaterThan(5); expect(d.departs).toBeGreaterThan(5);
    expect(d.pieces).toBeGreaterThan(4); expect(d.ballons).toBeGreaterThan(8); expect(d.voies).toBeGreaterThan(12); expect(d.festival).toBeGreaterThan(8);
    expect(d.velos).toBeGreaterThan(3.5); expect(d.scene).toBeGreaterThan(25); expect(d.file).toBeGreaterThan(3.5); expect(d.banc).toBeGreaterThan(8);
  });
  it('vu depuis la porte des cabines : à moins de 70 m, la scène du concert n\'est pas sur la ligne de vue', () => {
    const p = devantPorte(CABINES[SECRETE], 0.66), d = det.hypot(CUBE.x - p.x, CUBE.y - p.y);
    expect(d).toBeLessThan(70); expect(d).toBeGreaterThan(40);
    // le milieu du cube, à 5 m de haut, vu de la caméra à pied : la ligne passe à côté du plateau et de son portique
    for (let k = 0; k <= 1; k += 0.01) { const x = p.x + (CUBE.x - p.x) * k, y = p.y + (CUBE.y - p.y) * k; expect(Math.abs(x - STAGE.x) < STAGE.hw + 0.5 && Math.abs(y - STAGE.y) < STAGE.hh + 0.5).toBe(false); }
  });
  it('personne de la foule d\'ambiance n\'y est posté ni n\'y passe', () => {
    const a = foule.amb; let pres = 1e9;
    for (let i = 0; i < foule.n; i++) {
      pres = Math.min(pres, vers(specX(foule, i), specY(foule, i)));
      if (a.kind[i]) for (let s = 0; s <= a.len[i]; s += 0.25) pres = Math.min(pres, vers(a.ax[i] + a.ux[i] * s, a.ay[i] + a.uy[i] * s));
    }
    console.log('cube, foule d\'ambiance la plus proche (m) :', pres.toFixed(2));
    expect(pres).toBeGreaterThan(1.5);
  });
});

describe('cube : solide de nuit, parti de jour', () => {
  it('posé puis retiré deux fois : les solides reviennent au compte du jour, on retraverse la place', () => {
    const n0 = STATICS.length, s0 = SOLIDS.length;
    for (let tour = 0; tour < 2; tour++) {
      poserCube(true); poserCube(true);
      expect(STATICS.length).toBe(n0 + boitesCube().length); expect(SOLIDS.length).toBe(s0 + 1); expect(cubePose()).toBe(true);
      // de nuit : un marcheur lancé vers le centre s'arrête à la face
      const w = makeWalker(CUBE.x - CUBE_DEMI - 3, CUBE.y + 0.3, 0);
      for (let i = 0; i < 240; i++) stepWalker(w, 1, 0, DEFAULT_WALKER, [], DT);
      expect(w.x).toBeLessThan(CUBE.x - CUBE_DEMI - WALKER_R + 0.02); expect(w.x).toBeGreaterThan(CUBE.x - CUBE_DEMI - WALKER_R - 0.1);
      expect(flightFloor(CUBE.x, CUBE.y, 10)).toBe(CUBE_H);
      // l'escalade le voit aussi (ses listes se refont quand STATICS change)
      const a = depart(); expect(jusqua(a, 0, 1, C)).toBe(true);
      poserCube(false); poserCube(false);
      expect(STATICS.length).toBe(n0); expect(SOLIDS.length).toBe(s0); expect(cubePose()).toBe(false);
      const j = makeWalker(CUBE.x - CUBE_DEMI - 3, CUBE.y + 0.3, 0);
      for (let i = 0; i < 240; i++) stepWalker(j, 1, 0, DEFAULT_WALKER, [], DT);
      expect(j.x).toBeGreaterThan(CUBE.x + CUBE_DEMI);
      expect(flightFloor(CUBE.x, CUBE.y, 10)).toBe(0);
      const b = depart(); expect(jusqua(b, 0, 1, C, 2)).toBe(false); expect(b.gestes.length).toBe(0);
    }
  });
  it('qui se trouvait là quand le cube apparaît ressort par la face la plus proche, sur une place libre', () => {
    const o = { x: 0, y: 0 };
    expect(horsCube(CUBE.x + CUBE_DEMI + 0.5, CUBE.y, WALKER_R, o)).toBe(false);
    poserCube(true);
    for (let u = -CUBE_DEMI - 0.4; u <= CUBE_DEMI + 0.4; u += 0.37) for (let v = -CUBE_DEMI - 0.4; v <= CUBE_DEMI + 0.4; v += 0.41) {
      const x = CUBE.x + u, y = CUBE.y + v;
      if (!horsCube(x, y, WALKER_R, o)) { expect(libreAuSol(x, y, vide())).toBe(true); continue; }
      expect(libreAuSol(o.x, o.y, vide())).toBe(true);
      expect(det.hypot(o.x - x, o.y - y)).toBeLessThanOrEqual(CUBE_DEMI + WALKER_R + 1e-9);
    }
  });
  it('une voiture lancée contre chaque face n\'y entre pas', () => {
    poserCube(true);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const c = makeCar(CUBE.x - dx * (CUBE_DEMI + 9), CUBE.y - dy * (CUBE_DEMI + 9) + 0.7 * dx, det.atan2(dy, dx));
      for (let i = 0; i < 300; i++) { stepCar(c, { steer: 0, throttle: 1, brake: 0, handbrake: false }, DEFAULT_CAR, DT); expect(hauteurCube(c.x, c.y)).toBe(0); }
      expect(det.hypot(c.x - CUBE.x, c.y - CUBE.y)).toBeLessThan(CUBE_DEMI + 6);
    }
  });
});

describe('cube : on monte au sommet en poussant le stick', () => {
  it('par la face sud : quatre marches puis le sommet, jamais dans une cellule, 3 m de plat devant soi en arrivant', () => {
    poserCube(true);
    const a = monter();
    console.log(`cube, escalier : sommet en ${a.t.toFixed(2)} s, gestes ${a.gestes.join(',')}, ${(CUBE.y + CUBE_DEMI - a.p.st.y).toFixed(2)} m de plat devant`);
    expect(a.p.fly.alt).toBeCloseTo(CUBE_H, 6);
    expect(a.gestes).toEqual([GRIMPER, GRIMPER, GRIMPER, GRIMPER, GRIMPER]);
    expect(a.t).toBeLessThan(12);
    expect(a.dedans).toBeLessThanOrEqual(0.05);
    expect(CUBE.y + CUBE_DEMI - a.p.st.y).toBeGreaterThanOrEqual(3);
    // là-haut : on tient, on marche jusqu'au milieu du plat, on y reste
    for (let i = 0; i < 90; i++) pas(a, 0.7 * Math.sign(CUBE.x - a.p.st.x), 0.7 * Math.sign(CUBE.y + ESC_FOND / 2 - a.p.st.y));
    for (let i = 0; i < 60; i++) pas(a, 0, 0);
    expect(a.p.fly.alt).toBeCloseTo(CUBE_H, 6); expect(hauteurCube(a.p.st.x, a.p.st.y)).toBeCloseTo(CUBE_H, 6);
  });
  it('témoin : sans les marches, la même poussée ne fait monter personne', () => {
    poserCube(true, temoin);
    const a = depart();
    for (let i = 0; i < 750; i++) pas(a, 0, 1, temoin);
    expect(a.p.fly.alt).toBe(0); expect(a.gestes.length).toBe(0); expect(a.dedans).toBeLessThanOrEqual(0);
  });
  it('à la marche aussi (stick à 0,7), et sur toute la largeur de la face ; les trois autres faces ne se montent pas', () => {
    poserCube(true);
    for (const u of [-3.5, -2, 0, 2, 3.5]) { const a = depart(u); for (let m = 1; m <= M + 1; m++) expect(jusqua(a, 0, 0.7, m * C), `u ${u}, marche ${m}`).toBe(true); expect(a.dedans).toBeLessThanOrEqual(0.05); }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, -1]]) {
      const b = essai(CUBE.x - dx * (CUBE_DEMI + 1.5), CUBE.y + 1.3 - dy * (CUBE_DEMI + 1.5));
      for (let i = 0; i < 180; i++) pas(b, dx, dy);
      expect(b.p.fly.alt).toBe(0); expect(b.gestes.length).toBe(0);
    }
    // par le flanc : la première marche (1,6 m) se prend, la deuxième (3,2 m depuis le sol) non
    const c = essai(CUBE.x + CUBE_DEMI + 1.5, SUD + 0.4); expect(jusqua(c, -1, 0, C)).toBe(true);
    const d = essai(CUBE.x + CUBE_DEMI + 1.5, SUD + 1.2); for (let i = 0; i < 180; i++) pas(d, -1, 0);
    expect(d.p.fly.alt).toBe(0); expect(d.gestes.length).toBe(0);
  });
});

describe('cube : jamais dans une cellule', () => {
  it('abordé de 16 directions, à la marche et en courant, tout autour : le corps reste dehors ou sur un dessus', () => {
    poserCube(true);
    let essais = 0, montes = 0;
    for (const v of [0.7, 1]) for (let k = 0; k < 16; k++) for (const dec of [-3.3, -1.7, -0.2, 0.9, 2.5, 3.9]) {
      const an = k * Math.PI / 8, dx = det.cos(an), dy = det.sin(an), px = -dy * dec, py = dx * dec;
      const a = essai(CUBE.x - dx * 9 + px, CUBE.y - dy * 9 + py, an);
      for (let i = 0; i < 300; i++) pas(a, dx * v, dy * v);
      essais++; if (a.p.fly.alt > 0) montes++;
      expect(a.dedans, `direction ${k}, décalage ${dec}, stick ${v}`).toBeLessThanOrEqual(0.05);
      // debout au sol contre une face, ou sur un dessus du cube
      if (a.g.mv === AUCUN) expect(Math.abs(a.p.fly.alt - hauteurCube(a.p.st.x, a.p.st.y))).toBeLessThan(1e-6);
    }
    console.log(`cube, approches : ${essais} essais, ${montes} finissent sur le cube`);
    expect(montes).toBeGreaterThan(0); expect(montes).toBeLessThan(essais / 2);
  });
  it('deux corps sur la même marche : le second arrive à côté du premier, jamais sur lui', () => {
    poserCube(true);
    const premier = monter(1), b = depart(0.8, vide({ gens: [premier.p.st] }));
    expect(jusqua(b, 0, 1, C)).toBe(true);
    expect(premier.p.fly.alt).toBeCloseTo(C, 6);
    expect(det.hypot(b.p.st.x - premier.p.st.x, b.p.st.y - premier.p.st.y)).toBeGreaterThanOrEqual(0.75);
    expect(b.dedans).toBeLessThanOrEqual(0.05);
    // témoin : seul, il serait arrivé droit devant lui, à moins de 0,75 m de la place du premier
    const seul = depart(0.8); expect(jusqua(seul, 0, 1, C)).toBe(true);
    expect(det.hypot(seul.p.st.x - premier.p.st.x, seul.p.st.y - premier.p.st.y)).toBeLessThan(0.75);
  });
});

describe('cube : redescendre', () => {
  // les grands vides : du sommet par le nord, l'est et l'ouest ; des marches 2 à 4 par le flanc (3,2 m et plus)
  const VIDES: { nom: string; m: number; u: number; mx: number; my: number }[] = [
    { nom: 'sommet, nord', m: M + 1, u: 0.6, mx: 0, my: 1 }, { nom: 'sommet, est', m: M + 1, u: 3, mx: 1, my: 0 }, { nom: 'sommet, ouest', m: M + 1, u: -3, mx: -1, my: 0 },
    { nom: 'marche 2, est', m: 2, u: 3, mx: 1, my: 0 }, { nom: 'marche 3, ouest', m: 3, u: -3, mx: -1, my: 0 }, { nom: 'marche 4, est', m: 4, u: 3, mx: 1, my: 0 },
  ];
  it('tenir le stick ne fait jamais tomber d\'un grand vide : 20 s contre chaque bord, du sommet et des marches', () => {
    poserCube(true);
    for (const v of VIDES) {
      const a = monter(v.m, v.u);
      for (let i = 0; i < 1200; i++) { pas(a, v.mx, v.my); expect(a.g.mv, v.nom).toBe(AUCUN); }
      expect(a.p.fly.alt, v.nom).toBeCloseTo(v.m * C, 6);
      // il est bien au bord : le vide est à moins de 0,15 m devant lui
      expect(hauteurCube(a.p.st.x + v.mx * 0.15, a.p.st.y + v.my * 0.15), v.nom).toBe(0);
    }
  });
  it('une poussée neuve au bord (stick relâché, puis poussé) : on saute, on arrive au sol hors de tout solide, en titubant', () => {
    poserCube(true);
    for (const v of VIDES) {
      const a = monter(v.m, v.u);
      for (let i = 0; i < 300; i++) pas(a, v.mx, v.my);
      for (let i = 0; i < 6; i++) pas(a, 0, 0);
      let n = 0; while (n < 60 && a.g.mv === AUCUN) { pas(a, v.mx, v.my); n++; }
      expect(a.g.mv, v.nom).toBe(DESCENDRE); expect(n * DT).toBeLessThan(0.3);
      let titube = false;
      for (let i = 0; i < 500; i++) { pas(a, 0, 0); titube ||= a.p.stag > 0; }
      expect(pieds(a), v.nom).toBe(0); expect(libreAuSol(a.p.st.x, a.p.st.y, a.e)).toBe(true); expect(titube).toBe(true);
      expect(a.dedans).toBeLessThanOrEqual(0.05); expect(hauteurCube(a.p.st.x, a.p.st.y, WALKER_R - 0.02)).toBe(0);
    }
  });
  it('témoins : relâché au milieu du sommet puis poussé jusqu\'au bord, on ne saute pas ; un petit vide (1,6 m) se descend en tenant', () => {
    poserCube(true);
    const a = monter();
    for (let i = 0; i < 6; i++) pas(a, 0, 0);
    for (let i = 0; i < 600; i++) { pas(a, 0, 1); expect(a.g.mv).toBe(AUCUN); }
    expect(a.p.fly.alt).toBeCloseTo(CUBE_H, 6); expect(a.p.st.y).toBeGreaterThan(CUBE.y + CUBE_DEMI - 0.2);
    // de la première marche par le flanc : 1,6 m, la règle d'avant
    const b = monter(1, 3); let n = 0; while (n < 300 && b.g.mv === AUCUN) { pas(b, 1, 0); n++; }
    expect(b.g.mv).toBe(DESCENDRE);
    for (let i = 0; i < 200; i++) pas(b, 0, 0);
    expect(pieds(b)).toBe(0); expect(b.p.stag).toBe(0);
  });
  it('du sommet, en tenant le stick vers l\'escalier : on le redescend marche par marche jusqu\'au sol', () => {
    poserCube(true);
    const a = monter(), t0 = a.t; let bas = CUBE_H;
    for (let i = 0; i < 900 && !(pieds(a) === 0 && a.g.mv === AUCUN); i++) { pas(a, 0, -1); if (a.g.mv === AUCUN) { expect(bas - a.p.fly.alt).toBeLessThanOrEqual(C + 1e-6); bas = a.p.fly.alt; } }
    console.log(`cube, descente par l'escalier en tenant le stick : au sol en ${(a.t - t0).toFixed(2)} s, gestes ${a.gestes.slice(M + 1).join(',')}`);
    expect(pieds(a)).toBe(0); expect(a.gestes.slice(M + 1)).toEqual([DESCENDRE, DESCENDRE, DESCENDRE, DESCENDRE, DESCENDRE]);
    expect(a.p.stag).toBe(0); expect(a.dedans).toBeLessThanOrEqual(0.05); expect(libreAuSol(a.p.st.x, a.p.st.y, a.e)).toBe(true);
  });
  it('interrompu au sommet (câlin, séquence) : le corps ressort et retombe en un temps borné', () => {
    poserCube(true);
    const a = monter();
    for (let i = 0; i < 60; i++) pas(a, 0, 0.7);
    a.gene = true; pas(a, 0, 0); a.gene = false;
    let n = 0; while (n < 400 && (pieds(a) > 0 || a.g.sortie)) { pas(a, 0, 0); n++; }
    console.log(`cube, interrompu au sommet : au sol en ${(n * DT).toFixed(2)} s`);
    expect(n).toBeLessThan(300); expect(libreAuSol(a.p.st.x, a.p.st.y, a.e)).toBe(true); expect(a.dedans).toBeLessThanOrEqual(0.05);
  });
  it('le cube disparaît sous les pieds (retour au jour) : on retombe au sol, libre', () => {
    poserCube(true);
    const a = monter();
    poserCube(false);
    let n = 0; while (n < 400 && (pieds(a) > 0 || a.g.sortie)) { pas(a, 0, 0); n++; }
    expect(n).toBeLessThan(300); expect(pieds(a)).toBe(0); expect(libreAuSol(a.p.st.x, a.p.st.y, a.e)).toBe(true);
  });
});

describe('cube : la caméra', () => {
  const T = 1.5, cam = (hx: number, hy: number, z: number, cap: number) => [hx - Math.cos(cap) * 6, hy - Math.sin(cap) * 6, 2.9 + z * 1.05] as const;
  it('dos à une face, sur l\'escalier ou au sommet : elle reste à sa place (dans le cube, on voit à travers ; dehors, rien entre eux)', () => {
    // dos à la face nord, à l'est, à l'ouest : la caméra voulue est dans le cube
    for (const [hx, hy, cap] of [[CUBE.x, CUBE.y + CUBE_DEMI + 0.45, Math.PI / 2], [CUBE.x + CUBE_DEMI + 0.45, CUBE.y + 1, 0], [CUBE.x - CUBE_DEMI - 0.45, CUBE.y + 1, Math.PI]]) {
      const [cx, cy, cz] = cam(hx, hy, 0, cap);
      expect(hauteurCube(cx, cy)).toBeGreaterThan(cz);
      expect(vueCube(hx, hy, T, cx, cy, cz)).toBe(1); expect(cacheParCube(hx, hy, T, cx, cy, cz)).toBe(false);
    }
    // en montant chaque marche (caméra derrière, au sud, en l'air) et au sommet
    for (let m = 1; m <= M + 1; m++) {
      const hy = m > M ? CUBE.y : SUD + (m - 0.6) * ESCALIER.giron, [cx, cy, cz] = cam(CUBE.x, hy, m * C, Math.PI / 2);
      expect(vueCube(CUBE.x, hy, m * C + T, cx, cy, cz)).toBe(1); expect(cacheParCube(CUBE.x, hy, m * C + T, cx, cy, cz)).toBe(false);
    }
  });
  it('un coin du cube entre elle et lui : elle vient se loger dedans, d\'où on le voit ; témoin : sans le cube, elle ne bouge pas', () => {
    // le joueur contre la face est, près du coin nord-est ; la caméra voulue tourne autour de lui
    const hx = CUBE.x + CUBE_DEMI + 0.5, hy = CUBE.y + CUBE_DEMI - 2;
    let vus = 0;
    for (let k = 0; k < 64; k++) {
      const an = k * Math.PI / 32, x = hx - Math.cos(an) * foot.camDist, y = hy - Math.sin(an) * foot.camDist, z = foot.camHeight;
      const t = vueCube(hx, hy, T, x, y, z), px = hx + (x - hx) * t, py = hy + (y - hy) * t, pz = T + (z - T) * t;
      // posée là, plus rien ne le cache
      expect(cacheParCube(hx, hy, T, px, py, pz), `angle ${k}`).toBe(false);
      if (cacheParCube(hx, hy, T, x, y, z)) { vus++; expect(t).toBeLessThan(1); expect(hauteurCube(px, py)).toBeGreaterThan(pz); }
      else expect(t).toBe(1);
      expect(vueCube(hx, hy, T, x, y, z, [])).toBe(1);
    }
    expect(vus).toBeGreaterThan(0);
  });
});

describe('cube : horloge et lumière', () => {
  const k: Instant = { mesure: 0, sec: 0, pos: 0, depuis: 0, temps: 0 }, on = {} as Onde;
  it('un cycle de 32 mesures sur l\'horloge du concert, déterministe', () => {
    expect(BAR).toBe(2);
    expect([0, 7, 8, 15, 16, 19, 20, 23, 24, 31, 32, -1].map(sectionDe)).toEqual([0, 0, 1, 1, PAUSE, PAUSE, MONTEE, MONTEE, CHUTE, CHUTE, 0, CHUTE]);
    for (const t of [0, 1.234, 63.999, 64, 1e6 + 0.37, 1766500000.123]) {
      const a = { ...instant(t, k) }, b = { ...instant(t + CYCLE * BAR, k) };
      expect(b.mesure).toBe(a.mesure); expect(b.sec).toBe(a.sec); expect(b.pos).toBeCloseTo(a.pos, 5);
      expect(eclat(t)).toBe(eclat(t)); expect(a.temps).toBeGreaterThanOrEqual(0); expect(a.temps).toBeLessThan(1);
    }
    const c = [0, 0, 0], d = [0, 0, 0];
    lumiereCube(1.2, -3, 4.4, onde(1234.5678, on), 1, c); lumiereCube(1.2, -3, 4.4, onde(1234.5678, on), 1, d);
    expect(c).toEqual(d); expect(Math.max(...c)).toBeGreaterThan(0.2);
  });
  it('des houles, pas d\'éclairs : au plus 2 battements par seconde, aucune marche d\'escalier d\'une image à la suivante', () => {
    let saut = 0, sautE = 0, pics = 0, mn = 9, mx = 0;
    const N = 240, T = CYCLE * BAR;
    for (let i = 0; i < T * N; i++) {
      const t = 5000 * T + i / N, a = eclat(t - 1 / N), b = eclat(t), c = eclat(t + 1 / N);
      if (b > a && b >= c && b - eclat(t - 0.1) > 0.04) pics++;
      saut = Math.max(saut, Math.abs(eclat(t + 1 / 60) - b)); sautE = Math.max(sautE, Math.abs(energie(t + 1 / 60) - energie(t)));
      mn = Math.min(mn, b); mx = Math.max(mx, b);
      expect(coup(t)).toBeLessThanOrEqual(1);
    }
    console.log(`cube, éclat : ${mn.toFixed(2)} à ${mx.toFixed(2)}, plus grand saut en 1/60 s ${saut.toFixed(3)}, ${(pics / T).toFixed(2)} pics/s`);
    expect(pics / T).toBeLessThanOrEqual(2); expect(pics).toBeGreaterThan(T);
    expect(saut).toBeLessThan(0.08); expect(sautE).toBeLessThan(0.06);
    expect(mn).toBeGreaterThan(0.4); expect(mx).toBeLessThan(1.25);
  });
  it('l\'invitation : une lumière monte l\'escalier, une marche par temps, chacune une fois par mesure, sans à-coup', () => {
    const sommets: number[] = [];
    for (let k = 1; k <= M; k++) {
      let pics = 0, tPic = 0, saut = 0, max = 0;
      for (let i = 1; i < Math.round(BAR / DT); i++) {
        const a = marcheAllumee((i - 1) * DT, k), b = marcheAllumee(i * DT, k), c = marcheAllumee((i + 1) * DT, k);
        saut = Math.max(saut, Math.abs(b - a)); if (b > max) { max = b; tPic = i * DT; }
        if (b > a && b >= c && b > 0.5) pics++;
      }
      expect(pics).toBe(1); expect(max).toBeGreaterThan(0.95); expect(saut).toBeLessThan(0.11);
      sommets.push(tPic);
      // la même à la mesure suivante
      expect(marcheAllumee(tPic + BAR, k)).toBeCloseTo(max, 6);
    }
    for (let k = 1; k < M; k++) expect(sommets[k] - sommets[k - 1]).toBeCloseTo(BAR / 4, 1);
  });
  it('la teinte voyage : un arc-en-ciel entier passe sur le cube, et le même point change de couleur', () => {
    const c = [0, 0, 0]; let r = 0, g = 0, b = 0;
    for (let w = 0; w <= CUBE_H; w += 0.4) for (let u = -4; u <= 4; u += 0.8) { lumiereCube(u, -4, w, onde(100, on), 1, c); if (c[0] > c[1] && c[0] > c[2]) r++; else if (c[1] > c[2]) g++; else b++; }
    expect(Math.min(r, g, b)).toBeGreaterThan(20);
    const p = [0, 0, 0], q = [0, 0, 0]; teinte(0, 1, p); teinte(1 / 3, 1, q); expect(p).toEqual([1, 0, 0]); expect(q[1]).toBeCloseTo(1, 9); expect(q[0]).toBeCloseTo(0, 9);
    lumiereCube(0, -4, 4, onde(100, on), 1, p); lumiereCube(0, -4, 4, onde(104, on), 1, q);
    const mp = Math.max(...p), mq = Math.max(...q);
    expect(Math.abs(p[0] / mp - q[0] / mq) + Math.abs(p[1] / mp - q[1] / mq) + Math.abs(p[2] / mp - q[2] / mq)).toBeGreaterThan(0.5);
  });
  it('la montée remplit le cube par le bas, la chute l\'allume en entier', () => {
    const bas = [0, 0, 0], haut = [0, 0, 0], somme = (c: number[]) => c[0] + c[1] + c[2];
    const tM = (20 + 1.5) * BAR + 5000 * CYCLE * BAR, tC = 26.4 * BAR + 5000 * CYCLE * BAR;
    lumiereCube(0, -4, 0.5, onde(tM, on), 1, bas); lumiereCube(0, -4, 7.5, onde(tM, on), 1, haut);
    expect(somme(bas)).toBeGreaterThan(2.5 * somme(haut));
    lumiereCube(0, -4, 0.5, onde(tC, on), 1, bas); lumiereCube(0, -4, 7.5, onde(tC, on), 1, haut);
    expect(somme(haut)).toBeGreaterThan(0.6 * somme(bas));
    expect(instant(tC, k).sec).toBe(CHUTE);
  });
  it('le son : fort au cube, étouffé de loin, nul hors de portée ; la musique la plus proche fait baisser l\'autre', () => {
    expect(niveauTechno(0, 100)).toBe(1); expect(niveauTechno(PORTEE_CUBE, 100)).toBe(0); expect(niveauTechno(200, 200)).toBe(0);
    expect(niveauTechno(60, 0)).toBeCloseTo(0.8, 6);
    for (let d = 0; d < PORTEE_CUBE; d += 5) expect(niveauTechno(d + 5, 999)).toBeLessThan(niveauTechno(d, 999));
    expect(sousLAutre(1, 0)).toBe(1); expect(sousLAutre(0.05, 1)).toBeCloseTo(0.15, 6); expect(sousLAutre(1, 0.1)).toBe(1);
    for (let a = 0; a <= 1; a += 0.1) expect(sousLAutre(a, 1 - a) * a + sousLAutre(1 - a, a) * (1 - a)).toBeLessThanOrEqual(1);
  });
});
