// L'allure de la gardienne (T865b) et de la chaisière (T871b) : gestes sans saut, le manche passe par ses mains et finit au sol, le balai
// arrive sur la trace, assise sur son seau, le ticket à hauteur du nez de qui est assis, le ruban qui s'allonge et traîne. Sans navigateur.
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { CHAISIERE, GARDIENNE } from '@shared/comportements/caracteres/postes';
import { G } from '@shared/comportements/caracteres/textes';
import { APPUI, type Atelier } from '../src/personnages/caracteres/allure';
import { ARRACHE, longueur, LONGUEUR, N_RUBAN, TICKET, ticketEnMain, tomber } from '../src/personnages/caracteres/chaisiere-regles';
import { basDuManche, seauEnMain } from '../src/personnages/caracteres/gardienne-regles';
import { enVue, humide, SOL_LAVE } from '../src/personnages/caracteres/gardienne-sol';
import { ALLURES } from '../src/personnages/caracteres/registre';
import { B } from '../src/personnages/squelette';
import { banc, marcheur, type Banc } from './banc-pose';
import { chargerPaquet } from './banc-tenue';

const GESTES: Record<number, number[]> = {
  [GARDIENNE]: [G.REPOS, G.EPOUSSETE, G.LAVE, G.ADMIRE, G.FROTTE, G.SEMELLES, G.LEVEZ, G.MERCI, G.EFFACE, G.SEAU],
  [CHAISIERE]: [G.REPOS, G.EPOUSSETE, G.ALIGNE, G.COMPTE_CHAISES, G.NOTE, G.RECLAME, G.DECHIRE, G.RUBAN, G.RUBAN_TRAINE, G.CALCULE],
};
let bc: Banc;
beforeAll(async () => { bc = await banc(20); await chargerPaquet(bc, true); for (let i = 0; i < 20; i++) bc.P.habiller(i, ALLURES[i < 10 ? GARDIENNE : CHAISIERE].habit); bc.P.commit(0, 0); }, 60000);
const S = (carac: number, geste: number, tg: number, v = { x: 0, z: 0, cas: 0 }) => ({ carac, geste, gesteT: tg, maintien: APPUI, viseX: v.x, viseY: 0, viseZ: v.z, viseCas: v.cas });
/** Tous les os (repère du corps : devant, haut, sa droite) après `s` secondes du geste. */
function corps(i: number, geste: number, s: number, v?: { x: number; z: number; cas: number }): (b: number) => THREE.Vector3 {
  const m = marcheur(bc, i, i, 60); m.s.h = m.s.th = 0; m.pas('', Math.round(s * 60), 0, 4, k => S(i < 10 ? GARDIENNE : CHAISIERE, geste, k / 60, v));
  const J = Float32Array.from(bc.J); return b => new THREE.Vector3(J[b * 3], J[b * 3 + 1], J[b * 3 + 2]);
}
const creux = (o: (b: number) => THREE.Vector3, droit: boolean) => { const h = o(droit ? B.hand_r : B.hand_l), d = h.clone().sub(o(droit ? B.lowerarm_r : B.lowerarm_l)).normalize(); return h.addScaledVector(d, 0.085); };

describe('gestes', () => {
  it('un geste existe pour chaque numéro de leur conduite', () => { for (const q of [GARDIENNE, CHAISIERE]) for (const g of GESTES[q]) expect(ALLURES[q].gestes[g], `${q} ${g}`).toBeTypeOf('function'); });
  it('enchaînés ou coupés, aucun ne fait sauter ni main ni pied (60 et 120 images/s)', () => {
    for (const q of [GARDIENNE, CHAISIERE]) for (const hz of [60, 120]) {
      const sauts = (carac: boolean) => {
        const i = q === GARDIENNE ? 0 : 10, m = marcheur(bc, i, i, hz), n = hz / 60, p = (g: number, k: number) => carac ? S(q, g, k / hz) : {}; m.pas('', 60 * n, 0, 4, k => p(G.REPOS, k));
        for (const f of [150, 25, 7]) for (const g of GESTES[q]) m.pas('geste', f * n, 0, 4, k => p(g, k));
        m.pas('geste', 40 * n, 1.2, 4, k => p(G.REPOS, k)); m.pas('geste', 60 * n, 0, 4); return m.sauts;
      };
      const a = sauts(true), t = sauts(false);
      expect(a['geste mains'], `${q} ${hz}`).toBeLessThan(hz === 60 ? 0.08 : 0.045); expect(a['geste pieds'] * hz, `${q} ${hz}`).toBeLessThan(t['geste pieds'] * hz + 0.3);
    }
  });
});

