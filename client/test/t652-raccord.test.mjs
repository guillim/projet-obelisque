// T652, étape 5 : aucune façade ne ferme la rue. Un lieu bouche par une façade les rues qui filent au bord de son cadre (`bouts`, brouillon.py) ; celle où
// l'on marche doit y échapper (`style.ouverts`) dans le paquet de chaque lieu, même passé sa porte : le lieu d'à côté est ouvert, le mur se
// traverserait. Rouge sur `opera` v5, `maubeuge3` v5 et `maubeuge4` v3 (un mur en travers à 40 m de la porte, dans chacun).
import { describe, expect, it } from 'vitest';
import { charger } from './lieu/index.mjs';
import { enTravers } from './lieu/passage.mjs';
import { depuis } from './porte-voiture.mjs';

/** L'axe suivi, du carrefour du boulevard au viaduc (voie libre de t652-portes). */
const AXE = [[396.4, 1124.8], [420.6, 1130.9], [433.9, 1150.1], [456.6, 1174.1], [500.2, 1222.3], ...[[-150, 1.8], [170, 1.8], [188, 2.6], [196, 1.2]].map(q => depuis('peletier', ...q)),
  ...[[-92, -1.7], [36, -1.7], [64.6, 15.1], [103.8, 46], [166.6, 95.6]].map(q => depuis('maubeuge1', ...q)), ...[[-140, -1.2], [110, -1.2], [150, -2.2], [188.9, 5.7]].map(q => depuis('maubeuge2', ...q)),
  ...[[-140, 1.5], [170, 1.5]].map(q => depuis('maubeuge3', ...q)), ...[[-125.6, -21.5], [-78.3, -5.5], [-36, 0.4], [20, 0.4], [50, -2.6], [92, -2.6], [108, 0.5]].map(q => depuis('maubeuge4', ...q)), [1389, 2815], [1377.5, 2919.4]];

describe('T652 : du boulevard au viaduc, aucune façade en travers de la rue', () => {
  it.each(['opera', 'fayette', 'peletier', 'maubeuge1', 'maubeuge2', 'maubeuge3', 'maubeuge4'])('%s : rien à 3 m de haut sur la ligne que l\'on suit', async nom => {
    expect(enTravers((await charger(nom)).paquet, AXE, 3)).toEqual([]);
  });
  it('témoin : la même mesure voit les façades d\'une ligne tirée à travers les immeubles', async () => {
    expect(enTravers((await charger('fayette')).paquet, [depuis('peletier', -100, -30), depuis('peletier', -100, 30)], 3).length).toBeGreaterThan(1);
  });
});
