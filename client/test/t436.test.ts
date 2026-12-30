// T436 : de jour le sol a du clair et du sombre à l'échelle de 5 à 30 m. L'ombre des nuages est calculée ici comme par le shader.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { WORLD } from '@shared/world';
import { poserAir } from '../src/decor/air';
import { carteNuages, glisserNuages, NUAGE_U, NUAGES, nuagesDeJour, poserNuages, surPlat } from '../src/decor/nuages';
import { OMBRE_JOUR, solVecu, srgb, tons } from '../src/soleil';

const SOURCES = import.meta.glob(['../src/personnages/{materiaux,silhouettes}.ts', '../src/effects.ts'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const APLATS = import.meta.glob('../src/decor/{sol,fusion}.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const T = NUAGES.tuile, N = NUAGES.px, carte = carteNuages(), pas = T / N;
const lu = (x: number, y: number) => { const u = x / pas - 0.5, v = y / pas - 0.5, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, t = (p: number, q: number) => carte[((q % N + N) % N) * N + (p % N + N) % N] / 255;
  return (t(i, j) * (1 - a) + t(i + 1, j) * a) * (1 - b) + (t(i, j + 1) * (1 - a) + t(i + 1, j + 1) * a) * b; };
// ton à l'écran (0 à 1) d'une dalle claire (luminance cuite 0,78, linéaire 0,56) au point (x, y)
const [vx, vy] = solVecu('jour'), DALLE = 0.56 * (vx + vy * 0.78), AVANT = 0.56 * 0.75;   // le gain du jour de T295, avant les nuages
const ecran = (l: number) => srgb(tons([l, l, l])[1]);
const ton = (x: number, y: number, force: number, dalle: number) => ecran(dalle * (OMBRE_JOUR[1] + (1 - OMBRE_JOUR[1]) * (1 - force * lu(x, y))));
/** Écart de ton du sol devant soi, de 2 à 30 m et sur 80° : moyenne sur tous les points de vue de la tuile, et part de ceux qui en voient assez. */
function vues(force: number, dalle: number): { ecart: number; part: number } {
  let som = 0, ok = 0, n = 0;
  for (let x = 4; x < T; x += 16) for (let y = 4; y < T; y += 16) for (let h = 0; h < 6; h += 1.571) {
    const v: number[] = []; for (let d = 2; d <= 30; d += 4) for (const e of [-0.7, -0.35, 0, 0.35, 0.7]) v.push(ton(x + d * Math.cos(h + e), y + d * Math.sin(h + e), force, dalle));
    const m = v.reduce((a, b) => a + b) / v.length, s = Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / v.length); som += s; n++; if (s > 0.05) ok++; }
  return { ecart: som / n, part: ok / n };
}
describe('T436 : clair et sombre à grande échelle', () => {
  it('le sol devant soi varie d\'au moins 0,09 de luminance d\'écran en moyenne, depuis presque partout ; sans nuage, de rien', () => {
    const v = vues(NUAGES.force, DALLE); expect(v.ecart).toBeGreaterThan(0.09); expect(v.part).toBeGreaterThan(0.75);
    expect(vues(0, DALLE).ecart).toBeLessThan(1e-6); expect(vues(0, AVANT).part).toBe(0);
  });
  it('le soleil monte, l\'ombre descend, la moyenne tient', () => {
    const soleil = ecran(DALLE), ombre = ecran(DALLE * (OMBRE_JOUR[1] + (1 - OMBRE_JOUR[1]) * (1 - NUAGES.force))), avant = ecran(AVANT);
    let m = 0, c = 0; for (let y = 1; y < T; y += 4) for (let x = 1; x < T; x += 4) { m += ton(x, y, NUAGES.force, DALLE); c++; }
    expect(soleil / avant).toBeGreaterThan(1.1); expect(ombre / avant).toBeLessThan(0.85); expect(Math.abs(m / c / avant - 1)).toBeLessThan(0.06);
  });
  it('un quart à deux cinquièmes de la place à l\'ombre ; ni miette ni bord franc : une tache nette se lirait comme une ombre sans objet', () => {
    let s = 0, raide = 0; for (let k = 0; k < carte.length; k++) { s += carte[k] / 255; const i = k % N, j = Math.floor(k / N); raide = Math.max(raide, Math.abs(carte[k] - carte[j * N + (i + 1) % N]), Math.abs(carte[k] - carte[((j + 1) % N) * N + i])); }
    expect(s / carte.length).toBeGreaterThan(0.25); expect(s / carte.length).toBeLessThan(0.4);
    // au plus 40 % du passage par texel de 2,5 m : 5 m de fondu au moins
    expect(raide / 255 / pas).toBeLessThan(0.2);
    // surface de chaque tache de soleil ou d'ombre (seuil à mi-hauteur), en m²
    const vu = new Uint8Array(N * N); let petit = Infinity;
    for (let k = 0; k < N * N; k++) { if (vu[k]) continue; const o = carte[k] > 127, pile = [k]; vu[k] = 1; let n = 0;
      while (pile.length) { const c = pile.pop()!, i = c % N, j = Math.floor(c / N); n++; for (const v of [j * N + (i + 1) % N, j * N + (i + N - 1) % N, ((j + 1) % N) * N + i, ((j + N - 1) % N) * N + i]) if (!vu[v] && carte[v] > 127 === o) { vu[v] = 1; pile.push(v); } }
      petit = Math.min(petit, n * pas * pas); }
    expect(petit).toBeGreaterThan(75);
  });
  it('la tuile se referme sans couture et ne revient pas deux fois dans la place', () => {
    expect(T).toBeGreaterThan(2 * WORLD.halfW); expect(T).toBeGreaterThan(2 * WORLD.halfH);
    let bord = 0, dedans = 0; for (let j = 0; j < N; j++) { bord += Math.abs(carte[j * N] - carte[j * N + N - 1]); dedans += Math.abs(carte[j * N + 40] - carte[j * N + 39]); }
    expect(bord).toBeLessThan(dedans * 2.5);
  });
  it('les nuages glissent sans saut, au pas ; la nuit et à Noël le facteur vaut exactement 1', () => {
    const u = NUAGE_U.uNuage.value, v = Math.hypot(...NUAGES.vent); let max = 0;
    for (let t = 0; t < 700; t += 0.5) { glisserNuages(t); const a = [u[1], u[2]]; glisserNuages(t + 1 / 60); max = Math.max(max, ...a.map((p, i) => { const d = Math.abs(u[i + 1] - p); return Math.min(d, 1 - d) * T; })); expect(u[1]).toBeLessThanOrEqual(1); expect(u[1]).toBeGreaterThanOrEqual(0); }
    expect(v).toBeLessThan(1.8); expect(max).toBeLessThan(v / 60 + 1e-3);
    nuagesDeJour(false); expect(u[3]).toBe(0); expect(1 - u[3] * 1).toBe(1); nuagesDeJour(true); expect(u[3]).toBeCloseTo(NUAGES.force, 6);
  });
});
describe('T436 : tout ce qui est éclairé lit le même nuage', () => {
  const nus = () => { const b = { ...THREE.ShaderChunk } as unknown as Record<string, string>; poserAir(b); return b; }, lib = () => ({ standard: { uniforms: {} }, physical: { uniforms: {} }, lambert: { uniforms: {} } }) as Record<string, { uniforms: Record<string, unknown> }>;
  it('une lecture par pixel au plus, au sol seulement ; une par sommet ailleurs ; posé deux fois, rien de plus', () => {
    const b = nus(), l = lib(); poserNuages(b, l); const une = { ...b }; poserNuages(b, l); expect(b).toEqual(une);
    expect(b.lights_fragment_begin.match(/texture2D\( uNuages/g)).toHaveLength(1); expect(b.lights_fragment_begin).toMatch(/#ifdef NUAGE_PIXEL\s+directLight\.color \*= [^\n]+\n\s+#elif defined\( USE_FOG \)\s+directLight\.color \*= vAir\.z;/);
    expect(b.fog_vertex.match(/texture2D\( uNuages/g)).toHaveLength(1);
    for (const k of ['standard', 'physical', 'lambert']) { expect(l[k].uniforms.uNuage).toBe(NUAGE_U.uNuage); expect(l[k].uniforms.uNuages).toBe(NUAGE_U.uNuages); }
  });
  it('un grand aplat garde sa marque : passée en paramètre, Three.js l\'ignore sur un matériau Lambert', () => {
    expect(surPlat(new THREE.MeshLambertMaterial({ vertexColors: true })).defines).toEqual({ NUAGE_PLAT: 1 });
    for (const f of ['sol', 'fusion']) expect(APLATS[`../src/decor/${f}.ts`]).toMatch(/surPlat\((lam|new THREE\.MeshLambertMaterial)\(/);
  });
  it('un bloc de Three.js qui change est signalé, au lieu de perdre les nuages en silence', () => {
    for (const k of ['lights_fragment_begin', 'lights_pars_begin', 'fog_vertex', 'fog_pars_vertex']) { const b = nus(); b[k] = '// autre'; expect(() => poserNuages(b, lib()), k).toThrow(/nuages/); }
  });
  it('cloné avec les uniformes d\'un matériau, le nuage reste le même (glisse et force partagées)', () => {
    const c = THREE.UniformsUtils.clone(NUAGE_U); expect(c.uNuage.value).toBe(NUAGE_U.uNuage.value); expect(c.uNuages.value).toBe(NUAGE_U.uNuages.value);
  });
  it('les gens, leurs silhouettes au loin et la poussière, qui ne passent pas par les lumières de Three.js, le lisent aussi', () => {
    for (const [f, p] of [['personnages/materiaux', 'wp'], ['personnages/silhouettes', 'wp'], ['effects', 'c']]) { const s = SOURCES[`../src/${f}.ts`]; expect(s, f).toContain(`\${nuageEnHaut('${p}')}`); expect(s, f).toContain('...NUAGE_U'); }
  });
});
