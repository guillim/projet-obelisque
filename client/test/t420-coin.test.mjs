// T420 — suites de T194 : personne n'est renversé par la circulation, aucune voiture ne s'arrête à moitié rapetissée au coin
// Saint-Honoré ni n'apparaît sur quelqu'un.
import { afterAll, describe, expect, test } from 'vitest';
import { LANES, PARKED_R } from '@shared/world';
import { choisirVoies, COIN_MAX_S, makeTraffic, stepTraffic } from '@shared/traffic';
import { fonduBout } from '../src/cars-bouts';

const DT = 1 / 60;
afterAll(() => choisirVoies([], 3));
const flotte = () => { choisirVoies([], 3); return makeTraffic(14); };
/** La règle de renversement du jeu (jeu/pas.ts) : voiture à 2,5 m/s ou plus, centre à moins de √3,2 m, qui avance vers la personne. */
const renverse = (c, p) => { const dx = p.x - c.st.x, dy = p.y - c.st.y; return c.gone === 0 && c.v >= 2.5 && dx * dx + dy * dy < 3.2 && dx * c.st.vx + dy * c.st.vy > 0; };
/** Écart entre le corps d'une personne (ou le centre d'un rond de voiture, `r`) et la caisse (trois ronds). */
const ecart = (c, p, r) => Math.min(...[-1.35, 0, 1.35].map(o => Math.hypot(c.st.x + Math.cos(c.st.h) * o - p.x, c.st.y + Math.sin(c.st.h) * o - p.y))) - PARKED_R - r;
const rampe = c => c.gone === 0 && c.st.y > 345 && fonduBout(c.lane, c.s) < 1;

describe('T420 : personne renversée sur la voie', () => {
  for (const [x, y] of [[0, 250], [0, 322], [8.9, 352.9], [-8.9, 352.9]]) test(`debout en (${x} ; ${y}), 10 min : aucune voiture ne le renverse`, () => {
    const t = flotte(), p = { x, y };
    let coups = 0, arrets = 0;
    for (let k = 0; k < 10 * 3600; k++) { stepTraffic(t, [], DT, [p]); for (const c of t) { if (renverse(c, p)) coups++; if (c.v === 0 && c.gone === 0) arrets++; } }
    expect(coups).toBe(0); expect(arrets).toBeGreaterThan(0);
  }, 60_000);
});

describe('T420 : la sortie du coin prise', () => {
  const cas = [
    ['debout en (-7,6 ; 350,6)', { x: -7.6, y: 350.6 }, false], ['debout en (-10,5 ; 351,5)', { x: -10.5, y: 351.5 }, false],
    ['debout en (-20 ; 352)', { x: -20, y: 352 }, false], ['debout en (-21,8 ; 352)', { x: -21.8, y: 352 }, false],
    ['ma voiture arrêtée en (-20,5 ; 352)', { x: -20.5, y: 352 }, true],
  ];
  for (const [nom, p, auto] of cas) test(`${nom} : ni voiture naine à l'arrêt, ni apparition dessus ; le reste roule et tout repart`, () => {
    const t = flotte(), obstacles = auto ? [p] : [], gens = auto ? [] : [p];
    // il arrive quand aucune voiture n’est à 25 m
    while (t.some(c => Math.hypot(c.st.x - p.x, c.st.y - p.y) < 25)) stepTraffic(t, [], DT, []);
    let naines = 0, pousse = 0, retenues = 0, avant = 0;
    for (let k = 0; k < 12 * 3600; k++) {
      const s = t.map(c => c.s);
      stepTraffic(t, obstacles, DT, gens);
      t.forEach((c, i) => {
        // arrêtée à moitié rapetissée (plus d'un tiers de seconde de suite se voit)
        if (rampe(c) && c.v < 0.3) naines++;
        // corps de 0,42 m, ou l'autre voiture : rien ne le touche en roulant, ni n'apparaît dessus
        if (c.gone === 0 && ecart(c, p, auto ? PARKED_R : 0.42) < 0 && (c.v > 2.5 || rampe(c))) pousse++;
        if (c.gone === 0 && c.v === 0 && c.st.y > 345 && c.st.x > 12) retenues++;
        if (k > 10 * 3600 && c.lane === 0 && c.gone === 0) avant += (c.s - s[i] + LANES[0].L) % LANES[0].L;
      });
    }
    console.log(nom, naines, pousse, Math.round(avant), retenues, JSON.stringify(t.map(c => [c.lane, c.gone > 0 ? "parti" : c.st.x.toFixed(0) + "," + c.st.y.toFixed(0), c.v.toFixed(1)])));
    expect(naines).toBeLessThan(20); expect(pousse).toBe(0);
    // qui reste dans la sortie ne bloque pas la place : la file 0 roule encore au bout de 10 min
    if (p.x < -19) expect(avant).toBeGreaterThan(200);
    if (p.x < -19) expect(retenues).toBeGreaterThan(0);
    // il s'en va : toutes les voitures reviennent et roulent
    const fait = t.map(() => 0);
    for (let k = 0; k < 4 * 3600; k++) { const s = t.map(c => c.s); stepTraffic(t, [], DT, []); t.forEach((c, i) => { if (k > 3 * 3600) fait[i] += (c.s - s[i] + LANES[c.lane].L) % LANES[c.lane].L; }); }
    expect(t.every(c => c.gone === 0)).toBe(true); expect(Math.min(...fait)).toBeGreaterThan(100);
  }, 90_000);

  test('une page jointe à un serveur d’avant T420 garde ses règles (ni garde ni couloir élargi)', () => {
    // vo 2 : la voiture ne s'arrête que pour qui est sur son chemin, au-delà du saut, comme ce serveur
    choisirVoies([], 3); const t = makeTraffic(14); choisirVoies(t, 2); let sauts = 0;
    for (let k = 0; k < 6 * 3600; k++) { const x = t.map(c => c.st.x); stepTraffic(t, [], DT, [{ x: -21.8, y: 352 }]); t.forEach((c, i) => { if (x[i] > 15 && c.st.x < -15 && c.st.y > 345) sauts++; }); }
    expect(sauts).toBeGreaterThan(0);
  }, 90_000);
});

