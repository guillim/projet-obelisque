// Le sol habité (T399) : feuilles mortes, papiers, gobelets, avaloirs, caniveaux mouillés et flaques où se lisent le ciel, les façades,
// les arbres et l'obélisque. Un maillage, un matériau, un appel de dessin, fondu sur le sol juste après la peinture routière : les taches
// d'ombre le foncent comme le sol. Il est éclairé comme la peinture (ombre unique, carte de nuit de T395). Le reflet d'une flaque est
// compté, sans caméra ni cible de rendu : un ciel en dégradé, et le rayon réfléchi rencontre la boîte des façades de la place.
// Où et quoi : `sol-depots.ts`. Petits volumes : seulement autour du joueur, ils rentrent dans le sol avant la distance où on les retire.
import * as THREE from 'three';
import { hypot } from '@shared/maths';
import { WORLD } from '@shared/world';
import { OMBRE_SOL, OUVERT, ombreUniquePars, SOL_SOLEIL } from '../soleil';
import { BRUIT_GLSL, NEIGE } from '../neige';
import { cielPhotoEtat } from './ciel-photo';
import { VENT } from '../saison';
import type { Decor } from './contexte';
import { deposer, ESPECE, type Depots } from './sol-depots';
import { FLOU_U } from './flou';
import { poseNuit, SOL_NUIT_PARS, SOL_NUIT_U } from './sol-nuit';

export const VIVANT = {
  nom: 't399-sol-vivant',
  /** volumes : entiers jusqu'à `fondu[0]` m de la caméra, rentrés à `fondu[1]` ; retenus dans l'index à `rayon` m du joueur, relu tous les `pas` m */
  fondu: [18, 26], rayon: 29, pas: 3,
  /** eau et avaloirs : retenus dans l'index à `loin` m du joueur ; jonchées à `feuillage[2]`, déjà effacées entre `[0]` et `[1]` m de la caméra */
  loin: 130, feuillage: [56, 76, 79],
  /** ne sont retenus que les objets devant la caméra, à `cos` de son axe et `marge` m près ; l'index est refait quand elle a tourné de `tour` rad
   *  (70° de part et d'autre, dont 13° de rotation permise : l'image en montre 52° à 667 × 297) */
  cos: 0.34, marge: 9, tour: 0.22,
  /** tuile des feuilles : côté en mètres, texels, nombre de feuilles */
  tuile: 2.4, texels: 512, feuilles: 760, amas: 34,
} as const;

/** Tuile de feuilles mortes, sans couture, en quatre mesures : r = ton (brun sombre, paille), v = modelé, b = rang de la feuille, alpha = sa
 *  couverture, adoucie au texel. La couverture est à part du rang : ses niveaux réduits donnent des bords lisses et la bonne part de feuilles
 *  au loin (un seuil sur le rang seul coupait le bord en escalier et papillotait). Le rang déborde de trois texels autour de la feuille,
 *  pour rester franc sous un bord à demi couvert. Feuilles en amas, de 2 à 11 cm, une sur six enroulée ; les dernières posées ont le plus
 *  haut rang : celle du dessus paraît avant celle qu'elle couvre. */
