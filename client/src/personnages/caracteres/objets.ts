// Les objets et vêtements de tous les personnages à caractère, en un seul maillage et un seul appel (T856b). Chaque objet a sa ligne dans
// une petite texture de matrices : la géométrie part au GPU une fois, puis seule la texture change. Un objet non posé se réduit à un point.
// Le maillage n'est dessiné que si quelqu'un y a posé quelque chose à l'image en cours. Un vêtement est recousu quand le corps change.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ombreRecue } from '../materiaux';
import { B, NB } from '../squelette';
import type { Atelier, Corps, Mesures, Objet, Vetement } from './allure';

/** Maillage de repos d'un corps (people.maillage) et place de ses os. */
export interface CorpsRepos { pos: ArrayLike<number>; bi: ArrayLike<number>; bw: ArrayLike<number>; R: readonly THREE.Vector3[] }
const DES_BRAS = new Set(['upperarm_l', 'lowerarm_l', 'hand_l', 'upperarm_r', 'lowerarm_r', 'hand_r', 'foot_l', 'foot_r', 'ball_l', 'ball_r'].map(n => B[n]));

/** Tranches du tronc et des jambes, à 4 cm près, bras et pieds exclus. */
export function mesurer(c: CorpsRepos): Mesures {
  return { R: c.R, tranche(y) {
    let avant = -1e9, arriere = 1e9, cote = 0;
    for (let v = 0, n = c.pos.length / 3; v < n; v++) {
      if (Math.abs(c.pos[v * 3 + 1] - y) > 0.04) continue;
      let f = 0; for (let q = 1; q < 4; q++) if (c.bw[v * 4 + q] > c.bw[v * 4 + f]) f = q;
      if (DES_BRAS.has(Math.round(c.bi[v * 4 + f]))) continue;
      avant = Math.max(avant, c.pos[v * 3]); arriere = Math.min(arriere, c.pos[v * 3]); cote = Math.max(cote, Math.abs(c.pos[v * 3 + 2]));
    }
    return { avant, arriere, cote };
  } };
}

/** Objets et vêtements posés jusqu'à cette distance (m) de la caméra, à MARGE près pour ne pas clignoter au seuil (`avant` : posés à l'image d'avant). */
export const OBJETS_D = 90, MARGE = 4;
export const aPortee = (d: number, avant: boolean): boolean => d < OBJETS_D + (avant ? MARGE : 0);
interface Couture { v: Vetement; debut: number; os0: number }
/** Objets d'un personnage. */
export interface Lot { /** à chaque image, avant ses objets : tout redevient absent */ vider(): void; /** ses vêtements sur ce corps */ habiller(k: Corps, corps: number, repos: () => CorpsRepos): void }
export interface Objets { mesh: THREE.Mesh; fin(vu?: boolean): void }

/** `faire` crée les objets de chacun avec l'atelier qu'on lui donne ; `lots[i]` : les siens. */
export function buildObjets(scene: THREE.Scene, faire: ((a: Atelier) => void)[]): Objets & { lots: Lot[] } {
  const geos: THREE.BufferGeometry[] = [], mats: number[] = [], lots: Lot[] = [];
  let nv = 0, pose = false, geo!: THREE.BufferGeometry, data!: Float32Array;
  const ranger = (g: THREE.BufferGeometry, idx: Uint16Array, w: Float32Array): number => {
    const o = nv, n = g.getAttribute('position').count;
    if (!g.index) g.setIndex([...Array(n).keys()]);
    for (const a of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(a)) g.deleteAttribute(a);
    g.setAttribute('aOs', new THREE.BufferAttribute(idx, 4)); g.setAttribute('aPo', new THREE.BufferAttribute(w, 4));
    geos.push(g); nv += n; return o;
  };
  for (const f of faire) {
    const debut = mats.length, coutures: Couture[] = []; let cousu = -1;
    f({
      objet(g): Objet {
        const b = mats.length, n = g.getAttribute('position').count, idx = new Uint16Array(n * 4), w = new Float32Array(n * 4);
        for (let i = 0; i < n; i++) { idx[i * 4] = b; w[i * 4] = 1; }
        mats.push(b); ranger(g, idx, w); return { poser(k) { k.toArray(data, b * 16); pose = true; } };
      },
      vetement(v) {
        const g = new THREE.PlaneGeometry(1, 1, v.large - 1, v.haut - 1), n = v.large * v.haut, col = new Float32Array(n * 3), c = new THREE.Color(), os0 = mats.length;
        for (let j = 0; j < v.haut; j++) for (let i = 0; i < v.large; i++) { c.setHex(v.couleur(i, j)); c.toArray(col, (j * v.large + i) * 3); }
        g.setAttribute('color', new THREE.BufferAttribute(col, 3)); for (const _ of v.os) mats.push(mats.length);
        coutures.push({ v, os0, debut: ranger(g, new Uint16Array(n * 4), new Float32Array(n * 4)) });
      },
    });
    const fin = mats.length;
    lots.push({
      vider() { data.fill(0, debut * 16, fin * 16); },
      habiller(k, corps, repos) {
        if (corps !== cousu) { cousu = corps; const m = mesurer(repos()); for (const c of coutures) coudre(geo, c, m); }
        for (const c of coutures) { for (let q = 0; q < c.v.os.length; q++) k.os(c.v.os[q]).toArray(data, (c.os0 + q) * 16); pose = true; }
      },
    });
  }
  geo = mergeGeometries(geos)!; data = new Float32Array(mats.length * 16);
  const tex = new THREE.DataTexture(data, 4, mats.length, THREE.RGBAFormat, THREE.FloatType); tex.needsUpdate = true;
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  mat.name = 'caracteres'; mat.userData.nue = true;
  mat.onBeforeCompile = sh => {
    ombreRecue(sh); sh.uniforms.uMats = { value: tex };
    sh.vertexShader = 'attribute vec4 aOs; attribute vec4 aPo; uniform highp sampler2D uMats;\nmat4 matDe( float b ) { int i = int( b + 0.5 ); return mat4( texelFetch( uMats, ivec2( 0, i ), 0 ), texelFetch( uMats, ivec2( 1, i ), 0 ), texelFetch( uMats, ivec2( 2, i ), 0 ), texelFetch( uMats, ivec2( 3, i ), 0 ) ); }\n' + sh.vertexShader
      .replace('#include <beginnormal_vertex>', 'mat4 skC = aPo.x * matDe( aOs.x ); if ( aPo.x < 0.999 ) skC += aPo.y * matDe( aOs.y ) + aPo.z * matDe( aOs.z ) + aPo.w * matDe( aOs.w );\n#include <beginnormal_vertex>\nobjectNormal = mat3( skC ) * objectNormal;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = ( skC * vec4( transformed, 1.0 ) ).xyz;');
    sh.fragmentShader = 'varying float vSoleil;\n' + sh.fragmentShader.replace('#include <lights_lambert_pars_fragment>', THREE.ShaderChunk.lights_lambert_pars_fragment.replace('vec3 irradiance = dotNL * directLight.color;', 'vec3 irradiance = dotNL * directLight.color * vSoleil;'))
      // une teinte au-dessus de 1 brille d'elle-même du surplus, de jour comme de nuit (l'écran de l'influenceur)
      .replace('#include <opaque_fragment>', 'outgoingLight += max( vColor.rgb - 1.0, 0.0 );\n#include <opaque_fragment>');
    if (!sh.fragmentShader.includes('directLight.color * vSoleil;') || sh.vertexShader.split('skC').length !== 5) throw new Error('caracteres : nuanceur');
  };
  mat.customProgramCacheKey = () => 'caracteres';
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'caracteres'; mesh.frustumCulled = false; mesh.visible = false; scene.add(mesh);
  return { mesh, lots, fin(vu = true) { mesh.visible = pose && vu; if (pose && vu) tex.needsUpdate = true; pose = false; } };
}

