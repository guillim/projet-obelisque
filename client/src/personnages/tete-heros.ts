// Tête sculptée d'un joueur (T1230) : peau, yeux, bouche et coque des cheveux dans un seul maillage à trois niveaux, et par-dessus des brins
// en rubans tournés vers la caméra, d'autant moins nombreux et plus larges que la tête est petite à l'écran. Posée sur le corps du paquet,
// dont la tête d'origine se retire (proches.ts, SANS_TETE) mais garde son ombre portée. Rien n'est propre à un visage dans les nuanceurs : la forme
// et les cartes viennent de son fichier (tete-fichier.ts), et ce qui change d'une personne à l'autre d'une ligne de la texture `fiches`.
// Fichier absent ou illisible : la tête d'origine reste.
import * as THREE from 'three';
import { NUAGE_PARS, NUAGE_U, nuageEnHaut } from '../decor/nuages';
import { OMBRE_U } from '../decor/sol-texture';
import { sansNeige } from '../neige';
import { ombrePlateau, SH } from '../soleil';
import { WORLD } from '@shared/world';
import { FEUX, FEUX_GLSL } from './feux';
import { HIVER_GLSL, HIVER_U, TASSER_GLSL, uniformesBonnet } from './hiver';
import { ENV_FOULE, LUM, matFondu, ombreRecue, partSoleil, suivreLumiere } from './materiaux';
import { BORD } from './proches';
import { B } from './squelette';
import type { Brins, Tete3D } from './tete-fichier';

/** Taille à l'écran d'une tête (part de la hauteur de l'image) à `d` mètres ; `p5` : élément de la projection (1 / tangente du demi-champ). */
export const HAUT_TETE = 0.25;
export const tailleTete = (d: number, p5: number): number => HAUT_TETE * p5 / (2 * Math.max(d, 0.05));
/** Passages d'un niveau à l'autre (taille à l'écran), avec leur marge ; au-dessous de `brins.rien`, plus un seul brin. */
export const SEUILS = { pres: 0.125, loin: 0.032, marge: 0.09, brins: { rien: 0.034, tout: 0.34, forme: 0.9 } } as const;
export function niveauTete(s: number, avant: number): number {
  const seuil = (v: number, dedans: boolean): boolean => s > v * (dedans ? 1 - SEUILS.marge : 1 + SEUILS.marge);
  return seuil(SEUILS.pres, avant === 0) ? 0 : seuil(SEUILS.loin, avant >= 0 && avant < 2) ? 1 : 2;
}
/** Part des brins dessinés à cette taille : continue, nulle avant le passage au troisième niveau. */
export const partBrins = (s: number): number => { const { rien, tout, forme } = SEUILS.brins; return Math.min(1, Math.max(0, (s - rien) / (tout - rien))) ** forme; };
/** Part des expressions et du clignement : revenue à rien avant le troisième niveau, qui ne les lit pas. */
export const partVisage = (s: number): number => Math.min(1, Math.max(0, (s - SEUILS.brins.rien) / 0.012));
/** Largeur d'un brin quand il en reste une part `f`. */
export const largeurBrins = (f: number): number => Math.max(f, 0.04) ** -0.55;
/** Un brin s'épaissit de rien à sa largeur entre les parts q / PLEIN et (q + FONDU_Q) / PLEIN : aucun n'apparaît d'un coup. */
const FONDU_Q = 0.08, PLEIN = 1 + FONDU_Q, PAS_Q = 64;
/** Ce que le nuanceur du second maillage de brins garde des points : assez pour une tête de moins de `SEUILS.pres`. */
const POINTS_LOIN = (k: number): number[] => k > 5 ? Array.from({ length: Math.ceil((k - 1) / 2) + 1 }, (_, i) => Math.min(k - 1, i * 2)) : k > 3 ? [0, 2, k - 1] : Array.from({ length: k }, (_, i) => i);

