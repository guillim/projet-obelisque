// L'allure du touriste perdu (T857b) et des deux boulistes (T859b) : la main sur le cochonnet, rien sous le sol, aucun saut, un geste par
// numéro, et des objets qui font ce que dit la conduite. Sans navigateur, avec le code de pose du jeu.
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { ACCORD, JEU, MESURE, partie, REMET } from '@shared/comportements/caracteres/boulistes';
import type { Caractere, Caracteres } from '@shared/comportements/caracteres/etat';
import { POINTEUR, TIREUR, TOURISTE } from '@shared/comportements/caracteres/postes';
import { G } from '@shared/comportements/caracteres/textes';
import type { Ped } from '@shared/peds';
import { groundAt } from '@shared/world';
import { APPUI, type Atelier } from '../src/personnages/caracteres/allure';
import { CAS_PORTE } from '../src/personnages/caracteres/boulistes';
import { lecteur } from '../src/personnages/caracteres/objets';
import { ALLURES } from '../src/personnages/caracteres/registre';
import { B } from '../src/personnages/squelette';
import { banc, marcheur, type Banc } from './banc-pose';
import { chargerPaquet } from './banc-tenue';

let bc: Banc;
const QUI = [TIREUR, POINTEUR, TOURISTE], TOUS = [3, 4, 6, 7, 9, 10], JOUEURS = [TIREUR, POINTEUR];
beforeAll(async () => { bc = await banc(12); await chargerPaquet(bc, true); for (let i = 0; i < 12; i++) bc.P.habiller(i, ALLURES[QUI[i % 3]].habit); bc.P.commit(0, 0); }, 60000);
type Vu = { x: number; y: number; z: number; cas: number };
const pose = (qui: number, geste: number, tg: number, v: Vu = { x: 0.6, y: 0.03, z: 0, cas: 0 }) => ({ carac: qui, geste, gesteT: tg, maintien: APPUI, viseX: v.x, viseY: v.y, viseZ: v.z, viseCas: v.cas });
/** Os dans le repère du corps (devant, haut, sa droite). */
const os = (b: number): number[] => { const J = bc.J, c = Math.cos(J[66]), n = Math.sin(J[66]), x = J[b * 3], z = J[b * 3 + 2]; return [x * c + z * n, J[b * 3 + 1], z * c - x * n]; };
const joue = (i: number, qui: number, geste: number, s: number, v?: Vu): void => { marcheur(bc, i, i, 60).pas('', Math.round(s * 60), 0, 4, k => pose(qui, geste, k / 60, v)); };

describe('boulistes : gestes', () => {
  // les distances de la conduite : 0,46 m pour le remettre en place, 0,75 à 0,79 m pour mesurer, à 12 cm près à l'arrivée
  it('la main touche le cochonnet, accroupi comme à plat ventre', () => {
    for (const i of TOUS) for (const [g, cas, ds] of [[G.REPLACE, REMET, [0.38, 0.46, 0.58]], [G.MESURE, MESURE, [0.65, 0.77, 0.89]]] as const) for (const d of ds) {
      joue(i, QUI[i % 3], g, 2.5, { x: d, y: 0.03, z: 0, cas }); const [x, y, z] = os(B.hand_r), ou = `${i} ${g} ${d} : ${[x, y, z].map(n => n.toFixed(2))}`;
      expect(Math.hypot(x - d, z), ou).toBeLessThan(0.14); expect(y, ou).toBeLessThan(0.2); expect(y, ou).toBeGreaterThan(0.03);
    }
  });
  it('rien ne passe sous le sol, et les genoux de qui mesure y sont posés, la tête en bas', () => {
    for (const i of TOUS) for (const [g, d] of [[G.ACCROUPI, 0.75], [G.REPLACE, 0.46], [G.MESURE, 0.77], [G.POINTE, 8]]) for (const s of [0.4, 1, 2.5]) {
      joue(i, QUI[i % 3], g, s, { x: d, y: 0.03, z: 0, cas: g === G.MESURE ? MESURE : JEU }); const ou = `${i} ${g} ${s}`;
      for (const b of [B.calf_l, B.calf_r]) expect(os(b)[1], `${ou} genou`).toBeGreaterThan(0.03);
      for (const b of [B.foot_l, B.foot_r, B.ball_l, B.ball_r]) expect(os(b)[1], `${ou} pied`).toBeGreaterThan(0);
      for (const b of [B.hand_l, B.hand_r]) expect(os(b)[1], `${ou} main`).toBeGreaterThan(0.03);
      expect(os(B.head)[1], `${ou} tête`).toBeGreaterThan(0.1);
      if (g === G.MESURE && s > 2) { for (const b of [B.calf_l, B.calf_r]) expect(os(b)[1], `${ou} genou au sol`).toBeLessThan(0.16); expect(os(B.head)[1], ou).toBeLessThan(0.45); }
    }
  });
  it('bras croisés : chaque main passe devant l\'autre bras, et ils penchent l\'un vers l\'autre', () => {
    const v = { x: 1, y: 0, z: 0, cas: ACCORD }; const tete: number[] = [];
    for (const [k, q] of JOUEURS.entries()) { joue(3 + k, q, G.BRAS_CROISES, 2, v); expect(os(B.hand_r)[2]).toBeLessThan(0.05); expect(os(B.hand_l)[2]).toBeGreaterThan(-0.05); tete.push(os(B.head)[2]); }
    expect(tete[0] - tete[1]).toBeGreaterThan(0.12);
  });
});

