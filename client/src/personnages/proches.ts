// Personnes proches du paquet facultatif (T74) : modèles Microsoft Rocketbox (licence MIT, tools/humans/proches/) ramenés hors
// ligne sur nos 22 os, pour que tous les clips et couches de pose les animent sans changement. Ici : lecture de la géométrie
// livrée (tools/humans/proches/geo.mjs) et matériau : couleur photo, carte de normales au niveau proche, rugosité, peau moins
// rouge et moins brillante, haut du vêtement teinté par personne, liseré de ciel, ombre cuite de la place reçue.
import * as THREE from 'three';
import { NB } from './squelette';
import { ombreRecue, patch } from './materiaux';

/** Les trois cartes d'un modèle, en un seul atlas chacune : couleur (alpha : découpe des cheveux), normales, et R = haut du
 *  vêtement, G = rugosité, B = peau. */
export interface CartesProche { c: THREE.Texture; n: THREE.Texture; r: THREE.Texture }
export interface Proche {
  joints: THREE.Vector3[]; hauteur: number;
  /** Luminance moyenne (linéaire) du haut du vêtement : la teinte d'une personne la remplace à luminance égale. */
  lum: number;
  pos: Float32Array; nrm: Float32Array; uv: Float32Array; bi: Float32Array; bw: Float32Array;
  /** Par maillage (opaque : corps et tête ; découpé : cheveux), les listes de triangles des trois niveaux de détail. */
  listes: { coupe: boolean; idx: Uint16Array[] }[];
}

/** Lit la géométrie livrée, déjà décompressée : en-tête JSON, sommets quantifiés, listes d'indices (format dans geo.mjs). */
export function lireGeo(buf: ArrayBuffer): Proche {
  const d = new DataView(buf), nj = d.getUint32(0, true);
  const t = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, nj))) as { sommets: number; joints: number[][]; hauteur: number; lum: number; p0: number[]; ps: number[]; listes: { coupe: boolean; n: number[] }[] };
  if (t.joints.length !== NB || !(t.sommets > 0 && t.sommets <= 65535)) throw new Error('proches : géométrie inattendue');
  let o = 4 + nj; const pad = () => { o += (4 - o % 4) % 4; }, nV = t.sommets;
  const prendre = <T>(C: new (b: ArrayBuffer, o: number, l: number) => T, n: number, taille: number): T => { pad(); const a = new C(buf, o, n); o += n * taille; return a; };
  const qp = prendre(Uint16Array, nV * 3, 2), qu = prendre(Uint16Array, nV * 2, 2), qn = prendre(Int8Array, nV * 4, 1), qb = prendre(Uint8Array, nV * 4, 1), qw = prendre(Uint8Array, nV * 4, 1);
  const pos = new Float32Array(nV * 3), nrm = new Float32Array(nV * 3), uv = new Float32Array(nV * 2), bi = new Float32Array(nV * 4), bw = new Float32Array(nV * 4);
  for (let i = 0; i < nV; i++) {
    for (let c = 0; c < 3; c++) { pos[i * 3 + c] = t.p0[c] + qp[i * 3 + c] * t.ps[c]; nrm[i * 3 + c] = qn[i * 4 + c] / 127; }
    uv[i * 2] = qu[i * 2] / 65535; uv[i * 2 + 1] = qu[i * 2 + 1] / 65535;
    for (let c = 0; c < 4; c++) { if (qb[i * 4 + c] >= NB) throw new Error('proches : os inconnu'); bi[i * 4 + c] = qb[i * 4 + c]; bw[i * 4 + c] = qw[i * 4 + c] / 255; }
  }
  const listes = t.listes.map(l => ({ coupe: l.coupe, idx: l.n.map(n => prendre(Uint16Array, n, 2)) }));
  if (o > buf.byteLength || listes.length < 1 || listes.some(l => l.idx.length !== 3)) throw new Error('proches : géométrie tronquée');
  return { joints: t.joints.map(j => new THREE.Vector3(j[0], j[1], j[2])), hauteur: t.hauteur, lum: t.lum, pos, nrm, uv, bi, bw, listes };
}

// Lumière : la lumière directe passe un peu le terminateur, davantage dans le rouge sur la peau (diffusion sous la surface, sans
// carte ni passe) ; le soleil est coupé là où la place est à l'ombre (vSoleil, materiaux.ts).
const LUMIERE = THREE.ShaderChunk.lights_physical_pars_fragment.replace('vec3 irradiance = dotNL * directLight.color;', 'vec3 irradiance = dotNL * directLight.color * vSoleil;')
  .replace('reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );', `
	float nlR = dot( geometryNormal, directLight.direction );
	vec3 wr = mix( vec3( 0.1 ), vec3( 0.36, 0.27, 0.22 ), gPeau ), wNL = saturate( ( nlR + wr ) / ( 1.0 + wr ) );
	reflectedLight.directDiffuse += wNL * directLight.color * vSoleil * diffuseBRDF * ( 1.0 - F );`);
