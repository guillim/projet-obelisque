import { describe, it, expect, beforeAll } from 'vitest';
import { banc, marcheur, glissement, resume, vers, tourne, joueur, ecart, retard, type Banc, type Image } from './banc-pose';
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
  const calin = (nom: string, hz: number, avant: Partial<Pose>, tout: Partial<Pose> = {}) => { const { P, J } = b; let prev: number[][] | null = null, t = 9000, m = 0;
    for (const i of [0, 1]) { P.hide(i); P.look(i, i ? 4 : 1, 0x808080); }
    for (let k = 0; k < 3 * hz; k++) { const c = k >= 2 * hz; t += 1 / hz + (k % 3 - 1) * 0.002;
      P.probe(-1); P.pose(1, { x: 0.33, y: 0.1, h: Math.PI, phase: 0, speed: 0, hug: c, avec: c ? 0 : undefined }, t);
      P.probe(0); P.pose(0, { x: 0, y: 0, h: 0, phase: 0, speed: 0, ...(c ? { hug: true, avec: 1 } : avant), ...tout }, t);
      const cur = [9, 13].map(q => [J[q * 3] - J[0], J[q * 3 + 1] - J[1], J[q * 3 + 2] - J[2]]);
      if (prev && c) cur.forEach((p, q) => { m = Math.max(m, Math.hypot(p[0] - prev![q][0], p[1] - prev![q][1], p[2] - prev![q][2])); });
      prev = cur; }
    S[nom + ' ' + hz] = m; };
  for (const hz of [120, 60]) { calin('calin sans batte', hz, {}); calin('calin sans batte ni aplomb', hz, {}, { loin: true }); calin('calin batte epaule', hz, { batte: true });
    calin('calin batte coup', hz, { batte: true, batteT: 0.2, batteV: 0 }); calin('calin batte coup haut', hz, { batte: true, batteT: 0.25, batteV: 1 }); }
  return { S, G };
};