export function tuileFeuilles(): Uint8Array<ArrayBuffer> {
  const T = VIVANT.texels, o = new Uint8Array(T * T * 4); let sd = 77;
  const r = () => ((sd = (sd * 1664525 + 1013904223) >>> 0) / 4294967296), C = Array.from({ length: VIVANT.amas }, () => [r() * T, r() * T, (0.03 + 0.13 * r()) * T]);
  for (let i = 0; i < T * T; i++) { o[i * 4] = 110; o[i * 4 + 1] = 128; }
  for (let n = 0; n < VIVANT.feuilles; n++) {
    const [ax, ay, e] = C[Math.floor(r() * r() * C.length)], seule = r() < 0.12, cx = seule ? r() * T : ax + (r() + r() + r() - 1.5) * e, cy = seule ? r() * T : ay + (r() + r() + r() - 1.5) * e;
    const l = (r() < 0.25 ? 0.011 + 0.012 * r() : 0.026 + 0.03 * r()) / VIVANT.tuile * T, roule = r() < 0.17, lobe = r() < 0.35 ? 0.2 : 0.05, w = l * (roule ? 0.24 : 0.42 + 0.2 * r()), an = r() * 6.283, ca = Math.cos(an), sa = Math.sin(an), q = r(), ton = 255 * (q < 0.12 ? 0.75 + 0.25 * r() : 0.1 + 0.5 * r()), g = 0.85 + 0.3 * r(), rang = 60 + Math.floor(195 * (n + 1) / VIVANT.feuilles), R = Math.ceil(l) + 3;
    for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) { const u = (x * ca + y * sa) / l, v = (-x * sa + y * ca) / w, au = Math.min(1, Math.abs(u)), d = ((1 - au * au) * (1 - lobe + lobe * Math.cos(u * 9)) - Math.abs(v)) * w - Math.max(0, Math.abs(u) - 1) * l; if (d < -3) continue;
      const i = ((((cy + y) % T + T) % T | 0) * T + (((cx + x) % T + T) % T | 0)) * 4, c = Math.max(0, Math.min(1, d + 0.5)), a = o[i + 3] / 255; o[i + 3] = 255 * (c + a * (1 - c));
      if (c > 0.5 || a === 0) { o[i] = ton; o[i + 1] = Math.max(0, Math.min(255, 128 * g * (roule ? 1 + 0.4 * v : v > 0 ? 1.08 : 0.92))); o[i + 2] = rang; } } }
  return o;
}

const HW = WORLD.halfW.toFixed(2), HH = WORLD.halfH.toFixed(2);
/** Bruit de valeur sans sinus, le même sur toutes les puces. */
const BRUIT = `
float vivH( vec2 p ) { vec3 q = fract( p.xyx * vec3( 0.1031, 0.103, 0.0973 ) ); q += dot( q, q.yzx + 19.19 ); return fract( ( q.x + q.y ) * q.z ); }
float vivN( vec2 p ) { vec2 i = floor( p ), f = p - i; f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( vivH( i ), vivH( i + vec2( 1.0, 0.0 ) ), f.x ), mix( vivH( i + vec2( 0.0, 1.0 ) ), vivH( i + vec2( 1.0, 1.0 ) ), f.x ), f.y ); }`;
/** Ce que montre l'eau dans la direction (d, e) (cap unitaire dans le plan, pente montante) depuis le point p : le vrai ciel, puis obélisque, puis
 *  façades au nord, arbres ailleurs, à la distance où le rayon sort de la boîte de la place. Couleurs d'écran (après la courbe de tons). */
