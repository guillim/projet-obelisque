// T323 — grillage des chantiers en voile stable (plus de scribouillis blanc) et taches du sol qui se lisent comme des taches.
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import monde from '../src/jeu/monde.ts?raw';
import pellicule from '../src/pellicule.ts?raw';
import zones from '../src/zones/zones.ts?raw';

const S = 256;
const { traits, contexte } = vi.hoisted(() => {
  const traits: { style: string; points: number }[] = []; let points = 0;
  const contexte = (): unknown => new Proxy({ style: '' } as Record<string, unknown>, {
    get: (t, k) => k === 'getImageData' ? (_x: number, _y: number, w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4).fill(90), width: w, height: h })
      : k === 'beginPath' ? () => { points = 0; } : k === 'lineTo' ? () => { points++; }
      : k === 'stroke' ? () => { traits.push({ style: String(t.strokeStyle), points }); }
      : k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : k in t ? t[k as string] : () => {},
    set: (t, k, v) => { t[k as string] = v; return true; } });
  vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: contexte }) });
  vi.stubGlobal('Path2D', class { moveTo() {} lineTo() {} closePath() {} rect() {} });
  return { traits, contexte };
});
const { couvrirGrillage, GRILLAGE, niveauxCloture, SEUIL, SEUIL_ZONE, chantiers } = await import('../src/temporaire');
const { contourTache, eclaboussures, peindreSolVie, PORTEE_TACHE, TACHE, tirerTaches } = await import('../src/sol-vie');

/** Échantillons couverts (sur 4) par une opacité, moyennés sur les quatre décalages du shader, pour deux façons connues d'en
 *  choisir le nombre : seuils à 0,2 / 0,4 / 0,6 / 0,8, ou arrondi au plus proche. */
const couverts = (a: number, arrondi: boolean) => [0, 0.25, 0.5, 0.75].map(t => a + 0.16 * t - 0.06).map(v => v < 0.1 ? 0 : arrondi ? Math.min(4, Math.round(v * 4)) : [0.2, 0.4, 0.6, 0.8].filter(s => v >= s).length);