const LARGE = 256, F = 16;   // largeur de la table des expressions ; texels d'une fiche
const OS = [B.head, B.neck_01, B.spine_03];
const LIRE = `uniform highp sampler2D uFiches; uniform highp isampler2D uMorphe; uniform float uEch; attribute float aRang;
vec4 fiche( int k ) { return texelFetch( uFiches, ivec2( k, int( aRang + 0.5 ) ), 0 ); }
mat4 osT( int k ) { vec4 a = fiche( k * 3 ), b = fiche( k * 3 + 1 ), c = fiche( k * 3 + 2 ); return mat4( a.x, b.x, c.x, 0.0, a.y, b.y, c.y, 0.0, a.z, b.z, c.z, 0.0, a.w, b.w, c.w, 1.0 ); }
// une expression au repos ne lit rien
void exprimer( int ligne, vec4 hum, float clin, inout vec3 p, inout vec3 n ) {
	if ( ligne < 0 || clin + hum.x + hum.y + hum.z + hum.w < 0.004 ) return;
	float w[ 5 ]; w[ 0 ] = clin; w[ 1 ] = hum.x; w[ 2 ] = hum.y; w[ 3 ] = hum.z; w[ 4 ] = hum.w;
	for ( int k = 0; k < 5; k ++ ) { if ( w[ k ] < 0.004 ) continue; int o = ligne * 5 + k; ivec4 m = texelFetch( uMorphe, ivec2( o % ${LARGE}, o / ${LARGE} ), 0 );
		p += w[ k ] * uEch * vec3( m.xyz ); if ( m.w != 0 ) n += w[ k ] * ( vec3( float( m.w & 31 ), float( ( m.w >> 5 ) & 31 ), float( ( m.w >> 10 ) & 31 ) ) - 16.0 ) / 15.0; }
}
`;
// Poil : deux reflets le long de la fibre (Kajiya-Kay), un clair vers la pointe, un coloré vers la racine ; les mêmes pour un brin et pour la coque.
const POIL = `
vec3 poilSoleil( vec3 t, vec3 n, vec3 l, vec3 v, vec3 alb, float alea, float occ, float luit ) {
	vec3 h = normalize( l + v ); float tl = dot( t, l ), sl = sqrt( max( 0.0, 1.0 - tl * tl ) ), dec = ( alea - 0.5 ) * 0.22, face = clamp( dot( n, l ) * 0.6 + 0.5, 0.0, 1.0 );
	float a = dot( normalize( t - n * ( 0.10 + dec ) ), h ), b = dot( normalize( t + n * ( 0.16 + dec ) ), h ), sa = pow( max( 0.0, 1.0 - a * a ), 45.0 ), sb = pow( max( 0.0, 1.0 - b * b ), 11.0 );
	float contre = clamp( - dot( l, v ), 0.0, 1.0 ); contre *= contre * contre;
	return mix( 0.30, 1.15, occ ) * ( alb * ( sl * 0.30 * face + 0.03 + 0.5 * contre ) + luit * face * smoothstep( -1.0, 0.0, tl ) * ( vec3( 0.055 ) * sa + alb * 0.85 * sb ) ); }
`;
const SOMMET = `attribute float aPart; attribute vec4 aAux; attribute vec4 aOmbre; uniform vec3 uSunDir; varying float vOmb; uniform vec4 uYeux; uniform vec4 uNez[ 4 ]; uniform int uBouge;
varying vec3 vA; varying vec3 vB; varying vec3 vC; varying vec2 vAo; flat varying vec4 vPeau; flat varying vec4 vChevA; flat varying vec4 vChevB; flat varying vec4 vBarbe; flat varying float vPart;
void sommetTete( out vec3 p, out vec3 n ) {
	vec4 hum = fiche( 9 ), etat = fiche( 10 ); p = position; n = normal; vPart = aPart; vAo = vec2( aAux.x, aAux.w ); vA = vB = vC = vec3( 0.0 );
	vPeau = fiche( 11 ); vChevA = fiche( 12 ); vChevB = fiche( 13 ); vBarbe = fiche( 14 );
	mat4 T = osT( 0 ); vOmb = 12.0 * ( dot( aOmbre.xyz, transpose( mat3( T ) ) * uSunDir ) + aOmbre.w );
	if ( aPart > 1.5 && aPart < 2.5 ) {
		// le globe tourne dans son repère (x vers la gauche de la personne, y en haut, z devant), rayon 1 ; la caméra y est ramenée pour la cornée
		vec3 c = vec3( uYeux.xy, position.z < 0.0 ? - uYeux.z : uYeux.z ), e = ( position - c ) / uYeux.w, m = vec3( - n.z, n.y, n.x ), o = vec3( - e.z, e.y, e.x );
		float cl = cos( etat.y ), sl = sin( etat.y ), ct = cos( etat.z ), st = sin( etat.z );
		mat3 R = mat3( 1.0, 0.0, 0.0, 0.0, ct, - st, 0.0, st, ct ) * mat3( cl, 0.0, - sl, 0.0, 1.0, 0.0, sl, 0.0, cl );
		vA = o; vB = R * o; m = R * m; p = c + uYeux.w * vec3( vB.z, vB.y, - vB.x ); n = vec3( m.z, m.y, - m.x );
		vec3 k = ( transpose( mat3( T ) ) * ( cameraPosition - T[ 3 ].xyz ) - c ) / uYeux.w; vC = transpose( R ) * vec3( - k.z, k.y, k.x );
	} else {
		exprimer( gl_VertexID < uBouge ? gl_VertexID : -1, hum, etat.x, p, n );
		// ombre portée du nez : le rayon vers le soleil coupe deux coupes du nez (milieu du visage, aile du côté du sommet) ; en dedans des deux droites d'une coupe (arête, dessous), il est barré.
		// Tout est affine, donc exact entre les sommets ; z : assez de l'autre côté de la coupe, et sur le visage seulement
		if ( aPart < 0.5 ) { vec3 l = transpose( mat3( T ) ) * uSunDir; float s = l.z < 0.0 ? -1.0 : 1.0, ou = min( 0.2 * ( p.y - uYeux.y + 0.085 ), 0.3 * ( p.x - uYeux.x + 0.04 ) ); l.xy /= max( abs( l.z ), 0.06 );
			float z = - p.z * s, a = z - uNez[ 0 ].w, b = z - uNez[ 2 ].w; vec3 h = vec3( p.xy + l.xy * a, 1.0 ), k = vec3( p.xy + l.xy * b, 1.0 );
			vA = vec3( dot( uNez[ 0 ].xyz, h ), dot( uNez[ 1 ].xyz, h ), min( a, ou ) ); vB = vec3( dot( uNez[ 2 ].xyz, k ), dot( uNez[ 3 ].xyz, k ), min( b, ou ) ); }
		if ( uHiver > 0.5 && aPart != 1.0 ) tasser( p, n, etat.w );
	}
	mat4 M = T; if ( aAux.y < 0.996 ) M = aAux.y * T + aAux.z * osT( 1 ) + ( 1.0 - aAux.y - aAux.z ) * osT( 2 );
	p = ( M * vec4( p, 1.0 ) ).xyz; n = mat3( M ) * n;
}
`;
const COULEUR = `vec4 txC = texture2D( map, vMapUv ), txN = texture2D( normalMap, vMapUv ); float pxO = length( fwidth( vA ) ) * float( textureSize( map, 0 ).x );
	float brutA = fwidth( txC.a ); int part = int( vPart + 0.5 ); vec3 mapT = vec3( txN.xy * 2.0 - 1.0, 0.0 );
	gOcc = 1.0; gRug = txN.b * 0.8; diffuseColor.rgb = txC.rgb; gOmb = vOmb;
	if ( part == 0 ) { float poil = min( txC.a * 2.0, 1.0 ) * vPeau.a; gOcc = txN.a; gPeau = 1.0 - poil; gMince = vAo.y;
		{ vec2 on = smoothstep( vec2( -0.0012 ), vec2( 0.0016 ), min( vec2( vA.x, vB.x ), vec2( vA.y, vB.y ) ) ) * smoothstep( vec2( 0.003 ), vec2( 0.008 ), vec2( vA.z, vB.z ) ); gOmb -= 30.0 * max( on.x, on.y ); }
		// barbe et sourcils peints : la première moitié de la carte cache la peau, la seconde donne le ton du poil ; un poil isolé (peau à demi cachée) n'est pas noir
		diffuseColor.rgb = mix( txC.rgb * vPeau.rgb, vBarbe.rgb * ( 0.38 + 0.7 * max( 1.0 - txC.a * 2.0, 0.0 ) + 1.52 * max( txC.a * 2.0 - 1.0, 0.0 ) ), poil ); gRug = mix( gRug, 0.75, poil ); }
	else if ( part == 1 ) { gOcc = vAo.x; diffuseColor.rgb *= vec3( 1.40, 1.30, 1.12 ) * gOcc * gOcc; gRug = 0.7; }
	else if ( part == 2 ) {
		vec3 d = refract( normalize( vA - vC ), normalize( vA ), 0.75 ); vec2 q = vA.xy + d.xy * max( ( vA.z - 0.90 ) / max( - d.z, 0.15 ), 0.0 );
		gIris = 1.0 - smoothstep( 0.93, 1.03, length( q ) / 0.395 );
		vec3 bl = textureLod( map, uBlanc.xy + uBlanc.zw * ( vec2( vA.x, - vA.y ) * 0.5 + 0.5 ), max( 0.0, log2( pxO * uBlanc.z * 0.5 ) ) ).rgb, ir = textureLod( map, uIris.xy + uIris.zw * ( vec2( q.x, - q.y ) / 0.395 * 0.5 + 0.5 ), max( 0.0, log2( pxO * uIris.z * 1.266 ) ) ).rgb;
		diffuseColor.rgb = mix( bl * vec3( 0.80, 0.76, 0.74 ), ir * 1.25, gIris );
		// ombre des paupières et des cils sur le globe
		float oe = mix( 0.10, 1.0, smoothstep( 0.27, 0.0, vB.y ) ) * mix( 0.5, 1.0, smoothstep( -0.40, -0.16, vB.y ) ) * mix( 0.42, 1.0, smoothstep( 0.98, 0.42, abs( vB.x ) ) ); diffuseColor.rgb *= vec3( pow( oe, 0.85 ), oe, oe );
		gOcc = smoothstep( 0.40, 0.0, vB.y ) * smoothstep( -0.6, -0.2, vB.y ); gRug = 0.09; }
	else { gChev = 1.0; /* le bord de la coque s'effile */ diffuseColor.a = saturate( ( txC.a - 0.5 ) / max( brutA, 0.02 ) + 0.5 ); gOcc = txC.g; gAlea = txC.r; gRug = 0.7; diffuseColor.rgb = mix( vChevA.rgb, vChevB.rgb, txC.r ) * mix( 0.55, 1.0, txC.b ); }`;
