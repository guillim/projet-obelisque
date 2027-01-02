// T1440 : le guide du Grand Prix. La route contre le vrai moteur des lieux (`lieu/chaine-reelle.mjs`) : elle reste sur la chaussée, à l'écart
// des solides, une voiture la roule et la marche arrive à portée d'ENTRER ; chevrons, égarement, et la machine (fin, panne, temps). Pas d'écran.
import { describe, expect, it, vi } from 'vitest';

const M = vi.hoisted(() => ({ cars: [], pedSt: [{ x: 0, y: 0 }], remotes: [], net: { online: false } }));
vi.mock('../src/jeu/monde', () => ({ cars: M.cars, pedSt: M.pedSt, PED_N: 1 }));
vi.mock('../src/jeu/reseau', () => ({ remotes: M.remotes }));
vi.mock('../src/net', () => ({ net: M.net }));
vi.mock('../src/jeu/explosions', () => ({ placeLibre: () => true, aSaPlace: () => {} }));
import { DEFAULT_CAR, makeCar, stepCar } from '@shared/car';
import { COURSE, devantPorte, presPorte, TOUTES_CABINES } from '@shared/passage';
import { AI_CARS, spawnPoint } from '@shared/proto';
import { makeTraffic, stepTraffic } from '@shared/traffic';
import { DEFAULT_WALKER, makeWalker, stepWalker } from '@shared/walker';
import { laneLength, lanePoint, LANES, STATICS, surfaceAt } from '@shared/world';
import { CHEVRONS, creerGuide, DIT_S, FIN_M, GARE, INDISPO_S, libre, LIMITE_S, PAS_M, POINTS, RESTE_GARE, routeNeuve, tracer } from '../src/jeu/guide-plan';
import { aller, B, DT, rester } from './lieu/chaine-reelle.mjs';

const chemin = i => { const l = []; for (let j = i; j >= 0; j = POINTS[j][2]) l.push([POINTS[j][0], POINTS[j][1]]); return l; };
const DEPART = spawnPoint(0), RANG_DEPART = POINTS.findIndex(([x, y]) => x === 28 && y === -58);
/** Le tracé depuis le départ, le point de départ compris. */
const ROUTE = [[DEPART[0], DEPART[1]], ...chemin(RANG_DEPART)];
/** Le point le plus proche d'un solide : la distance, de près en près. */
const degagement = (x, y) => STATICS.reduce((m, s) => {
  if (s.tag === 'ouv-lisse') return m;
  if (s.kind === 'circle') return Math.min(m, Math.hypot(x - s.x, y - s.y) - s.r);
  const ca = s.ca ?? 1, sa = s.sa ?? 0, u = Math.abs((x - s.x) * ca + (y - s.y) * sa) - s.hw, v = Math.abs((y - s.y) * ca - (x - s.x) * sa) - s.hh;
  return Math.min(m, Math.hypot(Math.max(u, 0), Math.max(v, 0)) + Math.min(0, Math.max(u, v)));
}, 9);
const long = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);

