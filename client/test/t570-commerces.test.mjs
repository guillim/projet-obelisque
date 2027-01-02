// T570 : ce que les commerces de l'ouest du boulevard Haussmann et de la place Saint-Augustin ont en propre, lu dans les deux paquets. Sur haussmann v13 et augustin v7,
// chacun de ces essais échoue. L'enseigne, la glace, le fond et les noms de chaque commerce : t553-commerces.test.mjs.
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { charger } from './lieu/index.mjs';

const lire = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const REPERE = nom => JSON.parse(lire(`tools/lieux/${nom}/fiche.json`)).paquet.style.repere;
const LIEUX = Object.fromEntries(await Promise.all(['haussmann', 'augustin'].map(async nom => [nom, (await charger(nom)).paquet])));
/** Les centres des triangles d'un maillage, repère du lieu [travers, le long, hauteur], avec la couleur du premier sommet s'il en a une. */
function centres(nom, m) {
  const [ox, oy, cap] = REPERE(nom), a = (cap - 90) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), p = m.att.position.a, k = m.att.color?.a, r = [];
  for (let i = 0; i < m.idx.length; i += 3) {
    const V = [0, 1, 2].map(j => m.idx[i + j]), x = V.reduce((n, v) => n + p[3 * v], 0) / 3 - ox, y = V.reduce((n, v) => n - p[3 * v + 2], 0) / 3 - oy, z = V.reduce((n, v) => n + p[3 * v + 1], 0) / 3;
    r.push([x * c + y * s, y * c - x * s, z, ...k ? [k[3 * V[0]], k[3 * V[0] + 1], k[3 * V[0] + 2]] : []]);
  }
  return r;
}
const maille = (nom, q) => LIEUX[nom].mailles.find(m => m.nom === `${nom}-${q}`);
/** Les volumes du boulevard et le relief de ses devantures, qui a son maillage depuis T1483 (`style.relief_a_part`) : ensemble, ce que `haussmann-volumes` portait seul. */
const pleins = () => ['volumes', 'boutiques-relief'].flatMap(q => centres('haussmann', maille('haussmann', q)));

describe('T570 : commerces du boulevard vers l’ouest et de la place', () => {
  it('un seul maillage texturé par lieu pour les deux côtés de la rue, une seule matière de plus', () => {
    for (const [nom, P] of Object.entries(LIEUX)) {
      expect(P.mailles.filter(m => /-boutiques-(ombre|soleil)$/.test(m.nom)).map(m => m.nom), nom).toEqual([`${nom}-boutiques-ombre`]); expect(P.mats.filter(m => m.nom.startsWith('z-boutique')).length, nom).toBe(1);
      const n = maille(nom, 'boutiques-ombre').att.normal.a, v = new Set(); for (let i = 0; i < n.length; i += 3) v.add([n[i], n[i + 1], n[i + 2]].map(q => q.toFixed(1)).join()); expect(v.size, nom).toBe(1);
    }
  });
  it('le magasin de sport de l’angle a deux niveaux de verre noir et ses traits de néon jaune', () => {
    const jaune = pleins().filter(([x, y, z, r, v, b]) => x > 20 && x < 44 && y > 15 && y < 45 && r > 0.6 && v > 0.6 && b < 0.45 * v);
    expect(jaune.filter(q => q[2] < 3).length).toBeGreaterThan(8); expect(jaune.filter(q => q[2] > 4.6).length).toBeGreaterThan(8);
  });
  it('le magasin de jouets a six arcades de deux étages à glaces noires', () => {
    const noir = pleins().filter(([x, y, z, r, v, b]) => x > 14 && x < 15.2 && y > 64 && y < 97 && z > 4.8 && z < 6.4 && Math.max(r, v, b) < 0.2).map(q => q[1]).sort((a, b) => a - b);
    expect(noir.filter((y, i) => !i || y - noir[i - 1] > 2).length).toBe(6);
  });
  it('les deux enseignes de mode sont au pied des maisons, avant l’auvent du grand magasin', () => {
    const y = centres('haussmann', maille('haussmann', 'boutiques-ombre')).filter(q => q[0] < -13 && q[1] > 200).map(q => q[1]); expect(Math.min(...y)).toBeLessThan(208); expect(Math.max(...y)).toBeGreaterThan(228);
  });
  it('l’atlas des façades d’augustin a perdu ses rangs vides, et aucun mur n’en lit la couture', () => {
    const P = LIEUX.augustin, t = P.tex.find(q => q.nom === 'facade'), [a, b] = JSON.parse(lire('tools/lieux/augustin/fiche.json')).paquet.style.atlas_vide; expect(t.h).toBe(2048 - (b - a));
    for (const m of P.mailles.filter(q => q.mat.startsWith('z-mur'))) { const u = m.att.uv.a; for (let i = 0; i < m.idx.length; i += 3) { const v = [0, 1, 2].map(k => u[2 * m.idx[i + k] + 1] * t.h); expect(Math.max(...v) < a || Math.min(...v) > a, m.nom).toBe(true); } }
  });
  it('les panneaux plats faits pour les lieux voisins sont dans le paquet et ne coûtent aucun appel ici', () => {
    for (const [nom, P] of Object.entries(LIEUX)) { const m = P.mailles.find(q => q.nom === 'du-voisin-commerces'); expect(m?.modele, nom).toBeTruthy(); expect(P.inst.some(i => i.modele === m.nom), nom).toBe(false); }
  });
  it('le mur sombre qui ferme les façades (T284) passe derrière l’intérieur des vitrines, jamais devant son fond peint', () => {
    // la glace de devant couvre toute la largeur de son image, celle du reflet, 75 cm derrière, la moitié
    const cote = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]), croise = (a, b, c, d) => cote(a, b, c) * cote(a, b, d) < 0 && cote(c, d, a) * cote(c, d, b) < 0;
    const triangles = m => Array.from({ length: m.idx.length / 3 }, (_, i) => [0, 1, 2].map(j => { const v = m.idx[3 * i + j], p = m.att.position.a; return [p[3 * v], -p[3 * v + 2], p[3 * v + 1]]; }));
    for (const [nom, P] of Object.entries(LIEUX)) {
      const murs = P.mailles.filter(m => m.nom === `${nom}-sol`).flatMap(triangles).filter(T => Math.max(...T.map(q => q[2])) > 3).map(T => T.filter(q => q[2] < 0.1)).filter(T => T.length === 2); expect(murs.length, nom).toBeGreaterThan(20);
      const glaces = P.mailles.filter(m => m.nom === `${nom}-boutiques-verre` || m.nom === `${nom}-verre`).flatMap(m => triangles(m).filter((_, i) => { const u = [0, 1, 2].map(j => m.att.uv.a[2 * m.idx[3 * i + j]]); return Math.max(...u) - Math.min(...u) > 0.9; })).filter(T => Math.max(...T.map(q => q[2])) < 3.3 && Math.min(...T.map(q => q[2])) < 1); expect(glaces.length, nom).toBeGreaterThan(40);
      const devant = glaces.filter(([a, b, c]) => {
        const n = [(b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2])], l = Math.hypot(...n), m = [0, 1].map(k => (a[k] + b[k] + c[k]) / 3), o = [0, 1].map(k => m[k] - n[k] / l * 0.85);
        return murs.some(([u, v]) => croise(m, o, u, v));
      });
      expect(devant.length, nom).toBe(0);
    }
  });
});
