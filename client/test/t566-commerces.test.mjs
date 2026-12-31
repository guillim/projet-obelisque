// T566 : les commerces de la rue Royale et de la place de la Madeleine, et le débouché du boulevard Malesherbes sur Saint-Augustin, lus dans les paquets et dans les
// fiches. Sans eux (royale v24, madeleine v1), chacun de ces essais échoue.
import fs from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { charger } from './lieu/index.mjs';
import { buildLointain } from '../src/lointain';
import { SH } from '../src/soleil';

const lire = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const LIEUX = await Promise.all(['royale', 'madeleine'].map(async nom => ({ nom, P: (await charger(nom, false)).paquet, L: JSON.parse(lire(`tools/lieux/${nom}/fiche.json`)).paquet.style.commerces.map(([cote, a, b, cle]) => ({ cote, a, b, cle })) })));
/** Le début du front sud du boulevard et sa direction ; un front « m » se compte en mètres le long de lui. */
const DEPART = [-69.3, 497.2], AXE = [-0.7773, 0.6291];
/** Un point du monde dans le repère d'un front : [le long, hors du mur vers la rue]. */
const REPERE = { o: y => [y, 1], e: y => [y, -1] };
function local(c, x, y) {
  if (c.cote === 'm') return [(x - DEPART[0]) * AXE[0] + (y - DEPART[1]) * AXE[1], (x - DEPART[0]) * 0.6291 + (y - DEPART[1]) * 0.7773];
  if (c.cote === 'o' || c.cote === 'e') { const [s, g] = REPERE[c.cote](y), mur = y < 350 ? 14.15 : y < 457 ? 21.5 : 64.7; return [s, (x * g + mur)]; }
  return [x, c.cote === 's' ? y - 456 : 662 - y];
}
function rectangles(m) {
  const p = m.att.position.a, u = m.att.uv?.a, r = [];
  for (let i = 0; i + 5 < m.idx.length; i += 3) {
    const a = m.idx[i], v = [0, 1, 2, 3].map(k => a + k);
    if (new Set(Array.from(m.idx.slice(i, i + 6))).size !== 4 || Math.max(...m.idx.slice(i, i + 6)) !== a + 3) continue;
    r.push({ P: v.map(k => [p[3 * k], -p[3 * k + 2], p[3 * k + 1]]), U: u ? v.map(k => [u[2 * k], u[2 * k + 1]]) : [] }); i += 3;
  }
  return r;
}
for (const l of LIEUX) { l.faces = l.P.mailles.filter(m => /-boutiques-(ombre|soleil)$/.test(m.nom)).flatMap(rectangles); l.verre = l.P.mailles.filter(m => m.nom.endsWith('-boutiques-verre')).flatMap(rectangles); }
const dedans = (c, Q) => Q.every(([x, y]) => { const [s, d] = local(c, x, y); return s > c.a - 0.3 && s < c.b + 0.3 && Math.abs(d) < 3.2; });
const long = Q => Math.hypot(Q[1][0] - Q[0][0], Q[1][1] - Q[0][1]), haut = Q => Q[3][2] - Q[0][2];
const noms = (l, c) => l.faces.filter(({ P: Q, U }) => dedans(c, Q) && Q[0][2] > 2.5 && Q[0][2] < 4.2 && haut(Q) > 0.25 && haut(Q) < 0.75 && long(Q) > 1 && Math.abs(U[1][0] - U[0][0]) * 1024 > 30);
const MUETS = ['boisnoir'], PORCHE = 'porche';

/** Les maillages d'un lieu ou de la place en objets à lancer de rayons. */
const scene = ms => { const g = new THREE.Group(); for (const m of ms) { const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(m.att.position.a), 3)); b.setIndex([...m.idx]); g.add(new THREE.Mesh(b, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }))); g.children.at(-1).name = m.nom; } return g; };
const OEIL = [-65, 522, 2.4], FRONT = [-629, 972], DOME = [-684, 1016.7];
/** Le premier objet touché de `o` vers `v` (repère du jeu, hauteur en troisième). */
const vers = (g, o, v) => { const a = new THREE.Vector3(o[0], o[2], -o[1]); return new THREE.Raycaster(a, new THREE.Vector3(v[0], v[2], -v[1]).sub(a).normalize()).intersectObject(g, true)[0]; };
const place = () => scene(LIEUX[1].P.mailles.filter(m => !m.modele));

