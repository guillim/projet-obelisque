// T178 : promeneurs et collisions, lot 1 du backlog.
import { describe, expect, it } from 'vitest';
import { knockPed, makeBody, makePeds, stepPeds, type Ped } from '../../shared/peds';
import { makeWalker, stepWalker, WALKER_R } from '../../shared/walker';
import { voituresSurCorps } from '../../shared/contacts';
import { makeCar, type CarState } from '../../shared/car';
import { takeDownPed } from '../../shared/takedown';
import { stepPied, type Pied } from '../../shared/escalade';
import { BALUSTRADES, makeProps, PK, SHELTERS, STATICS, staticGap, type Prop } from '../../shared/world';

const DT = 1 / 60;
const etat = (peds: Ped[]) => peds.map(p => [p.st.x, p.st.y, p.tx, p.ty, p.wait]);

describe('B324 : une simulation ne dépend pas des précédentes', () => {
  it('deux lancers du même départ dans le même processus donnent les mêmes positions au bit près', () => {
    const lance = () => { const peds = makePeds(36); for (let n = 0; n < 60 / DT; n++) stepPeds(peds, [], DT); return etat(peds); };
    const a = lance();
    expect(lance()).toEqual(a);
    // témoin : quelqu'un est bien arrivé et a tiré une nouvelle destination
    expect(a.some((e, i) => { const q = makePeds(36)[i]; return e[2] !== q.tx || e[3] !== q.ty; })).toBe(true);
  });
});

// Les points du corps dessiné couché : tête (dernier cercle, côté tête), poitrine, jambes ; le long du cap, signe selon le côté de chute
const corpsPts = (p: Ped): [number, number][] => [-0.55, -0.3, 0.05, 0.65].map(a => {
  const k = Math.sin(p.tilt) * (p.av ? -1 : 1) * a; return [p.st.x + Math.cos(p.st.h) * k, p.st.y + Math.sin(p.st.h) * k];
});
// De combien la tête ou la poitrine (rayon 0,2 m) entrent dans un solide fixe
const dedans = (p: Ped) => Math.max(...corpsPts(p).slice(0, 2).map(([x, y]) => Math.max(...STATICS.map(o => 0.2 - staticGap(o, x, y)))));
// une balustrade est-ouest, et une nord-sud, chacune frappée de ses deux côtés, de biais, à plusieurs vitesses, sur le dos et à plat ventre
const EO = BALUSTRADES.find(([, , hw, hh]) => hh === 0.3 && hw > 5)!, NS = BALUSTRADES.find(([, , hw, hh]) => hw === 0.3 && hh > 5)!;
type Coup = { x: number; y: number; vx: number; vy: number; h: number; face: [number, number]; b: readonly number[] };
function coups(): Coup[] {
  const out: Coup[] = [];
  for (const [b, nx, ny] of [[EO, 0, 1], [EO, 0, -1], [NS, 1, 0], [NS, -1, 0]] as const)
    for (const d of [0.75, 1.3, 2.2]) for (const biais of [0, 0.6, -1.1]) for (const v of [2, 5, 9]) for (const dos of [false, true]) {
      const c = Math.cos(biais), s = Math.sin(biais), vx = -(nx * c - ny * s) * v, vy = -(nx * s + ny * c) * v;
      out.push({ b, x: b[0] + nx * d, y: b[1] + ny * d, vx, vy, h: Math.atan2(vy, vx) + (dos ? 0 : Math.PI), face: [nx, ny] });
    }
  return out;
}
function jete(c: Coup, props: Prop[] = []) {
  const p = makeBody(makeWalker(c.x, c.y, c.h)); knockPed(p, c.vx, c.vy);
  let fond = 0, couche = 0;
  for (let n = 0; n < 8 / DT && (p.down > 0 || p.tilt > 0); n++) {
    stepPeds([p], [], DT, [{ dx: 0, dy: 0, speed: 0 }], props);
    // au repos sur le dos ou le ventre, puis pendant le relevé
    if (p.z === 0 && Math.hypot(p.st.vx, p.st.vy) < 0.3) { fond = Math.max(fond, dedans(p)); couche++; }
  }
  return { p, fond, couche };
}
describe('B410 : un corps projeté ne finit ni la tête ni la poitrine dans un solide bas', () => {
  it('contre les balustrades : des deux côtés, de biais, sur le dos et à plat ventre, jusqu’au relevé', () => {
    let pire = 0, ou = '', avant = 0, ventre = 0;
    for (const c of coups()) {
      const r = jete(c);
      expect(r.couche).toBeGreaterThan(30);
      if (r.fond > pire) { pire = r.fond; ou = JSON.stringify(c); }
      // jamais passé de l'autre côté, et debout dans le temps imparti (personne n'est coincé)
      expect((r.p.st.x - c.b[0]) * c.face[0] + (r.p.st.y - c.b[1]) * c.face[1], JSON.stringify(c)).toBeGreaterThan(0.3);
      expect(r.p.down + r.p.tilt, JSON.stringify(c)).toBe(0);
      if (r.p.av) ventre++; else avant++;
    }
    expect(pire, ou).toBeLessThan(0.03);
    expect(avant).toBeGreaterThan(50); expect(ventre).toBeGreaterThan(50);
  });
  it('témoin : en terrain libre, rien ne change (mêmes positions qu’un corps sans longueur)', () => {
    const c: Coup = { x: 40, y: 20, vx: 5, vy: 0, h: Math.PI, face: [0, 1], b: [0, 0] };
    const libre = jete(c).p.st;
    const seul = makeBody(makeWalker(c.x, c.y, c.h)); knockPed(seul, c.vx, c.vy);
    for (let n = 0; n < 8 / DT && (seul.down > 0 || seul.tilt > 0); n++) stepPeds([seul], [], DT, [{ dx: 0, dy: 0, speed: 0 }]);
    expect([libre.x, libre.y, libre.h]).toEqual([seul.st.x, seul.st.y, seul.st.h]);
    expect(libre.y).toBeCloseTo(c.y, 6);
  });
  it('mobilier debout (barrière) et plaquage au ras d’une balustrade', () => {
    const barriere: Prop = { kind: PK.VAUBAN, x: 42, y: 20, r: 0.1, l: 1.1, h: Math.PI / 2, down: false, dx: 0, dy: 0, t0: 0 };
    for (const v of [2, 4, 7]) for (const dos of [false, true]) {
      const p = makeBody(makeWalker(40.8, 20, dos ? 0 : Math.PI)); knockPed(p, v, 0);
      for (let n = 0; n < 2.5 / DT; n++) stepPeds([p], [], DT, [{ dx: 0, dy: 0, speed: 0 }], [barriere]);
      for (const [x] of corpsPts(p)) expect(x, `v ${v} dos ${dos}`).toBeLessThan(42 - 0.1 - 0.15);
    }
    // plaqué dos à la balustrade, à 0,5 m : la tête part vers elle
    const p = makeBody(makeWalker(EO[0], EO[1] + 0.8, Math.PI / 2)); takeDownPed(p, 0, -1);
    for (let n = 0; n < 2 / DT; n++) stepPeds([p], [], DT, [{ dx: 0, dy: 0, speed: 0 }]);
    expect(p.tilt).toBeCloseTo(Math.PI / 2, 6);
    expect(dedans(p)).toBeLessThan(0.03);
  });
  it('le joueur, par son propre pas (stepPied), comme les promeneurs', () => {
    const p = makeBody(makeWalker(EO[0], EO[1] + 1.2, Math.PI / 2)); knockPed(p, 0, -6);
    const props = makeProps(), h: Pied = { conduit: false, gele: false, vol() {}, repousse() {}, percute() {} };
    for (let n = 0; n < 2 / DT; n++) stepPied(p, false, 0, 0, { speed: 6, accel: 34 }, [], props, h, DT);
    expect(p.tilt).toBeCloseTo(Math.PI / 2, 6);
    expect(dedans(p)).toBeLessThan(0.03);
  });
});

