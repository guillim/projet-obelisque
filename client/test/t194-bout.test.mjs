// T194 — la voie IA de la rue Royale tourne au carrefour Saint-Honoré : le bout du morceau est derrière le coin, et les deux âges de
// page et de serveur restent d'accord (le relais lui-même : relais.test.mjs).
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { afterAll, describe, expect, test } from 'vitest';
import { abscisseApres, abscisseAvant, lanePoint, LANES, LANES_AVANT, PARKED_OFF, PARKED_R, WORLD } from '@shared/world';
import { choisirVoies, makeTraffic, stepTraffic, voies } from '@shared/traffic';
import { ZONES, nomPaquet } from '@shared/zones';
import { garer } from '@shared/comportements/vie-zones';
import { fonduBout } from '../src/cars-bouts';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';

const Z = ZONES.find(z => z.nom === 'royale');
const paquet = lirePaquet(await decompresser(deBase64(readFileSync(path.resolve(import.meta.dirname, '../public/zones', nomPaquet(Z)), 'utf8'))), Z);
afterAll(() => choisirVoies([], 3));

// On voit d'un point à un autre si le segment ne quitte jamais l'aire où l'on marche (place et rue Royale) : au-delà, ce sont les murs.
const dedans = (x, y) => (Math.abs(x) <= WORLD.halfW && Math.abs(y) <= WORLD.halfH) || Z.aire.some(([bx, by, hw, hh]) => Math.abs(x - bx) <= hw && Math.abs(y - by) <= hh);
const voit = (ax, ay, bx, by) => { const n = Math.ceil(Math.hypot(bx - ax, by - ay) / 0.5); for (let i = 1; i < n; i++) if (!dedans(ax + (bx - ax) * i / n, ay + (by - ay) * i / n)) return false; return true; };
/** Points de la voie, au nord de la place, où la voiture disparaît ou reste effacée à plus de la moitié. */
function effacements(v) {
  choisirVoies([], v === LANES ? 3 : 0);
  const out = [], p = { x: 0, y: 0, h: 0 };
  v.forEach((l, lane) => { for (let s = 0; s < l.L; s += 0.25) { lanePoint(l, s, p); if (p.y > 250 && fonduBout(lane, s) < 0.5) out.push([p.x, p.y]); } });
  return out;
}
/** Le point le plus au nord (y) d'où, sur la place ou dans la rue, on ne voit aucun effacement. */
function vuJusqua(pts, y0, y1) {
  let vus = 0, total = 0;
  for (let y = y0; y <= y1; y += 4) for (let x = y > WORLD.halfH ? -13 : -105; x <= (y > WORLD.halfH ? 13 : 105); x += y > WORLD.halfH ? 3.25 : 15) {
    if (!dedans(x, y)) continue;
    total++; if (pts.some(([u, v]) => voit(x, y, u, v))) vus++;
  }
  return { vus, total };
}

describe('T194 : le bout de la voie rue Royale est derrière le coin', () => {
  test('ni la place ni la rue jusqu’à 50 m du carrefour ne voient une voiture s’effacer (avant : presque partout)', () => {
    const neuf = effacements(LANES), avant = effacements(LANES_AVANT);
    expect(neuf.every(([x, y]) => Math.abs(x) > 18 && y > 345)).toBe(true);
    for (const [y0, y1] of [[-168, 168], [176, 296]]) {
      const a = vuJusqua(neuf, y0, y1), b = vuJusqua(avant, y0, y1);
      expect(a.total).toBeGreaterThan(100); expect(a.vus).toBe(0); expect(b.vus).toBeGreaterThan(b.total * (y0 < 0 ? 0.2 : 0.9));
    }
    // limite dite dans zones.md : près du carrefour (trottoir ouest dès y = 301, axe dès y = 324), on voit le bout
    expect(voit(0, 356, neuf[0][0], neuf[0][1])).toBe(true);
  });

  test('passages en 30 min : environ 13 % de moins qu’avant, jamais plus de 15 %', () => {
    const passages = v => {
      choisirVoies([], v === LANES ? 3 : 0);
      const t = makeTraffic(14); if (v !== LANES) t.forEach(c => { c.s = Math.max(0, abscisseAvant(c.lane, c.s)); });
      const fait = [0, 0];
      for (let k = 0; k < 30 * 60 * 60; k++) { const av = t.map(c => c.s); stepTraffic(t, [], 1 / 60); t.forEach((c, i) => { fait[c.lane] += ((c.s - av[i]) % v[c.lane].L + v[c.lane].L) % v[c.lane].L; }); }
      return fait.map((d, i) => d / v[i].L / 30);
    };
    const b = passages(LANES_AVANT), a = passages(LANES), total = x => x[0] + x[1], perte = 1 - total(a) / total(b);
    console.log('passages/min avant', b.map(x => x.toFixed(3)), 'après', a.map(x => x.toFixed(3)), 'perte', (perte * 100).toFixed(1));
    expect(perte).toBeGreaterThan(0.1); expect(perte).toBeLessThan(0.15);
  }, 60_000);

  test('mêmes voitures par file sur les deux jeux de voies (rangs de boom, batte et coup)', () => {
    const par = v => { choisirVoies([], v === LANES ? 3 : 0); return v.map((_, i) => makeTraffic(14).filter(c => c.lane === i).length); };
    expect(par(LANES)).toEqual([10, 4]);
    // le serveur d'avant répartit sur ses longueurs
    const L = LANES_AVANT.map(l => l.L), per = L.map(l => Math.floor(14 * l / (L[0] + L[1]))); per[0] += 14 - per[0] - per[1];
    expect(per).toEqual([10, 4]);
  });

  test('page et serveur d’âges différents : même point de la partie commune, rien au-delà de y = 302', () => {
    const p = { x: 0, y: 0, h: 0 }, q = { x: 0, y: 0, h: 0 };
    for (let lane = 0; lane < 2; lane++) {
      const a = LANES_AVANT[lane], l = LANES[lane];
      let pire = 0;
      for (let s = 0; s < a.L; s += 0.5) {
        const i = Math.floor(s * a.n / a.L); if (a.saut[i] || a.saut[(i + 1) % a.n] || a.saut[(i + a.n - 1) % a.n]) continue;
        lanePoint(a, s, p); lanePoint(l, abscisseApres(lane, s), q); pire = Math.max(pire, Math.hypot(p.x - q.x, p.y - q.y));
        expect(abscisseAvant(lane, abscisseApres(lane, s))).toBeCloseTo(s, 6);
      }
      expect(pire).toBeLessThan(0.3);
      for (let s = 0; s < l.L; s += 0.5) { lanePoint(l, s, q); if (q.y > 303) expect(abscisseAvant(lane, s)).toBe(-1); }
    }
    // une page passée aux voies d'avant garde ses voitures à leur place
    choisirVoies([], 3);
    const t = makeTraffic(14), ou = () => t.map(c => { lanePoint(voies[c.lane], c.s, p); return [p.x, p.y]; }), places = ou();
    choisirVoies(t, 0); expect(voies).toBe(LANES_AVANT);
    ou().forEach(([x, y], i) => { if (places[i][1] < 301) expect(Math.hypot(x - places[i][0], y - places[i][1])).toBeLessThan(0.3); });
    choisirVoies(t, 3);
    ou().forEach(([x, y], i) => { if (places[i][1] < 301) expect(Math.hypot(x - places[i][0], y - places[i][1])).toBeLessThan(0.3); });
  });
});