// Le joueur, mené par le manche comme dans le jeu (shared/walker.ts, 6,2 m/s, 34 m/s²) : demi-tours, gestes lancés pendant qu'il tourne, batte
const M = 1.4 / 6.2;
const mesureJoueur = async () => {
  const b = await banc(4), R: Record<string, number> = {};
  const fin = (l: Image[], t0: number) => { let k = l.length - 1; while (k > 0 && retard(l[k]) < 0.1 && Math.abs(Math.atan2(Math.sin(l[k].h - Math.PI), Math.cos(l[k].h - Math.PI))) < 0.1) k--; return l[k].t - t0 + 1 / 120; };
  const pic = (l: Image[], t0: number, t1: number, c: 'mains' | 'pieds') => Math.max(...l.filter(x => x.t > t0 && x.t <= t1).map(x => x[c]));
  for (const [nom, m] of [['marche', M], ['sprint', 1]] as [string, number][]) for (const hz of [120, 60]) {
    // demi-tour : le manche s'inverse à 2 s ; fin = dernier instant où le corps dessiné est à plus de 0,1 rad du nouveau cap
    const l = joueur(b, 0, 1, hz, 4, t => ({ mx: t < 2 ? m : -m }));
    if (hz === 120) R['demi-tour ' + nom + ' fini (s)'] = fin(l, 2);
    // T1121 : en marchant, un seul instant de la foulée tirait le résultat au sort (pieds de 3,6 à 9,1 cm par image avant T1121) : moyenne de 8 instants
    const tous = nom === 'sprint' ? [l] : Array.from({ length: 8 }, (_, j) => joueur(b, 0, 1, hz, 3.2 + j * 0.15, t => ({ mx: t < 2 + j * 0.15 ? m : -m })));
    for (const c of ['mains', 'pieds'] as const) R[`demi-tour ${nom} ${c} ${hz}`] = tous.reduce((a, x, j) => a + pic(x, 2 + j * 0.15, 3 + j * 0.15, c), 0) / tous.length;
    R[`${nom} etabli mains ${hz}`] = pic(l, 1, 2, 'mains'); R[`${nom} etabli pieds ${hz}`] = pic(l, 1, 2, 'pieds');
    // manche inversé toutes les 0,25 s pendant 3 s : part des images où le corps est à plus de 0,1 rad de la simulation
    if (hz === 120) { const z = joueur(b, 0, 1, hz, 5, t => ({ mx: t < 2 || Math.floor((t - 2) / 0.25) % 2 ? m : -m })).filter(x => x.t > 2); R['zigzag ' + nom + ' part en retard'] = z.filter(x => retard(x) > 0.1).length / z.length; R['zigzag ' + nom + ' retard moyen (rad)'] = z.reduce((m, x) => m + retard(x), 0) / z.length; R['zigzag ' + nom + ' retard max (rad)'] = Math.max(...z.map(retard)); }
  }
  // B259 : coup de poing 0,25 s après un demi-tour au sprint (le geste gèle le joueur au cap de la simulation), à 60 Hz
  for (const hz of [60, 120]) { const l = joueur(b, 0, 1, hz, 3.2, t => t < 2 ? { mx: 1 } : t < 2.25 ? { mx: -1 } : { mx: 0, gel: true }, t => t > 2.25 ? { act: 1, actT: t - 2.25 } : {});
    const seul = joueur(b, 1, 1, hz, 3.2, t => t < 2.25 ? { mx: 0 } : { mx: 0, gel: true }, t => t > 2.25 ? { act: 1, actT: t - 2.25 } : {});
    R['poing apres demi-tour mains ' + hz] = pic(l, 2.25, 3.2, 'mains'); R['poing seul mains ' + hz] = pic(seul, 2.25, 3.2, 'mains');
    if (hz === 60) R['poing apres demi-tour retard au contact (rad)'] = retard(l.find(x => x.t >= 2.25 + 0.2 - 1e-6)!); }
  // batte : coup lancé cap posé d'un coup de 1 puis 2,5 rad ; retard du corps au début, à 0,05 s, au contact (0,24 s) ; people.cap = cap dessiné
  for (const a of [1, 2.5]) { const l = joueur(b, 0, 1, 60, 3.2, t => t < 2 ? { mx: 0 } : { mx: 0, gel: true, cap: a }, t => t > 2 ? { batte: true, batteT: t - 2, batteV: 0 } : { batte: true });
    const at = (t: number) => l.find(x => x.t >= 2 + t - 1e-6)!;
    R[`batte ${a} rad retard debut`] = retard(at(1 / 60)); R[`batte ${a} rad retard 0,05 s`] = retard(at(0.05)); R[`batte ${a} rad retard contact`] = retard(at(0.24));
    R[`batte ${a} rad mains`] = pic(l, 2, 3, 'mains'); R[`batte ${a} rad cap lu - cap dessine`] = Math.max(...l.map(x => Math.abs(x.cap - x.rh))); }
  // premier coup de batte main vide, contre le même coup batte tenue depuis 2 s : écart des mains à 0,10 et 0,15 s
  { const coup = (t: number): Partial<Pose> => t > 2 ? { batte: true, batteT: t - 2, batteV: 0 } : {};
    const vide = joueur(b, 0, 1, 60, 3, () => ({ mx: 0 }), coup), tenue = joueur(b, 1, 1, 60, 3, () => ({ mx: 0 }), t => t > 2 ? coup(t) : { batte: true });
    for (const t of [0.1, 0.15]) { const k = vide.findIndex(x => x.t >= 2 + t - 1e-6); R[`premier coup main vide ecart ${t} s`] = ecart(vide[k], tenue[k]); } }
  // croisé juste après un coup de batte (0,3 s), contre le même croisé sans batte : écart des mains au contact (0,2 s)
  { const avec = joueur(b, 0, 1, 60, 3, () => ({ mx: 0 }), t => t > 2.3 ? { act: 1, actT: t - 2.3 } : t > 2 ? { batte: true, batteT: t - 2, batteV: 0 } : { batte: true });
    const sans = joueur(b, 1, 1, 60, 3, () => ({ mx: 0 }), t => t > 2.3 ? { act: 1, actT: t - 2.3 } : {});
    const k = avec.findIndex(x => x.t >= 2.5 - 1e-6); R['croise apres batte ecart au contact'] = ecart(avec[k], sans[k]); R['croise apres batte mains'] = pic(avec, 2.3, 3, 'mains'); }
  return R;
};

// Cap rendu : la personne 0 marche à 1,4 m/s ; `sim(k)` donne le cap de la simulation à l'image k (120 Hz) ; rend le cap rendu de chaque image
const caps = (b: Banc, sim: (k: number, h: number) => number, n: number, o: Partial<Pose> = {}) => { const { P, J } = b, out: number[][] = []; let x = 0, y = 0, h = 0;
  P.hide(0); P.look(0, 1, 0x808080); P.probe(0);
  for (let k = 0; k < n; k++) { h = sim(k, h); x += 1.4 * Math.cos(h) / 120; y += 1.4 * Math.sin(h) / 120; P.pose(0, { x, y, h, phase: 0, speed: 1.4, ...o }, 7000 + k / 120); out.push([h, J[66]]); }
  return out; };

