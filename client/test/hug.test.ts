// Câlin face à face (T33b) : distance finale, cap, obstacles, bords ; le même code pour tout corps (shared/hug.ts).
import { describe, expect, it } from 'vitest';
import { HUG_PART, HUG_PART_S, hugPart, hugPlace, HUG_APART_S, HUG_APART_V, HUG_DIST, HUG_GESTURE_S, HUG_NEAR, HUG_NEAR_S0, HUG_NEAR_S1, HUG_SIDE, HUG_STEP_S, HUG_TURN_S, hugApart, hugGoal, hugNear, hugSkew, hugStep, hugTurn } from '@shared/hug';
import { makeCar } from '@shared/car';
import { makeWalker, WALKER_R, type WalkerState } from '@shared/walker';
import { STATICS, WORLD, type StaticShape } from '@shared/world';

const DT = 1 / 60, gap = (a: WalkerState, b: WalkerState) => Math.hypot(a.x - b.x, a.y - b.y);
// Deux corps : a câline (ou non), les deux se rejoignent comme dans calins.ts (but figé au départ), pendant tout le geste par défaut
const APPROCHE = Math.round(HUG_STEP_S / DT), GESTE = Math.round(HUG_GESTURE_S / DT), SERRES = Math.hypot(HUG_NEAR, HUG_SIDE);
function hug(a: WalkerState, b: WalkerState, aLeads = true, cars: Parameters<typeof hugStep>[4] = [], steps = GESTE): { turnA: number; turnB: number } {
  const ga = hugGoal(a, b.x, b.y, aLeads), gb = hugGoal(b, a.x, a.y, !aLeads);
  let turnA = -1, turnB = -1;
  for (let i = 0; i < steps; i++) {
    const t = i * DT; hugStep(a, ga, t, DT, cars); hugStep(b, gb, t, DT, cars); hugTurn(a, b.x, b.y, DT, t); hugTurn(b, a.x, a.y, DT, t);
    // erreur de cap : vers l'autre, corrigé du décalage de côté de l'étreinte (face à l'axe du couple)
    const sk = hugSkew(gap(a, b), t), fa = Math.abs(Math.atan2(Math.sin(Math.atan2(b.y - a.y, b.x - a.x) + sk - a.h), Math.cos(Math.atan2(b.y - a.y, b.x - a.x) + sk - a.h)));
    const fb = Math.abs(Math.atan2(Math.sin(Math.atan2(a.y - b.y, a.x - b.x) + sk - b.h), Math.cos(Math.atan2(a.y - b.y, a.x - b.x) + sk - b.h)));
    if (turnA < 0 && fa < 0.05) turnA = (i + 1) * DT; if (turnB < 0 && fb < 0.05) turnB = (i + 1) * DT;
  }
  return { turnA, turnB };
}