export const REFLET_GLSL = `
/** Dalle sous le point : rang et place dans la grille du sol (decor/sol.ts : 1,6 × 0,8 m, ou 1,2 × 0,6 m sur les aires), puis distance aux joints (m). */
vec4 vivDalle( vec2 uv, float haut ) {
	vec2 m = haut > 0.05 ? vec2( 1.2, 0.6 ) : vec2( 1.6, 0.8 ), g = uv * vec2( ${(WORLD.halfW * 2).toFixed(2)}, ${(WORLD.halfH * 2).toFixed(2)} ) / m; g.x += 0.5 * mod( floor( g.y ), 2.0 );
	return vec4( g, ( 0.5 - abs( fract( g ) - 0.5 ) ) * m ); }
vec3 vivReflet( vec2 p, vec2 d, float e, float nuit ) {
	// les rides étirent le reflet vers l'horizon : il est lu à 60 % de sa hauteur, là où le ciel est pâle
	// la voûte de ce monde, lue comme elle est dessinée (hémisphère du haut, tons et espace de l'écran) ; pendant le fondu du ciel photo, un ton uni
	vec3 ciel = textureLod( vivCiel, vec2( atan( - d.y, - d.x ) * 0.1591549, atan( e ) * 0.6366198 * 0.6 ), 0.0 ).rgb * vivCielC;
	#ifdef TONE_MAPPING
	ciel = toneMapping( ciel );
	#endif
	ciel = linearToOutputTexel( vec4( ciel, 1.0 ) ).rgb; ciel = mix( ciel, mix( vec3( 0.8, 0.86, 0.92 ), vec3( 0.13, 0.09, 0.19 ), nuit ), vivCielK );
	ciel = mix( vec3( dot( ciel, vec3( 0.3, 0.59, 0.11 ) ) ), ciel, 0.6 - 0.35 * nuit ) * ( 1.0 - 0.5 * nuit );   // la nuit, l'horizon pourpre mêlé aux lampes faisait une tache rose
	vec2 g = vec2( d.x > 0.0 ? 118.0 : -112.0, d.y > 0.0 ? 166.0 : -205.0 ), t2 = ( g - p ) / ( d + vec2( d.x > 0.0 ? 1e-4 : -1e-4, d.y > 0.0 ? 1e-4 : -1e-4 ) );
	float t = min( t2.x, t2.y ), nord = step( t2.y, t2.x ) * step( 0.0, d.y ); vec2 q = p + d * t; float a = t2.x < t2.y ? q.y : q.x, z = t * e;
	float feuilles = 8.5 + 7.0 * vivN( vec2( a * 0.13, 3.0 ) ) + 2.5 * vivN( vec2( a * 0.7, 9.0 ) ), pal = 24.5 * step( 13.0, abs( a ) ) * step( abs( a ), 92.0 );
	float haut = mix( feuilles, max( pal, 12.0 ), nord ), colonnes = 0.82 + 0.18 * step( 0.45, fract( a * 0.18 ) );
	vec3 mur = mix( vec3( 0.27, 0.33, 0.15 ) * ( 0.6 + 0.6 * vivN( vec2( a, z ) * 0.5 ) ), z > 20.5 ? vec3( 0.36, 0.39, 0.45 ) : vec3( 0.72, 0.68, 0.6 ) * colonnes, nord );
	if ( d.x > 0.0 && t2.x < t2.y && z < 6.4 ) mur = vec3( 0.7, 0.67, 0.6 );
	ciel = mix( ciel, mix( mur, mur * vec3( 0.14, 0.16, 0.3 ), nuit ), smoothstep( 0.5, -0.5, z - haut ) );
	float o = - dot( p, d ), zo = o * e, ec = abs( p.x * d.y - p.y * d.x ), lo = zo < 9.0 ? 1.7 : 1.25 - 0.018 * zo;
	if ( o > 2.0 && zo < 33.0 ) ciel = mix( ciel, mix( vec3( 0.62, 0.45, 0.37 ), vec3( 0.3, 0.17, 0.17 ), nuit ), clamp( ( lo - ec ) * 4.0 + 0.5, 0.0, 1.0 ) );
	return ciel; }`;
