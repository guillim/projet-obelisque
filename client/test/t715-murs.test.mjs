// T715 : aucun mur d'un voisin (murs, dos, repli, loin) debout dans l'aire d'un lieu ouvert, pour chaque paire du catalogue.
// Ce mur n'a pas de solide chez le lieu ouvert : il cache la rue, et on passe au travers.
import { describe, expect, it } from 'vitest';
import { ZONES } from '@shared/zones';
import { HORS_JEU } from './lieu/index.mjs';
import { carrefoursEntre, mursDansLaRue, mursDe, resteAvec } from './lieu/murs-voisins.mjs';

/** T1101 : deux raisons vérifiées plus bas. Jamais dessinés ensemble (ni porte, ni carrefour commun) ; ou seulement par un carrefour qui ôte le mur. */
const JAMAIS = 'jamais dessinés ensemble, mon joueur dans le second';
const ENTRE = l => `dessinés ensemble au seul carrefour ${l}, qui ôte alors le mur`;
/** Cas trouvés le 28 déc. et pas corrigés par T715 (autres lieux) : [points au plus, raison]. */
const CONNUS = {
  // voisins directs, gardés
  'haussmann > havre': [24, 'loin-augustin-mur, vu du boulevard à 611 pixels au plus : gardé'],
  // T1312 : 206 → 209, mêmes murs ; deux bornes d'`augustin` déplacées de 0,4 m au rebâti ne les cachent plus au sondage
  'havre > augustin': [209, 'fond de la rue vu de havre à environ 1 000 pixels : gardé'],
  // `paix` est fermé (`horsJeu`) : la façade qui ferme la rue derrière sa porte doit rester debout jusqu'au raccord (B1085), qui l'ôtera
  'vendome > paix': [93, 'à ôter au raccord (B1085) : la façade qui ferme la rue de la Paix'], 'rivoli > paix': [197, 'à ôter au raccord (B1085) : la copie lointaine de cette façade, 93, et son sol, 104'],
  // jamais à l'image là où l'on marche
  'fayette > garnier': [319, JAMAIS], 'pepiniere > malesherbes': [127, JAMAIS], 'madeleine > haussmann': [2, JAMAIS], 'haussmann > garnier': [582, JAMAIS], 'haussmann > fayette': [137, JAMAIS], 'havre > clichy': [40, JAMAIS],
  'carrousel > galerie': [244, JAMAIS], 'carrousel > carree': [4, JAMAIS], 'rivoli > carrousel': [1592, JAMAIS], 'rohan > tuileries': [2504, JAMAIS], 'rohan > galerie': [122, JAMAIS], 'garnier > fayette': [208, JAMAIS],
  'vendome > tuileries': [278, JAMAIS], 'havre > mathurins': [132, JAMAIS],
  'augustin > havre': [541, ENTRE('pepiniere')], 'vignon > haussmann': [118, ENTRE('tronchet')], 'royale > malesherbes': [1634, ENTRE('madeleine')], 'tronchet > malesherbes': [291, ENTRE('madeleine')],
  'pepiniere > haussmann': [167, ENTRE('augustin')], 'pepiniere > mathurins': [44, ENTRE('augustin')], 'vignon > mathurins': [32, ENTRE('tronchet')], 'mathurins > vignon': [31, ENTRE('tronchet')],
  'ternes > etoile': [291, JAMAIS]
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
  it('les raisons tiennent : jamais ensemble, ou un carrefour qui ôte tout', () => {
    for (const [k, [, raison]] of Object.entries(CONNUS)) {
      const [a, v] = k.split(' > ');
      if (raison === JAMAIS) expect(carrefoursEntre(a, v), k).toEqual([]);
      const h = carrefoursEntre(a, v)?.[0];
      if (raison.startsWith('dessinés ensemble')) { expect(raison, k).toBe(ENTRE(h)); expect(resteAvec(lieu(a), lieu(v), lieu(h)), k).toEqual({}); }
    }
    // témoins : voisins directs, et un mur que le carrefour n'ôte pas
    expect(carrefoursEntre('augustin', 'pepiniere')).toBe(null); expect(carrefoursEntre('havre', 'augustin')).toEqual(['pepiniere']);
    expect(resteAvec(lieu('havre'), lieu('augustin'), lieu('pepiniere'))).not.toEqual({});
  });
  it('T1101 : les murs rendus au voisin montré reviennent sans la règle du catalogue', async () => {
    for (const [a, v, n] of [['louvre', 'galerie', 244], ['augustin', 'havre', 187]]) {
      const cat = ZONES.find(z => z.nom === a), nu = await mursDe({ ...cat, rendus: [] });
      expect(compter(mursDansLaRue(lieu(a), lieu(v))), a).toBe(CONNUS[`${a} > ${v}`]?.[0] ?? 0);
      expect(compter(mursDansLaRue(nu, lieu(v))) - compter(mursDansLaRue(lieu(a), lieu(v))), a).toBe(n);
    }
  });
  it('témoins : un pan en travers de la rue des Mathurins se voit, un pan dans une façade ou ôté par le lieu ouvert, non', () => {
    const V = lieu('vignon'), pan = (nom, ...s) => mursDansLaRue({ cat: { nom: 'essai' }, solides: [], murs: [{ nom, voisin: '', s }] }, V);
    expect(compter(pan('murs-dos', 31, 961.5, 64, 970))).toBeGreaterThan(100);
    expect(pan('murs-dos', 31, 971, 64, 984)).toEqual({});
    const H = lieu('haussmann'), repli = { ...V, cat: { ...V.cat, remplace: [] } };
    expect(Object.keys(mursDansLaRue(H, repli))).toEqual(['repli-murs']); expect(Object.keys(mursDansLaRue(lieu('havre'), repli))).toEqual(['repli-mur']);
    expect(mursDansLaRue(H, V)).toEqual({});
  });
});
