// T631 : la bouche de l'avenue George-V se marche jusqu'aux murs. Le marcheur du jeu (pas une téléportation) longe le bord sud de
// l'avenue, entre sur le trottoir ouest de George-V, le suit au pied de la devanture du flanc, traverse, remonte le trottoir est
// et passe devant le pan coupé du pavillon. Sans les trois boîtes de l'aire ajoutées par T631, il reste au bord de la chaussée.
import { describe, expect, it } from 'vitest';
import { charger } from './lieu/index.mjs';
import { fermerZone, ouvrirZone } from '@shared/world';
import { DEFAULT_WALKER, makeWalker, stepWalker } from '@shared/walker';

const DT = 1 / 60, PRES = 0.35;
// [x, y, ce qu'on y fait] : chaque point est à moins de 0,9 m d'un mur ou dans un ancien coin d'arrêt sans dessin
const TRAJET = [
  [-1630, -30, 'trottoir sud de l\'avenue'],
  [-1644, -36.1, 'ancien coin d\'arrêt (onze cases)'],
  [-1650, -37.4, 'devant l\'angle du maroquinier'],
  [-1653.4, -40.2, 'au pied du pan d\'angle'],
  [-1650.9, -48, 'au pied de la devanture du flanc ouest'],
  [-1644.6, -59, 'bout du trottoir ouest'],
  [-1625, -50, 'chaussée de George-V'],
  [-1610.7, -50, 'au pied du flanc est'],
  [-1614.6, -42.9, 'coin du pavillon'],
  [-1612.9, -36.5, 'devant le pan coupé du pavillon'],
  [-1611.4, -32.4, 'ancien coin d\'arrêt de l\'est'],
];
/** Marche de point en point ; rend, pour chaque point, la distance la plus courte atteinte dans le temps qu'il faut pour y aller deux fois. */
function marcher(sim, porte) {
  ouvrirZone(sim, porte);
  const s = makeWalker(TRAJET[0][0], TRAJET[0][1], 0), r = [];
  try {
    for (const [x, y] of TRAJET.slice(1)) {
      let mini = Math.hypot(x - s.x, y - s.y);
      for (let i = Math.ceil((2 * mini / DEFAULT_WALKER.speed + 1) / DT); i > 0 && mini > PRES; i--) {
        const d = Math.hypot(x - s.x, y - s.y); stepWalker(s, (x - s.x) / d, (y - s.y) / d, DEFAULT_WALKER, [], DT);
        mini = Math.min(mini, Math.hypot(x - s.x, y - s.y));
      }
      r.push(Math.round(mini * 100) / 100);
    }
  } finally { fermerZone(sim.nom, porte); }
  return r;
}

describe('T631 : la bouche de l\'avenue George-V', () => {
  it('se marche jusqu\'aux murs, des deux côtés', async () => {
    const { cat, paquet } = await charger('georgev');
    const r = marcher(paquet.sim, cat.porte);
    expect(r.map((d, i) => `${TRAJET[i + 1][2]} : ${d <= PRES ? 'atteint' : `${d} m`}`)).toEqual(TRAJET.slice(1).map(p => `${p[2]} : atteint`));
  });
  it('témoin : sans les trois boîtes de T631, les trottoirs de George-V restent hors d\'atteinte', async () => {
    const { cat, relire } = await charger('georgev');
    const sim = relire().sim; sim.aire = sim.aire.slice(0, 15);
    const r = marcher(sim, cat.porte);
    // le flanc ouest est à 5 m et plus du bord de l'ancienne aire, le flanc est à 3 m et plus
    expect(r[3]).toBeGreaterThan(3); expect(r[4]).toBeGreaterThan(2); expect(r[6]).toBeGreaterThan(2);
  });
});
