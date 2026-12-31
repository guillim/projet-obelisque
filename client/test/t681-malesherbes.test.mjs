// T681 : dernière passe du boulevard Malesherbes (docs/lieux/malesherbes.md, « T681 »). Sur le vrai paquet :
// l'hôtel Sédille a ses baies en creux et ses encadrements en relief (son mur était un seul pan, ses fenêtres des plaques à 8 mm) ;
// les glaces de l'immeuble de verre sont sombres devant ses nez de plancher blancs et s'éclaircissent vers le haut ; son hall est meublé ;
// dans les rues de côté, plus de maison à arcades de 14 m ou plus (rangees.json, écrit par le constructeur).
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { charger } from './lieu/monde.mjs';

const lire = f => JSON.parse(fs.readFileSync(new URL(`../../tools/lieux/malesherbes/${f}`, import.meta.url), 'utf8'));
const fiche = lire('fiche.json').paquet.style;
const [ox, oy, cap] = fiche.repere, a = (cap - 90) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
/** Mètres du jeu -> repère de la rue (x en travers, y le long). */
const rue = (x, y) => [(x - ox) * c + (y - oy) * s, (y - oy) * c - (x - ox) * s];
const volume = genre => fiche.volumes.find(v => v.genre === genre);

/** Faces du maillage `garde` parallèles au front (leurs trois sommets à la même distance de l'axe, à 1 cm près) sur la parcelle :
 *  [{ d : distance à l'axe, y, z : milieu, l, h : étendue, aire, lum : luminance moyenne de ses sommets }]. */
function faces(paquet, garde, [g, y0, y1]) {
  const r = [];
  for (const m of paquet.mailles) {
    if (!garde(m)) continue;
    const p = m.att.position.a, k = m.att.color?.a;
    for (let i = 0; i < m.idx.length; i += 3) {
      const J = [0, 1, 2].map(n => m.idx[i + n]), S = J.map(j => [...rue(p[3 * j], -p[3 * j + 2]), p[3 * j + 1]]);
      const d = S.map(q => g * q[0]), y = S.map(q => q[1]), z = S.map(q => q[2]);
      if (Math.max(...d) - Math.min(...d) > 0.01 || d[0] < 10 || d[0] > 30 || Math.min(...y) < y0 - 0.05 || Math.max(...y) > y1 + 0.05) continue;
      const u = [S[1][1] - S[0][1], S[1][2] - S[0][2]], v = [S[2][1] - S[0][1], S[2][2] - S[0][2]];
      const lum = k ? J.reduce((t, j) => t + 0.2126 * k[3 * j] + 0.7152 * k[3 * j + 1] + 0.0722 * k[3 * j + 2], 0) / 3 : 0;
      r.push({ d: d[0], y: (Math.min(...y) + Math.max(...y)) / 2, z: (Math.min(...z) + Math.max(...z)) / 2, l: Math.max(...y) - Math.min(...y), h: Math.max(...z) - Math.min(...z), aire: Math.abs(u[0] * v[1] - u[1] * v[0]) / 2, lum });
    }
  }
  return r;
}
/** Le plan du mur : la distance à l'axe (au millimètre) qui porte le plus de surface. */
function plan(F) { const A = new Map(); for (const f of F) { const q = Math.round(f.d * 1000); A.set(q, (A.get(q) ?? 0) + f.aire); } return [...A].sort((u, v) => v[1] - u[1])[0][0] / 1000; }
const pierre = m => /^malesherbes-pierre/.test(m.nom), mobilier = m => /^malesherbes-mobilier/.test(m.nom);
const somme = (F, f = q => q.aire) => F.reduce((t, q) => t + f(q), 0);

