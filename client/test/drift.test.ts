// Frein à main, dérapage, tonneau (shared/drift.ts) : règles, sans rendu.
import { describe, expect, it } from 'vitest';
import { DEFAULT_CAR, F1_CAR, makeCar, MOTO_CAR, stepCar, type CarConfig } from '@shared/car';
import { charge, derapage, PATINE_V, patine, ROULE_S, stepPatine, stepRoule } from '@shared/drift';
import { IMPACTS_HS, SECOUSSE_S, secousse, TONNEAU, type Degats } from '@shared/explosion';
import { aPlat, faussee, heurte, retro, ROULE, tole, vitre, V_D, V_G, FL_D, FL_G } from '@shared/dommages';

const DT = 1 / 60;
/** Virage à v m/s sur la place vide, volant à `st`, frein à main de 0 à `hb` s, gaz à fond ; ce qui arrive en `T` s. */
function virage(c: CarConfig, v: number, st: number, hb: number, T = 2) {
  const s = makeCar(0, -60, 0); s.x = -60; s.y = 60; s.h = 0; s.vx = v; s.vf = v; const d = derapage(); let bascule = -1, angle = 0, qmax = 0;
  for (let k = 0; k < T / DT; k++) {
    if (stepRoule(d, s, c, DT)) continue;
    const inp = { steer: st, throttle: 1, brake: 0, handbrake: k * DT < hb };
    s.x = -60; s.y = 60; stepCar(s, inp, c, DT); if (charge(d, s, inp, c, DT) && bascule < 0) bascule = k * DT;   // sur place : aucun obstacle en route
    angle = Math.max(angle, Math.abs(Math.atan2(s.slip, s.vf))); qmax = Math.max(qmax, d.q);
  }
  return { bascule, angle: angle * 180 / Math.PI, s, d, qmax };
}
const TOUS = [['voiture', DEFAULT_CAR], ['monoplace', F1_CAR], ['moto', MOTO_CAR]] as const;

describe('frein à main et tonneau', () => {
  it('le frein à main met la voiture en travers dans un virage, bien plus que le volant seul', () => {
    for (const [n, c] of TOUS) { const sans = virage(c, 18, 0.7, 0), avec = virage(c, 18, 0.7, 1.2); expect(sans.angle, n).toBeLessThan(16); expect(avec.angle, n).toBeGreaterThan(24); expect(avec.bascule, n).toBe(-1); }
  });
  it('jamais de tonneau sans frein à main, si vite et si court que l\'on tourne', () => {
    for (const [n, c] of TOUS) for (let v = 5; v <= c.maxSpeed; v += 3) for (const st of [0.5, 1]) expect(virage(c, v, st, 0).bascule, `${n} ${v}`).toBe(-1);
  });
  it('trop serré à grande vitesse : elle bascule ; en virage large, ou moins vite, elle ne fait que déraper', () => {
    for (const [c, vite, lent] of [[DEFAULT_CAR, 30, 20], [F1_CAR, 38, 22], [MOTO_CAR, 32, 16]] as const) {
      const r = virage(c, vite, 1, 2); expect(r.bascule).toBeGreaterThan(0.25); expect(r.bascule).toBeLessThan(1.2);
      expect(virage(c, lent, 1, 2).bascule).toBe(-1); expect(virage(c, vite, 0.35, 2).bascule).toBe(-1);
    }
  });
  it('un coup de frein à main bref ne fait jamais basculer ; levée sur deux roues puis relâchée à temps, elle se repose', () => {
    expect(virage(DEFAULT_CAR, 32, 1, 0.3).bascule).toBe(-1);
    const t = virage(DEFAULT_CAR, 30, 1, 2).bascule, r = virage(DEFAULT_CAR, 30, 1, t - 0.06); expect(r.bascule).toBe(-1); expect(r.qmax).toBeGreaterThan(0.02); expect(r.d.q).toBe(0);
  });
  it('en tonneau : elle roule vers l\'extérieur du virage, en travers de sa route, freinée, sans reprendre ; puis elle se conduit à nouveau', () => {
    for (const st of [1, -1]) {
      const s = makeCar(-60, 60, 0); s.vx = 28; s.vf = 28; const d = derapage(), inp = { steer: st, throttle: 1, brake: 0, handbrake: true };
      let n = 0; while (!charge(d, s, inp, DEFAULT_CAR, DT) && n++ < 200) { s.x = -60; s.y = 60; stepCar(s, inp, DEFAULT_CAR, DT); }
      expect(d.sg).toBe(st); expect(Math.sign(s.slip)).toBe(-st);   // virage à gauche : elle part vers la droite, le côté gauche se lève
      const v0 = Math.hypot(s.vx, s.vy); let k = 0; while (stepRoule(d, s, DEFAULT_CAR, DT)) k++;
      expect(k * DT).toBeCloseTo(ROULE_S, 1); const v1 = Math.hypot(s.vx, s.vy); expect(v1).toBeLessThan(v0 - 7); expect(Math.abs(s.slip)).toBeGreaterThan(v1 * 0.95);
      expect(charge(d, s, inp, DEFAULT_CAR, DT)).toBe(false); expect(stepRoule(d, s, DEFAULT_CAR, DT)).toBe(false);
      const p = secousse(ROULE_S / 2, 20, 0, d.sg, TONNEAU, 0.5, { z: 0, rx: 0, rz: 0, cx: 0, cz: 0, tonneau: false }); expect(Math.sign(p.rx)).toBe(st); expect(p.z).toBeGreaterThan(1); expect(SECOUSSE_S).toBeGreaterThan(ROULE_S);
    }
  });
  it('les dégâts : flancs, vitres, rétroviseur, jamais un pneu ni la direction ; elle roule encore après un ou deux, le troisième en fait une épave', () => {
    const d: Degats = new Map(); expect(heurte(d, 1, 0, 1, 40, ROULE, 0)).toBe(false); const m = d.get(1)!.m;
    expect(tole(m, FL_D)).toBe(2); expect(tole(m, FL_G)).toBe(1); expect(vitre(m, V_D)).toBe(2); expect(vitre(m, V_G)).toBe(1); expect(retro(m, 1)).toBe(true); expect(faussee(m)).toBe(0); for (let k = 0; k < 4; k++) expect(aPlat(m, k)).toBe(false);
    expect(heurte(d, 1, 0, -1, 30, ROULE, 2)).toBe(false); expect(heurte(d, 1, 0, 1, 12, ROULE, 4)).toBe(true); expect(d.get(1)!.n).toBe(IMPACTS_HS);
  });
});

