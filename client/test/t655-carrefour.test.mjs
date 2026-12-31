// T655, étape 2 : le carrefour Magenta / Dunkerque de `maubeuge3` porte ce que sa fiche décrit. Chaque fosse plantée et chaque poteau de
// refuge de la fiche a son solide dans le paquet, à sa place ; la fiche garde la peinture, les refuges et l'usure du carrefour.
// Échoue si une pièce est retirée de la fiche ou si le paquet n'est pas rebâti (le paquet v1 n'a aucune de ces pièces).
import fs from 'node:fs';
import zlib from 'node:zlib';
import { describe, expect, it } from 'vitest';

const lire = f => fs.readFileSync(new URL(f, import.meta.url), 'utf8');
const fiche = JSON.parse(lire('../../tools/lieux/maubeuge3/fiche.json')), style = fiche.paquet.style;
const [OX, OY] = style.repere, CAP = (style.repere[2] - 90) * Math.PI / 180, c = Math.cos(CAP), s = Math.sin(CAP);
const jeu = (x, y) => [OX + x * c - y * s, OY + x * s + y * c];
const piece = g => style.pieces.find(p => p.genre === g);

/** Le JSON du paquet : texte en base 64 d'un en-tête puis d'un flux zlib, qui commence par le JSON. */
function paquet() {
  const brut = Buffer.from(lire(`../public/zones/maubeuge3-v${fiche.paquet.version}.txt`), 'base64');
  for (let k = 0; k < 16; k++) {
    let clair;
    try { clair = zlib.inflateSync(brut.subarray(k)); } catch { continue; }
    const a = clair.indexOf(0x7b);
    let n = 0, chaine = false;
    for (let i = a; i < clair.length; i++) {
      const o = clair[i];
      if (chaine) { if (o === 0x5c) i++; else if (o === 0x22) chaine = false; continue; }
      if (o === 0x22) chaine = true;
      else if (o === 0x7b) n++;
      else if (o === 0x7d && --n === 0) return JSON.parse(clair.subarray(a, i + 1).toString('utf8'));
    }
  }
  throw new Error('paquet illisible');
}
const solides = paquet().sim.solides;
const pose = (tag, x, y) => solides.some(q => { const v = Object.values(q); return v.includes(tag) && Math.hypot(v[0] - x, v[1] - y) < 0.06; });

describe('T655 : carrefour de maubeuge3', () => {
  it('chaque fosse plantée de la fiche est un solide du paquet', () => {
    const L = piece('fosses').liste;
    expect(L.length).toBe(4);
    for (const [x, y] of L) expect(pose('zone-jardiniere', ...jeu(x, y)), `fosse ${x} ; ${y}`).toBe(true);
  });
  it('chaque refuge a ses deux bouts marqués, un poteau ou un feu (B1081)', () => {
    const P = piece('balises').liste.map(([x, y]) => [x, y, 'zone-potelet']), F = piece('feux').liste.map(([x, y]) => [x, y, 'zone-feu']);
    for (const [x, y, tag] of [...P, ...F]) expect(pose(tag, ...jeu(x, y)), `${tag} ${x} ; ${y}`).toBe(true);
    const bouts = style.carrefour.refuges.map(([cx, cy, r]) => [...P, ...F].filter(([x, y]) => { const d = Math.hypot(x - cx, y - cy); return d > 2.5 && d < r; }).length);
    expect(bouts).toEqual([2, 2, 2]);
  });
  it('la fiche garde la peinture, la traversée verte et l’usure du carrefour', () => {
    expect(style.carrefour.lignes.length).toBe(26);
    expect(style.carrefour.pistes.length).toBe(5);
    expect(style.carrefour.usure.files.length).toBe(6);
    expect(fiche.paquet.constructeur).toBe('magenta');
  });

  it('étape 3 : les arceaux à vélos de la fiche et les lampadaires à crosse du boulevard ont leur solide', () => {
    const arceaux = piece('arceaux').liste.flatMap(([x, y, n, pas, enY]) => Array.from({ length: n }, (_, i) => (enY ? [x + pas * i, y] : [x, y + pas * i])));
    expect(arceaux.length).toBeGreaterThanOrEqual(4);
    for (const [x, y] of arceaux) expect(pose('zone-potelet', ...jeu(x, y)), `arceau (${x}, ${y})`).toBe(true);
    // un mât se pose seul au bord du trottoir et peut être refusé (arbre, feu) : la moitié au moins de la liste, aucun dans le paquet v2
    const crosses = solides.filter(q => { const v = Object.values(q); return v.includes('zone-reverbere') && v.includes(7.8); });
    expect(crosses.length).toBeGreaterThanOrEqual(Math.ceil(piece('crosses').liste.length / 2));
  });

  it('étape 3 : flèches et vélos peints décrits, et un gain d’enrobé qui laisse lire la peinture blanche', () => {
    const q = style.carrefour;
    expect(q.fleches.length).toBeGreaterThanOrEqual(4); expect(q.velos.length).toBeGreaterThanOrEqual(2);
    // mesuré sur capture : à 1,42 la chaussée au soleil passait de (109, 98, 96) à (199, 187, 160), passages et vélos peints effacés
    for (const g of q.enrobe.gain) { expect(g).toBeGreaterThanOrEqual(1); expect(g).toBeLessThanOrEqual(1.1); }
  });
});
