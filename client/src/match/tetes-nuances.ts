// T1451 : les trois programmes des têtes détaillées (peau et tissu, œil et larme, brins), portés de la maquette T1402 (tools/humans/joueur/page) sur la
// lumière du jeu : même soleil, même ciel et même part d'ombre que les corps, carte d'ombre du jeu, même rendu des tons.
// Les formes dérivent d'ICT-FaceKit (USC Institute for Creative Technologies), licence MIT : public/tex/LICENCES-TEXTURES.md.
// Repère de la tête : le centimètre ; les os donnent le mètre du monde (`uOs`, rangés comme `OS` de tetes-corps.ts).
import * as THREE from 'three';
import { GENS_U } from '../personnages/gens-nuit';
import { LUM } from '../personnages/lum';
import { ENV_FOULE, partSoleil } from '../personnages/materiaux';
import { FOOT, FOOT_GLSL } from '../personnages/motifs';
import { NUAGE_PARS, NUAGE_U, nuageEnHaut } from '../decor/nuages';
import { OMBRE_U } from '../decor/sol-texture';
import { SH } from '../soleil';
import { BRIN, OS } from './tetes-corps';
import { FRISE } from './tetes-pousse';
import { WORLD } from '../../../shared/world';

/** Partagés par les têtes ; `uOs`, `uGlobe`, `uRegard` sont à la tête montrée. */
export const TETE_U = {
  uSun: LUM.uSun, uSunDir: LUM.uSunDir, uEnv: LUM.uEnv, ...GENS_U, uOmbre: OMBRE_U, ...NUAGE_U,
  uOmbreK: { value: new THREE.Vector4(0.5 / WORLD.halfW, 0.5 / WORLD.halfH, SH.dx * SH.k, SH.dy * SH.k) },
  /** Carte d'ombre du jeu, resserrée sur la tête : sa profondeur, sa matrice, (force, pas de la carte par centimètre). */
  uOmb: { value: null as THREE.Texture | null }, uOmbM: { value: new THREE.Matrix4() }, uOmbK: { value: new THREE.Vector2() },
  uOs: { value: Array.from({ length: OS.length }, () => new THREE.Matrix4()) },
  /** La tête sans échelle, et l'œil de la caméra dans son repère (cm). */
  uTourne: { value: new THREE.Matrix3() }, uCamL: { value: new THREE.Vector3() },
  uGlobe: { value: [new THREE.Vector4(), new THREE.Vector4()] }, uRegard: { value: [new THREE.Matrix3(), new THREE.Matrix3()] },
  /** Paupières : 0 au repos, 1 fermées, négatif : relevées. Taille d'un pixel à un centimètre. */
  uClin: { value: 0 }, uPixel: { value: 1 },
};