describe('drift sur place : à l\'arrêt, frein à main et gaz', () => {
  /** Au milieu d'une place vide (60 ; 20 : loin de tout), n pas avec ces commandes. */
  const jouer = (c: CarConfig, n: number, inp: { steer: number; throttle: number; brake?: number; handbrake?: boolean }, v = 0) => {
    const s = makeCar(40, 0, 0.4, c === MOTO_CAR), p = patine(), av = c.wheelbase / 2; s.vx = Math.cos(0.4) * v; s.vy = Math.sin(0.4) * v; s.vf = v;
    const x0 = s.x + Math.cos(s.h) * av, y0 = s.y + Math.sin(s.h) * av; let tours = 0, ecart = 0, k = 0;
    const pas = (i: { steer: number; throttle: number; brake?: number; handbrake?: boolean }) => { const h = s.h, q = { brake: 0, handbrake: true, ...i }; if (!stepPatine(p, s, q, c, DT)) stepCar(s, q, c, DT); tours += (s.h - h) / (2 * Math.PI); };
    for (; k < n; k++) { pas(inp); ecart = Math.max(ecart, Math.hypot(s.x + Math.cos(s.h) * av - x0, s.y + Math.sin(s.h) * av - y0)); }
    return { s, p, tours, ecart, pas };
  };
  it('volant tourné : elle tourne autour de ses roues avant, l\'arrière chasse, du côté du volant ; un tour en deux secondes environ', () => {
    for (const [n, c] of TOUS) for (const st of [1, -1]) {
      const r = jouer(c, 240, { steer: st, throttle: 1 }); expect(r.tours * st, n).toBeGreaterThan(1.6); expect(r.tours * st, n).toBeLessThan(2.4);
      expect(r.ecart, n).toBeLessThan(0.6); expect(Math.sign(r.s.slip), n).toBe(-st); expect(r.p.k).toBeGreaterThan(0.95);
    }
  });
  it('volant droit : les roues patinent, elle reste sur place, sans tourner', () => {
    for (const [n, c] of TOUS) { const r = jouer(c, 180, { steer: 0, throttle: 1 }); expect(r.p.on, n).toBe(true); expect(r.ecart, n).toBeLessThan(0.05); expect(r.tours, n).toBe(0); }
  });
  it('se dose au joystick : moins de volant ou de gaz, elle tourne moins vite ; pouce en diagonale (0,62 et 0,66) : plein effet', () => {
    expect(jouer(DEFAULT_CAR, 240, { steer: 0.62, throttle: 0.66 }).tours).toBeGreaterThan(1.6);
    const plein = jouer(DEFAULT_CAR, 200, { steer: 1, throttle: 1 }).tours; expect(jouer(DEFAULT_CAR, 200, { steer: 0.3, throttle: 1 }).tours).toBeLessThan(plein * 0.6); expect(jouer(DEFAULT_CAR, 200, { steer: 1, throttle: 0.36 }).tours).toBeLessThan(plein * 0.6);
  });
  it('sans gaz, sans frein à main, ou en freinant, rien ne patine ; lancée, c\'est le dérapage ordinaire', () => {
    for (const inp of [{ steer: 1, throttle: 0 }, { steer: 1, throttle: 1, handbrake: false }, { steer: 1, throttle: 1, brake: 1 }]) expect(jouer(DEFAULT_CAR, 5, inp).p.k).toBe(0);
    expect(jouer(DEFAULT_CAR, 60, { steer: 1, throttle: 1 }, PATINE_V + 8).p.k).toBe(0);
  });
  it('frein à main lâché, gaz tenus : elle cesse de tourner et part devant elle', () => {
    for (const [n, c] of TOUS) { const r = jouer(c, 150, { steer: 1, throttle: 1 }); for (let k = 0; k < 60; k++) r.pas({ steer: 0, throttle: 1, handbrake: false });
      const h = r.s.h; r.pas({ steer: 0, throttle: 1, handbrake: false }); expect(r.p.on, n).toBe(false); expect(r.p.k).toBe(0); expect(Math.abs(r.s.h - h), n).toBeLessThan(0.01); expect(r.s.vf, n).toBeGreaterThan(6); expect(Math.abs(r.s.slip), n).toBeLessThan(0.5); }
  });
  it('contre un mur, elle ne le traverse pas et ne s\'emballe pas', () => {
    const s = makeCar(0, -9, Math.PI / 2), p = patine();   // au pied de l'obélisque
    for (let k = 0; k < 600; k++) { stepPatine(p, s, { steer: 1, throttle: 1, brake: 0, handbrake: true }, DEFAULT_CAR, DT); expect(Math.hypot(s.vx, s.vy)).toBeLessThan(12); }
    expect(Math.hypot(s.x, s.y)).toBeGreaterThan(4);
  });
});
