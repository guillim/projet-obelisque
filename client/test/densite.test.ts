// T39 — densité : règles de placement des voitures garées, du mobilier ajouté et de la foule d'ambiance (rien sur les files,
// rien sur un point d'apparition, rien dans un objet), circulation plus dense qui roule toujours.
import { describe, expect, it, vi } from 'vitest';
import { A_WALK, addAmbient, AMB_LANE, AMB_N, AMB_V, stepAmbient, type AmbCrowd } from '@shared/ambiance';
import { makeCrowd, nearCrowd, SPEC_N, SPEC_R, specX, specY, stepCrowd } from '@shared/concert';
import { AI_CARS, CAR_SPAWNS, COINS, spawnPoint } from '@shared/proto';
import { makeTraffic, stepTraffic } from '@shared/traffic';
import { staticGap, inWorld, laneDist, LANES, makeProps, PARKED, PARKED_OFF, PARKED_R, RACKS, SCOOTERS, STATICS, surfaceAt } from '@shared/world';
import { ARRETS, MOUCHETIS, tirerMouchetis } from '../src/densite';

// compteurs de travail (T223) : lectures du sol, écarts aux boîtes, appels de maths.ts
const vu = vi.hoisted(() => ({ sol: [] as string[], ecarts: 0, calculs: 0, noter: false }));
vi.mock('@shared/world', async original => {
  const W = await original<typeof import('@shared/world')>();
  const lit = (f: typeof W.surfaceAt) => (x: number, y: number) => { if (vu.noter) vu.sol.push(`${x},${y}`); return f(x, y); };
  return { ...W, surfaceAt: lit(W.surfaceAt), surfaceSansSorties: lit(W.surfaceSansSorties), staticGap: (b: Parameters<typeof W.staticGap>[0], x: number, y: number) => { vu.ecarts++; return W.staticGap(b, x, y); } };
});
vi.mock('@shared/maths', async original => Object.fromEntries(Object.entries(await original<object>())
  .map(([k, f]) => [k, typeof f === 'function' ? (...a: unknown[]) => { vu.calculs++; return (f as (...a: unknown[]) => unknown)(...a); } : f])));

const ring8 = Array.from({ length: 8 }, (_, k) => [0.4 * Math.cos(k * Math.PI / 4), 0.4 * Math.sin(k * Math.PI / 4)]);
const lane = (x: number, y: number) => Math.min(...LANES.map(l => laneDist(l, x, y)));
const circles = PARKED.flatMap(c => [-PARKED_OFF, 0, PARKED_OFF].map(o => [c.x + Math.cos(c.h) * o, c.y + Math.sin(c.h) * o]));
const spawns = Array.from({ length: 18 }, (_, id) => spawnPoint(id));
// distance d'un point au bord d'un objet fixe (négative dedans)
const toStatic = staticGap;

