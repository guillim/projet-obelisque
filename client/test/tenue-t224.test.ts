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
});

describe('écusson sur la poitrine (B384)', () => {
  it('un seul disque, choisi devant ou derrière : petit à gauche devant, grand au milieu du dos', () => {
    const l = /vec3 rond = ([^;]+);/.exec(TENUE_GLSL)!, d = /float disque = ([^;]+);/.exec(TENUE_GLSL)!; expect(TENUE_GLSL.match(/disque = /g)!.length).toBe(1); expect(d[1]).toContain('length( vec2( p.z, dy ) - rond.xy )');
    const rond = new Function('p', 'vec3', `return ${l[1]};`) as (p: { x: number }, v: (...a: number[]) => number[]) => number[], de = (x: number) => rond({ x }, (...a) => a);
    expect(de(0.1)).toEqual([...TENUE.ecusson]); expect(de(-0.1)).toEqual([0, TENUE.dos, TENUE.disque]);
    // l'épaule gauche est du côté z négatif (joint upperarm_l) ; l'écusson n'atteint ni la fermeture ni la couture de la manche
    expect(TENUE.ecusson[0] + TENUE.ecusson[2]).toBeLessThan(-0.02); expect(TENUE.ecusson[0] - TENUE.ecusson[2]).toBeGreaterThan(-0.13);
  });
});