const V = new THREE.Vector3(), poids: number[] = [];
function coudre(geo: THREE.BufferGeometry, { v, debut, os0 }: Couture, m: Mesures): void {
  const P = geo.getAttribute('position') as THREE.BufferAttribute, N = geo.getAttribute('normal') as THREE.BufferAttribute, I = geo.getAttribute('aOs') as THREE.BufferAttribute, W = geo.getAttribute('aPo') as THREE.BufferAttribute;
  for (let j = 0; j < v.haut; j++) for (let i = 0; i < v.large; i++) {
    poids.length = 0; for (const _ of v.os) poids.push(0); v.coudre(m, i, j, V, poids);
    const o = debut + j * v.large + i; P.setXYZ(o, V.x, V.y, V.z);
    // les quatre os les plus lourds, somme ramenée à 1
    const l = poids.map((w, q) => [w, q]).sort((a, b) => b[0] - a[0]).slice(0, 4), s = l.reduce((a, b) => a + b[0], 0) || 1;
    for (let q = 0; q < 4; q++) { I.setComponent(o, q, os0 + (l[q]?.[1] ?? 0)); W.setComponent(o, q, (l[q]?.[0] ?? 0) / s); }
  }
  // normales de la grille : produit des deux tangentes, vers l'extérieur
  const at = (i: number, j: number, out: THREE.Vector3) => out.fromBufferAttribute(P, debut + Math.max(0, Math.min(v.haut - 1, j)) * v.large + Math.max(0, Math.min(v.large - 1, i)));
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), d = new THREE.Vector3();
  for (let j = 0; j < v.haut; j++) for (let i = 0; i < v.large; i++) {
    at(i + 1, j, a).sub(at(i - 1, j, b)); at(i, j - 1, c).sub(at(i, j + 1, d)); a.cross(c).normalize(); N.setXYZ(debut + j * v.large + i, a.x, a.y, a.z);
  }
  P.needsUpdate = N.needsUpdate = I.needsUpdate = W.needsUpdate = true;
}

/** Lecture des os d'une personne, une fois par personnage et par image ; `lire` : faux si elle n'est pas affichée. */
export function lecteur(os: (i: number, b: number, out: THREE.Matrix4, repos: THREE.Vector3) => boolean): Corps & { lire(i: number): boolean } {
  const M = Array.from({ length: NB }, () => new THREE.Matrix4()), R = Array.from({ length: NB }, () => new THREE.Vector3()), W = new THREE.Vector3();
  const place = (b: number, out: THREE.Vector3) => out.copy(R[b]).applyMatrix4(M[b]);
  return {
    lire(i) { for (let b = 0; b < NB; b++) if (!os(i, b, M[b], R[b])) return false; return true; },
    os: b => M[b], place,
    main(droite, creux, dir) { const h = droite ? B.hand_r : B.hand_l, f = droite ? B.lowerarm_r : B.lowerarm_l; place(h, creux); dir.copy(creux).sub(place(f, W)).normalize(); creux.addScaledVector(dir, 0.085); },
  };
}
