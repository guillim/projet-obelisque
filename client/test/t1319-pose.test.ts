// T1319 : le geste « se frayer un passage » sur le vrai squelette, image par image, sans navigateur : la règle partagée sent des gens, la pose
// du jeu (poseBouscule) la montre. Ce qui se voit de dos, à la caméra du jeu, est mesuré en travers du corps. `T1319_MESURE=1` écrit les mesures.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { bousculeNeuf, croiser, pasBouscule, type Bouscule } from '@shared/bousculade';
import { banc, type Banc } from './banc-pose';
import { chargerPaquet } from './banc-tenue';
import { objets } from './jauge-alloc';
import { B, NB } from '../src/personnages/squelette';
import { ACT_JAB } from '../src/personnages/gestes';
import { GENRE_JOUEUR, type Pose } from '../src/people';

vi.mock('../src/jeu/monde', () => ({ DT: 1 / 60, meBody: {}, walker: {} }));
vi.mock('../src/jeu/etat', () => ({ abri: 0, shake: 0, setShake: () => {} }));
vi.mock('../src/audio', () => ({ thud: () => {} }));
const { poseBouscule } = await import('../src/jeu/bousculade');
// @ts-expect-error process : module Node, absent des types du client
const MESURE = !!process.env.T1319_MESURE;
const dire = (...a: unknown[]) => { if (MESURE) console.error(a.join(' ')); };

interface Vue { s: number; b: Bouscule; p: THREE.Vector3[]; q: THREE.Quaternion[] }
let bc: Banc, t = 100, corps: [string, () => void][];
beforeAll(async () => {
  const seul = await banc(1), plein = await banc(1); await chargerPaquet(plein);
  const repli = (pf: number): [string, () => void] => [`repli ${pf}`, () => { bc = seul; bc.P.hide(0); bc.P.look(0, pf, 0x808080); }];
  const paquet = (pf: number): [string, () => void] => [`paquet ${pf}`, () => { bc = plein; bc.P.hide(0); bc.P.look(0, pf, 0x808080, GENRE_JOUEUR); }];
  corps = [repli(0), repli(3), repli(7), paquet(0), paquet(2)];
});
type Gens = (s: number, sent: (dx: number, dy: number, touche?: boolean) => void) => void;
/** Une foule serrée : quelqu'un de chaque côté, et un troisième devant. */
const FOULE: Gens = (s, sent) => { if (s < 0 || s > 4) return; sent(0.45, 0.35); sent(0.4, -0.38); sent(0.95, 0.05, false); };
/** Un seul passant, frôlé à gauche (1) ou à droite (-1). */
const PASSANT = (cote: number): Gens => (s, sent) => { const dx = 0.8 - v * s; if (s >= 0 && dx > -0.1) sent(dx, 0.5 * cote, dx < 0.45); };
const v = 1.35;
/** Joue `sec` secondes de marche vers +x ; règle à 60 pas par seconde, `n` images par pas. */
function joue(qui: () => void, gens: Gens, sec: number, commun: (s: number) => Partial<Pose> = () => ({}), n = 1, bo = bousculeNeuf()): Vue[] {
  t = Math.ceil(t) + 30; qui(); const l: Vue[] = [], o = { x: 0, y: 0 };
  for (let k = -120; k < sec * 60; k++) {
    const s = k / 60; pasBouscule(bo, 1, 0, o, 1 / 60); gens(s, (dx, dy, touche = true) => croiser(bo, v, 0, dx, dy, 0, 0, touche));
    for (let j = 0; j < n; j++) {
      const r = s + j / 60 / n; bc.P.probe(0);
      bc.P.pose(0, { ...poseBouscule({} as Pose, bo), x: v * (r + 2), y: 0, h: 0, phase: 0, speed: v, maintien: 0, cle: 5, heure: 50 + r, near: true, ...commun(r) }, t + r);
      if (s < 0) continue; const J = bc.J, p = [], q = [];
      for (let i = 0; i < NB; i++) { p.push(new THREE.Vector3(J[i * 3], J[i * 3 + 1], J[i * 3 + 2])); const a = NB * 3 + 1 + i * 4; q.push(new THREE.Quaternion(J[a], J[a + 1], J[a + 2], J[a + 3])); }
      l.push({ s: r, b: { ...bo }, p, q });
    }
  }
  return l;
}
const MAINS = [B.hand_l, B.hand_r], COUDES = [B.lowerarm_l, B.lowerarm_r], EPAULES = [B.upperarm_l, B.upperarm_r];
/** De dos : de combien l'os dépasse l'épaule de son côté, en travers de la marche (m). */
const dehors = (i: Vue, os: number, m: number) => (m ? 1 : -1) * (i.p[os].z - i.p[EPAULES[m]].z);
const tour = (i: Vue, os: number, w: Vue) => 2 * Math.acos(Math.min(1, Math.abs(i.q[os].dot(w.q[os]))));
const RIEN: Gens = () => {};

