// T1468 (essai) : « matière photographiée » sur 40 m de la rue Royale, derrière `?matiere` (à mettre avant le `#`, éteint par défaut ; se
// combine avec `?cuit`). `tools/cuit/matiere.py` a photographié hors ligne les deux façades et le sol ; ici on ne fait que les lire :
//  - pierre (murs et relief) : une photo en couleur, posée de face, remplace la couleur du jeu, qui l'éclaire ensuite comme avant ; là où la
//    photo est vide (fenêtres, portes), rien ne change. Une face en retour lit la pierre voisine, dépliée de la longueur du retour ;
//  - sol : un facteur de couleur et une rugosité à 2 cm, par-dessus les pavés et les dalles du jeu.
import * as THREE from 'three';
import { ATTENTE_ESSAI_MS, envoyerVerifie, ESSAI, essaiAllume, noterEssai, noterPose, recuEssai } from './cuit-essai';
import type { PaquetZone } from './zones/paquet';

const MURS = 'cuit/royale-matiere-v1-mur.webp', SOL = 'cuit/royale-matiere-v1-sol.webp', ATTENTE_MS = 4000;
/** Nombres de `tools/cuit/matiere.py` : le tronçon, les plans des murs, et le rangement des images. */
export const PLAN = { u0: 244.52, pas: 0.02, l: 2048, coupe: 6.56, haut: 16.04, nb: 328, nh: 237, marge: 8, k: 3, ksol: 2, ouest: 13.9, est: 14.4, x0: -14.4, ls: 1440 };
const H = 2 * PLAN.nb + PLAN.nh + 6 * PLAN.marge, f = (v: number): string => v.toFixed(5);
const voulu = (): boolean => (ESSAI && essaiAllume()) || (typeof location !== 'undefined' && /[?&]matiere(?:=1)?(?:&|$)/.test(location.search));

/** Remplace `a` par `b` dans `s` ; une version de Three.js ou un crochet qui a changé se voit au lieu de s'éteindre sans bruit. */
function pose(s: string, a: string, b: string): string {
  if (!s.includes(a)) throw new Error(`matière : repère absent (${a})`);
  return s.replace(a, b);
}
type Crochet = (sh: { vertexShader: string; fragmentShader: string; uniforms: Record<string, THREE.IUniform> }) => void;
function accrocher(m: THREE.Material, cle: string, plus: Crochet): void {
  const avant = m.onBeforeCompile, k = m.customProgramCacheKey;
  m.onBeforeCompile = function (this: THREE.Material, sh, r) { avant.call(this, sh, r); plus(sh); };
  m.customProgramCacheKey = function (this: THREE.Material) { return k.call(this) + cle; };
}
/** Fondu aux deux bouts du tronçon, en mètres le long de la rue. */
const fondu = (u: string): string => `clamp( min( ${u} - 245.0, 285.0 - ${u} ) / 1.2, 0.0, 1.0 )`;

/** À l'ombre, le jeu refroidit l'ambiance des murs (`PIERRE_JOUR.mur`) mais pas celle du relief : la même pierre y virait au jaune. Un peu
 *  plus clair que le mur : un nez d'appui voit plus de ciel. */
const OMBRE_RELIEF = '\n\tdiffuseColor.rgb *= mix( vec3( 1.0 ), vec3( 0.58, 0.66, 0.84 ), photoA * ( 1.0 - vPhoto.w ) );';

/** Murs et pierre en relief : la photo à la place de la couleur. `cuit` : le matériau porte déjà le facteur de `?cuit`, que la photo contient. */
export function crochetPierre(m: THREE.Material, photo: { value: THREE.Texture }, relief = false): void {
  const P = PLAN, hauteur = f(1 / H);
  accrocher(m, relief ? '-matiere-relief' : '-matiere', sh => {
    sh.uniforms.photoMur = photo;
    sh.vertexShader = pose(pose(sh.vertexShader, '#include <common>', '#include <common>\nvarying vec4 vPhoto;'), '#include <project_vertex>', `#include <project_vertex>
	{ vec3 p = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz, n = mat3( modelMatrix ) * normal; float cote = p.x < 0.0 ? 0.0 : 1.0, e = mix( ${f(P.ouest)}, ${f(P.est)}, cote ) - abs( p.x );
	  vPhoto = vec4( - p.z - n.z * e, p.y + n.y * e, abs( p.x ), cote ); }`);
    sh.fragmentShader = pose(pose(sh.fragmentShader, '#include <common>', '#include <common>\nuniform sampler2D photoMur;\nvarying vec4 vPhoto;'), '#include <color_fragment>', `#include <color_fragment>
	float photoA = ${fondu('vPhoto.x')};
	if ( photoA > 0.0 && vPhoto.y < ${f(P.haut)} && vPhoto.z > 12.0 && vPhoto.z < 16.5 ) {
		vec2 q = vec2( vPhoto.x - ${f(P.u0)}, max( vPhoto.y, 0.0 ) ), gx = dFdx( vPhoto.xy ), gy = dFdy( vPhoto.xy ); bool bas = q.y < ${f(P.coupe)};
		vec2 d = vec2( ${f(1 / P.pas / P.l)}, ${f(1 / P.pas / H)} ) * ( bas ? 1.0 : 0.5 );
		q = bas ? q * d + vec2( 0.0, ( ${f(P.marge)} + vPhoto.w * ${f(P.nb + 2 * P.marge)} ) * ${hauteur} ) : vec2( q.x, q.y - ${f(P.coupe)} ) * d + vec2( 0.5 * vPhoto.w, ${f((2 * P.nb + 5 * P.marge) / H)} );
		vec4 ph = textureGrad( photoMur, q, gx * d, gy * d ); photoA *= smoothstep( 0.35, 0.65, ph.a );
		diffuseColor.rgb = mix( diffuseColor.rgb, ph.rgb * ph.rgb * ${f(P.k)}, photoA );
	} else photoA = 0.0;${relief ? OMBRE_RELIEF : ''}`);
    // façade à l'ombre de la rue : son soleil est caché par l'immeuble, mais le jeu, sans ombre portée ici, éclairait les retours tournés vers lui
    sh.fragmentShader = pose(sh.fragmentShader, '#include <lights_fragment_end>', `#include <lights_fragment_end>
	{ float aLOmbre = photoA * ( 1.0 - vPhoto.w ); reflectedLight.directDiffuse *= 1.0 - aLOmbre; reflectedLight.directSpecular *= 1.0 - aLOmbre; }`);
    // la lumière de `?cuit` est déjà dans la photo
    sh.fragmentShader = sh.fragmentShader.replace('reflectedLight.directDiffuse *= cuit;', 'cuit = mix( cuit, vec3( 1.0 ), photoA );\n\t  reflectedLight.directDiffuse *= cuit;');
  });
}

