// Silhouettes lointaines de la foule d'ambiance (T155). Au-delà de la distance de relais (concert.ts), une personne d'ambiance
// n'est plus un corps de foule déformé par ses os mais une forme minimale : deux jambes, un tronc (bras compris), une tête,
// 36 triangles sans squelette ni texture, aux couleurs de son haut, de son bas, de sa peau et de ses cheveux, à sa taille et à
// son cap. Un seul maillage instancié pour tout le monde (un appel de dessin, aucun quand personne n'est loin), créé au
// chargement. La lumière est celle du corps de foule, terme pour terme (soleil, ciel, ombre cuite lue par sommet, brume), pour
// que la couleur moyenne ne change pas au relais. Les jambes d'un marcheur battent au rythme de sa foulée (une rotation par
// sommet de jambe) ; très loin, la forme s'épaissit pour ne pas scintiller sous le pixel.
import * as THREE from 'three';
import { WORLD } from '@shared/world';
import { OMBRE_U } from '../decor/sol-texture';
import { SH } from '../soleil';
import { ENV_FOULE, GAINS, LUM, REFLET_FOULE, suivreLumiere } from './materiaux';

/** Taille de la forme (m) avant la mise à la taille de la personne. */
const HAUT = 1.74;
// Battement des jambes d'un marcheur (rad) : un pas de 0,65 m pour une jambe de 0,9 m.
const BATTEMENT = 0.36, HANCHE = 0.9;
/** Endroit du cycle de marche où le pied gauche est le plus en avant (mesuré sur les os d'un personnage en marche, dont le
 *  cycle est celui du corps de foule : test/silhouettes.test.ts, 0,060). */
export const PHASE_GAUCHE = 0.06;
// Épaississement au loin : la largeur est multipliée par 1 à GROS_D[0] m de la caméra, par GROS à GROS_D[1] m (à 200 m une
// personne ferait un pixel de large sur l'écran du téléphone et clignoterait d'une image à l'autre)
const GROS_D = [70, 200], GROS = 1.7;
// classes de couleur, celles des corps de foule : 1 haut, 2 bas, 3 cheveux, 4 peau ; la chaussure est peinte sous CHAUSSURE m
const K_HAUT = 1, K_BAS = 2, K_CHEV = 3, K_PEAU = 4, CHAUSSURE = 0.07;

/** La forme : jambes (gauche puis droite), tronc, tête ; face vers +x, pieds au sol. Rendu : position, normale par face, classe
 *  de couleur et jambe (−1 gauche, 1 droite, 0 le reste) par sommet. */
