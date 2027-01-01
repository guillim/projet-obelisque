// T437 (B794) : un visage garde ses yeux à tous les niveaux de détail. Les niveaux allégés ont perdu les globes : le nuanceur les lit
// dans une vignette du modèle entier. Mesuré sur ce que la scène dessine : à chaque niveau, le lancer de rayons de face doit rencontrer,
// là où sont les globes du modèle entier, un triangle du visage que la vignette repeint ; témoin : l'atlas seul n'y a plus de globe.
import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { makeCrowd } from '@shared/concert';
import { banc, type Banc } from './banc-pose';
import { chargerPaquet } from './banc-tenue';
import { fichierPaquet, nomPaquet } from './paquet-commite';
import { FOULE } from '../src/personnages/foule';
import { YEUX_META as M } from '../src/yeux-data';
import { YEUX_GLSL } from '../src/personnages/yeux';
import { cartesAttente, matProche } from '../src/personnages/proches';
import { sansNotes } from '../src/personnages/lots';
import { crowdMat } from '../src/personnages/materiaux';

const NOMS = ['h1', 'f1', 'h2', 'h3', 'f2', 'h4', 'h5', 'f3'];
type Touche = { x: number; u: number; v: number };
/** Rayons vers −x, un tous les 2 mm, sur la fenêtre des yeux du modèle r : premier triangle touché (profondeur, uv). */
function deFace(g: THREE.BufferGeometry, uvNom: string, d0: number, nb: number, r: number): (Touche | null)[] {
  const L = 52, H = 17, o: (Touche | null)[] = new Array(L * H).fill(null), ix = g.index!.array, P = g.getAttribute('position'), U = g.getAttribute(uvNom), y0 = M.modeles[r].y;
  for (let j = d0; j < d0 + nb; j += 3) {
    const t = [ix[j], ix[j + 1], ix[j + 2]], X = t.map(i => (P.getZ(i) + M.dz) / 0.002), Y = t.map(i => (P.getY(i) - y0 + M.dy) / 0.002), D = (X[1] - X[0]) * (Y[2] - Y[0]) - (X[2] - X[0]) * (Y[1] - Y[0]); if (Math.abs(D) < 1e-9) continue;
    for (let y = Math.max(0, Math.ceil(Math.min(...Y))); y <= Math.min(H - 1, Math.max(...Y)); y++) for (let x = Math.max(0, Math.ceil(Math.min(...X))); x <= Math.min(L - 1, Math.max(...X)); x++) {
      const b = ((x - X[0]) * (Y[2] - Y[0]) - (X[2] - X[0]) * (y - Y[0])) / D, c = ((X[1] - X[0]) * (y - Y[0]) - (x - X[0]) * (Y[1] - Y[0])) / D, a = 1 - b - c; if (a < 0 || b < 0 || c < 0) continue;
      const w = [a, b, c], prof = t.reduce((s, i, k) => s + w[k] * P.getX(i), 0), q = o[y * L + x]; if (q && q.x >= prof) continue;
      o[y * L + x] = { x: prof, u: t.reduce((s, i, k) => s + w[k] * U.getX(i), 0), v: t.reduce((s, i, k) => s + w[k] * U.getY(i), 0) };
    }
  }
  return o;
}
const globe = (t: Touche | null) => !!t && Math.hypot((t.u - 0.1325) / 0.035, (t.v - 0.975) / 0.0233) < 1;
/** Ce que le nuanceur repeint : la tête dans l'atlas (`tete`), la face avant (yeuxDe). */
const repeint = (t: Touche | null, r: number) => !!t && t.v > 0.66668 && t.x - M.modeles[r].x > -0.07;

