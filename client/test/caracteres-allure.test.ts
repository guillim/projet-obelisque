// L'allure des personnages à caractère (T856b) : gestes sans saut, contacts avec la table, tenue qui ne change jamais en vue, seuil
// des objets, bulle dans l'écran. Le tout sans navigateur, avec le code de pose du jeu.
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { POSTES, SERVEUR, TABLE } from '@shared/comportements/caracteres/postes';
import { G, PHRASES } from '@shared/comportements/caracteres/textes';
import { STATIC_Z, STATICS } from '@shared/world';
import { terrasse } from '../src/decor/terrasse';
import { APPUI } from '../src/personnages/caracteres/allure';
import { COINS, lignes, placer } from '../src/personnages/caracteres/bulle';
import { aPortee, MARGE, OBJETS_D } from '../src/personnages/caracteres/objets';
import { ALLURES } from '../src/personnages/caracteres/registre';
import { EN_CAFE, placeTasse } from '../src/personnages/caracteres/serveur-regles';
import { B } from '../src/personnages/squelette';
import { banc, marcheur, type Banc } from './banc-pose';
import { chargerPaquet } from './banc-tenue';

let bc: Banc;
beforeAll(async () => { bc = await banc(20); await chargerPaquet(bc, true); for (let i = 0; i < 20; i++) if (i !== 1) bc.P.habiller(i, ALLURES[SERVEUR].habit); bc.P.commit(0, 0); }, 60000);
const S = (geste: number, tg: number) => ({ carac: SERVEUR, geste, gesteT: tg, maintien: APPUI });
/** Main (repère du corps : devant, haut, sa droite) après `s` secondes de ce geste, joué par le promeneur i (chacun a son appui et son aplomb). */
const TOUS = [0, 2, 3, 4, 5, 6, 7];
function main(i: number, geste: number, s: number, os = B.hand_r): number[] {
  const m = marcheur(bc, i, i, 60); m.pas('', Math.round(s * 60), 0, 4, k => S(geste, k / 60));
  const J = bc.J, c = Math.cos(J[66]), n = Math.sin(J[66]), x = J[os * 3], z = J[os * 3 + 2]; return [x * c + z * n, J[os * 3 + 1], z * c - x * n];
}
const LOIN = Math.hypot(TABLE.x - POSTES[SERVEUR].x, TABLE.y - POSTES[SERVEUR].y);

describe('gestes du serveur', () => {
  it('sa main essuie le plateau de la table, sans le traverser', () => {
    for (const i of TOUS) for (let s = 1.5; s < 3; s += 0.5) { const [x, y, z] = main(i, G.ESSUIE, s); expect(y).toBeGreaterThan(TABLE.z + 0.03); expect(y).toBeLessThan(TABLE.z + 0.17); expect(Math.hypot(x + 0.09 - LOIN, z)).toBeLessThan(TABLE.r + 0.06); }
  });
  it('il pose la tasse là où elle reste', () => {
    for (const i of TOUS) { const [x, y, z] = main(i, G.CAFE, EN_CAFE.pose); expect(y).toBeLessThan(TABLE.z + 0.2); expect(Math.hypot(x + 0.09 - LOIN, z)).toBeLessThan(TABLE.r + 0.06); }
  });
  it('changer de geste, être coupé, frappé ou pris dans un câlin ne fait sauter ni main ni pied (60 et 120 images/s)', () => {
    const max = (carac: boolean, hz: number) => {
      const m = marcheur(bc, 0, 0, hz), p = carac ? S : () => ({}), n = hz / 60;
      m.pas('', 60, 0, 4, k => p(G.PLATEAU, k / hz));
      for (const [g, f] of [[G.ESSUIE, 90], [G.PLATEAU, 20], [G.SALUE, 40], [G.DOS, 25], [G.PART, 30], [G.CAFE, 45], [G.RAMASSE, 100], [G.EPOUSSETE, 70], [G.RAIDE, 20], [G.DOS, 7], [G.ESSUIE, 5], [G.CAFE, 160]] as const) m.pas('geste', f * n, 0, 4, k => p(g, k / hz));
      m.pas('geste', 40 * n, 1.2, 4, k => p(G.PART, k / hz)); m.pas('geste', 60 * n, 0, 4); return m.sauts;
    };
    for (const hz of [60, 120]) { const a = max(true, hz), t = max(false, hz); expect(a['geste mains'], `${hz}`).toBeLessThan(hz === 60 ? 0.08 : 0.045); expect(a['geste pieds'] * hz).toBeLessThan(t['geste pieds'] * hz + 0.3); }
  });
  it('un geste existe pour chaque numéro du serveur', () => { for (const g of [G.REPOS, G.EPOUSSETE, G.RAIDE, G.ESSUIE, G.PLATEAU, G.DETOURNE, G.SALUE, G.HOCHE, G.DOS, G.PART, G.CAFE, G.RAMASSE]) expect(ALLURES[SERVEUR].gestes[g], `${g}`).toBeTypeOf('function'); });
});

