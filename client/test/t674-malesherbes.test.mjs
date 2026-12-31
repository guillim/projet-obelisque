// T674 : les trois immeubles du boulevard Malesherbes dessinés sur leur propre parcelle (docs/lieux/malesherbes.md). Sur le vrai paquet :
// derrière l'immeuble de verre et l'hôtel Sédille il n'y a plus de façade haussmannienne (ses fenêtres et ses balcons passaient au travers),
// la banque garde ses étages de l'atlas mais plus rien de l'atlas sous son soubassement moderne.
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { charger } from './lieu/monde.mjs';

const fiche = JSON.parse(fs.readFileSync(new URL('../../tools/lieux/malesherbes/fiche.json', import.meta.url), 'utf8')).paquet.style;
const [ox, oy, cap] = fiche.repere, a = (cap - 90) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
/** Mètres du jeu -> repère de la rue (x en travers, y le long). */
const rue = (x, y) => [(x - ox) * c + (y - oy) * s, (y - oy) * c - (x - ox) * s];
const parcelle = genre => fiche.volumes.find(v => v.genre === genre).parcelle;

/** Triangles des maillages retenus posés sur le front du côté `g` (leurs trois sommets de 14 à 20,5 m de l'axe) qui recouvrent de plus de 0,5 m, en long et en haut, le rectangle
 *  de y0 à y1 (0,5 m en deçà des bouts) et de z0 à z1. Un étage de l'atlas est un seul rectangle par maison : on compte ce qui recouvre, pas ce qui tient dedans. */
function triangles(paquet, garde, [g, y0, y1], z0, z1) {
  let n = 0;
  for (const m of paquet.mailles) {
    if (!garde(m)) continue;
    const p = m.att.position.a;
    for (let i = 0; i < m.idx.length; i += 3) {
      const S = [0, 1, 2].map(k => { const j = m.idx[i + k]; return [...rue(p[3 * j], -p[3 * j + 2]), p[3 * j + 1]]; });
      if (S.some(([x]) => g * x < 14 || g * x > 20.5)) continue;
      const y = S.map(q => q[1]), z = S.map(q => q[2]);
      if (Math.min(y1 - 0.5, Math.max(...y)) - Math.max(y0 + 0.5, Math.min(...y)) > 0.5 && Math.min(z1, Math.max(...z)) - Math.max(z0, Math.min(...z)) > 0.5) n++;
    }
  }
  return n;
}
const atlas = m => /^malesherbes-murs/.test(m.nom), pierre = m => /^malesherbes-pierre/.test(m.nom);

describe('T674 : immeubles modernes du boulevard Malesherbes', () => {
  it('le relevé de la fiche dit trois parcelles, du bon côté', () => {
    expect(fiche.volumes.map(v => v.genre).sort()).toEqual(['banque', 'sedille', 'verre']);
    expect(parcelle('verre')[0]).toBe(-1); expect(parcelle('banque')[0]).toBe(-1); expect(parcelle('sedille')[0]).toBe(1);
  });

  it('immeuble de verre et hôtel Sédille : aucune façade de l\'atlas derrière eux, leur dessin dans le relief', async () => {
    const { paquet } = await charger('malesherbes');
    for (const genre of ['verre', 'sedille']) {
      const [g, y0, y1] = parcelle(genre), large = y1 - y0;
      // témoin : la même longueur de front haussmannien juste après la parcelle porte des étages de l'atlas
      const temoin = [g, g < 0 ? y1 : y0 - large, g < 0 ? y1 + large : y0];
      expect(triangles(paquet, atlas, temoin, 7, 40), `témoin ${genre}`).toBeGreaterThan(4);
      expect(triangles(paquet, atlas, [g, y0, y1], 0, 40), genre).toBe(0);
    }
    // l'hôtel Sédille : son dessin est dans le relief, là où le relief haussmannien du témoin n'a rien d'aussi dense (T681 : mur percé, baies en creux ; t681-malesherbes.test.mjs)
    const S = parcelle('sedille');
    expect(triangles(paquet, pierre, S, 0, 14.6)).toBeGreaterThan(2 * triangles(paquet, pierre, [S[0], S[1] - (S[2] - S[1]), S[1]], 0, 14.6));
    // les rangs de glaces : au moins deux faces par glace au-dessus du hall
    const v = fiche.volumes.find(q => q.genre === 'verre');
    expect(triangles(paquet, pierre, v.parcelle, v.rdc, v.haut)).toBeGreaterThanOrEqual(v.travees * v.rangs * 4);
  });

  it('banque : étages de l\'atlas gardés au-dessus de 6,1 m, soubassement dessiné à part', async () => {
    const { paquet } = await charger('malesherbes'), p = parcelle('banque');
    expect(triangles(paquet, atlas, p, 7, 40)).toBeGreaterThan(4);
    expect(triangles(paquet, atlas, p, 0, 5.9)).toBe(0);
    // le soubassement : plus du double du relief qu'un front haussmannien de même longueur porte sous 6,2 m (témoin : le front d'après)
    const temoin = triangles(paquet, pierre, [p[0], p[2], p[2] + (p[2] - p[1])], 0, 6.2), ici = triangles(paquet, pierre, p, 0, 6.2);
    expect(ici).toBeGreaterThan(30); expect(ici).toBeGreaterThan(2 * temoin);
  });
});