describe('T681 : boulevard Malesherbes, dernière passe', () => {
  it('hôtel Sédille : dix-neuf baies en creux de 0,3 à 0,45 m, encadrements en relief, plus de mur d\'un seul pan', async () => {
    const { paquet } = await charger('malesherbes'), P = volume('sedille').parcelle, F = faces(paquet, pierre, P), mur = plan(F);
    // le mur lui-même : percé, donc aucune face plus haute que 5 m (celui de T674 était un rectangle de 14,6 m)
    expect(Math.max(...F.filter(f => Math.abs(f.d - mur) < 0.003).map(f => f.h))).toBeLessThan(5);
    // les glaces : derrière le mur (le front regarde l'axe : plus loin de lui), une par baie, larges d'un mètre au moins
    const creux = F.filter(f => f.d - mur > 0.28 && f.d - mur < 0.47 && f.l > 1.0), baies = new Set(creux.map(f => `${Math.round(f.y * 2)}/${Math.round(f.z / 3.3)}`));
    expect(baies.size).toBeGreaterThanOrEqual(19);
    expect(somme(creux)).toBeGreaterThan(19 * 1.1);
    // rien de vitré n'est resté à plat : aucune plaque de 5 à 20 mm devant le mur (T674 y posait ses fenêtres, à 8 mm)
    expect(F.filter(f => f.d - mur < -0.005 && f.d - mur > -0.02 && f.l > 0.9 && f.h > 0.9).length).toBe(0);
    // encadrements : des faces de 7 à 12 cm devant le mur, autour de chaque baie
    expect(F.filter(f => mur - f.d > 0.065 && mur - f.d < 0.125).length).toBeGreaterThanOrEqual(19 * 3 * 2);
    // balcon : une dalle à plus de 0,7 m devant le mur, entre 8 et 8,5 m
    expect(F.some(f => mur - f.d > 0.7 && f.z > 8 && f.z < 8.5 && f.l > 8)).toBe(true);
  });

  it('immeuble de verre : glaces sombres devant leurs nez de plancher blancs, plus claires en haut qu\'en bas ; hall meublé', async () => {
    const { paquet } = await charger('malesherbes'), V = volume('verre'), P = V.parcelle, F = faces(paquet, pierre, P), mur = plan(F);
    const large = (P[2] - P[1] - 1.4) / V.travees, rang = (V.haut - V.rdc) / V.rangs;
    // les glaces : sur le plan du mur, de la largeur d'une travée ; témoin de la même scène : les nez de plancher blancs, longs de tout le front
    const glaces = F.filter(f => Math.abs(f.d - mur) < 0.006 && f.z > V.rdc + 0.26 && f.z < V.haut && Math.abs(f.l - large) < 0.05);
    const blancs = F.filter(f => f.z > V.rdc && f.z < V.haut && f.l > 0.8 * (P[2] - P[1]) && f.h < 0.4);
    expect(glaces.length).toBeGreaterThanOrEqual(V.travees * V.rangs * 2 * 4);
    expect(blancs.length).toBeGreaterThanOrEqual(V.rangs);
    const lum = G => somme(G, q => q.lum * q.aire) / somme(G), blanc = lum(blancs);
    // mesuré sur le paquet v7 (T674, cyan vif) : 0,34 du blanc en moyenne, 0,61 au plus ; sur le v8 : 0,18 et 0,32. Seuils à mi-chemin
    expect(lum(glaces) / blanc).toBeLessThan(0.26);
    for (const f of glaces) expect(f.lum / blanc).toBeLessThan(0.46);
    // le reflet monte : le rang du haut est plus clair que celui du bas, et dans chaque glace la bande du haut plus claire que celle du bas
    const duRang = k => glaces.filter(f => Math.floor((f.z - V.rdc) / rang) === k);
    expect(lum(duRang(V.rangs - 1))).toBeGreaterThan(1.25 * lum(duRang(0)));
    const bande = (k, j) => duRang(k).filter(f => Math.floor(((f.z - V.rdc) % rang - 0.26) / ((rang - 0.26) / 4)) === j);
    for (let k = 0; k < V.rangs; k++) expect(lum(bande(k, 3)), `rang ${k}`).toBeGreaterThan(1.1 * lum(bande(k, 0)));
    // le hall : des meubles entre la glace et le mur du fond (ni l'un ni l'autre : de 0,45 à 3,05 m derrière le front), sous 5 m
    const H = faces(paquet, mobilier, P).filter(f => f.d - mur > 0.45 && f.d - mur < 3.05 && f.z < 5);
    // mesuré : 2 faces sur le paquet v7 (la banque d'accueil), 46 sur le v8
    expect(H.length).toBeGreaterThanOrEqual(30);
  });

  it('rues de côté : plus de maison à arcades (dessin 0 de l\'atlas) de 14 m ou plus', () => {
    const R = lire('rangees.json').rangees, n = [];
    let vues = 0;
    for (const [x0, y0, x1, y1, nx, ny, , M] of R) {
      if (!M?.length) continue;
      const A = rue(x0, y0), B = rue(x1, y1), vers = nx * c + ny * s;
      // les fronts qui regardent l'axe portent les commerces de la fiche ; les abords de la place de la Madeleine (y < 30) sont dessinés comme elle
      if (Math.abs(vers) > 0.9 && Math.min(Math.abs(A[0]), Math.abs(B[0])) < 32 && vers * (A[0] + B[0]) < 0) continue;
      if (Math.min(Math.abs(A[0]), Math.abs(B[0])) > 45 || (A[1] + B[1]) / 2 < 30 || Math.max(A[1], B[1]) > 482) continue;
      vues++;
      for (const [u, v, , d] of M) if (d === 0 && v - u >= 14) n.push([Math.round(A[0]), Math.round(A[1]), Math.round(v - u)]);
    }
    expect(vues).toBeGreaterThan(20);
    expect(n).toEqual([]);
  });

  it('une enseigne ne se dit qu\'une fois : aucune devanture de plus de 15 m au nom court', () => {
    // boutiques.py écrit le nom deux fois sur un front de plus de 15 m (`2 if L > 15`) ; boutiques_boulevard.py ne le retient qu'une fois si le nom est long
    const longs = fiche.commerces.filter(q => q.length === 4 && q[2] - q[1] > 14.6).map(q => q[3]);
    expect(longs.sort()).toEqual(['m-faucheval', 'm-pinson']);
  });
});
