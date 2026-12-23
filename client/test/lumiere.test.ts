// T91 : la fonction de tons (contraste, teinte chaud/froid, dosage de nuit), sa jumelle hors GPU et le granit gris.
import { describe, expect, it } from 'vitest';
import { ShaderChunk } from 'three';
import { GRANIT_MESURE, GRANIT_ROUGE_MOINS_BLEU, glslTons, JOUR, OMBRE_JOUR, rapportT36, srgb, T36, teinteGranit, TONS, tons } from '../src/soleil';

const gris = (v: number) => [v, v, v];
describe('fonction de tons (T91)', () => {
  it('le bloc de Three.js contient la fonction vide que le jeu remplace', () => {
    expect(ShaderChunk.tonemapping_pars_fragment).toContain('vec3 CustomToneMapping( vec3 color ) { return color; }');
    expect(glslTons()).toContain('vec3 CustomToneMapping( vec3 color ) {');
    expect(glslTons()).toContain(TONS.contraste.toFixed(4));
  });
  it('croissante, sans écrêtage : le blanc le plus fort reste sous 1 sur chaque canal', () => {
    let avant = -1;
    for (let v = 0; v <= 6; v += 0.01) { const e = tons(gris(v)); expect(Math.max(...e)).toBeLessThanOrEqual(1); expect(e[1]).toBeGreaterThanOrEqual(avant); avant = e[1]; }
    expect(Math.max(...tons([40, 40, 40]))).toBeLessThanOrEqual(1);
  });
  it('donne du contraste : une ombre est plus loin de son soleil à l\'écran qu\'avec la courbe Neutre seule', () => {
    const sol = 0.35, ecart = (k: number) => { const c = TONS.contraste; TONS.contraste = k; const r = srgb(tons(gris(sol))[1]) / srgb(tons(gris(sol * OMBRE_JOUR[1]))[1]); TONS.contraste = c; return r; };
    expect(ecart(TONS.contraste)).toBeGreaterThan(ecart(0) * 1.25);
  });
  it('de jour, ombres froides et lumières chaudes ; un gris reste gris la nuit', () => {
    const ombre = tons(gris(0.03)), lumiere = tons(gris(0.5)), nuit = tons(gris(0.3), TONS.expoNuit);
    expect(ombre[2]).toBeGreaterThan(ombre[0] * 1.1); expect(lumiere[0]).toBeGreaterThan(lumiere[2] * 1.05);
    expect(nuit[0]).toBeCloseTo(nuit[2], 9);
  });
  it('la nuit a son propre dosage, reconnu à l\'exposition', () => {
    expect(TONS.expoNuit).toBeLessThanOrEqual(0.5); expect(TONS.expo).toBeGreaterThanOrEqual(1);
    expect(TONS.contrasteNuit).toBeLessThan(TONS.contraste);
    const c = TONS.contrasteNuit; TONS.contrasteNuit = 0; const sans = tons(gris(0.3), TONS.expoNuit)[1]; TONS.contrasteNuit = c;
    expect(tons(gris(0.3), TONS.expoNuit)[1]).toBeLessThan(sans);
  });
});
describe('lumière du jour (T91)', () => {
  it('soleil plus fort et plus chaud, appoint plus faible qu\'en T36 ; le feuillage reçoit ces rapports', () => {
    const s = rapportT36('soleil'), c = rapportT36('ciel');
    expect(s[0]).toBeCloseTo(JOUR.soleilI / T36.soleilI, 6); expect(s[0]).toBeGreaterThan(1.15); expect(s[2]).toBeLessThan(s[0]);
    expect(Math.max(...c)).toBeLessThan(1);
  });
  it('granit gris : la cible reste dans la limite du propriétaire (rouge − bleu ≤ 18 depuis le 23 déc. ; 12 avant)', () => {
    expect(GRANIT_ROUGE_MOINS_BLEU).toBeLessThanOrEqual(18);
    expect(teinteGranit(GRANIT_MESURE.nu)).toEqual([1, 1, 1]);
    const t = teinteGranit(GRANIT_ROUGE_MOINS_BLEU); expect(t[0]).toBeLessThan(1); expect(t[2]).toBeGreaterThan(1);
  });
});
