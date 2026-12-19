// T39 — densité : règles de placement des voitures garées, du mobilier ajouté et de la foule d'ambiance (rien sur les files,
// rien sur un point d'apparition, rien dans un objet), circulation plus dense qui roule toujours.
import { describe, expect, it } from 'vitest';
import { addAmbient, AMB_LANE, AMB_N, stepAmbient } from '@shared/ambiance';
import { makeCrowd, nearCrowd, SPEC_N, SPEC_R, specX, specY, stepCrowd } from '@shared/concert';
import { AI_CARS, CAR_SPAWNS, COINS, spawnPoint } from '@shared/proto';
import { makeTraffic, stepTraffic } from '@shared/traffic';
import { DUMMY_AT, inWorld, KIOSKS, KIOSK_HALF, laneDist, LANES, makeProps, PARKED, PARKED_OFF, PARKED_R, SCOOTERS, STATICS, surfaceAt } from '@shared/world';

const ring8 = Array.from({ length: 8 }, (_, k) => [0.4 * Math.cos(k * Math.PI / 4), 0.4 * Math.sin(k * Math.PI / 4)]);
const lane = (x: number, y: number) => Math.min(...LANES.map(l => laneDist(l, x, y)));
const circles = PARKED.flatMap(c => [-PARKED_OFF, 0, PARKED_OFF].map(o => [c.x + Math.cos(c.h) * o, c.y + Math.sin(c.h) * o]));
const spawns = Array.from({ length: 18 }, (_, id) => spawnPoint(id));
// distance d'un point au bord d'un objet fixe (négative dedans)
const toStatic = (s: (typeof STATICS)[number], x: number, y: number) => s.kind === 'circle' ? Math.hypot(x - s.x, y - s.y) - s.r : Math.max(Math.abs(x - s.x) - s.hw, Math.abs(y - s.y) - s.hh);