describe('T437 : les yeux à toutes les distances', () => {
  let b: Banc;
  beforeAll(async () => { b = await banc(4); b.P.crowd(makeCrowd().n); await chargerPaquet(b); });

  it('les vignettes viennent des géométries du paquet commité (sinon : python3 tools/humans/yeux.py)', () => {
    let c = -1; for (const n of NOMS) { const s = fichierPaquet(`${n}-geo`); for (let i = 0; i < s.length; i++) { c ^= s.charCodeAt(i); for (let k = 0; k < 8; k++) c = c >>> 1 ^ (c & 1 ? 0xedb88320 : 0); } }
    expect((c ^ -1) >>> 0, NOMS.map(n => nomPaquet(`${n}-geo`)).join(' ')).toBe(M.crc); expect(M.modeles.map(m => m.nom)).toEqual(NOMS);
  });

  it('à chaque niveau de chaque modèle, la peau du visage est là où sont les globes, et la vignette la repeint', () => {
    let perdus = 0, niveaux = 0;
    for (let r = 0; r < 8; r++) {
      const g0 = (b.S.getObjectByName(`proche-${r}-0`) as THREE.InstancedMesh).geometry, pres = deFace(g0, 'uv', 0, g0.drawRange.count, r), yeux = pres.flatMap((t, i) => globe(t) ? [i] : []);
      expect(yeux.length, `${NOMS[r]} : les deux globes, de près`).toBeGreaterThan(50);
      const lot = (b.S.getObjectByName(`lot-proche-${r}`) as THREE.Mesh).geometry, un = (b.S.getObjectByName(`proche-${r}-1`) as THREE.InstancedMesh).geometry.index!.count, s = FOULE.findIndex(f => f.rang === r);
      const cas: [string, THREE.BufferGeometry, string, number, number][] = [['1', lot, 'uv', 0, un], ['2', lot, 'uv', un, lot.index!.count - un]];
      if (s >= 0) for (const t of [0, 1, 2, 3]) { const g = (b.S.getObjectByName(`foule-${s}-${t}`) as THREE.InstancedMesh).geometry; cas.push([`foule ${t}`, g, 'aUv', 0, g.index!.count]); }
      for (const [nom, g, uv, d0, nb] of cas) {
        const l = deFace(g, uv, d0, nb, r), vu = yeux.filter(i => repeint(l[i], r)).length / yeux.length; niveaux++;
        if (yeux.filter(i => globe(l[i])).length < 0.5 * yeux.length) perdus++;
        // le corps de 110 triangles (au-delà de 16 à 30 m) a, sur h4 et f3, un triangle de visage sans UV : couleur par sommet, moins d'un pixel par œil
        expect(vu, `${NOMS[r]} niveau ${nom} : part des yeux repeinte`).toBeGreaterThan(nom === 'foule 2' ? 0.3 : 0.95);
      }
    }
    // témoin : sans la vignette, la plupart de ces niveaux n'ont plus la moitié de leurs globes
    expect(perdus / niveaux).toBeGreaterThan(0.6);
  });

  it('les deux matériaux lisent la vignette de leur modèle ; le corps le plus proche garde ses globes ; aucun programme de plus', () => {
    const os = new THREE.DataTexture(new Float32Array(4), 1, 1, THREE.RGBAFormat, THREE.FloatType), scene = new THREE.Scene(); os.userData = {};
    const nu = (l: { vertexShader: string; fragmentShader: string }) => ({ uniforms: {} as Record<string, THREE.IUniform>, vertexShader: l.vertexShader, fragmentShader: l.fragmentShader });
    const p = nu(THREE.ShaderLib.standard), f = nu(THREE.ShaderLib.basic), mp = matProche(cartesAttente(), os, false, false, scene, undefined, 5), mf = crowdMat(os, [0.2, 0.2, 0.1], scene, new THREE.Vector2(0.2, 1.4), new THREE.Vector3(), false, undefined, 5);
    mp.onBeforeCompile(p as never, null as never); mf.onBeforeCompile(f as never, null as never);
    for (const s of [p, f]) { expect(sansNotes(s.fragmentShader)).toContain(sansNotes(YEUX_GLSL)); expect(s.fragmentShader.match(/= yeuxDe\( /g)!.length).toBe(1); expect(s.uniforms.uYeuxV.value.toArray()).toEqual([5, M.modeles[5].y, M.modeles[5].x]); }
    expect(p.uniforms.uYeux.value).toBe(f.uniforms.uYeux.value);
    expect(p.fragmentShader).toMatch(/! defined\( USE_NORMALMAP \)\n\t?\{ float blancV; vec4 yV = yeuxDe/);
    expect([mp.customProgramCacheKey(), mf.customProgramCacheKey()]).toEqual(['proche', 'foule']);
  });
});
