// T115 — le sol et les bassins sans navigateur : fondu de la teinte des petites dalles (B190), ombre cuite immobile (B112 est
// restée ouverte : un frémissement sans masque faisait bouger l'ombre des réverbères et de la pierre), eau des bassins (B114).
import { describe, expect, it } from 'vitest';
import { FONDU_DALLES, fonduDalles, SOL_CARTE_GLSL } from '../src/decor/sol';
import { EAU_BASSIN } from '../src/decor/monuments';

describe('teinte des petites dalles (B190)', () => {
  // une dalle fait 0,6 m de profondeur : `px` pixels par dalle = un pixel de 0,6 / px mètre de sol
  const parDalle = (px: number) => fonduDalles(0.6 / px);
  it('entière de près, nulle quand la dalle devient petite à l\'écran, sans saut entre les deux', () => {
    expect(parDalle(40)).toBe(1); expect(parDalle(9)).toBe(1);
    expect(parDalle(2.5)).toBeCloseTo(0, 10); expect(parDalle(1)).toBe(0);
    expect(parDalle(5)).toBeGreaterThan(0.5); expect(parDalle(5)).toBeLessThan(0.9);
    for (let px = 2.5; px < 9; px += 0.2) { const d = parDalle(px + 0.2) - parDalle(px); expect(d).toBeGreaterThanOrEqual(0); expect(d).toBeLessThan(0.12); }
  });
  it('le shader multiplie la teinte par ce fondu', () => {
    const fondu = `* 0.08 * clamp( ${FONDU_DALLES.plein.toFixed(1)} - lfD * ${FONDU_DALLES.pente.toFixed(1)}, 0.0, 1.0 );`;
    const ligne = SOL_CARTE_GLSL.split('\n').find(l => l.includes('floor( sg )') && l.includes('dt *='));
    expect(ligne, 'la ligne de la teinte par dalle').toBeDefined(); expect(ligne).toContain(fondu);
  });
  it('une seule mesure de la taille du pixel au sol pour tous les fondus', () => {
    expect(SOL_CARTE_GLSL.match(/fwidth\( dUv \)/g)).toHaveLength(1);
    expect(SOL_CARTE_GLSL).not.toMatch(/fwidth\( (rq|gq) \)/);
  });
});

describe('ombre cuite du sol (B112 restée ouverte)', () => {
  it('lue une fois, jamais modulée : l\'ombre d\'un réverbère ou de la pierre ne peut pas bouger', () => {
    expect(SOL_CARTE_GLSL.match(/solCuit\s*[-+*/]?=/g)).toEqual(['solCuit =']);
    expect(SOL_CARTE_GLSL).toContain('solCuit = 1.0 - gF.g;');
    expect(SOL_CARTE_GLSL).not.toMatch(/uVent|uTemps|uTime/);
  });
});

describe('eau des bassins (B114)', () => {
  it('ni miroir ni bleue : reflet flou et baissé, vert au-dessus du bleu', () => {
    const r = EAU_BASSIN.couleur >> 16, v = (EAU_BASSIN.couleur >> 8) & 255, b = EAU_BASSIN.couleur & 255;
    // avant T115 : rugosité 0,05, reflet 1,1, vert / bleu 1,22 (0x2d5a4a)
    expect(EAU_BASSIN.rugosite).toBeGreaterThanOrEqual(0.2); expect(EAU_BASSIN.rugosite).toBeLessThanOrEqual(0.4);
    expect(EAU_BASSIN.reflet).toBeLessThan(0.8);
    expect(v / b).toBeGreaterThan(1.35); expect(v).toBeGreaterThan(r);
  });
});