const SOMMET = /* glsl */ `
${NUAGE_PARS}uniform mat4 uOs[ ${OS.length} ]; uniform sampler2D uOmbre; uniform vec4 uOmbreK; varying vec3 vW; varying float vSoleil;
void finir( vec3 w ) { vW = w; vec2 gs = vec2( w.x, -w.z ) + uOmbreK.zw * w.y; vSoleil = ${partSoleil('gs')}; vSoleil *= ${nuageEnHaut('w')}; gl_Position = projectionMatrix * viewMatrix * vec4( w, 1. ); }
vec3 lever( vec3 p, vec3 c, float a ) { vec3 v = p - c; float s = sin( a ), k = cos( a ); return c + vec3( v.x, v.y * k - v.z * s, v.z * k + v.y * s ); }
`;
const TRONC = /* glsl */ `
uniform vec3 uSun, uSunDir, uGensCiel, uGensSol; uniform float uEnv; uniform sampler2DShadow uOmb; uniform mat4 uOmbM; uniform vec2 uOmbK; varying vec3 vW; varying float vSoleil;
${ENV_FOULE}
float bruit( vec2 p ) { return fract( 52.9829189 * fract( dot( p, vec2( .06711056, .00583715 ) ) ) ); }
vec3 ciel( vec3 n ) { return mix( uGensSol, uGensCiel, .5 + .5 * n.y ) * .3183099 + ENV_AMB * uEnv; }
// la pelouse, les tribunes puis le ciel, d'autant plus tranchés que la matière est lisse
vec3 reflet( vec3 d, float r ) { float l = .12 + .8 * r; return mix( uGensSol, uGensCiel, smoothstep( .12 - l, .12 + l, d.y ) ) * .3183099 * ( 1. - ( 1. - r ) * .45 * exp( -pow( ( d.y - .12 ) / .22, 2. ) ) ) + ENV_AMB * uEnv; }
// ray, biais : centimètres ; disque de Vogel tourné par pixel
float ombre( vec3 w, float ray, float biais, int n ) {
 if ( uOmbK.x <= 0. ) return 1.; vec3 s = ( uOmbM * vec4( w + uSunDir * biais * .01, 1. ) ).xyz; float a0 = bruit( gl_FragCoord.xy ) * 6.2831853, o = 0.;
 for ( int i = 0; i < n; i ++ ) { float r = sqrt( ( float( i ) + .5 ) / float( n ) ) * ray * uOmbK.y, a = a0 + float( i ) * 2.3999632; o += texture( uOmb, vec3( s.xy + r * vec2( cos( a ), sin( a ) ), s.z ) ); } return mix( 1., o / float( n ), uOmbK.x ); }
float ggx( float nh, float a ) { float a2 = a * a, d = nh * nh * ( a2 - 1. ) + 1.; return a2 / ( 3.14159265 * d * d ); }
float vis( float nl, float nv, float a ) { float k = a * .5; return .25 / ( ( nl * ( 1. - k ) + k ) * ( nv * ( 1. - k ) + k ) ); }
vec2 dfg( float r, float nv ) { vec4 c = r * vec4( -1., -.0275, -.572, .022 ) + vec4( 1., .0425, 1.04, -.04 ); float a = min( c.x * c.x, exp2( -9.28 * nv ) ) * c.x + c.y; return vec2( -1.04, 1.04 ) * a + c.zw; }
vec3 ton( vec3 c ) {
#ifdef TONE_MAPPING
 c = toneMapping( c );
#endif
 return linearToOutputTexel( vec4( c, 1. ) ).rgb; }
`;

/** Peau et tissu, un seul programme (`uTissu`). Attributs : tangente, libre (direction dégagée), cuit (creux, courbure, épaisseur), os et poids,
 *  `plus` : pour la peau, x = angle que parcourt la paupière ; pour le tissu, place sur le corps au repos, où se lit la tenue. */
