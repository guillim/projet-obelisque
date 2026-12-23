// T64d — le cube arc-en-ciel : place, solides, escalade dans l'ordre du jeu (tickActor, stepEscalade, stepPied), horloge et lumière.
import { afterEach, describe, expect, it } from 'vitest';
import { AUCUN, DESCENDRE, GRIMPER, libreAuSol, makeGrimpe, PUSH_VIDE, stepEscalade, stepPied, type Entour, type Grimpe, type Pied } from '../../shared/escalade';
import { makeBody, type Ped } from '../../shared/peds';
import { tickActor } from '../../shared/actor';
import { DEFAULT_WALKER, makeWalker, stepWalker, WALKER_R } from '../../shared/walker';
import { BALLOON_SPOTS, LANES, makeProps, PARKED, SOLIDS, STATICS, surfaceAt, type Prop } from '../../shared/world';
import { CAR_SPAWNS, COINS } from '../../shared/proto';
import { BOUCLES, cerclesFestival, longueurBoucle, surBoucle } from '../../shared/festival';
import { CABINES, devantPorte, SECRETE } from '../../shared/passage';
import { makeCrowd, specX, specY, STAGE } from '../../shared/concert';
import { addAmbient } from '../../shared/ambiance';
import { slot } from '../../shared/comportements/file-crepes';
import { flightFloor } from '../../shared/balloon';
import { DEFAULT_CAR, makeCar, stepCar } from '../../shared/car';
import { VUES } from '../src/jeu/banc-parcours';
import * as det from '../../shared/maths';
import { boitesCube, CHUTE, coup, CUBE, CUBE_DEMI, CUBE_H, cubePose, CYCLE, eclat, energie, hauteurCube, horsCube, instant, lumiereCube, MONTEE, NIVEAUX, niveauTechno, onde, PAUSE, PLEIN, PORTEE_CUBE, poserCube, sectionDe, sousLAutre, teinte, type Instant, type Onde } from '../../shared/cube';
import { BAR } from '../../shared/concert';

const DT = 1 / 60, C = CUBE.c;
const vide = (o: Partial<Entour> = {}): Entour => ({ voitures: [], cars: [], props: [], gens: [], ...o });
const jeu: Pied = { conduit: false, gele: false, vol() {}, repousse() {}, percute() {} };
interface Essai { g: Grimpe; p: Ped; e: Entour; gestes: number[]; t: number; dedans: number; gene: boolean }
const essai = (x: number, y: number, h = 0, e = vide()): Essai => ({ g: makeGrimpe(), p: makeBody(makeWalker(x, y, h)), e, gestes: [], t: 0, dedans: 0, gene: false });
// Le pas du jeu ; `dedans` retient la plus grande hauteur de cellule au-dessus des pieds d'un corps dont le centre est dans le cube
function pas(a: Essai, mx: number, my: number, niveaux = NIVEAUX): void {
  const { p } = a, avant = a.g.mv;
  tickActor(p, DT);
  const grimpe = stepEscalade(a.g, p, mx, my, DEFAULT_WALKER, a.e, a.gene, DT);
  stepPied(p, grimpe, mx, my, DEFAULT_WALKER, a.e.cars, a.e.props as Prop[], jeu, DT);
  a.t += DT;
  if (a.g.mv !== avant && a.g.mv !== AUCUN) a.gestes.push(a.g.mv);
  // pendant un geste le corps franchit l'arête (limite connue de T56c) : on juge debout, en marche ou en chute
  if (a.g.mv === AUCUN) a.dedans = Math.max(a.dedans, hauteurCube(p.st.x, p.st.y, 0, niveaux) - Math.max(p.fly.alt, p.z));
}
const pieds = (a: Essai) => a.p.fly.alt + a.p.z;
function jusqua(a: Essai, mx: number, my: number, z: number, s = 6): boolean {
  for (let i = 0; i < Math.round(s / DT); i++) { pas(a, mx, my); if (a.g.mv === AUCUN && Math.abs(a.p.fly.alt - z) < 1e-6) return true; }
  return false;
}
// Les deux escaliers : départ au sol devant la première marche, puis la poussée du stick à chaque marche
const ESCALIERS: { nom: string; x: number; y: number; pousses: [number, number][] }[] = [
  { nom: 'est', x: CUBE.x + CUBE_DEMI - 0.7, y: CUBE.y - CUBE_DEMI - 1.5, pousses: [[0, 1], [0, 1], [0, 1], [0, 1], [0, 1]] },
  { nom: 'ouest', x: CUBE.x - CUBE_DEMI + 0.7, y: CUBE.y + CUBE_DEMI + 1.5, pousses: [[0, -1], [0, -1], [0, -1], [0, -1], [0, -1]] },
];
function monter(k: number, jusque = 5, niveaux = NIVEAUX): Essai {
  const esc = ESCALIERS[k], a = essai(esc.x, esc.y);
  for (let m = 0; m < jusque; m++) { const [mx, my] = esc.pousses[m]; if (!jusqua(a, mx, my, (m + 1) * C)) break; }
  void niveaux;
  return a;
}
afterEach(() => { poserCube(false); for (const b of temoin) { const i = STATICS.indexOf(b); if (i >= 0) STATICS.splice(i, 1); } });
const temoin = boitesCube(PLEIN);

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
    // le milieu du cube, à 5 m de haut, vu d'une caméra à 2,9 m : la ligne passe à côté du plateau et de son portique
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
      const a = essai(ESCALIERS[0].x, ESCALIERS[0].y); expect(jusqua(a, 0, 1, C)).toBe(true);
      poserCube(false); poserCube(false);
      expect(STATICS.length).toBe(n0); expect(SOLIDS.length).toBe(s0); expect(cubePose()).toBe(false);
      const j = makeWalker(CUBE.x - CUBE_DEMI - 3, CUBE.y + 0.3, 0);
      for (let i = 0; i < 240; i++) stepWalker(j, 1, 0, DEFAULT_WALKER, [], DT);
      expect(j.x).toBeGreaterThan(CUBE.x + CUBE_DEMI);
      expect(flightFloor(CUBE.x, CUBE.y, 10)).toBe(0);
      const b = essai(ESCALIERS[0].x, ESCALIERS[0].y); expect(jusqua(b, 0, 1, C, 2)).toBe(false); expect(b.gestes.length).toBe(0);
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

