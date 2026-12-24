// T178 : promeneurs et collisions, lot 1 du backlog.
import { describe, expect, it } from 'vitest';
import { knockPed, makeBody, makePeds, stepPeds, type Ped } from '../../shared/peds';
import { collideStatics, makeWalker, stepWalker, WALKER_R } from '../../shared/walker';
import { voituresSurCorps } from '../../shared/contacts';
import { makeCar, type CarState } from '../../shared/car';
import { CUBE, CUBE_H, poserCube } from '../../shared/cube';
import { F_GO, FOLLOW, ordreLaHaut, stepFriend, type Lead } from '../../shared/friend';
import { makeMind } from '../../shared/comportements/esprit';
import { makeGrimpeurs } from '../../shared/comportements/grimpe';
import type { Entour } from '../../shared/escalade';
import { driftFlight, makeFlight } from '../../shared/balloon';
import { cerclesNoel } from '../../shared/noel';
import { cerclesFestival, poserFestival } from '../../shared/festival';
import { barreLaNuit } from '../../shared/comportements/groupe';
import { takeDownPed } from '../../shared/takedown';
import { stepPied, type Pied } from '../../shared/escalade';
import { BALUSTRADES, SOLIDS, makeProps, PED_ZONES, PK, propNearest, setGate, SHELTERS, STATICS, staticGap, WORLD, type Prop, type StaticShape } from '../../shared/world';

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
const corpsPts = (p: Ped): [number, number][] => [-0.86, -0.3, 0.05, 0.65].map(a => {
  const k = Math.sin(p.tilt) * (p.av ? -1 : 1) * a; return [p.st.x + Math.cos(p.st.h) * k, p.st.y + Math.sin(p.st.h) * k];
});
// De combien la tête (rayon 0,12 m, à 0,86 m de la racine au plus, personnages.md) ou la poitrine (0,2 m) entrent dans un solide fixe tel qu'il est dessiné
// (le socle d'une balustrade déborde de 0,15 m de sa boîte)
const dedans = (p: Ped) => Math.max(...corpsPts(p).slice(0, 2).map(([x, y], k) => Math.max(...STATICS.map(o => (k ? 0.2 : 0.12) + (o.tag === 'balustrade' ? 0.15 : 0) - staticGap(o, x, y)))));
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
      for (const [x] of corpsPts(p)) expect(x, `v ${v} dos ${dos}`).toBeLessThan(42 - 0.1 - 0.12);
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

// Un lancer suivi pas à pas : demi-tours de la racine, bougé une fois posé (après 1 s de calme), plus grand pas du relevé, enfoncement posé
const q = { x: 0, y: 0 };
const dedansTout = (p: Ped, props: Prop[]) => Math.max(dedans(p), ...corpsPts(p).slice(0, 2).flatMap(([x, y], k) => props.map(o => { propNearest(o, x, y, q); return (k ? 0.2 : 0.12) + o.r - Math.hypot(x - q.x, y - q.y); })));
function suit(x: number, y: number, vx: number, vy: number, h: number, props: Prop[]) {
  const p = makeBody(makeWalker(x, y, h)); knockPed(p, vx, vy);
  const pres = props.filter(o => Math.hypot(o.x - x, o.y - y) < 12);
  let tours = 0, bouge = 0, saut = 0, fond = -9, lx = 0, ly = 0, calme = 0, debout = 0;
  for (let n = 0; n < 12 / DT && debout < 30; n++) {
    const a = p.st.x, b = p.st.y, h0 = p.st.h, sol = p.down > 0;
    calme = sol && p.z === 0 && p.tilt === Math.PI / 2 && Math.hypot(p.st.vx, p.st.vy) < 0.3 ? calme + 1 : 0;
    stepPeds([p], [], DT, [{ dx: 0, dy: 0, speed: 0 }], props);
    const dx = p.st.x - a, dy = p.st.y - b;
    if (sol) { if (dx * lx + dy * ly < -1e-10) tours++; if (calme > 60) { bouge = Math.max(bouge, Math.hypot(dx, dy) + Math.abs(p.st.h - h0)); if (calme === 61) fond = dedansTout(p, pres); } }
    else { saut = Math.max(saut, Math.hypot(dx, dy)); if (p.tilt === 0) debout++; }
    if (dx || dy) { lx = dx; ly = dy; }
  }
  return { p, tours, bouge, saut, fond };
}
const alea = (graine: number) => { let s = graine; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; };
// les endroits étroits de la relecture : arceaux et trottinettes, abri, clôture et potelet, barrières, camion, bord ouest, clôture est
const ETROITS = [[48.4, 134.58], [-27.64, 121.13], [62.3, 138.8], [25.4, 103.3], [85.5, 113.7], [-91, 133.4], [105.5, 59.9]];

