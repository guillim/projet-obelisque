// Camion à crêpes (T26) : emprise solide, vendeur au comptoir, file de 3 à 6 personnes, attente 20 à 60 s, départ avec la crêpe.
import { describe, expect, it } from 'vitest';
import { serviceTendu, SERT_AVANT, SERT_APRES, SERT_ATTENTE, COUNTER, HOLD_T, inTruck, makeCrepes, PAT_MAX, seedCrepes, Q_MAX, Q_MIN, slot, stepCrepes, STAY_MAX, STAY_MIN, TRUCK, truckFloor, VENDOR, V_LOST, type Crepes } from '@shared/crepes';
import { knockPed, makePeds, stepPeds, type Ped, type PedGo } from '@shared/peds';
import { COINS, CAR_SPAWNS, spawnPoint } from '@shared/proto';
import { staticGap, makeProps, STATICS, START_LINE, surfaceAt } from '@shared/world';
import { collideStatics, makeWalker } from '@shared/walker';

const DT = 1 / 60, N = 36;
function sim(seconds: number, each?: (q: Crepes, peds: Ped[], t: number) => void, me?: () => { x: number; y: number; vx: number; vy: number } | null) {
  const peds = makePeds(N), q = makeCrepes(N), go: (PedGo | null)[] = new Array(N).fill(null);
  seedCrepes(q, peds); let mine = 0;
  for (let n = 0; n < seconds * 60; n++) {
    go.fill(null);
    if (stepCrepes(q, peds, N, go, me ? me() : null, DT)) mine++;
    stepPeds(peds, [], DT, go);
    each?.(q, peds, n * DT);
  }
  return { peds, q, mine };
}

