// Intérieur de la gare Saint-Lazare (`lazare` v3, enfant de `havre`). Les règles communes sont dans `lieu-banc.mjs`.
import { describe, expect, it } from 'vitest';
import { hauteurPente, hauteurPlateau, gradientPente } from '@shared/pentes';
import { charger, preparer } from './lieu/index.mjs';

const [{ cat, paquet }, havre] = await Promise.all([charger('lazare'), charger('havre')]);
const { G, g } = preparer(cat, paquet);

/** Point dans le repère local de `lazare` (x vers l'est, y vers les voies depuis le nu extérieur de la travée 7). */
const local = (x, y) => {
  const a = (126.54 - 90.0) * Math.PI / 180;
  return [cat.x + x * Math.cos(a) - y * Math.sin(a), cat.y + x * Math.sin(a) + y * Math.cos(a)];
};
const lu = (x, y) => g[G.c(...local(x, y))];

describe('lazare', () => {
  it('est raccordé à havre : barrière porte-lazare, vitrage loin-lazare-verre remplacé à l\'ouverture', () => {
    expect(cat.parent).toBe('havre');
    expect(cat.remplace).toEqual(['zone-havre-loin-lazare-verre']);
    expect(havre.paquet.mailles.some(m => m.nom === 'porte-lazare')).toBe(true);
    expect(havre.paquet.mailles.some(m => m.nom === 'loin-lazare-verre')).toBe(true);
    expect(paquet.mailles.some(m => m.nom === 'porte')).toBe(true);
  });

  it('on entre par les trois travées centrales (6, 7, 8) mais les deux piles intérieures arrêtent', () => {
    const PAS = 75.1 / 15.0;
    for (const bx of [-PAS, 0, PAS]) {
      expect(lu(bx, 0.3), `baie x=${bx.toFixed(2)}`).toBe(2);
      expect(lu(bx, 1.4), `vestibule x=${bx.toFixed(2)}`).toBe(2);
    }
    for (const ex of [-5.85, 5.85]) {
      expect(lu(ex, 6.0), `escalator x=${ex}`).toBe(2);
    }
    for (const px of [-PAS / 2, PAS / 2]) {
      expect(lu(px, 0.3), `pile x=${px.toFixed(2)}`).toBe(0);
    }
  });

  it('le grand escalier Cour de Rome monte de 0 à +3,60 m vers le plateau Salle des pas perdus et quais', () => {
    expect(hauteurPlateau(...local(0, 1.5))).toBe(0);
    expect(hauteurPlateau(...local(0, 6.4))).toBeCloseTo(1.8, 2);
    expect(hauteurPente(...local(0, 12.0))).toBeCloseTo(3.6, 2);
    expect(hauteurPente(...local(-14.0, 80.0))).toBeCloseTo(3.6, 2);
    const gr = gradientPente(...local(0, 6.4), { gx: 0, gy: 0 });
    expect(Math.hypot(gr.gx, gr.gy)).toBeCloseTo(0.45, 2);
    const plat = gradientPente(...local(0, 20.0), { gx: 0, gy: 0 });
    expect(Math.hypot(plat.gx, plat.gy)).toBe(0);
  });

  it('les trémies sont pleines, la nef est libre et les trois quais banlieue (voies 1-6) sont marchables', () => {
    // Centre de chaque trémie (non marchable)
    expect(lu(-15.25, 20.3)).toBe(0);
    expect(lu(15.25, 20.3)).toBe(0);
    // Montée escalier + nef centrale jusqu'au quai transversal
    for (const y of [4, 8, 12, 20, 30, 40]) {
      expect(lu(0, y), `axe central y=${y}`).toBe(2);
    }
    // Trois quais marchables (voies 1-2, 3-4, 5-6) jusqu'au bout (y = 106 m)
    for (const qx of [-14.0, 0.0, 14.0]) {
      for (const y of [46, 65, 88, 106]) {
        expect(lu(qx + 1.2, y), `quai x=${qx} y=${y}`).toBe(2);
      }
    }
    // Les voies ferrées entre les quais ne sont pas marchables
    for (const vx of [-18.4, -9.6, -4.4, 4.4, 9.6, 18.4]) {
      expect(lu(vx, 70), `voie x=${vx}`).toBe(0);
    }
  });

  it('aucun panneau ne barre l\'axe d\'entrée vers l\'horloge monumentale', () => {
    const murs = paquet.mailles.find(m => m.nom === 'lazare-murs');
    const P = murs.att.position.a;
    const a = (126.54 - 90.0) * Math.PI / 180;
    const c = Math.cos(a), s = Math.sin(a);
    let bloquant = 0;
    for (let i = 0; i < P.length; i += 3) {
      const dx = P[i] - cat.x, dy = -P[i + 2] - cat.y, z = P[i + 1];
      const lx = dx * c + dy * s, ly = dy * c - dx * s;
      // Entre y = 12 et y = 31, l'axe central (|x| < 3, z = 7..10) doit rester dégagé
      if (Math.abs(lx) < 3.0 && ly > 12.0 && ly < 31.0 && z > 7.0 && z < 10.0) bloquant++;
    }
    expect(bloquant).toBe(0);
  });

  it('le nombre d\'appels et de triangles reste largement sous le plafond', () => {
    expect(paquet.mailles.length).toBeLessThanOrEqual(40);
    expect(paquet.mailles.reduce((t, m) => t + m.tri, 0)).toBeLessThan(20000);
  });
});
