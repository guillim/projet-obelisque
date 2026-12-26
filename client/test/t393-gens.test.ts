// T393 : les personnes la nuit et dans le monde de Noël. Une seule ambiance pour tous les corps (la copie exacte de l'hémisphère de la
// scène hors de la nuit), un côté éclairé et un côté sombre la nuit, des couleurs vives en accent ; à Noël, plus de peau sous le col ;
// et le jour revient tel quel après chaque monde. Les formules des nuanceurs sont lues dans leur texte et exécutées ici.
import { describe, expect, it } from 'vitest';
// @ts-expect-error module Node, absent des types du client
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { NUIT } from '../src/decor/nuit';
import { banc } from './banc-pose';
import { FEUX, FEUX_GLSL } from '../src/personnages/feux';
import { FOULE, geometriesFoule } from '../src/personnages/foule';
import { FETE, FETE_GLSL, GENS_NUIT, GENS_U } from '../src/personnages/gens-nuit';
import { enBonnet, HIVER, HIVER_GLSL, HIVER_U, laineDe, LAINES } from '../src/personnages/hiver';
import { LAMPES, lampesNuit } from '../src/personnages/lampes';
import { crowdMat, LUM, suivreLumiere } from '../src/personnages/materiaux';
import { corpsMotif, coupeTenue, motifDe } from '../src/personnages/motifs';
import { cartesAttente, matProche } from '../src/personnages/proches';
import { BAS, BAS_FESTIVAL, BAS_HIVER, FESTIVAL, HAUTS, HAUTS_FESTIVAL, HAUTS_HIVER, habitsFestival, MONDE } from '../src/personnages/tenues';

const lire = (f: string): string => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
const scene = new THREE.Scene(), hemi = new THREE.HemisphereLight(0x9fb8e0, 0x8a7a60, 1.3), soleil = new THREE.DirectionalLight(0xffe0b0, 2.7); soleil.position.set(3, 4, 1); scene.add(hemi, soleil);
const lum = (c: ArrayLike<number>, o = 0) => 0.2126 * c[o] + 0.7152 * c[o + 1] + 0.0722 * c[o + 2];
const nu = (l: { vertexShader: string; fragmentShader: string }) => ({ uniforms: {} as Record<string, THREE.IUniform>, vertexShader: l.vertexShader, fragmentShader: l.fragmentShader });
const os = new THREE.DataTexture(new Float32Array(4), 1, 1);