describe('la route du guide du Grand Prix (T1440)', () => {
  it('part du premier point d’apparition, reste à l’écart des solides et sur la chaussée jusqu’au stationnement', async () => {
    const w = makeWalker(-60, 0, Math.PI); await rester(w, 1);
    const pts = ROUTE.slice(0, ROUTE.findIndex(p => p[0] === POINTS[GARE][0]) + 1);
    // le lieu s'ouvre en marchant : on l'arpente avant de mesurer
    await aller(w, [[-94, -1.1], [-108, -1.1], [-300, 0]], DEFAULT_WALKER.speed);
    let pire = 9, ou = '';
    for (let k = 1; k < pts.length; k++) for (let d = 0, l = long(pts[k - 1], pts[k]); d <= l; d += 0.5) {
      const x = pts[k - 1][0] + (pts[k][0] - pts[k - 1][0]) * d / l, y = pts[k - 1][1] + (pts[k][1] - pts[k - 1][1]) * d / l, g = degagement(x, y);
      if (g < pire) { pire = g; ou = `${x.toFixed(1)} ${y.toFixed(1)}`; }
      expect(['road', 'plaza'], `${x.toFixed(1)} ${y.toFixed(1)}`).toContain(surfaceAt(x, y));
    }
    expect(pire, ou).toBeGreaterThan(1.6);
  }, 120000);
  it('aucun tronçon du tracé ne prend une voie des voitures à contresens', () => {
    const fautes = [], p = { x: 0, y: 0, h: 0, v: 0 };
    const points = LANES.flatMap(l => Array.from({ length: Math.floor(laneLength(l)) }, (_, d) => { lanePoint(l, d, p); return [p.x, p.y, Math.cos(p.h), Math.sin(p.h)]; }));
    for (let i = 1; i < POINTS.length; i++) {
      const a = POINTS[i], c = POINTS[POINTS[i][2]], l = long(a, c), ux = (c[0] - a[0]) / l, uy = (c[1] - a[1]) / l;
      for (let d = 0; d <= l; d += 0.5) {
        const x = a[0] + ux * d, y = a[1] + uy * d;
        // dans le couloir d'une voie (1,8 m de son axe), tourné contre elle de plus de 120°
        if (points.some(([px, py, cx, cy]) => Math.abs(px - x) < 1.8 && Math.abs(py - y) < 1.8 && Math.hypot(px - x, py - y) < 1.8 && cx * ux + cy * uy < -0.5)) { fautes.push(`${i} : ${x.toFixed(0)} ${y.toFixed(1)}`); break; }
      }
    }
    expect(fautes).toEqual([]);
  });
  it('une voiture la roule dans la circulation jusqu’au stationnement sans choc, puis la marche arrive à portée d’ENTRER', async () => {
    const w = makeWalker(-60, 0, Math.PI); await rester(w, 1); await aller(w, [[-94, -1.1], [-108, -1.1], [-300, 0]], DEFAULT_WALKER.speed);
    const pts = ROUTE.slice(0, ROUTE.findIndex(p => p[0] === POINTS[GARE][0]) + 1);
    // trois départs, la circulation à des moments différents de sa boucle
    for (const avance of [0, 25, 50]) {
      // déjà tournée vers la route : le demi-tour du départ est l'affaire du conducteur
      const car = makeCar(DEPART[0], DEPART[1], Math.atan2(pts[2][1] - DEPART[1], pts[2][0] - DEPART[0])), ia = makeTraffic(AI_CARS);
      for (let i = 0; i < avance / DT; i++) stepTraffic(ia, [], DT);
      let k = 1, t = 0, chocs = 0;
      // pilote simple : vise le point suivant, ralentit avant les angles, cède à qui est devant
      while (k < pts.length && t < 400) {
        const [x, y] = pts[k], d = Math.hypot(x - car.x, y - car.y), v = Math.hypot(car.vx, car.vy);
        if (d < (k === pts.length - 1 ? 4 : 7)) { k++; continue; }
        let a = Math.atan2(y - car.y, x - car.x) - car.h; a = Math.atan2(Math.sin(a), Math.cos(a));
        let vise = Math.abs(a) > 0.35 || d < 20 ? 7 : 18;
        const ch = Math.cos(car.h), sh = Math.sin(car.h);
        for (const c of ia) {
          if (c.gone) continue;
          const dx = c.st.x - car.x, dy = c.st.y - car.y, devant = dx * ch + dy * sh, cote = dy * ch - dx * sh;
          if (devant > 0 && devant < 8 + v && Math.abs(cote) < 2.8) vise = devant < 9 ? 0 : Math.min(vise, c.v);
          // contact : trois disques par voiture
          for (const u of [-1.4, 0, 1.4]) for (const q of [-1.4, 0, 1.4]) if (Math.hypot(dx + q * Math.cos(c.st.h) - u * ch, dy + q * Math.sin(c.st.h) - u * sh) < 1.8) chocs++;
        }
        stepCar(car, { steer: Math.max(-1, Math.min(1, a * 2.2)), throttle: v < vise ? 0.7 : 0, brake: v > vise + 2 || vise === 0 ? 0.8 : 0, handbrake: false }, DEFAULT_CAR, DT);
        stepTraffic(ia, [car], DT);
        t += DT; if (car.hit > 2) chocs++;
      }
      console.log(`voiture (circulation avancée de ${avance} s) : ${t.toFixed(0)} s du départ au stationnement`);
      expect(k, `${car.x.toFixed(1)} ${car.y.toFixed(1)}`).toBe(pts.length); expect(chocs).toBe(0);
      const m = makeWalker(car.x, car.y, 0);
      await aller(m, ROUTE.slice(pts.length), DEFAULT_WALKER.speed);
      expect(presPorte(m.x, m.y, COURSE)).toBe(true);
    }
    console.log(`route : ${ROUTE.slice(1).reduce((a, p, i) => a + long(ROUTE[i], p), 0).toFixed(0)} m`);
  }, 300000);
  it('à pied, on la suit de bout en bout en visant le chevron le plus proche devant', async () => {
    const s = makeWalker(DEPART[0], DEPART[1], DEPART[2]); await rester(s, 1);
    const r = routeNeuve();
    let n = 0;
    for (; n < 60 * 600 && !presPorte(s.x, s.y, COURSE); n++) {
      if (n % 15 === 0) tracer(s.x, s.y, r);
      expect(r.troncon, `${s.x.toFixed(1)} ${s.y.toFixed(1)}`).toBeGreaterThan(0);
      const p = devantPorte(TOUTES_CABINES[COURSE], 0.66), [x, y] = r.n ? [r.fleches[0], r.fleches[1]] : [p.x, p.y];
      const d = Math.hypot(x - s.x, y - s.y) || 1;
      stepWalker(s, (x - s.x) / d, (y - s.y) / d, DEFAULT_WALKER, [], DT);
      // les derniers mètres, sans chevron, de point en point
      if (r.reste < RESTE_GARE + 4) break;
      if (n % 60 === 0) await rester(s, DT);
    }
    await aller(s, ROUTE.slice(ROUTE.findIndex(p => p[0] === POINTS[GARE][0])), DEFAULT_WALKER.speed);
    expect(presPorte(s.x, s.y, COURSE)).toBe(true);
  }, 300000);
  it('chevrons : à des distances fixes de la porte, devant, dans l’ordre, au plus huit ; ils ne glissent pas quand on avance', () => {
    const r = tracer(-300, 0, routeNeuve());
    expect(r.n).toBe(CHEVRONS);
    for (let i = 0; i < r.n; i++) {
      const x = r.fleches[i * 4];
      expect(x).toBeLessThan(-300); expect(r.fleches[i * 4 + 2]).toBeLessThan(-0.99);
      if (i) expect(Math.abs(r.fleches[i * 4 - 4] - x - PAS_M)).toBeLessThan(0.05);
    }
    expect(-300 - r.fleches[(r.n - 1) * 4]).toBeLessThan(FIN_M + 0.1);
    const avant = r.fleches.slice(4, 8);
    tracer(-300 - PAS_M, 0, r);
    expect([...r.fleches.slice(0, 4)]).toEqual([...avant]);
  });
  it('égaré ou parti d’ailleurs, on est ramené ; trop loin, plus de chevrons mais la distance', () => {
    const r = tracer(-300, 15, routeNeuve());
    expect(r.n).toBeGreaterThan(0); expect(r.fleches[1]).toBeLessThan(15);
    for (const id of [0, 1, 2, 3, 4, 5, 6, 7]) { const [x, y] = spawnPoint(id); tracer(x, y, r); expect(r.troncon, `${x} ${y}`).toBeGreaterThan(0); expect(r.n).toBeGreaterThan(0); }
    // de l'autre côté de l'obélisque, la ligne droite est barrée
    expect(libre(0, 20, 0, -20)).toBe(false);
    tracer(2000, 2000, r);
    expect(r.n).toBe(0); expect(r.troncon).toBe(0); expect(r.reste).toBeGreaterThan(3000);
  });
});