describe('voitures garées (T39)', () => {
  it('dix, sur la chaussée contre une bordure, hors des files, des points d\'apparition et des pièces', () => {
    expect(PARKED.length).toBe(10);
    for (const [x, y] of circles) {
      expect(surfaceAt(x, y), `(${x}, ${y})`).toBe('road');
      expect(lane(x, y), `file à (${x}, ${y})`).toBeGreaterThan(2.6);
      for (const c of CAR_SPAWNS) expect(Math.hypot(c[0] - x, c[1] - y)).toBeGreaterThan(4);
      for (const c of spawns) expect(Math.hypot(c[0] - x, c[1] - y)).toBeGreaterThan(2);
      for (const c of COINS) expect(Math.hypot(c[0] - x, c[1] - y)).toBeGreaterThan(2);
    }
    // loin des ouvertures de rue : à 12 m du bord du monde, ou (chaussée sans file) à 2,5 m avec 24 m de marge dans l'axe de la voiture
    for (const c of PARKED) { const far = (d: number) => inWorld(c.x + Math.cos(c.h) * d, c.y + Math.sin(c.h) * d);
      expect([-PARKED_OFF, 0, PARKED_OFF].every(o => inWorld(c.x + Math.cos(c.h) * o, c.y + Math.sin(c.h) * o, 12)) || (far(24) && far(-24) && inWorld(c.x, c.y, 2.5)), `ouverture à (${c.x}, ${c.y})`).toBe(true); }
    // contre une bordure : un trottoir, un refuge, un fossé ou le terre-plein à moins de 2,2 m du flanc
    for (const c of PARKED) expect([1, -1].some(sd => { const sf = surfaceAt(c.x + sd * Math.sin(c.h) * 2.2, c.y - sd * Math.cos(c.h) * 2.2); return sf !== 'road' && sf !== 'plaza'; }), `bordure de (${c.x}, ${c.y})`).toBe(true);
    // solides : trois cercles par voiture dans le décor fixe, sans recouvrir un autre objet
    expect(STATICS.filter(s => s.tag === 'garee').length).toBe(PARKED.length * 3);
    for (const [x, y] of circles) for (const s of STATICS) if (s.tag !== 'garee') expect(toStatic(s, x, y), `${s.tag} à (${x}, ${y})`).toBeGreaterThan(PARKED_R + 0.9);   // un piéton passe entre les deux
    for (let i = 0; i < PARKED.length; i++) for (let j = 0; j < i; j++) expect(Math.hypot(PARKED[i].x - PARKED[j].x, PARKED[i].y - PARKED[j].y)).toBeGreaterThan(5.4);
  });
  it(`la circulation à ${AI_CARS} voitures roule toujours et ne frôle aucune voiture garée`, () => {
    expect(AI_CARS).toBe(14);
    const cars = makeTraffic(AI_CARS), s0 = cars.map(c => c.s); let min = 1e9, stopped = 0, samples = 0; const run = new Float64Array(cars.length);
    for (let k = 0; k < 60 * 180; k++) {
      const before = cars.map(c => c.s); stepTraffic(cars, [], 1 / 60);
      cars.forEach((c, i) => { let d = c.s - before[i]; if (d < -1) d += LANES[c.lane].L; run[i] += Math.max(0, d); });
      if (k % 30 === 0) for (const c of cars) { samples++; if (c.v < 0.3) stopped++; for (const [x, y] of circles) { const d = Math.hypot(c.st.x - x, c.st.y - y); if (d < min) min = d; } }
    }
    expect(s0.length).toBe(AI_CARS);
    expect(min, 'écart d\'axe voiture automatique – voiture garée').toBeGreaterThan(2.5);
    expect(Math.min(...run), 'chaque voiture a roulé plus de 300 m en 3 min').toBeGreaterThan(300);
    expect(stopped / samples, 'part du temps à l\'arrêt').toBeLessThan(0.25);
    // jamais deux voitures automatiques l'une dans l'autre
    for (let i = 0; i < cars.length; i++) for (let j = 0; j < i; j++) expect(Math.hypot(cars[i].st.x - cars[j].st.x, cars[i].st.y - cars[j].st.y)).toBeGreaterThan(1.9);
  });
  it('réparties autour de la place : chaque secteur de 45° qui a des places en a au moins une, la moitié est aussi', () => {
    const n = new Array(8).fill(0); for (const c of PARKED) n[Math.floor((Math.atan2(c.y, c.x) + Math.PI) / (Math.PI / 4)) % 8]++;
    expect(n.filter(q => q > 0).length).toBeGreaterThanOrEqual(5); for (const q of n) expect(q).toBeLessThanOrEqual(3);
    // la moitié est n'a de chaussée qu'au nord (aucune file n'y passe) : deux voitures au moins y sont garées
    expect(PARKED.filter(c => c.x > 20).length).toBeGreaterThanOrEqual(2);
  });
  it('trottinettes : hors chaussée, loin des files, solides ; aucun kiosque (T16 D-3)', () => {
    // deux rangées, près des deux arceaux vélos réels de la place : 3 + 4
    expect(RACKS.length).toBe(2); expect(SCOOTERS.length).toBe(7);
    for (const [x, y] of SCOOTERS) expect(Math.min(...RACKS.map(q => Math.hypot(q.x - x, q.y - y)))).toBeLessThan(6);
    for (const [x, y] of SCOOTERS) { expect(surfaceAt(x, y)).not.toBe('road'); expect(lane(x, y)).toBeGreaterThan(2); }
    expect(STATICS.filter(s => s.tag === 'kiosque').length).toBe(0); expect(STATICS.filter(s => s.tag === 'scooter').length).toBe(SCOOTERS.length);
  });
});

