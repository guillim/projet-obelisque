// Gare de Pont-Cardinet (`cardinet` v1, 145 rue Cardinet, 75017 Paris). Les règles communes sont dans `lieu-banc.mjs`.
import { describe, expect, it } from 'vitest';
import { gradientPente, hauteurPente, hauteurPlateau } from '@shared/pentes';
import { charger, preparer } from './lieu/index.mjs';

const { cat, paquet } = await charger('cardinet');
const { G, g } = preparer(cat, paquet);

/** Point dans le repère local de `cardinet` (x vers le hall 1922 et le parvis, y vers Clichy-Levallois). */
const local = (x, y) => {
  const a = (158.56 - 90.0) * Math.PI / 180;
  return [cat.x + x * Math.cos(a) - y * Math.sin(a), cat.y + x * Math.sin(a) + y * Math.cos(a)];
};
const lu = (x, y) => g[G.c(...local(x, y))];

describe('cardinet', () => {
  it('est une zone piétonne autonome aux coordonnées de la gare de Pont-Cardinet avec rame voie 2 séparée', () => {
    expect(cat.parent).toBeUndefined();
    expect(cat.pietons).toBe(true);
    expect(cat.proto).toBe(5);
    expect(paquet.mailles.some(m => m.nom === 'rame-v2-brut')).toBe(true);
    expect(paquet.mailles.some(m => m.nom === 'rame-v2-metal')).toBe(true);
  });

  it('l\'escalier et l\'escalator du quai A montent de 0 à +3,60 m vers la passerelle, le hall 1922 et le parvis', () => {
    expect(hauteurPlateau(...local(0, 20.0))).toBe(0);
    expect(hauteurPlateau(...local(-1.0, 53.0))).toBeCloseTo(1.8, 2);
    expect(hauteurPente(...local(4.0, 65.0))).toBeCloseTo(3.6, 2);
    expect(hauteurPente(...local(15.0, 65.0))).toBeCloseTo(3.6, 2);
    expect(hauteurPente(...local(28.0, 70.0))).toBeCloseTo(3.6, 2);
    const gr = gradientPente(...local(-1.0, 53.0), { gx: 0, gy: 0 });
    expect(Math.hypot(gr.gx, gr.gy)).toBeCloseTo(0.36, 2);
    const plat = gradientPente(...local(15.0, 65.0), { gx: 0, gy: 0 });
    expect(Math.hypot(plat.gx, plat.gy)).toBe(0);
  });

  it('on parcourt à pied le quai A, l\'escalier/escalator, la passerelle vitrée, le hall 1922 et le parvis rue Cardinet', () => {
    // Quai A (deux côtés de l'axe des poteaux/bancs)
    for (const y of [4, 20, 34, 46]) {
      expect(lu(1.2, y), `quai A y=${y}`).toBe(2);
      expect(lu(-1.2, y), `quai A ouest y=${y}`).toBe(2);
    }
    // Escalier (ouest) et escalator (est) ; séparateur central plein
    expect(lu(-1.2, 53.0)).toBe(2);
    expect(lu(1.2, 53.0)).toBe(2);
    expect(lu(0.0, 53.0)).toBe(0);
    // Passerelle vitrée 2024 et hall 1922 (portiques ouverts au centre)
    for (const x of [0, 5, 10.2, 15, 20, 22]) {
      expect(lu(x, 65.0), `passerelle/hall x=${x}`).toBe(2);
    }
    // Parvis rue Cardinet
    for (const [x, y] of [[25, 65], [30, 65], [26, 76], [32, 76]]) {
      expect(lu(x, y), `parvis (${x}, ${y})`).toBe(2);
    }
    // Voies ferrées non marchables
    for (const vx of [-13.1, -4.25, 4.25]) {
      expect(lu(vx, 25.0), `voie x=${vx}`).toBe(0);
    }
  });
});