export function formeSilhouette(): THREE.BufferGeometry {
  const pos: number[] = [], nrm: number[] = [], cls: number[] = [], jmb: number[] = [], idx: number[] = [];
  const A = new THREE.Vector3(), B = new THREE.Vector3(), N = new THREE.Vector3();
  // quadrilatère a, b, c, d (sens direct vu de dehors), classes par sommet
  const quad = (p: number[][], k: number[], j: number) => {
    const o = pos.length / 3;
    A.set(p[1][0] - p[0][0], p[1][1] - p[0][1], p[1][2] - p[0][2]); B.set(p[3][0] - p[0][0], p[3][1] - p[0][1], p[3][2] - p[0][2]); N.crossVectors(A, B).normalize();
    for (let v = 0; v < 4; v++) { pos.push(...p[v]); nrm.push(N.x, N.y, N.z); cls.push(k[v]); jmb.push(j); }
    idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
  };
  // tronc de pyramide droit : bas (y0 : demi-profondeur dx0, demi-largeur dz0, centre z0) et haut (y1…), sans fond ; kf : classes
  // de la face avant [bas, haut], ka : des autres faces ; dessus : classe du couvercle, ou −1 sans couvercle
  const bloc = (y0: number, dx0: number, dz0: number, z0: number, y1: number, dx1: number, dz1: number, z1: number, kf: number[], ka: number[], dessus: number, j: number) => {
    const b = [[dx0, y0, z0 + dz0], [dx0, y0, z0 - dz0], [-dx0, y0, z0 - dz0], [-dx0, y0, z0 + dz0]], h = [[dx1, y1, z1 + dz1], [dx1, y1, z1 - dz1], [-dx1, y1, z1 - dz1], [-dx1, y1, z1 + dz1]];
    for (let f = 0; f < 4; f++) {
      const g = (f + 1) % 4, av = (c: number) => c === 0 || c === 1;
      // la face avant (f = 0) prend kf ; sur les côtés, l'arête avant prend kf et l'arête arrière ka (dégradé du visage aux cheveux)
      const kb = (c: number) => (av(c) ? kf : ka)[0], kh = (c: number) => (av(c) ? kf : ka)[1];
      quad([b[f], b[g], h[g], h[f]], [kb(f), kb(g), kh(g), kh(f)], j);
    }
    if (dessus >= 0) quad([h[0], h[1], h[2], h[3]], [dessus, dessus, dessus, dessus], j);
  };
  for (const s of [-1, 1]) bloc(0, 0.085, 0.055, s * 0.08, HANCHE, 0.095, 0.08, s * 0.085, [K_BAS, K_BAS], [K_BAS, K_BAS], -1, s);
  bloc(HANCHE, 0.105, 0.2, 0, 1.45, 0.11, 0.225, 0, [K_HAUT, K_HAUT], [K_HAUT, K_HAUT], K_HAUT, 0);
  bloc(1.45, 0.095, 0.08, 0, HAUT, 0.1, 0.085, 0, [K_PEAU, K_PEAU], [K_CHEV, K_CHEV], K_CHEV, 0);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nrm), 3));
  g.setAttribute('aClasse', new THREE.BufferAttribute(new Float32Array(cls), 1)); g.setAttribute('aJambe', new THREE.BufferAttribute(new Float32Array(jmb), 1));
  g.setIndex(idx);
  return g;
}

const lin = (c: number) => c * c * (c * 0.305306011 + 0.682171111) + c * 0.012522878;
/** Par modèle de la foule : sa hauteur (m) et la couleur moyenne (linéaire, pondérée par l'aire) de son haut, de son bas, de ses
 *  cheveux et de sa peau, lues sur son corps de foule le plus simple : ce que la forme montre quand la personne porte le
 *  vêtement ou les cheveux d'origine du modèle. */
export function moyennesFoule(geos: THREE.BufferGeometry[][]): { haut: number; c: Float32Array }[] {
  return geos.map(niv => {
    const g = niv[niv.length - 1], p = g.getAttribute('position'), col = g.getAttribute('aCouleur'), k = g.getAttribute('aClasse'), ix = g.getIndex()!;
    const c = new Float32Array(15), aire = new Float32Array(5); let haut = 0;
    const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
    for (let j = 0; j < ix.count; j += 3) {
      const a = ix.getX(j), b = ix.getX(j + 1), d = ix.getX(j + 2), cl = k.getX(d);
      A.fromBufferAttribute(p, a); B.fromBufferAttribute(p, b); C.fromBufferAttribute(p, d); haut = Math.max(haut, A.y, B.y, C.y);
      const s = B.sub(A).cross(C.sub(A)).length() / 2; aire[cl] += s;
      // la classe d'un triangle est celle de son dernier sommet (foule.mjs), sa couleur aussi quand ses sommets diffèrent
      for (let q = 0; q < 3; q++) c[cl * 3 + q] += s * (k.getX(a) === cl && k.getX(b) === cl ? (lin(col.getComponent(a, q)) + lin(col.getComponent(b, q)) + lin(col.getComponent(d, q))) / 3 : lin(col.getComponent(d, q)));
    }
    for (let cl = 0; cl < 5; cl++) for (let q = 0; q < 3; q++) c[cl * 3 + q] /= aire[cl] || 1;
    // la peau comme la peint le corps de foule (un peu désaturée, moins rouge), avant le gain de hâle de la personne
    const o = K_PEAU * 3, gris = 0.3 * c[o] + 0.59 * c[o + 1] + 0.11 * c[o + 2];
    for (let q = 0; q < 3; q++) c[o + q] += (gris - c[o + q]) * 0.14;
    c[o] *= 0.95;
    return { haut, c };
  });
}