/** Couleur et couverture, par espèce (remplace `color_fragment`). `vivEau` : part de reflet, gardée pour la fin du nuanceur. */
export const VIVANT_GLSL = `#include <color_fragment>
	float vivEau = -1.0; vec2 vM = vK.xy;
	if ( vK.w > 0.5 && vK.w < 1.5 ) {
	  // jonchée : les feuilles dont le rang dépasse le seuil, plus serrées dans les joints des dalles ; dès que le pixel approche la taille d'une
	  // feuille, leur part moyenne ; dessous, un peu de poussière
	  // (T560) à grande vitesse, les feuilles se fondent de même en une traînée : leur part moyenne, leur couleur lue plus floue
	  float fl = length( uFlou ); vec2 fw = fwidth( vM ), gj = vivDalle( vS, vHaut ).zw; float px = max( fw.x, fw.y ) + fl * 0.4, dens = clamp( vK.z * ( 0.4 + 0.75 * vivN( vM * 1.9 ) + 0.45 * smoothstep( 0.09, 0.0, min( gj.x, gj.y ) ) ), 0.0, 1.0 ); vec4 f = texture2D( vivFeuilles, vM * ${(1 / VIVANT.tuile).toFixed(4)}, min( fl * 40.0, 5.0 ) );
	  float net = f.a * smoothstep( 0.84 - dens * 0.86, 1.04 - dens * 0.86, f.b ), loin = dens * dens * 0.4;
	  diffuseColor.rgb = ( f.r < 0.5 ? mix( vec3( 0.13, 0.085, 0.048 ), vec3( 0.36, 0.245, 0.13 ), f.r * 2.0 ) : mix( vec3( 0.36, 0.245, 0.13 ), vec3( 0.47, 0.37, 0.19 ), f.r * 2.0 - 1.0 ) ) * ( 0.45 + 1.1 * f.g );
	  diffuseColor.a = max( mix( net, loin, clamp( px * 28.0 - 0.5, 0.0, 1.0 ) ), 0.16 * dens );
	} else if ( vK.w > 1.5 && vK.w < 2.5 ) {
	  // une pellicule sur un dallage inégal : au bord, des dalles penchées émergent et l'eau reste dans leurs joints (vColor : 1 sur les dalles, 0 sur les pavés)
	  vec4 dl = vivDalle( vS, vHaut ); vec2 dq = floor( dl.xy ); float h = vK.z + ( vivN( vM * 0.6 ) - 0.5 ) * 0.9 + ( vivN( vM * 2.1 ) - 0.5 ) * 0.45 + ( vivN( vM * 8.0 ) - 0.5 ) * 0.22;
	  h += vColor.r * ( ( vivH( dq ) - 0.5 ) * 0.42 + dot( fract( dl.xy ) - 0.5, vec2( vivH( dq + 3.7 ), vivH( dq + 8.1 ) ) - 0.5 ) * 0.7 + 0.16 * smoothstep( 0.03, 0.0, min( dl.z, dl.w ) ) );
	  float hum = ( 0.45 * smoothstep( -0.92, -0.8, h ) + 0.55 * smoothstep( -0.6, -0.1, h ) ) * smoothstep( -1.1, -0.8, vK.z );
	  vivEau = max( smoothstep( -0.04 - fwidth( h ), 0.42, h ), 0.1 * hum ); diffuseColor = vec4( 0.0, 0.0, 0.0, 0.24 * hum );
	} else if ( vK.w > 2.5 && vK.w < 3.5 ) {
	  // avaloir : fentes de 3 cm dans la fonte, filtrées à la taille du pixel
	  float gw = max( fwidth( vK.x ), 1e-4 ) / 0.07, gx = abs( fract( vK.x / 0.07 ) - 0.5 ) * 2.0, fente = clamp( ( 0.45 - gx ) / ( 2.0 * gw ) + 0.5, 0.0, 1.0 ); fente = mix( fente, 0.45, clamp( gw * 1.6 - 0.5, 0.0, 1.0 ) ) * step( abs( vK.y ), 0.19 ) * step( abs( vK.x ), 0.37 );
	  diffuseColor.rgb *= 1.0 - 0.9 * fente;
	} else if ( vK.w > 3.5 ) {
	  if ( vK.z > 1.5 ) {
	    // semelle et talon, gauche ou droite (vK.z) ; creux doux, bourrelet de neige clair autour ; rien là où le sol est de la glace nue (même calcul que GLACE_SOL)
	    vec2 q = vK.xy * vec2( 0.19, 0.085 ), gp = vec2( ( vS.x * 2.0 - 1.0 ) * ${HW}, ( 1.0 - vS.y * 2.0 ) * ${HH} ); q.y *= vK.z > 2.5 ? -1.0 : 1.0; q.y -= 0.012 * smoothstep( 0.0, 0.1, abs( q.x - 0.02 ) );
	    float se = length( ( q - vec2( 0.05, 0.0 ) ) / vec2( 0.092, 0.046 ) ), ta = length( ( q - vec2( -0.098, 0.0 ) ) / vec2( 0.047, 0.034 ) ), pi = min( se, ta ), aa = fwidth( pi );
	    float creux = 1.0 - smoothstep( 0.72 - aa, 1.02 + aa, pi ), bord = smoothstep( 0.95, 1.12, pi ) * ( 1.0 - smoothstep( 1.12, 1.5, pi ) );
	    float neig = smoothstep( 0.6, 0.72, nBr( gp * 0.11 ) * 0.6 + nBr( gp * 0.37 + 5.0 ) * 0.28 + nBr( gp * 1.9 ) * 0.12 + 0.13 * smoothstep( 0.05, 0.12, vHaut ) );
	    diffuseColor = vec4( mix( vec3( 0.86, 0.91, 0.99 ), vec3( 0.3, 0.38, 0.55 ), creux ), max( creux * 0.6, bord * 0.5 ) * neig );
	  }
	  else { float n = vivN( vM * 2.3 ) * 0.6 + vivN( vM * 7.0 ) * 0.4; diffuseColor.a = smoothstep( 0.0, 0.3, vK.z * 1.35 - n * 0.75 ); diffuseColor.rgb *= 0.86 + 0.24 * n; }
	}`;
