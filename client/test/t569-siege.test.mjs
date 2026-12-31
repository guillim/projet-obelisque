// T569 : l'est du boulevard Haussmann, lu dans le paquet publié : le siège de banque, le magasin « Maison », les commerces du carrefour. Avec `opera` v1, chaque essai échoue.
import fs from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { charger } from './lieu/index.mjs';
import { cite, marques } from './lieu/marques.mjs';

const lire = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const P = (await charger('opera')).paquet, STYLE = JSON.parse(lire('tools/lieux/opera/fiche.json')).paquet.style;
/** Repère du boulevard : x vers le sud, s vers l'est. */
const [ox, oy, cap] = STYLE.repere, SI = Math.sin(cap * Math.PI / 180), CO = Math.cos(cap * Math.PI / 180);
const local = (x, y) => [(x - ox) * SI - (y - oy) * CO, (x - ox) * CO + (y - oy) * SI], monde = (x, s) => [ox + x * SI + s * CO, oy - x * CO + s * SI];
const EST = P.mailles.filter(m => /-est-(ombre|vitrines|soleil)$/.test(m.nom)), VERRE = P.mailles.filter(m => m.mat === 'z-vitrine');
/** Sommets [x, s, z] d'une maille, et ses faces à quatre coins avec leur lecture de la feuille. */
const sommets = m => { const p = m.att.position.a, r = []; for (let i = 0; i < p.length; i += 3) r.push([...local(p[i], -p[i + 2]), p[i + 1]]); return r; };
function faces(m) {
  const V = sommets(m), u = m.att.uv?.a, r = [];
  for (let i = 0; i + 5 < m.idx.length; i += 3) {
    const a = m.idx[i], q = Array.from(m.idx.slice(i, i + 6)); if (new Set(q).size !== 4 || Math.max(...q) !== a + 3 || Math.min(...q) !== a) continue;
    r.push({ P: [0, 1, 2, 3].map(k => V[a + k]), U: u ? [0, 1, 2, 3].map(k => [u[2 * (a + k)], u[2 * (a + k) + 1]]) : [] }); i += 3;
  }
  return r;
}
const F = EST.flatMap(faces), G = VERRE.flatMap(faces), bornes = (Q, k) => [Math.min(...Q.map(v => v[k])), Math.max(...Q.map(v => v[k]))];
const long = Q => Math.hypot(Q[1][0] - Q[0][0], Q[1][1] - Q[0][1]), haut = Q => Q[3][2] - Q[0][2], dansS = (Q, a, b) => bornes(Q, 1)[0] > a && bornes(Q, 1)[1] < b;
const T = P.tex.find(t => t.nom === 'est'), lue = U => (U[1][0] - U[0][0]) * T.l / ((U[3][1] - U[0][1]) * T.h);
const groupe = new THREE.Group(); for (const m of EST) { const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(m.att.position.a), 3)); b.setIndex([...m.idx]); groupe.add(new THREE.Mesh(b, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }))); }
/** Distance de l'axe du boulevard, à la hauteur z, au premier mur du siège rencontré vers le sud. */
const vise = (s, z, x = 6) => { const [a, b] = monde(x, s), h = new THREE.Raycaster(new THREE.Vector3(a, z, -b), new THREE.Vector3(SI, 0, CO)).intersectObject(groupe)[0]; return h ? x + h.distance : Infinity; };

describe('T569 : le siège de banque', () => {
  it('un front de 80 m, un pavillon en avant et plus haut, deux rotondes, un toit au-dessus du fronton', () => {
    for (let s = 371; s < 442; s += 1.55) expect(vise(s, 7.3), `mur à s ${s}`).toBeLessThan(14.3);
    expect(vise(406, 12)).toBeLessThan(vise(390, 12) - 0.3); expect(vise(406, 12)).toBeLessThan(vise(425, 12) - 0.3);
    const V = EST.flatMap(sommets).filter(v => v[1] > 362 && v[1] < 450 && v[0] < 32), cime = (a, b) => Math.max(...V.filter(v => v[1] > a && v[1] < b).map(v => v[2]));
    expect(cime(399, 413)).toBeGreaterThan(30); expect(cime(375, 395)).toBeLessThan(27);
    // une rotonde recule de part et d'autre de son milieu
    for (const c of [368.7, 443.3]) { const m = vise(c, 6.9); expect(m).toBeLessThan(15); expect(Math.min(vise(c - 3.5, 6.9), vise(c + 3.5, 6.9))).toBeLessThan(m + 6); expect(vise(c + (c > 400 ? 4 : -4), 6.9)).toBeGreaterThan(m + 1); }
  });
  it('les baies sont creusées en plein cintre : la vitre est 40 cm derrière la pierre, l’arc ferme en haut', () => {
    const w = (412.9 - 443.3) / 10; let n = 0;
    for (let i = 1; i < 9; i++) { const s = 443.3 + w * (i + 0.5), pierre = vise(s + 1.35, 5), vitre = vise(s, 5); expect(vitre - pierre, `baie ${i}`).toBeGreaterThan(0.35); expect(vise(s + 0.85, 6.15) - pierre).toBeLessThan(0.1); n++; }
    expect(n).toBe(8);
  });
  it('le nom gravé et les plaques se lisent, à l’endroit et sans étirement', () => {
    const N = F.filter(({ P: Q, U }) => dansS(Q, 398, 414) && haut(Q) > 0.5 && haut(Q) < 1 && long(Q) > 8 && lue(U) > 8 && Q[0][2] > 7); expect(N.length).toBe(1);
    expect(Math.abs(long(N[0].P) / haut(N[0].P) / lue(N[0].U) - 1)).toBeLessThan(0.2); expect(N[0].P[1][1]).toBeLessThan(N[0].P[0][1]);
  });
});