// `gOmb` : l'ombre que la tête se fait à elle-même, cuite par sommet (`vOmb`), plus celle du nez
const PARS = THREE.ShaderChunk.lights_physical_pars_fragment.replace('vec3 irradiance = dotNL * directLight.color;', 'vec3 irradiance = dotNL * directLight.color * vSoleil * ( 1.0 - gChev ) / ( 1.0 + exp( - gOmb ) );')
  .replace('reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );', `
	vec3 soT = directLight.color * vSoleil / ( 1.0 + exp( - gOmb ) );
	if ( gChev > 0.5 ) reflectedLight.directDiffuse += soT * poilSoleil( gFibre, geometryNormal, directLight.direction, geometryViewDir, material.diffuseColor, gAlea, gOcc, 1.0 );
	else if ( vPart > 1.5 ) { vec3 wO = vec3( 0.35, 0.24, 0.20 ); float nO = dot( geometryNormal, directLight.direction ); vec3 eO = mix( saturate( ( nO + wO ) / ( 1.0 + wO ) ), vec3( 1.15 * saturate( 0.55 + 0.6 * nO ) ), gIris );
		reflectedLight.directDiffuse += 0.7 * eO * soT * diffuseBRDF; reflectedLight.directSpecular += vec3( 1.1, 1.05, 1.0 ) * vSoleil * uJour * smoothstep( 0.9965, 0.9985, dot( geometryNormal, normalize( vec3( directLight.direction.x, directLight.direction.y * 0.3, directLight.direction.z ) + geometryViewDir ) ) ); }
	else {
		// peau : la lumière rouge passe plus loin que la bleue, donc relief adouci et bord d'ombre chaud
		vec3 nG = normalize( vNormal ), wP = vec3( 0.26, 0.15, 0.11 ), nP = vec3( dot( normalize( mix( geometryNormal, nG, 0.82 ) ), directLight.direction ), dot( normalize( mix( geometryNormal, nG, 0.45 ) ), directLight.direction ), dot( normalize( mix( geometryNormal, nG, 0.25 ) ), directLight.direction ) );
		float traverse = saturate( - dot( directLight.direction, geometryViewDir ) ); traverse *= traverse * 0.5 * gMince;
		reflectedLight.directDiffuse += ( saturate( ( nP + wP ) / ( 1.0 + wP ) ) + vec3( 1.0, 0.22, 0.1 ) * traverse * ( 1.0 + exp( - gOmb ) ) ) * soT * diffuseBRDF; }`);