describe('B410 : contre une voiture arrêtée (contacts.ts, joué à chaque pas par le jeu)', () => {
  // enfoncement de la tête et de la poitrine dans les trois ronds de la voiture
  const dansAuto = (p: Ped, s: CarState) => Math.max(...corpsPts(p).slice(0, 2).flatMap(([x, y]) => [-1.25, 0, 1.25].map(o => 0.9 - Math.hypot(x - s.x - Math.cos(s.h) * o, y - s.y - Math.sin(s.h) * o))));
  const jette = (avec: boolean, dos: boolean) => {
    const auto = makeCar(42.2, 20, Math.PI / 2), p = makeBody(makeWalker(40, 20, dos ? 0 : Math.PI)); knockPed(p, 4, 0);
    for (let n = 0; n < 2.5 / DT; n++) { stepPeds([p], [], DT, [{ dx: 0, dy: 0, speed: 0 }]); if (avec) voituresSurCorps(p, [auto], undefined, DT, () => {}); }
    expect(auto.x).toBe(42.2);
    return dansAuto(p, auto);
  };
  for (const dos of [false, true]) it(`corps ${dos ? 'à plat ventre' : 'sur le dos'} : dehors, et dedans sans la règle (témoin)`, () => {
    expect(jette(true, dos)).toBeLessThan(0.05);
    expect(jette(false, dos)).toBeGreaterThan(0.2);
  });
});

describe('B245 : entre l’abri de bus et la balustrade nord, un piéton passe sans être comprimé dedans', () => {
  it('il longe la balustrade d’un bout à l’autre de l’abri, sans jamais entrer dans la pierre ni dans l’abri', () => {
    const abri = SHELTERS[0], mur = BALUSTRADES.find(([x, y, hw]) => Math.abs(x - abri.x) < hw && y > abri.y && y - abri.y < 6)!;
    const face = mur[1] - mur[3], haut = abri.y + abri.hh, mi = (face + haut) / 2;
    // témoin : le passage est là où le piéton marche
    expect(face - haut).toBeGreaterThanOrEqual(2 * WALKER_R);
    const w = makeWalker(abri.x - 4, mi, 0); let pire = 9;
    for (let n = 0; n < 8 / DT; n++) {
      stepWalker(w, 1, 0, { speed: 1.4, accel: 7 }, [], DT);
      pire = Math.min(pire, ...STATICS.filter(o => o.tag === 'balustrade' || o.tag === 'shelter').map(o => staticGap(o, w.x, w.y)));
    }
    expect(w.x).toBeGreaterThan(abri.x + 3);
    expect(pire).toBeGreaterThan(WALKER_R - 0.005);
  });
});
