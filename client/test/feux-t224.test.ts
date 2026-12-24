// T224 (B315) — la lumière d'une épave qui brûle : au sol sans creux, sur les personnes de tous les niveaux, sans éclair ni reste ; et
// la tôle qui rougeoie aussi sur la monoplace et la moto.
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
// canevas factice : rien n'est dessiné
const ctx2d = () => new Proxy({ createImageData: (w: number, h: number) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }), createRadialGradient: () => ({ addColorStop() {} }) } as Record<string, unknown>,
  { get: (o, k: string) => o[k] ?? (() => undefined), set: () => true });
(globalThis as unknown as Record<string, unknown>).document ??= { createElement: () => ({ width: 0, height: 0, style: {}, getContext: ctx2d, addEventListener() {} }) };
const { buildFleet, ROUGE_EPAVE } = await import('../src/cars');
const { buildExplosions } = await import('../src/explosion');
const { FEUX, FEUX_FORCE, FEUX_GLSL, FEUX_N, FEUX_PORTEE, vacille } = await import('../src/personnages/feux');
const { ombreRecue, crowdMat } = await import('../src/personnages/materiaux');

type Sh = { uniforms: Record<string, THREE.IUniform>; vertexShader: string; fragmentShader: string };
const nu = (l: { vertexShader: string; fragmentShader: string }): Sh => ({ uniforms: {}, vertexShader: l.vertexShader, fragmentShader: l.fragmentShader });
const PAS = 13, GENRE = 10;
/** Lueurs d'épave au sol vivantes à l'instant t : âge, durée, place. */
const lueurs = (scene: THREE.Scene, t: number) => { let d: Float32Array | null = null;
  scene.traverse(o => { const a = (o as THREE.Mesh).geometry?.attributes.aGenre as THREE.InterleavedBufferAttribute | undefined; if (a) d = a.data.array as Float32Array; });
  const out: { a: number; s: number; x: number }[] = []; const D = d!;
  for (let o = 0; o < D.length; o += PAS * 4) if (D[o + GENRE] === 4) { const a = (t - D[o + 6]) / D[o + 7]; if (a >= 0 && a < 1) out.push({ a, s: D[o + 8], x: D[o] }); } return out; };

describe('lueur au sol (B315)', () => {
  it('une épave qui brûle éclaire le sol sans creux ni saut ; elle suit l\'épave qui glisse', () => {
    const scene = new THREE.Scene(), fx = buildExplosions(scene), fondu = (a: number) => Math.min(1, Math.min(a, 1 - a) / 0.12);
    let avant = -1, x = 10;
    for (let k = 0; k < 720; k++) { const now = 1000 + k * 1000 / 120, v = k > 480 ? 4 : 0; x += v / 120;
      fx.epave(3, x, 5, 0, 0, true, 10, now); fx.update(now);
      const l = lueurs(scene, k / 120), somme = l.reduce((s, q) => s + fondu(q.a), 0); expect(l.length).toBeLessThanOrEqual(2);
      if (k > 30) { expect(somme, `image ${k}`).toBeGreaterThan(0.85); expect(somme).toBeLessThan(1.15); expect(Math.abs(somme - avant)).toBeLessThan(0.12); for (const q of l) expect(Math.abs(q.x - (x + 1.35))).toBeLessThan(0.05); }
      avant = somme; }
  });
  it('vacillement doux : ±17 % au plus, jamais plus de 3 % d\'une image à l\'autre à 60 images par seconde', () => {
    let lo = 9, hi = 0, saut = 0; for (let k = 0; k < 6000; k++) { const v = vacille(k / 60); lo = Math.min(lo, v); hi = Math.max(hi, v); saut = Math.max(saut, Math.abs(v - vacille((k + 1) / 60))); }
    expect(lo).toBeGreaterThan(0.82); expect(hi).toBeLessThan(1.18); expect(hi - lo).toBeGreaterThan(0.2); expect(saut).toBeLessThan(0.032);
  });
});