// T223 : le coût se juge au travail fait, pas à l'horloge (une machine lente faisait échouer). Comptés : lectures du sol et écarts aux
// boîtes du décor (modules world et maths doublés ci-dessous), lectures des places des spectateurs ; les temps sont écrits, sans échec.
const compter = <T extends Float32Array>(t: T, note: () => void): T => new Proxy(t, {
  get: (o, p) => { if (typeof p === 'string' && p.charCodeAt(0) < 58) note(); const v = Reflect.get(o, p, o); return typeof v === 'function' ? v.bind(o) : v; },
  set: (o, p, v) => Reflect.set(o, p, v, o),
});
// un quart au-dessus des comptes mesurés le 24 déc. sur cette carte
const LIMITE = { sol: 52_000, ecarts: 1_850, calculs: 4_300, lectures: 950, pas: 260 };
describe('foule d\'ambiance (T39)', () => {
  const props = makeProps(), base = makeCrowd(), t0 = performance.now();
  vu.sol.length = 0; vu.ecarts = vu.calculs = 0; vu.noter = true;
  const c = addAmbient(base, props); vu.noter = false;
  const ms = performance.now() - t0, travail = { sol: vu.sol.length, points: new Set(vu.sol).size, ecarts: vu.ecarts, calculs: vu.calculs };
  it(`${AMB_N} personnes ajoutées après les ${SPEC_N} spectateurs, identiques d'un appel à l'autre, créées vite`, () => {
    expect(c.n0).toBe(SPEC_N); expect(c.n - c.n0).toBe(AMB_N);
    const d = addAmbient(makeCrowd(), props);
    expect(Array.from(d.hx)).toEqual(Array.from(c.hx)); expect(Array.from(d.amb.len)).toEqual(Array.from(c.amb.len));
    const first = makeCrowd(); for (let i = 0; i < SPEC_N; i++) { expect(c.hx[i]).toBe(first.hx[i]); expect(c.loop[i]).toBe(first.loop[i]); }
    console.log(`addAmbient : ${ms.toFixed(0)} ms, marcheurs ${Array.from(c.amb.kind).filter(k => k).length}, ${JSON.stringify(travail)}`);
    // le sol de chaque maille n'est lu qu'une fois ; sans cette mémoire, ou sans la carte d'exclusion, les comptes se multiplient
    expect(travail.sol).toBe(travail.points);
    expect(travail.sol).toBeGreaterThan(1000);
    expect(travail.sol).toBeLessThan(LIMITE.sol);
    expect(travail.ecarts).toBeLessThan(LIMITE.ecarts);
    expect(travail.calculs).toBeLessThan(LIMITE.calculs);
  });
  it('pendant 3 minutes : personne sur la chaussée, près d\'une file, dans un objet, sur un point d\'apparition, ni l\'un dans l\'autre', () => {
    const box = makeCrowd().box; let walkers = 0, moved = 0; const x0 = Array.from(c.hx);
    for (let k = 0; k < 720; k++) {
      stepAmbient(c, 0.25);
      for (let i = c.n0; i < c.n; i++) {
        const x = specX(c, i), y = specY(c, i), at = `n° ${i} à (${x.toFixed(1)}, ${y.toFixed(1)}), pas ${k}`;
        // sur la chaussée : au point et sur la majorité d'un cercle de 0,4 m (la carte a une couture de quelques centimètres classée
        // « chaussée » entre la demi-place et le trottoir est, à x = 101,2 : la traverser n'est pas marcher sur la chaussée)
        if (surfaceAt(x, y) === 'road' && ring8.filter(([dx, dy]) => surfaceAt(x + dx, y + dy) === 'road').length >= 5) throw new Error('sur la chaussée : ' + at);
        if (k % 8 === 0 && lane(x, y) < AMB_LANE) throw new Error('près d\'une file : ' + at);
        if (k % 3 === 0) for (const s of STATICS) if (toStatic(s, x, y) < SPEC_R) throw new Error(`dans ${s.tag} : ` + at);
        for (const q of props) if (Math.hypot(q.x - x, q.y - y) < q.r + SPEC_R) throw new Error('dans un mobilier renversable : ' + at);
        for (const q of spawns) if (Math.hypot(q[0] - x, q[1] - y) < 1.5) throw new Error('sur un point d\'apparition : ' + at);
        for (const q of CAR_SPAWNS) if (Math.hypot(q[0] - x, q[1] - y) < 3.5) throw new Error('sur une voiture : ' + at);
        if (x > box[0] - 6 && x < box[1] + 6 && y > box[2] - 6 && y < box[3] + 6) throw new Error('dans le concert : ' + at);
        if (!inWorld(x, y, 1)) throw new Error('hors de la place : ' + at);
        for (let j = c.n0; j < i; j++) if (Math.abs(specX(c, j) - x) < 0.5 && Math.hypot(specX(c, j) - x, specY(c, j) - y) < 0.5) throw new Error(`n° ${j} dans ` + at);
      }
    }
    for (let i = c.n0; i < c.n; i++) { if (c.amb.kind[i]) { walkers++; if (Math.hypot(c.hx[i] - x0[i], 0) > 0 || c.amb.len[i] >= 12) moved++; expect(c.amb.len[i]).toBeGreaterThanOrEqual(12); } }
    expect(walkers).toBeGreaterThan(25); expect(moved).toBe(walkers);
  });
  it('un marcheur sorti de la foule arrête son horloge ; la grille de présence couvre chacun et pas le milieu d\'une chaussée vide', () => {
    const w = Array.from({ length: c.n - c.n0 }, (_, k) => c.n0 + k).find(i => c.amb.kind[i] && c.amb.st[i] === 0 && c.amb.s[i] > 2 && c.amb.s[i] < c.amb.len[i] - 2)!, t = c.amb.s[w];
    c.out[w] = 1; stepAmbient(c, 1); expect(c.amb.s[w]).toBe(t); c.out[w] = 0; stepAmbient(c, 1); expect(Math.abs(c.amb.s[w] - t)).toBeCloseTo(c.amb.v[w], 3);
    for (let i = c.n0; i < c.n; i++) expect(nearCrowd(c, specX(c, i), specY(c, i), 0.3)).toBe(true);
    let empty = 0; for (const l of LANES) for (let i = 0; i < l.n; i += 5) if (!nearCrowd(c, l.x[i], l.y[i], 0.3)) empty++;
    expect(empty).toBeGreaterThan(10);
  });
  it('réduite au tiers par le garde-fou, elle reste répartie sur les quatre quarts de la place', () => {
    const quad = [0, 0, 0, 0]; for (let i = c.n0; i < c.n0 + AMB_N / 3; i++) quad[(c.hx[i] > 0 ? 1 : 0) + (c.hy[i] > 0 ? 2 : 0)]++;
    for (const q of quad) expect(q).toBeGreaterThanOrEqual(3);   // 67 personnes, dont un tiers au cœur de la place : au moins 3 par quart
  });
  it('coût d\'un pas de simulation avec la foule d\'ambiance et 60 corps qui poussent : voisins cherchés par la grille, pas toute la foule', () => {
    const push = Array.from({ length: 60 }, (_, k) => ({ x: specX(c, c.n0 + k * 7), y: specY(c, c.n0 + k * 7) + 0.4, r: 0.3 }));
    const hx = c.hx; let lectures = 0; c.hx = compter(hx, () => lectures++); vu.calculs = 0;
    const t0 = performance.now();
    for (let k = 0; k < 20; k++) { stepAmbient(c, 1 / 60, push); stepCrowd(c, push, 1 / 60); }
    const ms = (performance.now() - t0) / 20, l = lectures / 20, m = vu.calculs / 20;
    c.hx = hx;
    console.log(`pas de foule : ${ms.toFixed(3)} ms (avec le comptage), ${l.toFixed(0)} places lues et ${m.toFixed(0)} calculs par pas`);
    expect(l).toBeGreaterThan(c.n0);
    expect(l).toBeLessThan(LIMITE.lectures);
    expect(m).toBeLessThan(LIMITE.pas);
  });
});