export const PEAU = {
  s: SOMMET + /* glsl */ `
attribute vec3 tangente, libre, cuit, plus; attribute vec4 os, poids; uniform float uTissu, uClin; uniform vec4 uGlobe[ 2 ]; varying vec3 vP, vN, vT, vL, vC, vR; varying vec2 vU;
void main() { vec3 p = position, n = normal; vP = p; vC = cuit; vU = uv; vR = plus;
 if ( uTissu < .5 && plus.x > 0. && uClin != 0. ) { vec4 g = position.x > 0. ? uGlobe[ 0 ] : uGlobe[ 1 ]; float a = plus.x * uClin; p = lever( p, g.xyz, a ); p = g.xyz + ( p - g.xyz ) * ( 1. + .09 * smoothstep( .1, .5, a ) ); n = lever( n, vec3( 0. ), a ); }
 mat4 M = uOs[ int( os.x + .5 ) ] * poids.x + uOs[ int( os.y + .5 ) ] * poids.y + uOs[ int( os.z + .5 ) ] * poids.z + uOs[ int( os.w + .5 ) ] * poids.w; mat3 R = mat3( M );
 vN = R * n * 100.; vT = R * tangente * 100.; vL = R * libre * 100.; finir( ( M * vec4( p, 1. ) ).xyz ); }`,
  f: TRONC + /* glsl */ `
varying vec3 vP, vN, vT, vL, vC, vR; varying vec2 vU; uniform sampler2D uCalque, uCoul, uRelief, uDiff; uniform float uTissu, uDiffus, uHuile, uForce; uniform vec3 uHaut, uBas, uCoupe, uGain; uniform float uCode;
${FOOT_GLSL}
float niveau( vec2 u ) { vec2 s = vec2( textureSize( uRelief, 0 ) ), a = dFdx( u ) * s, b = dFdy( u ) * s; return .5 * log2( max( dot( a, a ), dot( b, b ) ) ); }
vec3 tourne( vec2 m, vec3 T, vec3 B, vec3 N, float k ) { vec2 g = ( m * 2. - 1. ) * k; return normalize( T * g.x + B * g.y + N * sqrt( max( 1. - dot( g, g ), .05 ) ) ); }
vec3 rebonds( float a, vec3 c ) { vec3 x = 2.0404 * c - .3324, y = -4.7951 * c + .6417, z = 2.7552 * c + .6903; return max( vec3( a ), ( ( a * x + y ) * a + z ) * a ); }
void peau( vec3 sl ) {
 if ( ! gl_FrontFacing ) { gl_FragColor = vec4( ton( vP.y < -7. ? texture( uCoul, vU ).rgb * ciel( vec3( 0., 1., 0. ) ) * .3 : vec3( .012, .004, .003 ) ), 1. ); return; }
 vec3 N = normalize( vN ), T = normalize( vT - N * dot( vT, N ) ), B = cross( N, T ), V = normalize( cameraPosition - vW ), L = uSunDir; float cou = .35 * smoothstep( -8., -10., vP.y );
 vec3 c = texture( uCoul, vU ).rgb, ca = texture( uCalque, vU ).rgb; ca *= ca; c *= ca * uGain; c *= mix( vec3( .05, .02, .018 ), vec3( 1. ), smoothstep( .06, .30, max( vC.x, cou ) ) );
 vec3 m0 = texture( uRelief, vU, -.5 ).xyz; float lod = max( niveau( vU ), 0. );
 vec3 n0 = tourne( m0.xy, T, B, N, uForce ), n1 = tourne( texture( uRelief, vU, 1. ).xy, T, B, N, uForce ), n2 = tourne( texture( uRelief, vU, 2.6 ).xy, T, B, N, uForce );
 float ao = max( vC.x, cou ), cr = clamp( vC.y * uDiffus, 0., 1. );
 // diffusion : le rouge lit un relief plus doux et une ombre plus large
 vec3 nl = vec3( dot( mix( n2, N, .55 ), L ), dot( mix( n1, n2, .5 ), L ), dot( mix( n0, n1, .6 ), L ) ) * .5 + .5;
 vec3 d = vec3( texture( uDiff, vec2( nl.r, cr ) ).r, texture( uDiff, vec2( nl.g, cr ) ).g, texture( uDiff, vec2( nl.b, cr ) ).b );
 vec3 po = vW + N * .0005; float s0 = ombre( po, .05, .14, 5 ), s1 = ombre( po, .34 * uDiffus, .45, 6 ); vec3 sol = sl * d * vec3( s1, mix( s0, s1, .28 ), s0 );
 // oreilles et ailes du nez : la lumière traverse
 vec3 tr = exp( -vC.z * vec3( 1.5, 5.5, 8.5 ) ) * sl * pow( clamp( dot( -N, L ) * .6 + .4, 0., 1. ), 1.5 ) * .55 * uDiffus * smoothstep( .12, .5, vC.x );
 vec3 amb = ciel( normalize( mix( n1, normalize( vL ), .45 ) ) ) * rebonds( ao, c * 1.3 + vec3( .06, 0., 0. ) );
 // le maillot au soleil renvoie sa couleur sous le menton
 amb += uHaut * sl * .28 * clamp( .35 - N.y * .75, 0., 1. ) * smoothstep( 4., -9., vP.y ) * ( .35 + .65 * ao );
 vec3 o = c * ( sol + amb + tr );
 // brillance : deux lobes, sueur, rugosité élargie quand le relief n'est plus lisible
 float nv = clamp( dot( n0, V ), .02, 1. ); vec3 dx = dFdx( n0 ), dy = dFdy( n0 ); float r = ( m0.z + .13 * ( 1. - ca.g ) ) * uHuile, a = r * r; a = clamp( sqrt( a * a + min( ( dot( dx, dx ) + dot( dy, dy ) ) * .25, .10 ) + .006 * min( lod + 1., 4. ) ), .02, 1. ); r = sqrt( a );
 vec3 H = normalize( L + V ); float nh = clamp( dot( n0, H ), 0., 1. ), nL = clamp( dot( n0, L ), 0., 1. ), vh = clamp( dot( V, H ), 0., 1. ), F = .028 + .972 * pow( 1. - vh, 5. );
 float sp = ( ggx( nh, a ) * .78 + ggx( nh, a * .42 ) * .22 ) * vis( nL, nv, a ) * F * nL * s0 * smoothstep( 0., .25, dot( N, L ) );
 vec3 R = reflect( -V, n0 ); vec2 e = dfg( r, nv ); float so = clamp( pow( nv + ao, exp2( -16. * a - 1. ) ) - 1. + ao, 0., 1. ) * smoothstep( -.35, .45, dot( R, normalize( vL ) ) );
 o += sl * sp + reflet( R, r ) * ( .034 * e.x + e.y ) * so;
 // duvet à contre-jour
 o += ( ciel( N ) * .5 + sl * .16 * clamp( dot( N, L ) * .6 + .4, 0., 1. ) * s1 ) * c * pow( 1. - clamp( dot( N, V ), 0., 1. ), 3.5 ) * .55 * ao;
 gl_FragColor = vec4( ton( o ), 1. ); }
// ciel à moitié et reflet relevé (.085) : mesurés sur le maillot du corps, au soleil et sous un nuage
void tissu( vec3 sl ) {
 vec3 N = normalize( vN ), V = normalize( cameraPosition - vW ); if ( ! gl_FrontFacing ) N = -N; vec3 T = normalize( vT - N * dot( vT, N ) ), B = cross( N, T ), L = uSunDir;
 float col = step( .5, vC.y ), co = vU.x * 28.6; vec4 m = texture( uRelief, vU / 1.2 ); vec2 fw = fwidth( vU ) * 8.; float net = 1. - smoothstep( .13, .44, max( fw.x, fw.y ) ); m = mix( vec4( .5, .5, .55, 1. ), m, net );
 vec2 g = ( m.xy * 2. - 1. ) * 1.15; float cs = fwidth( vC.z ) + 1e-4; m.z -= exp( -pow( vC.z / max( .07, cs ), 2. ) ) * .9 * min( 1., .07 / cs );
 if ( col > .5 ) { float fi = 1. - smoothstep( .5, 1.6, fwidth( co ) ); g = vec2( -sin( co ) * .55 * fi, 0. ); m.z = mix( .65, .5 + .5 * cos( co ), fi ); }
 // le col du corps est peint sur son maillot ; celui-ci a le sien
 vec3 q = vR; if ( abs( q.z ) < uCoupe.y - .01 ) q.y = min( q.y, uCoupe.z + ${(FOOT.col - FOOT.cote - 0.002).toFixed(4)} - .35 * q.x + 8. * q.z * q.z );
 vec3 n = normalize( N + T * g.x + B * g.y ), c = col > .5 ? uHaut * .7 : tenueFoot( q, uCode, uHaut, uBas, uCoupe.yz, uCoupe.x, .002 ).rgb; c *= .80 + .36 * m.z;
 float s = ombre( vW + N * .0006, .10, .30, 8 ), nl = dot( n, L ), ao = max( vC.x, gl_FrontFacing ? .35 * col : .35 ), nv = clamp( dot( n, V ), .03, 1. );
 vec3 o = c * ( sl * clamp( ( nl + .12 ) / 1.12, 0., 1. ) * s + ciel( normalize( mix( n, normalize( vL ), .4 ) ) ) * ao * .5 ), H = normalize( L + V ); float nh = clamp( dot( n, H ), 0., 1. );
 o += sl * s * clamp( nl, 0., 1. ) * ( ggx( nh, .55 ) * .015 + pow( 1. - nh, 2. ) * .05 * ( c + .04 ) ) + reflet( reflect( -V, n ), .6 ) * ( .085 + .09 * pow( 1. - nv, 4. ) );
 gl_FragColor = vec4( ton( o ), 1. ); }
void main() { vec3 sl = uSun * .3183099 * vSoleil; if ( uTissu > .5 ) tissu( sl ); else peau( sl ); }`,
};