describe('T393 : une seule ambiance pour tous les corps', () => {
  it('le jour et à Noël la copie exacte de l’hémisphère, la nuit celle des gens, et le jour revient', () => {
    suivreLumiere(scene); const jour = [...GENS_U.uGensCiel.value.toArray(), ...GENS_U.uGensSol.value.toArray()];
    expect(jour).toEqual([...hemi.color.clone().multiplyScalar(hemi.intensity).toArray(), ...hemi.groundColor.clone().multiplyScalar(hemi.intensity).toArray()]);
    lampesNuit(true); suivreLumiere(scene); expect(GENS_U.uGensCiel.value.toArray()).toEqual([...GENS_NUIT.ciel]); expect(GENS_U.uGensSol.value.toArray()).toEqual([...GENS_NUIT.sol]);
    // la fumée des explosions lit toujours l'hémisphère de la scène
    expect([...LUM.uSky.value.toArray(), ...LUM.uGround.value.toArray()]).toEqual(jour);
    lampesNuit(false); suivreLumiere(scene); expect([...GENS_U.uGensCiel.value.toArray(), ...GENS_U.uGensSol.value.toArray()]).toEqual(jour);
  });
  it('corps complets, foule à tous ses niveaux, silhouettes et objets portés lisent ces deux valeurs', () => {
    const p = nu(THREE.ShaderLib.standard); matProche(cartesAttente(), os, true, false, scene).onBeforeCompile(p as never, null as never);
    expect(p.fragmentShader).toContain('irradiance += mix( uGensSol, uGensCiel, 0.5 * dot( geometryNormal, hemisphereLights[ i ].direction ) + 0.5 );'); expect(p.fragmentShader).not.toContain('getHemisphereLightIrradiance( hemisphereLights');
    const f = nu(THREE.ShaderLib.basic); crowdMat(os, [0.2, 0.2, 0.1], scene, new THREE.Vector2(0.2, 1.4), new THREE.Vector3()).onBeforeCompile(f as never, null as never);
    expect(f.vertexShader).toContain('mix( uGensSol, uGensCiel, 0.5 + 0.5 * wn.y )');
    for (const sh of [p, f]) { expect(sh.uniforms.uGensCiel).toBe(GENS_U.uGensCiel); expect(sh.uniforms.uGensSol).toBe(GENS_U.uGensSol); }
    expect(FEUX.uGensCiel).toBe(GENS_U.uGensCiel); expect(FEUX_GLSL).toContain('uniform vec3 uGensCiel;');
    expect(lire('personnages/silhouettes.ts')).toContain('mix( uGensSol, uGensCiel, 0.5 + 0.5 * wn.y )');
    for (const n of ['materiaux', 'silhouettes', 'proches', 'accessoires']) expect(lire(`personnages/${n}.ts`), n).not.toMatch(/mix\( uGround|uniform vec3 uGround/);
  });
  it('la cause : debout, le rouge de l’hémisphère de la nuit était 14 fois celui du sol ; il est ramené à moins de 4', () => {
    const c = new THREE.Color(), k = NUIT.hemi.i, ciel = c.setHex(NUIT.hemi.ciel).toArray().map(x => x * k), sol = c.setHex(NUIT.hemi.sol).toArray().map(x => x * k), debout = (a: readonly number[], b: readonly number[], q: number) => (a[q] + b[q]) / 2;
    expect(debout(ciel, sol, 0) / ciel[0]).toBeGreaterThan(13); expect(debout(GENS_NUIT.ciel, GENS_NUIT.sol, 0) / ciel[0]).toBeLessThan(4);
    // et l'ambiance est froide : le bleu y passe devant le rouge
    expect(debout(ciel, sol, 0)).toBeGreaterThan(debout(ciel, sol, 2)); expect(debout(GENS_NUIT.ciel, GENS_NUIT.sol, 2)).toBeGreaterThan(1.4 * debout(GENS_NUIT.ciel, GENS_NUIT.sol, 0));
  });
  it('sous une lampe ou devant une source du festival : un côté éclairé, l’autre dans la nuit ; rien de plus le jour', () => {
    const amb = lum([0, 1, 2].map(q => (GENS_NUIT.ciel[q] + GENS_NUIT.sol[q]) / 2)), lampe = lum(LAMPES.teinte) * LAMPES.force;
    const face = (n: number) => LAMPES.dos + (1 - LAMPES.dos) * Math.max(n / Math.hypot(1, LAMPES.haut), 0);
    expect((amb + lampe * face(1)) / (amb + lampe * face(-1))).toBeGreaterThan(4);
    expect(FETE_GLSL).toContain('max( dot( n, d ) + 0.1, 0.0 )'); expect(FETE_GLSL).not.toContain('texture2D');
    for (const s of FETE) { const a8 = lum(s.teinte) * s.force / (1 + 64 / s.mi ** 2); expect(a8, `source en ${s.x}, ${s.y}`).toBeGreaterThan(amb); }
    const g = lire('personnages/lampes.ts'), corps = g.slice(g.indexOf('vec3 lampeRecue(')); expect(corps.indexOf('if ( uLampesK.z <= 0.0 ) return vec3( 0.0 );')).toBeGreaterThan(0); expect(corps.indexOf('feteRecue( p, n )')).toBeGreaterThan(corps.indexOf('uLampesK.z <= 0.0'));
  });
  it('les couleurs vives sont un accent : un haut sur quatre au plus, un bas au plus', () => {
    const vifs = (t: Float32Array) => { let n = 0; for (let j = 0; j < t.length; j += 3) if (Math.max(t[j], t[j + 1], t[j + 2]) > 0.5) n++; return n; };
    expect(vifs(HAUTS_FESTIVAL)).toBeGreaterThanOrEqual(3); expect(vifs(HAUTS_FESTIVAL) / (HAUTS_FESTIVAL.length / 3)).toBeLessThanOrEqual(0.25); expect(vifs(BAS_FESTIVAL)).toBeLessThanOrEqual(1);
    let m = 0; for (let j = 0; j < HAUTS_FESTIVAL.length; j += 3) m += lum(HAUTS_FESTIVAL, j) / (HAUTS_FESTIVAL.length / 3); expect(m).toBeLessThan(0.16);
  });
});

describe('T393 : l’hiver du monde de Noël', () => {
  const mix = (a: number, b: number, k: number) => a + (b - a) * k, step = (e: number, x: number) => x < e ? 0 : 1, smoothstep = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  // les lignes scalaires du texte GLSL, exécutées : la part de peau couverte en un point du repos
  const lignes = ['az = abs', 'brasM = step', 'nue = max', 'couvre = max'].map(d => HIVER_GLSL.split('\n').find(l => l.includes(d))!.replace(/^\s*float /, 'var '));
  const couvre = new Function('p', 'c', 'corps', 'bras', 'px', 'peau', 'vetu', 'code', 'mix', 'step', 'smoothstep', `const abs = Math.abs, max = Math.max, fract = x => x - Math.floor(x); ${lignes.join('\n')} return couvre;`) as (...a: unknown[]) => number;
  it('sur les corps de la foule, toute la peau sous le col est couverte ; le visage reste nu', () => {
    let couverts = 0, nus = 0; const G = geometriesFoule();
    FOULE.forEach((m, s) => { const corps = corpsMotif(m.joints[7]); for (const g of G[s]) { const P = g.attributes.position, K = g.attributes.aClasse; for (let i = 0; i < P.count; i++) { if (K.getX(i) !== 4) continue;
      const p = { x: P.getX(i), y: P.getY(i), z: P.getZ(i) }, k = couvre(p, { r: 0.4, g: 0.25, b: 0.18 }, corps, 0.52, 0.004, 1, 0, 0, mix, step, smoothstep), dy = p.y - corps.y;
      if (dy < HIVER.col - 0.01) { expect(k, `modèle ${s}, ${JSON.stringify(p)}`).toBeCloseTo(1, 6); couverts++; } else if (dy > HIVER.col + 0.01 && Math.abs(p.z) < 0.12) { expect(k).toBeCloseTo(0, 6); nus++; } } } });
    expect(couverts).toBeGreaterThan(500); expect(nus).toBeGreaterThan(200);
  });
  it('une main que le masque de peau de l’atlas oublie est gantée quand même', () => {
    const main = (z: number, y: number) => couvre({ x: 0, y, z }, { r: 0.4, g: 0.25, b: 0.18 }, { x: 0.2, y: 1.4 }, 0.52, 0.004, 0, 0, 0, mix, step, smoothstep);
    expect(main(0.62, 0.98)).toBe(1); expect(main(0.3, 1.3)).toBe(0);
  });
  it('une chaussure garde sa couleur, un pied nu devient une bottine', () => {
    const corps = { x: 0.2, y: 1.4 }, p = { x: 0.1, y: 0.05, z: 0.09 }, c = (r: number, g: number, b: number) => couvre(p, { r, g, b }, corps, 0.52, 0.004, 0, 0, 0, mix, step, smoothstep);
    expect(c(0.4, 0.25, 0.18)).toBe(1); expect(c(0.7, 0.7, 0.72)).toBe(0); expect(c(0.03, 0.03, 0.03)).toBe(0);
  });
  it('la laine et le bonnet d’une personne : mêmes tirages dans le nuanceur et ici, pour tous les codes', () => {
    expect(HIVER_GLSL).toContain(`int( u * ${(LAINES.length * 1.02).toFixed(3)} )`); expect(HIVER_GLSL).toContain(`step( fract( fract( code ) * 37.0 ), ${HIVER.bonnets.toFixed(3)} )`);
    let bonnets = 0; const vues = new Set<number>();
    for (let g = 0; g < 997; g++) for (let k = 0; k < 7; k++) { const code = k + g / 997 * 0.98, u = Math.fround(code) - k; vues.add(laineDe(code)); if (enBonnet(code)) bonnets++;
      // aucun tirage si près d'un seuil que l'arrondi de la carte graphique le ferait basculer
      for (const e of [-1e-6, 1e-6]) { expect(Math.floor((u + e) * LAINES.length * 1.02) === Math.floor(u * LAINES.length * 1.02) || u < 1e-5, `laine, ${code}`).toBe(true); const w = (u + e) * 37, v = u * 37; expect(w - Math.floor(w) < HIVER.bonnets === v - Math.floor(v) < HIVER.bonnets || u < 1e-5, `bonnet, ${code}`).toBe(true); } }
    expect(vues.size).toBe(LAINES.length); expect(bonnets / 6979).toBeGreaterThan(0.7); expect(bonnets / 6979).toBeLessThan(0.8);
    expect(motifDe(12345) % 1).toBeLessThan(0.99);
  });
  it('les deux matériaux partagent l’interrupteur, la longueur du bras et le bord du bonnet ; éteint, rien n’est calculé', () => {
    const p = nu(THREE.ShaderLib.standard); matProche(cartesAttente(), os, true, false, scene).onBeforeCompile(p as never, null as never);
    const f = nu(THREE.ShaderLib.basic), bras = coupeTenue(3); crowdMat(os, [0.2, 0.2, 0.1], scene, new THREE.Vector2(0.2, 1.4), new THREE.Vector3(), false, bras).onBeforeCompile(f as never, null as never);
    expect(p.uniforms.uHiver).toBe(HIVER_U.uHiver); expect(f.uniforms.uHiver).toBe(HIVER_U.uHiver); expect(f.uniforms.uCoupe.value).toBe(bras);
    expect(p.vertexShader.match(/if \( uHiver > 0\.5/g)!.length).toBe(1); for (const t of [p.fragmentShader, f.vertexShader, f.fragmentShader]) { expect(t).toContain('vec3 hiver('); expect([...t.matchAll(/if \( uHiver > 0\.5/g)].length, 'la tenue, les mèches sous le bonnet (T434) dans le corps proche, le crâne tassé (T437) dans le nuanceur de sommets').toBe(t === f.fragmentShader ? 1 : 2); expect(t.match(/= hiver\( /g)!.length).toBe(1); }
  });
  it('allers et retours : jour, nuit, jour, Noël, jour ; garde-robe, tenue d’hiver et motifs rendus tels quels', async () => {
    const b = await banc(4), h = HAUTS.slice(), ba = BAS.slice(), code = motifDe(987654); expect(HIVER_U.uHiver.value).toBe(0); expect(MONDE.on).toBe(false);
    for (let tour = 0; tour < 2; tour++) {
      habitsFestival(true); expect([...HAUTS]).toEqual([...HAUTS_FESTIVAL.subarray(0, HAUTS.length)]); habitsFestival(false); expect([...HAUTS]).toEqual([...h]); expect([...BAS]).toEqual([...ba]);
      b.P.hiver(true); expect(HIVER_U.uHiver.value).toBe(1); expect(MONDE.on).toBe(true); expect(FESTIVAL.on).toBe(false); expect([...HAUTS]).toEqual([...HAUTS_HIVER.subarray(0, HAUTS.length)]); expect([...BAS]).toEqual([...BAS_HIVER]); expect(motifDe(987654)).toBe(code);
      b.P.hiver(false); expect(HIVER_U.uHiver.value).toBe(0); expect(MONDE.on).toBe(false); expect([...HAUTS]).toEqual([...h]); expect([...BAS]).toEqual([...ba]);
    }
  });
  it('garde-robe d’hiver : mêmes places que le jour, aucune teinte d’origine, des bas sombres', () => {
    expect(HAUTS_HIVER.length).toBe(HAUTS_FESTIVAL.length); expect(BAS_HIVER.length).toBe(BAS.length);
    for (const t of [HAUTS_HIVER, BAS_HIVER]) for (let j = 0; j < t.length; j += 3) expect(t[j]).toBeGreaterThanOrEqual(0);
    for (let j = 0; j < BAS_HIVER.length; j += 3) expect(lum(BAS_HIVER, j)).toBeLessThan(0.2);
  });
});