/** Après la courbe de tons, avant la brume : l'eau prend son reflet. Après la brume : couleur prémultipliée (mélange 1, 1 − alpha). */
export const EAU_GLSL = `#include <colorspace_fragment>
	float vivF = 1.0;
	if ( vivEau > 0.0 ) {
	  vec3 vv = normalize( vec3( vM.x, vHaut, - vM.y ) - cameraPosition ); float on = ( vivN( vM * 3.1 + vec2( vivT * 0.5, vivT * 0.23 ) ) - 0.5 ) * 0.02 + ( vivN( vM * 0.9 - vivT * 0.17 ) - 0.5 ) * 0.03;
	  float c = - vv.y; vec2 dd = normalize( vec2( vv.x + on * 0.6, - vv.z + on * 0.4 ) ); float e = max( c / sqrt( max( 1.0 - c * c, 1e-4 ) ) + on, 0.004 ), nuit = step( 1e-4, uSolNuit.w );
	  float fr = 1.0 - clamp( c, 0.0, 1.0 ); vivF = ( 0.02 + 0.98 * fr * fr * fr * fr * fr ) * vivEau;
	  vec3 r = vivReflet( vM, dd, e, nuit );
	  if ( nuit > 0.5 ) { float av = max( - dot( vViewPosition.yz, uSolVue.xy ), 0.5 ); vec3 sb = texture2D( uSolBande, vec2( 0.5 - uSolVue.z * vViewPosition.x / av + on * 0.4, uSolVue.w / ( av + uSolVue.w ) ) ).rgb; r += sb * sb * 5.0 * vec3( 0.8, 0.95, 0.9 ); }
	  gl_FragColor.rgb = r;
	}`;
const FIN_GLSL = `#include <fog_fragment>
	if ( vivEau > 0.0 ) gl_FragColor = vec4( gl_FragColor.rgb * vivF, 1.0 - ( 1.0 - vivF ) * ( 1.0 - gl_FragColor.a ) );
	else gl_FragColor.rgb *= gl_FragColor.a;`;

/** Le ciel que l'eau reflète : l'image de la voûte visible (jour, photo ou nuit), sa couleur, et la part de ton uni pendant le fondu du ciel photo
 *  (pleine quand la voûte change d'image, nulle avant et après : le reflet ne saute pas). */