if (!PARS.includes('exp( - gOmb ) );') || !PARS.includes('vec3 soT')) throw new Error('tête : morceau de nuanceur introuvable');
const NORMALE = `if ( vPart < 0.5 ) { float rel = 1.0 - smoothstep( 8.5, 12.5, length( vViewPosition ) ); mapT.y = - mapT.y; mapT.z = sqrt( saturate( 1.0 - dot( mapT.xy, mapT.xy ) ) ); mapT.xy *= rel; normal = normalize( tbn * mapT ); }
	// la fibre, cuite dans la carte, revient sur la surface de la coque
	else if ( vPart > 2.5 ) gFibre = normalize( tbn[ 0 ] * mapT.x + tbn[ 1 ] * mapT.y + normal * 1e-3 );`;

// le liseré du soir et celui du ciel blanchissent un tissu, pas un cheveu : sur le poil ils gardent sa teinte ; et rien ne s'allume là où la tête se fait de l'ombre
const BORD_POIL = BORD.replace('vec3( 0.7 ), 0.5 )', 'vec3( 0.7 ), 0.5 * gPeau * gPeau )').replace('vec3( 0.6 ), 0.3 )', 'vec3( 0.6 ), 0.3 * gPeau )').replace(/float solG = vSoleil/g, 'float solG = 1.0 / ( 1.0 + exp( - gOmb ) ) * vSoleil');
if (BORD_POIL.split('* gPeau )').length !== 3 || BORD_POIL.split('- gOmb').length !== 3) throw new Error('tête : liseré introuvable');