describe('camion à crêpes', () => {
  it('est solide, hors chaussée, loin du tour, des pièces, des voitures garées, des apparitions', () => {
    const boxes = STATICS.filter(s => s.tag === 'truck'); expect(boxes.length).toBe(4);
    for (let x = TRUCK.x0; x <= TRUCK.x1; x += 0.25) for (let y = TRUCK.y0; y <= TRUCK.y1; y += 0.25) expect(surfaceAt(x, y)).not.toBe('road');
    const d = (x: number, y: number) => Math.max(0, Math.abs(x - TRUCK.x) - (TRUCK.x1 - TRUCK.x0) / 2, Math.abs(y - (TRUCK.y0 + TRUCK.y1) / 2) - (TRUCK.y1 - TRUCK.y0) / 2);
    for (const [x, y] of COINS) expect(d(x, y)).toBeGreaterThan(8);
    for (const [x, y] of CAR_SPAWNS) expect(d(x, y)).toBeGreaterThan(8);
    for (let id = 0; id < 18; id++) { const [x, y] = spawnPoint(id); expect(d(x, y)).toBeGreaterThan(8); }
    expect(TRUCK.y1).toBeLessThan(START_LINE.y - 20);
    for (const p of makeProps()) expect(d(p.x, p.y)).toBeGreaterThan(0.5);
    // personne n'entre : un corps poussé contre le comptoir reste dehors
    const w = makeWalker(TRUCK.x0 - 0.3, -39, 0); for (let i = 0; i < 30; i++) { w.x += 0.05; collideStatics(w); } expect(w.x).toBeLessThan(TRUCK.x0);
    for (let k = 0; k < Q_MAX + 2; k++) { const s = slot(k, { x: 0, y: 0 }); expect(surfaceAt(s.x, s.y)).not.toBe('road'); expect(STATICS.every(b => staticGap(b, s.x, s.y) > 0.4)).toBe(true); }
  });

  it('au plus 4 qui attendent et 4 en chemin, au moins 3 dans la file 60 % du temps, attente de 20 à 60 s, départ avec la crêpe ; le vendeur reste derrière son comptoir', () => {
    let maxLen = 0, maxWalk = 0, filled = 0, samples = 0, gone = 0, checked = 0; const left: number[] = [];
    const seen = new Set<number>(), servedAt = new Map<number, number>();
    const { q, peds } = sim(600, (q, peds, t) => {
      const arrived = q.line.filter(k => q.arr[k] >= 0).length; maxLen = Math.max(maxLen, arrived); maxWalk = Math.max(maxWalk, q.line.length - arrived);
      if (t > 60) { samples++; if (q.line.length >= Q_MIN) filled++; }
      const v = peds[VENDOR].st; if (Math.round(t * 60) % 30 === 0) expect(v.x > TRUCK.x0 && v.x < TRUCK.x1 && v.y > TRUCK.y0 && v.y < TRUCK.y1).toBe(true);
      for (let i = 0; i < N; i++) if (q.hold[i] > HOLD_T - DT * 1.5 && !seen.has(i)) { seen.add(i); left.push(i); servedAt.set(i, t); }
      // dans les 20 s qui suivent sa crêpe, il est reparti (à plus de 4 m du comptoir)
      for (const [i, t0] of servedAt) { const d = Math.hypot(peds[i].st.x - COUNTER.x, peds[i].st.y - COUNTER.y);
        if (d > 4) { servedAt.delete(i); checked++; gone++; } else if (t - t0 >= 20) { servedAt.delete(i); checked++; } }
    });
    expect(maxLen).toBeLessThanOrEqual(4); expect(maxWalk).toBeLessThanOrEqual(4);   // 4 et 4 mesurés, pas les constantes (T62b)
    expect(q.served).toBeGreaterThan(8);
    expect(filled / samples).toBeGreaterThan(0.6);
    for (let i = 0; i < N; i++) if (q.stay[i] >= 0) { expect(q.stay[i]).toBeGreaterThanOrEqual(STAY_MIN - 0.01); expect(q.stay[i]).toBeLessThanOrEqual(STAY_MAX + 1); }
    expect(left).not.toContain(VENDOR);
    expect(checked).toBeGreaterThan(5); expect(gone).toBe(checked);
    void peds;
  });

  // T980 : servi, il revenait au bout de 30 s avec la même crêpe (90 s en main) : la moitié du temps quelqu'un faisait la queue en mangeant
  it('sur dix minutes, personne en file (ni suiveur d\'un meneur en file) avec une crêpe en main ; la file reste vivante et la crêpe s\'en va avec le client', () => {
    let enMain = 0, pas = 0, somme = 0, loin = 0, portees = 0; const vu = new Set<number>();
    const { q } = sim(600, (q, peds) => {
      pas++; somme += q.line.length;
      for (let i = 0; i < N; i++) if (q.hold[i] > 0 && (q.line.includes(i) || (peds[i].lead >= 0 && q.line.includes(peds[i].lead)))) enMain++;
      // servi et parti avec elle : à 15 m du comptoir ou plus, la crêpe encore à la main
      for (let i = 0; i < N; i++) if (q.hold[i] > 0) { if (!vu.has(i)) { vu.add(i); portees++; } if (Math.hypot(peds[i].st.x - COUNTER.x, peds[i].st.y - COUNTER.y) > 15 && vu.has(i)) { vu.delete(i); loin++; } } else vu.delete(i);
    });
    expect(enMain / 60, 's avec une crêpe en main dans la file').toBe(0);
    expect(somme / pas).toBeGreaterThan(2.5); expect(q.served).toBeGreaterThan(15);
    expect(loin).toBeGreaterThan(portees / 2);
  });

  it('le vendeur tend la crêpe avant chaque service et garde le bras tendu juste après, jamais quand il ne sert pas (T125, B38)', () => {
    // suivi pas à pas de la vraie file : état du geste à chaque pas, et instants des services (q.served augmente)
    const etats: number[] = [], servis: number[] = []; let avant = 0, ferme = 0, coupe = 0, renverse = false;
    const { q } = sim(900, (q, peds, t) => {
      const e = serviceTendu(q); etats.push(e); if (q.served > avant) { servis.push(etats.length - 1); avant = q.served; }
      if (!q.open) {
        ferme++; expect(e).toBe(0);
        // le client attendu est toujours là et son heure approche : sans le vendeur, la règle seule tendrait la crêpe
        const k = q.line[0]; if (k !== undefined && q.arr[k] >= 0 && q.leave[k] - q.clock < SERT_AVANT && q.leave[k] - q.clock > -SERT_ATTENTE) coupe++;
      }
      // vers la moitié, le vendeur est renversé au moment où il tend une crêpe : le geste s'arrête tant qu'il ne sert pas
      if (!renverse && t > 450 && e === 1) { renverse = true; knockPed(peds[VENDOR], 3, 0); }
    });
    expect(renverse).toBe(true); expect(q.served).toBeGreaterThan(8); expect(ferme).toBeGreaterThan(60); expect(coupe).toBeGreaterThan(60);
    const N1 = Math.round(SERT_AVANT * 60), N2 = Math.round(SERT_APRES * 60); let annonces = 0;
    for (const k of servis) {
      // à l'instant du service et pendant SERT_APRES : bras tendu, main vide ; ensuite le bras revient
      for (let j = 0; j < N2 - 1; j++) expect(etats[k + j], `après ${k}`).toBe(2);
      expect(etats[k + N2 + 2] ?? 0, `fin ${k}`).not.toBe(2);
      // un client arrivé à l'heure est annoncé : la crêpe est tendue pendant tout SERT_AVANT avant qu'il la prenne
      if (etats[k - 1] === 1) { annonces++; let n = 0; while (etats[k - 1 - n] === 1) n++; expect(n, `avant ${k}`).toBeGreaterThanOrEqual(N1 - 2); expect(n).toBeLessThanOrEqual(Math.round((SERT_AVANT + SERT_ATTENTE) * 60) + 1); }
    }
    expect(annonces).toBeGreaterThanOrEqual(servis.length - 2);
    // jamais de crêpe tendue sans service au bout, sauf attente du client bornée : aucune suite de 1 plus longue que SERT_AVANT + SERT_ATTENTE
    let n1 = 0; for (const e of etats) { n1 = e === 1 ? n1 + 1 : 0; expect(n1).toBeLessThanOrEqual(Math.round((SERT_AVANT + SERT_ATTENTE) * 60) + 1); }
  });
  it('quand il tend la crêpe et quand il la donne, le vendeur est arrêté, tourné vers le client au comptoir (T125, revue)', () => {
    // 30 minutes de la vraie file : à chaque pas où le geste est demandé, cap du vendeur vers le comptoir et vitesse
    let pas = 0, pire = 0, vite = 0, servis = 0, avant = 0;
    sim(1800, (q, peds) => {
      if (q.served > avant) { servis++; avant = q.served; }
      if (!serviceTendu(q)) return;
      const s = peds[VENDOR].st, d = Math.atan2(COUNTER.y - s.y, COUNTER.x - s.x) - s.h; pas++;
      pire = Math.max(pire, Math.abs(Math.atan2(Math.sin(d), Math.cos(d)))); vite = Math.max(vite, Math.hypot(s.vx, s.vy));
    });
    expect(servis).toBeGreaterThan(30); expect(pas).toBeGreaterThan(servis * 50);
    expect(pire).toBeLessThan(0.15); expect(vite).toBeLessThan(0.15);
  });

  it('un promeneur renversé ou qui agit quitte la file ; un servi repart avec sa crêpe à la main', () => {
    const peds = makePeds(N), q = makeCrepes(N), go: (PedGo | null)[] = new Array(N).fill(null);
    seedCrepes(q, peds); go.fill(null); stepCrepes(q, peds, N, go, null, DT);
    expect(q.line.length).toBe(Q_MIN);
    const a = q.line[1], b = q.line[2];
    knockPed(peds[a], 3, 0); go.fill(null); stepCrepes(q, peds, N, go, null, DT);
    expect(q.line).not.toContain(a);
    go.fill(null); go[b] = { dx: 1, dy: 0, speed: 2 }; stepCrepes(q, peds, N, go, null, DT);
    expect(q.line).not.toContain(b);
    const f = q.line[0]; let t = 0;
    while (q.line.includes(f) && t < 70) { go.fill(null); stepCrepes(q, peds, N, go, null, DT); stepPeds(peds, [], DT, go); t += DT; }
    const d0 = Math.hypot(peds[f].st.x - COUNTER.x, peds[f].st.y - COUNTER.y);
    for (let n = 0; n < 60 * 15; n++) { go.fill(null); stepCrepes(q, peds, N, go, null, DT); stepPeds(peds, [], DT, go); }
    expect(Math.hypot(peds[f].st.x - COUNTER.x, peds[f].st.y - COUNTER.y)).toBeGreaterThan(d0 + 3);
    expect(q.hold[f]).toBeGreaterThan(0);                                    // 15 s après, reparti, il a toujours sa crêpe à la main
  });

  it('le joueur fait la queue comme tout le monde, est servi, et quitte la file en s\'éloignant', () => {
    const me = { x: 30, y: -39, vx: 0, vy: 0 }; let joinedAt = -1, servedAt = -1;
    const peds = makePeds(N), q = makeCrepes(N), go: (PedGo | null)[] = new Array(N).fill(null);
    seedCrepes(q, peds);
    for (let n = 0; n < 60 * 120 && servedAt < 0; n++) {
      const t = n * DT;
      if (q.line.includes(N)) { const s = slot(q.line.indexOf(N), { x: 0, y: 0 }); me.x += (s.x - me.x) * 0.2; me.y += (s.y - me.y) * 0.2; }
      else if (t > 1) { let a = 0; while (a < q.line.length && q.arr[q.line[a]] >= 0) a++; const s = slot(a, { x: 0, y: 0 }); me.x = s.x; me.y = s.y; }
      go.fill(null);
      if (stepCrepes(q, peds, N, go, me, DT)) servedAt = t;
      stepPeds(peds, [], DT, go);
      if (joinedAt < 0 && q.line.includes(N)) joinedAt = t;
    }
    expect(joinedAt).toBeGreaterThan(0);
    expect(servedAt - joinedAt).toBeGreaterThanOrEqual(STAY_MIN - 0.1); expect(servedAt - joinedAt).toBeLessThanOrEqual(STAY_MAX + 1);
    expect(q.hold[N]).toBeGreaterThan(HOLD_T - 1);
    // une autre fois : je rejoins, puis je m'en vais
    const q2 = makeCrepes(N), p2 = makePeds(N); seedCrepes(q2, p2); go.fill(null); stepCrepes(q2, p2, N, go, null, DT);
    const s = slot(q2.line.length, { x: 0, y: 0 }), m2 = { x: s.x, y: s.y, vx: 0, vy: 0 };
    go.fill(null); stepCrepes(q2, p2, N, go, m2, DT); expect(q2.line).toContain(N);
    m2.x -= 6; for (let n = 0; n < 120; n++) { go.fill(null); stepCrepes(q2, p2, N, go, m2, DT); }
    expect(q2.line).not.toContain(N);
  });
});

