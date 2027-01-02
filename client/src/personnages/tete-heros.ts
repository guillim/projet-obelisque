// Têtes sculptées (T1230 : le héros ; T1231 : la joueuse et les passants du paquet) : peau, yeux, bouche et coque des cheveux dans un seul maillage à trois niveaux, et par-dessus des brins
// en rubans tournés vers la caméra, d'autant moins nombreux et plus larges que la tête est petite à l'écran. Posée sur le corps du paquet,
// dont la tête d'origine se retire (proches.ts, SANS_TETE) mais garde son ombre portée. Tous les visages d'un fichier (tete-fichier.ts) partagent leurs
// triangles, donc leurs dessins : cinq au plus (trois niveaux, deux de brins) quel que soit le nombre de visages. Le nuanceur lit chaque sommet dans une
// texture, à la ligne de son visage, la couleur dans une couche par visage (le relief dans la même couche ou, partagé, dans la seule du tableau), et le reste (os, humeur, teintes, nez, yeux, bonnet) dans la ligne de la
// personne, texture `fiches`. Rien n'est propre à un visage dans les nuanceurs.
// Un passant dont les cheveux sont refaits (T1233, `coupe`) a comme le héros une coque et des brins ; les autres gardent ceux du corps, leur coque repliée en un point et leurs places de brins vides.
// Fichier absent ou illisible : la tête d'origine reste.
import * as THREE from 'three';
import { alleger } from '../elague';
import { NUAGE_PARS, NUAGE_U, nuageEnHaut } from '../decor/nuages';
import { OMBRE_U } from '../decor/sol-texture';
import { sansNeige } from '../neige';
import { ombrePlateau, SH } from '../soleil';
import { WORLD } from '@shared/world';
import { FEUX, FEUX_GLSL } from './feux';
import { envoyerLignes } from './envoi';
import { BONNET, HIVER_GLSL, HIVER_U, TASSER_GLSL, formeTete } from './hiver';
import { ENV_FOULE, LUM, matFondu, ombreRecue, partSoleil, suivreLumiere } from './materiaux';
import { BORD } from './proches';
import { B } from './squelette';
import { LARGE_FORME, type Brins, type Tetes3D } from './tete-fichier';

/** Taille à l'écran d'une tête (part de la hauteur de l'image) à `d` mètres ; `p5` : élément de la projection (1 / tangente du demi-champ). */
export const HAUT_TETE = 0.25;
export const tailleTete = (d: number, p5: number): number => HAUT_TETE * p5 / (2 * Math.max(d, 0.05));
/** Passages d'un niveau à l'autre (taille à l'écran), avec leur marge ; au-dessous de `brins.rien`, plus un seul brin. */
export const SEUILS = { pres: 0.125, loin: 0.032, marge: 0.09, brins: { rien: 0.034, passant: 0.048, tout: 0.34, forme: 0.9 } } as const;
export function niveauTete(s: number, avant: number): number {
  const seuil = (v: number, dedans: boolean): boolean => s > v * (dedans ? 1 - SEUILS.marge : 1 + SEUILS.marge);
  return seuil(SEUILS.pres, avant === 0) ? 0 : seuil(SEUILS.loin, avant >= 0 && avant < 2) ? 1 : 2;
}
/** Part des brins dessinés à cette taille : continue, nulle avant le passage au troisième niveau ; `rien` : plus tôt chez un passant refait (4,5 m à 60°), que l'on croise par dizaines. */
export const partBrins = (s: number, rien: number = SEUILS.brins.rien): number => { const { tout, forme } = SEUILS.brins; return Math.min(1, Math.max(0, (s - rien) / (tout - rien))) ** forme; };
/** Part des expressions et du clignement : revenue à rien avant le troisième niveau, qui ne les lit pas. */
export const partVisage = (s: number): number => Math.min(1, Math.max(0, (s - SEUILS.brins.rien) / 0.012));
/** Largeur d'un brin quand il en reste une part `f`. */
export const largeurBrins = (f: number): number => Math.max(f, 0.04) ** -0.55;
/** Un brin s'épaissit de rien à sa largeur entre les parts q / PLEIN et (q + FONDU_Q) / PLEIN : aucun n'apparaît d'un coup. */
const FONDU_Q = 0.08, PLEIN = 1 + FONDU_Q, PAS_Q = 64;
/** Ce que le nuanceur du second maillage de brins garde des points : assez pour une tête de moins de `SEUILS.pres`. */
const POINTS_LOIN = (k: number): number[] => k > 5 ? Array.from({ length: Math.ceil((k - 1) / 2) + 1 }, (_, i) => Math.min(k - 1, i * 2)) : k > 3 ? [0, 2, k - 1] : Array.from({ length: k }, (_, i) => i);

