import { describe, it, expect, beforeAll } from 'vitest';
import { banc, marcheur, glissement, resume, vers, tourne, type Banc } from './banc-pose';
import type { Pose } from '../src/people';

const mesure = async () => {
  const b = await banc(8), S: Record<string, number> = {}, G: Record<string, number[]> = {};
  const max = (o: Record<string, number>) => { for (const k in o) S[k] = Math.max(S[k] ?? 0, o[k]); };
  for (const hz of [120, 60]) for (let i = 0; i < 6; i++) {
    const m = marcheur(b, i, (i * 3 + 1) % 10, hz), n = (x: number) => x * hz / 120, sf = hz === 120 ? '' : ' 60';
    m.pas('', n(240));
    m.pas('depart marche' + sf, n(240), 1.4); m.pas('marche' + sf, n(240 + i * 24), 1.4); m.pas('arret marche' + sf, n(360), 0);
    m.pas('depart sprint' + sf, n(240), 6.2, 34); m.pas('sprint' + sf, n(240 + i * 12), 6.2, 34); m.pas('arret sprint' + sf, n(360), 0, 34);
    m.pas('depart marche' + sf, n(240 + i * 24), 1.4); m.s.th = Math.PI; m.pas('demi-tour' + sf, n(360), 1.4); m.pas('arret marche' + sf, n(360), 0);
    m.s.th = m.s.h = 0; m.coupe(); m.pas('', n(240)); m.s.th = Math.PI / 2; m.pas('quart de tour sur place' + sf, n(240));
    // cas coupés : on repart au sprint 0,1 s puis 0,25 s après le début de l'arrêt ; du sprint à la marche
    for (const c of [6, 15]) { m.pas('', n(240), 6.2, 34); m.pas('arret sprint repris' + sf, n(c * 2), 0, 34); m.pas('arret sprint repris' + sf, n(240), 6.2, 34); }
    // hésitation : après l'arrêt, la vitesse de la simulation va et vient de part et d'autre des seuils du freinage (0,5 et 0,7 m/s)
    m.pas('', n(240), 6.2, 34); m.pas('arret sprint hesite' + sf, n(24), 0, 34); for (let r = 0; r < 8; r++) m.pas('arret sprint hesite' + sf, n(12), r % 2 ? 0.4 : 0.8, 34);
    m.pas('arret sprint hesite' + sf, n(240), 0, 34);
    m.pas('', n(240), 6.2, 34); m.pas('sprint vers marche' + sf, n(300), 1.4, 34); m.pas('', n(240));
    max(m.sauts); b.P.hide(i);
  }
  // glissement : chaque cas joué sur 3 profils et, pour les arrêts et le demi-tour, à 8 instants de la foulée (d), toutes les images réunies
  type F = (s: { x: number; y: number; h: number; v: number }, t: number) => void;
  const cas: Record<string, [number, number, (d: number) => F]> = {
    'droit 1.4': [360, 60, () => s => { s.v = 1.4; }], 'droit 6.2': [360, 60, () => s => { s.v = 6.2; }],
    'depart marche': [150, 30, d => (s, t) => vers(s, t > 1 + d ? 1.4 : 0, 4)], 'arret marche': [240, 60, d => (s, t) => vers(s, t < 1.5 + d ? 1.4 : 0, 4)],
    'depart sprint': [150, 30, d => (s, t) => vers(s, t > 1 + d ? 6.2 : 0, 34)], 'arret sprint': [240, 60, d => (s, t) => vers(s, t < 1.5 + d ? 6.2 : 0, 34)],
    'demi-tour sur place': [180, 10, d => (s, t) => { if (t > 0.5 + d) tourne(s, Math.PI); }], 'demi-tour marche': [270, 60, d => (s, t) => { s.v = 1.4; if (t > 1.5 + d) tourne(s, Math.PI); }],
    'virage marche': [300, 60, () => s => { s.v = 1.4; s.h += 1.2 / 60; }], 'virage sprint': [300, 60, () => s => { s.v = 6.2; s.h += 1.5 / 60; }],
  };
  for (const k in cas) { const sp: number[] = [], [nf, saute, f] = cas[k];
    for (const pf of [0, 4, 7]) for (let j = 0; j < (/arret|demi|depart/.test(k) ? 8 : 1); j++) sp.push(...glissement(b, 0, pf, nf, saute, f(j * 0.07)));
    G[k] = resume(sp); }
  // B207 : câlin reçu batte en main (tenue sur l'épaule, puis en plein coup), contre le même câlin sans batte
  const calin = (nom: string, hz: number, avant: Partial<Pose>) => { const { P, J } = b; let prev: number[][] | null = null, t = 9000, m = 0;
    for (const i of [0, 1]) { P.hide(i); P.look(i, i ? 4 : 1, 0x808080); }
    for (let k = 0; k < 3 * hz; k++) { const c = k >= 2 * hz; t += 1 / hz + (k % 3 - 1) * 0.002;
      P.probe(-1); P.pose(1, { x: 0.33, y: 0.1, h: Math.PI, phase: 0, speed: 0, hug: c, avec: c ? 0 : undefined }, t);
      P.probe(0); P.pose(0, { x: 0, y: 0, h: 0, phase: 0, speed: 0, ...(c ? { hug: true, avec: 1 } : avant) }, t);
      const cur = [9, 13].map(q => [J[q * 3] - J[0], J[q * 3 + 1] - J[1], J[q * 3 + 2] - J[2]]);
      if (prev && c) cur.forEach((p, q) => { m = Math.max(m, Math.hypot(p[0] - prev![q][0], p[1] - prev![q][1], p[2] - prev![q][2])); });
      prev = cur; }
    S[nom + ' ' + hz] = m; };
  for (const hz of [120, 60]) { calin('calin sans batte', hz, {}); calin('calin batte epaule', hz, { batte: true });
    calin('calin batte coup', hz, { batte: true, batteT: 0.2, batteV: 0 }); calin('calin batte coup haut', hz, { batte: true, batteT: 0.25, batteV: 1 }); }
  return { S, G };
};