describe('un corps au sol est immobile, même coincé entre deux obstacles, et se relève sans saut', () => {
  const props = makeProps();
  it('les deux cas de la relecture : un demi-tour au plus, plus rien ne bouge ensuite', () => {
    for (const dos of [0, Math.PI]) for (const [x, y, vx, vy] of [[48.4, 134.58, 0, -14], [-27.64, 121.13, -0.25, -2.22]]) {
      const r = suit(x, y, vx, vy, Math.atan2(-vy, -vx) + dos, props);
      expect(r.tours).toBeLessThanOrEqual(1); expect(r.bouge).toBe(0);
    }
  });
  it('1 200 lancers au hasard, dont la moitié dans les endroits étroits : immobile, dehors à 3 cm près, relevé à 3 cm par pas au plus', () => {
    const r = alea(20241224), mal: string[] = []; let n = 0;
    while (n < 1200) {
      const m = n % 4, c = m < 2 ? ETROITS[Math.floor(r() * ETROITS.length)] : m === 2 ? [STATICS[Math.floor(r() * STATICS.length)]].map(o => [o.x, o.y])[0] : [0, 0], d = m === 3 ? 2 * WORLD.halfH : 5;
      const x = c[0] + (r() - 0.5) * d, y = c[1] + (r() - 0.5) * d, w = makeWalker(x, y, 0); collideStatics(w);
      if (w.x !== x || w.y !== y || Math.abs(x) > WORLD.halfW - 1 || Math.abs(y) > WORLD.halfH - 1) continue;
      n++;
      const a = r() * 7, v = 1 + r() * 13, t = suit(x, y, Math.cos(a) * v, Math.sin(a) * v, r() * 7, props);
      if (t.tours > 2 || t.bouge > 0 || t.saut > 0.0301 || t.fond > 0.03 || t.p.down + t.p.tilt > 0) mal.push(`${x.toFixed(2)} ${y.toFixed(2)} v ${v.toFixed(1)} vers ${a.toFixed(2)} : ${t.tours} demi-tours, bouge ${t.bouge.toFixed(4)}, saut ${t.saut.toFixed(3)}, fond ${t.fond.toFixed(3)}`);
    }
    expect(mal).toEqual([]);
  }, 60000);
  it('posé, il se réveille : coup, poussée, barrière levante qui descend ; témoin : sans rien, au bit près au même endroit', () => {
    const pose = (x: number, y: number) => { const p = makeBody(makeWalker(x, y, 0)); knockPed(p, 0.5, 0); p.down = 60; for (let n = 0; n < 3 / DT; n++) stepPeds([p], [], DT, undefined, props); return p; };
    const pas = (p: Ped, n: number) => { for (; n > 0; n--) stepPeds([p], [], DT, undefined, props); };
    const p = pose(40, 20), x = p.st.x, y = p.st.y; pas(p, 60); expect([p.st.x, p.st.y]).toEqual([x, y]);
    p.st.vx = 1; pas(p, 30); expect(p.st.x).toBeGreaterThan(x + 0.05);
    // déplacé par une voiture ou un gros corps contre un mur : le corps ressort du mur
    const face = EO[1] - EO[3]; p.st.x = EO[0]; p.st.y = face - 0.1; pas(p, 30); expect(p.st.y).toBeLessThan(face - 0.25);
    // sous une lisse levée, puis baissée
    const lisse = STATICS.find(o => o.tag === 'ouv-lisse') as StaticShape & { hw: number; hh: number };
    setGate(0, 0); const lx = lisse.x, ly = lisse.y, nx = Math.abs(lx) > Math.abs(ly) * WORLD.halfW / WORLD.halfH ? Math.sign(lx) : 0, ny = nx ? 0 : Math.sign(ly);
    setGate(0, 1);
    try {
      const g = pose(nx ? nx * (WORLD.halfW - 1.05) : lx, ny ? ny * (WORLD.halfH - 1.05) : ly), gx = g.st.x, gy = g.st.y;
      pas(g, 30); expect([g.st.x, g.st.y]).toEqual([gx, gy]);
      setGate(0, 0); const e = staticGap(lisse, gx, gy); pas(g, 60);
      expect(e).toBeLessThan(0.27); expect(staticGap(lisse, g.st.x, g.st.y)).toBeGreaterThan(0.26);
    } finally { setGate(0, 0); }
  });
  it('un corps posé ne coûte plus que sa vérification : le décor n’est plus lu', () => {
    const p = makeBody(makeWalker(66, -72.7, 1)); knockPed(p, 1, -1.5); p.down = 60;
    for (let n = 0; n < 3 / DT; n++) stepPeds([p], [], DT, undefined, props);
    // le premier obstacle à portée compte ses lectures
    const o = STATICS.find(s => s.tag !== 'ouv-lisse' && staticGap(s, p.st.x, p.st.y) < 2)!, vrai = o.x; let lu = 0;
    Object.defineProperty(o, 'x', { configurable: true, enumerable: true, get: () => { lu++; return vrai; } });
    try {
      for (let n = 0; n < 60; n++) stepPeds([p], [], DT, undefined, props);
      expect(lu).toBe(0);
      p.st.vx = 1; stepPeds([p], [], DT, undefined, props); expect(lu).toBeGreaterThan(0);
    } finally { Object.defineProperty(o, 'x', { configurable: true, enumerable: true, writable: true, value: vrai }); }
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

describe('B340 : la nuit, un ami rejoint celui qui est monté sur le cube', () => {
  const rejoint = (x: number, y: number) => {
    const lead: Lead = { x: CUBE.x, y: CUBE.y + 1, h: Math.PI / 2, v: 0, car: false, z: CUBE_H };
    const peds = makePeds(1), p = peds[0], m = makeMind(1), e: Entour = { voitures: [], cars: [], props: [], gens: [] }, G = makeGrimpeurs(1, e);
    Object.assign(p.st, { x, y, vx: 0, vy: 0 }); p.wait = 0; m.fr = 100; m.fs = 0;
    for (let n = 0; n < 25 / DT; n++) {
      const f = stepFriend(m, p.st, lead, true, DT), haut = p.fly.ph === 0 && p.fly.alt > 0;
      const go = haut ? ordreLaHaut(p.st, p.fly.alt, lead) : f === F_GO ? { dx: FOLLOW.dx, dy: FOLLOW.dy, speed: FOLLOW.speed, grimpe: true } : { dx: 0, dy: 0, speed: 0, fh: FOLLOW.fh };
      stepPeds(peds, [], DT, [go], undefined, 1, [], G);
    }
    return { alt: p.fly.alt, d: Math.hypot(p.st.x - lead.x, p.st.y - lead.y) };
  };
  it('du sud, de l’est, de l’ouest et du nord, il finit là-haut à côté de lui ; sans le cube (témoin), il ne s’y passe rien', () => {
    poserCube(true);
    try {
      for (const [x, y] of [[CUBE.x, CUBE.y - 9], [CUBE.x + 7, CUBE.y], [CUBE.x - 7, CUBE.y + 2], [CUBE.x + 1, CUBE.y + 8]]) {
        const r = rejoint(x, y);
        expect(r.alt, `${x} ${y}`).toBeCloseTo(CUBE_H, 1);
        expect(r.d, `${x} ${y}`).toBeLessThan(2);
      }
    } finally { poserCube(false); }
    expect(rejoint(CUBE.x + 7, CUBE.y).alt).toBe(0);
  });
});

describe('B340 : la nuit, les promeneurs ne visent ni le cube ni une pièce du festival', () => {
  // douze promeneurs autour du cube, dans la zone qui le contient, trois minutes ; on compte le temps passé à pousser contre une face
  const pousse = () => {
    const zone = PED_ZONES.findIndex(z => CUBE.x > z[0] && CUBE.x < z[1] && CUBE.y > z[2] && CUBE.y < z[3]);
    expect(zone).toBeGreaterThanOrEqual(0);
    const peds = makePeds(12); peds.forEach((p, i) => { const a = i / 12 * 2 * Math.PI; p.zone = zone; p.lead = p.grp = -1; Object.assign(p.st, { x: CUBE.x + 9 * Math.cos(a), y: CUBE.y + 9 * Math.sin(a) }); p.tx = p.st.x; p.ty = p.st.y; });
    const t = new Array(12).fill(0); let pire = 0;
    for (let n = 0; n < 180 / DT; n++) {
      stepPeds(peds, [], DT);
      peds.forEach((p, i) => {
        const contre = p.wait <= 0 && STATICS.some(o => (o.tag === 'cube' || o.tag === 'festival') && staticGap(o, p.st.x, p.st.y) < 0.45);
        t[i] = contre && Math.hypot(p.st.vx, p.st.vy) < 0.3 ? t[i] + DT : 0; pire = Math.max(pire, t[i]);
      });
    }
    return pire;
  };
  it('personne ne reste à pousser contre une face plus de 3 s ; les cibles tirées la nuit sont libres', () => {
    const pieces = cerclesFestival().map(c => ({ kind: 'circle' as const, x: c.x, y: c.y, r: c.r, tag: 'festival' }));
    const n = STATICS.length; poserCube(true); STATICS.push(...pieces);
    try { expect(pousse()).toBeLessThan(3); } finally { poserCube(false); STATICS.length = n; }
  });
  it('de la nuit à un autre monde qui a autant de solides (passage direct vers Noël), la liste suit', () => {
    const c = cerclesFestival()[0], autres = cerclesFestival().map((_, i) => ({ kind: 'circle' as const, x: cerclesNoel()[i % cerclesNoel().length].x, y: cerclesNoel()[i % cerclesNoel().length].y, r: 0.3, tag: 'noel' }));
    const n = STATICS.length, barre = () => barreLaNuit(c.x - c.r - 3, c.y, c.x, c.y);
    poserFestival(true);
    try {
      expect(barre()).toBe(true);
      poserFestival(false); STATICS.push(...autres); expect(barre()).toBe(false);
      STATICS.length = n; poserFestival(true); expect(barre()).toBe(true);
    } finally { poserFestival(false); STATICS.length = n; }
  });
  it('de jour, la règle n’existe pas', () => { expect(barreLaNuit(CUBE.x - 9, CUBE.y, CUBE.x, CUBE.y)).toBe(false); });
});

describe('B342 : la nuit, les pièces du festival arrêtent aussi le ballon', () => {
  // vol à 2 m du sol, droit sur la pièce la plus haute, poussé pendant 6 s
  const vole = () => {
    const c = cerclesFestival().reduce((a, b) => (b.z > a.z ? b : a)), f = makeFlight(), s = makeWalker(c.x - c.r - 4, c.y, 0);
    f.ph = 1; f.alt = 2; let pres = 9;
    for (let n = 0; n < 6 / DT; n++) { driftFlight(f, s, 1.5, 0, DT); pres = Math.min(pres, Math.hypot(s.x - c.x, s.y - c.y) - c.r); }
    return { pres, passe: s.x - c.x };
  };
  it('de nuit il s’arrête contre elle, de jour il passe (témoin)', () => {
    const n = STATICS.length, m = SOLIDS.length;
    poserFestival(true);
    try { const r = vole(); expect(r.pres).toBeGreaterThan(0.2); } finally { poserFestival(false); }
    expect([STATICS.length, SOLIDS.length]).toEqual([n, m]);
    const jour = vole(); expect(jour.pres).toBeLessThan(0); expect(jour.passe).toBeGreaterThan(0);
  });
});
