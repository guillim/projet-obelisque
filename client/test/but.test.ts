// Promeneurs avec un but (T51) : traverser au passage quand la voie est libre, regarder un monument ou le concert.
import { describe, expect, it } from 'vitest';
import { K_CROSS, K_LOOK, K_NONE, K_SELFIE, makeGoals, PEDX, P_GO, P_WAIT, stepGoals, type Goals, type Mover } from '@shared/but';
import { knockPed, makePeds, stepPeds, zoneAt, type Ped, type PedGo } from '@shared/peds';
import { PED_ZONES, surfaceAt } from '@shared/world';
import { QUAI } from '@shared/comportements/regarder';
import { CAR_CIRCLE_OFF, CAR_CIRCLE_R, type CarState } from '@shared/car';
import { WALKER_R } from '@shared/walker';

const DT = 1 / 60, N = 36;
function sim(seconds: number, movers: (t: number) => Mover[], each?: (g: Goals, peds: Ped[], t: number, go: (PedGo | null)[]) => void, prep?: (peds: Ped[], g: Goals) => void) {
  const peds = makePeds(N), g = makeGoals(N), go: (PedGo | null)[] = new Array(N).fill(null);
  prep?.(peds, g);
  for (let t = 0; t < seconds; t += DT) {
    go.fill(null); const mv = movers(t); stepGoals(g, peds, N, go, mv, DT); stepPeds(peds, [], DT, go, undefined, N, mv.filter(m => m.v === 0 && m.h !== undefined).map(m => ({ x: m.x, y: m.y, h: m.h, vx: 0, vy: 0, steer: 0, slip: 0 }) as unknown as CarState)); each?.(g, peds, t, go);
  }
  return { peds, g };
}
const NO: Mover[] = [];

