// T439 — vernis net des voitures proches (cars-vernis.ts) : ce que le pixel fait, à quelle distance, dans quel monde. Aucun navigateur.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { ShaderLib } from 'three';
import carsSource from '../src/cars.ts?raw';
import { buildFleet } from '../src/cars';
import { eclairer, NUIT } from '../src/decor/nuit';
import { NOEL } from '../src/decor/noel';
import { teinteProfonde, VERNIS, VERNIS_NET, VERNIS_PARS, VERNIS_U } from '../src/cars-vernis';

const image = (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h });
const ctx = () => new Proxy({ createLinearGradient: () => ({ addColorStop() {} }), createRadialGradient: () => ({ addColorStop() {} }), getImageData: (_x: number, _y: number, w: number, h: number) => image(w, h), createImageData: image, measureText: () => ({ width: 10 }) } as Record<string | symbol, unknown>,
  { get: (t, k) => (k in t ? t[k] : () => undefined), set: (t, k, v) => { t[k] = v; return true; } });
(globalThis as unknown as Record<string, unknown>).document ??= { createElement: () => ({ width: 0, height: 0, style: {}, getContext: ctx, addEventListener() {} }) };

const scene = new THREE.Scene(); buildFleet(scene, [0, 1, 2, 3, 0], [0xd8583f, 0x3f78c9, 0x1230a8, 0x0f9c50, 0xe8e6e1], 4, 4);
/** Fragment composé par le vrai crochet du matériau, et ses uniformes. */
const compose = (m: THREE.Material) => { const l = ShaderLib.standard, sh = { uniforms: {} as Record<string, unknown>, vertexShader: l.vertexShader, fragmentShader: l.fragmentShader }; m.onBeforeCompile(sh as never, null as never); return sh; };
const vernis = new Map<THREE.Material, ReturnType<typeof compose>>();
scene.traverse(o => { const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined; if (m?.isMeshStandardMaterial && !vernis.has(m) && m.customProgramCacheKey().includes('vernis|')) vernis.set(m, compose(m)); });
const lisse = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

