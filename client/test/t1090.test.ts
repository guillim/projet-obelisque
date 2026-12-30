// T1090 — heure dorée (adoptée le 30 déc.) : la lumière de jour voulue, et la nuit du festival et Noël restés à leurs valeurs.
// Sans navigateur : les vrais modules et les vraies bascules de monde. Les instantanés de nuit et de Noël ont été relevés sur `main`
// avant l'adoption (514977be1 + fusion, même fonction `monde`) : ils ne changent que si l'on veut changer la nuit ou Noël.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { GENS, GENS_DORES } from '../src/personnages/gens-dores';

const SOURCES = import.meta.glob('../src/**/*.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const contexte = (): unknown => { const e: Record<string, unknown> = {}, donnees = (_x: number, _y: number, w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }), degrade = () => ({ addColorStop() { /* rien */ } });
  const m: Record<string, unknown> = { getImageData: donnees, createImageData: (w: number, h: number) => donnees(0, 0, w, h), createRadialGradient: degrade, createLinearGradient: degrade, measureText: () => ({ width: 10 }) };
  return new Proxy(e, { get: (t, k: string) => k in t ? t[k] : m[k] ?? (() => undefined), set: (t, k: string, v) => { t[k] = v; return true; } }); };
(globalThis as { document?: unknown }).document ??= { createElement: () => { let c: unknown; return { width: 0, height: 0, getContext: () => c ??= contexte() }; } };
const S = await import('../src/soleil'), { AIR, AIR_PARS, voileAir, couleurAir } = await import('../src/decor/air'), CIEL = await import('../src/decor/ciel');
const NUIT_M = await import('../src/decor/nuit'), { NOEL } = await import('../src/decor/noel'), FEUILLAGE = await import('../src/decor/feuillage');

/** La scène allumée comme `decor/ciel.ts` le fait, avec la pièce du décor qui retient les deux lumières, comme en jeu. */
const J = (S as unknown as { LUMIERES_JOUR?: typeof S.JOUR }).LUMIERES_JOUR ?? S.JOUR;
const scene = new THREE.Scene(), rendu = { toneMappingExposure: S.TONS.expo } as THREE.WebGLRenderer;
scene.fog = new THREE.Fog(CIEL.HAZE, -AIR.debut, AIR.moitie * AIR.moitie); scene.environmentIntensity = J.env;
const sun = new THREE.DirectionalLight(J.soleil, J.soleilI), hemi = new THREE.HemisphereLight(J.ciel, J.sol, J.hemiI); scene.add(sun, hemi);
NUIT_M.nuit({ scene, renderer: rendu, sun, maj: [] } as unknown as Parameters<typeof NUIT_M.nuit>[0]);
const r6 = (v: number): number => +v.toFixed(6);
/** Tout ce que la bascule d'un monde pose et que les matériaux lisent : lumières, brouillard, exposition, uniformes partagés, feuillage, fonction de tons. */
function monde(L: 'nuit' | 'noel' | 'jour'): string {
  NUIT_M.eclairer(scene, rendu, L === 'nuit' ? NUIT_M.NUIT : L === 'noel' ? NOEL : null);
  const fog = scene.fog as THREE.Fog, F = FEUILLAGE.LUM as unknown as Record<string, { value: THREE.Vector3 }>;
  return JSON.stringify({ expo: rendu.toneMappingExposure, fog: [fog.color.getHex(), fog.near, fog.far], sun: [sun.color.getHex(), r6(sun.intensity)], hemi: [hemi.color.getHex(), hemi.groundColor.getHex(), r6(hemi.intensity)], env: r6(scene.environmentIntensity),
    ombre: S.OMBRE_SOL.value.map(r6), sol: [...S.SOL_SOLEIL.value].map(r6), reflet: [...S.SOL_REFLET.value].map(r6), pierre: S.PIERRE_SOLEIL.value.map(r6), fonce: [S.SOL_FONCE.value.map(r6), S.SOL_FONCE2.value.map(r6)], vecu: S.SOL_VECU.value.map(r6),
    feuillage: Object.keys(F).sort().map(k => [k, r6(F[k].value.x), r6(F[k].value.y), r6(F[k].value.z)]),
    tons: [[0.02, 0.03, 0.05], [0.2, 0.18, 0.15], [0.6, 0.5, 0.4], [1.4, 1.2, 0.9]].map(c => S.tons(c, rendu.toneMappingExposure).map(r6)) });
}