export const CIEL_VU = { vivCiel: { value: null as THREE.Texture | null }, vivCielC: { value: new THREE.Color(1, 1, 1) }, vivCielK: { value: 0 } };
let voute: THREE.Mesh | null = null;
function suivreCiel(scene: THREE.Scene): void {
  if (!voute || !voute.visible) { voute = null; for (let i = 0; i < scene.children.length; i++) { const o = scene.children[i]; if (o.visible && (o.name === 'ciel' || o.name === 'nuit-ciel')) voute = o as THREE.Mesh; } if (!voute) return; }
  const m = voute.material as THREE.MeshBasicMaterial; CIEL_VU.vivCiel.value = m.map; CIEL_VU.vivCielC.value.copy(m.color);
  const { k } = cielPhotoEtat(); CIEL_VU.vivCielK.value = voute.name === 'ciel' && k > 0 && k < 1 ? Math.min(1, 4 * k) : voute.name === 'ciel' && k >= 1 ? Math.max(0, CIEL_VU.vivCielK.value - 0.01) : 0;
}

export function materiauVivant(sol: THREE.Texture): THREE.MeshLambertMaterial {
  const t = new THREE.DataTexture(tuileFeuilles(), VIVANT.texels, VIVANT.texels); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true;
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  m.onBeforeCompile = sh => { Object.assign(sh.uniforms, SOL_NUIT_U, CIEL_VU, FLOU_U); sh.uniforms.solCarte = { value: sol }; sh.uniforms.vivFeuilles = { value: t }; sh.uniforms.vivT = VENT; sh.uniforms.solOmbre = OMBRE_SOL; sh.uniforms.uDevantO = OUVERT.boite; sh.uniforms.uOuvert = OUVERT.ombre; sh.uniforms.solSoleil = SOL_SOLEIL;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aK;\nvarying vec4 vK;\nvarying vec2 vS;\nvarying float vHaut;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
	vK = aK;
	// un petit volume rentre dans le sol, vers son milieu, avant la distance où il quitte l'index
	if ( aK.w < 0.5 ) { float fo = smoothstep( ${VIVANT.fondu[1].toFixed(1)}, ${VIVANT.fondu[0].toFixed(1)}, distance( cameraPosition.xz, vec2( aK.x, - aK.y ) ) ); transformed.xz = mix( vec2( aK.x, - aK.y ), transformed.xz, fo ); }
	if ( aK.w > 0.5 && aK.w < 1.5 ) vK.z *= smoothstep( ${VIVANT.feuillage[1].toFixed(1)}, ${VIVANT.feuillage[0].toFixed(1)}, distance( cameraPosition.xz, position.xz ) );
	if ( aK.w > 1.5 && aK.w < 2.5 ) vK.xy = vec2( position.x, - position.z );
	vHaut = position.y; vS = vec2( ( transformed.x + ${HW} ) / ${(WORLD.halfW * 2).toFixed(2)}, ( ${HH} - transformed.z ) / ${(WORLD.halfH * 2).toFixed(2)} );`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec4 vK;
varying vec2 vS;
varying float vHaut;
uniform sampler2D solCarte;
uniform sampler2D vivFeuilles;
uniform vec2 uFlou;
uniform float vivT;
uniform sampler2D vivCiel;
uniform vec3 vivCielC;
uniform float vivCielK;${SOL_NUIT_PARS}${BRUIT}${BRUIT_GLSL}${REFLET_GLSL}`)
      .replace('#include <lights_lambert_pars_fragment>', '#include <lights_lambert_pars_fragment>' + ombreUniquePars('Lambert'))
      .replace('#include <color_fragment>', VIVANT_GLSL + '\n	solCuit = 1.0 - texture2D( solCarte, vS ).g;')
      .replace('vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;',
        'vec3 outgoingLight = ( reflectedLight.directDiffuse + reflectedLight.indirectDiffuse ) * mix( solOmbre, solSoleil, solReste ) + totalEmissiveRadiance;' + poseNuit('vS'))
      .replace('#include <colorspace_fragment>', EAU_GLSL).replace('#include <fog_fragment>', FIN_GLSL); };
  m.customProgramCacheKey = () => 'sol-vivant'; m.userData.nue = true;   // à Noël il montre ses congères et ses pas, sans variante enneigée
  return m;
}

/** Maillage et choix des objets à dessiner. `choisir` ne réécrit l'index que si le joueur a bougé de `pas` m, si la caméra a tourné, ou si la
 *  neige est entrée ou sortie (`NEIGE`) : congères et pas à Noël, feuilles et eau ailleurs. */