/** Expressions d'une tête : le clignement, puis les humeurs, dans l'ordre livré (tools/humans/tete/cuit.py, EL). */
export const N_HUMEURS = 6, R_SOURIRE = 0, R_SURPRISE = 1, R_PEUR = 2, R_COLERE = 3, R_DOULEUR = 4, R_TRISTESSE = 5;
/** Ce que visage.ts écrit par personne : les humeurs des yeux et des sourcils, celles de la bouche, l'écart entre les deux côtés (haut, bas), la hauteur du regard (rad). */
export const LARGE_MINE = N_HUMEURS * 2 + 3;
/** Part de paupière que ferme chaque humeur, à l'ouverture de chaque visage (`clin`) : la douleur les serre, la tristesse les baisse ; la colère les rouvre un peu sous ses sourcils bas (T1357). */
const PAUPIERES = [0, 0, 0, -0.06, 1, 0.22];
const LARGE = 256, F = 27;   // largeur de la table des expressions ; texels d'une fiche
const OS = [B.head, B.neck_01, B.spine_03];
/** Le bonnet, uniforme sur les corps, vient ici de la fiche : un visage par personne dans le même dessin. */
const HIVER_FICHE = HIVER_GLSL.replace('uniform vec3 uBonA; uniform vec3 uBonR;', 'vec3 uBonA, uBonR;');
if (HIVER_FICHE === HIVER_GLSL) throw new Error('tête : bonnet introuvable');
const LIRE = `uniform highp sampler2D uFiches; uniform highp isampler2D uMorphe; uniform highp usampler2D uForme; uniform int uParVisage; uniform float uEch; attribute float aRang;
uvec4 forme( int k ) { return texelFetch( uForme, ivec2( k % ${LARGE_FORME}, k / ${LARGE_FORME} ), 0 ); }
vec4 signes( uint a ) { return max( vec4( ivec4( int( a << 24 ), int( a << 16 ), int( a << 8 ), int( a ) ) >> 24 ) / 127.0, -1.0 ); }
vec4 octets( uint a ) { return vec4( ( uvec4( a, a >> 8, a >> 16, a >> 24 ) ) & 255u ) / 255.0; }
vec4 fiche( int k ) { return texelFetch( uFiches, ivec2( k, int( aRang + 0.5 ) ), 0 ); }
mat4 osT( int k ) { vec4 a = fiche( k * 3 ), b = fiche( k * 3 + 1 ), c = fiche( k * 3 + 2 ); return mat4( a.x, b.x, c.x, 0.0, a.y, b.y, c.y, 0.0, a.z, b.z, c.z, 0.0, a.w, b.w, c.w, 1.0 ); }
// T1357 : les yeux et les sourcils ont leurs poids, la bouche les siens, mêlés entre 2 et 4,4 cm sous les yeux ; ecart : un côté plus fort que l'autre. Une expression au repos ne lit rien
void exprimer( int ligne, inout vec3 p, inout vec3 n ) {
	if ( ligne < 0 ) return;
	float taille = fiche( 22 ).w, bas = smoothstep( 0.020, 0.044, ( fiche( 16 ).y - p.y ) / taille ); vec4 ecart = fiche( 26 ), a = mix( fiche( 9 ), fiche( 24 ), bas ), b = fiche( 25 );
	float cote = 1.0 - mix( ecart.x, ecart.y, bas ) * clamp( p.z * 60.0, -1.0, 1.0 ), w[ 7 ]; w[ 0 ] = fiche( 10 ).x; w[ 1 ] = a.x * cote; w[ 2 ] = a.y * cote; w[ 3 ] = a.z; w[ 4 ] = a.w * cote; w[ 5 ] = mix( b.x, b.z, bas ); w[ 6 ] = mix( b.y, b.w, bas );
	for ( int k = 0; k < 7; k ++ ) { if ( w[ k ] < 0.004 ) continue; int o = ligne * 7 + k; ivec4 m = texelFetch( uMorphe, ivec2( o % ${LARGE}, o / ${LARGE} ), 0 );
		p += w[ k ] * uEch * taille * vec3( m.xyz ); if ( m.w != 0 ) n += min( w[ k ], 1.0 ) * ( vec3( float( m.w & 31 ), float( ( m.w >> 5 ) & 31 ), float( ( m.w >> 10 ) & 31 ) ) - 16.0 ) / 15.0; }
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
// Une mèche : un bruit étiré, `n` autour de l'épi (il se referme), `m` de la racine à la pointe
const MECHE = `float hacher( vec2 p ) { vec3 k = fract( p.xyx * 0.1031 ); k += dot( k, k.yzx + 33.33 ); return fract( ( k.x + k.y ) * k.z ); }
float meche( vec2 q, float n, float m ) { q *= vec2( n, m ); vec2 i = floor( q ), f = q - i; f *= f * ( 3.0 - 2.0 * f ); float j = mod( i.x + 1.0, n ); i.x = mod( i.x, n );
	return mix( mix( hacher( i ), hacher( vec2( j, i.y ) ), f.x ), mix( hacher( i + vec2( 0.0, 1.0 ) ), hacher( vec2( j, i.y + 1.0 ) ), f.x ), f.y ); }