describe('les trois', () => {
  const NUMEROS: Record<number, number[]> = { [TOURISTE]: [G.REPOS, G.PLAN, G.PLAN_QUART, G.DEMANDE, G.OH, G.PHOTO, G.PLAN_ENVERS], [TIREUR]: [G.REPOS, G.TIRE, G.ACCROUPI, G.MESURE, G.FIGE, G.REPLACE, G.BRAS_CROISES, G.EPOUSSETE], [POINTEUR]: [G.REPOS, G.POINTE, G.ACCROUPI, G.MESURE, G.FIGE, G.REPLACE, G.BRAS_CROISES, G.EPOUSSETE] };
  it('un geste pour chaque numéro de sa conduite', () => { for (const q of QUI) for (const g of NUMEROS[q]) expect(ALLURES[q].gestes[g], `${q} ${g}`).toBeDefined(); });
  it('changer de geste, être coupé, partir : ni main ni pied ne saute (60 et 120 images/s)', () => {
    for (const hz of [60, 120]) for (const q of QUI) {
      const n = hz / 60, court = (avec: boolean) => {
        const m = marcheur(bc, 3 + QUI.indexOf(q), 3 + QUI.indexOf(q), hz), p = (g: number, k: number) => avec ? pose(q, g, k / hz, { x: 0.7, y: 0.03, z: 0, cas: q === TOURISTE ? 0 : MESURE }) : {};
        m.pas('', 60, 0, 4, k => p(G.REPOS, k));
        for (const f of [90, 7, 25]) for (const g of NUMEROS[q]) m.pas('g', f * n, 0, 4, k => p(g, k));
        m.pas('g', 40 * n, 1.2, 4, k => p(NUMEROS[q][3], k)); m.pas('g', 60 * n, 0, 4); return m.sauts;
      };
      const a = court(true), t = court(false), ou = `${q} à ${hz} : ${JSON.stringify(a)} ${JSON.stringify(t)}`;
      expect(a['g mains'], ou).toBeLessThan(hz === 60 ? 0.08 : 0.045); expect(a['g pieds'], ou).toBeLessThan(hz === 60 ? 0.08 : 0.045);
    }
  });
});

/** Joue ses objets : matrice de chaque objet posé à la dernière image, dans l'ordre où l'allure les crée. */
function scene(qui: number) {
  const mats: (THREE.Matrix4 | null)[] = [], bornes: THREE.Box3[] = [], k = lecteur((i, b, o, r) => bc.P.os(i, b, o, r)); let vetements = 0;
  const maj = ALLURES[qui].objets!({ objet(g) { const n = mats.push(null) - 1; g.computeBoundingBox(); bornes.push(g.boundingBox!); return { poser(m: THREE.Matrix4) { mats[n] = m.clone(); } }; }, vetement() { vetements++; } } as Atelier);
  const c = { qui, geste: 0, tg: 0 } as Caractere, s = { c: [] } as unknown as Caracteres, st = { x: 0, y: 0, h: 0, vx: 0, vy: 0 }, but = { x: 0, y: 0, z: 0 }; let t = 900;
  return { s, st, mats, bornes, vetements, joue(geste: number, secondes: number) {
    c.geste = geste;
    for (let n = 0; n < Math.round(secondes * 60); n++) {
      c.tg = n / 60; t += 1 / 60; st.x += st.vx / 60; st.y += st.vy / 60; const cas = ALLURES[qui].vise!(c, { st } as Ped, s, but);
      bc.P.pose(3 + QUI.indexOf(qui), { x: st.x, y: st.y, h: 0, phase: 0, speed: Math.hypot(st.vx, st.vy), ...pose(qui, geste, c.tg, { x: but.x - st.x, y: but.z, z: st.y - but.y, cas }) }, t);
      mats.fill(null); expect(k.lire(3 + QUI.indexOf(qui))).toBe(true); maj(c, k, { st } as Ped, 1 / 60, { s, volume: 0 });
    }
  } };
}
const ou = (m: THREE.Matrix4): THREE.Vector3 => new THREE.Vector3().setFromMatrixPosition(m);

