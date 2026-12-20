// Promeneurs avec un but (T51) : traverser au passage quand la voie est libre, regarder un monument ou le concert.
import { describe, expect, it } from 'vitest';
import { K_CROSS, K_LOOK, K_NONE, makeGoals, PEDX, P_GO, P_WAIT, stepGoals, type Goals, type Mover } from '@shared/but';
import { knockPed, makePeds, stepPeds, zoneAt, type Ped, type PedGo } from '@shared/peds';
import { PED_ZONES, surfaceAt } from '@shared/world';
import { CAR_CIRCLE_OFF, CAR_CIRCLE_R, type CarState } from '@shared/car';
import { WALKER_R } from '@shared/walker';

const DT = 1 / 60, N = 36;
function sim(seconds: number, movers: (t: number) => Mover[], each?: (g: Goals, peds: Ped[], t: number, go: (PedGo | null)[]) => void, prep?: (peds: Ped[], g: Goals) => void) {
  const peds = makePeds(N), g = makeGoals(N), go: (PedGo | null)[] = new Array(N).fill(null);
  prep?.(peds, g);
  for (let t = 0; t < seconds; t += DT) {
    go.fill(null); stepGoals(g, peds, N, go, movers(t), DT); stepPeds(peds, [], DT, go, undefined, N); each?.(g, peds, t, go);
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
    let blocked = true, wait = 0, went = -1;
    sim(100, t => (t < 40 ? PEDX.map(e => ({ x: e.cx, y: e.cy, v: 6 })) : NO), (gg, _p, t) => {
      for (let i = 0; i < N; i++) { if (gg.kind[i] === K_CROSS && gg.ph[i] === P_WAIT && t < 40) wait++; if (gg.kind[i] === K_CROSS && gg.ph[i] === P_GO && went < 0) went = t; }
      if (t > 40) blocked = false;
    });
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
  it('renversé en traversant, il rejoint un trottoir et reprend la promenade', () => {
    let hit = -1, i0 = -1, after = -1;
    const { peds } = sim(150, () => NO, (gg, peds, t) => {
      if (hit > 0 && after < 0) after = gg.kind[i0];
      if (hit < 0) for (let i = 0; i < N; i++) if (gg.kind[i] === K_CROSS && gg.ph[i] === P_GO) { hit = t; i0 = i; knockPed(peds[i], 2, 0); break; }
    });
    expect(hit).toBeGreaterThan(0); expect(after).toBe(K_NONE);
    expect(zoneAt(peds[i0].st.x, peds[i0].st.y)).toBeGreaterThanOrEqual(0);
  });
  it('un promeneur regarde un lieu à distance, tourné vers lui, puis repart', () => {
    let faced = 0, worst = 0;
    const { g } = sim(150, () => NO, (gg, peds, _t, go) => {
      for (let i = 0; i < N; i++) if (gg.kind[i] === K_LOOK && gg.ph[i] === P_WAIT) {
        const s = peds[i].st, want = Math.atan2(gg.fy[i] - s.y, gg.fx[i] - s.x); let e = s.h - want; e = Math.abs(Math.atan2(Math.sin(e), Math.cos(e)));
        if (Math.hypot(s.vx, s.vy) < 0.1 && e < 0.3) faced++; worst = Math.max(worst, Math.hypot(gg.fx[i] - s.x, gg.fy[i] - s.y));
        expect(go[i]?.speed).toBe(0);
      }
    });
    expect(g.looked).toBeGreaterThan(2); expect(faced).toBeGreaterThan(200); expect(worst).toBeGreaterThan(2);
  });
  it('les promeneurs en groupe, le vendeur et ceux qui agissent n\'ont pas de but', () => {
    const { g, peds } = sim(100, () => NO, (gg, peds2, _t, go) => { for (let i = 0; i < N; i++) if (gg.kind[i] !== K_NONE) { expect(peds2[i].grp).toBe(-1); expect(i).not.toBe(8); } });
    expect(peds.length).toBe(N); expect(g.n).toBe(N);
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
});