describe('câlin face à face (T33b)', () => {
  it('trop près : personne ne recule', () => {
    const a = makeWalker(-40, -50, 0), b = makeWalker(-39.7, -50, 0); hug(a, b); expect(a.x).toBeCloseTo(-40, 5); expect(b.x).toBeCloseTo(-39.7, 5);
  });
  it('les deux se tournent l\'un vers l\'autre en HUG_TURN_S au plus, même dos à dos', () => {
    const a = makeWalker(-40, -50, Math.PI), b = makeWalker(-38.5, -50, 0), r = hug(a, b);
    expect(r.turnA).toBeGreaterThan(0.1); expect(r.turnA).toBeLessThanOrEqual(HUG_TURN_S + DT); expect(r.turnB).toBeLessThanOrEqual(HUG_TURN_S + DT);
  });
  it('un obstacle fixe arrête le corps : il n\'y entre pas, le couple reste plus loin (contrôle : même écart en terrain libre, serrés)', () => {
    const c = STATICS.find((s): s is Extract<StaticShape, { kind: 'circle' }> => s.kind === 'circle' && s.r > 0.5 && s.r < 1.5 && Math.abs(s.x) < 60 && Math.abs(s.y) < 100)!;
    const L = 2 * c.r + 0.8;                                         // les deux de part et d'autre du cercle, le but du câlineur est dans le cercle
    const a = makeWalker(c.x - L / 2, c.y, 0), b = makeWalker(c.x + L / 2, c.y, Math.PI); hug(a, b);
    expect(Math.hypot(a.x - c.x, a.y - c.y)).toBeGreaterThanOrEqual(c.r + WALKER_R - 0.02);
    expect(Math.hypot(b.x - c.x, b.y - c.y)).toBeGreaterThanOrEqual(c.r + WALKER_R - 0.02);
    expect(gap(a, b)).toBeGreaterThan(HUG_DIST + 0.3);
    const a2 = makeWalker(-40, -50, 0), b2 = makeWalker(-40 + L, -50, Math.PI); hug(a2, b2); expect(gap(a2, b2)).toBeCloseTo(SERRES, 2);
  });
  it('une voiture arrête le corps (contrôle : sans voiture, serrés)', () => {
    const car = makeCar(-40, -50, Math.PI / 2);   // en travers de l'axe des deux
    const a = makeWalker(-41.15, -50, 0), b = makeWalker(-38.85, -50, Math.PI);
    hug(a, b, true, [car]); const d1 = gap(a, b);
    const a2 = makeWalker(-41.15, -50, 0), b2 = makeWalker(-38.85, -50, Math.PI); hug(a2, b2); expect(gap(a2, b2)).toBeCloseTo(SERRES, 2);
    expect(d1).toBeGreaterThan(HUG_DIST + 0.3);
  });
  it('le bord de la carte arrête le corps', () => {
    const a = makeWalker(WORLD.halfW - WALKER_R - 0.01, 0, 0), b = makeWalker(WORLD.halfW - WALKER_R - 1.2, 0, 0);
    hug(b, a, false);   // a (au bord) ne câline pas ; b câline : il vient à lui
    expect(a.x).toBeLessThanOrEqual(WORLD.halfW - WALKER_R + 1e-6); expect(gap(a, b)).toBeCloseTo(SERRES, 2);
    // c'est le câliné au bord qui devrait avancer vers l'extérieur : il reste, l'autre n'a fait que 70 %
    const c = makeWalker(WORLD.halfW - WALKER_R - 0.01, 0, 0), d = makeWalker(WORLD.halfW - WALKER_R - 1.2, 0, 0);
    hug(d, c, true); expect(c.x).toBeLessThanOrEqual(WORLD.halfW - WALKER_R + 1e-6);
  });
  it('étreinte (T76) : pour chaque écart, cap et rôle, les deux se serrent à HUG_NEAR le long de l\'axe, décalés de HUG_SIDE, chacun vers sa gauche, face à l\'axe', () => {
    for (const g of [0.6, 1, 1.6, 2.3]) for (const lead of [true, false]) for (const cap of [0, 0.7, 2.4]) {
      const ux = Math.cos(cap), uy = Math.sin(cap), a = makeWalker(-40, -50, cap + 1), b = makeWalker(-40 + g * ux, -50 + g * uy, cap); hug(a, b, lead);
      const dx = b.x - a.x, dy = b.y - a.y;
      expect(dx * ux + dy * uy).toBeCloseTo(HUG_NEAR, 3);
      // b est à la droite de a (et a à la droite de b) : chacun a fait un demi-pas vers sa gauche
      expect(dx * -uy + dy * ux).toBeCloseTo(-HUG_SIDE, 3);
      expect(Math.cos(a.h - cap)).toBeGreaterThan(0.9999); expect(Math.cos(b.h - cap - Math.PI)).toBeGreaterThan(0.9999);
      // celui qui câline a fait 70 % du chemin le long de l'axe
      expect(((b.x - (-40 + g * ux)) * ux + (b.y - (-50 + g * uy)) * uy) / (HUG_NEAR - g)).toBeCloseTo(lead ? 0.3 : 0.7, 2);
    }
  });
  it('étreinte : arrivée ralentie (plus de 5 fois plus lente après HUG_STEP_S que pendant le rapprochement), écart qui ne remonte jamais, puis plus personne ne bouge', () => {
    const a = makeWalker(-40, -50, 0), b = makeWalker(-38.4, -50, Math.PI), ga = hugGoal(a, b.x, b.y, true), gb = hugGoal(b, a.x, a.y, false);
    const pas: number[] = [], ecart: number[] = [];
    for (let i = 0; i < GESTE; i++) { const x = a.x, y = a.y; hugStep(a, ga, i * DT, DT, []); hugStep(b, gb, i * DT, DT, []); pas.push(Math.hypot(a.x - x, a.y - y)); ecart.push(gap(a, b)); }
    const fin = Math.ceil(HUG_NEAR_S1 / DT - 1e-9), queue = pas.slice(APPROCHE, fin + 1), marche = pas.slice(2, APPROCHE - 2);
    expect(Math.min(...marche)).toBeGreaterThan(0.03); expect(Math.max(...queue)).toBeGreaterThan(0); expect(Math.max(...queue)).toBeLessThan(Math.min(...marche) / 5); expect(pas[fin]).toBeLessThan(0.002);
    for (let i = 1; i < GESTE; i++) expect(ecart[i]).toBeLessThanOrEqual(ecart[i - 1] + 1e-9);
    for (let i = fin + 1; i < GESTE; i++) expect(pas[i]).toBe(0);
    expect(a.vx).toBe(0); expect(a.vy).toBe(0);
    // la place annoncée aux autres téléphones est celle où le corps s'arrête
    const pa = hugPlace(ga); expect(Math.hypot(a.x - pa.x, a.y - pa.y)).toBeLessThan(1e-6);
  });
  it('étreinte : lois du temps (hugNear de 0 à 1 entre HUG_NEAR_S0 et HUG_NEAR_S1, sans retour ; hugApart part de zéro ; hugSkew borné)', () => {
    expect(hugNear(0)).toBe(0); expect(hugNear(HUG_NEAR_S0)).toBe(0); expect(hugNear((HUG_NEAR_S0 + HUG_NEAR_S1) / 2)).toBeCloseTo(0.5, 6); expect(hugNear(HUG_NEAR_S1)).toBe(1); expect(hugNear(HUG_GESTURE_S)).toBe(1);
    for (let t = DT; t <= HUG_GESTURE_S; t += DT) expect(hugNear(t)).toBeGreaterThanOrEqual(hugNear(t - DT));
    expect(HUG_NEAR_S1).toBeGreaterThan(HUG_STEP_S); expect(HUG_NEAR_S1).toBeLessThan(HUG_GESTURE_S - 0.5);
    expect(hugApart(0)).toBe(0); expect(hugApart(HUG_APART_S / 2)).toBeCloseTo(HUG_APART_V / 2, 6); expect(hugApart(HUG_APART_S)).toBe(HUG_APART_V); expect(hugApart(9)).toBe(HUG_APART_V);
    for (let t = DT; t < HUG_APART_S; t += DT) expect(hugApart(t)).toBeGreaterThan(hugApart(t - DT));
    expect(hugSkew(SERRES, HUG_GESTURE_S)).toBeCloseTo(Math.atan2(HUG_SIDE, HUG_NEAR), 6); expect(hugSkew(1, 0)).toBe(0); expect(hugSkew(0, 1)).toBeLessThan(1.2);
  });
  it('étreinte : déjà plus près que HUG_NEAR, personne n\'avance ni ne recule le long de l\'axe', () => {
    const a = makeWalker(-40, -50, 0), b = makeWalker(-39.8, -50, Math.PI); hug(a, b);
    expect(b.x - a.x).toBeCloseTo(0.2, 5); expect(a.y - b.y).toBeCloseTo(HUG_SIDE, 3);
  });
  it('étreinte : un obstacle fixe du côté du pas de côté arrête le corps, il n\'y entre pas (contrôle : sans lui, le pas de côté est fait)', () => {
    const c = STATICS.find((s): s is Extract<StaticShape, { kind: 'circle' }> => s.kind === 'circle' && s.r > 0.5 && s.r < 1.5 && Math.abs(s.x) < 60 && Math.abs(s.y) < 100)!;
    // l'axe du couple longe le cercle : celui qui câline s'arrête à 1 cm du contact, sa gauche est du côté du cercle
    const y0 = c.y - c.r - WALKER_R - 0.01, jouer = (x0: number, y: number) => { const a = makeWalker(x0 - 0.3, y, 0), b = makeWalker(x0 + 0.5, y, Math.PI); let pres = 9;
      const ga = hugGoal(a, b.x, b.y, true), gb = hugGoal(b, a.x, a.y, false);
      for (let i = 0; i < GESTE; i++) { hugStep(a, ga, i * DT, DT, []); hugStep(b, gb, i * DT, DT, []); pres = Math.min(pres, Math.hypot(a.x - c.x, a.y - c.y)); }
      return { pres, cote: a.y - y }; };
    const r = jouer(c.x - 0.7 * (0.8 - HUG_DIST) + 0.3 - 0.7 * (HUG_DIST - HUG_NEAR), y0), libre = jouer(-40, -50);
    expect(libre.cote).toBeCloseTo(HUG_SIDE / 2, 3);
    expect(r.pres).toBeGreaterThanOrEqual(c.r + WALKER_R - 0.02); expect(r.cote).toBeLessThan(HUG_SIDE / 2 - 0.02);
  });
  it('étreinte : une voiture du côté du pas de côté arrête le corps (contrôle : sans voiture, le pas de côté est fait)', () => {
    const jouer = (cars: Parameters<typeof hugStep>[4]) => { const a = makeWalker(-40.3, -50, 0), b = makeWalker(-39.5, -50, Math.PI), ga = hugGoal(a, b.x, b.y, true), gb = hugGoal(b, a.x, a.y, false);
      for (let i = 0; i < GESTE; i++) { hugStep(a, ga, i * DT, DT, cars); hugStep(b, gb, i * DT, DT, cars); } return a.y + 50; };
    // voiture le long de l'axe, à gauche de celui qui câline : son flanc à 1 cm du corps
    const libre = jouer([]), flanc = 50 - WALKER_R - 0.01; let large = 0.5;
    while (large < 1.5 && jouer([makeCar(-40, -flanc + large, 0)]) < libre - 1e-4) large += 0.02;
    const gene = jouer([makeCar(-40, -flanc + large - 0.03, 0)]);
    expect(libre).toBeCloseTo(HUG_SIDE / 2, 3); expect(large).toBeLessThan(1.5); expect(gene).toBeLessThan(libre - 0.01); expect(gene).toBeGreaterThan(-0.05);
  });
  it('relâchés : deux corps serrés s\'écartent sans à-coup jusqu\'à HUG_PART en HUG_PART_S au plus, et n\'entrent pas dans un obstacle', () => {
    const a = makeWalker(-40, -50, 0), b = makeWalker(-38.8, -50, Math.PI); hug(a, b);
    const pas: number[] = []; let n = 0;
    for (; n < 60 && gap(a, b) < HUG_PART; n++) { const d = gap(a, b), ax = a.x, ay = a.y; hugPart(a, b.x, b.y, n * DT, DT, []); hugPart(b, ax, ay, n * DT, DT, []); pas.push(gap(a, b) - d); }
    expect(n * DT).toBeLessThanOrEqual(HUG_PART_S); expect(gap(a, b)).toBeGreaterThanOrEqual(HUG_PART); expect(pas[0]).toBe(0); expect(pas[1]).toBeLessThan(0.002);
    expect(Math.max(...pas)).toBeLessThanOrEqual(HUG_APART_V * DT + 1e-9); for (const p of pas) expect(p).toBeGreaterThanOrEqual(0);
    const c = STATICS.find((s): s is Extract<StaticShape, { kind: 'circle' }> => s.kind === 'circle' && s.r > 0.5 && s.r < 1.5 && Math.abs(s.x) < 60 && Math.abs(s.y) < 100)!;
    // dos au cercle : le corps ne recule pas dedans
    const e = makeWalker(c.x - c.r - WALKER_R - 0.01, c.y, Math.PI), f = makeWalker(e.x - 0.34, c.y, 0);
    for (let i = 0; i < 40; i++) hugPart(e, f.x, f.y, i * DT, DT, []);
    expect(Math.hypot(e.x - c.x, e.y - c.y)).toBeGreaterThanOrEqual(c.r + WALKER_R - 0.02);
  });
  it('étreinte : le même départ donne les mêmes positions, au bit près', () => {
    const jouer = () => { const a = makeWalker(-12.3, 31.7, 0.4), b = makeWalker(-11.1, 32.2, 2); hug(a, b); return [a.x, a.y, a.h, b.x, b.y, b.h]; };
    expect(jouer()).toEqual(jouer());
  });
  it('cible qui bouge : le but figé garde l\'écart borné, personne ne se croise', () => {
    const a = makeWalker(-40, -50, 0), b = makeWalker(-38.5, -50, Math.PI), ga = hugGoal(a, b.x, b.y, true), gb = hugGoal(b, a.x, a.y, false);
    for (let i = 0; i < 60; i++) { b.y += 2 * DT; hugStep(a, ga, i * DT, DT, []); hugStep(b, gb, i * DT, DT, []); }
    // (depuis T76 le corps écarté de moins de HUG_NEAR_MAX de sa place y revient : l'étreinte tient)
    expect(gap(a, b)).toBeLessThan(1.5 + 0.2); expect(gap(a, b)).toBeGreaterThan(Math.hypot(HUG_NEAR, HUG_SIDE) - 0.01); expect(b.x).toBeGreaterThan(a.x);
  });
});
