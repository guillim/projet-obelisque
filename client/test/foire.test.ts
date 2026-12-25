// Foire des Tuileries : la voie du grand huit, le train, les autos tamponneuses, la roue, l'implantation (shared/foire*.ts).
import { describe, expect, it } from 'vitest';
import { angleRoue, AUTO, BASSIN, manegeNeuf, nacelle, nacelleBasse, NOIR, pasManege, pasTrain, piedsVoie, PISTE, pointNeuf, QUAIS, quaiProche, ROUE, solidesFoire, surVoie, TRAIN, trainNeuf, tunnel, vols } from '@shared/foire';
import { laVoie, PAS_VOIE, V_AIR } from '@shared/foire-rail';

const v = laVoie(), P = (i: number) => [v.p[3 * i], v.p[3 * i + 1], v.p[3 * i + 2]], dist = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
describe('grand huit : la voie', () => {
  it('se referme sans cassure : même place, même direction, même vitesse à peu près', () => {
    expect(dist(P(0), P(v.n - 1))).toBeLessThan(0.3);
    let coude = 0; for (let i = 1; i < v.n; i++) { expect(dist(P(i), P(i - 1))).toBeLessThan(PAS_VOIE * 1.6); coude = Math.max(coude, Math.hypot(...[0, 1, 2].map(c => v.f[3 * i + c] - v.f[3 * i - 3 + c]))); }
    expect(coude).toBeLessThan(0.06);   // moins de 3,5° par pas de 20 cm
    for (let c = 0; c < 3; c++) expect(v.f[c]).toBeCloseTo(v.f[3 * v.n - 3 + c], 1);
  });
  it('tient dans l’esplanade, au-dessus du sol, et ne se croise jamais', () => {
    for (let i = 0; i < v.n; i++) { const [x, y, z] = P(i); expect(x).toBeGreaterThan(PISTE.x + PISTE.hw + 3); expect(x).toBeLessThan(586); expect(y).toBeGreaterThan(137); expect(y).toBeLessThan(154); expect(z).toBeGreaterThan(1.3); expect(z).toBeLessThan(40); }
    for (let i = 0; i < v.n; i += 4) for (let j = i + 40; j < v.n - 40 + i; j += 4) if (j < v.n) expect(dist(P(i), P(j)), `${i} et ${j}`).toBeGreaterThan(3.4);
  });
  it('a deux vols en chute libre exacte, une boucle, plus de 90 km/h et assez de vitesse partout', () => {
    expect(vols().length).toBe(2); for (const [a, b] of vols()) expect(b - a).toBeGreaterThan(20);
    for (let i = 2; i < v.n; i++) if (v.genre[i] === V_AIR && v.genre[i - 1] === V_AIR && v.genre[i - 2] === V_AIR) {
      const dt1 = v.t[i] - v.t[i - 1], dt0 = v.t[i - 1] - v.t[i - 2]; if (Math.abs(dt1 - dt0) > 0.0012) continue;
      const az = ((P(i)[2] - P(i - 1)[2]) / dt1 - (P(i - 1)[2] - P(i - 2)[2]) / dt0) / ((dt0 + dt1) / 2); expect(az).toBeGreaterThan(-12.5); expect(az).toBeLessThan(-7.5);
    }
    expect(Math.max(...v.v)).toBeGreaterThan(25); expect(Math.min(...v.v)).toBeGreaterThan(1.9); expect(Math.min(...Array.from({ length: v.n }, (_, i) => v.u[3 * i + 2]))).toBeLessThan(-0.95);
  });
  it('traverse son tunnel sans toucher les murs, et ses pieds ne traversent rien', () => {
    const [a, b] = tunnel(), q = pointNeuf(); expect(b - a).toBeGreaterThan(50);
    for (let s = a; s <= b; s += 0.5) { surVoie(s, q); expect(q.y).toBeGreaterThan(NOIR.y0 + 1.6); expect(q.y).toBeLessThan(NOIR.y1 - 1.6); expect(q.z + 2.4).toBeLessThan(NOIR.z); }
    for (const [x, y, z] of piedsVoie()) for (let i = 0; i < v.n; i++) if (v.p[3 * i + 2] < z - 0.6) expect(Math.hypot(v.p[3 * i] - x, v.p[3 * i + 1] - y), `pied ${x.toFixed(0)},${y.toFixed(0)}`).toBeGreaterThan(1);
  });
});
describe('le train', () => {
  it('part de la gare, fait le tour et s’y arrête, toujours pareil', () => {
    const t = trainNeuf(); let n = 0; while (t.tours < 1 && n < 60 * 90) { pasTrain(t, 1 / 60); n++; }
    expect(t.tours).toBe(1); expect(n / 60).toBeGreaterThan(45); expect(n / 60).toBeLessThan(75); expect(Math.abs(t.s - TRAIN.gare)).toBeLessThan(0.01); expect(t.arret).toBeGreaterThan(0);
    while (t.tours < 2 && n < 60 * 180) { pasTrain(t, 1 / 60); n++; } expect(t.tours).toBe(2);
  });
});
describe('autos tamponneuses', () => {
  const joue = (moi: number) => { const m = manegeNeuf(); let chocs = 0; for (let i = 0; i < 60 * 40; i++) { pasManege(m, moi, Math.sin(i / 70), 1, 1 / 60); for (const a of m.autos) { if (a.choc > 1.5) chocs++; expect(Math.abs(a.x - PISTE.x)).toBeLessThan(PISTE.hw + 0.2); expect(Math.abs(a.y - PISTE.y)).toBeLessThan(PISTE.hh + 0.2); expect(Math.hypot(a.vx, a.vy)).toBeLessThan(12); } } return { m, chocs }; };
  it('restent sur la piste, se cognent, et rejouent à l’identique', () => { const a = joue(0), b = joue(0); expect(a.chocs).toBeGreaterThan(60); expect(a.m.autos).toEqual(b.m.autos); });
  it('je pousse le stick : j’avance ; à gauche : je tourne à gauche ; un choc de face renvoie', () => {
    const m = manegeNeuf(); m.autos.splice(2); const [a, b] = m.autos; Object.assign(a, { x: PISTE.x - 6, y: PISTE.y, h: 0 }); Object.assign(b, { x: PISTE.x + 9, y: PISTE.y + 6 });
    for (let i = 0; i < 40; i++) pasManege(m, 0, 0, 1, 1 / 60); expect(a.vx).toBeGreaterThan(3); expect(Math.abs(a.vy)).toBeLessThan(0.01);
    for (let i = 0; i < 20; i++) pasManege(m, 0, 1, 1, 1 / 60); expect(a.h).toBeGreaterThan(0.3);
    Object.assign(a, { x: PISTE.x, y: PISTE.y, h: 0, vx: 6, vy: 0, w: 0 }); Object.assign(b, { x: PISTE.x + 1.9, y: PISTE.y, h: Math.PI, vx: -6, vy: 0, w: 0 });
    pasManege(m, 0, 0, 0, 1 / 60); expect(a.vx).toBeLessThan(-3); expect(a.choc).toBeGreaterThan(10); expect(AUTO.n).toBe(10);
  });
});
describe('grande roue et implantation', () => {
  it('la nacelle où l’on monte est la plus basse, au ras du quai', () => { const o: [number, number] = [0, 0]; for (let t = 0; t < ROUE.tour; t += 1.7) { const a = angleRoue(t), k = nacelleBasse(a); const h = nacelle(k, a, o)[1]; expect(h).toBeGreaterThan(0.5); expect(h).toBeLessThan(1.2); for (let j = 0; j < ROUE.n; j++) expect(nacelle(j, a, o)[1]).toBeGreaterThanOrEqual(h - 1e-9); } });
  it('chaque quai est libre, à portée, et propose son manège ; les bâtiments ne se chevauchent pas', () => {
    const S = solidesFoire(), dans = (x: number, y: number, r: number) => S.some(b => b.kind === 'circle' ? Math.hypot(b.x - x, b.y - y) < b.r + r : Math.abs(b.x - x) < b.hw + r && Math.abs(b.y - y) < b.hh + r);
    QUAIS.forEach((q, i) => { expect(quaiProche(q.x, q.y)).toBe(i); expect(dans(q.x, q.y, 0.4), q.nom).toBe(false); }); expect(quaiProche(300, 120)).toBe(-1);
    // on traverse la foire à pied d'un bout à l'autre, au sud des manèges
    for (let x = 272; x < 588; x += 0.5) expect(dans(x, 133.6, 0.3), `x ${x}`).toBe(false);
    expect(BASSIN.x1).toBeLessThan(NOIR.x0); expect(PISTE.x - PISTE.hw).toBeGreaterThan(ROUE.x + ROUE.r);
  });
});