// T424 — la personne arrive quand une voiture est déjà dans la rampe (avant ou après le saut), à chaque instant de celle-ci.
describe('T424 : arrivée dans la sortie pendant qu’une voiture est dans la rampe', () => {
  for (const [lane, x, y] of [[0, -20.5, 352], [0, -16, 352], [1, -20.5, 355.2], [1, -16, 355.2]]) test(`(${x} ; ${y}) : aucune voiture arrêtée réduite, aucune retenue avant le saut`, () => {
    const p = { x, y };
    choisirVoies([], 3);
    const l = LANES[lane], J = (l.saut.findIndex((v, i) => v && l.y[i] > 300 && Math.abs(l.x[i]) > 10) + 0.5) * l.L / l.n;
    let naines = 0, attente = 0, arrivees = 0;
    for (let q = 6; q >= -6; q -= 0.2) {
      // une voiture de la file à q m du saut (négatif : déjà passée), les autres au loin
      const t = makeTraffic(14), c = t.find(c => c.lane === lane);
      for (const o of t) if (o !== c && o.lane === lane && Math.abs(((o.s - J + l.L * 1.5) % l.L) - l.L / 2) < 60) o.s = (o.s + 120) % l.L;
      c.s = (J - q + l.L) % l.L; c.v = 4.7;
      stepTraffic(t, [], DT, []);
      // il n’entre pas dans la caisse
      if (ecart(c, p, 0.42) < 0.3) continue;
      arrivees++;
      let arrete = 0;
      for (let k = 0; k < 40 * 60; k++) {
        stepTraffic(t, [], DT, [p]);
        for (const o of t) if (o.gone === 0 && o.v < 0.05 && fonduBout(o.lane, o.s, o.wait < COIN_MAX_S ? o.v : Infinity) < 0.99) naines++;
        const d = ((J - c.s) % l.L + l.L) % l.L;
        arrete = c.gone === 0 && c.v < 0.05 && d < 4 ? arrete + 1 : 0; attente = Math.max(attente, arrete);
      }
    }
    expect(arrivees).toBeGreaterThan(20); expect(naines).toBe(0); expect(attente).toBeLessThan(60);
  }, 120_000);

  test('qui freine dans la rampe regrandit sans saut ; au train du coin, la rampe est la même', () => {
    choisirVoies([], 3);
    const l = LANES[0], J = (l.saut.findIndex((v, i) => v && l.y[i] > 300 && Math.abs(l.x[i]) > 10) + 0.5) * l.L / l.n;
    for (const d of [1.5, 3]) {
      expect(fonduBout(0, J - d, 4.7)).toBe(fonduBout(0, J - d));
      expect(fonduBout(0, J - d, 0)).toBe(1);
      for (let v = 0; v < 5; v += 0.1) expect(Math.abs(fonduBout(0, J - d, v + 0.1) - fonduBout(0, J - d, v))).toBeLessThan(0.06);
    }
  });
});