describe('T439 : le vernis net', () => {
  it('est sur la peinture proche, les niveaux d\'une pièce et la laque de course, avec les mêmes uniformes partagés', () => {
    expect(vernis.size).toBe(4);
    for (const sh of vernis.values()) { expect(sh.fragmentShader.split('vernisNet(').length - 1).toBe(2); expect(sh.uniforms.uVerBas).toBe(VERNIS_U.uVerBas); expect(sh.uniforms.uLampes).toBe(VERNIS_U.uLampes); }
  });
  it('ne se calcule qu\'en deçà de `loin`, où il a déjà rejoint la couche floue : rien ne saute, le lointain ne le paie pas', () => {
    for (const sh of vernis.values()) {
      const m = /if \( vd < ([\d.]+) \) \{([\s\S]*?)\n   \}/.exec(sh.fragmentShader)!; expect(+m[1]).toBe(VERNIS_NET.loin); expect(m[2]).toContain('vernisNet(');
      const f = /, vf3, max\( bosse, smoothstep\( ([\d.]+), ([\d.]+), vd \) \) \)/.exec(m[2])!, part = (d: number) => (d < +m[1] ? 1 - lisse(+f[1], +f[2], d) : 0);
      expect(part(16)).toBe(1); for (let d = 0; d < 60; d += 0.2) expect(Math.abs(part(d + 0.2) - part(d))).toBeLessThan(0.031);
    }
  });
  it('s\'éteint sur une tôle enfoncée, reflet net et cœur du soleil, et ne change rien à une tôle intacte', () => {
    for (const sh of vernis.values()) {
      const g = sh.fragmentShader, b = /float bosse = smoothstep\( ([\d.]+), ([\d.]+), vBosse\.w \);/.exec(g)!, bosse = (w: number) => lisse(+b[1], +b[2], w); expect(g).toContain('varying vec4 vBosse;');
      const coeur = /vs \*= ([\d.]+) \+ ([\d.]+) \* \( 1\.0 - bosse \) \* vs \* vs \* vs \* vs;/.exec(g)!, terne = /radiance \* \( vf \* .+? \* \( 1\.0 - ([\d.]+) \* bosse \) \)/.exec(g)!;
      // intacte : 0 exactement, donc les valeurs de la tôle propre ; enfoncée : plus de trait net, un reflet flou affaibli mais présent
      expect(bosse(0)).toBe(0); expect(bosse(0.2)).toBe(1); expect(+coeur[2]).toBe(2); expect(1 - +terne[1]).toBeGreaterThan(0.3); expect(1 - +terne[1]).toBeLessThan(0.7);
      expect(g).toMatch(/vf3 = mix\( vernisNet\([\s\S]+?, vf3, max\( bosse, smoothstep\(/);
      // le cœur se calcule avant l'air : après, une tôle intacte changeait aussi
      expect(g.indexOf('float bosse =')).toBeLessThan(g.indexOf('vs *= vAir.z')); expect(g.indexOf('vs *= vAir.z')).toBeGreaterThan(0);
    }
  });
  it('lit une seule texture, derrière le test des lampes : aucune lecture de jour', () => {
    const lit = VERNIS_PARS.match(/texture2D\(|textureLod\(/g)!; expect(lit.length).toBe(1);
    expect(VERNIS_PARS.indexOf('texture2D(')).toBeGreaterThan(VERNIS_PARS.indexOf('if ( uVerK.y > 0.0 )')); expect(VERNIS.jour.lampes).toBe(0);
  });
  it('suit le monde et rend ses valeurs au jour', () => {
    const s = new THREE.Scene(); s.add(new THREE.DirectionalLight(0xffffff, 3), new THREE.HemisphereLight(0xffffff, 0x888888, 0.5)); s.fog = new THREE.Fog(0xffffff, -40, 100);
    const r = { toneMappingExposure: 1.54 } as THREE.WebGLRenderer, lu = () => [...VERNIS_U.uVerBas.value.toArray(), VERNIS_U.uVerK.value.y], att = (m: keyof typeof VERNIS) => [...VERNIS[m].bas, VERNIS[m].lampes];
    eclairer(s, r, NUIT); expect(lu()).toEqual(att('nuit')); eclairer(s, r, NOEL); expect(lu()).toEqual(att('noel')); eclairer(s, r, null); expect(lu()).toEqual(att('jour'));
  });
  it('silhouette de la place : entre 4 et 30 degrés, sans saut quand la voiture avance ; toits plus hauts au nord', () => {
    const cime = /float cime = ([^,]+), pal = ([^;]+);/.exec(VERNIS_PARS.replace(/sin\(([^)]*), /g, 'sin($1; '))!, suite = /float bord = ([^;]+);/.exec(VERNIS_PARS)![1];
    const f = new Function('a', 'nord', 't', 'sin', 'step', 'abs', 'mix', `const l = 1, P = { y: 0.8 }, cime = ${cime[1]}, pal = ${cime[2]}; return ${suite};`) as (...a: unknown[]) => number;
    const bord = (a: number, nord: number, t: number) => f(a, nord, t, Math.sin, (e: number, x: number) => (x < e ? 0 : 1), Math.abs, (x: number, y: number, k: number) => x + (y - x) * k);
    for (let a = -160; a < 160; a += 0.27) { const b = bord(a, 0, 112); expect(b).toBeGreaterThan(Math.sin(4 / 57.3)); expect(b).toBeLessThan(0.5); expect(Math.abs(bord(a + 0.27, 0, 112) - b)).toBeLessThan(0.006); }
    expect(bord(50, 1, 166)).toBeGreaterThan(1.5 * bord(0, 1, 166));
  });
});

describe('T439 : la teinte profonde', () => {
  const t = (h: number) => teinteProfonde(new THREE.Color(h)), c0 = (h: number) => new THREE.Color(h);
  it('approfondit les couleurs vives, laisse les gris, garde la dominante', () => {
    const r = t(0xd8583f), r0 = c0(0xd8583f); expect(r.g / r.r).toBeLessThan(0.3 * r0.g / r0.r); expect(r.r).toBeGreaterThan(0.5 * r0.r);
    for (const h of [0xe8e6e1, 0x8d9299, 0x808080]) { const a = t(h), b = c0(h); for (const k of ['r', 'g', 'b'] as const) expect(a[k] / b[k]).toBeGreaterThan(0.9); }
    for (const h of [0x3f78c9, 0x5aa469, 0x8e6fc9, 0x3fb3a6]) { const a = t(h), b = c0(h), rang = (c: THREE.Color) => [c.r, c.g, c.b].map((v, i) => [v, i]).sort((x, y) => x[0] - y[0]).map(v => v[1]); expect(rang(a)).toEqual(rang(b)); }
  });
  it('est posée une fois, avant le choix du niveau de détail', () => { expect(carsSource.match(/teinteProfonde\(/g)!.length).toBe(1); expect(carsSource.indexOf('teinteProfonde(')).toBeLessThan(carsSource.indexOf('mm.paint.setColorAt(')); });
});
