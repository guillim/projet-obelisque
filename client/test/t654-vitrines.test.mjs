// B980 : les vitrines de `maubeuge2` montrent le métier du relevé (`docs/lieux/commerces.md`, « Maubeuge sud ») et non plus celui d'un voisin
// (un fleuriste garni comme un bazar, un vendeur de motos comme un marchand de meubles) ; les métiers neufs existent dans `pieces_vitrine.py` ;
// deux maisons qui se touchent n'ont jamais le même dessin, d'un front au suivant aussi (`voisines_distinctes` : "fronts") ; « à » s'écrit en
// bas de casse. Sur la fiche, le paquet v3 et les outils d'avant, les cinq cas échouent (27 déc.).
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MARQUE } from './lieu/marques.mjs';

const lire = f => fs.readFileSync(new URL(f, import.meta.url), 'utf8');
const fiche = JSON.parse(lire('../../tools/lieux/maubeuge2/fiche.json')), style = fiche.paquet.style, B = style.boutiques ?? {};
const PIECES = lire('../../tools/lieux/commun/pieces_vitrine.py') + lire('../../tools/lieux/commun/vitrines_vides.py');
const METIERS = new Set([...PIECES.slice(PIECES.indexOf('\nMETIERS = {'), PIECES.indexOf('\ndef rogner')).matchAll(/'([a-z-]+)': \(\(/g)].map(m => m[1]));
const bas = t => t.toLocaleLowerCase('fr').replace(/’/g, '\''), propre = t => t.replace(MARQUE, '').trim();
const SECTION = (() => { const md = lire('../../docs/lieux/commerces.md'), t = md.slice(md.indexOf('## Maubeuge sud')), k = t.indexOf('\n## ', 4); return k < 0 ? t : t.slice(0, k); })();
/** Nom du jeu → métier du relevé, pour les tableaux à quatre colonnes de la section (le métier en deuxième, le nom du jeu en dernier). */
const RELEVE = new Map(SECTION.split('\n').filter(l => l.startsWith('|')).map(l => l.split('|').slice(1, -1).map(t => t.trim())).filter(t => t.length === 4).map(t => [bas(propre(t[3])), bas(t[1])]));
/** Métier du relevé → métiers de `pieces_vitrine.METIERS` qui le montrent. */
const REGLES = [[/fleuriste/, ['fleurs']], [/primeur/, ['primeur']], [/supermarché|supérette|épicerie/, ['epicerie', 'primeur']], [/motos/, ['motos']], [/billard/, ['billard']], [/quincaillerie|plomberie|plombier/, ['outils']],
  [/serrur/, ['cles']], [/intérim/, ['emploi']], [/immobilier|assurance/, ['agence']], [/caviste/, ['cave']], [/laverie|pressing/, ['laverie']], [/animalerie/, ['animaux']], [/voyages/, ['voyages']]];
const NEUFS = ['fleurs', 'primeur', 'epicerie', 'cave', 'laverie', 'animaux', 'voyages', 'motos', 'agence', 'emploi', 'cles', 'outils', 'billard'];
// v3 rebâti dans cet arbre de travail (27 déc.) : 1 525 492 octets ; part de B980 : 60 000
// T1310 : la saleté des façades, 38 396 octets de la v14 à la v15, n'est pas prise sur la part des vitrines
const OCTETS_V3 = 1525492, PART = 60000, SALETE = 38396;

const [OX, OY] = style.repere, CAP = (style.repere[2] - 90) * Math.PI / 180, c = Math.cos(CAP), s = Math.sin(CAP);
const R = JSON.parse(lire('../../tools/lieux/maubeuge2/rangees.json')).rangees, RECENTS = (style.recents ?? []).map(([x, y]) => [OX + x * c - y * s, OY + x * s + y * c]);
/** La maison `k` de la rangée `r` est-elle l'immeuble récent (dessin à part, noté 0 dans `rangees.json`) ? Un de ses points est derrière ce mur. */
function recente(r, k) {
  const L = Math.hypot(r[2] - r[0], r[3] - r[1]), t = [(r[2] - r[0]) / L, (r[3] - r[1]) / L], [sa, sb] = r[7][k];
  return RECENTS.some(([x, y]) => { const u = (x - r[0]) * t[0] + (y - r[1]) * t[1], d = -((x - r[0]) * r[4] + (y - r[1]) * r[5]); return u > sa - 0.5 && u < sb + 0.5 && d > -1 && d < 40; });
}
/** Les maisons qui se touchent : [rangée, maison, rangée, maison], dans une rangée, puis au bout de deux rangées du même côté de la rue. */
function paires() {
  const P = [];
  R.forEach((r, i) => { for (let k = 1; k < r[7].length; k++) P.push([i, k - 1, i, k]); });
  for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) {
    const a = R[i], b = R[j];
    if (a[4] * b[4] + a[5] * b[5] <= 0.5) continue;
    for (const [pa, ka] of [[[a[0], a[1]], 0], [[a[2], a[3]], a[7].length - 1]]) for (const [pb, kb] of [[[b[0], b[1]], 0], [[b[2], b[3]], b[7].length - 1]]) if (Math.hypot(pa[0] - pb[0], pa[1] - pb[1]) < 1.0) P.push([i, ka, j, kb]);
  }
  return P;
}

describe('B980 : vitrines des métiers de quartier dans `maubeuge2`', () => {
  it('les métiers neufs sont dans `pieces_vitrine.METIERS`, et chaque métier, pièce ou fond que nomme la fiche existe', () => {
    for (const m of NEUFS) expect(METIERS.has(m), m).toBe(true);
    for (const [cle, q] of Object.entries(B)) {
      expect(METIERS.has(q.metier), `${cle} : ${q.metier}`).toBe(true);
      for (const n of [...(q.pieces ?? []), ...(q.vitrine ? [q.vitrine] : [])]) expect(PIECES.includes(`'${n}': `), `${cle} : ${n}`).toBe(true);
    }
  });

  it('chaque commerce dont le relevé dit le métier le montre en vitrine', () => {
    let n = 0;
    for (const [cle, q] of Object.entries(B)) {
      const metier = RELEVE.get(bas(q.nom ?? '')), regle = metier && REGLES.find(r => r[0].test(metier));
      if (!regle) continue;
      // une cave à manger garde ses tables : le tonneau ou le casier suffit
      n++; expect(regle[1].includes(q.metier) || (regle[1][0] === 'cave' && (q.pieces ?? []).some(p => p === 'tonneau' || p === 'casier')), `${cle} (${metier}) : ${q.metier}`).toBe(true);
    }
    expect(n).toBeGreaterThanOrEqual(15);
  });

  it('deux maisons qui se touchent n’ont jamais le même dessin, d’un front au suivant aussi', () => {
    const P = paires(), memes = P.filter(([i, a, j, b]) => !recente(R[i], a) && !recente(R[j], b) && R[i][7][a][3] === R[j][7][b][3]);
    expect(P.length).toBeGreaterThan(60);
    expect(P.filter(([i, , j]) => i !== j).length).toBeGreaterThan(10);
    expect(memes.map(([i, a, j, b]) => `rangées ${i} (${a}) et ${j} (${b})`)).toEqual([]);
    expect(style.voisines_distinctes).toBe('fronts');
  });

  it('« à » s’écrit en bas de casse sur une enseigne', () => {
    const t = lire('../../tools/lieux/commun/enseignes_rue.py'), accents = t.slice(t.indexOf('\nACCENTS = {'), t.indexOf('\ndef glyphe'));
    expect(accents).toContain('\'à\': (\'a\', -1)');
  });

  it('le paquet est monté de version et tient dans sa part (60 000 octets de plus que le v3)', () => {
    expect(fiche.paquet.version).toBeGreaterThanOrEqual(4);
    const octets = fs.statSync(new URL(`../public/zones/maubeuge2-v${fiche.paquet.version}.txt`, import.meta.url)).size;
    expect(octets).toBeLessThanOrEqual(OCTETS_V3 + PART + SALETE);
    expect(octets).not.toBe(OCTETS_V3);
  });
});