describe('cube : on monte au sommet en poussant le stick, par les deux escaliers', () => {
  for (let k = 0; k < 2; k++) it(`escalier ${ESCALIERS[k].nom} : cinq marches, jamais dans une cellule`, () => {
    poserCube(true);
    const a = monter(k);
    console.log(`cube, escalier ${ESCALIERS[k].nom} : sommet en ${a.t.toFixed(2)} s, gestes ${a.gestes.join(',')}`);
    expect(a.p.fly.alt).toBeCloseTo(CUBE_H, 6);
    expect(a.gestes).toEqual([GRIMPER, GRIMPER, GRIMPER, GRIMPER, GRIMPER]);
    expect(a.t).toBeLessThan(12);
    expect(a.dedans).toBeLessThanOrEqual(0.05);
    // là-haut : on tient, on marche jusqu'au centre, on y reste
    for (let i = 0; i < 90; i++) pas(a, 0.7 * Math.sign(CUBE.x - a.p.st.x), 0.7 * Math.sign(CUBE.y - a.p.st.y));
    for (let i = 0; i < 60; i++) pas(a, 0, 0);
    expect(a.p.fly.alt).toBeCloseTo(CUBE_H, 6); expect(hauteurCube(a.p.st.x, a.p.st.y)).toBeCloseTo(CUBE_H, 6);
  });
  it('témoin : sans les marches, les mêmes poussées ne font monter personne', () => {
    for (const b of temoin) STATICS.push(b);
    for (let k = 0; k < 2; k++) {
      const esc = ESCALIERS[k], a = essai(esc.x, esc.y);
      for (const [mx, my] of esc.pousses) for (let i = 0; i < 150; i++) pas(a, mx, my, PLEIN);
      expect(a.p.fly.alt).toBe(0); expect(a.gestes.length).toBe(0); expect(a.dedans).toBeLessThanOrEqual(0);
    }
  });
  it('la première marche se prend aussi à la marche (stick à 0,7) et par l\'est, pas les autres depuis le sol', () => {
    poserCube(true);
    const a = essai(ESCALIERS[0].x, ESCALIERS[0].y); expect(jusqua(a, 0, 0.7, C)).toBe(true);
    const c = essai(CUBE.x + CUBE_DEMI + 1.5, CUBE.y - CUBE_DEMI + 0.7); expect(jusqua(c, -1, 0, C)).toBe(true);
    // puis, sans lâcher le quart de tour : vers le nord jusqu'au sommet
    for (let m = 2; m <= 5; m++) expect(jusqua(c, 0, 1, m * C)).toBe(true);
    // la deuxième (3,2 m) et la troisième (4,8 m), abordées du sol par l'est : refusées
    for (const j of [1, 2]) { const b = essai(CUBE.x + CUBE_DEMI + 1.5, CUBE.y - CUBE_DEMI + (j + 0.5) * C); for (let i = 0; i < 180; i++) pas(b, -1, 0); expect(b.p.fly.alt).toBe(0); expect(b.gestes.length).toBe(0); }
  });
});