const NUIT_AVANT = '{"expo":0.4536,"fog":[2037808,40,620],"sun":[11847423,1.7],"hemi":[2898544,14188648,5.2],"env":0.096,"ombre":[0.5,0.54,0.62],"sol":[1,1,1],"reflet":[2,2,2],"pierre":[1,1,1],"fonce":[[0.62,0.52,0.34,2],[0,0,0]],"vecu":[0.488,0.8],"feuillage":[["ciel",0.047093,0.114361,2.470943],["lampes",0.07,0.038,0.012],["sol",0.13405,0.050412,0.0307],["soleil",0.06915,0.109898,0.812354]],"tons":[[0.000493,0.004837,0.013526],[0.049241,0.040586,0.027604],[0.22024,0.177209,0.134178],[0.578303,0.490135,0.357882]]}';
const NOEL_AVANT = '{"expo":0.74,"fog":[6254502,45,520],"sun":[13819647,2.3],"hemi":[8823524,10790604,2.8],"env":0.252,"ombre":[0.52,0.58,0.7],"sol":[1,1,1],"reflet":[2,2,2],"pierre":[1,1,1],"fonce":[[0.62,0.52,0.34,2],[0,0,0]],"vecu":[1,0],"feuillage":[["ciel",0.571467,0.848122,1.516829],["lampes",0,0,0],["sol",1.114929,1.370072,2.060177],["soleil",0.471812,0.534238,0.732712]],"tons":[[0.001029,0.006735,0.018917],[0.077593,0.068124,0.053775],[0.312155,0.255979,0.200287],[0.821162,0.697881,0.513866]]}';
// T1124 : ombre du sol, relevé, gain du sol et feuillage de jour changés ; le reste est celui de l'adoption
const JOUR_ADOPTE = '{"expo":1.54,"fog":[11453914,-40,313600],"sun":[16768162,3.5],"hemi":[11585788,14467216,0.5],"env":0.6,"ombre":[0.145,0.172,0.23],"sol":[0.99,1.02,0.985],"reflet":[1.48,1.52,1.66],"pierre":[1.157,1.26425,1.443],"fonce":[[-0.14,-0.21,-0.2,2],[1.53,1.34,0.95]],"vecu":[0.84,0.2],"feuillage":[["ciel",0.066903,0.111369,0.28888],["lampes",0,0,0],["sol",0.191913,0.169096,0.135936],["soleil",1.51509,0.908051,0.845997]],"tons":[[0.003012,0.011756,0.032943],[0.126992,0.117781,0.102694],[0.737585,0.589176,0.430717],[0.92094,0.779232,0.567359]]}';
const lin = (hex: number): number[] => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };

describe('T1090 : la nuit du festival et Noël ne bougent pas', () => {
  it('mêmes lumières, brouillard, exposition, uniformes, feuillage et fonction de tons qu\'avant l\'adoption ; le jour doré revient après', () => {
    expect(monde('nuit')).toBe(NUIT_AVANT); expect(monde('noel')).toBe(NOEL_AVANT); expect(monde('jour')).toBe(JOUR_ADOPTE);
    expect(monde('nuit')).toBe(NUIT_AVANT); expect(monde('jour')).toBe(JOUR_ADOPTE); expect(monde('noel')).toBe(NOEL_AVANT); expect(monde('jour')).toBe(JOUR_ADOPTE);
  });
  it('ce à quoi le cuit et la nuit se rapportent garde ses valeurs de T91 ; Noël et la nuit sont sous l\'exposition où la teinte dorée commence', () => {
    expect(S.JOUR).toEqual({ soleil: 0xffe9c8, soleilI: 3.1, ciel: 0xc2d4f6, sol: 0xd0c0a0, hemiI: 0.5, env: 0.6 }); expect(S.OMBRE_JOUR).toEqual([0.19, 0.21, 0.26]);
    expect(S.SOL_SOLEIL_JOUR).toEqual(S.teinteGranit(15)); expect(S.PIERRE_FROID).toBe(0.11); expect(S.TONS.froid).toEqual([0.94, 0.985, 1.08]); expect(S.TONS.chaud).toEqual([1, 0.99, 0.97]);
    expect(NOEL.expo).toBeLessThan(1); expect(S.TONS.expoNuit).toBeLessThan(1); expect(S.glslTons()).toContain('clamp( toneMappingExposure * 4.0 - 4.0, 0.0, 1.0 )');
    for (const expo of [S.TONS.expoNuit, NOEL.expo, 1]) expect(Math.min(1, Math.max(0, expo * 4 - 4))).toBe(0);
  });
  it('les gens : chaque terme ajouté est multiplié par `uJour`, que le jour seul met à 1', () => {
    const lignes = GENS_DORES.split('\n').filter(l => /outgoingLight (\+)?=/.test(l));
    expect(lignes.length).toBe(3); for (const l of lignes) expect(l).toContain('uJour');
    expect(GENS_DORES.startsWith('#if NUM_DIR_LIGHTS > 0')).toBe(true); expect(GENS.lisere).toBeGreaterThan(0.5);
    expect(SOURCES['../src/personnages/materiaux.ts']).toContain('LUM.uJour.value = scene.fog instanceof THREE.Fog && scene.fog.near < 0 ? 1 : 0;');
  });
  it('l\'interrupteur d\'essai a disparu des sources', () => {
    for (const [f, s] of Object.entries(SOURCES)) { expect(/DOREE\b|\?doree|decor\/doree/.test(s), f).toBe(false); }
  });
});