const VU = { dt: 1 / 60, auVolant: false, occupe: false, peut: true, entre: false, sansFleche: false };
const pendant = (g, s, reste, change = {}) => { let l; for (let i = 0; i < Math.round(s * 60); i++) l = g.pas({ ...VU, ...change }, reste); return l; };

describe('le guide : lignes et fin', () => {
  it('en route, puis quoi faire près de la porte, à pied ou au volant ; il finit quand on entre', () => {
    const g = creerGuide();
    expect(pendant(g, 1, 500)).toBe('route');
    // sans chevron en vue, la ligne ne parle pas de flèches
    expect(pendant(g, 1, 500, { sansFleche: true })).toBe('loin');
    expect(pendant(g, 1, 30, { auVolant: true })).toBe('gare');
    expect(pendant(g, 1, 10)).toBe('porte');
    expect(pendant(g, DT, 2, { entre: true })).toBeNull(); expect(g.fini).toBe(true);
  });
  it('arrêté par la croix ; caché sans courir quand l’écran est pris ; fini après le temps limite', () => {
    const g = creerGuide(); g.arreter(); expect(g.fini).toBe(true);
    const h = creerGuide();
    expect(pendant(h, LIMITE_S, 500, { occupe: true })).toBeNull();
    pendant(h, LIMITE_S - 1, 500); expect(h.fini).toBe(false);
    pendant(h, 2, 500); expect(h.fini).toBe(true);
  });
  it('Grand Prix devenu hors d’atteinte : une ligne courte, puis la fin ; une coupure brève n’y fait rien', () => {
    const g = creerGuide();
    pendant(g, INDISPO_S - 1, 500, { peut: false }); expect(pendant(g, 1, 500)).toBe('route');
    expect(pendant(g, INDISPO_S + 0.1, 500, { peut: false })).toBe('indispo');
    pendant(g, DIT_S + 0.1, 500, { peut: false }); expect(g.fini).toBe(true);
  });
});
