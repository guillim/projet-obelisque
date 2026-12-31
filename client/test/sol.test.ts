// T115 — le sol et les bassins sans navigateur : teinte des dalles (B190, retirée pour les petites par T291), ombre cuite immobile (B112 est
// restée ouverte : un frémissement sans masque faisait bouger l'ombre des réverbères et de la pierre), eau des bassins (B114).
import { describe, expect, it } from 'vitest';
import { GRANDE_DALLE, SOL_CARTE_GLSL } from '../src/decor/sol';
import { EAU_BASSIN } from '../src/decor/monuments';

describe('teinte des dalles (B190, T291)', () => {
  it('plus de teinte tirée par petite dalle : son hachage à sinus est sorti du shader', () => {
    expect(SOL_CARTE_GLSL).not.toContain('floor( sg )'); expect(SOL_CARTE_GLSL).not.toMatch(/vec2 sg\b/);
    // quatre sinus restent (teinte des grandes dalles, fissure, débris et son angle), cinq avant T291 ; deux hachages, trois avant
    expect(SOL_CARTE_GLSL.match(/sin\( /g)).toHaveLength(4);
    expect(SOL_CARTE_GLSL.match(/43758\.5453/g)).toHaveLength(2);
  });
  it('plus de teinte tirée par grande dalle (T370 : la pente propre à chaque dalle la remplace) ; son joint va de presque comblé à creux', () => {
    const ligne = SOL_CARTE_GLSL.split('\n').find(l => l.includes('dd.b = mix( dd.b') && l.includes('grand )'));
    expect(ligne, 'la ligne des grandes dalles').toBeDefined();
    expect(ligne).not.toMatch(/\bgt\b/);
    expect(ligne).toContain(`( ${GRANDE_DALLE.joint[0].toFixed(2)} + ${(GRANDE_DALLE.joint[1] - GRANDE_DALLE.joint[0]).toFixed(2)} * gu )`);
    expect(SOL_CARTE_GLSL).toContain('gu = fract( gh * 3.3 )');
    expect(GRANDE_DALLE.joint[0]).toBeLessThan(0.1); expect(GRANDE_DALLE.joint[1]).toBeGreaterThan(0.6); expect(GRANDE_DALLE.joint[1]).toBeLessThanOrEqual(0.8);
  });
  it('une seule mesure de la taille du pixel au sol pour tous les fondus', () => {
    // T370 : les deux dérivées servent aussi au relief des dalles, `fwidth` est écrit avec elles
    expect(SOL_CARTE_GLSL.match(/dFd[xy]\( dUv \)/g)).toEqual(['dFdx( dUv )', 'dFdy( dUv )']);
    expect(SOL_CARTE_GLSL).not.toMatch(/fwidth\(/);
  });
});

describe('ombre cuite du sol (B112 restée ouverte)', () => {
  it('lue une fois, jamais modulée : l\'ombre d\'un réverbère ou de la pierre ne peut pas bouger', () => {
    expect(SOL_CARTE_GLSL.match(/solCuit\s*[-+*/]?=/g)).toEqual(['solCuit =']);
    expect(SOL_CARTE_GLSL).toContain('solCuit = 1.0 - min( gF.g * ( 1.0 + solMasse.y * gF.g * gF.g ), 1.0 );');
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