/** Œil et larme, un seul appel, mélange prémultiplié. Tout se calcule dans le repère de la tête. creux : (rang du globe ou 2 pour la larme, dégagement). */
export const OEIL = {
  s: SOMMET + /* glsl */ `
attribute vec2 creux; uniform vec4 uGlobe[ 2 ]; uniform mat3 uRegard[ 2 ]; varying vec3 vP, vQ; varying vec2 vC;
void main() { vC = creux;
 if ( creux.x > 1.5 ) { vP = position + normal * .006; vQ = normal; }
 else { int i = int( creux.x + .5 ); vec4 g = uGlobe[ i ]; vec3 q = position * uRegard[ i ]; float r = length( q.xy ) * g.w, R = g.w, h = sqrt( R * R - .36 ), cz = h - .529, k = R;
  if ( q.z > 0. && r < .62 ) { float s = q.z * cz; k = mix( R, s + sqrt( max( s * s - cz * cz + .64, 0. ) ), smoothstep( .62, .56, r ) ); } vP = g.xyz + position * k; vQ = q * k; }
 finir( ( uOs[ 0 ] * vec4( vP, 1. ) ).xyz ); }`,
  f: TRONC + /* glsl */ `
varying vec3 vP, vQ; varying vec2 vC; uniform sampler2D uIris, uBlanc; uniform mat3 uRegard[ 2 ], uTourne; uniform vec4 uGlobe[ 2 ]; uniform vec3 uCamL; uniform float uPupille, uIntensite, uClin;
void larme( vec3 sl, vec3 V, vec3 L ) { vec3 n = normalize( vQ ), H = normalize( L + V ); n = dot( n, V ) < 0. ? -n : n; float nv = clamp( dot( n, V ), .05, 1. ), s = ombre( vW + uTourne * n * .0004, .05, .17, 6 ), f = .03 + .97 * pow( 1. - nv, 5. );
 vec3 o = sl * s * min( ggx( clamp( dot( n, H ), 0., 1. ), .11 ) * .05, 3. ) + reflet( uTourne * reflect( -V, n ), .12 ) * f * 1.3; gl_FragColor = vec4( max( ton( o ) - ton( vec3( 0. ) ), 0. ) * .38 * ( 1. - max( uClin, 0. ) ), 0. ); }
void main() { vec3 sl = uSun * .3183099 * vSoleil, V = normalize( uCamL - vP ), L = uSunDir * uTourne; if ( vC.x > 1.5 ) { larme( sl, V, L ); return; }
 int i = int( vC.x + .5 ); float R = uGlobe[ i ].w, h = sqrt( R * R - .36 ), cz = h - .529, r = length( vQ.xy ); mat3 M = uRegard[ i ];
 vec3 ns = normalize( vQ ), nc = normalize( vQ - vec3( 0., 0., cz ) ); float k = smoothstep( .66, .56, r ) * step( 0., vQ.z ); vec3 nq = normalize( mix( ns, nc, k ) ), n = M * nq;
 vec3 b = texture( uBlanc, vQ.xy / R * .5 + .5 ).rgb * .38, v = V * M, l = L * M;
 // iris en creux : rayon réfracté par la cornée jusqu'au plan de l'iris
 vec3 t = refract( -v, nq, 1. / 1.336 ); float zi = h - .10, u = ( zi - vQ.z ) / min( t.z, -.15 ); vec2 p = ( vQ + t * u ).xy; float q = length( p ) / .60; vec3 c = texture( uIris, p / .60 * .5 + .5 ).rgb * uIntensite;
 c *= smoothstep( uPupille - .03, uPupille + .035, q + .012 * sin( atan( p.y, p.x ) * 5. ) );
 vec3 po = vW + uTourne * n * .0003; float s0 = ombre( po, .05, .14, 8 ), s1 = ombre( po, .16, .23, 8 ), ao = vC.y * vC.y * .85 + vC.y * .1, cil = mix( .28, 1., smoothstep( .25, .86, vC.y ) ); s0 *= cil; s1 *= cil;
 float nl = clamp( dot( ns, l ), 0., 1. ), w = clamp( ( dot( ns, l ) + .25 ) / 1.25, 0., 1. );
 // la cornée concentre le soleil du côté opposé de l'iris
 float ca = .30 + pow( clamp( dot( normalize( vec3( p, .25 ) ), -normalize( vec3( l.xy, -.35 ) ) ), 0., 1. ), 2. );
 vec3 amb = ciel( uTourne * normalize( n + vec3( 0., .15, 0. ) ) ) * ao, oi = c * ( sl * w * ca * s1 + amb * .75 ), ob = b * ( sl * mix( vec3( nl ), vec3( w ), vec3( .8, .45, .35 ) ) * vec3( s1, mix( s0, s1, .5 ), mix( s0, s1, .3 ) ) + amb * vec3( 1.03, .98, .95 ) );
 vec3 o = mix( oi, ob, smoothstep( .505, .64, r ) ); o *= 1. - .45 * exp( -pow( ( r - .585 ) / .045, 2. ) ) * step( 0., vQ.z );
 // film de larme
 vec3 nf = normalize( n + ( 1. - k ) * .045 * vec3( sin( vQ.x * 41. + sin( vQ.y * 23. ) * 2. ), sin( vQ.y * 47. + sin( vQ.x * 31. ) ), 0. ) ), H = normalize( L + V ); float nv = clamp( dot( nf, V ), .03, 1. ), vh = clamp( dot( V, H ), 0., 1. ), a = mix( .10, .032, k ), F = .025 + .975 * pow( 1. - vh, 5. );
 float sp = min( ggx( clamp( dot( nf, H ), 0., 1. ), a ) * vis( max( dot( nf, L ), 0. ), nv, a ) * F * max( dot( nf, L ), 0. ), 14. ); vec3 Rr = uTourne * reflect( -V, nf ); float oc = smoothstep( .15, .75, vC.y ) * mix( .35, 1., smoothstep( .95, .35, Rr.y ) );
 o += sl * sp * s0 + reflet( Rr, mix( .16, .03, k ) ) * ( .025 + .975 * pow( 1. - nv, 5. ) * .6 ) * oc * 1.3;
 gl_FragColor = vec4( ton( o ), 1. ); }`,
};