describe('T569 : la Maison et les commerces', () => {
  it('sept grandes baies au moins sur le boulevard, une glace et un intérieur de 1 m derrière, le nom au-dessus', () => {
    const V = G.filter(({ P: Q }) => dansS(Q, 224, 284) && Math.abs(Q[0][0] - 14.6) < 0.3 && haut(Q) > 2 && Q[0][2] < 0.2 && long(Q) > 0.9); expect(V.length).toBeGreaterThanOrEqual(7);
    for (const { P: Q } of V) { const [a, b] = bornes(Q, 1), m = (a + b) / 2; expect(F.some(({ P: R }) => haut(R) > 2 && bornes(R, 1)[0] < m && bornes(R, 1)[1] > m && R[0][0] > Q[0][0] + 1), `fond à s ${m.toFixed(1)}`).toBe(true); }
    const N = F.filter(({ P: Q, U }) => dansS(Q, 224, 284) && haut(Q) > 0.3 && haut(Q) < 0.52 && Q[0][2] > 3.3 && Q[0][2] < 3.6 && long(Q) > 2 && lue(U) > 3); expect(N.length).toBeGreaterThanOrEqual(9);
    for (const { P: Q, U } of N) { expect(Q[1][1]).toBeLessThan(Q[0][1]); expect(Math.abs(long(Q) / haut(Q) / lue(U) - 1)).toBeLessThan(0.2); }
  });
  it('au-delà du carrefour, quatre maisons portent leur nom en grand, au-dessus de leur vitrine', () => {
    for (const cle of ['mila', 'etamine-est', 'sephirine', 'laguna']) {
      const L = STYLE.commerces_est.filter(q => q.at(-1) === cle); expect(L.length, cle).toBeGreaterThan(0);
      for (const [[x, s], l] of L) expect(F.some(({ P: Q, U }) => { const m = [0, 1].map(k => (Q[0][k] + Q[1][k]) / 2); return Math.hypot(m[0] - x, m[1] - s) < 2.5 && Math.abs(Q[0][2] - 4.3) < 0.02 && haut(Q) > 0.7 && long(Q) < l && Math.abs(long(Q) / haut(Q) / lue(U) - 1) < 0.2; }), `${cle} à s ${s}`).toBe(true);
    }
  });
  it('aucun trou : chaque commerce posé sur un mur du carrefour a son fond ou son rideau, au pied de son mur', () => {
    for (const [[x, s], l, cle] of STYLE.commerces_est.filter(q => q.length === 3)) expect(F.some(({ P: Q }) => haut(Q) > 1.5 && Q[0][2] < 1 && Math.hypot((Q[0][0] + Q[1][0]) / 2 - x, (Q[0][1] + Q[1][1]) / 2 - s) < l / 2 + 1.5), `${cle} à s ${s}`).toBe(true);
  });
  it('aucun vrai nom dans les fichiers du jeu ; ni programme de plus, ni budget passé', () => {
    const table = ['Société Générale', ...marques().map(m => m.vrai).filter(v => v.length > 6)]; expect(table.length).toBeGreaterThan(200);
    const code = ['tools/lieux/commun/siege_banque.py', 'tools/lieux/commun/boutiques_est.py', 'tools/lieux/opera/fiche.json'].map(lire).join('\n');
    for (const v of table) expect(cite(code, v), v).toBe(false);
    for (const m of P.mats.filter(k => /^z-est/.test(k.nom))) expect(m.base).toBe('t38-vitres');
    expect(P.mats.filter(k => /^z-est/.test(k.nom)).length).toBe(3);
  });
});
