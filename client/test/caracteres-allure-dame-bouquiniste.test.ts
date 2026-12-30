// L'allure de la dame du banc et du bouquiniste (T867b, T868b) : assise pour de vrai, bras du geste gardés assis, gestes sans saut,
// mains sur ce qu'elles touchent. Sans navigateur, avec le code de pose du jeu.
import { beforeAll, describe, expect, it } from 'vitest';
import { BOUTS, SIEGE_BANC } from '@shared/comportements/caracteres/banc';
import { BANC, BOUQUINISTE } from '@shared/comportements/caracteres/postes';
import { G } from '@shared/comportements/caracteres/textes';
import { asseoir } from '@shared/comportements/assis';
import type { ZoneSim } from '@shared/zones';
import { baissees } from '../src/personnages/caracteres/dame-banc';
import { page, retourne } from '../src/personnages/caracteres/bouquiniste';
import { APPUI } from '../src/personnages/caracteres/allure';
import { ALLURES } from '../src/personnages/caracteres/registre';
import { poseAsseoir } from '../src/personnages/assis';
import { B } from '../src/personnages/squelette';
import type { Pose } from '../src/people';
import { banc, marcheur, type Banc } from './banc-pose';
import { chargerPaquet } from './banc-tenue';

let bc: Banc;
const DAME = [0, 2, 4, 6], LUI = [1, 3, 5, 7];
beforeAll(async () => { bc = await banc(20); await chargerPaquet(bc, true); for (const i of DAME) bc.P.habiller(i, ALLURES[BANC].habit); for (const i of LUI) bc.P.habiller(i, ALLURES[BOUQUINISTE].habit); bc.P.commit(0, 0); }, 60000);

/** La pose donnée par le jeu (allures.ts) : à la part `u` assise, reculée vers son siège ; `cas` : 1 assise, plus 2 place libre à gauche. */
const elle = (geste: number, tg: number, u: number, gauche = true, x = 0): Partial<Pose> => {
  const q = { x, y: 0, h: 0, phase: 0, speed: 0 } as Pose; if (u > 0) poseAsseoir(q, u, -0.85, 0, SIEGE_BANC.z);
  return { ...q, carac: BANC, geste, gesteT: tg, maintien: u > 0 ? 0 : APPUI, viseX: 4, viseY: 0, viseZ: -1, viseCas: (u > 0.5 ? 1 : 0) + (gauche ? 2 : 0) };
};
const lui = (geste: number, tg: number): Partial<Pose> => ({ carac: BOUQUINISTE, geste, gesteT: tg, maintien: APPUI });
/** Os `os` après `s` secondes : devant, haut, sa droite, depuis l'aplomb du bassin. */
function apres(i: number, s: number, o: (tg: number) => Partial<Pose>, ...os: number[]): number[][] {
  const m = marcheur(bc, i, i, 60); m.pas('', Math.round(s * 60), 0, 4, k => o(k / 60));
  const J = bc.J, c = Math.cos(J[66]), n = Math.sin(J[66]); return os.map(b => { const x = J[b * 3] - J[0], z = J[b * 3 + 2] - J[2]; return [x * c + z * n, J[b * 3 + 1], z * c - x * n]; });
}

describe('dame du banc', () => {
  it('assise : le bassin sur l\'assise, les genoux devant, les pieds au sol', () => {
    for (const i of DAME) for (const g of [G.GUETTE, G.TOISE, G.TAPOTE, G.JUGE]) {
      const [bassin, genou, pied] = apres(i, 1.5, t => elle(g, t, 1), 0, B.calf_r, B.foot_r);
      expect(bassin[1], `${g}`).toBeGreaterThan(SIEGE_BANC.z + 0.03); expect(bassin[1]).toBeLessThan(SIEGE_BANC.z + 0.2); expect(genou[0]).toBeGreaterThan(0.3); expect(pied[1]).toBeGreaterThan(0.03); expect(pied[1]).toBeLessThan(0.16);
    }
  });
  it('assise, le bras du geste ne retombe pas sur la cuisse', () => {
    for (const i of DAME) { const [m, t] = apres(i, 1, k => elle(G.TOISE, k, 1), B.hand_r, B.head); expect(t[1] - m[1]).toBeLessThan(0.2); expect(Math.hypot(m[0] - t[0], m[2] - t[2])).toBeLessThan(0.4); }
  });
  it('visage tourné vers le passant, la main reste du côté droit de la figure, sans la barrer', () => {
    const de = (y: number): number => { const [m, c] = apres(0, 1, k => ({ ...elle(G.TOISE, k, 1), viseZ: -y }), B.hand_r, B.neck_01); return Math.atan2(-(m[2] - c[2]), m[0] - c[0]) - 0.75 * Math.atan2(y, 4); };
    const face = de(0); for (const y of [-4, -2, 2, 4]) expect(Math.abs(de(y) - face), `${y}`).toBeLessThan(0.15);
  });
  it('elle tapote la place libre, du bon côté, à hauteur des lattes', () => {
    for (const i of DAME) for (const g of [true, false]) {
      const [q] = apres(i, 2.93, k => elle(G.TAPOTE, k, 1, g), g ? B.hand_l : B.hand_r); expect(q[2] * (g ? -1 : 1)).toBeGreaterThan(0.3); expect(q[1]).toBeGreaterThan(SIEGE_BANC.z + 0.02); expect(q[1]).toBeLessThan(SIEGE_BANC.z + 0.24); }
  });
  it('les lunettes descendent le temps de toiser, puis remontent avant la fin du geste', () => { expect([baissees(G.TOISE, 0.2), baissees(G.TOISE, 1), baissees(G.TOISE, 1.6), baissees(G.GUETTE, 1)]).toEqual([0, 1, 0, 0]); });
  it('changer de geste, s\'asseoir, se lever ou être coupée ne fait sauter ni main ni pied (60 et 120 images/s)', () => {
    for (const hz of [60, 120]) {
      const m = marcheur(bc, 0, 0, hz), n = hz / 60, X = 0; let u = 0;
      const va = (g: number, f: number, sens = 0): void => m.pas('geste', f * n, 0, 4, k => { u = Math.max(0, Math.min(1, u + sens / hz)); return elle(g, k / hz, u, true, X); });
      m.pas('', 60 * n, 0, 4, k => elle(G.GUETTE, k / hz, 0)); va(G.TOISE, 40); va(G.PINCE, 20);
      va(G.GUETTE, 90, 1.2); for (const [g, f] of [[G.TOISE, 128], [G.PINCE, 90], [G.TOISE, 30], [G.NON, 80], [G.TAPOTE, 200], [G.JUGE, 100], [G.GUETTE, 30], [G.JUGE, 12], [G.TOISE, 60]]) va(g, f);
      va(G.GUETTE, 60, -2); m.pas('geste', 40 * n, 0, 4, { x: X, y: 0 });
      expect(m.sauts['geste mains'], `${hz}`).toBeLessThan(hz === 60 ? 0.08 : 0.045); expect(m.sauts['geste pieds'], `${hz}`).toBeLessThan(hz === 60 ? 0.08 : 0.045);
    }
  });
  it('la foule ne s\'assied jamais à moins d\'une place d\'elle', () => {
    const h = Math.PI / 2, y = SIEGE_BANC.y + 0.05, sim = { solides: [] } as unknown as ZoneSim, p = asseoir(sim, { mobilier: [] }, [{ modele: 'banc', poses: [SIEGE_BANC.x, 0, -y, h, 1, SIEGE_BANC.x + 6, 0, -y, h, 1] }]);
    expect(p.length).toBe(1); for (const s of p) for (const b of [SIEGE_BANC, ...BOUTS]) expect(Math.hypot(s.x - b.x, s.y - b.y)).toBeGreaterThan(0.6);
  });
});

