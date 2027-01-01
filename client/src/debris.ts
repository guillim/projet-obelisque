// Débris des chocs entre voitures (T67) : éclats de verre et de plastique, lambeaux de tôle, baguette de pare-chocs, enjoliveur qui
// roule, panneau qui s'envole. Deux maillages à réserve fixe (éclats : un triangle chacun, sans instances, car le rendu logiciel
// des tests facture chaque instance : l'état de naissance est écrit pour ses trois sommets ; pièces : instanciées, sept formes
// dans une géométrie, chaque instance n'en garde qu'une), un seul programme, deux appels de dessin au plus et aucun au repos. Comme
// explosion.ts, tout le mouvement (bonds amortis, roulement, chute en feuille morte, repos au sol) est calculé dans le vertex
// shader à partir de l'état de naissance : le processeur n'écrit qu'à la naissance. Opaque, sans ombre ni lumière ajoutée.
// Local à chaque téléphone. Un débris ne se pose jamais dans un obstacle fixe ni hors de la place, et son trajet, vu de dessus, ne
// traverse ni décor fixe, ni voiture à l'arrêt, ni personne debout au moment du choc : sinon son élan est réduit à la naissance
// (la hauteur n'est pas comptée : il s'arrête aussi devant un obstacle bas qu'il aurait pu survoler).
// Une épave perd une roue entière (`roue`, B140), que la flotte cache alors sur elle ; pour le reste, on ne lance que ce qu'une voiture
// peut perdre sans que cela se voie sur elle.
import * as THREE from 'three';
import { PENTE_GLSL, PENTE_U } from './decor/pente';
import { dansAire } from '@shared/zones';
import { groundSmooth, halfX, halfY, revSolides, STATICS, type StaticShape } from '@shared/world';
import { collideStatics, crosses, makeWalker } from '@shared/walker';
import { OMBRE_JOUR, SH } from './soleil';
import { OMBRE_U } from './decor/sol-texture';
import { WORLD } from '@shared/world';
import { hypot } from '@shared/maths';
import { teinteProfonde } from './cars-vernis';

const N_ECLATS = 848, N_GROS = 36, PAS = 17;   // flottants par débris : départ (3), vitesse (3), naissance / durée / taille / graine (4), forme / mouvement / sol / temps ou brillant (4), couleur (3)
const G = 9.8, REB = 0.35, FROT = 0.55, GLISSE = 5;   // bonds : restitution, frottement à chaque contact, arrêt du glissement (1/s)
const K_AIR = 1.6, V_CHUTE = 2.6;                       // feuille morte : freinage de l'air (1/s), vitesse de chute (m/s)
export const ROUE_M = 8;
const K_ROULE = 0.55, V_BASCULE = 0.45, R_ROUE = 0.2;   // enjoliveur : ralentissement (1/s), vitesse où il se couche (m/s), rayon (m)
const BONDS = 0, FEUILLE = 1, ROULE = 2;
// B141 : un débris posé, poussé par une personne ou une voiture, glisse : modes 3 (à plat), 4 (retourné), 5 (roue couchée).
// Il repart de sa pose exacte : aPos = sa place, aPos.y = son tour sur lui-même (roue), aVel = (vitesse, lacet de départ, vitesse).
const POUSSE = 3, K_POUSSE = 6, VIRE = 3, REPOS_S = 1.2;
const PAR_PAS = 8;                                      // débris poussés ou essayés par pas, toutes personnes et voitures confondues
const ENJOLIVEUR = 0, BAGUETTE = 1, PANNEAU = 2, LAMBEAU = 3, RETRO = 4, GOMME = 5, ROUE = 6;
const FONDU = 1.5;                                      // s : disparition en fin de vie
// Places gardées libres pour les deux prochains chocs (le plus gros jet : 200 éclats, 6 pièces). Une place en vie n'est jamais réécrite,
// ce qui ferait disparaître d'un coup un débris posé : après chaque jet, les plus anciens débris qui occupent les places
// suivantes sont congédiés en fondu (1,5 à 2,4 s) ; un débris qui ne trouve pas de place libre n'est pas lancé.
const GARDE_E = 400, GARDE_G = 12;

export interface Debris {
  /** Débris d'un choc en (x, y), de normale (nx, ny), à la vitesse de rapprochement v ; (ux, uy) : vitesse moyenne des deux
   *  voitures, qui emporte les débris ; niveau : 1 léger, 2 moyen, 3 épave ; teintes : couleurs des deux voitures. */
  jet(x: number, y: number, nx: number, ny: number, ux: number, uy: number, v: number, niveau: number, teintes: readonly number[], now: number): void;
  /** Une roue entière de rayon r (m) quitte une épave en (x, y), vers (nx, ny) : elle roule (`ROUE_M` mètres au plus), ralentit et se
   *  couche (B140). Faux si la réserve n'a plus de place : la roue n'est pas partie. */
  roue(x: number, y: number, nx: number, ny: number, ux: number, uy: number, r: number, now: number): boolean;
  /** Une vitre qui éclate en (x, y), à la hauteur z au-dessus du sol : gerbe de petits cubes de verre vers (nx, ny), et une pluie qui
   *  tombe au pied de la voiture ; l : largeur de la vitre (m) ; (ux, uy) : vitesse de la voiture. */
  verre(x: number, y: number, z: number, nx: number, ny: number, l: number, ux: number, uy: number, n: number, now: number): void;
  /** Coup sur la tôle : écailles de peinture et bouts de plastique. */
  ecailles(x: number, y: number, z: number, nx: number, ny: number, ux: number, uy: number, teinte: number, n: number, now: number): void;
  /** Rétroviseur arraché, qui rebondit au sol. */
  retro(x: number, y: number, z: number, nx: number, ny: number, ux: number, uy: number, teinte: number, now: number): void;
  /** Pneu qui éclate : lanières et miettes de gomme. */
  pneu(x: number, y: number, nx: number, ny: number, ux: number, uy: number, now: number): void;
  update(now: number): void;
  /** Quelque chose qui bouge (vitesse (ux, uy)) passe sur les débris posés : un disque de rayon r, étiré de ±e le long du cap h.
   *  Ceux qu'il couvre sont écartés, jamais dans le décor ni à travers lui ; au plus `PAR_PAS` entre deux appels de `nouveauPas`. */
  pousse(x: number, y: number, h: number, e: number, r: number, ux: number, uy: number, now: number): void;
  /** À chaque pas : remet le compte à zéro et relève où sont les débris ; faux s'il n'y en a aucun (rien à pousser). */
  nouveauPas(now: number): boolean;
  /** Branche ce qui, à chaque jet, donne les voitures à l'arrêt et les personnes debout. */
  obstacles(f: Corps): void;
  /** Pour les tests : débris en vie, maillages dessinés, points de repos des débris en vie [x, y, secondes qu'il leur reste] ;
   *  débris non lancés faute de place libre, débris congédiés avant leur terme pour faire de la place ; durée du fondu (s). */
  stats(now: number): { eclats: number; gros: number; dessine: number; repos: [number, number, number][]; refuses: number; congedies: number; fondu: number };
}

