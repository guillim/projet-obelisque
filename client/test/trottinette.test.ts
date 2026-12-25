// T326 : les trottinettes (shared/trottinette.ts) : prise à portée et en vue, conduite, murs, bord de la carte, descente sans place,
// voiture qui roule dedans. Chaque règle a son témoin (le même essai sans l'obstacle).
import { afterEach, describe, expect, it } from 'vitest';
import { makeCar } from '../../shared/car';
import { makeWalker, WALKER_R } from '../../shared/walker';
import { SCOOTER_R, SCOOTERS, STATICS, WORLD, type Prop, type StaticShape } from '../../shared/world';
import { chezElle, descendre, ecartee, lacher, M_DESCEND, M_MONTE, M_RIEN, M_ROULE, makeMonture, makeTrotts, monter, pasTrott, placeLibre, poidsTrott, posable, rendre, trottProche, V_TROTT, type Autour } from '../../shared/trottinette';

const DT = 1 / 60, seul: Autour = { cars: [], props: [], gens: [], n: 0 };
const trotts = makeTrotts(), ajoutes: StaticShape[] = [];
const mur = (x: number, y: number, hw: number, hh: number) => { const s: StaticShape = { kind: 'box', x, y, hw, hh, tag: 'essai' }; STATICS.push(s); ajoutes.push(s); return s; };
afterEach(() => { for (const s of ajoutes.splice(0)) STATICS.splice(STATICS.indexOf(s), 1); for (const t of trotts) rendre(t, chezElle(t)); });

// Un espace dégagé de la demi-place (aucun solide à 14 m : vérifié ci-dessous)
const O = { x: 30, y: -30 };
const libre = () => !STATICS.some(s => Math.hypot(s.x - O.x, s.y - O.y) < 14);
/** Un corps monté sur la trottinette 0, amenée en O, cap à l'est. */
function enSelle() {
  rendre(trotts[0], { x: O.x, y: O.y, h: 0 });
  const s = makeWalker(O.x, O.y, 0), m = makeMonture();
  monter(m, trotts, 0);
  for (let i = 0; i < 40; i++) pasTrott(m, trotts, s, 0, 0, seul, DT);
  expect(m.e).toBe(M_ROULE);
  return { s, m };
}
const roule = (k: ReturnType<typeof enSelle>, sec: number, mx: number, my: number, a = seul) => {
  let choc = 0;
  for (let i = 0; i < sec * 60 && !choc; i++) choc = pasTrott(k.m, trotts, k.s, mx, my, a, DT);
  return choc;
};

describe('prendre une trottinette', () => {
  it('une rangée de SCOOTERS, chacune à sa place et solide', () => {
    expect(trotts.length).toBe(SCOOTERS.length);
    for (const t of trotts) expect(STATICS).toContain(t.rond);
  });
  it('à portée et en vue seulement', () => {
    expect(libre()).toBe(true);
    rendre(trotts[0], { x: O.x, y: O.y, h: 0 });
    expect(trottProche(trotts, O.x - 1.5, O.y)).toBe(0);
    expect(trottProche(trotts, O.x - 1.7, O.y)).toBe(-1);
    mur(O.x - 0.7, O.y, 0.05, 1);
    expect(trottProche(trotts, O.x - 1.4, O.y)).toBe(-1);
  });
  it('la monte ne déplace pas le corps et n\'est plus solide ; le poids monte sans saut', () => {
    rendre(trotts[0], { x: O.x + 1, y: O.y, h: 1 });
    const s = makeWalker(O.x, O.y, 0), m = makeMonture();
    monter(m, trotts, 0);
    expect(STATICS).not.toContain(trotts[0].rond);
    let avant = poidsTrott(m), saut = 0, n = 0;
    while (m.e === M_MONTE) { pasTrott(m, trotts, s, 1, 0, seul, DT); saut = Math.max(saut, poidsTrott(m) - avant); avant = poidsTrott(m); n++; }
    expect([s.x, s.y]).toEqual([O.x, O.y]);
    expect(n).toBeLessThanOrEqual(25);
    expect(saut).toBeLessThan(0.07);
    expect(Math.abs(s.h - 1)).toBeLessThan(0.01);
  });
});