/** Sol : facteur de couleur et rugosité. */
export function crochetSol(m: THREE.Material, photo: { value: THREE.Texture }): void {
  const P = PLAN;
  accrocher(m, '-matiere', sh => {
    sh.uniforms.photoSol = photo;
    sh.vertexShader = pose(pose(sh.vertexShader, '#include <common>', '#include <common>\nvarying vec2 vPhoto;'), '#include <project_vertex>', '#include <project_vertex>\n\tvPhoto = ( modelMatrix * vec4( transformed, 1.0 ) ).xz;');
    sh.fragmentShader = pose(pose(sh.fragmentShader, '#include <common>', '#include <common>\nuniform sampler2D photoSol;\nvarying vec2 vPhoto;'), '#include <metalnessmap_fragment>', `{ float a = abs( vPhoto.x ) < ${f(-P.x0)} ? ${fondu('( - vPhoto.y )')} : 0.0;
	vec2 ph = texture2D( photoSol, vec2( vPhoto.x - ${f(P.x0)}, - vPhoto.y - ${f(P.u0)} ) * vec2( ${f(1 / P.pas / P.ls)}, ${f(1 / P.pas / P.l)} ) ).rg;
	diffuseColor.rgb *= mix( 1.0, ph.r * ph.r * ${f(P.ksol)}, a ); roughnessFactor = mix( roughnessFactor, clamp( roughnessFactor * ph.g * 1.25, 0.05, 1.0 ), a ); }
	#include <metalnessmap_fragment>`);
  });
}

const image = async (u: string): Promise<ImageBitmap> => createImageBitmap(await (await (ESSAI ? recuEssai(u) : fetch(u, { credentials: 'same-origin' }))).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });

/** Pendant le chantier du lieu : charge les deux images, puis rend ce qu'il reste à faire à ses matériaux (`pierre` : le matériau partagé du
 *  relief, dont le lieu reçoit une copie). Nul drapeau éteint, hors de la rue Royale, ou si une image manque. */
export function* photographier(nom: string, p: PaquetZone): Generator<void, ((mats: Map<string, THREE.Material | null>, a: { textures: THREE.Texture[]; materiaux: THREE.Material[] }, r: THREE.WebGLRenderer, pierre: THREE.Material | null) => void) | null, void> {
  if (nom !== 'royale' || !voulu()) return null;
  let lu: ImageBitmap[] | null = null, fini = false; const t = performance.now();
  Promise.all([image(MURS), image(SOL)]).then(x => { lu = x; }, e => console.warn('matière photographiée', e)).finally(() => { fini = true; });
  while (!fini && performance.now() - t < (ESSAI ? ATTENTE_ESSAI_MS : ATTENTE_MS)) yield;
  const im = lu as ImageBitmap[] | null;
  if (ESSAI && !im) noterEssai(fini ? 'matière non posée : une image a manqué' : `matière non posée : images pas arrivées en ${ATTENTE_ESSAI_MS / 1000} s`);
  if (!im) return null;
  return (mats, a, r, pierre) => {
    const [mur, sol] = im.map((b, i) => {
      const x = new THREE.Texture(b); x.flipY = false; x.anisotropy = 2; x.minFilter = THREE.LinearMipmapLinearFilter; if (i) x.format = THREE.RGFormat;
      x.needsUpdate = true; x.onUpdate = () => { b.close(); }; a.textures.push(x);
      ESSAI ? envoyerVerifie(r, x, i ? 'sol' : 'mur') : r.initTexture(x); return { value: x };
    });
    for (const n of ['z-mur', 'z-mur-dos']) { const m = mats.get(n); if (m) crochetPierre(m, mur); }
    const s = mats.get('z-sol'); if (s) crochetSol(s, sol);
    if (pierre && p.mailles.some(m => m.mat === 'vcFlatP')) {
      const c = pierre.clone(); c.onBeforeCompile = pierre.onBeforeCompile; c.customProgramCacheKey = pierre.customProgramCacheKey; crochetPierre(c, mur, true); a.materiaux.push(c); mats.set('vcFlatP', c);
    }
    if (ESSAI) noterPose(`matière branchée : ${['z-mur', 'z-mur-dos', 'z-sol', 'vcFlatP'].filter(n => mats.get(n)).join(', ')}`);
  };
}