/** Ce qui arrête un débris en plus du décor fixe : rempli à chaque jet par le jeu (voitures à l'arrêt, personnes debout). */
export type Corps = (ajoute: (x: number, y: number, r: number) => void) => void;
const MAX_CORPS = 128, corps = new Float32Array(MAX_CORPS * 3);
let nCorps = 0;

// Décor fixe à portée du choc (relevé une fois par jet), avec ses demi-encombrements : le trajet de chaque débris n'est confronté qu'à lui.
const PORTEE = 45;                                    // m : un débris va moins loin (au-delà, tout le décor est relu)
const pres: StaticShape[] = [];
let presX = 1e9, presY = 1e9, presN = -1;
const demiX = (s: StaticShape) => (s.kind === 'circle' ? s.r : halfX(s)), demiY = (s: StaticShape) => (s.kind === 'circle' ? s.r : halfY(s));
function releverDecor(x: number, y: number): void {
  if (x === presX && y === presY && presN === revSolides()) return;
  presX = x; presY = y; presN = revSolides(); pres.length = 0;
  for (let i = 0; i < STATICS.length; i++) { const s = STATICS[i]; if (Math.abs(s.x - x) < PORTEE + demiX(s) && Math.abs(s.y - y) < PORTEE + demiY(s)) pres.push(s); }
}
// un seul cercle, réécrit pour chaque corps éprouvé
const rond: Extract<StaticShape, { kind: 'circle' }> = { kind: 'circle', x: 0, y: 0, r: 0, tag: '' };

/** Vrai si un débris parti de (x0, y0) peut aller en ligne droite jusqu'en (x1, y1) : dans la place, sans rien traverser. */
function voieLibre(x0: number, y0: number, x1: number, y1: number): boolean {
  if (!dansAire(x1, y1, 0.3)) return false;
  const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, ex = Math.abs(x1 - x0) / 2, ey = Math.abs(y1 - y0) / 2;
  const liste = Math.abs(x1 - presX) < PORTEE && Math.abs(y1 - presY) < PORTEE && Math.abs(x0 - presX) < PORTEE && Math.abs(y0 - presY) < PORTEE ? pres : STATICS;
  for (let i = 0; i < liste.length; i++) {
    const s = liste[i];
    // rejet rapide par les encombrements
    if (Math.abs(s.x - mx) > ex + demiX(s) || Math.abs(s.y - my) > ey + demiY(s)) continue;
    if (crosses(s, x0, y0, x1, y1)) return false;
  }
  for (let i = 0; i < nCorps * 3; i += 3) {
    const r = corps[i + 2];
    if (Math.abs(corps[i] - mx) > ex + r || Math.abs(corps[i + 1] - my) > ey + r) continue;
    rond.x = corps[i]; rond.y = corps[i + 1]; rond.r = r;
    if (crosses(rond, x0, y0, x1, y1)) return false;
  }
  return true;
}
const depart = makeWalker(0, 0, 0);

