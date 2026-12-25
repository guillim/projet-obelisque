// T370 — le sol accroche la lumière : la rugosité et le relief du shader du sol, évalués sans navigateur sur les lignes livrées.
import { describe, expect, it } from 'vitest';
import { GRANIT, SOL_CARTE_GLSL, SOL_PAVES_GLSL, SOL_POLI_GLSL, SOL_RELIEF_GLSL } from '../src/decor/sol';
import { REFLET_SOL_JOUR } from '../src/soleil';

type Pixel = { dt: number, wm?: number[], c?: number[], gt?: number, gw?: number, grand?: number, ring?: number };
/** Le bloc GLSL livré, exécuté tel quel : seuls les types et les vecteurs sont traduits. Rend la rugosité et le tirage de la suite de dalles. */
function poli({ dt, wm = [0, 1, 0, 0], c = [0, 0], gt = 0, gw = 0.01, grand = 0, ring = 0 }: Pixel): { r: number, gp: number } {
  const js = SOL_POLI_GLSL.replace(/float (gd|gp) =/g, 'let $1 =').replace(/gc \* vec2\(([^()]*)\) \+ gt/, 'suite( gc, [$1], gt )').replace(/vec[24]\(([^()]*)\)/g, '[$1]').replace(/wm\.g/g, 'wm[1]').replace(/gw\.[xy]/g, 'gw').replace('roughnessFactor =', 'const r =') + ' return { r, gp };';
  const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v)), mix = (a: number, b: number, t: number) => a + (b - a) * t;
  const suite = (v: number[], k: number[], g: number) => v.map((x, i) => x * k[i] + g), floor = (v: number[]) => v.map(Math.floor), fract = (v: number) => v - Math.floor(v);
  return new Function('dt', 'wm', 'gc', 'gt', 'gw', 'grand', 'ring', 'clamp', 'mix', 'max', 'suite', 'floor', 'fract', 'dot', js)(dt, wm, c, gt, gw, grand, ring, clamp, mix, Math.max, suite, floor, fract, (a: number[], b: number[]) => a.reduce((s, v, i) => s + v * b[i], 0));
}
const rugosite = (p: Pixel) => poli(p).r;
/** Tirage par dalle du shader (`gt`, `SOL_CARTE_GLSL`). */
const tirage = (x: number, y: number) => { const v = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return v - Math.floor(v) - 0.5; };
const dalles = Array.from({ length: 60 * 60 }, (_, k) => [k % 60 + 7, (k / 60 | 0) + 11]);
const PAVE = [1, 0, 0, 0];
/** La formule d'avant T370, pour montrer qu'elle échouerait. */
const avant = (dt: number) => Math.min(1, Math.max(0.18, 0.8 * (0.62 + dt * 0.76)));