describe('lumière sur les personnes (B315)', () => {
  it('les feux montent en une demi-seconde, s\'éteignent quand l\'épave part, quatre au plus, rien sans épave', () => {
    const fx = buildExplosions(new THREE.Scene()); fx.update(0); fx.update(50000); for (let k = 0; k < 9; k++) fx.update(60000 + k * 100); fx.update(60984); expect(FEUX.uFeuxN.value).toBe(0);
    let t = 61000, avant = 0; const image = (n: number) => { for (let c = 0; c < n; c++) fx.epave(c, c * 5, 0, 0, 0, true, 10, t); fx.update(t); t += 1000 / 60; };
    for (let k = 0; k < 60; k++) { image(1); const w = FEUX.uFeuxN.value ? FEUX.uFeux.value[0].w : 0; expect(Math.abs(w - avant)).toBeLessThan(FEUX_FORCE * 0.08); avant = w; }
    expect(FEUX.uFeuxN.value).toBe(1); expect(avant).toBeGreaterThan(FEUX_FORCE * 0.8); expect(FEUX.uFeux.value[0].x).toBeCloseTo(1.35, 2);
    for (let k = 0; k < 60; k++) image(7); expect(FEUX.uFeuxN.value).toBe(FEUX_N);
    for (let k = 0; k < 60; k++) image(0); expect(FEUX.uFeuxN.value).toBe(0);
  });
  it('la formule du nuanceur, exécutée : forte à côté, éteinte à la portée, sans marche ; plus forte de face que de dos', () => {
    const corps = /e \+= ([^;]+);/.exec(FEUX_GLSL)![1], att = /k = (max[^;]+);/.exec(FEUX_GLSL)![1];
    const f = new Function('r2', 'cosinus', `const max = Math.max, k = ${att}; return ${corps.replace('uFeux[ i ].w', String(FEUX_FORCE)).replace('dot( n, d ) * inversesqrt( r2 + 1e-4 )', 'cosinus')};`) as (r2: number, c: number) => number;
    expect(f(4, 1)).toBeGreaterThan(1); expect(f(4, 1)).toBeGreaterThan(2 * f(4, -1)); expect(f(FEUX_PORTEE ** 2, 1)).toBeLessThan(1e-3); expect(f(400, 1)).toBe(0);
    for (let r = 1; r < 12; r += 0.05) expect(f(r * r, 1)).toBeGreaterThanOrEqual(f((r + 0.05) ** 2, 1));
  });
  it('reçue par les corps proches et la foule, au sommet : le pixel n\'a qu\'une addition déjà payée', () => {
    const pres = nu(THREE.ShaderLib.standard); ombreRecue(pres);
    expect(pres.vertexShader).toContain('vFeu = feuRecu( transformed, objectNormal );'); expect(pres.uniforms.uFeux).toBe(FEUX.uFeux); expect(pres.uniforms.uFeuxN).toBe(FEUX.uFeuxN);
    expect(pres.fragmentShader).toContain('getAmbientLightIrradiance( vFeu )'); expect(pres.fragmentShader).not.toContain('getAmbientLightIrradiance( ambientLightColor )'); expect(pres.fragmentShader).not.toContain('uFeux');
    const f = nu(THREE.ShaderLib.basic); crowdMat(new THREE.DataTexture(new Float32Array(4), 1, 1), [0.2, 0.2, 0.1], new THREE.Scene(), new THREE.Vector2(), new THREE.Vector3()).onBeforeCompile(f as never, null as never);
    expect(f.vertexShader).toContain('vLit += feuRecu( wp, wn ) * RECIPROCAL_PI;'); expect(f.uniforms.uFeux).toBe(FEUX.uFeux); expect(f.fragmentShader).not.toContain('uFeux');
  });
});

describe('tôle qui rougeoie sur la monoplace et la moto (B315)', () => {
  it('chaque modèle porte son rouge, et le nuanceur en tire ses propres foyers', () => {
    const scene = new THREE.Scene(); buildFleet(scene, [0, 1, 2, 3], [0xffffff, 0xffffff, 0xffffff, 0xffffff]);
    const m = (scene.children as THREE.Mesh[]).map(o => o.material as THREE.Material).find(x => x.name === 'f1-laque')!, sh = nu(THREE.ShaderLib.standard); m.onBeforeCompile(sh as never, null as never);
    const src = /bool moto = ([^,]+), course = ([^;]+);\s*vec4 vf = ([^;]+);/.exec(sh.fragmentShader)!; expect(src).not.toBeNull();
    const f = new Function('vColor', 'vec4', `const moto = ${src[1]}, course = ${src[2]}; return ${src[3]};`) as (c: { r: number }, v: (...a: number[]) => number[]) => number[], de = (k: number) => f({ r: ROUGE_EPAVE[k] }, (...a) => a);
    expect(de(0)).toEqual(de(1)); expect(de(0)[0]).toBeGreaterThan(1);
    // moteur derrière le pilote sur la monoplace, au milieu sur la moto
    expect(de(2)[0]).toBeLessThan(-0.8); expect(Math.abs(de(3)[0])).toBeLessThan(0.3); for (const k of [0, 1, 2, 3]) expect(ROUGE_EPAVE[k]).toBeLessThan(0);
  });
});