// Éclairage d'un débris (T185, B141) : ambiance, soleil direct, teinte de l'ambiance à l'ombre (celle de l'ombre du sol, `OMBRE_JOUR`,
// ramenée à son vert). `eclairage` est la même formule que le shader, pour les essais : ns = |normale · soleil|, sol = part de soleil.
export const AMBIANT = 0.34, DIRECT = 0.86, FROID = [OMBRE_JOUR[0] / OMBRE_JOUR[1], 1, OMBRE_JOUR[2] / OMBRE_JOUR[1]].map(v => +v.toFixed(3));
export const eclairage = (ns: number, sol: number): number[] => FROID.map(f => AMBIANT * (f + (1 - f) * sol) + DIRECT * ns * sol);
export function buildDebris(scene: THREE.Scene): Debris {
  const el = Math.hypot(SH.dx, SH.dy), soleil = [-SH.dx / el * 0.866, 0.5, SH.dy / el * 0.866];
  const uT = { value: 0 };
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...PENTE_U, uT, uOmbre: OMBRE_U, uOmbreK: { value: new THREE.Vector4(0.5 / WORLD.halfW, 0.5 / WORLD.halfH, SH.dx * SH.k, SH.dy * SH.k) } }, side: THREE.DoubleSide,
    vertexShader: `${PENTE_GLSL}uniform float uT; uniform sampler2D uOmbre; uniform vec4 uOmbreK;
attribute vec3 aPos; attribute vec3 aVel; attribute vec4 aVie; attribute vec4 aGenre; attribute vec3 aCoul;
attribute float aForme; attribute float aPeint; attribute vec3 aTeinte;
varying vec3 vCol; varying float vFond;
const float G = ${G.toFixed(1)}, REB = ${REB}, FROT = ${FROT}, GLISSE = ${GLISSE.toFixed(1)}, K_AIR = ${K_AIR}, V_CHUTE = ${V_CHUTE}, K_ROULE = ${K_ROULE}, K_POUSSE = ${K_POUSSE.toFixed(1)}, VIRE = ${VIRE.toFixed(1)};
const vec3 SOLEIL = vec3( ${soleil.map(v => v.toFixed(4)).join(', ')} );
mat3 rotX( float a ) { float c = cos( a ), s = sin( a ); return mat3( 1.0, 0.0, 0.0, 0.0, c, s, 0.0, - s, c ); }
mat3 rotY( float a ) { float c = cos( a ), s = sin( a ); return mat3( c, 0.0, - s, 0.0, 1.0, 0.0, s, 0.0, c ); }
mat3 rotZ( float a ) { float c = cos( a ), s = sin( a ); return mat3( c, s, 0.0, - s, c, 0.0, 0.0, 0.0, 1.0 ); }
void main() {
	float t = uT - aVie.x;
	if ( t < 0.0 || t >= aVie.y || abs( aForme - aGenre.x ) > 0.5 ) { gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 ); return; }
	float gr = aVie.w, h0 = max( aPos.y - aGenre.z, 0.0 ), brillant = 0.25;
	vec3 c = vec3( aPos.x, 0.0, aPos.z ); mat3 M;
	if ( aGenre.y < 0.5 ) {                                                       // bonds amortis, puis glissement et repos à plat
		float vl = sqrt( aVel.y * aVel.y + 2.0 * G * h0 ), d = ( aVel.y + vl ) / G, tt = t, ph; vec2 vh = aVel.xz;
		if ( tt < d ) { c.xz += vh * tt; c.y = h0 + aVel.y * tt - 0.5 * G * tt * tt; ph = tt / d; }
		else {
			c.xz += vh * d; tt -= d; vl *= REB; vh *= FROT; d = 2.0 * vl / G;
			if ( tt < d ) { c.xz += vh * tt; c.y = vl * tt - 0.5 * G * tt * tt; ph = 1.0 + tt / d; }
			else {
				c.xz += vh * d; tt -= d; vl *= REB; vh *= FROT; d = 2.0 * vl / G;
				if ( tt < d ) { c.xz += vh * tt; c.y = vl * tt - 0.5 * G * tt * tt; ph = 2.0 + tt / d; }
				else { c.xz += vh * d + vh * FROT * ( 1.0 - exp( - GLISSE * ( tt - d ) ) ) / GLISSE; ph = 3.0; }
			}
		}
		// un nombre entier de demi-tours par vol : à chaque contact, et au repos, la pièce est à plat
		float an = 3.14159 * ( floor( 1.5 + gr * 2.5 ) * min( ph, 1.0 ) + clamp( ph - 1.0, 0.0, 1.0 ) + clamp( ph - 2.0, 0.0, 1.0 ) );
		M = rotY( gr * 40.0 + 2.0 * ph ) * rotX( an ); brillant = aGenre.w;
	} else if ( aGenre.y < 1.5 ) {                                                // tôle qui s'envole, puis descend en feuille morte
		float T = aGenre.w, tt = min( t, T ), e = ( 1.0 - exp( - K_AIR * tt ) ) / K_AIR, om = 3.2 + gr * 1.6;
		float w = smoothstep( 0.3, 1.2, tt ) * ( 1.0 - smoothstep( T - 0.5, T, tt ) );
		vec2 dir = normalize( aVel.xz + vec2( 1e-4 ) );
		c.xz += aVel.xz * e + vec2( - dir.y, dir.x ) * 0.55 * sin( om * tt ) * w;
		c.y = max( h0 + ( aVel.y + V_CHUTE ) * e - V_CHUTE * tt, 0.0 );
		M = rotY( gr * 40.0 + 1.5 * e ) * rotX( 6.28318 * floor( 1.5 + gr ) * smoothstep( 0.0, 0.5 * T, tt ) + 0.9 * cos( om * tt ) * w );
	} else if ( aGenre.y > 2.5 ) {                                                // poussé : glisse depuis sa pose de repos, en tournant un peu
		float u = 1.0 - exp( - K_POUSSE * t ), an = aGenre.y > 3.5 && aGenre.y < 4.5 ? 3.14159 : 0.0;
		c.xz += aVel.xz * u / K_POUSSE;
		M = rotY( aVel.y + ( gr - 0.5 ) * VIRE * u );
		M *= aGenre.y > 4.5 ? rotX( - 1.5708 ) * rotZ( aPos.y ) : rotX( an );
		if ( aGenre.y < 4.5 ) brillant = aGenre.w;
	} else {                                                                      // enjoliveur : roule sur un arc, ralentit, puis se couche
		float T = aGenre.w, s = length( aVel.xz ) * ( 1.0 - exp( - K_ROULE * t ) ) / K_ROULE, cb = ( gr - 0.5 ) * 0.16;
		cb = abs( cb ) < 0.01 ? 0.01 : cb;
		float a0 = atan( aVel.z, aVel.x ), r = ${R_ROUE} * aVie.z, b = clamp( ( t - T ) / 0.7, 0.0, 1.0 ); b *= b * 1.5708;
		c.xz += mat2( cos( a0 ), sin( a0 ), - sin( a0 ), cos( a0 ) ) * ( vec2( sin( cb * s ), 1.0 - cos( cb * s ) ) / cb );
		c.y = r * cos( b ) + 0.3 * exp( - 3.0 * t ) * abs( sin( 7.0 * t ) );
		M = rotY( - a0 - cb * s ) * rotX( - b ) * rotZ( - s / r );
	}
	vec3 P = c + vec3( 0.0, aGenre.z, 0.0 ) + M * ( position * aVie.z ), n = normalize( M * normal );
	vec3 vue = normalize( cameraPosition - P ), ns = normalize( n + vec3( fract( gr * 13.7 ) - 0.5, 0.0, fract( gr * 71.3 ) - 0.5 ) * 0.8 );
	ns *= sign( dot( ns, vue ) );
	float eclat = pow( max( dot( reflect( - SOLEIL, ns ), vue ), 0.0 ), 24.0 ) * brillant;
	// T185 (B141) : part de soleil au sol sous le débris, lue une fois par sommet dans la couche d'ombre cuite que lisent déjà les
	// personnes (au point où le même rayon touche le sol) : à l'ombre il ne garde que l'ambiance, refroidie, et perd son éclat
	// Hors de la place la couche n'existe pas (la lecture rendrait son dernier texel, étiré à l'infini) : plein soleil.
	float hs = max( P.y, 0.0 ), ou = 0.5 + ( P.x + uOmbreK.z * hs ) * uOmbreK.x, ov = 0.5 - ( uOmbreK.w * hs - P.z ) * uOmbreK.y;
	float sol = 1.0 - texture2D( uOmbre, vec2( ou, ov ) ).r * step( abs( ou - 0.5 ), 0.5 ) * step( abs( ov - 0.5 ), 0.5 );
	vCol = mix( aTeinte, aCoul, aPeint ) * ( ${AMBIANT} * mix( vec3( ${FROID.map(v => v.toFixed(3)).join(', ')} ), vec3( 1.0 ), sol ) + ${DIRECT} * abs( dot( n, SOLEIL ) ) * sol ) + vec3( 1.4, 1.35, 1.2 ) * eclat * sol;
	vFond = ( aVie.y - t ) / ${FONDU.toFixed(1)};
	gl_Position = projectionMatrix * ( viewMatrix * vec4( P, 1.0 ) + vec4( PENTE_VUE( P.xz ), 0.0 ) );
}`,
    fragmentShader: `varying vec3 vCol; varying float vFond;
void main() {
	if ( vFond < 1.0 && fract( dot( floor( gl_FragCoord.xy ), vec2( 0.7548777, 0.5698403 ) ) ) >= vFond ) discard;   // fin de vie : fondu tramé
	gl_FragColor = vec4( vCol, 1.0 );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,
  });

  // Géométries, facettes plates. Pièces : l'attribut aForme dit à quelle forme appartient chaque sommet.
  const geometrie = (tris: number[][], n: number, instances: boolean) => {
    // tris : par triangle, 9 coordonnées, forme, teinte (gris), peint (1 : prend la couleur de la voiture)
    const pos: number[] = [], nor: number[] = [], forme: number[] = [], peint: number[] = [], teinte: number[] = [];
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    for (const t of tris) {
      a.set(t[0], t[1], t[2]); b.set(t[3], t[4], t[5]); c.set(t[6], t[7], t[8]); b.sub(a); c.sub(a); b.cross(c).normalize();
      for (let k = 0; k < 3; k++) { pos.push(t[k * 3], t[k * 3 + 1], t[k * 3 + 2]); nor.push(b.x, b.y, b.z); forme.push(t[9]); teinte.push(t[10], t[10], t[10] * 1.04); peint.push(t[11]); }
    }
    // sans instances : la forme est répétée pour chaque débris, et l'état de chacun écrit une fois par sommet
    const copies = instances ? 1 : pos.length / 3, fois = (a: number[]) => { const o = new Float32Array(a.length * (instances ? 1 : n)); for (let i = 0; i < o.length; i += a.length) o.set(a, i); return o; };
    const data = new Float32Array(n * copies * PAS).fill(-1e6), buf = instances ? new THREE.InstancedInterleavedBuffer(data, PAS) : new THREE.InterleavedBuffer(data, PAS); buf.setUsage(THREE.DynamicDrawUsage);
    const g = instances ? new THREE.InstancedBufferGeometry() : new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(fois(pos), 3)); g.setAttribute('normal', new THREE.BufferAttribute(fois(nor), 3));
    g.setAttribute('aForme', new THREE.BufferAttribute(fois(forme), 1)); g.setAttribute('aPeint', new THREE.BufferAttribute(fois(peint), 1)); g.setAttribute('aTeinte', new THREE.BufferAttribute(fois(teinte), 3));
    g.setAttribute('aPos', new THREE.InterleavedBufferAttribute(buf, 3, 0)); g.setAttribute('aVel', new THREE.InterleavedBufferAttribute(buf, 3, 3));
    g.setAttribute('aVie', new THREE.InterleavedBufferAttribute(buf, 4, 6)); g.setAttribute('aGenre', new THREE.InterleavedBufferAttribute(buf, 4, 10)); g.setAttribute('aCoul', new THREE.InterleavedBufferAttribute(buf, 3, 14));
    // seules les places déjà servies sont dessinées : le vertex shader ne parcourt pas une réserve vide
    const servies = (k: number) => { if (g instanceof THREE.InstancedBufferGeometry) g.instanceCount = k; else g.setDrawRange(0, k * copies); };
    servies(0);
    return { data, buf, g, copies, servies };
  };
  const pieces: number[][] = [];
  // enjoliveur : disque dans le plan XY, rayons clairs et sombres pour que sa rotation se lise
  for (let k = 0; k < 8; k++) {
    const a0 = k / 8 * 6.2832, a1 = (k + 1) / 8 * 6.2832, x0 = Math.cos(a0) * R_ROUE, y0 = Math.sin(a0) * R_ROUE, x1 = Math.cos(a1) * R_ROUE, y1 = Math.sin(a1) * R_ROUE, e = 0.015;
    pieces.push([0, 0, e * 1.6, x0, y0, e, x1, y1, e, ENJOLIVEUR, k % 2 ? 0.52 : 0.16, 0]);   // une seule face, vue des deux côtés
    pieces.push([x0, y0, e, x0, y0, -e, x1, y1, e, ENJOLIVEUR, 0.3, 0], [x1, y1, e, x0, y0, -e, x1, y1, -e, ENJOLIVEUR, 0.3, 0]);
  }
  // roue entière perdue par une épave (B140) : pneu sombre, flasque de jante à rayons clairs et sombres ; construite au rayon de
  // l'enjoliveur (mise à l'échelle à la naissance), épaisseur en z positif : couchée, elle repose sur le sol
  for (let k = 0; k < 12; k++) {
    const a0 = k / 12 * 6.2832, a1 = (k + 1) / 12 * 6.2832, x0 = Math.cos(a0) * R_ROUE, y0 = Math.sin(a0) * R_ROUE, x1 = Math.cos(a1) * R_ROUE, y1 = Math.sin(a1) * R_ROUE, L = 0.13, j = 0.66;
    for (const [z, zc, clair] of [[L - 0.004, L - 0.014, 0.46], [0.004, 0.014, 0.24]]) {
      const zp = z > 0.05 ? L - 0.02 : 0.02;
      pieces.push([0, 0, zc, x0 * j, y0 * j, z, x1 * j, y1 * j, z, ROUE, k % 3 ? clair : 0.14, 0]);
      pieces.push([x0 * j, y0 * j, z, x0, y0, zp, x1, y1, zp, ROUE, 0.07, 0], [x0 * j, y0 * j, z, x1, y1, zp, x1 * j, y1 * j, z, ROUE, 0.07, 0]);
    }
    pieces.push([x0, y0, L - 0.02, x0, y0, 0.02, x1, y1, L - 0.02, ROUE, k % 2 ? 0.075 : 0.055, 0], [x1, y1, L - 0.02, x0, y0, 0.02, x1, y1, 0.02, ROUE, k % 2 ? 0.075 : 0.055, 0]);
  }
  // baguette de pare-chocs : deux tronçons en léger angle, dessus et flancs seulement (posée, on n'en voit jamais le dessous)
  const boite = (x0: number, x1: number, z0: number, z1: number, hy: number, hz: number) => {
    const P = (x: number, z: number, sy: number, sz: number) => [x, sy * hy, z + sz * hz];
    const q = (a: number[], b: number[], c: number[], d: number[], peint: number) => pieces.push([...a, ...b, ...c, BAGUETTE, 0.04, peint], [...a, ...c, ...d, BAGUETTE, 0.04, peint]);
    q(P(x0, z0, 1, -1), P(x1, z1, 1, -1), P(x1, z1, 1, 1), P(x0, z0, 1, 1), 1);
    q(P(x0, z0, -1, -1), P(x1, z1, -1, -1), P(x1, z1, 1, -1), P(x0, z0, 1, -1), 1); q(P(x0, z0, -1, 1), P(x1, z1, -1, 1), P(x1, z1, 1, 1), P(x0, z0, 1, 1), 1);
  };
  boite(-0.55, 0, 0.05, -0.03, 0.045, 0.07); boite(0, 0.5, -0.03, 0.1, 0.045, 0.07);
  // panneau de tôle plié en deux pans ; lambeau irrégulier
  pieces.push([-0.36, 0, -0.26, 0.02, 0, -0.24, 0, 0, 0.25, PANNEAU, 0.3, 1], [-0.36, 0, -0.26, 0, 0, 0.25, -0.33, 0, 0.22, PANNEAU, 0.3, 1],
    [0.02, 0, -0.24, 0.36, 0.07, -0.2, 0.34, 0.08, 0.24, PANNEAU, 0.3, 1], [0.02, 0, -0.24, 0.34, 0.08, 0.24, 0, 0, 0.25, PANNEAU, 0.3, 1]);
  pieces.push([-0.16, 0, -0.1, 0.14, 0, -0.12, 0.18, 0.03, 0.06, LAMBEAU, 0.3, 1], [-0.16, 0, -0.1, 0.18, 0.03, 0.06, -0.05, 0.02, 0.11, LAMBEAU, 0.3, 1], [-0.16, 0, -0.1, -0.05, 0.02, 0.11, -0.2, 0, 0.02, LAMBEAU, 0.3, 1]);
  // rétroviseur : coque peinte à facettes, glace sombre d'un côté, moignon de pied
  { const a = [-0.05, 0, -0.1], b = [-0.05, 0, 0.1], c = [-0.045, 0.1, 0.085], d = [-0.045, 0.1, -0.085], f = [0.075, 0.05, 0.05], g = [0.075, 0.05, -0.05];
    const t = (p: number[], q: number[], r: number[], gris: number, peint: number) => pieces.push([...p, ...q, ...r, RETRO, gris, peint]);
    t(a, b, c, 0.1, 0); t(a, c, d, 0.1, 0); t(b, f, c, 0.3, 1); t(a, d, g, 0.3, 1); t(d, c, f, 0.3, 1); t(d, f, g, 0.3, 1); t(a, g, b, 0.3, 1); t(b, g, f, 0.3, 1);
    t([0, 0.02, -0.07], [0.03, 0.05, -0.17], [-0.02, 0.05, -0.16], 0.03, 0); }
  // lanière de gomme enroulée sur elle-même
  for (let k = 0; k < 4; k++) { const P = (i: number, z: number) => [-0.2 + 0.1 * i, 0.012 + 0.03 * (i - 2) ** 2 * (i > 2 ? 1 : 0.55), z + 0.012 * i]; const a = P(k, -0.05), b = P(k + 1, -0.045), c = P(k + 1, 0.05), d = P(k, 0.045);
    pieces.push([...a, ...b, ...c, GOMME, 0.022, 0], [...a, ...c, ...d, GOMME, 0.03, 0]); }
  const E = geometrie([[-0.5, 0, -0.35, 0.55, 0, -0.2, 0.05, 0, 0.5, 0, 1, 1]], N_ECLATS, false), Gr = geometrie(pieces, N_GROS, true);
  const mE = new THREE.Mesh(E.g, mat), mG = new THREE.Mesh(Gr.g, mat);
  mE.name = 'debris-eclats'; mG.name = 'debris-pieces';
  for (const m of [mE, mG]) { m.frustumCulled = false; m.visible = false; scene.add(m); }

  const lots = [{ ...E, n: N_ECLATS, garde: GARDE_E, pn: 0, tour: 0, fin: -1, sale: false, bas: Infinity, haut: 0, plage: { start: 0, count: 0 }, mesh: mE, repos: new Float32Array(N_ECLATS * 2) }, { ...Gr, n: N_GROS, garde: GARDE_G, pn: 0, tour: 0, fin: -1, sale: false, bas: Infinity, haut: 0, plage: { start: 0, count: 0 }, mesh: mG, repos: new Float32Array(N_GROS * 2) }];
  let epoch = NaN, refuses = 0, congedies = 0;
  const sec = (now: number) => { if (epoch !== epoch) epoch = now; return (now - epoch) / 1000; };
  const R = Math.random, col = new THREE.Color();
  /** Point de repos [x, y] d'un débris lancé de (x, y, z) à la vitesse (vx, vy, vz), le sol étant à la hauteur `sol` ; T : temps propre au mouvement. */
  const repos = (mode: number, gr: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, sol: number, o: { x: number; y: number; T: number }) => {
    const h0 = Math.max(z - sol, 0); o.T = 0;
    if (mode === BONDS) {
      const vl = Math.sqrt(vz * vz + 2 * G * h0), f = (vz + vl) / G + FROT * 2 * vl * REB / G + FROT * FROT * 2 * vl * REB * REB / G + FROT ** 3 / GLISSE;
      o.x = x + vx * f; o.y = y + vy * f;
    } else if (mode === FEUILLE) {
      const h = (t: number) => h0 + (vz + V_CHUTE) * (1 - Math.exp(-K_AIR * t)) / K_AIR - V_CHUTE * t;
      let a = 0, b = 0.5; while (h(b) > 0 && b < 60) b *= 2;
      for (let i = 0; i < 30; i++) { const m = (a + b) / 2; if (h(m) > 0) a = m; else b = m; }
      const e = (1 - Math.exp(-K_AIR * b)) / K_AIR; o.T = b; o.x = x + vx * e; o.y = y + vy * e;
    } else {
      const v0 = Math.hypot(vx, vy), s = v0 / K_ROULE, c0 = (gr - 0.5) * 0.16, cb = Math.abs(c0) < 0.01 ? 0.01 : c0, a0 = Math.atan2(-vy, vx), lx = Math.sin(cb * s) / cb, lz = (1 - Math.cos(cb * s)) / cb;
      o.T = Math.log(Math.max(v0, V_BASCULE * 1.01) / V_BASCULE) / K_ROULE; o.x = x + Math.cos(a0) * lx - Math.sin(a0) * lz; o.y = y - (Math.sin(a0) * lx + Math.cos(a0) * lz);
    }
    return o;
  };
  const rp = { x: 0, y: 0, T: 0 }, pas = { x: 0, y: 0 };
  let autour: Corps | null = null;
  // Au début de chaque jet : ce qui se tient là ; ce qui couvre le point du choc (les voitures qui se touchent) ne compte pas.
  let ox = 0, oy = 0, essais = 0, bx0 = 0, by0 = 0, bx1 = 0, by1 = 0;
  const ajoute = (cx: number, cy: number, r: number) => {
    if (nCorps >= MAX_CORPS || (cx - ox) ** 2 + (cy - oy) ** 2 <= (r + 0.1) ** 2) return;
    corps[nCorps * 3] = cx; corps[nCorps * 3 + 1] = cy; corps[nCorps * 3 + 2] = r; nCorps++;
  };
  const releve = (x: number, y: number) => { releverDecor(x, y); nCorps = 0; ox = x; oy = y; autour?.(ajoute); };
  // Pose d'un débris à la date t, relue dans son état de naissance par les formules du shader : sa place (x, y), son lacet a, son
  // tour sur lui-même c, son mode de glissade et son reflet ; faux tant qu'il vole ou roule.
  const pose = { x: 0, y: 0, a: 0, c: 0, mode: 0, brillant: 0 };
  const posee = (d: Float32Array, o: number, t: number): boolean => {
    const dt = t - d[o + 6], gr = d[o + 9], mode = d[o + 11], vx = d[o + 3], vz = d[o + 5];
    pose.c = 0; pose.brillant = 0.25;
    if (mode >= POUSSE) {
      const u = 1 - Math.exp(-K_POUSSE * dt);
      pose.x = d[o] + vx * u / K_POUSSE; pose.y = -(d[o + 2] + vz * u / K_POUSSE); pose.a = d[o + 4] + (gr - 0.5) * VIRE * u; pose.c = d[o + 1]; pose.mode = mode; pose.brillant = d[o + 13];
    } else if (mode === BONDS) {
      const vy = d[o + 4], vl = Math.sqrt(vy * vy + 2 * G * Math.max(d[o + 1] - d[o + 12], 0)), t1 = (vy + vl) / G, t2 = 2 * vl * REB / G, t3 = t2 * REB, vol = t1 + t2 + t3;
      if (dt < vol + REPOS_S) return false;
      const f = t1 + FROT * t2 + FROT * FROT * t3 + FROT ** 3 * (1 - Math.exp(-GLISSE * (dt - vol))) / GLISSE;
      pose.x = d[o] + vx * f; pose.y = -(d[o + 2] + vz * f); pose.a = gr * 40 + 6; pose.mode = POUSSE + (Math.floor(1.5 + gr * 2.5) % 2); pose.brillant = d[o + 13];
    } else if (mode === FEUILLE) {
      if (dt < d[o + 13]) return false;
      const e = (1 - Math.exp(-K_AIR * d[o + 13])) / K_AIR;
      pose.x = d[o] + vx * e; pose.y = -(d[o + 2] + vz * e); pose.a = gr * 40 + 1.5 * e; pose.mode = POUSSE;
    } else {
      if (dt < Math.max(d[o + 13] + 0.7, 2)) return false;
      const s = hypot(vx, vz) * (1 - Math.exp(-K_ROULE * dt)) / K_ROULE, c0 = (gr - 0.5) * 0.16, cb = Math.abs(c0) < 0.01 ? 0.01 : c0, a0 = Math.atan2(vz, vx), lx = Math.sin(cb * s) / cb, lz = (1 - Math.cos(cb * s)) / cb;
      pose.x = d[o] + Math.cos(a0) * lx - Math.sin(a0) * lz; pose.y = -(d[o + 2] + Math.sin(a0) * lx + Math.cos(a0) * lz);
      pose.a = -a0 - cb * s; pose.c = -s / (R_ROUE * d[o + 8]); pose.mode = POUSSE + 2;
    }
    return true;
  };
  /** Le trajet au sol d'un débris jusqu'à son repos rp (l'enjoliveur décrit un arc : suivi en six cordes). */
  const trajetLibre = (mode: number, gr: number, x: number, y: number, vx: number, vy: number) => {
    if (mode !== ROULE) return voieLibre(x, y, rp.x, rp.y);
    const a0 = Math.atan2(-vy, vx), c0 = (gr - 0.5) * 0.16, cb = Math.abs(c0) < 0.01 ? 0.01 : c0, s = Math.hypot(vx, vy) / K_ROULE;
    let px = x, py = y;
    for (let k = 1; k <= 6; k++) {
      const lx = Math.sin(cb * s * k / 6) / cb, lz = (1 - Math.cos(cb * s * k / 6)) / cb;
      pas.x = x + Math.cos(a0) * lx - Math.sin(a0) * lz; pas.y = y - (Math.sin(a0) * lx + Math.cos(a0) * lz);
      if (!voieLibre(px, py, pas.x, pas.y)) return false;
      px = pas.x; py = pas.y;
    }
    return true;
  };
  /** Naissance d'un débris. levee : hauteur de repos au-dessus du sol ; brillant : reflet du soleil (bonds seulement). */
  const emet = (lot: typeof lots[number], now: number, forme: number, mode: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, taille: number, r: number, g: number, b: number, levee: number, brillant: number) => {
    const gr = R(), t = sec(now), vie = 22 + R() * 8;
    // un point de choc pris dans un obstacle fixe (voiture contre un mur) est d'abord ramené dehors, du côté le plus proche
    if (!voieLibre(x, y, x, y)) { depart.x = x; depart.y = y; collideStatics(depart); x = depart.x; y = depart.y; }
    const z0 = groundSmooth(x, y) + z;
    // jamais à travers ni dans un obstacle : l'élan est réduit jusqu'à tomber avant ; en dernier recours, sur place
    let sol = groundSmooth(x, y);
    for (let k = 0; ; k++) {
      repos(mode, gr, x, y, z0, vx, vy, vz, sol, rp); sol = groundSmooth(rp.x, rp.y); repos(mode, gr, x, y, z0, vx, vy, vz, sol, rp);
      if (k === 6 || trajetLibre(mode, gr, x, y, vx, vy)) break;
      const f = k === 5 ? 0 : 0.5; vx *= f; vy *= f;
    }
    const i = lot.pn % lot.n, d = lot.data, o0 = i * lot.copies * PAS;
    if (t < d[o0 + 6] + d[o0 + 7]) { refuses++; return; }   // place encore en vie : jamais réécrite
    lot.pn++; lot.servies(Math.min(lot.n, lot.pn));
    for (let k = 0, o = i * lot.copies * PAS; k < lot.copies; k++, o += PAS) {
    d[o] = x; d[o + 1] = z0; d[o + 2] = -y; d[o + 3] = vx; d[o + 4] = vz; d[o + 5] = -vy;
    d[o + 6] = t; d[o + 7] = vie; d[o + 8] = taille; d[o + 9] = gr; d[o + 10] = forme; d[o + 11] = mode; d[o + 12] = sol + levee; d[o + 13] = mode === BONDS ? brillant : rp.T;
    d[o + 14] = r; d[o + 15] = g; d[o + 16] = b;
    }
    lot.repos[i * 2] = rp.x; lot.repos[i * 2 + 1] = rp.y;
    if (t + vie > lot.fin) lot.fin = t + vie; lot.sale = true;
  };
  /** Après un jet : les débris encore en vie dans les places que prendra le prochain choc sont congédiés en fondu. */
  const place = (lot: typeof lots[number], now: number) => {
    const t = sec(now), d = lot.data;
    for (let k = 0; k < lot.garde; k++) {
      const o0 = ((lot.pn + k) % lot.n) * lot.copies * PAS, fin = t + FONDU * (1 + 0.6 * d[o0 + 9]);
      if (d[o0 + 6] + d[o0 + 7] <= fin) continue;
      for (let c = 0, o = o0; c < lot.copies; c++, o += PAS) d[o + 7] = fin - d[o + 6];
      congedies++; lot.sale = true;
    }
  };
  /** Le débris i du lot, posé et couvert, repart en glissant ; faux s'il n'a pas bougé. */
  const chasse = (lot: typeof lots[number], i: number, t: number, x: number, y: number, ch: number, sh: number, e: number, r: number, ux: number, uy: number): boolean => {
    const d = lot.data, o0 = i * lot.copies * PAS;
    // déjà en train de glisser vers un endroit découvert : on le laisse faire
    if (d[o0 + 11] >= POUSSE) { const rx = lot.repos[i * 2] - x, ry = lot.repos[i * 2 + 1] - y, k = Math.max(-e, Math.min(e, rx * ch + ry * sh)); if ((rx - ch * k) ** 2 + (ry - sh * k) ** 2 >= r * r) return false; }
    if (!posee(d, o0, t)) return false;
    // sa place par rapport à l'axe du corps qui pousse : il sort par le côté où il est, emporté un peu dans le sens de la marche
    const k = Math.max(-e, Math.min(e, (pose.x - x) * ch + (pose.y - y) * sh)), px = pose.x - x - ch * k, py = pose.y - y - sh * k, dist = hypot(px, py);
    if (dist >= r) return false;
    essais++;
    const gr = d[o0 + 9], v = hypot(ux, uy), cote = gr < 0.5 ? 1 : -1;
    const nx = dist > 0.02 ? px / dist : v > 0.01 ? -uy / v * cote : -sh * cote, ny = dist > 0.02 ? py / dist : v > 0.01 ? ux / v * cote : ch * cote;
    const sort = r - dist + 0.12 + Math.min(0.5, v * 0.04) * gr;
    // emporté dans le sens de la marche s'il est devant ; derrière, cela le ramènerait sous le corps
    const avec = nx * ux + ny * uy < 0 ? 0 : Math.min(0.7, v * 0.07);
    const sol = groundSmooth(pose.x, pose.y);
    releve(pose.x, pose.y);
    let dx = 0, dy = 0;
    // à travers rien : d'abord de côté et vers l'avant, puis de côté seulement, sinon à mi-chemin, sinon il reste là
    for (let essai = 0; ; essai++) {
      const q = essai < 2 ? 1 : 0.5, a = essai ? 0 : avec / Math.max(v, 1e-6);
      dx = nx * sort * q + ux * a; dy = ny * sort * q + uy * a;
      if (voieLibre(pose.x, pose.y, pose.x + dx, pose.y + dy) && Math.abs(groundSmooth(pose.x + dx, pose.y + dy) - sol) < 0.02) break;
      if (essai === 2) return false;
    }
    const fin = d[o0 + 6] + d[o0 + 7], debut = Math.min(t, uT.value);
    for (let c = 0, o = o0; c < lot.copies; c++, o += PAS) {
      d[o] = pose.x; d[o + 1] = pose.c; d[o + 2] = -pose.y; d[o + 3] = dx * K_POUSSE; d[o + 4] = pose.a; d[o + 5] = -dy * K_POUSSE;
      d[o + 6] = debut; d[o + 7] = fin - debut; d[o + 11] = pose.mode; d[o + 13] = pose.brillant;
    }
    lot.repos[i * 2] = pose.x + dx; lot.repos[i * 2 + 1] = pose.y + dy;
    lot.bas = Math.min(lot.bas, o0); lot.haut = Math.max(lot.haut, o0 + lot.copies * PAS);
    return true;
  };
  return {
    obstacles(f) { autour = f; },
    nouveauPas(now) {
      const t = sec(now); essais = 0; bx0 = by0 = Infinity; bx1 = by1 = -Infinity;
      if (t >= lots[0].fin && t >= lots[1].fin) return false;
      // le rectangle des débris en vie : une personne ou une voiture loin d'eux ne coûte qu'une comparaison
      for (let l = 0; l < 2; l++) {
        const lot = lots[l], n = Math.min(lot.n, lot.pn), d = lot.data;
        for (let i = 0, o = 0; i < n; i++, o += lot.copies * PAS) {
          if (t >= d[o + 6] + d[o + 7]) continue;
          const x = lot.repos[i * 2], y = lot.repos[i * 2 + 1];
          if (x < bx0) bx0 = x; if (x > bx1) bx1 = x; if (y < by0) by0 = y; if (y > by1) by1 = y;
        }
      }
      return bx1 >= bx0;
    },
    pousse(x, y, h, e, r, ux, uy, now) {
      const loin = e + r + 0.05;
      if (x < bx0 - loin || x > bx1 + loin || y < by0 - loin || y > by1 + loin) return;
      const t = sec(now), ch = Math.cos(h), sh = Math.sin(h), large = loin + 1;
      for (let l = 0; l < 2 && essais < PAR_PAS; l++) {
        const lot = lots[l]; if (t >= lot.fin) continue;
        const n = Math.min(lot.n, lot.pn), d = lot.data, de = lot.tour;
        // on reprend après le dernier essayé : huit débris coincés contre un mur ne privent pas les autres de leur tour
        for (let j = 0; j < n && essais < PAR_PAS; j++) {
          const i = (de + j) % n; lot.tour = i + 1;
          // d'abord sa place d'arrivée (un tableau court), puis seulement son état
          // (1 m de marge : une roue qui finit de rouler n'est pas encore à sa place d'arrivée)
          if (Math.abs(lot.repos[i * 2] - x) > large || Math.abs(lot.repos[i * 2 + 1] - y) > large) continue;
          const o = i * lot.copies * PAS; if (t >= d[o + 6] + d[o + 7]) continue;
          chasse(lot, i, t, x, y, ch, sh, e, r, ux, uy);
        }
      }
    },
    jet(x, y, nx, ny, ux, uy, v, niveau, teintes, now) {
      releve(x, y);
      const a = Math.max(0, Math.min(1, (v - 3) / 25)), tx = -ny, ty = nx, [le, lg] = lots;
      // éventail de part et d'autre du choc, le long de la tangente ; (ux, uy) emporte le tout
      const dir = (ouv: number, vit: number, o: { vx: number; vy: number }) => { const c = (R() < 0.5 ? -1 : 1) * Math.cos(ouv), s = Math.sin(ouv); o.vx = (tx * c + nx * s) * vit + ux * 0.5; o.vy = (ty * c + ny * s) * vit + uy * 0.5; return o; };
      const w = { vx: 0, vy: 0 }, peint = () => teinteProfonde(col.setHex(teintes[R() < 0.5 ? 0 : 1])).multiplyScalar(0.6);   // tôle froissée, salie : plus sombre que la caisse
      const nE = niveau === 1 ? 12 : niveau === 2 ? Math.round(40 + 70 * a) : 200;
      for (let i = 0; i < nE; i++) {
        dir((R() - 0.5) * 1.9, Math.min(7, v * (0.06 + 0.4 * R() * R())) + 0.4, w);
        const k = R(), j = (R() - 0.5) * 0.7, z = 0.25 + R() * 0.7, vz = 1.2 + R() * Math.min(6, 1.5 + 0.22 * v);
        if (k < 0.45) emet(le, now, 0, BONDS, x + tx * j, y + ty * j, z, w.vx, w.vy, vz, 0.04 + R() * 0.05, 0.72, 0.8, 0.78, 0.012, 1);        // verre
        else if (k < 0.85) emet(le, now, 0, BONDS, x + tx * j, y + ty * j, z, w.vx, w.vy, vz, 0.05 + R() * 0.08, 0.025, 0.025, 0.03, 0.012, 0.12);   // plastique sombre
        else { peint(); emet(le, now, 0, BONDS, x + tx * j, y + ty * j, z, w.vx, w.vy, vz, 0.04 + R() * 0.05, col.r, col.g, col.b, 0.012, 0.3); }      // écaille de peinture
      }
      if (niveau < 2) { place(le, now); return; }
      const nL = niveau === 3 ? 3 : a > 0.35 ? 2 : 1;
      for (let i = 0; i < nL; i++) { dir((R() - 0.5) * 1.6, 2 + R() * 3 + 0.1 * v, w); peint(); emet(lg, now, LAMBEAU, BONDS, x, y, 0.5 + R() * 0.4, w.vx, w.vy, 2.5 + R() * 3, 0.8 + R() * 0.6, col.r, col.g, col.b, 0.02, 0.3); }
      if (niveau === 3 || a > 0.15) { dir((R() - 0.5) * 1.2, 2 + R() * 2.5, w); peint(); emet(lg, now, BAGUETTE, BONDS, x, y, 0.45, w.vx, w.vy, 2 + R() * 2, 0.9 + R() * 0.3, col.r, col.g, col.b, 0.05, 0.2); }
      if (niveau === 3 || a > 0.25) { dir((R() - 0.5) * 1.0, Math.min(9, 3 + R() * 3 + 0.15 * v), w); emet(lg, now, ENJOLIVEUR, ROULE, x, y, 0, w.vx, w.vy, 0, 1, 0, 0, 0, 0.02, 0); }
      if (niveau === 3 || a > 0.6) { dir((R() - 0.5) * 1.4, 1.5 + R() * 2.5, w); peint(); emet(lg, now, PANNEAU, FEUILLE, x, y, 0.9, w.vx, w.vy, niveau === 3 ? 9 + R() * 2.5 : 6 + R() * 1.5, 0.7 + R() * 0.3, col.r, col.g, col.b, 0.02, 0); }
      place(le, now); place(lg, now);
    },
    verre(x, y, z, nx, ny, l, ux, uy, n, now) {
      releve(x, y);
      const [le] = lots, tx = -ny, ty = nx;
      for (let i = 0; i < n; i++) {
        // un tiers jaillit loin, le reste coule le long de la portière ; quelques éclats partent dans l'habitacle
        const j = (R() - 0.5) * l, loin = i % 3 === 0, v = loin ? 1.5 + R() * 3.5 : 0.2 + R() * 1.1, s = (R() - 0.5) * (loin ? 2.4 : 0.8);
        emet(le, now, 0, BONDS, x + tx * j, y + ty * j, z + (R() - 0.5) * 0.36, nx * v + tx * s + ux * 0.8, ny * v + ty * s + uy * 0.8, loin ? 0.6 + R() * 2.2 : R() * 0.7, 0.03 + R() * R() * 0.07, 0.7, 0.82, 0.8, 0.012, 1);
      }
      place(le, now);
    },
    ecailles(x, y, z, nx, ny, ux, uy, teinte, n, now) {
      releve(x, y);
      const [le] = lots;
      for (let i = 0; i < n; i++) {
        const v = 0.8 + R() * 2.6, s = (R() - 0.5) * 3, noir = i % 3 === 0; teinteProfonde(col.setHex(teinte)).multiplyScalar(0.75);
        emet(le, now, 0, BONDS, x + (R() - 0.5) * 0.2, y + (R() - 0.5) * 0.2, z + (R() - 0.5) * 0.15, nx * v - ny * s + ux * 0.7, ny * v + nx * s + uy * 0.7, 0.8 + R() * 2.4, 0.02 + R() * 0.045, noir ? 0.025 : col.r, noir ? 0.025 : col.g, noir ? 0.03 : col.b, 0.012, 0.3);
      }
      place(le, now);
    },
    retro(x, y, z, nx, ny, ux, uy, teinte, now) {
      releve(x, y);
      const [, lg] = lots, v = 2.2 + R() * 1.6, s = (R() - 0.5) * 2; teinteProfonde(col.setHex(teinte)).multiplyScalar(0.85);
      emet(lg, now, RETRO, BONDS, x, y, z, nx * v - ny * s + ux * 0.8, ny * v + nx * s + uy * 0.8, 1.6 + R(), 1.15, col.r, col.g, col.b, 0.01, 0.4); place(lg, now);
    },
    roue(x, y, nx, ny, ux, uy, r, now) {
      releve(x, y);
      // l'élan de la voiture compte, mais la roue ne roule jamais plus de ROUE_M mètres, ni à travers ce qui se tient là (comme tout débris)
      const [, lg] = lots, v = 3.2 + R() * 2.2, s = (R() - 0.5) * 1.6, avant = refuses;
      let vx = nx * v - ny * s + ux * 0.8, vy = ny * v + nx * s + uy * 0.8; const k = Math.min(1, ROUE_M * K_ROULE / Math.hypot(vx, vy)); vx *= k; vy *= k;
      emet(lg, now, ROUE, ROULE, x, y, 0, vx, vy, 0, r / R_ROUE, 0, 0, 0, 0, 0); place(lg, now); return refuses === avant;
    },
    pneu(x, y, nx, ny, ux, uy, now) {
      releve(x, y);
      const [le, lg] = lots;
      for (let i = 0; i < 3; i++) { const v = 1.5 + R() * 3, s = (R() - 0.5) * 5; emet(lg, now, GOMME, BONDS, x, y, 0.3, nx * v - ny * s + ux * 0.6, ny * v + nx * s + uy * 0.6, 1.5 + R() * 2.5, 0.8 + R() * 0.7, 0, 0, 0, 0.004, 0.15); }
      for (let i = 0; i < 16; i++) { const v = 0.8 + R() * 4, s = (R() - 0.5) * 6; emet(le, now, 0, BONDS, x, y, 0.25, nx * v - ny * s + ux * 0.6, ny * v + nx * s + uy * 0.6, 0.8 + R() * 3, 0.03 + R() * 0.07, 0.018, 0.018, 0.02, 0.012, 0.06); }
      place(le, now); place(lg, now);
    },
    update(now) {
      const t = sec(now);
      if (t < uT.value - 0.5) for (const l of lots) { for (let o = 7; o < l.data.length; o += PAS) { l.data[o] = 0; l.data[o - 1] = -1e6; } l.fin = -1; l.sale = true; }   // horloge revenue en arrière (tests) : tout disparaît
      uT.value = t;
      for (const l of lots) {
        l.mesh.visible = t < l.fin;
        const r = l.buf.updateRanges;
        if (l.sale) { r.length = 0; l.buf.needsUpdate = true; }
        else if (l.haut > l.bas) {
          // les poussées seules : l'envoi se limite aux places touchées (un seul objet, réutilisé)
          if (r.length) { l.haut = Math.max(l.haut, r[0].start + r[0].count); l.bas = Math.min(l.bas, r[0].start); }
          l.plage.start = l.bas; l.plage.count = l.haut - l.bas; r.length = 0; r.push(l.plage); l.buf.needsUpdate = true;
        }
        l.sale = false; l.bas = Infinity; l.haut = 0;
      }
    },
    stats(now) {
      const t = sec(now), n = [0, 0], out: [number, number, number][] = [];
      lots.forEach((l, k) => { for (let i = 0; i < l.n; i++) { const o = i * l.copies * PAS; if (t >= l.data[o + 6] - 1e-3 && t < l.data[o + 6] + l.data[o + 7]) { n[k]++; out.push([l.repos[i * 2], l.repos[i * 2 + 1], l.data[o + 6] + l.data[o + 7] - t]); } } });
      return { eclats: n[0], gros: n[1], dessine: lots.filter(l => l.mesh.visible).length, repos: out, refuses, congedies, fondu: FONDU };
    },
  };
}