describe('T370 : poli du granit', () => {
  it('le dessus usé d\'un pavé luit, son joint reste mat (avant : l\'inverse), et un pavé clair luit plus que son voisin', () => {
    const joint = rugosite({ dt: 0.15, wm: PAVE }), terne = rugosite({ dt: 0.45, wm: PAVE }), dessus = rugosite({ dt: 0.75, wm: PAVE });
    expect(joint - dessus).toBeGreaterThan(0.25); expect(terne - dessus).toBeGreaterThan(0.2);
    // l'éclat plat et crème de la première passe : une rugosité de 0,45
    expect(dessus).toBeGreaterThan(0.55);
    expect(avant(0.15) - avant(0.75)).toBeLessThan(0);
  });
  it('de près quelques dalles luisent, la plupart non ; petite à l\'écran, le tirage a disparu (pas de scintillement)', () => {
    for (const g of [{}, { wm: [0, 0, 1, 0], grand: 1 }]) {
      const r = dalles.map(c => rugosite({ dt: 0.55, c, gt: tirage(c[0], c[1]), ...g })), max = Math.max(...r);
      expect(max - Math.min(...r)).toBeGreaterThan(0.25);
      const lisses = r.filter(v => v < max * 0.8).length / r.length; expect(lisses).toBeGreaterThan(0.1); expect(lisses).toBeLessThan(0.45);
      const loin = dalles.slice(0, 200).map(c => rugosite({ dt: 0.55, c, gt: tirage(c[0], c[1]), gw: 0.36, ...g })); expect(Math.max(...loin) - Math.min(...loin)).toBeLessThan(1e-9);
      // aucun seuil : un pas de 1 % de la taille du pixel ne fait jamais sauter la rugosité
      for (let w = 0.02; w < 0.4; w *= 1.01) expect(Math.abs(rugosite({ dt: 0.55, c: [2, 1], gw: w * 1.01, ...g }) - rugosite({ dt: 0.55, c: [2, 1], gw: w, ...g }))).toBeLessThan(0.02);
    }
  });
  it('pas de damier : des voisines vont par petites suites, pas une sur deux ; aucune longue bande non plus', () => {
    const gp = (x: number, y: number) => poli({ dt: 0.5, c: [x, y], gt: tirage(x, y) }).gp;
    // un tirage indépendant par dalle donne 1/3 d'écart moyen entre voisines
    const ecart = dalles.reduce((s, [x, y]) => s + Math.abs(gp(x, y) - gp(x + 1, y)), 0) / dalles.length; expect(ecart).toBeLessThan(0.3);
    const pareilles = dalles.filter(([x, y]) => gp(x, y) === gp(x + 1, y)).length / dalles.length; expect(pareilles).toBeGreaterThan(0.25); expect(pareilles).toBeLessThan(0.6);
    let suite = 1, plus = 1; for (let y = 0; y < 60; y++) for (let x = 0; x < 200; x++) { suite = gp(x, y) === gp(x + 1, y) ? suite + 1 : 1; plus = Math.max(plus, suite); } expect(plus).toBeLessThanOrEqual(8);
  });
  it('les pavés droits des fontaines suivent les pavés, pas le tirage des dalles', () => {
    expect(rugosite({ dt: 0.6, ring: 1, c: [0, 0] })).toBe(rugosite({ dt: 0.6, ring: 1, c: [5, 3] }));
  });
  it('jamais un miroir : la nappe beige de T91 demande une rugosité basse partout', () => {
    expect(Math.min(...dalles.map(c => rugosite({ dt: 0.62, c, gt: tirage(c[0], c[1]) })))).toBeGreaterThan(0.3);
    expect(rugosite({ dt: 0.5, gw: 0.4 }), 'au loin, dalles').toBeGreaterThan(0.65);
    // compté double : le ton de la pierre, 0,5 en moyenne, le multiplie
    expect(Math.max(...REFLET_SOL_JOUR) / 2).toBeLessThan(1); expect(REFLET_SOL_JOUR[2] / REFLET_SOL_JOUR[0], 'éclat blanc, pas crème').toBeGreaterThan(1.05);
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
    expect(SOL_PAVES_GLSL).toMatch(/#ifdef NEIGE\n#define SOL_PAVES 0\.0\n/); expect(SOL_CARTE_GLSL).toContain('SOL_PAVES * wm.r');
    // l'éclat y vaut 2 × 0,5 = 1, comme avant
    expect(SOL_PAVES_GLSL).toMatch(/#define SOL_ECLAT 0\.5\n#else[\s\S]*#define SOL_ECLAT dt\n#endif/);
  });
  it('une dalle penche assez pour se distinguer, trop peu pour un damier', () => {
    // soleil à 30° : une pente s change la lumière reçue de s × cos 30° / sin 30° ; écart moyen d'une suite à l'autre, un tiers de la pente
    const ecart = GRANIT.pente / 3 * Math.sqrt(3); expect(ecart).toBeGreaterThan(0.025); expect(ecart).toBeLessThan(0.045);
  });
});