describe('T566 : commerces de la rue Royale et de la Madeleine', () => {
  it('chaque commerce porte son nom, entre ses piles, à l\'endroit et sans étirement', () => {
    expect(LIEUX.map(l => new Set(l.L.map(c => c.cle)).size)).toEqual([33, 30]);
    for (const l of LIEUX) for (const c of l.L.filter(q => !MUETS.includes(q.cle))) {
      const N = noms(l, c), tex = l.P.tex.find(t => t.nom === 'boutiques'); expect(N.length, `${l.nom} ${c.cle}`).toBeGreaterThan(0);
      for (const { P: Q, U } of N) {
        // vu de la rue, la gauche du nom est à gauche : (droite - gauche) × la normale pointe vers le bas du plan
        const n = c.cote === 'm' ? [0.6291, 0.7773] : { o: [1, 0], e: [-1, 0], s: [0, 1], n: [0, -1] }[c.cote], g = (Q[1][0] - Q[0][0]) * n[1] - (Q[1][1] - Q[0][1]) * n[0]; expect(g * (U[1][0] - U[0][0]), `${c.cle} à l'endroit`).toBeLessThan(0);
        const forme = long(Q) / haut(Q), lue = Math.abs(U[1][0] - U[0][0]) * tex.l / (Math.abs(U[3][1] - U[0][1]) * tex.h); expect(Math.abs(forme / lue - 1), `${c.cle} étiré`).toBeLessThan(0.25);
      }
    }
  });
  it('chaque commerce a une glace et une vraie profondeur derrière elle', () => {
    for (const l of LIEUX) for (const c of l.L.filter(q => q.cle !== PORCHE)) {
      const V = l.verre.filter(f => dedans(c, f.P)); expect(V.length, c.cle).toBeGreaterThan(0); const g = Math.max(...V.map(f => local(c, f.P[0][0], f.P[0][1])[1]));
      expect(l.faces.some(f => dedans(c, f.P) && haut(f.P) > 1.2 && g - local(c, f.P[0][0], f.P[0][1])[1] > 0.5), `fond de ${c.cle}`).toBe(true);
    }
  });
  it('le passage est un porche où l\'on voit à 5 m, et la rue a gardé une vitrine à côté', () => {
    const [l] = LIEUX, g = scene(l.P.mailles.filter(m => !m.modele)), fond = y => vers(g, [-19, y, 1.7], [-40, y, 1.7]).distance;
    expect(fond(431.0)).toBeGreaterThan(6); expect(fond(422)).toBeLessThan(5);
  });
  it('aucune matière de plus : celles de la place', () => {
    for (const l of LIEUX) { const M = l.P.mats.filter(k => /boutique|vitrine/.test(k.nom)); expect(M.length).toBe(3); for (const m of M) expect(['t38-vitres', 'nappe-eau']).toContain(m.base); }
  });
});

describe('T566 : le boulevard Malesherbes et Saint-Augustin', () => {
  it('de (-65 ; 522), la coupole est où elle est vraiment : pleine en son milieu, le ciel autour et au-dessus', () => {
    const g = place(), vise = (dx, z) => { const l = Math.hypot(FRONT[0] - DOME[0], FRONT[1] - DOME[1]), u = [(DOME[1] - FRONT[1]) / l, (FRONT[0] - DOME[0]) / l]; return vers(g, OEIL, [DOME[0] + u[0] * dx, DOME[1] + u[1] * dx, z]); };
    for (const [dx, z] of [[0, 50], [0, 62], [-11, 50], [11, 50], [0, 80]]) { const t = vise(dx, z); expect(t?.object.name, `${dx} ${z}`).toBe('madeleine-mobilier-no'); expect(t.distance).toBeGreaterThan(290); }
    for (const [dx, z] of [[0, 88], [-20, 66], [20, 66], [-6, 80], [6, 80]]) expect(vise(dx, z), `${dx} ${z}`).toBeUndefined();
  });
  it('rien de la place ne ferme plus le boulevard : ni le lieu, ni les îlots lointains qui restent', () => {
    const ctx2d = () => new Proxy({}, { get: (_t, k) => k === 'getImageData' ? () => ({ data: new Uint8ClampedArray(4) }) : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : k === 'measureText' ? () => ({ width: 1 }) : () => {}, set: () => true });
    globalThis.document ??= { createElement: () => ({ width: 0, height: 0, style: {}, getContext: ctx2d, addEventListener() {} }) };
    const avant = globalThis.location; globalThis.location = { search: '' }; const s = new THREE.Scene(); buildLointain(s, SH, 0xc4d4e4, -260, -400); globalThis.location = avant; s.updateMatrixWorld(true);
    const ville = s.getObjectByName('lointain-ville'), toits = s.getObjectByName('lointain-royale'), touche = (o, z) => vers(o, OEIL, [...FRONT, z]);
    for (const z of [6, 20, 40]) { const t = touche(ville, z); expect(t === undefined || t.distance > 330, `hauteur ${z}`).toBe(true); }
    expect(touche(toits, 20).distance).toBeLessThan(80);
  });
  it('les deux fronts se resserrent sur l\'église : de l\'horizon nu nulle part au bout de la rue', () => {
    const g = place(), l = Math.hypot(FRONT[0] - OEIL[0], FRONT[1] - OEIL[1]), n = [(FRONT[1] - OEIL[1]) / l, (OEIL[0] - FRONT[0]) / l]; let trous = 0;
    for (let d = -40; d <= 40; d += 1) if (!vers(g, OEIL, [FRONT[0] + n[0] * d, FRONT[1] + n[1] * d, 9])) trous++;
    expect(trous).toBeLessThanOrEqual(8);
  });
});