describe('contournement du camion', () => {
  it('un promeneur qui doit passer de l\'autre côté du camion le contourne au lieu d\'y rester collé', () => {
    for (const [x0, y0, x1, y1] of [[49, -40, 58, -40], [58, -39, 47, -38], [52.5, -46, 52.5, -33], [50.5, -42.3, 72, -43.8], [52.5, -34, 52.5, -48]]) {
      const peds = makePeds(N), q = makeCrepes(N), go: (PedGo | null)[] = new Array(N).fill(null);
      q.attract = 1e9;                                                              // pas de file : seul le contournement joue
      const p = peds[0]; p.lead = -1; p.grp = -1; Object.assign(p.st, { x: x0, y: y0, vx: 0, vy: 0 }); p.tx = x1; p.ty = y1; p.wait = 0;
      for (let i = 1; i < N; i++) if (peds[i].lead === 0) peds[i].lead = -1;
      let n = 0; for (; n < 60 * 40 && Math.hypot(p.st.x - x1, p.st.y - y1) > 0.9; n++) { go.fill(null); stepCrepes(q, peds, N, go, null, DT); go.fill(null, 1); stepPeds(peds, [], DT, go); p.tx = x1; p.ty = y1; p.wait = 0; }
      expect(Math.hypot(p.st.x - x1, p.st.y - y1), `${x0},${y0} → ${x1},${y1}`).toBeLessThan(0.9);
    }
  });
});