describe('gardienne', () => {
  it('le manche passe par ses deux mains, le balai au sol', () => {
    const b = { x: 0, y: 0, z: 0 };
    for (const i of [0, 4]) for (const g of [G.LAVE, G.FROTTE]) for (const s of [1.5, 2.1, 2.9]) {
      const o = corps(i, g, s), d = creux(o, true), l = creux(o, false); basDuManche(b, g, s - 1 / 60, { x: 0, z: 0, cas: 0 });
      expect(b.y).toBe(0); const ligne = new THREE.Line3(d, new THREE.Vector3(b.x, 0, b.z)), p = ligne.closestPointToPoint(l, true, new THREE.Vector3());
      expect(p.distanceTo(l), `${i} ${g} ${s}`).toBeLessThan(0.075); expect(d.y - l.y, `${i} ${g} ${s}`).toBeGreaterThan(0.12); expect(ligne.distance()).toBeLessThan(1.5); expect(ligne.distance()).toBeGreaterThan(1.0);
    }
  });
  it('en effaçant, le balai va sur la trace visée, sans dépasser la portée du manche', () => {
    const b = { x: 0, y: 0, z: 0 }; let m = 0;
    for (let t = 0; t < 1; t += 0.02) { basDuManche(b, G.EFFACE, t, { x: 0.7, z: 0.2, cas: 1 }); m = Math.max(m, Math.hypot(b.x - 0.7, b.z - 0.2)); } expect(m).toBeLessThan(0.1); expect(m).toBeGreaterThan(0.05);
    basDuManche(b, G.EFFACE, 0, { x: 3, z: 0, cas: 1 }); expect(b.x).toBeCloseTo(1.15);
    expect(GESTES[GARDIENNE].filter(seauEnMain)).toEqual([G.REPOS, G.EFFACE]);
  });
  it('assise sur son seau : le bassin au-dessus du bord, les bras croisés', () => {
    for (const i of [0, 4]) { const o = corps(i, G.SEAU, 3), p = o(B.pelvis), d = o(B.hand_r), g = o(B.hand_l); expect(p.y, `${i}`).toBeGreaterThan(0.36); expect(p.y, `${i}`).toBeLessThan(0.5); expect(d.z).toBeLessThan(0.02); expect(g.z).toBeGreaterThan(-0.02); expect(Math.abs(o(B.foot_l).y - corps(i, G.REPOS, 3)(B.foot_l).y)).toBeLessThan(0.03); }
  });
  it('les traces sèchent de 10 à 30 s ; le mouillé ne clignote pas autour de sa distance', () => {
    expect(humide(5)).toBe(1); expect(humide(30)).toBe(0); expect(humide(20)).toBeGreaterThan(0.2); expect(humide(20)).toBeLessThan(0.8);
    let v = true, n = 0; for (let k = 0; k < 40; k++) { const w = enVue(SOL_LAVE.loin + (k % 2 ? 0.2 : -0.2), v); if (w !== v) n++; v = w; } expect(n).toBeLessThan(2); expect(enVue(SOL_LAVE.loin + SOL_LAVE.marge + 0.2, true)).toBe(false); expect(enVue(SOL_LAVE.loin - SOL_LAVE.marge, false)).toBe(true);
  });
});

describe('chaisière', () => {
  it('le ticket sous le nez de qui est assis : 1,1 à 1,35 m de haut, à 52 cm au moins devant elle', () => {
    for (const i of [10, 14]) for (const [g, s] of [[G.DECHIRE, 1.4], [G.RECLAME, 2], [G.RUBAN, 2]]) { const h = creux(corps(i, g, s), true); expect(h.y, `${i} ${g}`).toBeGreaterThan(1.1); expect(h.y, `${i} ${g}`).toBeLessThan(1.35); expect(h.x, `${i} ${g}`).toBeGreaterThan(0.52); }
    expect(ticketEnMain(G.DECHIRE, 0)).toBe(false); expect(ticketEnMain(G.DECHIRE, ARRACHE)).toBe(true); expect(ticketEnMain(G.REPOS, 2)).toBe(false);
  });
  it('le ruban s\'allonge avec les chaises payées et, à la troisième seulement, traîne et la suit', () => {
    for (let n = 0; n < 3; n++) expect(longueur(n + 1, G.REPOS)).toBeGreaterThan(longueur(n, G.REPOS) + 0.2);
    const au = (l: number) => { const p = new Float32Array((N_RUBAN + 1) * 3); let k = 0; for (let t = 0; t < 180; t++) k = tomber(p, 0, 1.1, 0, l, 0, 1 / 60, t === 0); return { p, sol: Array.from({ length: k }, (_, i) => p[i * 3 + 4]).filter(y => y < 0.01).length }; };
    expect(au(LONGUEUR[1]).sol).toBe(0); expect(au(LONGUEUR[2]).sol).toBe(0);
    const a = au(LONGUEUR[3]); expect(a.sol).toBeGreaterThan(8);
    // elle part à 1,3 m/s : le bout suit, chaque ticket garde sa longueur, aucun ne passe sous le sable
    for (let t = 1; t <= 240; t++) tomber(a.p, t * 1.3 / 60, 1.1, 0, LONGUEUR[3], 0, 1 / 60, false);
    const fin = a.p[N_RUBAN * 3]; expect(5.2 - fin).toBeGreaterThan(1); expect(5.2 - fin).toBeLessThan(2.7);
    for (let i = 0; i < N_RUBAN; i++) { const d = Math.hypot(a.p[i * 3 + 3] - a.p[i * 3], a.p[i * 3 + 4] - a.p[i * 3 + 1], a.p[i * 3 + 5] - a.p[i * 3 + 2]); expect(d).toBeLessThan(TICKET + 0.002); expect(a.p[i * 3 + 4]).toBeGreaterThanOrEqual(0); }
  });
});

it('leurs objets : moins de 1 500 triangles chacun', () => {
  for (const q of [GARDIENNE, CHAISIERE]) {
    let tri = 0; const a: Atelier = { objet: g => { tri += (g.index ? g.index.count : g.attributes.position.count) / 3; return { poser: () => {} }; }, vetement: v => { tri += (v.large - 1) * (v.haut - 1) * 2; } };
    const f = ALLURES[q].objets!(a); expect(f).toBeTypeOf('function'); expect(tri, `${q}`).toBeLessThan(1500); expect(tri, `${q}`).toBeGreaterThan(600);
  }
});