/** Peau, yeux, bouche et coque : un seul programme. */
export function matTete(t: Pick<Tete3D, 'yeux' | 'nez' | 'ech' | 'atlas'>, bouge: number, c: THREE.Texture, n: THREE.Texture, fiches: THREE.DataTexture, morphe: THREE.DataTexture, scene: THREE.Scene, rang: number): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ map: c, normalMap: n, roughness: 1, metalness: 0, alphaToCoverage: true }), v4 = (a: number[]) => ({ value: new THREE.Vector4(...a) }); mat.userData.nue = true;
  mat.onBeforeCompile = sh => {
    sansNeige(sh); suivreLumiere(scene); Object.assign(sh.uniforms, { uCielBord: LUM.uCielBord, uJour: LUM.uJour, uSunDir: LUM.uSunDir, uHiver: HIVER_U.uHiver, uFiches: { value: fiches }, uMorphe: { value: morphe }, uEch: { value: t.ech }, uBouge: { value: bouge }, uYeux: v4(t.yeux), uNez: { value: t.nez.map(a => new THREE.Vector4(...a)) }, uIris: v4(t.atlas.iris), uBlanc: v4(t.atlas.blanc) }, uniformesBonnet(rang)); ombreRecue(sh);
    sh.vertexShader = HIVER_GLSL + TASSER_GLSL + LIRE + SOMMET + sh.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 posT, objectNormal; sommetTete( posT, objectNormal );').replace('#include <begin_vertex>', 'vec3 transformed = posT;');
    sh.fragmentShader = `uniform float uJour; uniform vec4 uCielBord; uniform vec4 uIris; uniform vec4 uBlanc; varying float vSoleil; varying float vOmb; varying vec3 vA; varying vec3 vB; varying vec3 vC; varying vec2 vAo; flat varying vec4 vPeau; flat varying vec4 vChevA; flat varying vec4 vChevB; flat varying vec4 vBarbe; flat varying float vPart;
float gOmb = 0.0, gPeau = 0.0, gFace = 1.0, gChev = 0.0, gOcc = 1.0, gRug = 0.6, gIris = 0.0, gAlea = 0.5, gMince = 0.0; vec3 gFibre = vec3( 0.0, 1.0, 0.0 );
${POIL}` + sh.fragmentShader.replace('#include <lights_physical_pars_fragment>', PARS).replace('#include <map_fragment>', COULEUR).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRug;').replace('#include <normal_fragment_maps>', NORMALE)
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n\tmaterial.specularColor *= part == 0 ? 1.2 : part == 2 ? 1.0 : 0.3;')
      .replace('#include <aomap_fragment>', `{ vec3 oc = part == 0 ? pow( vec3( max( gOcc, 0.02 ) ), vec3( 0.80, 1.05, 1.12 ) ) : part == 3 ? vec3( mix( 0.35, 1.5, gOcc * gOcc ) ) : part == 1 ? vec3( 3.7, 2.4, 1.6 ) : vec3( 1.0 );
	reflectedLight.indirectDiffuse *= oc * ( part == 0 ? vec3( 1.60, 1.30, 0.98 ) : vec3( 1.0 ) ); if ( part == 0 ) { reflectedLight.directDiffuse *= mix( vec3( 1.0 ), oc, 0.35 ); reflectedLight.directSpecular *= smoothstep( 0.1, 0.55, gOcc ); }
	reflectedLight.indirectSpecular *= part == 3 || part == 1 ? 0.0 : part == 2 ? gOcc : gOcc * gOcc; }`).replace('#include <opaque_fragment>', BORD_POIL);
    if (!sh.vertexShader.includes('sommetTete( posT, objectNormal );') || !sh.vertexShader.includes('transformed = posT;') || !['vec4 txC', 'float roughnessFactor = gRug', 'gFibre = normalize', 'vec3 oc = part', 'uCielBord.rgb', 'part == 0 ? 1.2'].every(m => sh.fragmentShader.includes(m))) throw new Error('tête : nuanceur');
  };
  mat.customProgramCacheKey = () => 'tete';
  return mat;
}
/** Brins : éclairés par sommet, sans texture ; la largeur ne descend pas sous un pixel, l'opacité baisse à la place. */
export function matBrins(t: Pick<Tete3D, 'ech' | 'centre' | 'larg'>, fiches: THREE.DataTexture, morphe: THREE.DataTexture, scene: THREE.Scene, rang: number): THREE.MeshBasicMaterial {
  const mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, alphaToCoverage: true }); mat.userData.nue = mat.userData.eclaire = true;
  mat.onBeforeCompile = sh => {
    sansNeige(sh); suivreLumiere(scene); Object.assign(sh.uniforms, { uSun: LUM.uSun, uSunDir: LUM.uSunDir, uEnv: LUM.uEnv, uOmbre: OMBRE_U, uOmbreK: { value: new THREE.Vector4(0.5 / WORLD.halfW, 0.5 / WORLD.halfH, SH.dx * SH.k, SH.dy * SH.k) }, ...NUAGE_U, ...FEUX, uHiver: HIVER_U.uHiver, uFiches: { value: fiches }, uMorphe: { value: morphe }, uEch: { value: t.ech }, uCentre: { value: new THREE.Vector3(...t.centre) }, uLarg: { value: new THREE.Vector2(...t.larg) } }, uniformesBonnet(rang));
    sh.vertexShader = `${ENV_FOULE} ${HIVER_GLSL} ${FEUX_GLSL} ${NUAGE_PARS}uniform sampler2D uOmbre; uniform vec4 uOmbreK; uniform vec3 uSun; uniform vec3 uSunDir; uniform float uEnv; uniform vec3 uCentre; uniform vec2 uLarg;
attribute vec4 aFibre; attribute vec4 aTir; attribute float aCote; varying vec3 vPoil; varying vec2 vBordC;
${LIRE}${POIL}` + sh.vertexShader.replace('#include <begin_vertex>', `vec4 hum = fiche( 9 ), etat = fiche( 10 ), cA = fiche( 12 ), cB = fiche( 13 ); mat4 T = osT( 0 );
	vec3 p = position.xyz * 2.0, nu = vec3( 0.0 ), transformed; float g = floor( aTir.z * 3.0 + 0.5 ), u = ( abs( aCote ) - 0.1 ) / 0.9, larg = clamp( ( cA.w * ${PLEIN.toFixed(3)} - aTir.x ) * ${(1 / FONDU_Q).toFixed(2)}, 0.0, 1.0 ) * cB.w;
	if ( uHiver > 0.5 && g < 0.5 && sousBonnet( p, etat.w, 0.002 ) > 0.5 ) larg = 0.0;
	if ( larg <= 0.0 ) { gl_Position = vec4( 0.0, 0.0, 2.0, 1.0 ); vPoil = vec3( 0.0 ); vBordC = vec2( 0.0 ); return; }
	exprimer( aTir.w > 0.9999 ? -1 : int( aTir.w * 65535.0 + 0.5 ), hum, etat.x, p, nu );
	vec3 wp = ( T * vec4( p, 1.0 ) ).xyz, t = normalize( mat3( T ) * aFibre.xyz ), wn = normalize( mat3( T ) * ( ( p - uCentre ) * vec3( 1.0, 0.8, 1.0 ) ) ), v = cameraPosition - wp; float dv = length( v ); v /= dv;
	wn = normalize( wn - t * dot( wn, t ) );
	vec3 c = cross( t, v ); c /= max( length( c ), 0.08 );
	float l = ( g < 0.5 ? uLarg.x : g < 1.5 ? uLarg.y : 0.7 * uLarg.y ) * larg * ( 0.7 + 0.6 * fract( aTir.y * 7.31 ) ) * ( 1.0 - 0.75 * smoothstep( 0.45, 1.0, u ) ) * ( g < 2.5 ? 1.0 : smoothstep( -0.1, 0.5, u ) * ( aFibre.y < 0.0 ? 0.4 : 1.0 ) ), px = dv * fiche( 14 ).w, le = max( l, px );
	transformed = wp + c * sign( aCote ) * le * 0.5; vBordC = vec2( sign( aCote ), max( clamp( 1.3 * l / le, 0.0, 1.0 ), ( g < 0.5 ? 0.95 : g < 1.5 ? 0.6 : g < 2.5 ? 0.1 : 0.0 ) * min( larg / cB.w, 1.0 ) ) );
	float occ = aFibre.w, soleil; vec3 a = cA.rgb, b = cB.rgb; if ( g > 2.5 ) { a *= 0.5; b *= 0.13; } else if ( g > 1.5 ) { a *= 2.6; b *= 0.95; } else if ( g > 0.5 ) { a = fiche( 14 ).rgb * 0.4; b = fiche( 15 ).rgb * 0.75; }
	vec3 alb = mix( a, b, clamp( smoothstep( 0.0, 0.95, u ) * 0.62 + ( aTir.y - 0.5 ) * 0.75, 0.0, 1.0 ) );
	vec2 gs = vec2( wp.x, - wp.z ) + uOmbreK.zw * max( wp.y, 0.0 ); soleil = ${partSoleil('gs')}; soleil *= ${nuageEnHaut('wp')};${ombrePlateau('wp', 'soleil')}
	vPoil = uSun * soleil * smoothstep( -0.25, 0.45, dot( wn, uSunDir ) ) * poilSoleil( t, wn, uSunDir, v, alb, aTir.y, occ, g < 0.5 ? 1.0 : g < 1.5 ? 0.3 : 0.05 ) + alb * mix( 0.35, g < 1.5 ? 1.25 : 0.7, occ * occ ) * ( mix( uGensSol, uGensCiel, 0.5 + 0.5 * wn.y ) * RECIPROCAL_PI + ENV_AMB * uEnv + ( feuRecu( wp, wn ) + lampeRecue( wp, wn ) ) * RECIPROCAL_PI );`);
    sh.fragmentShader = 'varying vec3 vPoil; varying vec2 vBordC;\n' + sh.fragmentShader.replace('#include <map_fragment>', 'diffuseColor = vec4( vPoil, vBordC.y * smoothstep( 1.35, 0.75, abs( vBordC.x ) ) );');
    if (!sh.vertexShader.includes('transformed = wp + c') || !sh.fragmentShader.includes('vec4( vPoil')) throw new Error('brins : nuanceur');
  };
  mat.customProgramCacheKey = () => 'brins';
  return mat;
}