describe('passages piétons', () => {
  it('au moins un passage relie deux zones piétonnes', () => {
    expect(PEDX.length).toBe(3);
    for (const e of PEDX) { expect(e.za).not.toBe(e.zb); expect(surfaceAt(e.ax, e.ay)).not.toBe('road'); expect(surfaceAt(e.cx, e.cy)).toBe('road'); }
  });
  it('quelqu\'un traverse et arrive dans la zone d\'en face, en pressant le pas', () => {
    let vmax = 0;
    const { g } = sim(150, () => NO, (gg, peds) => { for (let i = 0; i < N; i++) if (gg.kind[i] === K_CROSS && gg.ph[i] === P_GO) vmax = Math.max(vmax, Math.hypot(peds[i].st.vx, peds[i].st.vy)); });
    expect(g.crossed).toBeGreaterThan(0); expect(vmax).toBeGreaterThan(1.7);
  });
  it('il attend au bord tant qu\'une voiture roule vers le passage (contrôle : il traverse sans elle)', () => {
    // une voiture qui tourne en rond à 8 m/s autour du centre du passage de chaque piéton : jamais libre
    const near = (t: number) => PEDX.map(e => ({ x: e.cx + 9 * Math.cos(t), y: e.cy + 9 * Math.sin(t), v: 8 }));
    let onRoad = 0;
    const { g } = sim(120, near, (gg, peds) => { for (let i = 0; i < N; i++) if (gg.kind[i] === K_CROSS && gg.ph[i] === P_GO) onRoad++; });
    expect(onRoad).toBe(0); expect(g.crossed).toBe(0);
    const free = sim(120, () => NO); expect(free.g.crossed).toBeGreaterThan(0);
  });
  it('il part dès que la voie se libère, après un moment à attendre', () => {
    // qui veut traverser dépend du tirage : on recommence, départs décalés (chaque simulation est la même à départ égal, B324)
    let blocked = true, wait = 0, went = -1;
    for (let k = 0; k < 6 && wait <= 60; k++) { blocked = true; wait = 0; went = -1; sim(100, t => (t < 40 ? PEDX.map(e => ({ x: e.cx, y: e.cy, v: 6 })) : NO), (gg, _p, t) => {
      for (let i = 0; i < N; i++) { if (gg.kind[i] === K_CROSS && gg.ph[i] === P_WAIT && t < 40) wait++; if (gg.kind[i] === K_CROSS && gg.ph[i] === P_GO && went < 0) went = t; }
      if (t > 40) blocked = false;
    }, peds => { for (const p of peds) p.wait += k * 1.3; }); }
    expect(wait).toBeGreaterThan(60); expect(went).toBeGreaterThan(40); expect(went).toBeLessThan(80); expect(blocked).toBe(false);
  });
  it('une voiture garée en travers de son chemin en pleine traversée : il s\'arrête devant, puis renonce et regagne le trottoir', () => {
    // la voiture arrive après le départ, à 40 % du chemin devant le premier promeneur qui traverse ; elle ne bouge plus
    let car: Mover | null = null, i0 = -1, tCar = -1, closest = 1e9, gaveUp = -1;
    sim(120, () => (car ? [car] : NO), (gg, peds, t) => {
      if (!car) { for (let i = 0; i < N; i++) if (gg.kind[i] === K_CROSS && gg.ph[i] === P_GO && Math.hypot(peds[i].st.vx, peds[i].st.vy) > 1) { const e = PEDX[gg.cr[i]]; i0 = i; tCar = t; car = { x: gg.x[i] + (gg.ex[i] - gg.x[i]) * 0.5, y: gg.y[i] + (gg.ey[i] - gg.y[i]) * 0.5, v: 0 }; void e; break; } return; }
      closest = Math.min(closest, Math.hypot(peds[i0].st.x - car.x, peds[i0].st.y - car.y));
      if (gaveUp < 0 && !(gg.kind[i0] === K_CROSS && gg.ph[i0] === P_GO)) gaveUp = t - tCar;
    });
    expect(closest).toBeGreaterThan(2.5); expect(gaveUp).toBeGreaterThan(5); expect(gaveUp).toBeLessThan(20);
  });
  it('il ne démarre pas tant qu\'une voiture est arrêtée sur le passage', () => {
    let worst = 1e9;
    sim(100, () => PEDX.map(e => ({ x: e.cx, y: e.cy, v: 0 })), (gg, peds) => { for (let i = 0; i < N; i++) if (gg.kind[i] === K_CROSS) { const e = PEDX[gg.cr[i]]; worst = Math.min(worst, Math.hypot(peds[i].st.x - e.cx, peds[i].st.y - e.cy)); } });
    expect(worst).toBeGreaterThan(2.9);
  });
  // Un passager à mi-chemin, une voiture en travers du chemin vers le trottoir d'en face (à 85 %) : il doit regagner un trottoir quand même
  const barree = (trigger: 'tenu' | 'coup') => {
    let car: Mover | null = null, i0 = -1, onRoadT = 0, hit = false, tCar = 0, closest = 1e9;
    const { peds } = sim(100, () => (car ? [car] : NO), (gg, peds, t) => {
      if (!car) {
        for (let i = 0; i < N; i++) if (gg.kind[i] === K_CROSS && gg.ph[i] === P_GO) {
          const e = PEDX[gg.cr[i]], f = Math.hypot(peds[i].st.x - gg.x[i], peds[i].st.y - gg.y[i]) / e.len;
          if (f < 0.55) break;
          i0 = i; tCar = t; car = { x: gg.x[i] + (gg.ex[i] - gg.x[i]) * 0.85, y: gg.y[i] + (gg.ey[i] - gg.y[i]) * 0.85, v: 0, h: Math.atan2(gg.ey[i] - gg.y[i], gg.ex[i] - gg.x[i]) + Math.PI / 2 }; break;
        }
        return;
      }
      if (trigger === 'coup' && !hit) { hit = true; knockPed(peds[i0], 0.1, 0); }
      closest = Math.min(closest, Math.hypot(peds[i0].st.x - car.x, peds[i0].st.y - car.y));
      if (surfaceAt(peds[i0].st.x, peds[i0].st.y) === 'road' && t - tCar < 60) onRoadT += DT;
    });
    void peds;
    return { onRoadT, closest };
  };
  it('en pleine traversée, voiture en travers du trottoir d\'en face : il regagne un trottoir et ne reste pas sur la chaussée', () => {
    const r = barree('tenu'); expect(r.onRoadT).toBeLessThan(30); expect(r.closest).toBeGreaterThan(2.5);
  });
  it('frappé sur la chaussée avec la voiture en travers du trottoir le plus proche : il regagne un trottoir', () => {
    const r = barree('coup'); expect(r.onRoadT).toBeLessThan(35); expect(r.closest).toBeGreaterThan(2.5);
  });
  it('renversé en traversant, il rejoint un trottoir et reprend la promenade', () => {
    let hit = -1, i0 = -1, after = -1, rejoint = false;
    const { g, peds } = sim(150, () => NO, (gg, peds, t) => {
      if (hit > 0 && t > hit + 1 && gg.kind[i0] !== K_CROSS && zoneAt(peds[i0].st.x, peds[i0].st.y) >= 0) rejoint = true;
      if (hit > 0 && after < 0) after = gg.kind[i0];
      if (hit < 0) for (let i = 0; i < N; i++) if (gg.kind[i] === K_CROSS && gg.ph[i] === P_GO) { hit = t; i0 = i; knockPed(peds[i], 2, 0); break; }
    });
    expect(hit).toBeGreaterThan(0); expect(after).not.toBe(K_CROSS);
    expect(rejoint).toBe(true); if (g.kind[i0] !== K_CROSS) expect(zoneAt(peds[i0].st.x, peds[i0].st.y)).toBeGreaterThanOrEqual(0);   // (à la fin, il peut traverser de nouveau)
  });
  it('un promeneur regarde un lieu à distance, tourné vers lui, puis repart', () => {
    let faced = 0, worst = 0;
    const { g } = sim(150, () => NO, (gg, peds, _t, go) => {
      for (let i = 0; i < N; i++) if (gg.kind[i] === K_LOOK && gg.ph[i] === P_WAIT) {
        const s = peds[i].st, want = Math.atan2(gg.fy[i] - s.y, gg.fx[i] - s.x); let e = s.h - want; e = Math.abs(Math.atan2(Math.sin(e), Math.cos(e)));
        if (Math.hypot(s.vx, s.vy) < 0.1 && e < 0.3) faced++; worst = Math.max(worst, Math.hypot(gg.fx[i] - s.x, gg.fy[i] - s.y));
        if (go[i]?.speed !== 0) expect(go[i]?.speed).toBe(0);
      }
    });
    expect(g.looked).toBeGreaterThan(2); expect(faced).toBeGreaterThan(200); expect(worst).toBeGreaterThan(2);
  });
  it('les promeneurs en groupe, le vendeur et ceux qui agissent n\'ont pas de but', () => {
    // T43 : un meneur de groupe ne prend que le selfie ; ses voisins viennent s'y serrer, sans but à eux
    let hud = 0, posed = 0;
    const { g, peds } = sim(300, () => NO, (gg, peds2) => { for (let i = 0; i < N; i++) { if (gg.hd[i]) { hud++; if (!(peds2[i].lead >= 0)) expect(peds2[i].lead).toBeGreaterThanOrEqual(0); } if (gg.sf[i] === 2) { posed++; const s = peds2[i].st; if (!(Math.hypot(s.vx, s.vy) < 0.05)) expect(Math.hypot(s.vx, s.vy)).toBeLessThan(0.05); } if (gg.kind[i] !== K_NONE) { if (peds2[i].lead !== -1) expect(peds2[i].lead).toBe(-1); if (peds2[i].grp >= 0 && gg.kind[i] !== K_SELFIE) expect(gg.kind[i]).toBe(K_SELFIE); if (i === 8) expect(i).not.toBe(8); } } });
    expect(peds.length).toBe(N); expect(g.n).toBe(N); expect(g.selfies).toBeGreaterThan(2); expect(hud).toBeGreaterThan(0); expect(posed).toBeGreaterThan(0);
    const p2 = makePeds(N), g2 = makeGoals(N), go2: (PedGo | null)[] = new Array(N).fill(null);
    for (let t = 0; t < 120; t += DT) { go2.fill(null); for (let i = 0; i < N; i++) go2[i] = { dx: 0, dy: 0, speed: 0 }; stepGoals(g2, p2, N, go2, NO, DT); }
    expect(g2.kind.every(k => k === K_NONE)).toBe(true);
    void PED_ZONES;
  });
  it('un groupe s\'arrête bavarder : le meneur patiente, les autres se tournent vers lui', () => {
    const peds = makePeds(N), go: (PedGo | null)[] = new Array(N).fill(null); let chat = 0, faced = 0;
    for (let t = 0; t < 150; t += DT) {
      stepPeds(peds, [], DT, go, undefined, N);
      for (const f of peds) if (f.lead >= 0) {
        const L = peds[f.lead]; if (L.wait < 4 || Math.hypot(L.st.vx, L.st.vy) > 0.1 || Math.hypot(f.st.vx, f.st.vy) > 0.1) continue;
        chat++; let e = f.st.h - Math.atan2(L.st.y - f.st.y, L.st.x - f.st.x); e = Math.abs(Math.atan2(Math.sin(e), Math.cos(e))); if (e < 0.3) faced++;
      }
    }
    expect(chat).toBeGreaterThan(200); expect(faced / chat).toBeGreaterThan(0.8);
  });
});