`;
const SOMMET = `attribute float aPart; uniform vec3 uSunDir; varying float vOmb; uniform vec3 uP0; uniform vec3 uPs; uniform int uBouge;
varying vec3 vA; varying vec3 vB; varying vec3 vC; varying vec2 vAo; flat varying vec4 vPeau; flat varying vec4 vChevA; flat varying vec4 vChevB; flat varying vec4 vBarbe; flat varying float vPart;
void sommetTete( out vec3 p, out vec3 n ) {
	// le sommet, dans la ligne du visage : position sur 3 × 16 bits, normale sur l'octaèdre, ombre propre, part de ciel, os et minceur
	vec4 bonA = fiche( 21 ), bonR = fiche( 22 ), uYeux = fiche( 16 ); int visage = int( bonA.w + 0.5 ); uvec4 q = forme( visage * uParVisage + gl_VertexID ); vec4 aOmbre = signes( q.z ), aAux = octets( q.w );
	p = uP0 + uPs * vec3( q.x & 65535u, q.x >> 16, q.y & 65535u ); n = vec3( signes( q.y >> 16 ).xy, 0.0 ); n.z = 1.0 - abs( n.x ) - abs( n.y ); if ( n.z < 0.0 ) n.xy = ( 1.0 - abs( n.yx ) ) * vec2( n.x < 0.0 ? -1.0 : 1.0, n.y < 0.0 ? -1.0 : 1.0 ); n = normalize( n );
	uBonA = bonA.xyz; uBonR = bonR.xyz; vec3 repos = p; float part = floor( aPart * 3.0 + 0.5 );
	vec4 etat = fiche( 10 ); vPart = part; vAo = vec2( aAux.x, aAux.w ); vA = vB = vC = vec3( 0.0 );
	vPeau = fiche( 11 ); vChevA = vec4( fiche( 12 ).rgb, bonA.w ); vChevB = fiche( 13 ); vBarbe = fiche( 14 );
	mat4 T = osT( 0 ); vOmb = 12.0 * ( dot( aOmbre.xyz, transpose( mat3( T ) ) * uSunDir ) + aOmbre.w );
	if ( part == 2.0 ) {
		// le globe tourne dans son repère (x vers la gauche de la personne, y en haut, z devant), rayon 1 ; la caméra y est ramenée pour la cornée
		vec3 c = vec3( uYeux.xy, repos.z < 0.0 ? - uYeux.z : uYeux.z ), e = ( repos - c ) / uYeux.w, m = vec3( - n.z, n.y, n.x ), o = vec3( - e.z, e.y, e.x );
		float cl = cos( etat.y ), sl = sin( etat.y ), ct = cos( etat.z ), st = sin( etat.z );
		mat3 R = mat3( 1.0, 0.0, 0.0, 0.0, ct, - st, 0.0, st, ct ) * mat3( cl, 0.0, - sl, 0.0, 1.0, 0.0, sl, 0.0, cl );
		vA = o; vB = R * o; m = R * m; p = c + uYeux.w * vec3( vB.z, vB.y, - vB.x ); n = vec3( m.z, m.y, - m.x );
		vec3 k = ( transpose( mat3( T ) ) * ( cameraPosition - T[ 3 ].xyz ) - c ) / uYeux.w; vC = transpose( R ) * vec3( - k.z, k.y, k.x );
	} else {
		exprimer( gl_VertexID < uBouge ? gl_VertexID : -1, p, n );
		// ombre portée du nez : le rayon vers le soleil coupe deux coupes du nez (milieu du visage, aile du côté du sommet) ; en dedans des deux droites d'une coupe (arête, dessous), il est barré.
		// Tout est affine, donc exact entre les sommets ; z : assez de l'autre côté de la coupe, sur le visage seulement, et le soleil devant (derrière, le rayon entrerait dans le crâne)
		// uNez[ 1 ].w : la coupe du milieu ne compte que plus loin de l'axe (0 pour le héros ; uNez[ 0 ].w est la clarté d'une barbe grise, lue par les brins) : sous la narine des passants, elle laissait seule un coin sombre que l'aile ne prolongeait pas
		if ( part == 0.0 ) { vec4 uNez[ 4 ]; for ( int k = 0; k < 4; k ++ ) uNez[ k ] = fiche( 17 + k ); vec3 l = transpose( mat3( T ) ) * uSunDir; float s = l.z < 0.0 ? -1.0 : 1.0, ou = min( 0.05 * l.x, min( 0.2 * ( p.y - uYeux.y + 0.085 ), 0.3 * ( p.x - uYeux.x + 0.04 ) ) ); l.xy /= max( abs( l.z ), 0.06 );
			float z = - p.z * s, a = z, b = z - uNez[ 2 ].w; vec3 h = vec3( p.xy + l.xy * a, 1.0 ), k = vec3( p.xy + l.xy * b, 1.0 );
			vA = vec3( dot( uNez[ 0 ].xyz, h ), dot( uNez[ 1 ].xyz, h ), min( a - uNez[ 1 ].w, ou ) ); vB = vec3( dot( uNez[ 2 ].xyz, k ), dot( uNez[ 3 ].xyz, k ), min( b, ou ) ); }
		if ( uHiver > 0.5 && part != 1.0 ) tasser( p, n, etat.w );
	}
	mat4 M = T; if ( aAux.y < 0.996 ) M = aAux.y * T + aAux.z * osT( 1 ) + ( 1.0 - aAux.y - aAux.z ) * osT( 2 );
	p = ( M * vec4( p, 1.0 ) ).xyz; n = mat3( M ) * n;
}
`;
const COULEUR = `vec4 txC = texture( map, vec3( vMapUv, vChevA.w ) ), txN = texture( normalMap, vec3( vMapUv, vChevA.w ) ); float pxO = length( fwidth( vA ) ) * float( textureSize( map, 0 ).x );
	float brutA = fwidth( txC.a ), pasU = fwidth( vMapUv.x ), gris = 0.0; vec2 pente = vec2( 0.0 ), /* pas du carreau des boucles : une dérivée prise dans une branche n'est pas définie */ gx = dFdx( vMapUv ) * vec2( 2.52, 2.88 ), gy = dFdy( vMapUv ) * vec2( 2.52, 2.88 ); int part = int( vPart + 0.5 ); vec3 mapT = vec3( txN.xy * 2.0 - 1.0, 0.0 );
	gOcc = 1.0; gRug = txN.b * 0.8; diffuseColor.rgb = txC.rgb; gOmb = vOmb;
	if ( part == 0 ) { float poil = min( txC.a * 2.0, 1.0 ) * vPeau.a; gOcc = txN.a; gPeau = 1.0 - poil; gMince = vAo.y;
		{ vec2 on = smoothstep( vec2( -0.0035 ), vec2( 0.0045 ), min( vec2( vA.x, vB.x ), vec2( vA.y, vB.y ) ) ) * smoothstep( vec2( 0.003 ), vec2( 0.008 ), vec2( vA.z, vB.z ) ); gOmb -= 9.0 * max( on.x, on.y ); }
		// barbe et sourcils peints : la première moitié de la carte cache la peau, la seconde donne le ton du poil ; un poil isolé (peau à demi cachée) n'est pas noir
		diffuseColor.rgb = mix( txC.rgb * vPeau.rgb, vBarbe.rgb * ( 0.38 + 0.7 * max( 1.0 - txC.a * 2.0, 0.0 ) + 1.52 * max( txC.a * 2.0 - 1.0, 0.0 ) ), poil ); gRug = mix( gRug, 0.75, poil ); }
	else if ( part == 1 ) { gOcc = vAo.x; /* les lèvres leur cachent le soleil */ gOmb = - 2.0; diffuseColor.rgb *= vec3( 1.40, 1.30, 1.12 ) * gOcc * gOcc; gRug = 0.7; }
	else if ( part == 2 ) {
		vec3 d = refract( normalize( vA - vC ), normalize( vA ), 0.75 ); vec2 q = vA.xy + d.xy * max( ( vA.z - 0.90 ) / max( - d.z, 0.15 ), 0.0 );
		gIris = 1.0 - smoothstep( 0.93, 1.03, length( q ) / 0.395 );
		vec3 bl = textureLod( map, vec3( uBlanc.xy + uBlanc.zw * ( vec2( vA.x, - vA.y ) * 0.5 + 0.5 ), vChevA.w ), max( 0.0, log2( pxO * uBlanc.z * 0.5 ) ) ).rgb, ir = textureLod( map, vec3( uIris.xy + uIris.zw * ( vec2( q.x, - q.y ) / 0.395 * 0.5 + 0.5 ), vChevA.w ), max( 0.0, log2( pxO * uIris.z * 1.266 ) ) ).rgb;
		diffuseColor.rgb = mix( bl * vec3( 0.80, 0.76, 0.74 ), ir * 1.25, gIris );
		// ombre des paupières et des cils sur le globe
		float oe = mix( 0.10, 1.0, smoothstep( 0.27, 0.0, vB.y ) ) * mix( 0.5, 1.0, smoothstep( -0.40, -0.16, vB.y ) ) * mix( 0.42, 1.0, smoothstep( 0.98, 0.42, abs( vB.x ) ) ); diffuseColor.rgb *= vec3( pow( oe, 0.85 ), oe, oe );
		gOcc = smoothstep( 0.40, 0.0, vB.y ) * smoothstep( -0.6, -0.2, vB.y ); gRug = 0.09; }
	else { gChev = 1.0; float bordA = txC.a;
		// CHEVEUX un par un (passants, vAo.y de 0,2 à 0,45) : la carte n'a que 512 points de tour. Trois finesses de mèches, la plus fine éteinte quand elle passe sous le pixel, donnent le ton, les creux, la lisière effilée et les cheveux gris (part : vAo.y)
		if ( vAo.y > 0.1 && vAo.y < 0.5 ) { vec2 q = vec2( vMapUv.x, ( vMapUv.y - 0.83333 ) * 6.0 ); float f = 1.0 - smoothstep( 0.0009, 0.0024, pasU ), a = ( meche( q, 440.0, 3.0 ) - 0.5 ) * f, b = meche( q, 150.0, 2.0 ) - 0.5, c = meche( q, 46.0, 1.5 ) - 0.5;
			gris = saturate( ( vAo.y - 0.2 ) * 4.0 * ( 0.75 + 1.7 * a + 0.35 * b ) );
			txC.r = saturate( txC.r + 0.50 * a + 0.30 * b + 0.12 * c ); txC.b = saturate( txC.b + 0.55 * a + 0.75 * b + 0.28 * c ); txC.g = saturate( txC.g + 0.25 * b + 0.3 * c );
			/* au ras de sa maille, la coque est toujours vide : sinon son bord droit se lisait */ bordA += ( 0.5 * a + 0.4 * b ) * smoothstep( 0.02, 0.30, txC.a ); brutA = min( brutA + 220.0 * pasU * f, 0.3 ); }
		// BOUCLES : un carreau de boucles, à la place du chignon, répété 7 × 3 fois sur la nappe (coiffure.py, pave ; places : passants.py, ZONE)
		if ( vAo.y > 0.5 ) { vec2 q = vec2( vMapUv.x * 7.0, ( vMapUv.y - 0.83333 ) * 18.0 ), e = vec2( 0.36, 0.16 ); vec3 c = textureGrad( map, vec3( vec2( 0.6325, 0.67 ) + e * fract( q ), vChevA.w ), gx, gy ).rgb;
			// le relief des boucles : la pente de leur profondeur
			pente = c.b - vec2( textureGrad( map, vec3( vec2( 0.6325, 0.67 ) + e * fract( q + vec2( 0.008, 0.0 ) ), vChevA.w ), gx, gy ).b, textureGrad( map, vec3( vec2( 0.6325, 0.67 ) + e * fract( q + vec2( 0.0, 0.016 ) ), vChevA.w ), gx, gy ).b ); c.r *= 0.55 + 1.1 * txC.r; txC.rgb = c;
			// le contour : vu par la tranche, le creux des boucles laisse voir le jour
			float nv = abs( dot( normalize( vNormal ), normalize( vViewPosition ) ) ); bordA = min( bordA + 0.6 * ( c.b - 0.5 ), 0.5 + 1.6 * ( c.b - 0.75 * smoothstep( 0.38, 0.05, nv ) * smoothstep( 1.0, 0.75, q.y / 3.0 ) ) ); brutA = max( brutA, 0.12 ); }
		/* le bord de la coque s'effile */ diffuseColor.a = saturate( ( bordA - 0.5 ) / max( brutA, 0.02 ) + 0.5 );
		 gOcc = vAo.y > 0.5 ? mix( 0.35, 0.95, txC.b ) : txC.g; gAlea = txC.r; gRug = 0.7; diffuseColor.rgb = mix( mix( vChevA.rgb, vChevB.rgb, txC.r ) + ( vAo.y > 0.5 ? 0.022 * txC.r : vAo.y > 0.1 ? 0.014 + 0.070 * txC.r : 0.0 ), vec3( 0.20, 0.175, 0.15 ) * ( 0.3 + 1.1 * txC.r ), gris ) * ( vAo.y > 0.5 ? mix( 0.25, 2.2, txC.b * txC.b ) : mix( vAo.y > 0.1 ? 0.50 : 0.55, 1.0, txC.b ) ); }`;
// `gOmb` : l'ombre que la tête se fait à elle-même, cuite par sommet (`vOmb`), plus celle du nez
const PARS = THREE.ShaderChunk.lights_physical_pars_fragment.replace('vec3 irradiance = dotNL * directLight.color;', 'vec3 irradiance = dotNL * directLight.color * vSoleil * ( 1.0 - gChev ) / ( 1.0 + exp( - gOmb ) );')
  .replace('reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );', `
	vec3 soT = directLight.color * vSoleil / ( 1.0 + exp( - gOmb ) );
	if ( gChev > 0.5 ) reflectedLight.directDiffuse += soT * poilSoleil( gFibre, geometryNormal, directLight.direction, geometryViewDir, material.diffuseColor, gAlea, gOcc, vAo.y > 0.5 ? 1.0 : vAo.y > 0.1 ? 1.3 : 1.0 );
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
	else if ( vPart > 2.5 ) { gFibre = normalize( tbn[ 0 ] * mapT.x + tbn[ 1 ] * mapT.y + normal * 1e-3 );
		// des boucles (vAo.y) : la fibre peinte en vert, cosinus du double de son angle
		if ( vAo.y > 0.5 ) { normal = normalize( normal + 6.0 * ( tbn[ 0 ] * pente.x + tbn[ 1 ] * pente.y ) ); gFibre = tbn[ 0 ] * sqrt( txC.g ) + tbn[ 1 ] * sqrt( 1.0 - txC.g ); gFibre = normalize( gFibre - normal * dot( gFibre, normal ) ); } }`;

// le liseré du soir et celui du ciel blanchissent un tissu, pas un cheveu : sur le poil ils gardent sa teinte ; et rien ne s'allume là où la tête se fait de l'ombre, ni sous les lèvres (T1357 : l'envers de la lèvre y luisait en éclats clairs)
const BORD_POIL = BORD.replace('vec3( 0.7 ), 0.5 )', 'vec3( 0.7 ), 0.5 * gPeau * gPeau )').replace('vec3( 0.6 ), 0.3 )', 'vec3( 0.6 ), 0.3 * gPeau )').replace('bord *= bord; bord *= bord;', 'bord *= bord; bord *= bord; if ( part < 2 ) bord *= smoothstep( 0.4, 0.9, gOcc );').replace(/float solG = vSoleil/g, 'float solG = ( part < 2 ? smoothstep( 0.4, 0.9, gOcc ) : 1.0 ) / ( 1.0 + exp( - gOmb ) ) * vSoleil');
if (!BORD_POIL.includes('if ( part < 2 )') || BORD_POIL.split('* gPeau )').length !== 3 || BORD_POIL.split('- gOmb').length !== 3) throw new Error('tête : liseré introuvable');

/** Ce que les deux matériaux d'un groupe de têtes lisent. */
export interface Donnees { fiches: THREE.DataTexture; morphe: THREE.DataTexture; forme: THREE.DataTexture; brin: THREE.DataTexture }
const COUCHES = (s: string, nom: string): string => { const a = `uniform sampler2D ${nom};`, c = THREE.ShaderChunk[s as 'map_pars_fragment']; if (!c.includes(a)) throw new Error('tête : carte introuvable'); return c.replace(a, `uniform sampler2DArray ${nom};`); };
const CARTE = COUCHES('map_pars_fragment', 'map'), RELIEF = COUCHES('normalmap_pars_fragment', 'normalMap');
/** Peau, yeux, bouche et coque : un seul programme. `c`, `n` : tableaux de cartes, une couche par visage. */
export function matTete(t: Tetes3D, c: THREE.Texture, n: THREE.Texture, d: Donnees, scene: THREE.Scene): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ map: c, normalMap: n, roughness: 1, metalness: 0, alphaToCoverage: true }), v4 = (a: number[]) => ({ value: new THREE.Vector4(...a) }), v3 = (a: number[]) => ({ value: new THREE.Vector3(...a) }); mat.userData.nue = true;
  mat.onBeforeCompile = sh => {
    sansNeige(sh); suivreLumiere(scene); Object.assign(sh.uniforms, { uCielBord: LUM.uCielBord, uJour: LUM.uJour, uSunDir: LUM.uSunDir, uHiver: HIVER_U.uHiver, uFiches: { value: d.fiches }, uMorphe: { value: d.morphe }, uForme: { value: d.forme }, uParVisage: { value: t.n }, uP0: v3(t.p0), uPs: v3(t.ps), uEch: { value: t.ech }, uBouge: { value: t.bouge }, uIris: v4(t.atlas.iris), uBlanc: v4(t.atlas.blanc) }); ombreRecue(sh);
    sh.vertexShader = HIVER_FICHE + TASSER_GLSL + LIRE + SOMMET + sh.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 posT, objectNormal; sommetTete( posT, objectNormal );').replace('#include <begin_vertex>', 'vec3 transformed = posT;');
    sh.fragmentShader = `uniform float uJour; uniform vec4 uCielBord; uniform vec4 uIris; uniform vec4 uBlanc; varying float vSoleil; varying float vOmb; varying vec3 vA; varying vec3 vB; varying vec3 vC; varying vec2 vAo; flat varying vec4 vPeau; flat varying vec4 vChevA; flat varying vec4 vChevB; flat varying vec4 vBarbe; flat varying float vPart;