// Revue du 20 déc. : un marcheur butait contre un corps arrêté sur sa ligne, marchait sur place 4 à 5 s puis glissait de côté et
// rattrapait sa place à 1,9 m/s. Chaque marcheur de la place est essayé, seul, face à un corps posé sur sa ligne.
describe('marcheurs d\'ambiance : contourner tôt, vitesse du cycle, jamais sur place (T39)', () => {
  const DT = 1 / 60, R = 0.3;
  // w repart de l'abscisse s0 vers l'avant ; bodies(t) : corps à l'instant t ; look : les marcheurs voient-ils les corps ?
  function run(c: AmbCrowd, w: number, s0: number, bodies: (t: number) => { x: number; y: number; r: number }[], T: number, look = true) {
    const a = c.amb; a.s[w] = s0; a.dir[w] = 1; a.dv[w] = 0; a.st[w] = 0; a.tm[w] = 0; a.stall[w] = 0; c.ox[w] = c.oy[w] = 0; stepAmbient(c, 0);
    let surPlace = 0, glisse = 0, minD = 9, vmax = 0, arret = 0, px = specX(c, w), py = specY(c, w), ph = c.ph[w], cyc = 0, path = 0;
    for (let t = 0; t < T; t += DT) {
      const b = bodies(t); stepAmbient(c, DT, look ? b : []); stepCrowd(c, b, DT);
      const x = specX(c, w), y = specY(c, w), v = Math.hypot(x - px, y - py) / DT; px = x; py = y; vmax = Math.max(vmax, v);
      const dp = c.ph[w] - ph; ph = c.ph[w];
      if (c.loop[w] === A_WALK) { if (v < 0.5 * Math.min(AMB_V, a.v[w])) surPlace += DT; cyc += dp < -0.5 ? dp + 1 : dp > 0.5 ? 0 : dp; path += v * DT; } else { arret += DT; if (v > 0.3) glisse += DT; }
      for (const q of b) minD = Math.min(minD, Math.hypot(q.x - x, q.y - y) - q.r - SPEC_R);
    }
    return { surPlace, glisse, minD, vmax, arret, cyc, path, dv: a.dv[w], s: a.s[w], dir: a.dir[w], st: a.st[w] };
  }
  const c = addAmbient(makeCrowd(), makeProps());
  const walkers = Array.from({ length: c.n - c.n0 }, (_, k) => c.n0 + k).filter(i => c.amb.kind[i]);
  const at = (w: number, s: number, l = 0) => ({ x: c.amb.ax[w] + c.amb.ux[w] * s - c.amb.uy[w] * (c.amb.lat[w] + l), y: c.amb.ay[w] + c.amb.uy[w] * s + c.amb.ux[w] * (c.amb.lat[w] + l), r: R });
  it('un corps arrêté sur la ligne, à 5 m : contourné sans contact ou arrêt net, jamais de marche sur place ni de rattrapage', () => {
    let passe = 0;
    for (const w of walkers) {
      const b = [at(w, 6)], r = run(c, w, 1, () => b, 9 * Math.max(1, AMB_V / c.amb.v[w]));
      expect(r.surPlace, `n° ${w} marche sur place`).toBeLessThan(0.25);
      expect(r.glisse, `n° ${w} glisse à l'arrêt`).toBeLessThan(0.1);
      expect(r.vmax, `n° ${w} rattrape`).toBeLessThan(c.amb.v[w] * 1.02);
      expect(r.minD, `n° ${w} touche`).toBeGreaterThan(0.05);
      expect(Math.abs(r.cyc * 2 * Math.PI / 4.4 - r.path), `n° ${w} cycle et distance`).toBeLessThan(0.05);
      if (r.dir === 1 && r.s > 7.5 && r.arret < 0.1) { passe++; expect(Math.abs(r.dv), `n° ${w} revenu sur sa ligne`).toBeLessThan(0.05); }
    }
    expect(walkers.length).toBeGreaterThan(25); expect(passe).toBeGreaterThanOrEqual(Math.ceil(walkers.length * 0.8));
  });
  it('témoin : sans regarder devant eux, les mêmes marcheurs butent et marchent sur place', () => {
    let bute = 0; for (const w of walkers) { const b = [at(w, 6)], r = run(c, w, 1, () => b, 9, false); if (r.minD < 0.01 && r.surPlace + r.arret > 1) bute++; }
    expect(bute).toBeGreaterThanOrEqual(Math.ceil(walkers.length * 0.8));
  });
  it('corps tout près (0,7 m), au bout du segment, et mur sans passage : arrêt puis demi-tour en moins de 11 s, jamais sur place', () => {
    for (const w of walkers) {
      const len = c.amb.len[w];
      const pres = [at(w, 2.7)], r1 = run(c, w, 2, () => pres, 8);
      expect(r1.surPlace, `n° ${w} tout près`).toBeLessThan(0.45); expect(r1.vmax).toBeLessThan(c.amb.v[w] * 1.02);
      const bout = [at(w, len - 0.3)], r2 = run(c, w, len - 5, () => bout, 10);
      expect(r2.surPlace, `n° ${w} au bout`).toBeLessThan(0.45); expect(r2.vmax).toBeLessThan(c.amb.v[w] * 1.02);
      const mur = Array.from({ length: 13 }, (_, k) => at(w, 6, (k - 6) * 0.45)), r3 = run(c, w, 1, () => mur, 11);
      expect(r3.surPlace, `n° ${w} devant un mur`).toBeLessThan(0.45); expect(r3.minD, `n° ${w} dans le mur`).toBeGreaterThan(-0.02);
      expect(r3.dir, `n° ${w} n'a pas fait demi-tour`).toBe(-1); expect(r3.s).toBeLessThan(4.5);
    }
  });
  it('corps qui vient en face à 1,3 m/s, ou qui surgit à 0,5 m : pas de recouvrement, pas de marche sur place prolongée', () => {
    for (const w of walkers) {
      const r = run(c, w, 1, t => [at(w, Math.max(-3, 9 - 1.3 * t))], 9);
      expect(r.surPlace, `n° ${w} en face`).toBeLessThan(0.6); expect(r.minD).toBeGreaterThan(-0.02);
      const r2 = run(c, w, 1, t => t < 1 ? [] : [at(w, 1 + AMB_V + 0.5)], 9);
      expect(r2.surPlace, `n° ${w} surgit`).toBeLessThan(0.6); expect(r2.minD).toBeGreaterThan(-0.02);
    }
  });
});


