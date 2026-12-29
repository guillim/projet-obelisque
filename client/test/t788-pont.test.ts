// T788 (B1175) : la circulation sur le pont de la Concorde, lieu `bourbon` ouvert (demi-tour) et fermé (comme avant).
import { afterEach, describe, expect, test } from 'vitest';
import { aiTakeable, followAi, makeTraffic, stepTraffic, voieDe, type AiCar } from '@shared/traffic';
import { dansTour, pontOuvert, TOUR_V, voieTournee } from '@shared/demi-tour';
import { fermerZone, GATES, lanePoint, LANES, LANES_AVANT, ouvrirZone } from '@shared/world';
import { fonduBout } from '../src/cars-bouts';

const DT = 1 / 60, pont = voieTournee(LANES[0], 0);
const pose = (c: AiCar) => ({ x: c.st.x, y: c.st.y, h: c.st.h, s: c.s });
/** Une seule voiture, posée sur la file 0 à `avant` m du milieu du demi-tour. */
const milieu = (() => { let i = 0; while (!(LANES[0].saut[i] && LANES[0].y[i] < -250)) i++; return (i + 0.5) * LANES[0].L / LANES[0].n; })();
function seule(avant: number): AiCar[] { const t = makeTraffic(14).slice(0, 1); t[0].s = milieu - avant; return t; }
const LIEU = { nom: 'essai-pont', aire: [], solides: [], trottoirs: [], pietons: true } as unknown as Parameters<typeof ouvrirZone>[0];
afterEach(() => fermerZone(LIEU.nom, 1));