// Cap rendu : la personne 0 marche à 1,4 m/s ; `sim(k)` donne le cap de la simulation à l'image k (120 Hz) ; rend le cap rendu de chaque image
const caps = (b: Banc, sim: (k: number, h: number) => number, n: number, o: Partial<Pose> = {}) => { const { P, J } = b, out: number[][] = []; let x = 0, y = 0, h = 0;
  P.hide(0); P.look(0, 1, 0x808080); P.probe(0);
  for (let k = 0; k < n; k++) { h = sim(k, h); x += 1.4 * Math.cos(h) / 120; y += 1.4 * Math.sin(h) / 120; P.pose(0, { x, y, h, phase: 0, speed: 1.4, ...o }, 7000 + k / 120); out.push([h, J[66]]); }
  return out; };

describe('arrêts et demi-tours (T99)', () => {
  let S: Record<string, number>, G: Record<string, number[]>, b: Banc;
  beforeAll(async () => { ({ S, G } = await mesure()); b = await banc(2);
    if ((globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.T99_MESURE) console.log([...Object.entries(S).map(([k, v]) => k.padEnd(36) + v.toFixed(3)), ...Object.entries(G).map(([k, v]) => k.padEnd(36) + v.map(x => x.toFixed(3)).join(' '))].join('\n')); });
  // Chaque borne est un multiple de la même mesure sur l'allure établie, prise dans la même passe (main 37f775bd, avant T99, entre parenthèses)
  for (const hz of ['', ' 60']) {
    it('B159, demi-tour en marchant : ni les mains ni les pieds ne sautent' + hz, () => {
      // 3,3 et 2,2 fois la marche à 120 Hz, 2,9 et 2,0 à 60 Hz (avant : 17,8 et 8,4 ; 8,6 et 4,1)
      expect(S['demi-tour' + hz + ' mains']).toBeLessThan(5 * S['marche' + hz + ' mains']);
      expect(S['demi-tour' + hz + ' pieds']).toBeLessThan(3 * S['marche' + hz + ' pieds']);
    });
    it('B160, arrêt net au sprint : pas plus vif que la foulée du sprint' + hz, () => {
      // 0,89 et 0,84 fois le sprint à 120 Hz, 0,73 et 0,84 à 60 Hz (avant : 2,9 et 2,5 ; 1,5 et 2,2)
      expect(S['arret sprint' + hz + ' pieds']).toBeLessThan(1.2 * S['sprint' + hz + ' pieds']);
      expect(S['arret sprint' + hz + ' mains']).toBeLessThan(1.2 * S['sprint' + hz + ' mains']);
      // du sprint à la marche sans s'arrêter (avant : 2,9 fois le sprint)
      expect(S['sprint vers marche' + hz + ' pieds']).toBeLessThan(1.2 * S['sprint' + hz + ' pieds']);
    });
    it('B160, arrêt coupé (on repart 0,1 puis 0,25 s après, on hésite autour du seuil) : pas plus vif qu\'un départ au sprint' + hz, () => {
      expect(S['arret sprint repris' + hz + ' pieds']).toBeLessThan(S['depart sprint' + hz + ' pieds']);
      expect(S['arret sprint hesite' + hz + ' pieds']).toBeLessThan(S['depart sprint' + hz + ' pieds']);
    });
    it('B169, dernier pas d\'un arrêt en marchant : à peine plus vif que la marche' + hz, () => {
      // 1,09 et 1,23 fois la marche à 120 Hz, 1,06 et 1,0 à 60 Hz (avant : 2,06 et 2,6 ; 1,66 et 2,2)
      expect(S['arret marche' + hz + ' pieds']).toBeLessThan(1.3 * S['marche' + hz + ' pieds']);
      expect(S['arret marche' + hz + ' mains']).toBeLessThan(1.6 * S['marche' + hz + ' mains']);
    });
    it('B207, câlin reçu batte en main : la main ne saute pas plus que sans batte' + hz, () => {
      const k = hz ? ' 60' : ' 120', sans = S['calin sans batte' + k];
      // 0,97, 1,53 et 0,68 fois le câlin sans batte (avant : 3,0, 3,7 et 2,6)
      expect(S['calin batte epaule' + k]).toBeLessThan(1.15 * sans);
      expect(S['calin batte coup' + k]).toBeLessThan(2 * sans);
      expect(S['calin batte coup haut' + k]).toBeLessThan(1.15 * sans);
    });
  }
  it('les pieds ne glissent pas plus qu\'avant (m/s, moyenne ; bornes entre la mesure d\'avant et celle d\'après)', () => {
    // avant → après : arrêt sprint 0,050 → 0,023 ; arrêt marche 0,038 → 0,024 ; demi-tour en marchant 0,079 → 0,034
    expect(G['arret sprint'][0]).toBeLessThan(0.036);
    expect(G['arret marche'][0]).toBeLessThan(0.031);
    expect(G['demi-tour marche'][0]).toBeLessThan(0.056);
    // inchangés au millième : tout droit, départs, demi-tour sur place, virages (le cap rendu n'a aucun retard dans un virage ordinaire)
    const AVANT: Record<string, number> = { 'droit 1.4': 0.009, 'droit 6.2': 0.134, 'depart marche': 0.005, 'depart sprint': 0.011, 'demi-tour sur place': 0.001, 'virage marche': 0.011, 'virage sprint': 0.150 };
    for (const k in AVANT) expect(G[k][0], k).toBeLessThan(AVANT[k] + 0.001);
  });
  it('B159, cap rendu : part à la première image, ne tourne jamais de plus de 10 rad/s, rejoint la simulation en moins de 0,5 s', () => {
    const c = caps(b, (k, h) => k < 120 || k % 2 ? h : h + (Math.PI - h) * 14 / 60, 240);
    let pas = 0; for (let k = 1; k < c.length; k++) pas = Math.max(pas, Math.abs(c[k][1] - c[k - 1][1]));
    expect(c[120][1]).toBeGreaterThan(0.005);
    expect(pas).toBeLessThan(10 / 120 * 1.01);
    expect(Math.abs(c[180][0] - c[180][1])).toBeLessThan(0.02);
  });
  it('B159, virage ordinaire (1,5 rad/s) : aucun retard du corps sur la simulation', () => {
    const c = caps(b, (_, h) => h + 1.5 / 120, 240);
    expect(Math.max(...c.slice(30).map(([h, r]) => Math.abs(h - r)))).toBeLessThan(0.002);
  });
  it('pendant un geste, le cap rendu est celui de la simulation (les coups visent un point du monde)', () => {
    const c = caps(b, (k, h) => k === 120 ? h + 1 : h, 130, { act: 0, actT: 0.1 });
    expect(Math.abs(c[120][0] - c[120][1])).toBeLessThan(1e-6);
  });
});
