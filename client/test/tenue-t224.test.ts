// T224 (B384) — un joueur garde la même tenue quand le paquet des gens arrive : le blouson des modèles du paquet, peint par la même
// fonction sur les dix profils de secours, et un écusson de sa couleur sur la poitrine des deux.
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { banc, type Banc } from './banc-pose';
import { GENRE_JOUEUR } from '../src/people';
import { TENUE, TENUE_GLSL } from '../src/personnages/motifs';

let b: Banc;
beforeAll(async () => { b = await banc(4); });
type Sh = { uniforms: Record<string, THREE.IUniform>; vertexShader: string; fragmentShader: string };
const corps = (): THREE.InstancedMesh[] => (b.S.children as THREE.InstancedMesh[]).filter(o => o.isInstancedMesh && o.geometry.attributes.aSm && o.geometry.attributes.aShirt?.itemSize === 3 && !o.name.startsWith('gabarit') && !(o.geometry.attributes.aSm.count < 1000));
const compose = (m: THREE.Material): Sh => { const sh: Sh = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader }; m.onBeforeCompile(sh as never, null as never); return sh; };

describe('blouson du joueur sur les profils de secours (B384)', () => {
  it('même fonction que le paquet, derrière le drapeau du joueur ; le passant garde sa ligne', () => {
    const vus = new Set<THREE.Material>(corps().map(o => o.material as THREE.Material)); expect(vus.size).toBeGreaterThanOrEqual(30);
    for (const m of vus) { const sh = compose(m); if (!sh.fragmentShader.includes('uFace')) continue;
      expect(sh.fragmentShader).toContain(TENUE_GLSL); expect(sh.fragmentShader).toContain('if ( vRepos.w > 0.5 ) {'); expect(sh.fragmentShader).toContain('} else diffuseColor.rgb *= pc * mix( vec3( 1.0 ), vShirt, sm );');
      expect(sh.vertexShader).toContain('step( aShirt.r, -0.5 )'); }
  });
  it('coupe mesurée sur chacun des dix profils : couture au buste, manche jusqu\'au poignet, ourlet à la taille', () => {
    const coupes = new Map<string, number[]>();
    for (const o of corps()) { const sh = compose(o.material as THREE.Material); if (!sh.uniforms.uCoupe) continue; const c = sh.uniforms.uCorps.value as THREE.Vector2, t = sh.uniforms.uCoupe.value as THREE.Vector3; coupes.set([c.x, c.y].join(), [c.x, c.y, t.x, t.z]); }
    expect(coupes.size).toBeGreaterThanOrEqual(9);
    for (const [x, y, manche, ourlet] of coupes.values()) { expect(x).toBeGreaterThan(0.12); expect(x).toBeLessThan(0.19); expect(y).toBeGreaterThan(1.2); expect(manche).toBeGreaterThan(0.38); expect(manche).toBeLessThan(0.52); expect(ourlet).toBeLessThan(-0.3); expect(ourlet).toBeGreaterThan(-0.65); }
  });
  it('le drapeau voyage dans le rouge de la teinte : joueur sous −0,5 et couleur retrouvée, passant inchangé', () => {
    const { P } = b, pose = (x: number) => ({ x, y: 0, h: 0, phase: 0, speed: 0, tilt: 0, cle: x }), C = new THREE.Color(0xe0a52a);
    P.limit(4); P.look(0, 2, 0xe0a52a, GENRE_JOUEUR); P.look(1, 5, 0xe0a52a); for (let k = 0; k < 3; k++) { P.pose(0, pose(0) as never, 10 + k / 60); P.pose(1, pose(2) as never, 10 + k / 60); P.commit(0, 0); }
    const lus: number[][] = []; for (const o of corps()) for (let k = 0; k < o.count; k++) { const a = o.geometry.attributes.aShirt; lus.push([a.getX(k), a.getY(k), a.getZ(k)]); }
    const j = lus.filter(v => v[0] < -0.5), p = lus.filter(v => v[0] >= 0); expect(j.length).toBeGreaterThan(0); expect(p.length).toBeGreaterThan(0);
    for (const v of j) { expect(-1 - v[0]).toBeCloseTo(C.r, 5); expect(v[1]).toBeCloseTo(C.g, 5); } for (const v of p) expect(v[0]).toBeCloseTo(C.r, 5);
  });
  it('le nuanceur, exécuté, rend au joueur sa couleur et au passant la sienne ; lèvres satinées et peau du visage reconnues, rien hors du visage', () => {
    const sh = compose(corps().map(o => o.material as THREE.Material).find(m => compose(m).fragmentShader.includes('uFace'))!), C = new THREE.Color(0xe0a52a);
    const l = /vRepos = vec4\( position, ([^;]+) \); vShirt = vec3\( ([^;]+), aShirt\.gb \);/.exec(sh.vertexShader)!, f = new Function('aShirt', 'step', 'mix', `const w = ${l[1]}, vRepos = { w }; return [w, ${l[2]}];`) as (...a: unknown[]) => number[];
    const lu = (r: number) => f({ r }, (e: number, x: number) => x < e ? 0 : 1, (a: number, b: number, t: number) => a + (b - a) * t);
    for (const r of [C.r, 0, 1, 0.3]) { expect(lu(-1 - r)[0]).toBe(1); expect(lu(-1 - r)[1]).toBeCloseTo(r, 6); expect(lu(r)).toEqual([0, r]); }
    // bloc du visage : (rugosité, peau) selon la place dans la carte du visage
    const b0 = /if \( vFw > 0\.0 \) \{[\s\S]+?length\( \( vUv2 - vec2\( ([\d.]+), ([\d.]+) \) \) \/ vec2\( ([\d.]+), ([\d.]+) \) \);\s*([\s\S]+?)\}/.exec(sh.fragmentShader)!, [cx, cy, rx, ry] = b0.slice(1, 5).map(Number);
    const visage = (u: number, v: number, vFw: number): number[] => { const cond = /if \( (vFw > 0\.0) \)/.exec(sh.fragmentShader)![1], ss = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
      return new Function('vFw', 'lo', 'smoothstep', 'mix', `let roughnessFactor = 0.74, gSkin = 0; if (${cond}) { ${b0[5]} } return [roughnessFactor, gSkin];`)(vFw, Math.hypot((u - cx) / rx, (v - cy) / ry), ss, (a: number, b: number, t: number) => a + (b - a) * t) as number[]; };
    expect(visage(0.5, 0.25, 1)).toEqual([0.42, 0]); expect(visage(0.5, 0.6, 1)).toEqual([0.74, 1]); expect(visage(0.5, 0.25, 0)).toEqual([0.74, 0]);
  });
});