describe('T323 grillage', () => {
  const N = niveauxCloture(new Uint8ClampedArray(S * S * 4).fill(120), S);
  // moitié du grillage : la dernière dans la mémoire (première ligne en bas)
  const haut = (n: number) => { const { data, width: w } = N[n], a: number[] = []; for (let y = w >> 1; y < w; y++) for (let x = 0; x < w; x++) a.push(data[(y * w + x) * 4 + 3] / 255); return a; };
  const moy = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length;
  it('de près des fils fins et opaques sur du vide ; plus loin un voile uni, le même pour tout le panneau', () => {
    const a0 = haut(0); expect(Math.max(...a0)).toBe(1); expect(Math.min(...a0)).toBe(0); expect(a0.filter(v => v > 0).length / a0.length).toBeCloseTo(1 / GRILLAGE.pasX + 1 / GRILLAGE.pasY, 1);
    for (let n = 2; n < N.length - 1; n++) { const a = haut(n); expect(Math.max(...a) - Math.min(...a), `niveau ${n}`).toBeLessThan(0.05);
      for (const arrondi of [false, true]) expect(new Set(a.flatMap(v => couverts(v, arrondi))), `niveau ${n}`).toEqual(new Set([1])); }
  });
  it('la part couverte ne saute pas d’un niveau au suivant, et ne tombe jamais à rien', () => {
    for (let n = 0; n < 7; n++) { expect(moy(haut(n))).toBeGreaterThan(0.08); expect(Math.abs(moy(haut(n + 1)) - moy(haut(n)))).toBeLessThan(0.13); }
  });
  it('témoin : la moyenne ordinaire d’une carte graphique perd les fils au seuil de 0,5', () => {
    let a = haut(0), w = S; for (let n = 1; n <= 2; n++) { const h = a.length / w / 2, b: number[] = []; for (let y = 0; y < h; y++) for (let x = 0; x < w / 2; x++) b.push((a[y * 2 * w + x * 2] + a[y * 2 * w + x * 2 + 1] + a[(y * 2 + 1) * w + x * 2] + a[(y * 2 + 1) * w + x * 2 + 1]) / 4); a = b; w /= 2; }
    expect(a.filter(v => v >= 0.5).length).toBe(0);
  });
  it('les cases pleines de l’atlas restent opaques et les fils sont gris, pas blancs', () => {
    for (let n = 0; n < N.length - 1; n++) { const { data, width: w } = N[n]; for (let i = 0; i < w * (w >> 1); i++) expect(data[i * 4 + 3]).toBe(255); }
    for (const c of [GRILLAGE.vertical, GRILLAGE.horizontal]) { expect(Math.max(...c)).toBeLessThan(190); expect(Math.min(...c)).toBeGreaterThan(120); }
  });
  it('matériau : couverture par échantillons sur le canevas à échantillons multiples ; un maillage (T390), au plus 8 triangles de grillage par panneau', () => {
    const M = [chantiers().mesh], m = M[0].material as THREE.MeshBasicMaterial;
    expect(m.alphaToCoverage).toBe(true); expect(m.transparent).toBe(false); expect(m.alphaTest).toBe(SEUIL); expect(m.map!.mipmaps!.length).toBe(9); expect(m.map!.wrapS).toBe(THREE.RepeatWrapping);
    // T1441 : sans `?pellicule` le canevas garde ses échantillons ; avec, la scène va dans une cible qui a les siens (`samples`)
    expect(monde).toMatch(/OPTIONS_GL = \{ antialias: !PELLICULE/);
    expect(pellicule).toMatch(/new THREE\.WebGLRenderTarget\([^;]*samples: PELLICULE_REGLAGE\.echantillons/);
    // aucun triangle du grillage ne lit les rangées voisines des cases opaques
    let grille = 0; for (const x of M) { const uv = x.geometry.attributes.uv, I = x.geometry.index!; for (let i = 0; i < I.count; i += 3) { const v = [0, 1, 2].map(k => uv.getY(I.getX(i + k))); if (Math.min(...v) > 0.505 && Math.max(...v) > 0.99) grille++; } }
    expect(grille % 8).toBe(0); expect(grille).toBeGreaterThan(8 * 60); expect(grille).toBeLessThan(8 * 200);
  });
  it('shader : une seule accroche ; les feuillages des zones gardent leur découpe nette', () => {
    const sh = { fragmentShader: THREE.ShaderLib.basic.fragmentShader }; couvrirGrillage(sh);
    expect(sh.fragmentShader).not.toContain('#include <alphatest_fragment>'); expect(sh.fragmentShader).toContain('step(alphaTest, diffuseColor.a)'); expect(sh.fragmentShader).not.toMatch(/texture2D\([^)]*\)[^]*texture2D/);
    expect(() => couvrirGrillage({ fragmentShader: '' })).toThrow();
    expect(SEUIL).toBeLessThan(0.25); expect(SEUIL_ZONE).toBe(0.5); expect((chantiers().mesh.material as THREE.Material).userData.seuilZone).toBe(SEUIL_ZONE);
    expect(zones).toContain('c.alphaTest = ud.seuilZone');
  });
});

describe('T323 taches du sol', () => {
  const T = tirerTaches();
  it('jamais deux taches l’une sur l’autre, éclaboussures comprises', () => {
    const tri = [...T].sort((a, b) => a[0] - b[0]); let min = Infinity;
    for (let i = 0; i < tri.length; i++) for (let j = i + 1; j < tri.length && tri[j][0] - tri[i][0] < 3.2; j++) min = Math.min(min, Math.hypot(tri[i][0] - tri[j][0], tri[i][1] - tri[j][1]) - (tri[i][2] + tri[j][2]) * PORTEE_TACHE);
    expect(min).toBeGreaterThan(0.15);
    for (const t of T) { const D = (x: number, y: number) => Math.hypot(x - t[0], y - t[1]) / t[2];
      for (const [x, y] of contourTache(t)) expect(D(x, y)).toBeLessThan(1.6); for (const [x, y, q] of eclaboussures(t)) expect(D(x, y) + q * 1.15 / t[2]).toBeLessThan(PORTEE_TACHE + 0.05); }
  });
  it('un contour inégal, jamais un rond ; fond léger, et creux sous un cerne au-dessus de 26 cm', () => {
    for (const t of T) { const d = contourTache(t).map(([x, y]) => Math.hypot(x - t[0], y - t[1])); expect(Math.max(...d) / Math.min(...d)).toBeGreaterThan(1.6); expect(t[4]).toBeLessThanOrEqual(0.14); expect(t[8]).toBe(t[3] !== '240,236,224' && t[2] > TACHE.rcerne); }
    expect(T.filter(t => t[8]).length).toBeGreaterThan(300); expect(TACHE.fond[1] * TACHE.creux).toBeLessThan(0.06);
  });
  it('aux pieds du joueur en (0 ; 46) et aux deux autres places du relevé, aucun aplat sombre', () => {
    const dedans = (x: number, y: number, c: [number, number][]) => { let k = false; for (let i = 0, j = c.length - 1; i < c.length; j = i++) if (c[i][1] > y !== c[j][1] > y && x < (c[j][0] - c[i][0]) * (y - c[i][1]) / (c[j][1] - c[i][1]) + c[i][0]) k = !k; return k; };
    for (const [cx, cy] of [[0, 46], [-2, -30], [-78, 55]]) { const P = T.filter(t => t[3] !== '240,236,224' && Math.hypot(t[0] - cx, t[1] - cy) < 6).map(t => [contourTache(t), t[4] * (t[8] ? TACHE.creux : 1)] as const); expect(P.length).toBeGreaterThan(1);
      for (let x = cx - 4; x <= cx + 4; x += 0.1) for (let y = cy - 4; y <= cy + 4; y += 0.1) { let o = 0; for (const [c, a] of P) if (dedans(x, y, c)) o += a; expect(o).toBeLessThan(0.15); } }
  });
  it('fissures des dalles : trois segments au plus (en serpentin de 5 m, une traînée d’ombre)', () => {
    traits.length = 0; const g = contexte() as CanvasRenderingContext2D;
    peindreSolVie({ c: g, s: 9, X: x => x, Y: y => y, poly() {} });
    const f = traits.filter(t => t.style.startsWith('rgba(34,32,34')); expect(f.length).toBe(14); expect(Math.max(...f.map(t => t.points))).toBeLessThanOrEqual(3); expect(Math.min(...f.map(t => t.points))).toBeGreaterThan(1);
  });
});