describe('voitures et promeneurs', () => {
  it('un promeneur qui marche droit vers une voiture arrêtée ne la traverse pas', () => {
    {
      const peds = makePeds(N), p = peds[3], go: (PedGo | null)[] = new Array(N).fill(null);
      const car = { x: 0, y: 0, h: 1.2, vx: 0, vy: 0, steer: 0, slip: 0 } as unknown as CarState;
      // voiture au milieu du chemin : sur le terre-plein, le promeneur marche en ligne droite vers l'est à travers elle
      p.st.x = 56; p.st.y = 0; p.st.vx = p.st.vy = 0; car.x = 61; car.y = 0; car.h = Math.PI / 2; car.vx = 0; car.vy = 0;
      go[3] = { dx: 1, dy: 0, speed: 1.5 }; let worst = 1e9;
      for (let t = 0; t < 8; t += DT) { stepPeds(peds, [], DT, go, undefined, N, [car]); worst = Math.min(worst, Math.min(Math.hypot(p.st.x - car.x, p.st.y - (car.y + CAR_CIRCLE_OFF)), Math.hypot(p.st.x - car.x, p.st.y - car.y), Math.hypot(p.st.x - car.x, p.st.y - (car.y - CAR_CIRCLE_OFF)))); }
      expect(worst).toBeGreaterThan(CAR_CIRCLE_R + WALKER_R - 0.1);
    }
  });
  it('selfie de groupe (T43) : un voisin ne passe jamais à moins de 0,45 m du meneur, en approche comme en pose, sur 900 s', () => {
    let closest = 9, posed = 0;
    sim(900, () => NO, (gg, peds) => { for (let j = 0; j < N; j++) { const q = peds[j], L = q.lead >= 0 ? peds[q.lead] : null; if (!L || gg.kind[q.lead] !== K_SELFIE || gg.ph[q.lead] !== P_WAIT) continue;
      posed++; closest = Math.min(closest, Math.hypot(q.st.x - L.st.x, q.st.y - L.st.y)); } });
    expect(posed).toBeGreaterThan(600); expect(closest).toBeGreaterThan(0.45);
  });
  it('selfie sur le quai (T129, B120) : des promeneurs du trottoir sud posent dos à la Seine, près du parapet, hors de tout objet ; sans les lieux du quai, aucun', () => {
    // la pose (bras levé) au sud de y = -160 : seuls les lieux du quai y mènent (témoin : la même simulation sans eux, QUAI vidé le temps du témoin)
    // une seule marche de 1500 s sert aux poses et aux regards vers l'eau (même graine : T161)
    let regards = 0;
    const poses = () => {
      const vus: number[][] = []; regards = 0;
      sim(1500, () => NO, (gg, peds) => { for (let i = 0; i < N; i++) {
        if (peds[i].st.y >= -160) continue;
        if (gg.sf[i] === 2) vus.push([i, peds[i].st.x, peds[i].st.y, peds[i].st.h]);
        if (gg.kind[i] === K_LOOK && gg.ph[i] === P_WAIT) { regards++; if (Math.hypot(peds[i].st.vx, peds[i].st.vy) < 0.05 && gg.t[i] < -1 && !(Math.sin(peds[i].st.h) < -0.5)) expect(Math.sin(peds[i].st.h), `promeneur ${i}`).toBeLessThan(-0.5); }
      } });
      return vus;
    };
    const vus = poses(), qui = new Set(vus.map(v => v[0]));
    // deux promeneurs vivent sur ce trottoir, un de chaque côté du pont (rangs 30 et 24, zones 11 et 12) : chacun pose, plus de 5 s bras levé en tout
    expect(qui.has(30)).toBe(true); expect(qui.has(24)).toBe(true);
    expect(vus.filter(v => v[1] > 0).length).toBeGreaterThan(300); expect(vus.filter(v => v[1] < 0).length).toBeGreaterThan(300);
    for (const [i, x, y, h] of vus) {
      // jugé sans `expect` d'abord : il n'est appelé que pour une pose fautive (des milliers de poses, T161)
      if (PED_ZONES.some(z => x >= z[0] && x <= z[1] && y >= z[2] && y <= z[3]) && y >= -170.01 && y <= -165.5 && Math.sin(h) > 0.5 && surfaceAt(x, y) !== 'road') continue;
      expect(PED_ZONES.findIndex(z => x >= z[0] && x <= z[1] && y >= z[2] && y <= z[3]), `promeneur ${i}`).toBeGreaterThanOrEqual(0);
      expect(y, `promeneur ${i}`).toBeGreaterThanOrEqual(-170.01); expect(y).toBeLessThanOrEqual(-165.5);
      // dos à l'eau : le cap a une part vers le nord (la place), jamais vers le fleuve
      expect(Math.sin(h), `promeneur ${i} cap ${h}`).toBeGreaterThan(0.5);
      expect(surfaceAt(x, y)).not.toBe('road');
    }
    // et l'on vient aussi regarder l'eau : arrêté au parapet, tourné vers le fleuve
    expect(regards).toBeGreaterThan(60);
    const garde = QUAI.splice(0, QUAI.length);
    try { expect(poses().length).toBe(0); } finally { QUAI.push(...garde); }
  });
  it('selfies (T43) pris sur la seule part des regards : à chaque tirage, la traversée est choisie exactement comme sans selfie', () => {
    let cross = 0, selfie = 0;
    // positions variées : les 20 états d'une même marche, pris après autant de pas que la boucle (k % 20) × 3 s d'avant (T62b : une
    // seule marche de 57 s au lieu de 480, mêmes états au pas près)
    const etats: Ped[][] = [], w = makePeds(N), wgo: (PedGo | null)[] = new Array(N).fill(null);
    for (let m = 0, n = 0; m < 20; m++) {
      let pas = 0; for (let t = 0; t < m * 3; t += DT) pas++;
      for (; n < pas; n++) { wgo.fill(null); stepPeds(w, [], DT, wgo, undefined, N); }
      etats.push(structuredClone(w));
    }
    for (let k = 0; k < 240; k++) {
      const out = [true, false].map(on => { const peds = structuredClone(etats[k % 20]), g = makeGoals(N, 7 + k * 13), go: (PedGo | null)[] = new Array(N).fill(null), i = [0, 18, 21, 22, 24, 25, 26, 30, 31, 33, 34, 35][k % 12];
        g.selfie = on; g.cd.fill(1e9); g.cd[i] = 0; stepGoals(g, peds, N, go, NO, DT); return g.kind[i]; });
      expect(out[0] === K_CROSS).toBe(out[1] === K_CROSS); if (out[0] === K_SELFIE) expect([K_LOOK, K_NONE]).toContain(out[1]);   // sans selfie : un regard (ou son point jugé encombré)
      if (out[0] === K_CROSS) cross++; if (out[0] === K_SELFIE) selfie++;
    }
    expect(cross).toBeGreaterThan(10); expect(selfie).toBeGreaterThan(10);
  });
});
