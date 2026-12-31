// T709 : la rue de Sèze sur la place de la Madeleine (docs/lieux/vignon.md, « T709 ») : un seul dessin par morceau, porte fermée ou ouverte, bouche libre.
// Lit les paquets livrés et les fiches, pas le catalogue : `vignon` peut être hors du jeu. Avec `madeleine` v7 et `vignon` v7, tout échoue.
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { masquee } from '../src/zones/ecran';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';

const fiche = n => JSON.parse(fs.readFileSync(new URL(`../../tools/lieux/${n}/fiche.json`, import.meta.url), 'utf8'));
async function paquet(n, annexe) {
  const p = fiche(n).paquet, version = annexe ? p.annexes.find(a => a.voisin === annexe).version : p.version, nom = annexe ? `${n}-${annexe}` : n;
  const t = fs.readFileSync(new URL(`../public/zones/${nom}-v${version}.txt`, import.meta.url), 'utf8'); return lirePaquet(await decompresser(deBase64(t)), { nom, version }, t.length);
}
const M = await paquet('madeleine'), V = await paquet('vignon'), PORTE = 64.5, FRONT = 672.6, COUTURE = 48.5;
/** Triangles [x, y, hauteur, normale vers le haut] des maillages que `garde` retient, sans ce qui part quand `voisin` est montré (`voisin` nul : tout). */
function triangles(p, garde, voisin) {
  const r = [];
  for (const m of p.mailles) {
    if (m.modele || !garde(m)) continue;
    const P = m.att.position.a, I = m.idx, nb = I.length / 3, cache = new Uint8Array(nb); let fin = nb;
    for (const [cle, n] of [...(m.coupes ?? [])].reverse()) { if (voisin && cle.split('/')[0] === voisin) cache.fill(1, fin - n, fin); fin -= n; }
    for (let t = 0; t < nb; t++) if (!cache[t]) r.push([0, 1, 2].map(k => { const i = 3 * I[3 * t + k]; return [P[i], -P[i + 2], P[i + 1]]; }));
  }
  return r;
}
const murs = m => /-murs(-dos|-b|-dos-b)?$/.test(m.nom) && !/^(loin|repli)/.test(m.nom), sols = m => m.mat === 'z-sol' && !/^(loin|repli)/.test(m.nom);
/** Tranches de 3 m du front du fond (y 672,6) couvertes par un mur d'étage, de x 39 à 72. */
const tranches = T => { const r = new Array(11).fill(0); for (const t of T) if (t.every(q => Math.abs(q[1] - FRONT) < 0.4) && Math.max(...t.map(q => q[2])) > 6) { const a = Math.min(...t.map(q => q[0])), b = Math.max(...t.map(q => q[0])); r.forEach((_, i) => { if (a < 39 + 3 * i + 2.5 && b > 39 + 3 * i + 0.5) r[i]++; }); } return r; };
const couvre = (T, x, y) => T.some(t => { const s = t.map((q, i) => { const p = t[(i + 1) % 3]; return (p[0] - q[0]) * (y - q[1]) - (p[1] - q[1]) * (x - q[0]); }); return t.every(q => q[2] < 0.3) && Math.abs((t[1][0] - t[0][0]) * (t[2][1] - t[0][1]) - (t[2][0] - t[0][0]) * (t[1][1] - t[0][1])) > 1e-4 && (s.every(v => v >= -1e-6) || s.every(v => v <= 1e-6)); });

