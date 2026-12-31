// L'allure du chauffeur de taxi (T858b) et du voiturier (T860b) : gestes sans saut, dos contre la tôle, main à la vitre, pieds en place
// quand le bassin recule, chapeau rendu, lumineux vert, rouge ou absent. Sans navigateur, avec le code de pose du jeu.
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { POSTES, TAXI, TAXI_GAREE, VOITURIER } from '@shared/comportements/caracteres/postes';
import { G } from '@shared/comportements/caracteres/textes';
import type { Caractere } from '@shared/comportements/caracteres/etat';
import { PARKED } from '@shared/world';
import { APPUI, type Atelier } from '../src/personnages/caracteres/allure';
import { ALLURES } from '../src/personnages/caracteres/registre';
import { brasVitre, TOIT, VITRE } from '../src/personnages/caracteres/taxi-regles';
import { chapeauEnMain } from '../src/personnages/caracteres/voiturier-regles';
import { B } from '../src/personnages/squelette';
import { banc, marcheur, type Banc } from './banc-pose';
import { chargerPaquet } from './banc-tenue';

const GESTES: Record<number, number[]> = { [TAXI]: [G.REPOS, G.EPOUSSETE, G.ADOSSE, G.MONTRE, G.SOUPIR, G.RETRO, G.KLAXON, G.CIEL, G.TOUR, G.DOIGTS, G.PAUME, G.GARDE_PLACE], [VOITURIER]: [G.REPOS, G.EPOUSSETE, G.RAIDE, G.DROIT, G.TAPIS, G.SIFFLET, G.COURBETTE, G.PORTIERE, G.DEMI, G.DEUX_DOIGTS, G.CHAUSSURES, G.DOIGT_GANT, G.MOUCHOIR, G.CHAPEAU] };
let bc: Banc;
beforeAll(async () => { bc = await banc(20); await chargerPaquet(bc, true); for (let i = 0; i < 20; i++) bc.P.habiller(i, ALLURES[i < 10 ? TAXI : VOITURIER].habit); bc.P.commit(0, 0); }, 60000);
const S = (carac: number, geste: number, tg: number, cap = Math.PI / 2) => {
  // ce que jeu/allures.ts ajoute à la pose : la vitre vue de son corps
  const dx = VITRE.x - POSTES[TAXI].x, dy = VITRE.y - POSTES[TAXI].y, c = Math.cos(cap), n = Math.sin(cap);
  return { carac, geste, gesteT: tg, maintien: APPUI, viseX: dx * c + dy * n, viseY: VITRE.z, viseZ: dx * n - dy * c };
};
/** Place d'un os (repère du corps : devant, haut, sa droite) après `s` secondes du geste, au cap `cap`. */
function os(i: number, geste: number, s: number, b: number, cap = 0): number[] {
  const m = marcheur(bc, i, i, 60); m.s.h = m.s.th = cap;
  m.pas('', Math.round(s * 60), 0, 4, k => S(i < 10 ? TAXI : VOITURIER, geste, k / 60, cap));
  return [...bc.J.subarray(b * 3, b * 3 + 3)];
}

describe('gestes', () => {
  it('un geste existe pour chaque numéro de leur conduite', () => { for (const q of [TAXI, VOITURIER]) for (const g of GESTES[q]) expect(ALLURES[q].gestes[g], `${q} ${g}`).toBeTypeOf('function'); });
  it('enchaînés ou coupés, aucun ne fait sauter ni main ni pied (60 et 120 images/s)', () => {
    for (const q of [TAXI, VOITURIER]) for (const hz of [60, 120]) {
      const sauts = (carac: boolean) => {
        const i = q === TAXI ? 0 : 10, m = marcheur(bc, i, i, hz), n = hz / 60, p = (g: number, k: number) => carac ? S(q, g, k / hz) : {}; m.pas('', 60 * n, 0, 4, k => p(G.REPOS, k));
        for (const f of [150, 25, 7]) for (const g of GESTES[q]) m.pas('geste', f * n, 0, 4, k => p(g, k));
        m.pas('geste', 40 * n, 1.2, 4, k => p(GESTES[q][4], k)); m.pas('geste', 60 * n, 0, 4); return m.sauts;
      };
      const a = sauts(true), t = sauts(false);
      expect(a['geste mains'], `${q} ${hz}`).toBeLessThan(hz === 60 ? 0.08 : 0.045); expect(a['geste pieds'] * hz, `${q} ${hz}`).toBeLessThan(t['geste pieds'] * hz + 0.3);
    }
  });
});