describe('cube : jamais dans une cellule', () => {
  it('abordé de 16 directions, à la marche et en courant, tout autour : le corps reste dehors ou sur une marche', () => {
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
  it('deux corps : le second ne monte pas sur la marche occupée, et monte quand elle se libère', () => {
    poserCube(true);
    const premier = monter(0, 1), e = vide({ gens: [premier.p.st] });
    const b = essai(ESCALIERS[0].x + 0.2, ESCALIERS[0].y, 0, e);
    for (let i = 0; i < 180; i++) pas(b, 0, 1);
    expect(b.p.fly.alt).toBe(0);
    expect(jusqua(premier, 0, 1, 2 * C)).toBe(true);
    expect(jusqua(b, 0, 1, C)).toBe(true);
    expect(det.hypot(b.p.st.x - premier.p.st.x, b.p.st.y - premier.p.st.y)).toBeGreaterThan(0.75);
  });
});

describe('cube : redescendre', () => {
  const chute = (a: Essai, mx: number, my: number): { ok: boolean; titube: boolean } => {
    let titube = false;
    for (let i = 0; i < 600; i++) { pas(a, i < 200 ? mx : 0, i < 200 ? my : 0); titube ||= a.p.stag > 0; if (pieds(a) === 0 && a.g.mv === AUCUN && !a.g.sortie && i > 220) break; }
    return { ok: pieds(a) === 0 && libreAuSol(a.p.st.x, a.p.st.y, a.e), titube };
  };
  it('de chaque marche vers le vide, et du sommet vers les quatre côtés : on arrive au sol, hors de tout solide', () => {
    poserCube(true);
    for (let k = 0; k < 2; k++) for (let m = 1; m <= 5; m++) {
      const dehors: [number, number][] = m === 5 ? [[1, 0], [-1, 0], [0, 1], [0, -1]] : m === 1 ? [[k ? -1 : 1, 0], [0, k ? 1 : -1]] : [[k ? -1 : 1, 0]];
      for (const [mx, my] of dehors) {
        const a = monter(k, m); expect(a.p.fly.alt).toBeCloseTo(m * C, 6);
        if (m === 5) for (let i = 0; i < 40; i++) pas(a, 0.7 * Math.sign(CUBE.x - a.p.st.x), 0.7 * Math.sign(CUBE.y - a.p.st.y));
        const r = chute(a, mx, my);
        expect(r.ok, `escalier ${k}, marche ${m}, vers ${mx},${my}`).toBe(true);
        expect(a.dedans).toBeLessThanOrEqual(0.05);
        // plus de 2,5 m : on titube à l'arrivée (jamais essayé dans le jeu avant le cube)
        expect(r.titube).toBe(m * C >= 2.5);
        expect(hauteurCube(a.p.st.x, a.p.st.y, WALKER_R - 0.02)).toBe(0);
      }
    }
  });
  it('au bord du vide il faut insister (0,7 s) : tenir le stick une demi-seconde de trop en arrivant au sommet ne fait pas tomber', () => {
    poserCube(true);
    const a = monter(0);
    // arrivé au sommet, le stick reste poussé vers le nord : le bord nord est à un pas
    for (let i = 0; i < Math.round((PUSH_VIDE + 0.25) / DT) - 2; i++) { pas(a, 0, 1); expect(a.g.mv).toBe(AUCUN); }
    expect(a.p.fly.alt).toBeCloseTo(CUBE_H, 6); expect(a.p.st.y).toBeGreaterThan(CUBE.y + CUBE_DEMI - 0.3);
    for (let i = 0; i < 30 && a.g.mv === AUCUN; i++) pas(a, 0, 1);
    expect(a.g.mv).toBe(DESCENDRE);
    // témoin : d'une marche à la précédente (1,6 m), la poussée courte suffit
    const b = monter(0, 2); let n = 0; while (n < 200 && b.g.mv === AUCUN) { pas(b, 0, -1); n++; }
    expect(b.g.mv).toBe(DESCENDRE); expect(n * DT).toBeLessThan(PUSH_VIDE);
  });
  it('du sommet vers la dernière marche : on y descend, sans tomber au sol', () => {
    poserCube(true);
    const a = monter(0);
    for (let i = 0; i < 120; i++) { pas(a, 0, -1); if (a.g.mv === AUCUN && Math.abs(a.p.fly.alt - 4 * C) < 1e-6) break; }
    expect(a.p.fly.alt).toBeCloseTo(4 * C, 6);
  });
  it('interrompu au sommet (câlin, séquence) : le corps ressort et retombe en un temps borné', () => {
    poserCube(true);
    const a = monter(0);
    for (let i = 0; i < 60; i++) pas(a, 0.7 * Math.sign(CUBE.x - a.p.st.x), 0.7 * Math.sign(CUBE.y - a.p.st.y));
    a.gene = true; pas(a, 0, 0); a.gene = false;
    let n = 0; while (n < 400 && (pieds(a) > 0 || a.g.sortie)) { pas(a, 0, 0); n++; }
    console.log(`cube, interrompu au sommet : au sol en ${(n * DT).toFixed(2)} s`);
    expect(n).toBeLessThan(300); expect(libreAuSol(a.p.st.x, a.p.st.y, a.e)).toBe(true); expect(a.dedans).toBeLessThanOrEqual(0.05);
  });
  it('le cube disparaît sous les pieds (retour au jour) : on retombe au sol, libre', () => {
    poserCube(true);
    const a = monter(1);
    poserCube(false);
    let n = 0; while (n < 400 && (pieds(a) > 0 || a.g.sortie)) { pas(a, 0, 0); n++; }
    expect(n).toBeLessThan(300); expect(pieds(a)).toBe(0); expect(libreAuSol(a.p.st.x, a.p.st.y, a.e)).toBe(true);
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