describe('T1090 : la lumière de jour adoptée', () => {
  it('soleil plus doré à luminance égale, ombre du sol plus bleue, teinte du jour creusée', () => {
    const sa = lin(S.JOUR.soleil), sb = lin(J.soleil), lum = (c: number[], i: number) => (0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]) * i, k = lum(sb, J.soleilI) / lum(sa, S.JOUR.soleilI);
    expect(J).toEqual({ soleil: 0xffdca2, soleilI: 3.5, ciel: 0xb0c8fc, sol: 0xdcc090, hemiI: 0.5, env: 0.6 });
    expect(sb[0] / sb[2]).toBeGreaterThan(sa[0] / sa[2] * 1.4); expect(k).toBeGreaterThan(0.97); expect(k).toBeLessThan(1.03);
    expect(S.OMBRE_DU_JOUR[2] / S.OMBRE_DU_JOUR[0]).toBeGreaterThan(S.OMBRE_JOUR[2] / S.OMBRE_JOUR[0] * 1.1);
    // la teinte : une haute lumière neutre sort dorée, une ombre neutre bleue
    const clair = S.tons([1.2, 1.2, 1.2]), sombre = S.tons([0.03, 0.03, 0.03]);
    expect(clair[0] / clair[2]).toBeGreaterThan(1.1); expect(sombre[2] / sombre[0]).toBeGreaterThan(1.2);
  });
  it('dalles au soleil : plus dorées qu\'avant de quelques niveaux seulement, et dorées plutôt que saumon (le vert ne passe pas plus bas sous le milieu)', () => {
    // un granit gris sous le soleil (à 30°, cosinus 0,5), l'appoint du ciel et la teinte du sol, passé par la fonction de tons : le même
    // modèle avec la lumière de T91 sert de repère (le modèle, sans reflet ni grain, donne + 13 ; à l'écran les dalles mesurées sont passées de 6–11 à 11–19 de rouge − bleu)
    const dalle = (L: typeof S.JOUR, teinte: readonly number[], a: number): number[] => { const so = lin(L.soleil).map(v => v * L.soleilI * 0.5 / Math.PI), ci = lin(L.ciel).map(v => v * L.hemiI / Math.PI * 0.5);
      return S.tons(so.map((v, i) => a * (v * teinte[i] + ci[i]))).map(v => S.srgb(v) * 255); };
    const milieu = (e: number[]) => e[1] - (e[0] + e[2]) / 2;
    for (const a of [0.42, 0.5, 0.58]) { const avant = dalle(S.JOUR, S.SOL_SOLEIL_JOUR, a), e = dalle(J, S.SOL_SOLEIL_DU_JOUR, a), saumon = dalle(J, S.teinteGranit(11), a);
      expect(e[0] - e[2] - (avant[0] - avant[2])).toBeGreaterThan(2); expect(e[0] - e[2] - (avant[0] - avant[2])).toBeLessThan(16);
      expect(Math.abs(e[1] - avant[1])).toBeLessThan(6); expect(milieu(e)).toBeGreaterThan(milieu(avant) - 1);
      // la teinte rouge / bleu de `teinteGranit`, essayée d'abord, tirait au saumon : plus de rouge − bleu et un vert plus bas
      expect(milieu(e)).toBeGreaterThan(milieu(saumon) + 1.5); expect(e[0] - e[2]).toBeLessThan(saumon[0] - saumon[2]); }
  });
  it('feuillage de jour : cimes plus dorées sans vert de plus, appoint du ciel plus bleu', () => {
    const s = S.rapportDore('soleil'), c = S.rapportDore('ciel');
    expect(s[0]).toBeGreaterThan(1.08); expect(s[1]).toBeLessThan(1.02); expect(s[1]).toBeGreaterThan(0.95); expect(s[2]).toBeLessThan(0.8); expect(c[2]).toBeGreaterThan(c[0]);
  });
  it('voile : doré et plus dense vers le soleil seulement, rien de plus de côté ni dos au soleil', () => {
    const base = (d: number): number => { const x = Math.max(d - AIR.debut, 0); return x * x / (x * x + AIR.moitie * AIR.moitie); };
    expect(AIR.froid).toEqual([174, 197, 218]); expect(AIR.chaud).toEqual([239, 220, 162]); expect(AIR.soleil).toBe(0.88);
    expect(couleurAir(-1)[2]).toBeGreaterThan(couleurAir(-1)[0] + 40); expect(couleurAir(1)[0]).toBeGreaterThan(couleurAir(1)[2] + 60);
    for (const d of [60, 150, 250, 400, 900]) { expect(voileAir(d, 0)).toBe(base(d)); expect(voileAir(d, -1)).toBe(base(d)); expect(voileAir(d)).toBe(base(d)); expect(voileAir(d, 1)).toBeGreaterThan(base(d) * (d <= 400 ? 2 : 1.3)); expect(voileAir(d, 1)).toBeLessThan(1); }
    // ni lointain lavé près de nous, ni mur : moins de 1,5 % à 60 m et moins des deux tiers à 250 m, même face au soleil
    expect(voileAir(60, 1)).toBeLessThan(0.015); expect(voileAir(250, 1)).toBeLessThan(0.67);
    expect(AIR_PARS).toContain('fogFar * ( 1.0 - 0.8800 * a * a'); expect(AIR_PARS).not.toMatch(/exp\(|pow\(|texture/);
    // jumelle du GLSL, en simple précision
    const f = Math.fround, glsl = (d: number, cos: number) => { let x = f(Math.max(f(d - AIR.debut), 0)); x = f(x * x); const a = Math.max(cos, 0); return f(x / f(x + f(f(AIR.moitie * AIR.moitie) * f(1 - f(0.88 * a * a))))); };
    for (const d of [60, 150, 250, 400, 900]) for (const cos of [-1, 0, 0.5, 1]) expect(Math.abs(glsl(d, cos) - voileAir(d, cos))).toBeLessThan(1e-6);
  });
  it('ciel photo : le bleu prend le dégradé de T295, un nuage clair sort crème sous son blanc, son dessous mauve', () => {
    const { pixelDore, partNuage } = CIEL, d = [0.6, 0.75, 0.95];
    const bleu = [88, 138, 212]; expect(partNuage(bleu[0], bleu[1], bleu[2])).toBe(0);
    for (const cos of [-1, 0, 1]) pixelDore(bleu, d, cos).forEach((v, i) => expect(v).toBeCloseTo(bleu[i] * d[i], 9));
    const blanc = [244, 244, 246], gris = [176, 178, 184]; expect(partNuage(blanc[0], blanc[1], blanc[2])).toBe(1);
    const c = pixelDore(blanc, d, 1), g = pixelDore(gris, d, 1), avant = blanc.map((v, i) => v * d[i]);
    expect(c[0] - c[2]).toBeGreaterThan(15); expect(c[0]).toBeGreaterThan(avant[0] * 1.2); for (const v of c) expect(v).toBeLessThan(200);
    expect(g[2]).toBeGreaterThan(g[0] + 8); expect(g[2]).toBeGreaterThan(g[1]);
    const dos = pixelDore(blanc, d, -1); expect(dos[0] - dos[2]).toBeGreaterThan(2); expect(dos[0] - dos[2]).toBeLessThan(c[0] - c[2]);
    expect(CIEL.CIEL.map(l => l[2])).toEqual([[239, 220, 162], [250, 228, 184], [246, 226, 190], [226, 214, 196], [176, 188, 208], [118, 152, 204], [64, 114, 190], [34, 74, 150]]);
  });
});