describe('chauffeur de taxi', () => {
  it('adossé : le bassin recule avec le dos, les chevilles restent, il ne touche la voiture que du dos', () => {
    for (const i of [0, 3, 6]) {
      const de = (g: number, b: number) => os(i, g, 3, b), ec = (b: number) => { const a = de(G.ADOSSE, b), d = de(G.GARDE_PLACE, b); return a.map((v, k) => v - d[k]); };
      // tout le tronc recule ensemble : un bassin resté en place étirait le ventre vers l'avant
      const pel = ec(B.pelvis)[0], dos = ec(B.spine_01)[0];
      expect(pel, `corps ${i}`).toBeLessThan(-0.24); expect(pel, `corps ${i}`).toBeGreaterThan(-0.34); expect(Math.abs(pel - dos), `corps ${i}`).toBeLessThan(0.04);
      for (const b of [B.foot_l, B.foot_r]) expect(Math.hypot(...ec(b)), `corps ${i}`).toBeLessThan(0.01);
      // l'os du bassin à 1,06 m du milieu de la voiture : 0,9 m de caisse, 0,13 m de corps, 3 cm de marge
      const loin = POSTES[TAXI].y - PARKED[TAXI_GAREE].y + de(G.ADOSSE, B.pelvis)[0]; expect(loin, `corps ${i}`).toBeGreaterThan(1.03); expect(loin, `corps ${i}`).toBeLessThan(1.1);
    }
  });
  it('au klaxon, une main entre par la vitre et le bras ne change pas pour un petit écart de cap', () => {
    for (const i of [0, 3, 6]) for (const cap of [Math.PI / 2 - 0.4, Math.PI / 2, Math.PI / 2 + 0.4]) {
      // distance de chaque main au milieu de la voiture (la vitre est vers 0,75 m), dans l'axe de la portière
      const prof = (g: number) => [B.hand_l, B.hand_r].map(b => { const h = os(i, g, 2, b, cap); return { p: POSTES[TAXI].y - PARKED[TAXI_GAREE].y + h[0] * Math.sin(cap) - h[2] * Math.cos(cap), z: h[1] }; }).sort((a, b) => a.p - b.p);
      const [dedans, dehors] = prof(G.KLAXON), ou = `corps ${i} cap ${cap.toFixed(2)}`;
      expect(dedans.p, ou).toBeGreaterThan(0.35); expect(dedans.p, ou).toBeLessThan(0.7); expect(dedans.z, ou).toBeGreaterThan(1); expect(dehors.p, ou).toBeGreaterThan(1); expect(prof(G.ADOSSE)[0].p, ou).toBeGreaterThan(1);
    }
    for (const avant of [false, true]) for (const c of [-0.1, 0, 0.1]) expect(brasVitre(c, avant)).toBe(avant);
    expect(brasVitre(0.13, false)).toBe(true); expect(brasVitre(-0.13, true)).toBe(false);
  });
  it('le lumineux : vert, rouge s\'il en veut à celui qui est là, absent si on a volé la voiture', () => {
    const pose: number[] = [], places: THREE.Matrix4[] = []; let n = 0;
    const a: Atelier = { objet: () => { const k = n++; return { poser: M => { pose.push(k); places.push(M.clone()); } }; }, vetement: () => {} }, f = ALLURES[TAXI].fixes!(a), auto = PARKED[TAXI_GAREE], vu = (rouge: boolean, pres: boolean) => { pose.length = 0; f({ rouge, pres } as Caractere, 0); return [...pose]; };
    expect(vu(false, true)).toEqual([0]); expect(vu(true, true)).toEqual([1]); expect(vu(true, false)).toEqual([0]);
    const e = places[0].elements; expect(Math.abs(e[12] - TOIT.x)).toBeLessThan(1e-6); expect(Math.abs(e[14] + TOIT.y)).toBeLessThan(1e-6);
    const avant = auto.vide; try { auto.vide = true; expect(vu(true, true)).toEqual([]); } finally { auto.vide = avant; }
  });
});

describe('voiturier', () => {
  it('son chapeau revient sur sa tête avant la fin du geste, sans jamais sauter', () => {
    expect(chapeauEnMain(G.CHAPEAU, 0)).toBe(0); expect(chapeauEnMain(G.CHAPEAU, 2)).toBe(1); expect(chapeauEnMain(G.CHAPEAU, 3.8)).toBe(0); expect(chapeauEnMain(G.DROIT, 2)).toBe(0);
    for (let t = 0; t < 4; t += 1 / 60) expect(Math.abs(chapeauEnMain(G.CHAPEAU, t + 1 / 60) - chapeauEnMain(G.CHAPEAU, t))).toBeLessThan(0.05);
  });
});