describe('objets du touriste', () => {
  it('le plan tourne d\'un vrai quart, se redresse quand il vous le montre, et finit à l\'envers', () => {
    const s = scene(TOURISTE), haut = (): THREE.Vector3 => new THREE.Vector3(0, 1, 0).transformDirection(s.mats[0]!);
    expect(s.vetements).toBe(1); s.joue(G.PLAN, 1); expect(haut().y).toBeGreaterThan(0.85);
    s.joue(G.PLAN_QUART, 1.2); expect(Math.abs(haut().y)).toBeLessThan(0.2); s.joue(G.PLAN, 2); expect(Math.abs(haut().y)).toBeLessThan(0.2);
    s.joue(G.DEMANDE, 2.5); expect(haut().y).toBeGreaterThan(0.85); s.joue(G.PLAN_ENVERS, 1.5); expect(haut().y).toBeLessThan(-0.85);
  });
  it('le plan n\'est jamais à plat, et ne touche jamais le sol', () => {
    const s = scene(TOURISTE); s.joue(G.PLAN, 1);
    for (const g of [G.DEMANDE, G.OH, G.PHOTO, G.PLAN, G.DEMANDE, G.PLAN]) for (let n = 0; n < 60; n++) {
      s.joue(g, 1 / 60); const m = s.mats[0]!; expect(Math.abs(new THREE.Vector3(0, 0, 1).transformDirection(m).y), `${g} ${n}`).toBeLessThan(0.3); expect(s.bornes[0].clone().applyMatrix4(m).min.y, `${g} ${n}`).toBeGreaterThan(0.05);
    }
  });
  it('le téléphone ne sort que pour la photo', () => { const s = scene(TOURISTE); s.joue(G.PLAN, 1); expect(s.mats[2]).toBeNull(); s.joue(G.PHOTO, 1); expect(s.mats[2]).not.toBeNull(); s.joue(G.PLAN, 1); expect(s.mats[2]).toBeNull(); });
  it('la valise attend debout à côté de lui, puis le suit penchée, sur ses roulettes', () => {
    const s = scene(TOURISTE), bas = (): number => s.bornes[1].clone().applyMatrix4(s.mats[1]!).min.y; s.joue(G.PLAN, 1); const p0 = ou(s.mats[1]!);
    expect(Math.hypot(p0.x, p0.z)).toBeGreaterThan(0.45); expect(Math.hypot(p0.x, p0.z)).toBeLessThan(0.8); expect(new THREE.Vector3(0, 1, 0).transformDirection(s.mats[1]!).y).toBeGreaterThan(0.999); expect(Math.abs(bas() - groundAt(p0.x, -p0.z))).toBeLessThan(0.02);
    s.st.vx = 1; s.joue(G.PLAN, 3); const p = ou(s.mats[1]!); expect(s.st.x - p.x).toBeGreaterThan(0.4); expect(s.st.x - p.x).toBeLessThan(1.3); expect(new THREE.Vector3(0, 1, 0).transformDirection(s.mats[1]!).y).toBeLessThan(0.85);
    s.st.vx = 0; s.joue(G.PLAN, 1.5); expect(new THREE.Vector3(0, 1, 0).transformDirection(s.mats[1]!).y).toBeGreaterThan(0.999);
  });
});

describe('objets des boulistes', () => {
  it('le cochonnet est au sol là où dit la partie, puis dans la main de celui qui le porte', () => {
    const s = scene(POINTEUR), q = partie(s.s); q.x = 0.77; q.y = 0; s.joue(G.REPOS, 0.5); let p = ou(s.mats[2]!); expect(Math.hypot(p.x - 0.77, p.z)).toBeLessThan(0.001); expect(p.y).toBeGreaterThan(0.02); expect(p.y).toBeLessThan(0.2);
    q.porte = POINTEUR; expect(ALLURES[POINTEUR].vise!({ qui: POINTEUR } as Caractere, {} as Ped, s.s, { x: 0, y: 0, z: 0 })).toBe(CAS_PORTE); s.joue(G.REPOS, 1); p = ou(s.mats[2]!); expect(p.y).toBeGreaterThan(0.7); expect(Math.hypot(p.x, p.z)).toBeLessThan(0.6);
  });
  it('ses deux boules : en main, puis où dit la partie dès qu\'elles sont en jeu ; celles de l\'autre ne sont pas à lui', () => {
    for (const [qui, n0] of [[TIREUR, 0], [POINTEUR, 2]]) {
      const s = scene(qui), q = partie(s.s); s.joue(G.REPOS, 0.5); for (const n of [0, 1]) expect(ou(s.mats[n]!).y).toBeGreaterThan(0.6);
      q.boules.forEach((b, n) => { b.la = true; b.x = 5 + n; b.y = 2; b.t = 9; }); s.joue(G.REPOS, 0.1); for (const n of [0, 1]) { expect(ou(s.mats[n]!).x).toBeCloseTo(5 + n0 + n, 3); expect(ou(s.mats[n]!).z).toBeCloseTo(-2, 3); }
    }
  });
  it('le mètre ne sort que pour mesurer, et va jusqu\'au cochonnet', () => {
    const s = scene(TIREUR), q = partie(s.s); q.ph = MESURE; q.x = 0.77; q.y = 0; s.joue(G.REPOS, 1); expect(s.mats[3]).toBeNull();
    s.joue(G.MESURE, 2.5); const bout = new THREE.Vector3(1, 0, 0).applyMatrix4(s.mats[3]!); expect(Math.hypot(bout.x - 0.77, bout.z)).toBeLessThan(0.02);
    q.ph = JEU; s.joue(G.REPOS, 1); expect(s.mats[3]).toBeNull();
  });
});