describe('T788 : demi-tour sur le pont', () => {
  test('la file garde sa longueur, ses points et ses abscisses ; hors du demi-tour, la même place', () => {
    expect([pont.L, pont.n]).toEqual([LANES[0].L, LANES[0].n]); expect(pont).not.toBe(LANES[0]);
    let change = 0;
    for (let i = 0; i < pont.n; i++) if (pont.x[i] !== LANES[0].x[i] || pont.y[i] !== LANES[0].y[i]) { change++; expect(dansTour(0, i * pont.L / pont.n)).toBe(true); expect(pont.y[i]).toBeLessThan(-285); expect(pont.y[i]).toBeGreaterThan(-303); }
    expect(change).toBeGreaterThan(10);
    expect(voieTournee(LANES[1], 1)).toBe(LANES[1]); expect(voieTournee(LANES_AVANT[0], 0)).toBe(LANES_AVANT[0]);
  });

  // plus grand pas et plus petite taille d'une voiture qui passe le bout du pont
  const passer = (tour: boolean) => {
    const t = seule(70), c = t[0]; let pas = 0, taille = 1, cap = 0, vite = 0, a = pose(c);
    stepTraffic(t, [], DT, [], true, tour); a = pose(c);
    for (let k = 0; k < 60 * 40 && !(c.s > milieu + 60); k++) {
      stepTraffic(t, [], DT, [], true, tour); const b = pose(c);
      pas = Math.max(pas, Math.hypot(b.x - a.x, b.y - a.y)); cap = Math.max(cap, Math.abs(Math.atan2(Math.sin(b.h - a.h), Math.cos(b.h - a.h))));
      if (Math.abs(b.s - milieu) < 5) vite = Math.max(vite, c.v);
      taille = Math.min(taille, fonduBout(0, c.s, c.v, voieDe(c))); a = b;
    }
    expect(c.s).toBeGreaterThan(milieu + 60);
    return { pas, taille, cap, vite };
  };
  test('ouvert : ni saut ni effacement, à 4 m/s ; fermé : elle s’efface et saute comme avant', () => {
    const o = passer(true), f = passer(false); console.log('ouvert', o, 'fermé', f);
    expect(o.pas).toBeLessThan(0.23); expect(o.taille).toBe(1); expect(o.cap).toBeLessThan(0.02); expect(o.vite).toBeLessThan(TOUR_V + 0.1);
    expect(f.pas).toBeGreaterThan(9); expect(f.taille).toBe(0);
  });

  test('le lieu s’ouvre ou se ferme pendant qu’une voiture tourne : elle ne change pas de place', () => {
    for (const avant of [25, 12, 8, 4, 1, -4, -8, -15]) for (const tour of [true, false]) {
      const t = seule(60), c = t[0]; for (let k = 0; k < 4000 && c.s < milieu - avant; k++) stepTraffic(t, [], DT, [], true, tour);
      let a = pose(c), pas = 0; const change = () => { for (let k = 0; k < 1500; k++) { stepTraffic(t, [], DT, [], true, !tour); const b = pose(c); pas = Math.max(pas, Math.hypot(b.x - a.x, b.y - a.y)); a = b; } };
      change();
      if (tour) expect(pas).toBeLessThan(0.23);
      expect(c.tour).toBe(!tour);
    }
  });

  test('quelqu’un dans le demi-tour l’arrête, pare-chocs à plus de 1,5 m ; parti, elle repart', () => {
    const p = { x: 0, y: 0, h: 0 };
    for (const d of [-6, 0, 6]) {
      lanePoint(pont, milieu + d, p); const t = seule(50), c = t[0], q = { x: p.x, y: p.y }; let mini = 99;
      for (let k = 0; k < 60 * 30; k++) { stepTraffic(t, [], DT, [q], true, true); mini = Math.min(mini, Math.hypot(c.st.x - q.x, c.st.y - q.y)); }
      expect(c.v).toBe(0); expect(mini).toBeGreaterThan(3.7);
      for (let k = 0; k < 60 * 20; k++) stepTraffic(t, [], DT, [], true, true);
      expect(c.s).toBeGreaterThan(milieu + 20);
    }
  });

  test('30 min : jamais deux voitures l’une dans l’autre sur le pont ; la place perd moins de 6 % de passages', () => {
    const tours = (tour: boolean) => {
      const t = makeTraffic(14); let fait = 0, proche = 99;
      for (let k = 0; k < 30 * 3600; k++) {
        const av = t.map(c => c.s); stepTraffic(t, [], DT, [], true, tour);
        t.forEach((c, i) => { if (c.lane === 0) fait += (c.s - av[i] + LANES[0].L) % LANES[0].L; });
        if (tour) { const P = t.filter(c => c.st.y < -240); for (let i = 0; i < P.length; i++) for (let j = 0; j < i; j++) proche = Math.min(proche, Math.hypot(P[i].st.x - P[j].st.x, P[i].st.y - P[j].st.y)); }
      }
      return { fait, proche };
    };
    const o = tours(true), f = tours(false); console.log('perte', 1 - o.fait / f.fait, 'écart mini', o.proche);
    expect(o.proche).toBeGreaterThan(5); expect(1 - o.fait / f.fait).toBeLessThan(0.06);
  });

  test('le serveur tourne, la page non (porte fermée, ou page d’avant) : l’écart d’abscisse reste sous le rappel franc de 30 m', () => {
    const srv = makeTraffic(14), page = makeTraffic(14); let max = 0;
    for (let k = 0; k < 10 * 3600; k++) {
      // le relais émet 15 fois par seconde ; la page suit le dernier état reçu à chaque pas
      if (k % 4 === 0) stepTraffic(srv, [], 4 * DT, [], true, true);
      stepTraffic(page, [], DT, [], false, false);
      page.forEach((c, i) => { followAi(c, srv[i].s); if (k > 600) { const L = LANES[c.lane].L, d = Math.abs(c.s - srv[i].s); max = Math.max(max, Math.min(d, L - d)); } });
    }
    console.log('écart max', max); expect(max).toBeLessThan(5);
  });

  test('la porte du pont commande le demi-tour ; sur le pont, on ne prend pas une voiture', () => {
    expect(pontOuvert()).toBe(false); ouvrirZone(LIEU, 1); expect(pontOuvert()).toBe(true); fermerZone(LIEU.nom, 1); expect(pontOuvert()).toBe(false);
    const c = seule(0)[0]; Object.assign(c, { v: 0 });
    Object.assign(c.st, { x: -5, y: GATES[1].y - 5 }); expect(aiTakeable(c, -4, c.st.y)).toBe(false);
    c.st.y = GATES[1].y + 5; expect(aiTakeable(c, -4, c.st.y)).toBe(true);
  });
});