describe('T709 : la rue de Sèze sur la place de la Madeleine', () => {
  it('porte ouverte, un propriétaire par tranche du front nord : la place jusqu\'à la couture, vignon ensuite ; porte fermée, la place seule le ferme', () => {
    const m = tranches(triangles(M, murs, 'vignon')), v = tranches(triangles(V, murs, 'madeleine')), ferme = tranches(triangles(M, murs, null));
    ferme.forEach((n, i) => {
      expect(n, `fermé, x ${39 + 3 * i}`).toBeGreaterThan(0);
      if (39 + 3 * i + 3 <= COUTURE) { expect(m[i], `place, x ${39 + 3 * i}`).toBeGreaterThan(0); expect(v[i], `vignon, x ${39 + 3 * i}`).toBe(0); }
      else if (39 + 3 * i >= COUTURE) { expect(v[i], `vignon, x ${39 + 3 * i}`).toBeGreaterThan(0); expect(m[i], `place, x ${39 + 3 * i}`).toBe(0); }
    });
  });
  it('le sol couvre la bouche d\'un bord à l\'autre, porte fermée (la place) et ouverte (les deux, coupés au plan de la porte)', () => {
    const ferme = triangles(M, sols, null), m = triangles(M, sols, 'vignon'), v = triangles(V, sols, 'madeleine'), trous = [];
    for (let x = 50.25; x < 78; x += 1) for (let y = 663; y < 672.4; y += 0.75) {
      if (!couvre(ferme, x, y)) trous.push(`fermé ${x} ${y}`);
      if (!couvre(x < PORTE ? m : v, x, y)) trous.push(`ouvert ${x} ${y}`);
    }
    expect(trous).toEqual([]);
    expect(couvre(m, 70, 667.5)).toBe(false); expect(couvre(v, 60, 667.5)).toBe(false);
  });
  it('bouche libre : ni solide sur la chaussée, ni trottoir où garer en travers ; témoin : la place garde ses trottoirs plus au sud', () => {
    const pris = [...M.sim.solides, ...V.sim.solides].filter(s => s.x > 44 && s.x < 76 && s.y > 666 && s.y < 669);
    expect(pris).toEqual([]);
    const T = M.sim.trottoirs.map(q => [Math.min(...q.map(c => c[0])), Math.max(...q.map(c => c[0])), Math.min(...q.map(c => c[1])), Math.max(...q.map(c => c[1]))]);
    expect(T.filter(([a, b, c, d]) => b > 46 && a < 66 && d > 649 && c < 672)).toEqual([]);
    expect(T.some(([a, b, , d]) => a > 58 && b < 65 && d > 640)).toBe(true);
  });
  it('la vue lointaine de la place, vue de la rue, tient dans le budget des annexes et montre l\'église et le front', async () => {
    const L = await paquet('vignon', 'madeleine'), noms = L.mailles.map(m => m.nom), n = L.mailles.reduce((s, m) => s + m.idx.length / 3, 0);
    for (const k of ['sol', 'volumes', 'mur-dos', 'eglise-dos', 'feuilles']) expect(noms).toContain(`loin-madeleine-${k}`);
    expect(n).toBeLessThan(2600);
    // rien du bout fermé de la place : aucune pièce de sa rue de Sèze au-delà de la porte
    expect(triangles(L, m => m.nom.startsWith('loin-') && !m.nom.endsWith('-sol'), null).filter(t => t.every(q => q[0] > PORTE + 0.3))).toEqual([]);
  });
  it('masque de la rue Tronchet : du coin nord-est, aucune ligne de vue n\'atteint son ouverture, et du reste de la place elle est dessinée', () => {
    // la rue s'ouvre en y 662 de x -14,3 à 14,2 ; la maison en avancée va de x 14,2 à 38,7, de y 662 à 672,6
    const c = fiche('tronchet').catalogue, [[x0, y0, x1, y1]] = c.masque;
    expect(y0).toBeGreaterThan(662); expect(y1).toBeLessThan(674); expect(x0).toBeGreaterThan(38.7); expect(x1).toBeLessThan(73.4);
    expect(masquee(c, 60, 667)).toBe(true); for (const [x, y] of [[60, 655], [30, 655], [0, 650], [0, 700], [76, 690], [100, 667]]) expect(masquee(c, x, y), `${x} ${y}`).toBe(false);
  });
  it('potelets : aux passages, aux coins et aux bouts seulement ; la file devant les façades de la rue de Sèze est partie', () => {
    const i = V.inst.find(q => q.nom === 'i-potelet'), l = []; for (let k = 0; k < i.poses.length; k += 5) l.push([i.poses[k], -i.poses[k + 2]]);
    expect(l.length).toBeLessThan(50);
    expect(l.filter(([x, y]) => x > 92 && x < 122 && y > 660 && y < 675)).toEqual([]);
  });
});