describe('amis (T22) et file', () => {
  it('un promeneur pris ailleurs (ami qui suit quelqu\'un) n\'est ni attiré ni gardé dans la file', () => {
    const peds = makePeds(N), q = makeCrepes(N), go: (PedGo | null)[] = new Array(N).fill(null);
    seedCrepes(q, peds); const f = q.line[0], taken = (i: number) => i === f || i % 2 === 1;
    for (let n = 0; n < 60 * 120; n++) {
      go.fill(null); stepCrepes(q, peds, N, go, null, DT, taken); stepPeds(peds, [], DT, go);
      for (const k of q.line) expect(taken(k)).toBe(false);
    }
    expect(q.hold[f]).toBe(0);
  });
});

describe('mêmes règles pour tous : le vendeur', () => {
  it('renversé, titubant ou engourdi : personne n\'est servi, la file attend, certains renoncent ; relevé, il sert de nouveau', () => {
    for (const state of ['down', 'stag', 'lull'] as const) {
      const peds = makePeds(N), q = makeCrepes(N), go: (PedGo | null)[] = new Array(N).fill(null);
      seedCrepes(q, peds); const v = peds[VENDOR], s0 = q.served;
      for (let n = 0; n < 60 * (PAT_MAX + 10); n++) {
        if (state === 'down') { v.down = 3; v.tilt = Math.PI / 2; } else if (state === 'stag') v.stag = 1; else v.lull = 1;
        go.fill(null); stepCrepes(q, peds, N, go, null, DT); stepPeds(peds, [], DT, go);
        expect(q.served, state).toBe(s0); expect(q.open).toBe(false);
      }
      expect(q.quit, state).toBeGreaterThan(0);
      Object.assign(v, { down: 0, tilt: 0, stag: 0, lull: 0 });
      for (let n = 0; n < 60 * 90; n++) { go.fill(null); stepCrepes(q, peds, N, go, null, DT); stepPeds(peds, [], DT, go); }
      expect(q.served, state).toBeGreaterThan(s0);
    }
  });

  it('poussé dehors, il revient à pied par la porte arrière (sans téléportation) ; on rend sa hauteur depuis le plancher', () => {
    for (const [x, y] of [[52.1, -36.2], [56.5, -40], [48.5, -44.5], [52.5, -33.5]]) {
      const peds = makePeds(N), q = makeCrepes(N), go: (PedGo | null)[] = new Array(N).fill(null);
      seedCrepes(q, peds); const v = peds[VENDOR]; Object.assign(v.st, { x, y, vx: 0, vy: 0 });
      let back = -1, jump = 0, px = x, py = y;
      for (let n = 0; n < 60 * 30 && back < 0; n++) {
        go.fill(null); stepCrepes(q, peds, N, go, null, DT); stepPeds(peds, [], DT, go);
        if (n > 5) jump = Math.max(jump, Math.hypot(v.st.x - px, v.st.y - py)); px = v.st.x; py = v.st.y;   // (le premier pas peut le décoller d’un objet)
        if (inTruck(v.st.x, v.st.y)) back = n * DT;
      }
      expect(back, `${x},${y}`).toBeGreaterThan(0); expect(back).toBeLessThan(V_LOST); expect(jump).toBeLessThan(0.2);
    }
    expect(truckFloor(52.1, -39)).toBeCloseTo(TRUCK.floor); expect(truckFloor(50, -39)).toBe(0); expect(truckFloor(52.1, -36.7)).toBeGreaterThan(0);
  });
});

describe('corps près du camion', () => {
  it('dans la file, deux personnes debout ne se chevauchent pas (centres à plus de 0,5 m, écart des corps de T22)', () => {
    let close = 0, samples = 0;
    sim(300, (q, peds, t) => {
      if (t < 20 || Math.round(t * 60) % 15) return;
      // ceux de la file et de leur groupe : un passant la traverse comme partout sur la place (B780)
      const file = (i: number) => q.line.includes(i) || q.line.includes(peds[i].lead);
      for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) {
        const a = peds[i], b = peds[j]; if (!file(i) || !file(j) || i === VENDOR || j === VENDOR || a.down > 0 || b.down > 0) continue;
        if (Math.hypot(a.st.x - 50, a.st.y + 40) > 8) continue;
        samples++; if (Math.hypot(a.st.x - b.st.x, a.st.y - b.st.y) < 0.49) close++;
      }
    });
    expect(samples).toBeGreaterThan(100); expect(close).toBeLessThanOrEqual(3);
  });
});