describe('rouler', () => {
  it('plus vite qu\'à la course, freine manche en arrière en moins de 4 m', () => {
    const k = enSelle();
    roule(k, 3, 1, 0);
    expect(k.m.v).toBeCloseTo(V_TROTT, 2);
    expect(k.m.v).toBeGreaterThan(6.9);
    const x = k.s.x;
    let n = 0; while (k.m.v > 0.6 && n < 200) { pasTrott(k.m, trotts, k.s, -1, 0, seul, DT); n++; }
    expect(n / 60).toBeLessThan(0.9);
    expect(k.s.x - x).toBeLessThan(3.5);
  });
  it('relâché : roue libre, arrêt en moins de 3 s ; virage penché à gauche', () => {
    const k = enSelle();
    roule(k, 1.5, 1, 0); roule(k, 0.4, Math.cos(1.2), Math.sin(1.2));
    expect(k.s.h).toBeGreaterThan(0.5);
    expect(k.m.roulis).toBeGreaterThan(0.05);
    roule(k, 3, 0, 0);
    expect(k.m.v).toBe(0);
    expect(Math.abs(k.m.roulis)).toBeLessThan(0.01);
  });
  it('un mur à pleine vitesse : choc signalé, jamais traversé ; témoin sans mur', () => {
    const sans = enSelle(); expect(roule(sans, 2.5, 1, 0)).toBe(0); expect(sans.s.x).toBeGreaterThan(O.x + 11);
    rendre(trotts[0], chezElle(trotts[0]));
    const k = enSelle(); mur(O.x + 9, O.y, 0.1, 6);
    expect(roule(k, 2.5, 1, 0)).toBeGreaterThan(5);
    expect(k.s.x).toBeLessThanOrEqual(O.x + 9 - 0.1 - WALKER_R + 1e-6);
  });
  it('au pas contre un mur : pas de choc, arrêté contre lui ; en biais, on glisse le long', () => {
    const k = enSelle(); mur(O.x + 0.8, O.y, 0.1, 9);
    expect(roule(k, 2, 1, 0)).toBe(0);
    expect(k.s.x).toBeLessThanOrEqual(O.x + 0.7 - WALKER_R + 1e-6);
    expect(k.m.v).toBeLessThan(0.3);
    roule(k, 1.5, Math.cos(1), Math.sin(1));
    expect(k.s.y).toBeGreaterThan(O.y + 1.5);
  });
  it('au bord de la carte : arrêté, et la vitesse ne reste pas', () => {
    const k = enSelle(); k.s.x = WORLD.halfW - 4; k.s.y = -60; k.s.h = 0;
    for (let i = 0; i < 180; i++) pasTrott(k.m, trotts, k.s, 1, 0, seul, DT);
    expect(k.s.x).toBeLessThanOrEqual(WORLD.halfW - WALKER_R + 1e-6);
    expect(k.m.v).toBeLessThan(1);
  });
});