const entiers = (a: Int16Array, l: number, h: number): THREE.DataTexture => { const t = new THREE.DataTexture(a, l, h, THREE.RGBAIntegerFormat, THREE.ShortType); t.internalFormat = 'RGBA16I'; t.needsUpdate = true; return t; };
const flottants = (a: Float32Array, l: number, h: number): THREE.DataTexture => { const t = new THREE.DataTexture(a, l, h, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t; };
/** Table des expressions : cinq déplacements par ligne, la normale rangée dans la quatrième case. */
export function tableMorphe(t: Pick<Tete3D, 'lignes' | 'morphe' | 'morphn'>): THREE.DataTexture {
  const h = Math.ceil(t.lignes * 5 / LARGE), a = new Int16Array(LARGE * h * 4);
  for (let i = 0; i < t.lignes * 5; i++) { a.set(t.morphe.subarray(i * 3, i * 3 + 3), i * 4); a[i * 4 + 3] = t.morphn[i] === 16912 ? 0 : t.morphn[i]; }
  return entiers(a, LARGE, h);
}
/** Rubans de tous les brins, dans l'ordre d'apparition ; `suite[k]` : indices à dessiner quand la part voulue est k / PAS_Q. */
export function rubans(familles: Brins[]): { at: [string, THREE.BufferAttribute][]; listes: { idx: Uint32Array; suite: Uint32Array }[] } {
  const V = familles.reduce((s, b) => s + b.n * b.k * 2, 0), P = new Int16Array(V * 4), C = new Int8Array(V * 4), T = new Uint16Array(V * 4), ordre: { q: number; o: number; k: number }[] = [], a = [0, 0, 0]; let v = 0;
  // le côté et la place le long du brin tiennent dans la quatrième case de la position : signe, et 0,1 à la racine jusqu'à 1 à la pointe
  for (const b of familles) for (let i = 0; i < b.n; i++) { ordre.push({ q: b.q[i], o: v, k: b.k });
    for (let j = 0; j < b.k; j++) { const p = (i * b.k + j) * 3, m0 = (i * b.k + Math.max(0, j - 1)) * 3, m1 = (i * b.k + Math.min(b.k - 1, j + 1)) * 3; let l = 0; for (let x = 0; x < 3; x++) { a[x] = b.p[m1 + x] - b.p[m0 + x]; l += a[x] * a[x]; } l = 127 / (Math.sqrt(l) || 1);
      for (let e = 0; e < 2; e++, v++) { for (let x = 0; x < 3; x++) { P[v * 4 + x] = Math.round(b.p[p + x] / 2 * 32767); C[v * 4 + x] = Math.round(a[x] * l); }
        P[v * 4 + 3] = Math.round((e ? 1 : -1) * (0.1 + 0.9 * j / (b.k - 1)) * 32767); C[v * 4 + 3] = Math.round(b.occ[i * b.k + j] * 127);
        T[v * 4] = Math.round(b.q[i] * 65535); T[v * 4 + 1] = Math.round(b.alea[i] * 65535); T[v * 4 + 2] = b.g[i] * 21845; T[v * 4 + 3] = b.m[i] < 0 ? 65535 : b.m[i] + (b.g[i] === 3 ? j : 0); } } }
  ordre.sort((x, y) => x.q - y.q);
  const lister = (points: (k: number) => number[], qMax: number) => { const id: number[] = [], suite = new Uint32Array(PAS_Q + 1); let s = 0;
    for (const { q, o, k } of ordre) { if (q > qMax) break; while (s <= PAS_Q && s / PAS_Q * PLEIN <= q) suite[s++] = id.length;
      const c = points(k); for (let j = 1; j < c.length; j++) { const x = o + c[j - 1] * 2, y = o + c[j] * 2; id.push(x, x + 1, y, y, x + 1, y + 1); } }
    while (s <= PAS_Q) suite[s++] = id.length; return { idx: Uint32Array.from(id), suite }; };
  const tampon = new THREE.InterleavedBuffer(P, 4);
  return { at: [['position', new THREE.InterleavedBufferAttribute(tampon, 3, 0, true) as unknown as THREE.BufferAttribute], ['aCote', new THREE.InterleavedBufferAttribute(tampon, 1, 3, true) as unknown as THREE.BufferAttribute], ['aFibre', new THREE.BufferAttribute(C, 4, true)], ['aTir', new THREE.BufferAttribute(T, 4, true)]],
    listes: [lister(k => Array.from({ length: k }, (_, j) => j), 1), lister(POINTS_LOIN, partBrins(SEUILS.pres * (1 + SEUILS.marge)) * PLEIN + 0.001)] };
}
/** Tampons d'une tête : `at` partagés par ses trois niveaux. */
export const attributsTete = (t: Tete3D): [string, THREE.BufferAttribute][] => [['position', new THREE.BufferAttribute(t.pos, 3)], ['normal', new THREE.BufferAttribute(t.nor, 3, true)], ['uv', new THREE.BufferAttribute(t.uv, 2, true)], ['aAux', new THREE.BufferAttribute(t.aux, 4, true)], ['aOmbre', new THREE.BufferAttribute(t.ombre, 4, true)], ['aPart', new THREE.BufferAttribute(t.part, 1)]];

/** Ce qu'une personne donne à sa tête pour une image. */
export interface Mine { sourire: number; surprise: number; peur: number; colere: number; clin: number; lacet: number; tangage: number; code: number; trame: number }
export class TetesHeros {
  readonly tetes: THREE.InstancedMesh[]; readonly brins: THREE.InstancedMesh[];
  private readonly f: Float32Array; private readonly fiches: THREE.DataTexture; private readonly niv: Uint8Array; private readonly part = [0, 0]; private readonly suites: Uint32Array[]; private n = 0;
  /** hauteur (px) de la dernière image où une tête a été dessinée : la largeur minimale d'un brin en dépend */ private haut = 1400;
  private readonly paire: [THREE.Material, THREE.Material]; private readonly trames = [0, 0, 0];
  /** `places` : têtes à la fois ; `gens` : personnes de la partie ; `rang` : modèle du paquet (place du bonnet). */
  constructor(readonly t: Tete3D, c: THREE.Texture, n: THREE.Texture, scene: THREE.Scene, nom: string, readonly places: number, gens: number, rang: number) {
    this.f = new Float32Array(places * F * 4); this.fiches = flottants(this.f, F, places); this.niv = new Uint8Array(gens).fill(1);
    let bouge = 0; for (const b of t.brins) for (let i = 0; i < b.n; i++) if (b.g[i] === 3) bouge = bouge ? Math.min(bouge, b.m[i]) : b.m[i];
    const morphe = tableMorphe(t), at = attributsTete(t), mat = matTete(t, bouge || t.lignes, c, n, this.fiches, morphe, scene, rang); this.paire = [mat, matFondu(mat)];
    this.tetes = t.idx.map((ix, k) => this.maille(at, new THREE.BufferAttribute(ix, 1), mat, `${nom}-${k}`, scene, -4));
    const r = rubans(t.brins), mb = matBrins(t, this.fiches, morphe, scene, rang); this.suites = r.listes.map(l => l.suite);
    // les brins après tout ce qui est opaque, comme les cheveux découpés
    this.brins = r.listes.map((l, k) => this.maille(r.at, new THREE.BufferAttribute(l.idx, 1), mb, `${nom}-brins-${k}`, scene, 1));
  }
  private maille(at: [string, THREE.BufferAttribute][], ix: THREE.BufferAttribute, mat: THREE.Material, nom: string, scene: THREE.Scene, ordre: number): THREE.InstancedMesh {
    const g = new THREE.BufferGeometry(); for (const [k, a] of at) g.setAttribute(k, a); g.setIndex(ix);
    g.setAttribute('aRang', new THREE.InstancedBufferAttribute(new Float32Array(this.places), 1)); if (ordre < 0) g.setAttribute('aFondu', new THREE.InstancedBufferAttribute(new Float32Array(this.places), 1));
    const im = new THREE.InstancedMesh(g, mat, this.places); im.count = 0; im.visible = im.frustumCulled = im.castShadow = im.receiveShadow = false; im.renderOrder = ordre; im.name = nom; scene.add(im);
    im.onBeforeRender = r => { this.haut = r.getRenderTarget()?.height ?? r.domElement.height; }; return im;
  }
  debut(): void { this.n = this.part[0] = this.part[1] = 0; this.trames.fill(0); for (const m of this.tetes) m.count = 0; for (const m of this.brins) m.count = 0; }
  /** Pose la tête de la personne `qui` sur ses os (`mats` à partir de `off`), vue à `d` mètres ; `simple` : au dernier niveau quelle que soit la distance. Faux : plus de place. */
  poser(qui: number, mats: ArrayLike<number>, off: number, d: number, p5: number, m: Mine, simple = false): boolean {
    const k = this.n; if (k >= this.places) return false; this.n++;
    const { f, t } = this, o = k * F * 4, s = tailleTete(d, p5), niv = this.niv[qui] = simple ? 2 : niveauTete(s, this.niv[qui]), part = simple ? 0 : partBrins(s) * (1 - Math.abs(m.trame) * (m.trame > 0 ? 1 : 0)) * (m.trame < 0 ? -m.trame : 1), larg = largeurBrins(part), vif = simple ? 0 : partVisage(s);
    for (let b = 0; b < 3; b++) for (let j = 0; j < 12; j++) f[o + b * 12 + j] = mats[off + OS[b] * 12 + j];
    f[o + 36] = m.sourire * vif; f[o + 37] = m.surprise * vif; f[o + 38] = m.peur * vif; f[o + 39] = m.colere * vif;
    f[o + 40] = vif * Math.min(1, m.clin + Math.max(0, m.tangage) * 0.5); f[o + 41] = m.lacet; f[o + 42] = m.tangage; f[o + 43] = m.code;
    const peint = 1 - 0.12 * Math.min(1, part / 0.6); f[o + 44] = t.peau[0]; f[o + 45] = t.peau[1]; f[o + 46] = t.peau[2]; f[o + 47] = peint;
    for (let c = 0; c < 3; c++) { f[o + 48 + c] = t.chev[0][c]; f[o + 52 + c] = t.chev[1][c]; f[o + 56 + c] = 0.55 * t.barbe[0][c] + 0.45 * t.barbe[1][c]; f[o + 60 + c] = t.barbe[1][c]; }
    f[o + 51] = part; f[o + 55] = larg; /* un pixel d'écran à un mètre */ f[o + 59] = 2 / (p5 * this.haut) * 1.05; f[o + 63] = 0;
    const im = this.tetes[niv], j = im.count++; (im.geometry.attributes.aRang.array as Float32Array)[j] = k; (im.geometry.attributes.aFondu.array as Float32Array)[j] = m.trame; if (m.trame) this.trames[niv] = 1;
    if (part > 0 && niv < 2) { const b = this.brins[niv]; (b.geometry.attributes.aRang.array as Float32Array)[b.count++] = k; this.part[niv] = Math.max(this.part[niv], part); }
    return true;
  }
  /** Gabarits : le deuxième maillage prend le matériau du fondu, pour que lui aussi soit préparé. */
  fondre(): void { this.tetes[1].material = this.paire[1]; }
  fin(): void {
    if (this.n) this.fiches.needsUpdate = true;
    this.tetes.forEach((m, k) => { m.visible = m.count > 0; if (!m.visible) return; m.geometry.attributes.aRang.needsUpdate = m.geometry.attributes.aFondu.needsUpdate = true; m.material = this.paire[this.trames[k]]; });
    this.brins.forEach((m, k) => { m.visible = m.count > 0; if (!m.visible) return; m.geometry.attributes.aRang.needsUpdate = true; m.geometry.setDrawRange(0, this.suites[k][Math.min(PAS_Q, Math.ceil(this.part[k] * PAS_Q))]); });
  }
}
/** Têtes à la fois : autant que de joueurs dans une partie (MAX_PLAYERS). */
export const TETES_MAX = 48;
/** Une tête d'un triangle et d'un brin, invisible, pour que le préchauffage compile les programmes avant l'arrivée des vraies (rendu.ts, gabarits). */
export function gabaritsTete(scene: THREE.Scene): void {
  const c3 = (): [number, number, number] => [0, 0, 0], z4 = [0, 0, 1, 1], brin: Brins = { n: 1, k: 2, p: new Float32Array(6), occ: new Float32Array(2), alea: new Float32Array(1), q: new Float32Array(1), g: new Uint8Array(1), m: new Int32Array(1).fill(-1) };
  const t: Tete3D = { n: 3, pos: new Float32Array(9), nor: new Int8Array(9), part: new Uint8Array(3), uv: new Uint16Array(6), aux: new Uint8Array(12), ombre: new Int8Array(12), idx: [0, 1, 2].map(() => new Uint16Array([0, 1, 2])), lignes: 1, ech: 1, morphe: new Int16Array(15), morphn: new Uint16Array(5),
    yeux: [0, 0, 0, 1], nez: [z4, z4, z4, z4], centre: c3(), brins: [brin], atlas: { coque: z4, iris: z4, blanc: z4 }, peau: c3(), chev: [c3(), c3()], barbe: [c3(), c3()], larg: [0, 0] };
  const carte = (): THREE.DataTexture => { const d = new THREE.DataTexture(new Uint8Array(4), 1, 1); d.needsUpdate = true; return d; };
  new TetesHeros(t, carte(), carte(), scene, 'gabarit-tete', 1, 1, 0).fondre();
}