float gOmb = 0.0, gPeau = 0.0, gFace = 1.0, gChev = 0.0, gOcc = 1.0, gRug = 0.6, gIris = 0.0, gAlea = 0.5, gMince = 0.0; vec3 gFibre = vec3( 0.0, 1.0, 0.0 );
${MECHE}${POIL}` + sh.fragmentShader.replace('#include <lights_physical_pars_fragment>', PARS).replace('#include <map_pars_fragment>', CARTE).replace('#include <normalmap_pars_fragment>', RELIEF).replace('#include <map_fragment>', COULEUR).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRug;').replace('#include <normal_fragment_maps>', NORMALE)
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n\tmaterial.specularColor *= part == 0 ? 1.2 : part == 2 ? 1.0 : 0.3;')
      .replace('#include <aomap_fragment>', `{ vec3 oc = part == 0 ? pow( vec3( max( gOcc, 0.02 ) ), vec3( 0.80, 1.05, 1.12 ) ) : part == 3 ? vec3( mix( 0.35, 1.5, gOcc * gOcc ) ) : part == 1 ? vec3( 3.7, 2.4, 1.6 ) : vec3( 1.0 );
	reflectedLight.indirectDiffuse *= oc * ( part == 0 ? mix( vec3( 1.60, 1.30, 0.98 ), vec3( 1.0 ), saturate( txN.b * 4.2 - 3.2 ) ) : vec3( 1.0 ) ); if ( part == 0 ) { reflectedLight.directDiffuse *= mix( vec3( 1.0 ), oc, 0.35 ); reflectedLight.directSpecular *= smoothstep( 0.1, 0.55, gOcc ); }
	reflectedLight.indirectSpecular *= part == 3 || part == 1 ? 0.0 : part == 2 ? gOcc : gOcc * gOcc; }`).replace('#include <opaque_fragment>', BORD_POIL);
    alleger(sh);
    if (!sh.vertexShader.includes('sommetTete( posT, objectNormal );') || !sh.vertexShader.includes('transformed = posT;') || !['sampler2DArray map;', 'sampler2DArray normalMap;', 'vec4 txC', 'float roughnessFactor = gRug', 'gFibre = normalize', 'vec3 oc = part', 'uCielBord.rgb', 'part == 0 ? 1.2'].every(m => sh.fragmentShader.includes(m))) throw new Error('tête : nuanceur');
  };
  mat.customProgramCacheKey = () => 'tete';
  return mat;
}
/** Brins : éclairés par sommet, sans texture ; la largeur ne descend pas sous un pixel, l'opacité baisse à la place. */
export function matBrins(t: Tetes3D, d: Donnees, scene: THREE.Scene): THREE.MeshBasicMaterial {
  const mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, alphaToCoverage: true }); mat.userData.nue = mat.userData.eclaire = true;
  mat.onBeforeCompile = sh => {
    sansNeige(sh); suivreLumiere(scene); Object.assign(sh.uniforms, { uSun: LUM.uSun, uSunDir: LUM.uSunDir, uEnv: LUM.uEnv, uOmbre: OMBRE_U, uOmbreK: { value: new THREE.Vector4(0.5 / WORLD.halfW, 0.5 / WORLD.halfH, SH.dx * SH.k, SH.dy * SH.k) }, ...NUAGE_U, ...FEUX, uHiver: HIVER_U.uHiver, uFiches: { value: d.fiches }, uMorphe: { value: d.morphe }, uForme: { value: d.brin }, uParVisage: { value: t.points }, uEch: { value: t.ech } });
    sh.vertexShader = `${ENV_FOULE} ${HIVER_FICHE} ${FEUX_GLSL} ${NUAGE_PARS}uniform sampler2D uOmbre; uniform vec4 uOmbreK; uniform vec3 uSun; uniform vec3 uSunDir; uniform float uEnv;