if (!LUMIERE.includes('* vSoleil;') || !LUMIERE.includes('wNL * directLight.color')) throw new Error('proches : morceau de nuanceur introuvable');
// Liseré de ciel sur les bords tournés vers le haut : détache la silhouette du sol sans lumière supplémentaire
const BORD = `{ float bord = 1.0 - saturate( dot( normal, normalize( vViewPosition ) ) ); bord *= bord; bord *= bord;
	outgoingLight += uCielBord.rgb * uCielBord.a * mix( diffuseColor.rgb, vec3( 0.6 ), 0.3 ) * bord * ( 0.5 + 0.5 * inverseTransformDirection( normal, viewMatrix ).y ); }
#include <opaque_fragment>`;
const CARTE = `float roughnessFactor = roughness;
	vec4 texelRoughness = texture2D( roughnessMap, vRoughnessMapUv ); roughnessFactor *= texelRoughness.g; gPeau = texelRoughness.b;
	// haut du vêtement : la teinte de la personne à la luminance du tissu (vShirt.r < 0 : vêtement d'origine)
	diffuseColor.rgb = mix( diffuseColor.rgb, dot( diffuseColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) ) * vShirt, texelRoughness.r * step( 0.0, vShirt.r ) );
	// peau : un peu moins saturée et moins rouge (le soleil chaud du jeu la rougit déjà)
	diffuseColor.rgb = mix( diffuseColor.rgb, vec3( dot( diffuseColor.rgb, vec3( 0.3, 0.59, 0.11 ) ) ), 0.14 * gPeau ); diffuseColor.r *= 1.0 - 0.05 * gPeau;`;
const FORCE_BORD = 0.5;

/** Cartes d'attente de 1 px : les gabarits compilés avant le départ (rendu.ts) portent les mêmes variantes que les vrais matériaux. */
export function cartesAttente(): CartesProche {
  const [c, n, r] = [[150, 150, 150, 255], [128, 128, 255, 255], [0, 204, 0, 255]].map((v, i) => { const t = new THREE.DataTexture(new Uint8Array(v), 1, 1); if (i === 0) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; });
  return { c, n, r };
}

/** Matériau d'un maillage : un seul code, quatre variantes compilées (proche avec normales ou lointain, opaque ou découpé). */
export function matProche(k: CartesProche, bones: THREE.DataTexture, pres: boolean, coupe: boolean, scene: THREE.Scene): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ map: k.c, normalMap: pres ? k.n : null, roughnessMap: k.r, roughness: 1, metalness: 0 });
  // convention glTF des cartes, tangentes calculées dans le nuanceur à partir d'UV dont v descend
  mat.normalScale.set(1, -1);
  if (coupe) { mat.alphaTest = 0.5; mat.alphaToCoverage = true; mat.side = THREE.DoubleSide; }
  const ciel = new THREE.Vector4(0.5, 0.6, 0.8, FORCE_BORD);
  patch(mat, bones, sh => {
    scene.traverse(o => { if (o instanceof THREE.HemisphereLight) ciel.set(o.color.r * o.intensity, o.color.g * o.intensity, o.color.b * o.intensity, FORCE_BORD); });
    sh.uniforms.uCielBord = { value: ciel }; ombreRecue(sh);
    sh.fragmentShader = 'uniform vec4 uCielBord; varying float vSoleil; varying vec3 vShirt;\nfloat gPeau = 0.0;\n' + sh.fragmentShader.replace('#include <lights_physical_pars_fragment>', LUMIERE)
      .replace('#include <roughnessmap_fragment>', CARTE).replace('#include <opaque_fragment>', BORD).replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
	// peau : reflet moins « plastique » (moitié moins fort, jamais plus lisse que 0,62 ; les yeux ne sont pas de la peau)
	material.specularColor *= 1.0 - 0.55 * gPeau; material.roughness = mix( material.roughness, max( material.roughness, 0.62 ), gPeau );`);
    if (!sh.fragmentShader.includes('gPeau = texelRoughness.b') || !sh.fragmentShader.includes('uCielBord.rgb') || !sh.fragmentShader.includes('material.specularColor *= 1.0 - 0.55')) throw new Error('proches : nuanceur');
  });
  mat.customProgramCacheKey = () => 'proche';
  return mat;
}
/** Ombre portée (niveau proche) : même squelette ; cheveux découpés comme à l'écran. */
export function profondeurProche(k: CartesProche, bones: THREE.DataTexture, coupe: boolean): THREE.MeshDepthMaterial {
  const dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  if (coupe) { dm.map = k.c; dm.alphaTest = 0.5; }
  patch(dm, bones); dm.customProgramCacheKey = () => 'proche-ombre';
  return dm;
}