describe('arrêts et demi-tours (T99)', () => {
  let S: Record<string, number>, G: Record<string, number[]>, R: Record<string, number>, b: Banc;
  beforeAll(async () => { ({ S, G } = await mesure()); R = await mesureJoueur(); b = await banc(2);
    if ((globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.T99_MESURE) console.log([...Object.entries(S).map(([k, v]) => k.padEnd(36) + v.toFixed(3)), ...Object.entries(R).map(([k, v]) => ('J ' + k).padEnd(50) + v.toFixed(3)), ...Object.entries(G).map(([k, v]) => k.padEnd(36) + v.map(x => x.toFixed(3)).join(' '))].join('\n')); });
  // Chaque borne est un multiple de la même mesure sur l'allure établie, prise dans la même passe (main 37f775bd, avant T99, entre parenthèses)
  for (const hz of ['', ' 60']) {
    it('B159, demi-tour en marchant : ni les mains ni les pieds ne sautent' + hz, () => {
      // 4,2 et 2,8 fois la marche à 120 Hz, 3,7 et 2,2 à 60 Hz (avant : 9,1 et 4,2 ; 8,6 et 4,1)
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
      // T124 (B310) : un départ part maintenant des pieds côte à côte et non d'une phase quelconque de la foulée ; le départ au sprint
      // du banc bouge donc moins (pieds 0,194 → 0,166 m par image à 60 Hz, mains 0,168 → 0,101) et l'arrêt repris, pris à d'autres
      // phases, mesure 0,169 (0,137) : 1,02 fois le départ à 60 Hz, 0,75 à 120 Hz
      // T1121 : le départ de référence s'est adouci (pieds 0,105 → 0,073 m à 120 Hz) et l'arrêt repris n'a pas bougé (0,081 → 0,082) : 1,13 fois
      expect(S['arret sprint repris' + hz + ' pieds']).toBeLessThan(1.2 * S['depart sprint' + hz + ' pieds']);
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
      // T272 : le témoin de la batte sur l'épaule est le câlin sans batte et sans l'aplomb (`loin`). Avec l'aplomb, les bras qui pendent
      // partent décollés du corps et le câlin sans batte saute moins (3,0 → 2,6 cm par image à 120 Hz), alors que la main qui tenait la
      // batte fait le même chemin (3,24 → 3,20 cm) : contre ce témoin-là le rapport montait à 1,24 sans que la batte ait rien changé
      expect(S['calin batte epaule' + k]).toBeLessThan(1.15 * S['calin sans batte ni aplomb' + k]);
      expect(S['calin batte coup' + k]).toBeLessThan(2 * sans);
      expect(S['calin batte coup haut' + k]).toBeLessThan(1.15 * sans);
    });
  }
  it('les pieds ne glissent pas plus qu\'avant (m/s, moyenne ; bornes entre la mesure d\'avant et celle d\'après)', () => {
    // avant → après : arrêt sprint 0,050 → 0,023 ; arrêt marche 0,038 → 0,024 ; demi-tour en marchant 0,079 → 0,056
    expect(G['arret sprint'][0]).toBeLessThan(0.036);
    expect(G['arret marche'][0]).toBeLessThan(0.031);
    expect(G['demi-tour marche'][0]).toBeLessThan(0.068);
    // inchangés au millième : tout droit, départs, demi-tour sur place, virages (le cap rendu n'a aucun retard dans un virage ordinaire)
    // T1121 : départ au sprint 0,011 → 0,021 (la marche capturée est plus lente, la foulée la traverse plus vite) ; virage en marchant 0,011 → 0,016 (les pieds s'ouvrent vers le virage)
    const AVANT: Record<string, number> = { 'droit 1.4': 0.009, 'droit 6.2': 0.134, 'depart marche': 0.005, 'depart sprint': 0.021, 'demi-tour sur place': 0.001, 'virage marche': 0.016, 'virage sprint': 0.150 };
    for (const k in AVANT) expect(G[k][0], k).toBeLessThan(AVANT[k] + 0.001);
  });
  it('B159, cap rendu : part à la première image, ne tourne jamais de plus de 14 rad/s au pas, rejoint la simulation en moins de 0,5 s', () => {
    const c = caps(b, (k, h) => k < 120 || k % 2 ? h : h + (Math.PI - h) * 14 / 60, 240);
    let pas = 0; for (let k = 1; k < c.length; k++) pas = Math.max(pas, Math.abs(c[k][1] - c[k - 1][1]));
    expect(c[120][1]).toBeGreaterThan(0.005);
    expect(pas).toBeLessThan(14 / 120 * 1.01);
    expect(Math.abs(c[180][0] - c[180][1])).toBeLessThan(0.02);
  });
  it('B159, virage ordinaire (1,5 rad/s) : aucun retard du corps sur la simulation', () => {
    const c = caps(b, (_, h) => h + 1.5 / 120, 240);
    expect(Math.max(...c.slice(30).map(([h, r]) => Math.abs(h - r)))).toBeLessThan(0.002);
  });
  it('geste : le cap posé d\'un coup (1 rad) est rejoint à 20 rad/s au plus, à moins de 0,02 rad au contact d\'un coup de poing (0,2 s)', () => {
    const c = caps(b, (k, h) => k === 120 ? h + 1 : h, 160, { act: 0, actT: 0.1 });
    let pas = 0; for (let k = 1; k < c.length; k++) pas = Math.max(pas, Math.abs(c[k][1] - c[k - 1][1]));
    expect(pas).toBeLessThan(20 / 120 * 1.01);
    expect(Math.abs(c[144][0] - c[144][1])).toBeLessThan(0.02);
  });
  // la prise au sol à deux n'est plus au cap exact depuis T124 (B263) : test/corps.test.ts
  // Le joueur mené par le manche (shared/walker.ts). Entre parenthèses : main 37f775bd, puis 7d6707ca (premier passage de T99)
  it('revue 1, batte : dessinée au cap du corps, et le corps est face à la voiture au contact, cap posé de 1 ou 2,5 rad', () => {
    // people.cap n'existait pas ; retard au contact 0,000 et 0,000 rad (7d6707ca : 0,003 et 0,233)
    for (const a of [1, 2.5]) { expect(R[`batte ${a} rad cap lu - cap dessine`]).toBeLessThan(1e-6); expect(R[`batte ${a} rad retard contact`]).toBeLessThan(0.02); }
    // les mains ne vont pas plus vite que pendant le coup lui-même (cap posé de 2,5 rad : 0,598 sur main, 0,409 sur 7d6707ca)
    expect(R['batte 2.5 rad mains']).toBeLessThan(1.1 * R['batte 1 rad mains']);
  });
  it('revue 2, batte : prise aussi vive qu\'avant, bras libre au contact d\'un croisé qui suit un coup de batte', () => {
    // écart des mains au coup batte tenue : 0,328 et 0,194 m à 0,10 et 0,15 s (main : 0,328 et 0,194 ; 7d6707ca : 0,712 et 0,540)
    expect(R['premier coup main vide ecart 0.1 s']).toBeLessThan(0.4);
    expect(R['premier coup main vide ecart 0.15 s']).toBeLessThan(0.25);
    // écart au même croisé sans batte, au contact : 0,010 m (main : 0,065 ; 7d6707ca : 0,166)
    expect(R['croise apres batte ecart au contact']).toBeLessThan(0.03);
  });
  it('revue 3, geste lancé pendant que le corps finit de tourner : le retard se résorbe sans saut et avant le contact', () => {
    // coup de poing 0,25 s après un demi-tour au sprint : 1,25 et 1,15 fois le même coup à l\'arrêt (main : 1,08 et 1,03 ; 7d6707ca : 3,5 et 6,2)
    for (const hz of [60, 120]) expect(R['poing apres demi-tour mains ' + hz]).toBeLessThan(1.5 * R['poing seul mains ' + hz]);
    expect(R['poing apres demi-tour retard au contact (rad)']).toBeLessThan(0.02);
  });
  it('revue 4, le corps ne traîne pas derrière le manche : demi-tour fini avec la simulation, mains et pieds nettement sous main', () => {
    // fini (corps à moins de 0,1 rad du nouveau cap) : marche 0,300 s, sprint 0,400 s (main : 0,267 et 0,400 ; 7d6707ca : 0,400 et 0,533)
    expect(R['demi-tour sprint fini (s)']).toBeLessThan(0.42);
    expect(R['demi-tour marche fini (s)']).toBeLessThan(0.34);
    // plus grand déplacement par image mesuré sur main 37f775bd avec ce banc : chaque mesure reste sous 0,7 fois celle de main (0,8 pour les pieds en marchant à 120 Hz : 6,3 cm en moyenne, avant comme après T1121)
    const MAIN: Record<string, number> = { 'demi-tour marche mains 120': 0.097, 'demi-tour marche pieds 120': 0.085, 'demi-tour marche mains 60': 0.191, 'demi-tour marche pieds 60': 0.168,
      'demi-tour sprint mains 120': 0.141, 'demi-tour sprint pieds 120': 0.184, 'demi-tour sprint mains 60': 0.278, 'demi-tour sprint pieds 60': 0.238 };
    for (const k in MAIN) expect(R[k], k).toBeLessThan((k === 'demi-tour marche pieds 120' ? 0.8 : 0.7) * MAIN[k]);
  });
});