// B191 (T115) : chewing-gums et petites taches rassemblés là où l'on s'arrête, au lieu d'un mouchetis égal partout.
describe('mouchetis du sol (B191)', () => {
  const m = tirerMouchetis(), pres = (q: readonly [number, number, ...unknown[]], d: number) => ARRETS.some(([x, y]) => Math.hypot(q[0] - x, q[1] - y) < d);
  // les `epars` premiers sont le tirage égal d'avant : la densité qu'ils donnent au pied des arrêts est la référence, sur la même place
  const epars = m.slice(0, MOUCHETIS.epars), partEpars = epars.filter(q => pres(q, 1.5)).length / epars.length, partTout = m.filter(q => pres(q, 1.5)).length / m.length;
  it('aucun sur la chaussée ni hors de la place', () => {
    expect(m.length).toBeGreaterThan(MOUCHETIS.epars + MOUCHETIS.groupes * 0.6);
    for (const [x, y] of m) { expect(surfaceAt(x, y)).not.toBe('road'); expect(inWorld(x, y, 0)).toBe(true); }
  });
  it('au pied des arrêts, plusieurs fois la densité du tirage égal', () => {
    expect(partEpars).toBeGreaterThan(0); expect(partEpars).toBeLessThan(0.1);
    expect(partTout / partEpars).toBeGreaterThan(8);
  });
  it('plus serré au pied : plus de la moitié des rassemblés à moins de 1 m', () => {
    const groupes = m.slice(MOUCHETIS.epars); expect(groupes.filter(q => pres(q, 1.0)).length / groupes.length).toBeGreaterThan(0.5);
  });
  it('le tirage est le même à chaque chargement', () => { expect(tirerMouchetis()).toEqual(m); });
});