function materiau(scene: THREE.Scene): THREE.MeshBasicMaterial {
  const m = new THREE.MeshBasicMaterial();
  // éclairé par le nuanceur lui-même, comme la foule : la nuit du passage ne l'assombrit pas une seconde fois (decor/nuit.ts)
  m.userData.eclaire = true;
  m.onBeforeCompile = sh => {
    suivreLumiere(scene);
    Object.assign(sh.uniforms, { uSky: LUM.uSky, uGround: LUM.uGround, uSun: LUM.uSun, uSunDir: LUM.uSunDir, uEnv: LUM.uEnv, uOmbre: OMBRE_U,
      uOmbreK: { value: new THREE.Vector4(0.5 / WORLD.halfW, 0.5 / WORLD.halfH, SH.dx * SH.k, SH.dy * SH.k) } });
    // mêmes termes de lumière que crowdMat (materiaux.ts) : ENV_FOULE, GAINS et REFLET_FOULE sont ses constantes
    sh.vertexShader = sh.vertexShader.replace('void main() {', `${ENV_FOULE} ${GAINS}
attribute float aClasse; attribute float aJambe; attribute vec3 aShirt; attribute vec3 aBas; attribute vec3 aChev; attribute vec3 aPeau; attribute vec2 aPas;
uniform sampler2D uOmbre; uniform vec4 uOmbreK; uniform vec3 uSky; uniform vec3 uGround; uniform vec3 uSun; uniform vec3 uSunDir; uniform float uEnv; varying vec3 vLit; varying vec3 vAlb; varying float vH;
void main() {`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
	float pas = aJambe * aPas.y * sin( 6.2831853 * aPas.x ), cp = cos( pas ), sp = sin( pas );
	vec3 nj = vec3( cp * normal.x + sp * normal.y, cp * normal.y - sp * normal.x, normal.z );
	vH = transformed.y;
	vec2 jb = vec2( transformed.x, transformed.y - ${HANCHE.toFixed(2)} );
	transformed.xy = vec2( cp * jb.x + sp * jb.y, ${HANCHE.toFixed(2)} + cp * jb.y - sp * jb.x );
	transformed.xz *= 1.0 + ${(GROS - 1).toFixed(2)} * clamp( ( distance( instanceMatrix[ 3 ].xyz, cameraPosition ) - ${GROS_D[0].toFixed(1)} ) / ${(GROS_D[1] - GROS_D[0]).toFixed(1)}, 0.0, 1.0 );
	vec3 wn = normalize( mat3( instanceMatrix ) * nj ), wp = ( instanceMatrix * vec4( transformed, 1.0 ) ).xyz;
	vec2 gs = vec2( wp.x, -wp.z ) + uOmbreK.zw * max( wp.y, 0.0 );
	float soleil = 1.0 - texture2D( uOmbre, vec2( 0.5 + gs.x * uOmbreK.x, 0.5 - gs.y * uOmbreK.y ) ).r;
	vec3 alb = aClasse > 3.5 ? aPeau : aClasse > 2.5 ? aChev : aClasse > 1.5 ? aBas : aShirt;
	alb *= 1.0 + ( aClasse > 3.5 ? GAIN_PEAU : aClasse > 2.5 ? GAIN_CHEV : aClasse < 1.5 ? GAIN_HAUT : 0.0 ) * min( uEnv, 1.0 );
	vAlb = alb;
	vLit = ( mix( uGround, uSky, 0.5 + 0.5 * wn.y ) + uSun * max( dot( wn, uSunDir ), 0.0 ) * soleil ) * RECIPROCAL_PI + ENV_AMB * uEnv;`);
    sh.fragmentShader = `uniform float uEnv; ${REFLET_FOULE}
varying vec3 vLit; varying vec3 vAlb; varying float vH;
` + sh.fragmentShader.replace('#include <map_fragment>', `diffuseColor.rgb = diffuseColor.rgb * mix( vec3( 0.03 ), vAlb, step( ${CHAUSSURE.toFixed(2)}, vH ) ) * vLit + ENV_REFLET * uEnv;`);
    if (!sh.vertexShader.includes('vH = transformed.y;') || !sh.vertexShader.includes('vec3 nj = vec3( cp') || !sh.vertexShader.includes('* soleil ) * RECIPROCAL_PI + ENV_AMB * uEnv') || !sh.fragmentShader.includes('* vLit + ENV_REFLET * uEnv;')) throw new Error('people : nuanceur des silhouettes');
  };
  m.customProgramCacheKey = () => 'silhouettes';
  return m;
}

export interface Silhouettes {
  im: THREE.InstancedMesh;
  begin(): void;
  /** Une personne : modèle s, place (x, y, sol g), cap h, cycle de marche (0 à 1 ; négatif : à l'arrêt), tenue (ten, o). */
  add(s: number, x: number, y: number, g: number, h: number, cycle: number, ten: Float32Array, o: number): void;
  end(visible: boolean): void;
}
/** Le maillage des silhouettes lointaines, pour `cap` personnes au plus ; geos : les corps de foule (geometriesFoule). */
export function silhouettes(cap: number, scene: THREE.Scene, geos: THREE.BufferGeometry[][]): Silhouettes {
  const g = formeSilhouette(), moy = moyennesFoule(geos), M = new THREE.Matrix4(), V = new THREE.Vector3();
  const dyn = (k: number) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * k), k); a.setUsage(THREE.DynamicDrawUsage); return a; };
  // couleurs (haut, bas, cheveux, peau : 12 nombres) et pas (cycle, amplitude) par personne
  const att = { aShirt: dyn(3), aBas: dyn(3), aChev: dyn(3), aPeau: dyn(3), aPas: dyn(2) }, tous = Object.entries(att);
  for (const [nom, a] of tous) g.setAttribute(nom, a);
  const im = new THREE.InstancedMesh(g, materiau(scene), cap); im.count = 0; im.frustumCulled = false; im.castShadow = false; im.receiveShadow = false;
  im.name = 'foule-silhouettes'; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(im);
  let n = 0;
  return {
    im,
    begin() { n = 0; },
    add(s, x, y, sol, h, cycle, ten, o) {
      const mo = moy[s], k = n++, c = mo.c, e = mo.haut / HAUT;
      M.makeRotationY(h).scale(V.set(ten[o + 11] * e, ten[o + 10] * e, ten[o + 11] * e)).setPosition(x, sol, -y); im.setMatrixAt(k, M);
      // teinte de la personne, ou la couleur moyenne du vêtement ou des cheveux d'origine du modèle (teinte négative)
      const q = k * 3, haut = att.aShirt.array, bas = att.aBas.array, chev = att.aChev.array, peau = att.aPeau.array, hale = ten[o + 9];
      for (let i = 0; i < 3; i++) {
        haut[q + i] = ten[o] < 0 ? c[K_HAUT * 3 + i] : ten[o + i]; bas[q + i] = ten[o + 3] < 0 ? c[K_BAS * 3 + i] : ten[o + 3 + i];
        chev[q + i] = ten[o + 6] < 0 ? c[K_CHEV * 3 + i] : ten[o + 6 + i]; peau[q + i] = c[K_PEAU * 3 + i] * hale;
      }
      att.aPas.array[k * 2] = cycle < 0 ? 0 : cycle - PHASE_GAUCHE + 0.25; att.aPas.array[k * 2 + 1] = cycle < 0 ? 0 : BATTEMENT;
    },
    end(visible) {
      im.count = visible ? n : 0; if (!im.count) return;
      // envoi au GPU des seules instances utilisées
      im.instanceMatrix.clearUpdateRanges(); im.instanceMatrix.addUpdateRange(0, n * 16); im.instanceMatrix.needsUpdate = true;
      for (const [, a] of tous) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; }
    },
  };
}
