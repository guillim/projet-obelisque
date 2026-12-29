// T715 : aucun mur d'un voisin (murs, dos, repli, loin) debout dans l'aire d'un lieu ouvert, pour chaque paire du catalogue.
// Ce mur n'a pas de solide chez le lieu ouvert : il cache la rue, et on passe au travers.
import { describe, expect, it } from 'vitest';
import { ZONES } from '@shared/zones';
import { HORS_JEU } from './lieu/index.mjs';
import { mursDansLaRue, mursDe } from './lieu/murs-voisins.mjs';

const ENTRE = l => `ne se touchent pas, le mur part quand ${l}, entre les deux, est montré`;
/** Cas trouvés le 28 déc. et pas corrigés par T715 (autres lieux) : [points au plus, raison]. */
const CONNUS = {
  // voisins directs : à corriger, un lieu à la fois
  'opera > garnier': [221, 'à corriger : loin-fayette-volumes dans la rue'], 'opera > fayette': [18, 'à corriger : murs de l\'angle, trois mètres'],
  'fayette > garnier': [319, 'à corriger : murs de fayette au bord de la place Diaghilev (161 avant B961 : mêmes murs, mêmes places ; les baies posées à 3 cm devant se comptent une seconde fois)'], 'louvre > galerie': [245, 'à corriger : mur de fond du guichet (244 avant B1066 : la voûte va 0,5 m plus loin, jusqu\'à l\'arche du quai)'],
  'pepiniere > malesherbes': [127, 'à corriger : murs au croisement'], 'haussmann > havre': [24, 'loin-augustin-mur, vu du boulevard à 611 pixels au plus : gardé'],
  'havre > augustin': [206, 'fond de la rue vu de havre à environ 1 000 pixels : gardé'], 'augustin > havre': [728, 'à corriger : murs d\'augustin rue de la Pépinière'],
  // `paix` est fermé (`horsJeu`) : la façade qui ferme la rue derrière sa porte doit rester debout jusqu'au raccord (B1085), qui l'ôtera
  'vendome > paix': [93, 'à ôter au raccord (B1085) : la façade qui ferme la rue de la Paix'], 'rivoli > paix': [197, 'à ôter au raccord (B1085) : la copie lointaine de cette façade, 93, et son sol, 104'],
  // `capucines` est fermé (`horsJeu`), même cas que `paix` : `garnier`, ouvert, garde le pan qui ferme le boulevard jusqu'au raccord (B1216)
  'garnier > capucines': [164, 'à ôter au raccord (B1216) : la façade de `garnier` qui ferme le boulevard des Capucines (159 avant T828 : même mur, dont un potelet de capucines, déplacé depuis, cachait 6 points)'],
  // lieux qui ne se touchent pas
  'vignon > haussmann': [118, ENTRE('tronchet')], 'royale > malesherbes': [1634, ENTRE('madeleine')], 'madeleine > haussmann': [2, ENTRE('tronchet')], 'tronchet > malesherbes': [291, ENTRE('madeleine')],
  'haussmann > garnier': [582, ENTRE('opera')], 'haussmann > fayette': [137, ENTRE('opera')], 'havre > clichy': [40, ENTRE('amsterdam')],
  'carrousel > galerie': [488, ENTRE('louvre')], 'carrousel > carree': [4, ENTRE('louvre')], 'rivoli > carrousel': [1592, ENTRE('rohan')], 'rohan > tuileries': [2504, ENTRE('rivoli')], 'rohan > galerie': [122, ENTRE('louvre')],
  'garnier > fayette': [208, ENTRE('opera')], 'vendome > tuileries': [278, ENTRE('rivoli')], 'pepiniere > haussmann': [167, ENTRE('augustin')],
  'havre > mathurins': [132, ENTRE('pepiniere')], 'pepiniere > mathurins': [44, ENTRE('augustin')], 'vignon > mathurins': [32, ENTRE('tronchet')], 'mathurins > vignon': [31, ENTRE('tronchet')]
};

const LIEUX = await Promise.all([...ZONES, ...HORS_JEU].map(mursDe)), lieu = n => LIEUX.find(l => l.cat.nom === n);
const compter = r => Object.values(r).reduce((s, e) => s + e.points, 0), trouves = {};
for (const A of LIEUX) for (const V of LIEUX) if (A !== V) { const r = mursDansLaRue(A, V); if (compter(r)) trouves[`${A.cat.nom} > ${V.cat.nom}`] = r; }

describe('murs d\'un voisin dans la rue d\'un lieu ouvert (T715)', () => {
  it('aucune paire du catalogue, aux cas connus près, qui ne grandissent pas', () => {
    const faux = Object.entries(trouves).filter(([k, r]) => compter(r) > (CONNUS[k]?.[0] ?? 0)).map(([k, r]) => `${k} : ${JSON.stringify(r)}`);
    expect(faux).toEqual([]);
  });
  it('un cas connu qui a disparu quitte la liste', () => { expect(Object.keys(CONNUS).filter(k => !trouves[k])).toEqual([]); });
  it('témoins : un pan en travers de la rue des Mathurins se voit, un pan dans une façade ou ôté par le lieu ouvert, non', () => {
    const V = lieu('vignon'), pan = (nom, ...s) => mursDansLaRue({ cat: { nom: 'essai' }, solides: [], murs: [{ nom, voisin: '', s }] }, V);
    expect(compter(pan('murs-dos', 31, 961.5, 64, 970))).toBeGreaterThan(100);
    expect(pan('murs-dos', 31, 971, 64, 984)).toEqual({});
    const H = lieu('haussmann'), repli = { ...V, cat: { ...V.cat, remplace: [] } };
    expect(Object.keys(mursDansLaRue(H, repli))).toEqual(['repli-murs']); expect(Object.keys(mursDansLaRue(lieu('havre'), repli))).toEqual(['repli-mur']);
    expect(mursDansLaRue(H, V)).toEqual({});
  });
});