/** Demi-largeur du plus mince brin dessiné, en pixels : plus loin, il en reste moins, plus larges. */
export const FIN = 0.4;
/** Brins : un ruban face à la caméra par poil. nr : normale de la racine, rayon ; d : (hasard, creux, coupe, part du cou ; négatif : cil qui suit la paupière). */
export const BRINS = {
  s: SOMMET + /* glsl */ `
attribute vec3 p0, p1, p2, p3; attribute vec4 nr, d; attribute vec2 frise; uniform vec4 uGlobe[ 2 ]; uniform vec3 uCamL; uniform float uClin, uLarge, uPixel, uEpais, uGros, uRas; varying vec3 vT, vN; varying vec4 vD; varying vec3 vH;
vec3 lieu( float t ) { float s = 1. - t; return ( s * s * s * p0 + 3. * s * s * t * p1 + 3. * s * t * t * p2 + t * t * t * p3 ) * ${BRIN.lieu}.; }
// la boucle d'un cheveu frisé tourne autour de sa courbe ; une famille lisse n'a pas cet attribut, et lit zéro
vec3 boucle( float t, vec3 b, vec3 c ) { float w = t * frise.y * ${(FRISE.tours * Math.PI * 2).toFixed(4)} + d.x * 40., o = d.x * 40.; return ( b * ( cos( w ) - cos( o ) ) + c * ( sin( w ) - sin( o ) ) ) * frise.x * ${FRISE.large} * smoothstep( 0., .25, t ); }
void main() { float t = position.x; vec3 p = lieu( t ), q = lieu( min( t + .02, 1. ) ), o = lieu( max( t - .02, 0. ) ); if ( frise.x > 0. ) { vec3 a = normalize( p3 - p0 + 1e-5 ), b = normalize( cross( a, abs( a.y ) < .9 ? vec3( 0., 1., 0. ) : vec3( 1., 0., 0. ) ) ), c = cross( a, b ); p += boucle( t, b, c ); q += boucle( min( t + .02, 1. ), b, c ); o += boucle( max( t - .02, 0. ), b, c ); }
 vec3 T = normalize( q - o + 1e-6 ), V = uCamL - p; float l = length( V ), g = nr.w * ${BRIN.rayon};
 vec3 S = normalize( cross( T, V ) + 1e-6 ); float r = g * uGros * mix( 1., uEpais, t ), w = max( r, uPixel * l * ${FIN} ); if ( fract( d.x * 13.37 ) > ( r / w + .02 ) * mix( 1., .12 + .88 * smoothstep( .05, .6, dot( nr.xyz, V ) / l ), uRas ) ) w = 0.;
 vH = vec3( d.z * ${BRIN.coupe}., dot( p - p0 * ${BRIN.lieu}., nr.xyz ), position.y ); p += S * position.y * w * uLarge; vD = vec4( t, 0., d.x, d.y );
 if ( d.w < 0. && uClin != 0. ) { vec4 c = p0.x > 0. ? uGlobe[ 0 ] : uGlobe[ 1 ]; p = c.xyz + ( lever( p, c.xyz, -d.w * uClin * ${BRIN.cil}. ) - c.xyz ) * ( 1. + .09 * max( uClin, 0. ) ); }
 mat4 M = uOs[ 0 ] + ( uOs[ 1 ] - uOs[ 0 ] ) * max( d.w, 0. ); mat3 R = mat3( M ); vT = R * T * 100.; vN = R * nr.xyz * 100.; finir( ( M * vec4( p, 1. ) ).xyz ); }`,
  f: TRONC + /* glsl */ `
varying vec3 vT, vN; varying vec4 vD; varying vec3 vH; uniform vec3 uTeinte, uPointe; uniform float uBrille, uRacine;
void main() { vec3 sl = uSun * .3183099 * vSoleil, T = normalize( vT ), N = normalize( vN ), V = normalize( cameraPosition - vW ), L = uSunDir; float e = fract( vD.z * 57.31 ); vec3 c = mix( uTeinte, uPointe, vD.x * .7 + e * .3 ) * ( .65 + .7 * e );
 // l'ombre se lit au-dessus de la coque de la coupe, qui la porte
 float s = ombre( vW + N * ( .02 + max( vH.x - vH.y, 0. ) ) * .01, .09, .25, 6 ) * mix( 1., mix( .8, 1., smoothstep( 0., 1., vH.y / max( vH.x, .01 ) ) ), step( .02, vH.x ) );
 float tl = dot( T, L ), tv = dot( T, V ), sn = sqrt( max( 1. - tl * tl, 0. ) ), sv = sqrt( max( 1. - tv * tv, 0. ) ), w = clamp( dot( N, L ) * .7 + .3, 0., 1. ), ao = vD.w * mix( uRacine, 1., smoothstep( 0., .8, vD.x ) ), sh = ( e - .5 ) * .14;
 float c1 = sn * sv - ( tl + .07 + sh ) * ( tv + .07 + sh ), c2 = sn * sv - ( tl - .13 + sh ) * ( tv - .13 + sh ); vec3 sp = vec3( .055 ) * pow( clamp( c1, 0., 1. ), 90. ) + c * .9 * pow( clamp( c2, 0., 1. ), 22. ), Q = normalize( V - T * tv );
 vec3 o = sl * s * ( c * sn * w * .62 + sp * uBrille * smoothstep( -.2, .35, dot( N, L ) ) ) + ao * ( c * ciel( N ) * .9 + reflet( normalize( reflect( -V, normalize( mix( Q, N, .55 ) ) ) ), .55 ) * .035 * uBrille * ( .3 + c * 4. ) );
 gl_FragColor = vec4( ton( o ), 1. ); }`,
};