describe('bouquiniste', () => {
  it('l\'index levé au-dessus de la tête, les yeux toujours sur la page', () => {
    for (const i of LUI) { const [m, t, c] = apres(i, 0.9, k => lui(G.INDEX, k), B.hand_r, B.head, B.neck_01), [l, d] = apres(i, 0.9, k => lui(G.LIT, k), B.head, B.neck_01); expect(m[1]).toBeGreaterThan(c[1] + 0.05); expect(Math.hypot(t[0] - c[0] - l[0] + d[0], t[1] - c[1] - l[1] + d[1])).toBeLessThan(0.03); }
  });
  it('les deux mains au livre quand il le secoue', () => { for (const i of LUI) { const [a, b] = apres(i, 2, k => lui(G.SECOUE, k), B.hand_r, B.hand_l); expect(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])).toBeLessThan(0.25); } });
  it('la page tourne après le doigt mouillé ; le livre revient à l\'endroit à la fin de chaque tour', () => {
    expect(page(G.PAGE, 0.6)).toBe(-1); expect(page(G.PAGE, 1.05)).toBeGreaterThan(0.2); expect(page(G.PAGE, 1.45)).toBe(-1); expect(page(G.LIT, 1)).toBe(-1);
    expect([retourne(G.SECOUE, 0.5), retourne(G.SECOUE, 2), retourne(G.SECOUE, 3.95), retourne(G.SECOUE, 6), retourne(G.LIT, 2)]).toEqual([0, 1, 0, 1, 0]);
  });
  it('changer de geste ou être coupé ne fait sauter ni main ni pied (60 et 120 images/s)', () => {
    for (const hz of [60, 120]) {
      const m = marcheur(bc, 1, 1, hz), n = hz / 60; m.pas('', 60 * n, 0, 4, k => lui(G.LIT, k / hz));
      for (const [g, f] of [[G.PAGE, 90], [G.CHERCHE, 150], [G.LIT, 20], [G.INDEX, 54], [G.DIVULGUE, 120], [G.PAGE, 30], [G.INDEX, 12], [G.EXCEDE, 240], [G.SECOUE, 500], [G.CHERCHE, 100], [G.EXCEDE, 40], [G.LIT, 30]]) m.pas('geste', f * n, 0, 4, k => lui(g, k / hz));
      m.pas('geste', 40 * n, 0, 4); expect(m.sauts['geste mains'], `${hz}`).toBeLessThan(hz === 60 ? 0.08 : 0.045); expect(m.sauts['geste pieds'], `${hz}`).toBeLessThan(hz === 60 ? 0.05 : 0.03);
    }
  });
});

it('un geste existe pour chaque numéro de leur conduite', () => {
  for (const g of [G.REPOS, G.GUETTE, G.NON, G.PINCE, G.TOISE, G.TAPOTE, G.JUGE]) expect(ALLURES[BANC].gestes[g], `${g}`).toBeTypeOf('function');
  for (const g of [G.REPOS, G.LIT, G.PAGE, G.CHERCHE, G.DIVULGUE, G.EXCEDE, G.INDEX, G.SECOUE]) expect(ALLURES[BOUQUINISTE].gestes[g], `${g}`).toBeTypeOf('function');
});