varying vec3 vPoil; varying vec2 vBordC;
${LIRE}${POIL}` + sh.vertexShader.replace('#include <begin_vertex>', `vec4 etat = fiche( 10 ), cA = fiche( 12 ), cB = fiche( 13 ); mat4 T = osT( 0 );
	// un point de brin, dans la ligne du visage ; les deux bords du ruban sont ses deux sommets
	vec4 bonA = fiche( 21 ), bonR = fiche( 22 ), cen = fiche( 23 ); uvec4 q = forme( int( bonA.w + 0.5 ) * uParVisage + ( gl_VertexID >> 1 ) ); uBonA = bonA.xyz; uBonR = bonR.xyz;
	vec3 p = vec3( ivec3( int( q.x << 16 ), int( q.x ), int( q.y << 16 ) ) >> 16 ) * ( 2.0 / 32767.0 ), nu = vec3( 0.0 ), fibre = signes( q.z ).xyz, transformed; float cote = ( gl_VertexID & 1 ) == 0 ? -1.0 : 1.0, alea = float( q.y >> 24 ) / 255.0, occ = float( ( q.y >> 20 ) & 15u ) / 15.0;
	uint rang = q.w & 65535u, ligne = q.w >> 16; float g = float( q.z >> 24 ), u = float( ( q.y >> 16 ) & 15u ) / 12.0, larg = clamp( ( cA.w * ${PLEIN.toFixed(3)} - float( rang ) / 65535.0 ) * ${(1 / FONDU_Q).toFixed(2)}, 0.0, 1.0 ) * cB.w;
	// famille 2 comprise : les cheveux gris de h4 (sa barbe, et les sourcils du héros, restent plus de 2 cm sous la laine)
	if ( uHiver > 0.5 && g < 2.5 && sousBonnet( p, etat.w, 0.002 ) > 0.5 ) larg = 0.0;
	if ( larg <= 0.0 || g > 3.5 ) { gl_Position = vec4( 0.0, 0.0, 2.0, 1.0 ); vPoil = vec3( 0.0 ); vBordC = vec2( 0.0 ); return; }
	exprimer( ligne == 65535u ? -1 : int( ligne ), p, nu );
	vec3 wp = ( T * vec4( p, 1.0 ) ).xyz, t = normalize( mat3( T ) * fibre ), wn = normalize( mat3( T ) * ( ( p - cen.xyz ) * vec3( 1.0, 0.8, 1.0 ) ) ), v = cameraPosition - wp; float dv = length( v ); v /= dv;
	wn = normalize( wn - t * dot( wn, t ) );
	vec3 c = cross( t, v ); c /= max( length( c ), 0.08 );
	float l = ( g < 0.5 ? fiche( 15 ).w : g < 1.5 ? cen.w : 0.7 * cen.w ) * larg * ( 0.7 + 0.6 * fract( alea * 7.31 ) ) * ( 1.0 - 0.75 * smoothstep( 0.45, 1.0, u ) ) * ( g < 2.5 ? 1.0 : smoothstep( -0.1, 0.5, u ) * ( fibre.y < 0.0 ? 0.4 : 1.0 ) ), px = dv * fiche( 14 ).w, le = max( l, px );
	transformed = wp + c * cote * le * 0.5; vBordC = vec2( cote, max( clamp( 1.3 * l / le, 0.0, 1.0 ), ( g < 0.5 ? 0.95 : g < 1.5 ? 0.6 : g < 2.5 ? 0.1 : 0.0 ) * min( larg / cB.w, 1.0 ) ) );
	float soleil; vec3 a = cA.rgb, b = cB.rgb; if ( g > 2.5 ) { a *= 0.5; b *= 0.13; } else if ( g > 1.5 ) { vec3 gris = fiche( 17 ).w * vec3( 1.0, 0.82, 0.62 ); a = a * 2.6 + 0.6 * gris; b = b * 0.95 + 1.3 * gris; } else if ( g > 0.5 ) { a = fiche( 14 ).rgb * 0.4; b = fiche( 15 ).rgb * 0.75; }
	vec3 alb = mix( a, b, clamp( smoothstep( 0.0, 0.95, u ) * 0.62 + ( alea - 0.5 ) * 0.75, 0.0, 1.0 ) );
	vec2 gs = vec2( wp.x, - wp.z ) + uOmbreK.zw * max( wp.y, 0.0 ); soleil = ${partSoleil('gs')}; soleil *= ${nuageEnHaut('wp')};${ombrePlateau('wp', 'soleil')}
	vPoil = uSun * soleil * smoothstep( -0.25, 0.45, dot( wn, uSunDir ) ) * poilSoleil( t, wn, uSunDir, v, alb, alea, occ, g < 0.5 ? 1.0 : g < 1.5 ? 0.3 : 0.05 ) + alb * mix( 0.35, g < 1.5 ? 1.25 : 0.7, occ * occ ) * ( mix( uGensSol, uGensCiel, 0.5 + 0.5 * wn.y ) * RECIPROCAL_PI + ENV_AMB * uEnv + ( feuRecu( wp, wn ) + lampeRecue( wp, wn ) ) * RECIPROCAL_PI );`);
    sh.fragmentShader = 'varying vec3 vPoil; varying vec2 vBordC;\n' + sh.fragmentShader.replace('#include <map_fragment>', 'diffuseColor = vec4( vPoil, vBordC.y * smoothstep( 1.35, 0.75, abs( vBordC.x ) ) );');
    if (!sh.vertexShader.includes('transformed = wp + c') || !sh.fragmentShader.includes('vec4( vPoil')) throw new Error('brins : nuanceur');
  };
  mat.customProgramCacheKey = () => 'brins';
  return mat;
}

const entiers = (a: Int16Array, l: number, h: number): THREE.DataTexture => { const t = new THREE.DataTexture(a, l, h, THREE.RGBAIntegerFormat, THREE.ShortType); t.internalFormat = 'RGBA16I'; t.needsUpdate = true; return t; };
const naturels = (a: Uint32Array): THREE.DataTexture => { const t = new THREE.DataTexture(a, LARGE_FORME, a.length / 4 / LARGE_FORME, THREE.RGBAIntegerFormat, THREE.UnsignedIntType); t.internalFormat = 'RGBA32UI'; t.needsUpdate = true; return t; };
const flottants = (a: Float32Array, l: number, h: number): THREE.DataTexture => { const t = new THREE.DataTexture(a, l, h, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t; };
/** Table des expressions : sept déplacements par ligne, la normale rangée dans la quatrième case. */
export function tableMorphe(t: Pick<Tetes3D, 'lignes' | 'morphe' | 'morphn'>): THREE.DataTexture {
  const h = Math.ceil(t.lignes * (N_HUMEURS + 1) / LARGE), a = new Int16Array(LARGE * h * 4);
  for (let i = 0; i < t.lignes * (N_HUMEURS + 1); i++) { a.set(t.morphe.subarray(i * 3, i * 3 + 3), i * 4); a[i * 4 + 3] = t.morphn[i] === 16912 ? 0 : t.morphn[i]; }
  return entiers(a, LARGE, h);
}
/** Triangles de tous les brins, dans l'ordre d'apparition, et `suite[k]` : indices à dessiner quand la part voulue est k / PAS_Q. Un point a deux sommets, un par bord du ruban ;
 *  le rang d'un brin est le même pour tous les visages, qui partagent donc la liste. */
export function rubans(familles: Brins[]): { idx: Uint16Array; suite: Uint32Array }[] {
  const ordre: { q: number; o: number; k: number }[] = []; let v = 0; for (const b of familles) for (let i = 0; i < b.n; i++, v += b.k * 2) ordre.push({ q: b.q[i], o: v, k: b.k });
  if (v > 65536) throw new Error('tête : trop de brins'); ordre.sort((x, y) => x.q - y.q);
  const lister = (points: (k: number) => number[], qMax: number) => { const id: number[] = [], suite = new Uint32Array(PAS_Q + 1); let s = 0;
    for (const { q, o, k } of ordre) { if (q > qMax) break; while (s <= PAS_Q && s / PAS_Q * PLEIN <= q) suite[s++] = id.length;
      const c = points(k); for (let j = 1; j < c.length; j++) { const x = o + c[j - 1] * 2, y = o + c[j] * 2; id.push(x, x + 1, y, y, x + 1, y + 1); } }
    while (s <= PAS_Q) suite[s++] = id.length; return { idx: Uint16Array.from(id), suite }; };
  return [lister(k => Array.from({ length: k }, (_, j) => j), 1), lister(POINTS_LOIN, partBrins(SEUILS.pres * (1 + SEUILS.marge)) * PLEIN + 0.001)];
}
/** Ce qui reste par sommet, commun à tous les visages et aux trois niveaux : la place dans la carte et la pièce (cases de quatre octets : rien à convertir sur Metal, prechauffe.ts). */
export function attributsTete(t: Tetes3D): [string, THREE.BufferAttribute][] {
  const part = new Uint8Array(t.n * 4); for (let i = 0; i < t.n; i++) part[i * 4] = t.part[i] * 85;
  return [['uv', new THREE.BufferAttribute(t.uv, 2, true)], ['aPart', new THREE.BufferAttribute(part, 4, true)]];
}
/** La part fixe de la fiche de chaque visage : peau, teintes, yeux, nez, bonnet, centre. `rangs` : corps du paquet de chacun (place du bonnet). */
export function fichesFixes(t: Tetes3D, rangs: number[]): Float32Array[] {
  return t.visages.map((v, k) => { const f = new Float32Array(F * 4), b = formeTete(rangs[k]), mis = (x: number, a: number[]) => f.set(a, x * 4);
    mis(11, v.peau); teindre(f, 0, v.chev[0], v.chev[1], v.barbe[0], v.barbe[1]); f[63] = v.larg[0]; mis(16, v.yeux); v.nez.forEach((a, j) => mis(17 + j, a));
    mis(21, [b.cx, b.y, BONNET.pente, k]); mis(22, [b.rx, b.ry, b.rz, v.taille]); mis(23, [...v.centre, v.larg[1]]); return f; });
}
/** Teintes des cheveux (sombre, claire) puis de la barbe et des sourcils, dans la fiche qui commence à `o`. */
function teindre(f: Float32Array, o: number, a: ArrayLike<number>, b: ArrayLike<number>, c: ArrayLike<number>, d: ArrayLike<number>): void {
  for (let k = 0; k < 3; k++) { f[o + 48 + k] = a[k]; f[o + 52 + k] = b[k]; f[o + 56 + k] = 0.55 * c[k] + 0.45 * d[k]; f[o + 60 + k] = d[k]; }
}
/** Une teinte de cheveux du paquet (modeles.json) donne le creux et la crête de la mèche. */
export const TEINTE_SOMBRE = 0.27, TEINTE_CLAIRE = 1.73;
/** Clarté des sourcils et de la barbe peints d'un passant pour que leur moyenne rende la teinte demandée (CLAIR_POIL, tools/humans/tete/passants.py). */
const POIL_PEINT = 1 / 0.45;
const SOMBRE = [0, 0, 0], CLAIR = [0, 0, 0];

/** Ce qu'une personne donne à sa tête pour une image. `chev` : teinte de cheveux de sa tenue (rouge < 0 : celle du visage), `peau` : gain de sa peau ; `simple` : ni brins ni expressions ; `mine` : son visage, LARGE_MINE nombres à partir de `o` (visage.ts). */
export interface Mine { mine: ArrayLike<number>; o: number; clin: number; lacet: number; code: number; trame: number; chev: [number, number, number]; peau: number; simple: boolean }
/** Têtes `simple` au deuxième niveau dans une image ; les suivantes au dernier : une presse ne coûte pas plus. */
const SIMPLES = 12;
/** Un groupe de visages sur la même topologie. */
export class TetesSculptees {
  readonly tetes: THREE.InstancedMesh[]; readonly brins: THREE.InstancedMesh[];
  private readonly f: Float32Array; private readonly fiches: THREE.DataTexture; private readonly fixes: Float32Array[]; private readonly suites: Uint32Array[]; private n = 0; private simples = 0;
  private readonly part = new Float32Array(2); private readonly trames = new Uint8Array(3);
  /** hauteur (px) de la dernière image où une tête a été dessinée : la largeur minimale d'un brin en dépend */ private haut = 1400;
  private readonly paire: [THREE.Material, THREE.Material];
  /** `places` : têtes à la fois ; `rangs` : modèle du paquet de chaque visage. */
  constructor(readonly t: Tetes3D, c: THREE.Texture, n: THREE.Texture, scene: THREE.Scene, nom: string, readonly places: number, rangs: number[]) {
    this.f = new Float32Array(places * F * 4); this.fiches = flottants(this.f, F, places); this.fixes = fichesFixes(t, rangs);
    const d: Donnees = { fiches: this.fiches, morphe: tableMorphe(t), forme: naturels(t.forme), brin: naturels(t.brin) }, at = attributsTete(t), mat = matTete(t, c, n, d, scene); this.paire = [mat, matFondu(mat)];
    this.tetes = t.idx.map((ix, k) => this.maille(at, ix, mat, `${nom}-${k}`, scene, -4));
    const r = rubans(t.brins), mb = matBrins(t, d, scene); this.suites = r.map(l => l.suite);
    // les brins après tout ce qui est opaque, comme les cheveux découpés
    this.brins = r.map((l, k) => this.maille([], l.idx, mb, `${nom}-brins-${k}`, scene, 1));
  }
  private maille(at: [string, THREE.BufferAttribute][], ix: Uint16Array, mat: THREE.Material, nom: string, scene: THREE.Scene, ordre: number): THREE.InstancedMesh {
    const g = new THREE.BufferGeometry(); for (const [k, a] of at) g.setAttribute(k, a); g.setIndex(new THREE.BufferAttribute(ix, 1));
    g.setAttribute('aRang', new THREE.InstancedBufferAttribute(new Float32Array(this.places), 1)); if (ordre < 0) g.setAttribute('aFondu', new THREE.InstancedBufferAttribute(new Float32Array(this.places), 1));
    const im = new THREE.InstancedMesh(g, mat, this.places); im.count = 0; im.visible = im.frustumCulled = im.castShadow = im.receiveShadow = false; im.renderOrder = ordre; im.name = nom; im.boundingSphere = new THREE.Sphere(); scene.add(im);
    im.onBeforeRender = r => { this.haut = r.getRenderTarget()?.height ?? r.domElement.height; }; return im;
  }
  debut(): void { this.n = this.simples = this.part[0] = this.part[1] = 0; for (let k = 0; k < 3; k++) this.tetes[k].count = this.trames[k] = 0; this.brins[0].count = this.brins[1].count = 0; }
  /** Pose la tête `visage` sur ses os (`mats` à partir de `off`), vue à `d` mètres ; `avant` : son niveau à l'image d'avant. Rend son niveau, −1 s'il n'y a plus de place. */
  poser(visage: number, mats: ArrayLike<number>, off: number, d: number, p5: number, m: Mine, avant: number): number {
    const k = this.n; if (k >= this.places) return -1; this.n++;
    const f = this.f, o = k * F * 4, s = tailleTete(d, p5); let niv = niveauTete(s, avant); if (m.simple && niv < 2) niv = this.simples++ < SIMPLES ? 1 : 2;
    const part = m.simple ? 0 : partBrins(s, (this.t.visages[visage].coupe ?? -1) >= 0 ? SEUILS.brins.passant : SEUILS.brins.rien) * (1 - Math.abs(m.trame) * (m.trame > 0 ? 1 : 0)) * (m.trame < 0 ? -m.trame : 1), vif = m.simple ? 0 : partVisage(s);
    f.set(this.fixes[visage], o);
    for (let b = 0; b < 3; b++) for (let j = 0; j < 12; j++) f[o + b * 12 + j] = mats[off + OS[b] * 12 + j];
    const h = m.mine, a = m.o, b = a + N_HUMEURS, monte = h[b + N_HUMEURS + 2]; let clin = m.clin + Math.max(0, -monte); for (let j = 0; j < N_HUMEURS; j++) clin += PAUPIERES[j] * h[a + j];
    for (let j = 0; j < 4; j++) { f[o + 36 + j] = h[a + j] * vif; f[o + 96 + j] = h[b + j] * vif; }
    f[o + 100] = h[a + 4] * vif; f[o + 101] = h[a + 5] * vif; f[o + 102] = h[b + 4] * vif; f[o + 103] = h[b + 5] * vif; f[o + 104] = h[b + N_HUMEURS]; f[o + 105] = h[b + N_HUMEURS + 1];
    f[o + 40] = vif * this.t.visages[visage].clin * Math.min(1, clin); f[o + 41] = m.lacet; f[o + 42] = monte; f[o + 43] = m.code;
    for (let c = 0; c < 3; c++) f[o + 44 + c] *= m.peau;
    f[o + 47] = 1 - 0.12 * Math.min(1, part / 0.6);
    if (m.chev[0] >= 0) { for (let c = 0; c < 3; c++) { SOMBRE[c] = m.chev[c] * TEINTE_SOMBRE; CLAIR[c] = m.chev[c] * TEINTE_CLAIRE; } teindre(f, o, SOMBRE, CLAIR, SOMBRE, CLAIR); if (this.t.visages[visage].garde) for (let c = 0; c < 3; c++) f[o + 56 + c] = m.chev[c] * POIL_PEINT; }
    f[o + 51] = part; f[o + 55] = largeurBrins(part); /* un pixel d'écran à un mètre */ f[o + 59] = 2 / (p5 * this.haut) * 1.05;
    const im = this.tetes[niv], j = im.count++; (im.geometry.attributes.aRang.array as Float32Array)[j] = k; (im.geometry.attributes.aFondu.array as Float32Array)[j] = m.trame; if (m.trame) this.trames[niv] = 1;
    if (part > 0 && niv < 2) { const b = this.brins[niv]; (b.geometry.attributes.aRang.array as Float32Array)[b.count++] = k; this.part[niv] = Math.max(this.part[niv], part); }
    return niv;
  }
  /** Gabarits : le deuxième maillage prend le matériau du fondu, pour que lui aussi soit préparé. */
  fondre(): void { this.tetes[1].material = this.paire[1]; }
  fin(): void {
    if (this.n) envoyerLignes(this.fiches, this.n, F * 4);
    for (let k = 0; k < 3; k++) { const m = this.tetes[k]; m.visible = m.count > 0; if (!m.visible) continue; const a = m.geometry.attributes; a.aRang.needsUpdate = a.aFondu.needsUpdate = true; m.material = this.paire[this.trames[k]]; }
    for (let k = 0; k < 2; k++) { const m = this.brins[k]; m.visible = m.count > 0; if (!m.visible) continue; m.geometry.attributes.aRang.needsUpdate = true; m.geometry.setDrawRange(0, this.suites[k][Math.min(PAS_Q, Math.ceil(this.part[k] * PAS_Q))]); }
  }
}
/** Un groupe de têtes prêt à poser : forme, cartes (une couche par visage), corps du paquet de chaque visage. */
export interface GroupeTetes { t: Tetes3D; c: THREE.Texture; n: THREE.Texture; rangs: number[] }
/** Les têtes d'un modèle du paquet : celle de ses joueurs, celle de ses passants. */
export interface TetesModele { joueur?: { g: GroupeTetes; visage: number }; passant?: { g: GroupeTetes; visage: number } }
/** Une tête d'un triangle et d'un brin, invisible, pour que le préchauffage compile les programmes avant l'arrivée des vraies (rendu.ts, gabarits). */
export function gabaritsTete(scene: THREE.Scene): void {
  const c3 = (): [number, number, number] => [0, 0, 0], z4: [number, number, number, number] = [0, 0, 1, 1], vide = (): Uint32Array => new Uint32Array(LARGE_FORME * 4);
  const t: Tetes3D = { n: 3, part: new Uint8Array(3), uv: new Uint16Array(6), idx: [0, 1, 2].map(() => new Uint16Array([0, 1, 2])), forme: vide(), p0: c3(), ps: c3(), points: 2, brin: vide(), brins: [{ n: 1, k: 2, q: new Float32Array(1) }], bouge: 0, lignes: 1, ech: 1, morphe: new Int16Array(21), morphn: new Uint16Array(7),
    atlas: { iris: z4, blanc: z4 }, visages: [{ yeux: z4, nez: [z4, z4, z4, z4], centre: c3(), peau: c3(), chev: [c3(), c3()], barbe: [c3(), c3()], larg: [0, 0], taille: 1, clin: 1 }] };
  const carte = (): THREE.DataArrayTexture => { const d = new THREE.DataArrayTexture(new Uint8Array(4), 1, 1, 1); d.needsUpdate = true; return d; };
  new TetesSculptees(t, carte(), carte(), scene, 'gabarit-tete', 1, [0]).fondre();
}