describe('T1319 : la pose', () => {
  it('dans la foule : mains levées tout du long, et de dos un coude ou une main dépasse nettement des deux côtés', () => {
    for (const [c, qui] of corps) {
      const im = joue(qui, FOULE, 4).filter(i => i.s > 0.3), w = joue(qui, RIEN, 4).filter(i => i.s > 0.3);
      // une main est levée quand elle est plus haute que le coude tombant : à moins de 0,3 m sous l'épaule
      const haut = (l: Vue[]) => l.filter(i => [0, 1].every(m => i.p[EPAULES[m]].y - i.p[MAINS[m]].y < 0.3)).length / l.length;
      const large = (i: Vue, m: number) => Math.max(dehors(i, MAINS[m], m), dehors(i, COUDES[m], m)), moindre = Math.min(...im.flatMap(i => [large(i, 0), large(i, 1)]));
      const loin = [0, 1].map(m => Math.max(...im.map(i => dehors(i, MAINS[m], m)))), loinW = [0, 1].map(m => Math.max(...w.map(i => dehors(i, MAINS[m], m))));
      dire(c, 'mains levées', haut(im).toFixed(2), 'témoin', haut(w).toFixed(2), '; dépasse l\'épaule au moins de', moindre.toFixed(3), '; main la plus loin', loin.map(x => x.toFixed(2)).join('/'), 'témoin', loinW.map(x => x.toFixed(2)).join('/'));
      expect.soft(haut(im), c).toBeGreaterThan(0.97); expect.soft(haut(w), c).toBe(0); expect.soft(moindre, c).toBeGreaterThan(0.08);
      for (const m of [0, 1]) expect.soft(loin[m], `${c} main ${m}`).toBeGreaterThan(loinW[m] + 0.15);
    }
  });

  it('un passant frôlé : la main de son côté s\'écarte, l\'autre bras garde sa marche ; les jambes ne changent jamais', () => {
    for (const [c, qui] of corps) for (const cote of [1, -1]) {
      const im = joue(qui, PASSANT(cote), 2.5), w = joue(qui, RIEN, 2.5), m = cote > 0 ? 0 : 1;
      const d = (os: number) => Math.max(...im.map((i, k) => i.p[os].distanceTo(w[k].p[os])));
      const plus = Math.max(...im.map((i, k) => dehors(i, MAINS[m], m) - dehors(w[k], MAINS[m], m)));
      dire(c, cote, 'main du côté', plus.toFixed(2), 'autre main', d(MAINS[1 - m]).toFixed(2), 'pieds', Math.max(d(B.foot_l), d(B.foot_r)).toFixed(3));
      expect.soft(plus, `${c} ${cote}`).toBeGreaterThan(0.15); expect.soft(d(MAINS[1 - m]), `${c} ${cote}`).toBeLessThan(0.12); expect.soft(Math.max(d(B.foot_l), d(B.foot_r)), `${c} ${cote}`).toBeLessThan(0.05);
      // revenu à la marche
      expect.soft(im[im.length - 1].p[MAINS[m]].distanceTo(w[w.length - 1].p[MAINS[m]]), `${c} ${cote} fin`).toBeLessThan(0.02);
    }
  });

  it('ni main ni coude dans le buste, poignet et coude jamais cassés', () => {
    for (const [c, qui] of corps) for (const gens of [FOULE, PASSANT(1), PASSANT(-1)]) {
      let creux = 9, casse = 0, coude = 9;
      for (const i of joue(qui, gens, 4.5)) for (const m of [0, 1]) {
        if (i.b.fw === 0) continue;
        // buste : même ellipse que t1231-reaction.test.ts
        const q = i.q[B.spine_03].clone().invert(), S = i.p[B.spine_03], large = i.p[EPAULES[0]].distanceTo(i.p[EPAULES[1]]) / 2 - 0.05;
        for (const os of [MAINS[m], COUDES[m]]) { const p = i.p[os].clone().sub(S).applyQuaternion(q); if (Math.abs(p.y) < 0.2) creux = Math.min(creux, Math.hypot(p.x / 0.1, p.z / large)); }
        casse = Math.max(casse, 2 * Math.acos(Math.min(1, Math.abs(i.q[MAINS[m]].dot(i.q[COUDES[m]])))));
        coude = Math.min(coude, i.p[EPAULES[m]].clone().sub(i.p[COUDES[m]]).angleTo(i.p[MAINS[m]].clone().sub(i.p[COUDES[m]])));
      }
      dire(c, 'buste (1 = surface)', creux.toFixed(2), 'poignet', casse.toFixed(2), 'coude le plus plié', coude.toFixed(2));
      expect.soft(creux, c).toBeGreaterThan(1); expect.soft(casse, c).toBeLessThan(1.4); expect.soft(coude, c).toBeGreaterThan(0.6);
    }
  });

  it('aucun saut à l\'entrée, à la sortie, ni au choc qui passe devant puis rend la main, à 60 et 120 images par seconde', () => {
    // un choc de face à 1,2 s, comme heurter() en donne un dans la foule
    const CHOC = (bo: Bouscule): Gens => (s, sent) => { FOULE(s, sent); if (Math.abs(s - 1.2) < 0.001) Object.assign(bo, { genre: 1, t: 0, d: 0.55, w: 0.6, vers: 0.5 }); };
    let pire = 0;
    for (const [c, qui] of corps) for (const n of [1, 2]) {
      const bo = bousculeNeuf(), im = joue(qui, CHOC(bo), 5, undefined, n, bo), w = joue(qui, RIEN, 5, undefined, n); let p = 0, a = 0;
      // vitesse ajoutée à celle de la marche, par rapport au bassin
      const e = (k: number, os: number) => im[k].p[os].clone().sub(im[k].p[B.pelvis]).sub(w[k].p[os]).add(w[k].p[B.pelvis]);
      for (let k = 1; k < im.length; k++) for (const os of MAINS) p = Math.max(p, e(k, os).distanceTo(e(k - 1, os)) * 60 * n);
      for (let k = 1; k < im.length; k++) a = Math.max(a, tour(im[k], B.head, im[k - 1]) * 60 * n);
      dire(c, 60 * n, 'images/s : main', p.toFixed(1), 'm/s, tête', a.toFixed(1), 'rad/s'); pire = Math.max(pire, p);
      expect.soft(p, `${c} ${60 * n}`).toBeLessThan(6); expect.soft(a, `${c} ${60 * n} tête`).toBeLessThan(6);
      expect.soft(im.some(i => i.b.genre === 1 && i.b.t > 0)).toBe(true); expect.soft(im[im.length - 1].b.fw).toBe(0);
    }
  });

  it('main droite prise : elle garde son objet, la gauche fait le geste ; un geste voulu le remplace', () => {
    const qui = corps[3][1], tel = () => ({ hold: true }), im = joue(qui, PASSANT(-1), 1.5, tel), w = joue(qui, RIEN, 1.5, tel);
    const d = (os: number) => Math.max(...im.map((i, k) => { const r = (x: Vue) => x.p[os].distanceTo(x.p[EPAULES[os === MAINS[0] ? 0 : 1]]); return Math.abs(r(i) - r(w[k])); }));
    const loin = Math.max(...im.map((i, k) => i.p[MAINS[0]].distanceTo(w[k].p[MAINS[0]])));
    dire('main prise : bras droit', d(MAINS[1]).toFixed(3), 'main gauche', loin.toFixed(2)); expect(d(MAINS[1])).toBeLessThan(0.01); expect(loin).toBeGreaterThan(0.2);
    for (const [nom, f] of [['coup', (s: number) => s >= 1 ? { act: ACT_JAB, actT: s - 1 } : {}], ['salut', (s: number) => s >= 1 ? { emo: 0, emoT: s - 1 } : {}]] as const) {
      const a = joue(qui, FOULE, 1.5, f), b = joue(qui, RIEN, 1.5, f), e = (s: number) => { const k = a.findIndex(i => i.s >= s); return a[k].p[MAINS[0]].distanceTo(b[k].p[MAINS[0]]); };
      dire(nom, 'écart de la main gauche avant', e(0.9).toFixed(2), 'après', e(1.25).toFixed(3)); expect(e(0.9), nom).toBeGreaterThan(0.1); expect(e(1.25), nom).toBeLessThan(0.02);
    }
  });

  it('rien d\'alloué, ni par la règle ni par la pose', () => {
    const b = bousculeNeuf(), o = { x: 0, y: 0 }, q = { x: 0, y: 0, h: 0, phase: 0, speed: v, maintien: 0, cle: 5, near: true } as unknown as Pose; corps[3][1](); t += 30;
    const pas = (gens: number) => () => { t += 1 / 60; pasBouscule(b, 1, 0, o, 1 / 60); for (let k = 0; k < gens; k++) croiser(b, v, 0, 0.4, k % 2 ? 0.3 : -0.3, 0, 0, true); q.reac = undefined; poseBouscule(q, b); bc.P.pose(0, q, t); };
    const somme = (r: ReturnType<typeof objets>) => [r.par.get('croiser'), r.par.get('pasFraye'), r.par.get('pasBouscule'), r.par.get('pas'), r.par.get('poseBouscule'), r.par.get('run')].reduce<number>((a, x) => a + (x ?? 0), 0);
    for (let k = 0; k < 3000; k++) pas(k % 200 < 100 ? 0 : 4)();
    const sans = somme(objets(pas(0), 300, 900)), avec = somme(objets(pas(4), 300, 3000)); dire('allocations', sans, avec); expect(b.fn).toBeGreaterThan(5); expect(avec).toBeLessThan(0.05);
  });
});