// Caisse d'une voiture : les trois ronds des voitures garées (mêmes dimensions pour le trafic)
const ronds = c => [-PARKED_OFF, 0, PARKED_OFF].map(o => [c.x + Math.cos(c.h) * o, c.y + Math.sin(c.h) * o]);
const ecart = (s, x, y) => {
  if (s.kind === 'circle') return Math.hypot(x - s.x, y - s.y) - s.r;
  const ca = s.ca ?? 1, sa = s.sa ?? 0, u = Math.abs((x - s.x) * ca + (y - s.y) * sa) - s.hw, v = Math.abs((y - s.y) * ca - (x - s.x) * sa) - s.hh;
  return Math.hypot(Math.max(u, 0), Math.max(v, 0)) + Math.min(0, Math.max(u, v));
};

describe('T194 : le virage tient dans la rue', () => {
  test('la caisse reste à 0,2 m des solides et des voitures garées du paquet, sur toute la branche nord', () => {
    const sim = { ...paquet.sim, nom: 'royale', solides: [...paquet.sim.solides] };
    const garees = garer(sim, paquet.vie, Z);
    expect(garees.length).toBeGreaterThan(50);
    const p = { x: 0, y: 0, h: 0 };
    const pire = solides => { let m = Infinity; LANES.forEach(l => { for (let s = 0; s < l.L; s += 0.25) { lanePoint(l, s, p); if (p.y < 250) continue;
      for (const [x, y] of ronds(p)) for (const o of solides) m = Math.min(m, ecart(o, x, y) - PARKED_R); } }); return m; };
    expect(pire(sim.solides)).toBeGreaterThan(0.2);
    // témoin : une jardinière posée 1 m plus près est heurtée
    expect(pire([{ kind: 'box', x: 24, y: 352, hw: 0.45, hh: 1.5 }])).toBeLessThan(0);
  });

  test('aucune caisse ne se chevauche, ni au virage ni au retour, même derrière une personne debout au coin', () => {
    choisirVoies([], 3);
    const t = makeTraffic(14); let pire = Infinity, dansVirage = 0, arrets = 0;
    const personne = { x: -10.5, y: 351.5 };
    for (let k = 0; k < 20 * 60 * 60; k++) {
      const la = Math.floor(k / 3600) % 3 === 1;
      stepTraffic(t, [], 1 / 60, la ? [personne] : []);
      if (k % 6) continue;
      const hauts = t.filter(c => c.gone === 0 && c.st.y > 300).map(c => ronds(c.st));
      dansVirage += hauts.length;
      if (la && t.some(c => c.v === 0 && c.st.y > 330)) arrets++;
      if (la) for (const c of t) expect(Math.hypot(c.st.x - personne.x, c.st.y - personne.y)).toBeGreaterThan(2);
      for (let i = 0; i < hauts.length; i++) for (let j = 0; j < i; j++) for (const [ax, ay] of hauts[i]) for (const [bx, by] of hauts[j]) pire = Math.min(pire, Math.hypot(ax - bx, ay - by) - 2 * PARKED_R);
    }
    expect(dansVirage).toBeGreaterThan(1000); expect(arrets).toBeGreaterThan(100);
    expect(pire).toBeGreaterThan(0.2);
  }, 60_000);
});