describe('tenue', () => {
  it('suit le rang, et ne change jamais sous les yeux', () => {
    const cam = new THREE.PerspectiveCamera(50, 2, 0.1, 500), P = bc.P, h = ALLURES[SERVEUR].habit;
    const image = (vers: number, t: number) => { cam.position.set(0, 1.7, 6); cam.lookAt(0, 1.2, vers); cam.updateMatrixWorld(); P.probe(-1); P.pose(1, { x: 0, y: 0, h: 0, phase: 0, speed: 0 }, t); P.commit(0, 6, cam); };
    P.hide(1); P.look(1, 0, 0x808080); image(0, 1); image(0, 1.02);
    P.habiller(1, h); for (let k = 0; k < 30; k++) image(0, 1.04 + k / 60); expect(P.habille(1)).toBe(-1);
    image(20, 1.6); image(20, 1.62); image(0, 1.64); expect(P.habille(1)).toBeGreaterThanOrEqual(0);
    P.habiller(1, null); image(0, 1.66); P.habiller(1, h); image(0, 1.68); expect(P.habille(1)).toBeGreaterThanOrEqual(0);
  });
  it('la même tête quel que soit le promeneur qui le joue', () => {
    const P = bc.P, tetes = (): number => { const v = new Set<string>(); bc.S.traverse(o => { const m = o as THREE.InstancedMesh, a = m.geometry?.getAttribute('aChev'); if (m.isInstancedMesh && a) for (let k = 0; k < m.count; k++) v.add([a.getX(k), a.getY(k), a.getZ(k), a.getW(k)].map(x => x.toFixed(3)).join()); }); return v.size; };
    for (let i = 0; i < 20; i++) P.hide(i);
    const image = (): void => { P.probe(-1); for (const i of [2, 10, 18]) P.pose(i, { x: i / 4, y: 0, h: 0, phase: 0, speed: 0 }, 5); P.commit(0, 6); };
    image(); image(); expect(tetes()).toBe(1);
  });
});

describe('objets', () => {
  it('le seuil de distance ne clignote pas à ±0,2 m', () => {
    for (const d0 of [OBJETS_D, OBJETS_D + MARGE]) { let on = aPortee(d0, d0 > OBJETS_D), n = 0; for (let k = 0; k < 40; k++) { const v = aPortee(d0 + (k % 2 ? 0.2 : -0.2), on); if (v !== on) n++; on = v; } expect(n).toBeLessThanOrEqual(1); }
    expect(aPortee(OBJETS_D - 1, false)).toBe(true); expect(aPortee(OBJETS_D + MARGE + 1, true)).toBe(false);
  });
  it('la tasse : plateau, main, puis table, et retour au plateau au tour suivant', () => {
    const c = (geste: number, tg: number) => placeTasse({ geste, tg } as Parameters<typeof placeTasse>[0]);
    expect([c(G.PLATEAU, 3), c(G.DOS, 1), c(G.CAFE, 0.2), c(G.CAFE, 1), c(G.CAFE, 2)]).toEqual(['plateau', 'plateau', 'plateau', 'main', 'table']);
  });
  it('le guéridon et la chaise dessinés sont là où ils arrêtent', () => {
    const v = new THREE.Vector3();
    terrasse().forEach((g, k) => { const s = STATICS.find(q => q.tag === (k ? 'chaise' : 'gueridon'))!; if (s.kind !== 'circle') throw new Error('forme'); g.computeBoundingBox(); g.boundingBox!.getCenter(v);
      expect(Math.hypot(v.x - s.x, -v.z - s.y)).toBeLessThan(0.06); const w = g.boundingBox!.getSize(new THREE.Vector3()); expect(Math.max(w.x, w.z) / 2).toBeGreaterThan(s.r - 0.05); expect(Math.max(w.x, w.z) / 2).toBeLessThan(s.r + 0.08); expect(Math.abs(w.y - STATIC_Z[s.tag!])).toBeLessThan(0.08); });
  });
});

describe('bulle', () => {
  it('deux lignes au plus, aucune ponctuation seule en tête de ligne', () => { for (const q of PHRASES) { const l = lignes(q.texte); expect(l.length).toBeLessThanOrEqual(2); expect(l.join(' ')).toBe(q.texte); for (const s of l) { expect(s).toMatch(/^[^!?:;]/); expect(s.length).toBeLessThanOrEqual(19); } } });
  it('toujours dans l\'écran, hors des boutons, et jamais sur sa tête quand la tête est au milieu', () => {
    const o = { x: 0, y: 0 }, w = 170, h = 60;
    for (const [W, H] of [[844, 390], [667, 375], [932, 430]]) for (const cote of [-1, 1]) for (let tx = -200; tx <= W + 200; tx += 23) for (let ty = -100; ty <= H + 100; ty += 17) for (const rt of [6, 25, 90]) {
      placer(o, tx, ty, rt, w, h, W, H, cote); const f = H / 390, g = o.x - w / 2, d = o.x + w / 2, ht = o.y - h / 2, b = o.y + h / 2, ou = `${W} ${tx} ${ty} ${rt}`;
      expect(g >= 44 && d <= W - 44 && ht >= 0 && b <= H, ou).toBe(true);
      expect(g < COINS.hg[0] * f - 1 && ht < COINS.hg[1] * f - 1, ou).toBe(false); expect(d > W - COINS.bd[0] * f + 1 && b > H - COINS.bd[1] * f + 1, ou).toBe(false); expect(g < COINS.bg[0] * f - 1 && b > H - COINS.bg[1] * f + 1, ou).toBe(false);
      if (tx > W * 0.35 && tx < W * 0.65 && ty > 40 && ty < H / 2) expect(Math.abs(o.x - tx) < w / 2 && Math.abs(o.y - ty) < h / 2 + rt * 0.6, `${ou} tête`).toBe(false);
    }
  });
});