describe('écusson sur la poitrine (B384)', () => {
  it('un seul disque, devant à gauche ; au dos, l’écusson brodé le remplace (T258)', () => {
    const l = /vec3 rond = ([^;]+);/.exec(TENUE_GLSL)!, d = /float disque = ([^;]+);/.exec(TENUE_GLSL)!; expect(TENUE_GLSL.match(/disque = /g)!.length).toBe(1); expect(d[1]).toContain('length( vec2( p.z, dy ) - rond.xy )'); expect(d[1]).toContain('step( 0.0, p.x )');
    const rond = new Function('vec3', `return ${l[1]};`) as (v: (...a: number[]) => number[]) => number[];
    expect(rond((...a) => a)).toEqual([...TENUE.ecusson]); expect(TENUE_GLSL).toContain('if ( p.x < 0.0 && az < '); expect(TENUE_GLSL).toContain(`emblemeDos( vec2( p.z, dy - ${TENUE.dos.toFixed(3)} ), px ) * buste`);
    // l'épaule gauche est du côté z négatif (joint upperarm_l) ; l'écusson n'atteint ni la fermeture ni la couture de la manche
    expect(TENUE.ecusson[0] + TENUE.ecusson[2]).toBeLessThan(-0.02); expect(TENUE.ecusson[0] - TENUE.ecusson[2]).toBeGreaterThan(-0.13);
  });
});