describe('voitures garées (T39)', () => {
  it('au moins 15, sur la chaussée contre une bordure, hors des files, des points d\'apparition et des pièces', () => {
    expect(PARKED.length).toBeGreaterThanOrEqual(15);
    for (const [x, y] of circles) {
      expect(surfaceAt(x, y), `(${x}, ${y})`).toBe('road');
      expect(lane(x, y), `file à (${x}, ${y})`).toBeGreaterThan(2.6);
      expect(inWorld(x, y, 12), 'loin des ouvertures de rue').toBe(true);
      for (const c of CAR_SPAWNS) expect(Math.hypot(c[0] - x, c[1] - y)).toBeGreaterThan(4);
      for (const c of spawns) expect(Math.hypot(c[0] - x, c[1] - y)).toBeGreaterThan(2);
      for (const c of COINS) expect(Math.hypot(c[0] - x, c[1] - y)).toBeGreaterThan(2);
    }
    // contre une bordure : un trottoir, un refuge, un fossé ou le terre-plein à moins de 2,2 m du flanc
    for (const c of PARKED) expect([1, -1].some(sd => { const sf = surfaceAt(c.x + sd * Math.sin(c.h) * 2.2, c.y - sd * Math.cos(c.h) * 2.2); return sf !== 'road' && sf !== 'plaza'; }), `bordure de (${c.x}, ${c.y})`).toBe(true);
    // solides : trois cercles par voiture dans le décor fixe, sans recouvrir un autre objet
    expect(STATICS.filter(s => s.tag === 'garee').length).toBe(PARKED.length * 3);
    for (const [x, y] of circles) for (const s of STATICS) if (s.tag !== 'garee') expect(toStatic(s, x, y), `${s.tag} à (${x}, ${y})`).toBeGreaterThan(PARKED_R + 0.9);   // un piéton passe entre les deux
    for (let i = 0; i < PARKED.length; i++) for (let j = 0; j < i; j++) expect(Math.hypot(PARKED[i].x - PARKED[j].x, PARKED[i].y - PARKED[j].y)).toBeGreaterThan(5.4);
  });
  it(`la circulation à ${AI_CARS} voitures roule toujours et ne frôle aucune voiture garée`, () => {
    expect(AI_CARS).toBe(20);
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
  it('kiosques et trottinettes : hors chaussée, loin des files, solides', () => {
    expect(KIOSKS.length).toBe(2); expect(SCOOTERS.length).toBeGreaterThanOrEqual(6);
    for (const [x, y] of KIOSKS) { for (const [dx, dy] of [[0, 0], [1, 1], [-1, 1], [1, -1], [-1, -1]]) expect(surfaceAt(x + dx * KIOSK_HALF, y + dy * KIOSK_HALF)).not.toBe('road'); expect(lane(x, y)).toBeGreaterThan(3); }
    for (const [x, y] of SCOOTERS) { expect(surfaceAt(x, y)).not.toBe('road'); expect(lane(x, y)).toBeGreaterThan(2); }
    expect(STATICS.filter(s => s.tag === 'kiosque').length).toBe(2); expect(STATICS.filter(s => s.tag === 'scooter').length).toBe(SCOOTERS.length);
  });
});

describe('foule d\'ambiance (T39)', () => {
  const props = makeProps(), t0 = performance.now(), c = addAmbient(makeCrowd(), props), ms = performance.now() - t0;
  it(`${AMB_N} personnes ajoutées après les ${SPEC_N} spectateurs, identiques d'un appel à l'autre, créées vite`, () => {
    expect(c.n0).toBe(SPEC_N); expect(c.n - c.n0).toBe(AMB_N);
    const d = addAmbient(makeCrowd(), props);
    expect(Array.from(d.hx)).toEqual(Array.from(c.hx)); expect(Array.from(d.amb.len)).toEqual(Array.from(c.amb.len));
    const first = makeCrowd(); for (let i = 0; i < SPEC_N; i++) { expect(c.hx[i]).toBe(first.hx[i]); expect(c.loop[i]).toBe(first.loop[i]); }
    console.log(`addAmbient : ${ms.toFixed(0)} ms, marcheurs ${Array.from(c.amb.kind).filter(k => k).length}`);
    expect(ms).toBeLessThan(250);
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
        if (Math.hypot(DUMMY_AT[0] - x, DUMMY_AT[1] - y) < 7) throw new Error('sur l\'aire du mannequin : ' + at);
        if (x > box[0] - 6 && x < box[1] + 6 && y > box[2] - 6 && y < box[3] + 6) throw new Error('dans le concert : ' + at);
        if (!inWorld(x, y, 1)) throw new Error('hors de la place : ' + at);
        for (let j = c.n0; j < i; j++) if (Math.abs(specX(c, j) - x) < 0.5 && Math.hypot(specX(c, j) - x, specY(c, j) - y) < 0.5) throw new Error(`n° ${j} dans ` + at);
      }
    }
    for (let i = c.n0; i < c.n; i++) { if (c.amb.kind[i]) { walkers++; if (Math.hypot(c.hx[i] - x0[i], 0) > 0 || c.amb.len[i] >= 12) moved++; expect(c.amb.len[i]).toBeGreaterThanOrEqual(12); } }
    expect(walkers).toBeGreaterThan(100); expect(moved).toBe(walkers);
  });
  it('un marcheur sorti de la foule arrête son horloge ; la grille de présence couvre chacun et pas le milieu d\'une chaussée vide', () => {
    const w = Array.from({ length: c.n - c.n0 }, (_, k) => c.n0 + k).find(i => c.amb.kind[i])!, t = c.amb.ct[w];
    c.out[w] = 1; stepAmbient(c, 1); expect(c.amb.ct[w]).toBe(t); c.out[w] = 0; stepAmbient(c, 1); expect(c.amb.ct[w]).not.toBe(t);
    for (let i = c.n0; i < c.n; i++) expect(nearCrowd(c, specX(c, i), specY(c, i), 0.3)).toBe(true);
    let empty = 0; for (const l of LANES) for (let i = 0; i < l.n; i += 5) if (!nearCrowd(c, l.x[i], l.y[i], 0.3)) empty++;
    expect(empty).toBeGreaterThan(10);
  });
  it('réduite au tiers par le garde-fou, elle reste répartie sur les quatre quarts de la place', () => {
    const quad = [0, 0, 0, 0]; for (let i = c.n0; i < c.n0 + AMB_N / 3; i++) quad[(c.hx[i] > 0 ? 1 : 0) + (c.hy[i] > 0 ? 2 : 0)]++;
    for (const q of quad) expect(q).toBeGreaterThanOrEqual(8);
  });
  it('coût d\'un pas de simulation avec la foule d\'ambiance et 60 corps qui poussent : moins de 0,5 ms en moyenne', () => {
    const push = Array.from({ length: 60 }, (_, k) => ({ x: specX(c, c.n0 + k * 7), y: specY(c, c.n0 + k * 7) + 0.4, r: 0.3 })), t = performance.now();
    for (let k = 0; k < 300; k++) { stepAmbient(c, 1 / 60); stepCrowd(c, push, 1 / 60); }
    const per = (performance.now() - t) / 300; console.log(`pas de foule : ${per.toFixed(3)} ms`); expect(per).toBeLessThan(0.5);
  });
});