export function vivantMesh(D: Depots, mat: THREE.Material): { mesh: THREE.Mesh; choisir(px: number, py: number): void } {
  const g = new THREE.BufferGeometry(), nor = new Int8Array(D.nor.length / 3 * 4), c = new THREE.Color(), col = new Uint8Array(D.col.length);
  for (let i = 0; i < D.nor.length / 3; i++) { for (let j = 0; j < 3; j++) nor[i * 4 + j] = Math.round(D.nor[i * 3 + j] * 127); c.setRGB(D.col[i * 4] / 255, D.col[i * 4 + 1] / 255, D.col[i * 4 + 2] / 255, THREE.SRGBColorSpace); col[i * 4] = c.r * 255; col[i * 4 + 1] = c.g * 255; col[i * 4 + 2] = c.b * 255; col[i * 4 + 3] = D.col[i * 4 + 3]; }
  g.setAttribute('position', new THREE.Float32BufferAttribute(D.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); g.setAttribute('color', new THREE.BufferAttribute(col, 4, true)); g.setAttribute('aK', new THREE.Float32BufferAttribute(D.k, 4));
  const src = new Uint32Array(D.idx), idx = new THREE.BufferAttribute(new Uint32Array(D.idx.length), 1).setUsage(THREE.DynamicDrawUsage); g.setIndex(idx);
  const mesh = new THREE.Mesh(g, mat); mesh.name = VIVANT.nom; mesh.renderOrder = -4; mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.matrixAutoUpdate = false;
  // la caméra compte aussi : après un déplacement d'un coup, elle n'arrive qu'à l'image suivante, joueur déjà immobile
  // axe et place de la caméra à l'image d'avant : ce qui est dans son dos n'est pas envoyé (`onBeforeRender` ne sert qu'à les lire)
  let ax = 1e9, ay = 0, noel = false, vx = 0, vy = 0, wx = 0, wy = 0, cx = 0, cy = 0, fx = 0, fy = 0;
  mesh.onBeforeRender = (_r, scene, cam) => { if (scene) suivreCiel(scene); const e = cam.matrixWorld.elements; cx = e[12]; cy = -e[14]; fx = -e[8]; fy = e[10]; const l = Math.sqrt(fx * fx + fy * fy); if (l < 0.8) fx = fy = 0; else { fx /= l; fy /= l; } };
  const choisir = (px: number, py: number) => { const n0 = NEIGE.value[0] > 0; if (n0 !== noel) { noel = n0; ax = 1e9; }
    if (hypot(px - ax, py - ay) < VIVANT.pas && hypot(cx - wx, cy - wy) < VIVANT.pas && hypot(fx - vx, fy - vy) < VIVANT.tour) return; ax = px; ay = py; wx = cx; wy = cy; vx = fx; vy = fy; let n = 0; const dst = idx.array, tout = fx === 0 && fy === 0;
    for (let i = 0; i < D.lots.length; i++) { const l = D.lots[i]; if (l.noel !== noel || hypot(l.x - px, l.y - py) > (l.proche ? VIVANT.rayon : D.k[D.idx[l.de] * 4 + 3] === ESPECE.jonchee ? VIVANT.feuillage[2] : VIVANT.loin)) continue;
      const dx = l.x - cx, dy = l.y - cy; if (!tout && dx * fx + dy * fy < VIVANT.cos * hypot(dx, dy) - VIVANT.marge) continue;
      for (let k = l.de; k < l.de + l.n; k++) dst[n++] = src[k]; }
    g.setDrawRange(0, n); idx.clearUpdateRanges(); idx.addUpdateRange(0, n); idx.needsUpdate = true; };
  choisir(0, 0);
  return { mesh, choisir };
}

export function solVivant(d: Decor): void { const v = vivantMesh(deposer(), materiauVivant(d.sol.map)); d.scene.add(v.mesh); d.lods.push(v.choisir); }