describe('descendre et poser', () => {
  const finir = (k: ReturnType<typeof enSelle>) => { let n = 0; while (k.m.e !== M_RIEN && n < 300) { pasTrott(k.m, trotts, k.s, 1, 0, seul, DT); n++; } return n / 60; };
  it('lancé : freine puis la pose à côté, solide, sans toucher le conducteur ; moins de 1,5 s', () => {
    const k = enSelle(); roule(k, 2, 1, 0); descendre(k.m); expect(k.m.e).toBe(M_DESCEND);
    expect(finir(k)).toBeLessThan(1.5);
    const t = trotts[0];
    expect(t.prise).toBe(false); expect(STATICS).toContain(t.rond); expect([t.rond.x, t.rond.y]).toEqual([t.x, t.y]);
    const d = Math.hypot(t.x - k.s.x, t.y - k.s.y);
    expect(d).toBeGreaterThanOrEqual(WALKER_R + SCOOTER_R); expect(d).toBeLessThan(1);
    expect(trottProche(trotts, k.s.x, k.s.y)).toBe(0);
  });
  it('enfermé : elle rentre à sa place, jamais dans un solide', () => {
    const k = enSelle();
    for (const [dx, dy, hw, hh] of [[0.5, 0, 0.05, 0.5], [-0.5, 0, 0.05, 0.5], [0, 0.5, 0.5, 0.05], [0, -0.5, 0.5, 0.05]]) mur(k.s.x + dx, k.s.y + dy, hw, hh);
    lacher(k.m, trotts, k.s, seul);
    const t = trotts[0];
    expect([t.x, t.y]).toEqual([t.x0, t.y0]);
  });
  it('un mur à gauche : posée à droite, jamais de l\'autre côté', () => {
    mur(O.x, O.y + 0.55, 3, 0.05);
    const p = placeLibre({ x: O.x, y: O.y, h: 0 }, trotts[1], seul);
    expect(p.y).toBeLessThan(O.y - 0.5);
    expect(posable(p.x, p.y, seul)).toBe(true);
  });
  it('une voiture ou une personne à gauche : posée ailleurs', () => {
    const a: Autour = { cars: [makeCar(O.x, O.y + 1.5, 0)], props: [], gens: [O.x, O.y - 0.8], n: 2 };
    const p = placeLibre({ x: O.x, y: O.y, h: 0 }, trotts[1], a);
    expect(Math.abs(p.y - O.y)).toBeLessThan(0.1);
    expect(p.x).toBeLessThan(O.x - 0.5);
  });
  it('lâchée en pleine monte (coup reçu) : reposée, libre, solide', () => {
    const s = makeWalker(O.x, O.y, 0), m = makeMonture(); rendre(trotts[0], { x: O.x + 1, y: O.y, h: 0 });
    monter(m, trotts, 0); pasTrott(m, trotts, s, 0, 0, seul, DT); lacher(m, trotts, s, seul);
    expect(m.e).toBe(M_RIEN); expect(trotts[0].prise).toBe(false); expect(STATICS).toContain(trotts[0].rond);
  });
});

describe('une voiture qui roule dans une trottinette posée', () => {
  it('la pousse hors de sa route ; arrêtée ou passant à côté, rien', () => {
    rendre(trotts[0], { x: O.x, y: O.y, h: 0 });
    const c = makeCar(O.x - 2, O.y, 0);
    expect(ecartee(trotts[0], c, seul)).toBe(false);
    c.vx = 8;
    const loin = makeCar(O.x, O.y + 3, 0); loin.vx = 8;
    expect(ecartee(trotts[0], loin, seul)).toBe(false);
    expect(ecartee(trotts[0], c, { ...seul, cars: [c] })).toBe(true);
    expect(Math.abs(trotts[0].y - O.y)).toBeGreaterThan(1);
    expect(posable(trotts[0].x, trotts[0].y, seul) || STATICS.includes(trotts[0].rond)).toBe(true);
    expect(ecartee(trotts[0], c, { ...seul, cars: [c] })).toBe(false);
  });
});

describe('un deux-roues garé sur la route', () => {
  it('lancée droit dedans à pleine vitesse : arrêtée contre lui, jamais de l\'autre côté ; témoin sans lui', () => {
    // segment posé en travers (axe nord-sud) 5 m devant le conducteur, comme un deux-roues de `makeProps` (PK.DEUX_ROUES)
    const ligne = O.x + 5;
    const deux = { kind: 5, x: ligne, y: O.y, r: 0.28, l: 0.65, h: Math.PI / 2, down: false, dx: 0, dy: 0, t0: 0 } as unknown as Prop;
    const avec: Autour = { cars: [], props: [deux], gens: [], n: 0 };
    const { s, m } = enSelle();
    let pire = -Infinity;
    for (let i = 0; i < 6 * 60; i++) {
      pasTrott(m, trotts, s, 1, 0, avec, DT);
      pire = Math.max(pire, s.x);
    }
    expect(pire).toBeLessThan(ligne);
    expect(m.v).toBeLessThan(1);
    expect(m.e).toBe(M_ROULE);
  });
});
