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
    expect(ecart(TONS.contraste)).toBeGreaterThan(ecart(0) * 1.2);
  });
  const sans = (c: number[]) => { const k = TONS.contraste; TONS.contraste = 0; const r = tons(c); TONS.contraste = k; return r; };
  it('a un pied : les ombres sont comprimées, jamais écrasées (un visage foncé à contre-jour reste lisible)', () => {
    for (const v of [0.01, 0.02, 0.03, 0.05, 0.08]) expect(tons(gris(v))[1], `gris ${v}`).toBeGreaterThan(0.4 * sans(gris(v))[1]);
    const p = TONS.pied; TONS.pied = 0; const ecrase = tons(gris(0.03))[1]; TONS.pied = p;
    expect(tons(gris(0.03))[1]).toBeGreaterThan(2 * ecrase);
  });
  it('ne déplace pas la teinte : une peau ou une chemise au soleil garde ses rapports entre canaux', () => {
    for (const c of [[0.62, 0.42, 0.3], [0.75, 0.62, 0.45], [0.55, 0.4, 0.3]]) { const a = tons(c), b = sans(c);
      expect(a[0] / a[2] / (b[0] / b[2])).toBeGreaterThan(0.97); expect(a[0] / a[2] / (b[0] / b[2])).toBeLessThan(1.03); }
  });
  it('laisse les lumières où elles étaient : au-dessus du genou, le facteur est la racine de la luminance', () => {
    const p = TONS.pied; for (const v of [0.3, 0.5, 0.8]) { const a = tons(gris(v)); TONS.pied = 0; const b = tons(gris(v)); TONS.pied = p; expect(a[1]).toBeCloseTo(b[1], 9); }
  });
  it('de jour, ombres froides et lumières chaudes ; un gris reste gris la nuit', () => {
    const ombre = tons(gris(0.03)), lumiere = tons(gris(0.5)), nuit = tons(gris(0.3), TONS.expoNuit);
    expect(ombre[2]).toBeGreaterThan(ombre[0] * 1.1); expect(lumiere[0]).toBeGreaterThan(lumiere[2] * 1.02);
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
  it('soleil plus fort, de la même teinte, appoint plus froid qu\'en T36 ; le feuillage reçoit ces rapports', () => {
    const s = rapportT36('soleil'), c = rapportT36('ciel');
    expect(s[0]).toBeCloseTo(JOUR.soleilI / T36.soleilI, 6); expect(s[0]).toBeGreaterThan(1.15); expect(s[2]).toBeCloseTo(s[0], 6);
    expect(c[0]).toBeLessThan(1); expect(c[2]).toBeGreaterThan(c[0]);
  });
  it('granit gris : la cible reste dans la limite du propriétaire (rouge − bleu ≤ 18 depuis le 23 déc. ; 12 avant)', () => {
    expect(GRANIT_ROUGE_MOINS_BLEU).toBeLessThanOrEqual(18);
    expect(teinteGranit(GRANIT_MESURE.nu)).toEqual([1, 1, 1]);
    const t = teinteGranit(GRANIT_MESURE.nu - 10); expect(t[0]).toBeLessThan(1); expect(t[2]).toBeGreaterThan(1);
  });
});
