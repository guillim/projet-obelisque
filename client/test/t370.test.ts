// T370 — le sol accroche la lumière : la rugosité et le relief du shader du sol, évalués sans navigateur sur les lignes livrées.
import { describe, expect, it } from 'vitest';
import { GRANIT, SOL_CARTE_GLSL, SOL_PAVES_GLSL, SOL_POLI_GLSL, SOL_RELIEF_GLSL } from '../src/decor/sol';
import { REFLET_SOL_JOUR } from '../src/soleil';

type Pixel = { dt: number, wm?: number[], gu?: number, gw?: number, grand?: number, ring?: number, pol?: number };
/** Le bloc GLSL livré, exécuté tel quel : seuls les types et les vecteurs sont traduits. */
function rugosite({ dt, wm = [0, 1, 0, 0], gu = 0.5, gw = 0.01, grand = 0, ring = 0, pol = 0 }: Pixel): number {
  const js = SOL_POLI_GLSL.replace('float gd =', 'let gd =').replace(/vec4\(([^()]*)\)/, '[$1]').replace(/wm\.g/g, 'wm[1]').replace(/gw\.[xy]/g, 'gw').replace('roughnessFactor =', 'return');
  const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v)), mix = (a: number, b: number, t: number) => a + (b - a) * t;
  return new Function('dt', 'wm', 'gu', 'gw', 'grand', 'ring', 'pol', 'clamp', 'mix', 'max', 'dot', js)(dt, wm, gu, gw, grand, ring, pol, clamp, mix, Math.max, (a: number[], b: number[]) => a.reduce((s, v, i) => s + v * b[i], 0));
}
const PAVE = [1, 0, 0, 0];
/** La formule d'avant T370, pour montrer qu'elle échouerait. */
const avant = (dt: number) => Math.min(1, Math.max(0.18, 0.8 * (0.62 + dt * 0.76)));

describe('T370 : poli du granit', () => {
  it('le dessus usé d\'un pavé luit, son joint reste mat (avant : l\'inverse)', () => {
    const joint = rugosite({ dt: 0.2, wm: PAVE }), dessus = rugosite({ dt: 0.62, wm: PAVE });
    expect(joint - dessus).toBeGreaterThan(0.35); expect(dessus).toBeGreaterThan(0.25);
    expect(avant(0.2) - avant(0.62)).toBeLessThan(0);
  });
  it('de près une dalle est plus lisse que sa voisine ; petite à l\'écran, son tirage a disparu (pas de scintillement)', () => {
    for (const g of [{}, { wm: [0, 0, 1, 0], grand: 1 }]) {
      expect(rugosite({ dt: 0.55, gu: 0, ...g }) - rugosite({ dt: 0.55, gu: 1, ...g })).toBeGreaterThan(0.25);
      expect(rugosite({ dt: 0.55, gu: 0, gw: 0.36, ...g })).toBeCloseTo(rugosite({ dt: 0.55, gu: 1, gw: 0.36, ...g }), 9);
      // aucun seuil : un pas de 1 % de la taille du pixel ne fait jamais sauter la rugosité
      for (let w = 0.02; w < 0.4; w *= 1.01) expect(Math.abs(rugosite({ dt: 0.55, gu: 1, gw: w * 1.01, ...g }) - rugosite({ dt: 0.55, gu: 1, gw: w, ...g }))).toBeLessThan(0.01);
    }
  });
  it('les pavés droits des fontaines suivent les pavés, pas le tirage des dalles', () => {
    expect(rugosite({ dt: 0.6, ring: 1, gu: 0 })).toBe(rugosite({ dt: 0.6, ring: 1, gu: 1 }));
  });
  it('jamais un miroir : la nappe beige de T91 demande une rugosité basse partout', () => {
    for (let gu = 0; gu <= 1; gu += 0.1) for (let dt = 0; dt <= 0.6; dt += 0.05) expect(rugosite({ dt, gu })).toBeGreaterThan(0.25);
    expect(rugosite({ dt: 0.5, gw: 0.4 }), 'au loin, dalles').toBeGreaterThan(0.65);
    expect(Math.max(...REFLET_SOL_JOUR)).toBeLessThan(1); expect(REFLET_SOL_JOUR[2] / REFLET_SOL_JOUR[0], 'éclat blanc, pas crème').toBeGreaterThan(1.05);
  });
});

describe('T370 : coût et mondes', () => {
  it('ni lecture de texture, ni boucle, ni sinus, ni racine de plus dans les deux blocs', () => {
    expect(SOL_POLI_GLSL + SOL_RELIEF_GLSL).not.toMatch(/texture2D|\bfor\b|sin\(|sqrt|length\(/);
    const jour = SOL_RELIEF_GLSL.replace(/#ifdef NEIGE[\s\S]*?#else/, '');
    expect(jour.match(/normalize\(/g)).toHaveLength(1);
    expect(SOL_CARTE_GLSL.match(/texture2D\(/g)).toHaveLength(4);
  });
  it('Noël garde le relief et le contraste des pavés d\'avant', () => {
    const noel = SOL_RELIEF_GLSL.match(/#ifdef NEIGE([\s\S]*?)#else/)![1];
    expect(noel).toContain('sx = normalize( sx ); sy = normalize( sy ); vec2 dh = vec2( dFdx( dt ), dFdy( dt ) ) * 0.9;'); expect(noel).not.toMatch(/\bgi\b/);
    expect(SOL_PAVES_GLSL).toMatch(/#ifdef NEIGE\n#define SOL_PAVES 0\.0\n#else/); expect(SOL_CARTE_GLSL).toContain('SOL_PAVES * wm.r');
  });
  it('une dalle penche assez pour se distinguer, trop peu pour un damier', () => {
    // soleil à 30° : une pente s change la lumière reçue de s × cos 30° / sin 30° ; ± pente / 2 d'une dalle à l'autre
    const ecart = GRANIT.pente / 2 * Math.sqrt(3); expect(ecart).toBeGreaterThan(0.05); expect(ecart).toBeLessThan(0.11);
  });
});
