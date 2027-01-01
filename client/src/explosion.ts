// Rendu des chocs de voitures (T64, T66, T69) : étincelles et poussière du contact, fumée du moteur, boule de feu, épave qui brûle
// (flammes, braises, colonne de fumée) et lueur au sol, dans un seul maillage (un draw call tant qu'une particule vit, aucun au
// repos). Comme effects.ts, les particules vivent dans le vertex shader : le processeur n'écrit qu'à la naissance. Pas de lumière
// ajoutée : en changer le nombre ferait recompiler tous les programmes. Pas d'instances : quatre sommets par particule et un
// index qui ne porte que les particules en vie (le rendu logiciel des tests paie chaque instance, même éteinte).
import * as THREE from 'three';
import { PENTE_GLSL, PENTE_U } from './decor/pente';
import { groundAt, groundSmooth, KERB_H } from '@shared/world';
import { VENT_XZ } from './effects';
import { SH } from './soleil';
import { feuVivant, feuxImage, VACILLE_GLSL } from './personnages/feux';
import { hypot } from '@shared/maths';
import { LUM } from './personnages/materiaux';

// Trois lots dans le même tampon : volutes (boule de feu, fumée, poussière, lueur au sol), langues de feu, traits (étincelles et
// braises). Ordre de dessin (T244, B315) : les lueurs, puis volutes et langues ensemble de la plus lointaine à la plus proche, puis les
// traits. Les langues comptent AVANCE m plus près qu'elles ne sont : devant la fumée de leur propre foyer, derrière celle d'une épave
// plus proche. Seules les particules en vie sont dans l'index ; le tri part de l'ordre de l'image d'avant, presque toujours déjà bon.
const N_VOL = 320, N_FLAMME = 96, N_TRAIT = 224, N = N_VOL + N_FLAMME + N_TRAIT;
const AVANCE = 2.5;
// flottants par sommet : départ (3), vitesse (3), naissance / durée / taille / graine (4), genre, force, hauteur du sol (3)
const PAS = 13;
// FLAMME : langue de feu dressée ; FEU : volute de la boule, qui refroidit en fumée ; de 1 à 1,4, la fumée s'éclaircit (noire, grise, poussière)
/** Poussière d'un choc (T396) : voile bas et large, `plat` fois moins haut que large, qui s'ouvre de `ouvre[0]` à la somme des deux en parts de sa
 *  taille ; bord de densité `bord` (0,72 pour une fumée) ; `relief` : part de l'ombrage en volutes qui lui reste, le reste est plan, comme un nuage fin. */
export const VOILE = { plat: 0.5, ouvre: [0.45, 2.15], bord: 1.3, relief: 0.22 };
const FLAMME = -1, FEU = 0, FUMEE = 1, POUSSIERE = 1.4, ETINCELLE = 2, LUEUR = 3, LUEUR_FEU = 4;
// T224 (B315) : la lueur d'une épave au sol, un seul carré qui vit autant que ses flammes : côté (m), fondus d'entrée et de sortie (s)
const LUEUR_M = 10, LUEUR_FONDU = 0.5;
// En plein soleil un feu n'éclaire presque pas le sol : sa part de la force de nuit, et une teinte moins rouge, qui réchauffe l'ombre
// de la voiture sans la rendre rose
const LUEUR_JOUR = 0.14, LUEUR_NUIT_C = [1, 0.36, 0.07], LUEUR_JOUR_C = [0.8, 0.46, 0.1];
// m : hauteur où une lueur est dessinée, sur un sol plat et dès que son disque touche un trottoir (le dallage est à 10 cm, le granit à 12)
const LUEUR_H = 0.06, LUEUR_H_BORD = KERB_H + 0.02;
// s : durée pendant laquelle une volute de la boule est encore du feu (compteurs des tests ; le shader la refroidit par les bords) ; m/s : la
// chaleur la fait monter
const FEU_S = 0.75, MONTE_FEU = 3.2;
// m : en deçà de PRES de la caméra, une volute n'est pas dessinée du tout (le fragment shader la rendait déjà transparente)
const PRES = 0.8;
// m : de 35 à 50 m du joueur, une épave passe peu à peu à moitié moins de particules, sans braises
const LOIN_0 = 35, LOIN_1 = 50;
// T251 : fumée des épaves. Quand plusieurs brûlent, elles se partagent la fumée de PLAFOND colonnes : la surface transparente
// ne grandit plus avec leur nombre. FUMEE_EPAVE : naissances par seconde, durée (s) et taille (m) d'une bouffée, de [min, étendue].
/** Bouffées d'une explosion : moins nombreuses et plus grandes qu'avant T251 (9 de fumée de 2 à 3,1 m, 22 de feu de 2,5 à 4,2 m, 14 de poussière). */
// T1225 : la boule part de l'épave et l'accompagne ; blanche au cœur, elle se marbre de suie, noircit en FEU_S s et ses volutes deviennent le nuage noir
// qui monte et roule (elles pâlissaient sur place en une seconde). jets : gros éclats en feu, lancés loin, qui retombent en traînées.
export const BOOM = { fumee: 5, feu: 12, jets: 14 };
export const PLAFOND = 2.5, FUMEE_EPAVE = { cadence: 3.4, vie: [3.4, 1.4], taille: [1.8, 0.8] };
// La colonne se couche sous le vent en montant : part de vent en plus par seconde d'âge. Le bas d'une bouffée fond sur FOND × sa
// taille (entre FOND_MIN et FOND_MAX m) au-dessus de son plancher : le sol, ou le dessus de la voiture d'où elle sort.
const COUCHE = 0.22, FOND = 0.3, FOND_MIN = 0.25, FOND_MAX = 1.1;
// places que les épaves laissent libres dans les lots des volutes et des traits, pour qu'un choc ou une explosion ait toujours les siennes
const RESERVE_VOL = 70, RESERVE_TRAIT = 120;

// Foyers d'une épave, dans le repère de la voiture (x vers l'avant) : moteur [x, z], habitacle [x, demi-largeur, z], échelle des flammes
const FOYERS = [
  { moteur: [1.35, 0.8], cabine: [0.1, 0.78, 1.0], l: 1 },
  { moteur: [1.3, 0.8], cabine: [0.1, 0.74, 0.95], l: 1 },
  // monoplace : moteur derrière le pilote, baquet ouvert
  { moteur: [-1.1, 0.55], cabine: [0.15, 0.3, 0.55], l: 0.7 },
  // moto : moteur au milieu, selle derrière
  { moteur: [0.1, 0.5], cabine: [-0.35, 0.12, 0.75], l: 0.6 },
];

export interface Explosions {
  /** Contact tôle contre tôle en (x, y) : gerbe d'étincelles le long de la tangente et poussière au ras du sol, plus larges que les
   *  voitures. niveau : 1 choc léger, 2 choc moyen ou plus ; (nx, ny) : normale du contact. */
  contact(x: number, y: number, now: number, niveau: number, nx: number, ny: number): void;
  /** Fumée d'un moteur abîmé par un choc moyen : une bouffée sombre au capot et une vapeur claire, à appeler tant qu'il fume. */
  moteur(x: number, y: number, now: number): void;
  /** Explosion en (x, y) du jeu : éclair, boule de feu qui noircit en nuage, jets, anneau de poussière, étincelles, braises ; (ux, uy) : vitesse de l'épave, qu'elle suit. */
  boom(x: number, y: number, now: number, ux?: number, uy?: number): void;
  /** Bouffée grise isolée (épave remplacée). */
  smoke(x: number, y: number, now: number): void;
  /** À chaque image, pour une voiture abîmée (hs faux : filet de fumée au moteur) ou une épave (hs vrai : flammes au moteur et à
   *  l'habitacle, braises, colonne de fumée, lueur). cle : la voiture ; h : son cap ; d : sa distance au joueur. */
  epave(cle: number, x: number, y: number, h: number, modele: number, hs: boolean, d: number, now: number, braise?: boolean): void;
  /** Gerbe d'étincelles et bouffée claire en (x, y), à la hauteur z du sol, vers (nx, ny) : coup sur la tôle, verre pilé. n : étincelles ; poudre : bouffées. */
  gerbe(x: number, y: number, z: number, nx: number, ny: number, n: number, poudre: number, now: number): void;
  /** Pneu qui éclate en (x, y) : souffle de poussière au ras du sol. */
  creve(x: number, y: number, now: number): void;
  /** Jante qui racle le sol, voiture à la vitesse (ux, uy) : une étincelle traînante. */
  jante(x: number, y: number, ux: number, uy: number, now: number): void;
  /** La voiture cle ne fume plus (remplacée). */
  oublie(cle: number): void;
  /** Garde de performance : moitié moins de particules pour les épaves. */
  sobre(oui: boolean): void;
  update(now: number): void;
  /** Pour les tests : particules en vie ou à naître (naissance différée) par famille (feu : langues et volutes encore en feu ; boule : ces volutes seules ; fumée :
   *  fumée, poussière et volutes refroidies), maillage dessiné ou non, sommets dessinés, durée du calcul des textures (ms). */
  stats(now: number): { vivantes: number; feu: number; boule: number; fumee: number; etincelles: number; dessine: boolean; sommets: number; atlasMs: number };
}

// Textures calculées au chargement (quelques ms), graine fixe. bruit() : 64 × 64, se répète sans couture. volutes() : quatre bouffées
// de 128 px, masses rondes aux bords effilochés (T251) : normale d'un relief doux (r, v), creux (b, 0 au creux), densité (a).
const BN = 64;
let graine = 23; const rnd = () => (graine = (graine * 16807) % 2147483647) / 2147483647;
function bruit(): Uint8Array {
  const o = new Float32Array(BN * BN), l = (t: number) => t * t * (3 - 2 * t);
  for (let n = 4, amp = 0.5; n <= 32; n *= 2, amp /= 1.8) {
    const g = Array.from({ length: n * n }, rnd);
    for (let y = 0; y < BN; y++) for (let x = 0; x < BN; x++) {
      const u = x * n / BN, v = y * n / BN, a = u | 0, b = v | 0, fu = l(u - a), fv = l(v - b), a1 = (a + 1) % n, b1 = (b + 1) % n;
      o[y * BN + x] += amp * ((g[b * n + a] * (1 - fu) + g[b * n + a1] * fu) * (1 - fv) + (g[b1 * n + a] * (1 - fu) + g[b1 * n + a1] * fu) * fv);
    }
  }
  let lo = 9, hi = -9; for (const v of o) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
  return Uint8Array.from(o, v => (v - lo) / (hi - lo) * 255);
}
function volutes(BRUIT: Uint8Array): Uint8Array {
  const N = 128, W = 256, out = new Uint8Array(W * W * 4), den = new Float32Array(N * N), h = new Float32Array(N * N), tmp = new Float32Array(N * N);
  const lisse = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  // bruit lu entre ses points (il se répète) ; flou en carré de rayon r, dans les deux sens
  const br = (x: number, y: number) => { const a = Math.floor(x), b = Math.floor(y), fx = x - a, fy = y - b, v = (i: number, j: number) => BRUIT[((b + j) & (BN - 1)) * BN + ((a + i) & (BN - 1))];
    return ((v(0, 0) * (1 - fx) + v(1, 0) * fx) * (1 - fy) + (v(0, 1) * (1 - fx) + v(1, 1) * fx) * fy) / 255 - 0.5; };
  const flou = (src: Float32Array, r: number): Float32Array => { const o = new Float32Array(N * N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let t = 0; for (let d = -r; d <= r; d++) t += src[y * N + Math.min(N - 1, Math.max(0, x + d))]; tmp[y * N + x] = t / (2 * r + 1); }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let t = 0; for (let d = -r; d <= r; d++) t += tmp[Math.min(N - 1, Math.max(0, y + d)) * N + x]; o[y * N + x] = t / (2 * r + 1); }
    return o; };
  for (let k = 0; k < 4; k++) {
    // T251 : un corps et des lobes larges autour, tous dans le disque (la densité est nulle avant le bord du carré), fondus les uns
    // dans les autres ; le bord est effiloché en décalant la lecture par le bruit. Plus de chou-fleur à bord net.
    const lobes: number[][] = [[(rnd() - 0.5) * 0.14, (rnd() - 0.5) * 0.14, 0.5, 1]];
    for (let i = 0; i < 8; i++) { const a = (i + rnd()) / 8 * 6.283, r = 0.21 + rnd() * 0.15, d = Math.min(0.86 - r, 0.26 + rnd() * 0.34); lobes.push([Math.cos(a) * d, Math.sin(a) * d, r, 0.5 + rnd() * 0.45]); }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const u0 = (x + 0.5) * 2 / N - 1, v0 = (y + 0.5) * 2 / N - 1, u = u0 + br(x * 0.37 + k * 13, y * 0.37) * 0.34 + br(x * 1.1, y * 1.1 + k * 29) * 0.08, v = v0 + br(x * 0.37 + 31, y * 0.37 + k * 7) * 0.34 + br(x * 1.1 + 17, y * 1.1) * 0.08;
      let t = 0; for (const [cx, cy, r, w] of lobes) { const q = ((u - cx) ** 2 + (v - cy) ** 2) / (r * r); if (q < 1) t += w * (1 - q) ** 2.2; }
      const o = y * N + x; den[o] = Math.min(1, t * 1.05) * (1 - lisse(0.74, 0.97, Math.hypot(u0, v0))); h[o] = Math.sqrt(Math.min(1.5, t)) * 0.5;
    }
    // relief doux pour la lumière, et creux : ce que la hauteur perd sur sa moyenne alentour
    const hd = flou(h, 2), hl = flou(hd, 9);
    const H = (x: number, y: number) => hd[Math.min(N - 1, Math.max(0, y)) * N + Math.min(N - 1, Math.max(0, x))];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const o = y * N + x, t = ((y + (k >> 1) * N) * W + x + (k & 1) * N) * 4, gx = (H(x - 3, y) - H(x + 3, y)) * 11, gy = (H(x, y - 3) - H(x, y + 3)) * 11, n = 1 / Math.hypot(gx, gy, 1);
      out[t] = 127.5 + 127 * gx * n; out[t + 1] = 127.5 + 127 * gy * n; out[t + 2] = Math.max(0, Math.min(1, 0.5 + (hd[o] - hl[o]) * 5)) * 255; out[t + 3] = den[o] * 255;
    }
  }
  return out;
}
/** Vers le soleil (repère du rendu), d'après les ombres au sol (soleil.ts). */
const SOLEIL = new THREE.Vector3(-SH.dx * SH.k, 1, SH.dy * SH.k).normalize();

export function buildExplosions(scene: THREE.Scene): Explosions {
  const t0 = performance.now(), BRUIT = bruit();
  const vol = new THREE.DataTexture(volutes(BRUIT), 256, 256); vol.magFilter = THREE.LinearFilter; vol.minFilter = THREE.LinearMipmapLinearFilter; vol.generateMipmaps = true; vol.needsUpdate = true;
  const bru = new THREE.DataTexture(BRUIT, BN, BN, THREE.RedFormat); bru.wrapS = bru.wrapT = THREE.RepeatWrapping; bru.magFilter = bru.minFilter = THREE.LinearFilter; bru.unpackAlignment = 1; bru.needsUpdate = true;
  const atlasMs = performance.now() - t0;
  const data = new Float32Array(N * 4 * PAS).fill(-1e6), buf = new THREE.InterleavedBuffer(data, PAS);
  buf.setUsage(THREE.DynamicDrawUsage);
  const geo = new THREE.BufferGeometry(), coin = new Float32Array(N * 8), idx = new Uint16Array(N * 6);
  for (let i = 0; i < N; i++) { coin.set([-0.5, -0.5, 0.5, -0.5, 0.5, 0.5, -0.5, 0.5], i * 8); idx.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6); }
  geo.setAttribute('coin', new THREE.BufferAttribute(coin, 2)); const index = new THREE.BufferAttribute(idx, 1).setUsage(THREE.DynamicDrawUsage); geo.setIndex(index);
  geo.setAttribute('aPos', new THREE.InterleavedBufferAttribute(buf, 3, 0)); geo.setAttribute('aVel', new THREE.InterleavedBufferAttribute(buf, 3, 3));
  geo.setAttribute('aVie', new THREE.InterleavedBufferAttribute(buf, 4, 6)); geo.setAttribute('aGenre', new THREE.InterleavedBufferAttribute(buf, 3, 10));
  geo.setDrawRange(0, 0);
  const uT = { value: 0 };
  const mat = new THREE.ShaderMaterial({
    // uSun, uSky, uGround : les lumières de la scène, relues à chaque image (jour, nuit du passage, monde de Noël)
    uniforms: { ...PENTE_U, uT, uVent: { value: new THREE.Vector2(VENT_XZ[0], VENT_XZ[1]) }, uSoleil: { value: SOLEIL }, vol: { value: vol }, bruit: { value: bru }, uSun: LUM.uSun, uSky: LUM.uSky, uGround: LUM.uGround },
    // couleur prémultipliée : feu, étincelles et lueur s'ajoutent à l'image, la fumée la couvre, dans le même appel de dessin
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `${PENTE_GLSL}uniform float toneMappingExposure; uniform float uT; uniform vec2 uVent; uniform vec3 uSoleil;
attribute vec2 coin; attribute vec3 aPos; attribute vec3 aVel; attribute vec4 aVie; attribute vec3 aGenre;
// âge (0 à 1), genre, force, graine ; soleil et haut dans le repère du carré ; hauteur au-dessus du sol, recul
varying vec2 vUv; varying vec4 vEtat; varying vec3 vSol; varying vec2 vHaut; varying vec2 vFond;
${VACILLE_GLSL}
void main() {
	float age = ( uT - aVie.x ) / aVie.y;
	vUv = coin + 0.5; vEtat = vec4( age, aGenre.xy, aVie.w ); if ( abs( aGenre.x ) < 0.5 ) vEtat.z = age * aVie.y; vSol = vec3( 0.0 ); vHaut = vec2( 0.0 ); vFond = vec2( 1.0, 9.0 );
	gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 );
	if ( age < 0.0 || age >= 1.0 ) return;
	float t = age * aVie.y;
	if ( aGenre.x > 2.5 ) {
		// lueur : sa force et sa couleur sont calculées ici (le pixel n'a plus que son profil) ; celle d'une épave (genre 4) monte et
		// s'éteint en fondu, vacille, et pâlit au soleil (l'exposition du rendu dit l'heure, soleil.ts)
		float feuS = step( 3.5, aGenre.x ), jourS = feuS * clamp( toneMappingExposure * 2.0 - 1.0, 0.0, 1.0 ); vEtat.x = feuS;
		vSol = mix( vec3( ${LUEUR_NUIT_C.join(', ')} ), vec3( ${LUEUR_JOUR_C.join(', ')} ), jourS );
		vEtat.z *= mix( pow( 1.0 - age, 2.0 ) * smoothstep( 0.0, 0.06, age ), clamp( min( t, aVie.y - t ) * ${(1 / LUEUR_FONDU).toFixed(3)}, 0.0, 1.0 ) * vacille( uT ) * mix( 1.0, ${LUEUR_JOUR.toFixed(3)}, jourS ), feuS );
		// posée au sol, puis rapprochée de la caméra le long de son regard jusqu'à la hauteur aGenre.z : elle reste au même endroit de
		// l'écran (rien ne flotte au bord d'un trottoir) et passe devant le dallage et la bordure, plus hauts que la chaussée
		vec3 g = aPos + vec3( coin.x, 0.0, coin.y ) * aVie.z;
		g += ( cameraPosition - g ) * min( 0.5, ( aGenre.z - aPos.y ) / max( 0.1, cameraPosition.y - aPos.y ) );
		gl_Position = projectionMatrix * ( viewMatrix * vec4( g, 1.0 ) + vec4( PENTE_VUE( aPos.xz ), 0.0 ) ); return;
	}
	if ( aGenre.x > 1.5 ) {
		// étincelle (force 1 : retombe ; négative : braise qui monte avec le vent) : trait dans le sens de sa course
		vec3 v = aVel - vec3( 0.0, 9.8 * t * aGenre.y, 0.0 ), c = aPos + aVel * t - vec3( 0.0, 4.9 * t * t * aGenre.y, 0.0 );
		if ( aGenre.y < 0.0 ) c.xz += uVent * t + 0.25 * vec2( sin( t * 5.0 + aVie.w * 40.0 ), cos( t * 4.0 + aVie.w * 60.0 ) );
		c.y = max( c.y, aGenre.z + 0.05 );
		vec4 mv = viewMatrix * vec4( c, 1.0 ); mv.xyz += PENTE_VUE( c.xz ); vec2 d = ( viewMatrix * vec4( v, 0.0 ) ).xy; float vit = length( d ); d = normalize( d + vec2( 1e-4 ) );
		// jamais plus fine qu'un pixel : pas de pointillés
		float l = max( aVie.z, - mv.z * 0.0028 );
		mv.xy += d * coin.y * ( l + ( aGenre.y < 0.0 ? 0.0 : min( 1.1, vit * 0.045 ) ) ) + vec2( - d.y, d.x ) * coin.x * l;
		gl_Position = projectionMatrix * mv; return;
	}
	if ( aGenre.x < - 0.5 ) {
		// langue de feu : dressée, ancrée par le bas
		vec4 mv = viewMatrix * vec4( aPos + aVel * t + vec3( 0.0, ( coin.y + 0.42 ) * aVie.z * 1.5, 0.0 ), 1.0 );
		mv.xyz += PENTE_VUE( aPos.xz ); mv.x += coin.x * aVie.z; vFond.y = - mv.z; gl_Position = projectionMatrix * mv; return;
	}
	// l'élan s'amortit, puis le vent emporte et la chaleur fait monter
	float k = ( 1.0 - exp( - t * 3.6 ) ) / 3.6, tv = ( t - k ) * ( 1.0 + ${COUCHE.toFixed(2)} * t );
	vec3 c = aPos + aVel * k + vec3( uVent.x * tv, ( aGenre.x < 0.5 ? ${MONTE_FEU.toFixed(1)} : 1.7 - 3.6 * ( aGenre.x - 1.0 ) ) * ( t - k ), uVent.y * tv );
	float taille = aVie.z * ( aGenre.x < 0.5 ? 0.5 + 0.9 * pow( age, 0.3 ) : aGenre.x > 1.35 ? ${VOILE.ouvre[0].toFixed(2)} + ${VOILE.ouvre[1].toFixed(2)} * sqrt( age ) : 0.5 + 1.5 * sqrt( age ) ), an = aVie.w * 6.283 + ( aVie.w - 0.5 ) * 1.2 * t, co = cos( an ), si = sin( an );
	vec2 q = mat2( co, si, - si, co ) * coin * taille; if ( aGenre.x > 1.35 ) q.y *= ${VOILE.plat.toFixed(2)}; mat2 inv = mat2( co, - si, si, co );
	vec3 s = ( viewMatrix * vec4( uSoleil, 0.0 ) ).xyz; vSol = vec3( inv * s.xy, s.z ); vHaut = inv * vec2( 0.0, 1.0 );
	vec4 mv = viewMatrix * vec4( c, 1.0 ); mv.xyz += PENTE_VUE( c.xz );
	// contre la caméra, le fragment shader la rend transparente : autant ne rien dessiner
	if ( - mv.z < ${PRES.toFixed(1)} ) return;
	mv.xy += q;
	// hauteur du pixel au-dessus du plancher de la bouffée, en parts de la hauteur où son bas fond
	vFond = vec2( ( c.y - aGenre.z + viewMatrix[ 1 ][ 0 ] * q.x + viewMatrix[ 1 ][ 1 ] * q.y ) / clamp( taille * ${FOND.toFixed(2)}, ${FOND_MIN.toFixed(2)}, ${FOND_MAX.toFixed(2)} ), - mv.z );
	float g = floor( fract( aVie.w * 7.0 ) * 4.0 ); vUv = ( vUv + vec2( mod( g, 2.0 ), floor( g / 2.0 ) ) ) * 0.5;
	gl_Position = projectionMatrix * mv;
}`,
    fragmentShader: `uniform sampler2D vol; uniform sampler2D bruit; uniform vec3 uSun; uniform vec3 uSky; uniform vec3 uGround; varying vec2 vUv; varying vec4 vEtat; varying vec3 vSol; varying vec2 vHaut; varying vec2 vFond;
vec3 feu( float h ) {                                                           // couleur du feu : rouge sombre, orangé, jaune, presque blanc
	vec3 c = mix( vec3( 0.0 ), vec3( 0.6, 0.05, 0.004 ), smoothstep( 0.0, 0.3, h ) ); c = mix( c, vec3( 0.98, 0.3, 0.012 ), smoothstep( 0.2, 0.6, h ) );
	c = mix( c, vec3( 1.12, 0.78, 0.2 ), smoothstep( 0.62, 1.2, h ) ); return mix( c, vec3( 1.3, 1.16, 0.82 ), smoothstep( 1.25, 1.75, h ) );
}
void main() {
	float age = vEtat.x, a, couvre = 0.0; vec3 c;
	if ( vEtat.y > 2.5 ) { vec2 v = vUv * 2.0 - 1.0; float d2 = dot( v, v ), p = max( 0.0, 1.0 - mix( sqrt( d2 ), d2, vEtat.x ) ); a = p * p * 0.7 * vEtat.z; c = vSol; }
	else if ( vEtat.y > 1.5 ) { vec2 d = abs( vUv - 0.5 ) * 2.0; a = ( 1.0 - d.x * d.x ) * ( 1.0 - d.y ) * ( 1.0 - age * age ) * 1.4; a = min( a, 1.0 ); c = mix( vec3( 1.3, 0.95, 0.4 ), vec3( 1.0, 0.27, 0.02 ), smoothstep( 0.0, 0.7, age ) ); couvre = 0.7; }
	else if ( vEtat.y < - 0.5 ) {
		vec2 p = vUv; float g = vEtat.w * 9.0;
		float n = texture2D( bruit, vec2( p.x * 0.55 + g, p.y * 0.5 - age * 0.75 ) ).r, m = texture2D( bruit, vec2( p.x * 1.5 + g * 1.7, p.y * 1.0 - age * 1.5 ) ).r;
		float x = abs( ( p.x - 0.5 ) * 2.0 + ( n - 0.5 ) * 1.5 * p.y ), l = 0.8 * pow( 1.0 - p.y, 0.7 ) * smoothstep( - 0.05, 0.16, p.y );
		float h = 1.0 - x / max( l, 0.03 ) + ( n * 0.6 + m * 0.4 - 0.5 ) * ( 0.9 + 2.6 * p.y ) - p.y * 0.35;
		h *= smoothstep( 0.0, 0.18, age ) * ( 1.0 - smoothstep( 0.6, 1.0, age ) );
		a = smoothstep( 0.02, 0.3, h ) * vEtat.z; c = feu( 0.24 + h * 0.8 ); couvre = 0.75;
	}
	else {
		vec4 s = texture2D( vol, vUv ); vec3 nv = normalize( vec3( s.rg * 2.0 - 1.0, 0.8 ) );
		// le bruit glisse dans la bouffée : elle roule et s'effiloche au lieu de pâlir d'un bloc
		float n = texture2D( bruit, vUv * 1.3 + vEtat.w * 5.0 + vec2( 0.0, age * 0.5 ) ).r, clair = clamp( ( vEtat.y - 1.0 ) * 2.5, 0.0, 1.0 ), doux = clamp( ( vEtat.y - 1.0 ) * 8.0, 0.0, 1.0 );   // doux : poussière, et vapeur d'un moteur
		float relief = 1.0 - ${(1 - VOILE.relief).toFixed(2)} * doux;
		float soleil = mix( 0.8, clamp( dot( nv, vSol ) * 0.6 + 0.4, 0.0, 1.0 ), relief ), ciel = 0.5 + 0.5 * dot( nv.xy, vHaut ) * relief;
		// suie noire près du feu, qui grisonne en montant ; poussière beige. Soleil à demi désaturé : sa teinte chaude brunissait la suie
		float gris = vEtat.y < 0.5 ? 0.6 * smoothstep( 0.3, 1.0, age ) : age;
		vec3 alb = mix( mix( vec3( 0.03, 0.03, 0.033 ), vec3( 0.15, 0.15, 0.156 ), gris * gris ), vec3( 0.5, 0.455, 0.39 ), clair );
		vec3 dir = mix( uSun, vec3( dot( uSun, vec3( 0.3, 0.59, 0.11 ) ) ), 0.55 );
		// ambiance : le ciel surtout, un peu du sol par-dessous, à demi désaturée (la nuit du passage a un sol rose vif et un ciel bleu vif)
		vec3 amb = uSky * ( 0.5 + 0.5 * ciel ) + uGround * ( 0.12 * ( 1.0 - ciel ) ); amb = mix( amb, vec3( dot( amb, vec3( 0.3, 0.59, 0.11 ) ) ), 0.5 );
		c = alb * ( dir * ( soleil * soleil * 0.85 ) + amb * 1.5 ) * ( 1.0 - 0.38 * relief * ( 1.0 - s.b ) );   // face au soleil, face au ciel, creux sombres
		couvre = 1.0;
		float dens = s.a * ( 0.6 + n );
		if ( vEtat.y < 0.5 ) {
			// boule de feu : blanche au cœur, marbrée de suie, elle noircit par les bords et les creux ; la volute noire monte encore, se troue et fond
			float t = vEtat.z, m = texture2D( bruit, vUv * 3.1 - vEtat.w * 3.0 + vec2( 0.0, t * 0.35 ) ).r;
			float use = 0.7 * smoothstep( 0.3, 1.0, age ), h = 1.75 - t * 2.35 + ( n - 0.5 ) * 0.9 - ( 1.0 - min( 1.0, dens ) ) * 0.75 + ( 0.5 - s.b ) * 0.5 - smoothstep( 0.42, 0.75, m ) * 0.75 * smoothstep( 0.03, 0.3, t );
			a = smoothstep( use, use + 0.4 + 0.35 * age, dens ) * ( 1.0 - smoothstep( 0.55, 1.0, age ) );
			c = c * ( 1.0 - clamp( h * 1.5, 0.0, 1.0 ) ) + feu( h ) * ( 0.5 + 0.5 * s.b );
		} else {
			// fumée : bord large et doux, rongé par le bruit avec l'âge
			float use = 0.02 + ( 0.5 - 0.3 * doux ) * age * age;
			a = smoothstep( use, use + 0.72 + ${(VOILE.bord - 0.72).toFixed(2)} * doux, dens * 1.3 ) * vEtat.z * smoothstep( 0.0, 0.06, age ) * ( 1.0 - smoothstep( 0.5, 1.0, age ) );
			// dessous éclairé par le feu, au début
			if ( vEtat.y < 1.1 ) c += vec3( 0.34, 0.09, 0.01 ) * pow( max( 0.0, 1.0 - age * 6.0 ), 2.0 ) * ( 1.3 - ciel );
		}
		a *= smoothstep( 0.0, 1.0, vFond.x ) * smoothstep( ${PRES.toFixed(1)}, 3.2, vFond.y );        // fond vers son plancher et contre la caméra
	}
	gl_FragColor = vec4( c, 1.0 );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	gl_FragColor = vec4( gl_FragColor.rgb * a, a * couvre );
}`,
  });
  const parts = new THREE.Mesh(geo, mat); parts.frustumCulled = false; parts.visible = false; parts.name = 'explosions'; parts.renderOrder = 4; scene.add(parts);
  // tri : place et axe de regard de la caméra à la dernière image rendue (une image de retard ne change pas l'ordre)
  const oeil = [0, 0, 0, 0, 0, -1];
  parts.onBeforeRender = (_r, _s, cam) => { const e = cam.matrixWorld.elements; oeil[0] = e[12]; oeil[1] = e[13]; oeil[2] = e[14]; oeil[3] = -e[8]; oeil[4] = -e[9]; oeil[5] = -e[10]; };
  const N_TRI = N_VOL + N_FLAMME, ordre = new Uint16Array(N_TRI), range = new Uint8Array(N_TRI), recul = new Float32Array(N_TRI); let rangs = 0;
  /** Recul d'une volute ou d'une langue le long du regard : même trajet que dans le vertex shader. */
  const reculDe = (s: number, t: number): number => {
    const o = s * 4 * PAS, g = data[o + 10]; if (g > 2.5) return Infinity;
    const a = Math.max(0, t - data[o + 6]), k = g < -0.5 ? a : (1 - Math.exp(-a * 3.6)) / 3.6, d = g < -0.5 ? 0 : a - k, dv = d * (1 + COUCHE * a);
    return (data[o] + data[o + 3] * k + VENT_XZ[0] * dv - oeil[0]) * oeil[3] + (data[o + 1] + data[o + 4] * k + (g < 0.5 ? MONTE_FEU : 1.7 - 3.6 * (g - 1)) * d - oeil[1]) * oeil[4] + (data[o + 2] + data[o + 5] * k + VENT_XZ[1] * dv - oeil[2]) * oeil[5] - (g < -0.5 ? AVANCE : 0);
  };
  let change = false;
  /** Place k de l'index : la particule s. */
  const pose = (k: number, s: number) => { const v = s * 4, o = k * 6; if (idx[o] === v) return; idx[o] = idx[o + 3] = v; idx[o + 1] = v + 1; idx[o + 2] = idx[o + 4] = v + 2; idx[o + 5] = v + 3; change = true; };
  /** Refait l'index des particules en vie, dans l'ordre de dessin ; rend leur nombre. Rien n'est alloué. */
  const trier = (t: number): number => {
    let n = 0;
    for (let i = 0; i < rangs; i++) { const s = ordre[i]; if (mort[s] > t) ordre[n++] = s; else range[s] = 0; }
    for (let q = 0; q < 2; q++) for (let s = lots[q].d, f = s + lots[q].haut; s < f; s++) if (mort[s] > t && !range[s]) { range[s] = 1; ordre[n++] = s; }
    rangs = n;
    for (let i = 0; i < n; i++) { const s = ordre[i], r = recul[s] = reculDe(s, t); let j = i; while (j > 0 && recul[ordre[j - 1]] < r) { ordre[j] = ordre[j - 1]; j--; } ordre[j] = s; }
    change = false;
    for (let i = 0; i < n; i++) pose(i, ordre[i]);
    for (let s = lots[2].d, f = s + lots[2].haut; s < f; s++) if (mort[s] > t) pose(n++, s);
    // index entier (8 Ko) : une plage d'envoi créerait un objet par image
    if (change) index.needsUpdate = true;
    return n;
  };

  // Une place n'est jamais reprise à une particule en vie : sans place libre dans son lot, la nouvelle est abandonnée
  const mort = new Float64Array(N).fill(-1), genres = new Float32Array(N);
  const lots = [{ d: 0, n: N_VOL, libre: 0, haut: 0 }, { d: N_VOL, n: N_FLAMME, libre: 0, haut: 0 }, { d: N_VOL + N_FLAMME, n: N_TRAIT, libre: 0, haut: 0 }];
  let epoch = NaN, sale0 = N, sale1 = -1, econome = false;
  const sec = (now: number) => { if (epoch !== epoch) epoch = now; return (now - epoch) / 1000; };
  const R = Math.random;
  /** Naissance d'une particule ; z : hauteur au-dessus du sol ; reserve : places du lot qu'elle n'a pas le droit de prendre ;
   *  plancher : hauteur au-dessus du sol sous laquelle une bouffée n'est pas dessinée (le dessus de la voiture d'où elle sort). */
  const emit = (now: number, genre: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, vie: number, taille: number, force = 1, delai = 0, reserve = 0, plancher = 0): number => {
    const t = sec(now), l = lots[genre < -0.5 ? 1 : genre > 1.5 && genre < 2.5 ? 2 : 0], n = l.n - reserve; let i = l.libre;
    while (i < n && mort[l.d + i] > t) i++;
    if (i >= n) { l.libre = Math.max(l.libre, n); return -1; }
    l.libre = i + 1; if (i >= l.haut) l.haut = i + 1;
    const s = l.d + i, sol = groundSmooth(x, y), gr = R(); mort[s] = t + delai + vie; genres[s] = genre;
    for (let k = 0, o = s * 4 * PAS; k < 4; k++, o += PAS) {
      data[o] = x; data[o + 1] = sol + z; data[o + 2] = -y; data[o + 3] = vx; data[o + 4] = vz; data[o + 5] = -vy;
      data[o + 6] = t + delai; data[o + 7] = vie; data[o + 8] = taille; data[o + 9] = gr; data[o + 10] = genre; data[o + 11] = force; data[o + 12] = sol + plancher;
    }
    if (s < sale0) sale0 = s; if (s > sale1) sale1 = s;
    return s;
  };
  /** Hauteur où dessiner une lueur de rayon r : par-dessus les bordures si son disque touche un trottoir, sinon au ras du sol. */
  const hautLueur = (x: number, y: number, r: number): number => {
    for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) if (i * i + j * j <= 16 && groundAt(x + i * r / 4, y + j * r / 4) > 0) return LUEUR_H_BORD;
    return LUEUR_H;
  };
  /** Écrit la place, la hauteur de dessin et la taille d'une lueur. */
  const poseLueur = (s: number, x: number, y: number, haut: number, taille: number) => {
    const sol = groundSmooth(x, y);
    for (let k = 0, o = s * 4 * PAS; k < 4; k++, o += PAS) { data[o] = x; data[o + 1] = sol; data[o + 2] = -y; data[o + 8] = taille; data[o + 12] = haut; }
    if (s < sale0) sale0 = s; if (s > sale1) sale1 = s;
  };
  /** Lueur brève d'un choc ou d'une explosion. */
  const eclair = (now: number, x: number, y: number, vie: number, taille: number, force: number) => {
    const s = emit(now, LUEUR, x, y, 0, 0, 0, 0, vie, taille, force); if (s >= 0) poseLueur(s, x, y, hautLueur(x, y, taille / 2), taille);
  };
  // braise : étincelle sans poids, qui monte et part avec le vent
  const braise = (now: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, reserve = 0) =>
    emit(now, ETINCELLE, x, y, z, vx, vy, vz, 1.1 + R(), 0.022, -0.06, 0, reserve);

  // Épaves et voitures abîmées : instant et place à la dernière image vue, restes d'émission de chaque foyer
  // et sa lueur au sol : place dans le tampon (−1 : aucune), fin de vie, part de sa surface, dernière pose, où sa hauteur a été lue
  interface Foyer { t: number; x: number; y: number; r: number[]; s: number; fin: number; q: number; lx: number; ly: number; lt: number; hx: number; hy: number; h: number; hs: boolean }
  const feux = new Map<number, Foyer>();
  /** La lueur de ce foyer s'éteint, en LUEUR_FONDU s à partir de la dernière image où il brûlait. */
  const eteint = (f: Foyer) => {
    if (f.s >= 0 && mort[f.s] === f.fin) {
      const fin = mort[f.s] = Math.min(f.fin, sec(f.t) + LUEUR_FONDU);
      for (let k = 0, o = f.s * 4 * PAS; k < 4; k++, o += PAS) data[o + 7] = fin - data[o + 6];
      if (f.s < sale0) sale0 = f.s; if (f.s > sale1) sale1 = f.s;
    }
    f.s = -1;
  };
  // épaves en feu à la dernière image : elles se partagent la fumée (PLAFOND)
  let image = 0, brulent = 0;
  const perdu = (f: Foyer) => { if (f.t < image) eteint(f); else if (f.hs) brulent++; }, oublieLueur = (f: Foyer) => { f.s = -1; };
  /** Nombre de naissances d'un foyer pendant dt, à la cadence c (par seconde) : le reste est gardé pour l'image suivante. */
  const du = (r: number[], k: number, c: number, dt: number) => { r[k] += c * dt; const n = Math.floor(r[k]); r[k] -= n; return n; };

  return {
    contact(x, y, now, niveau, nx, ny) {
      const fort = niveau >= 2, tx = -ny, ty = nx;
      // reflet bref au sol, plus large que les voitures
      eclair(now, x, y, 0.22, fort ? 8 : 6, 0.9);
      // poussière née au sol de part et d'autre des voitures, chassée le long de la tôle : large et basse
      for (let i = 0, n = fort ? 12 : 8; i < n; i++) {
        const c = i % 2 ? -1 : 1, d = 0.7 + R() * 1.1, a = R() * 6.283, v = 5 + R() * (fort ? 7 : 4.5);
        emit(now, POUSSIERE, x + tx * c * d + Math.cos(a) * 0.35, y + ty * c * d + Math.sin(a) * 0.35, 0.3 + R() * 0.2, tx * c * v + Math.cos(a) * 1.2, ty * c * v + Math.sin(a) * 1.2, 0.4,
          (fort ? 1.3 : 1.1) + R() * 0.5, (fort ? 1.15 : 0.95) + R() * 0.45, 0.42 + R() * 0.16, R() * 0.05);
      }
      // étincelles fines, rasantes, en éventail le long de la tangente, de part et d'autre des voitures
      for (let i = 0, n = fort ? 70 : 42; i < n; i++) {
        const c = (i % 2 ? -1 : 1) * (0.45 + R() * 0.55), s = (R() - 0.5) * 0.9, v = (fort ? 8 : 7) + R() * R() * (fort ? 13 : 9);
        emit(now, ETINCELLE, x + tx * c * 0.5, y + ty * c * 0.5, 0.25 + R() * 0.35, (tx * c + nx * s) * v, (ty * c + ny * s) * v, 0.5 + R() * (fort ? 3.4 : 2.4), 0.2 + R() * R() * 0.4, 0.04 + R() * 0.03, 1, R() * R() * 0.14);
      }
    },
    moteur(x, y, now) {
      // deux fumées distinctes : sombre et dense au capot, vapeur claire qui traîne plus bas
      emit(now, FUMEE + 0.12, x + (R() - 0.5) * 0.4, y + (R() - 0.5) * 0.4, 0.9 + R() * 0.2, (R() - 0.5) * 0.8, (R() - 0.5) * 0.8, 1 + R() * 0.7, 1.3 + R() * 0.7, 0.5 + R() * 0.25, 0.6, 0, 0, 0.75);
      emit(now, FUMEE + 0.3, x + (R() - 0.5) * 0.6, y + (R() - 0.5) * 0.6, 0.5 + R() * 0.2, (R() - 0.5) * 1.6, (R() - 0.5) * 1.6, 0.3, 1.4 + R() * 0.6, 0.7 + R() * 0.3, 0.3);
    },
    boom(x, y, now, ux = 0, uy = 0) {
      eclair(now, x, y, 0.16, 26, 2.4); eclair(now, x, y, 1.1, 20, 1);
      // poussière chassée au ras du sol, en anneau ; fumée qui prend le relais de la boule ; puis la boule, ses jets, ses étincelles et ses braises
      for (let i = 0; i < 10; i++) { const a = (i + R()) / 10 * 6.283, v = 9 + R() * 6; emit(now, POUSSIERE, x + Math.cos(a), y + Math.sin(a), 0.4, Math.cos(a) * v, Math.sin(a) * v, 0.5, 1.2 + R() * 0.7, 1.4 + R() * 0.6, 0.45); }
      for (let i = 0; i < BOOM.fumee; i++) emit(now, FUMEE, x + ux * 0.25 + (R() - 0.5) * 1.6, y + uy * 0.25 + (R() - 0.5) * 1.6, 1.8 + R() * 1.4, (R() - 0.5) * 2, (R() - 0.5) * 2, 4 + R() * 4, 3.2 + R() * 1.2, 2.6 + R() * 1.1, 0.95, 0.45 + i * 0.16);
      for (let i = 0; i < BOOM.feu; i++) { const a = R() * 6.283, u = Math.sqrt(R()), v = 2 + u * 9, haut = i % 3 === 0; emit(now, FEU, x + Math.cos(a) * u * 0.8, y + Math.sin(a) * u * 0.8, 0.9 + R() * 0.6, ux + Math.cos(a) * v, uy + Math.sin(a) * v, haut ? 8 + R() * 8 : 1 + R() * 6, 1.5 + R() * 0.8, 2.5 + R() * 1.5, 1, i < 4 ? 0 : R() * 0.09); }
      for (let i = 0; i < BOOM.jets; i++) { const a = (i + R()) / BOOM.jets * 6.283, v = 7 + R() * 9; emit(now, ETINCELLE, x, y, 0.9, ux * 0.6 + Math.cos(a) * v, uy * 0.6 + Math.sin(a) * v, 6 + R() * 8, 1.1 + R() * 0.8, 0.07 + R() * 0.06, 1, R() * 0.05); }
      for (let i = 0; i < 56; i++) { const a = R() * 6.283, v = 5 + R() * 15; emit(now, ETINCELLE, x, y, 0.7, ux * 0.5 + Math.cos(a) * v, uy * 0.5 + Math.sin(a) * v, 1.5 + R() * 11, 0.5 + R() * 1.1, 0.028 + R() * 0.025); }
      for (let i = 0; i < 18; i++) { const a = R() * 6.283, v = 1 + R() * 5; braise(now, x + Math.cos(a) * 0.8, y + Math.sin(a) * 0.8, 1.2 + R() * 1.5, ux * 0.4 + Math.cos(a) * v, uy * 0.4 + Math.sin(a) * v, 2 + R() * 5); }
    },
    smoke(x, y, now) { emit(now, FUMEE + 0.12, x + (R() - 0.5) * 0.6, y + (R() - 0.5) * 0.6, 1.1, 0, 0, 1.4 + R(), 1.8 + R() * 0.8, 1 + R() * 0.5, 0.6); },
    gerbe(x, y, z, nx, ny, n, poudre, now) {
      for (let i = 0; i < n; i++) { const v = 2 + R() * R() * 8, s = (R() - 0.5) * 7; emit(now, ETINCELLE, x, y, z, nx * v - ny * s, ny * v + nx * s, 0.5 + R() * 3.5, 0.16 + R() * R() * 0.35, 0.018 + R() * 0.02); }
      for (let i = 0; i < poudre; i++) emit(now, POUSSIERE, x + (R() - 0.5) * 0.3, y + (R() - 0.5) * 0.3, z - 0.1 + R() * 0.2, nx * (0.6 + R() * 1.4), ny * (0.6 + R() * 1.4), 0.2 + R() * 0.5, 0.5 + R() * 0.35, 0.3 + R() * 0.25, 0.45);
    },
    creve(x, y, now) {
      for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283 + R(), v = 2.5 + R() * 3; emit(now, POUSSIERE, x + Math.cos(a) * 0.2, y + Math.sin(a) * 0.2, 0.25, Math.cos(a) * v, Math.sin(a) * v, 0.3, 0.6 + R() * 0.5, 0.45 + R() * 0.3, 0.6); }
    },
    jante(x, y, ux, uy, now) { emit(now, ETINCELLE, x, y, 0.05, ux * 0.35 + (R() - 0.5) * 2.5, uy * 0.35 + (R() - 0.5) * 2.5, 0.8 + R() * 1.8, 0.18 + R() * 0.25, 0.02 + R() * 0.02, 1, 0, RESERVE_TRAIT); },
    epave(cle, x, y, h, modele, hs, d, now, braise_ = false) {
      let f = feux.get(cle); if (!f) feux.set(cle, f = { t: now, x, y, r: [0, 0, 0, 0], s: -1, fin: 0, q: -1, lx: 0, ly: 0, lt: 0, hx: 1e9, hy: 0, h: 0, hs: false });
      const dt = Math.min(0.1, Math.max(0, (now - f.t) / 1000)), loin = Math.max(0, Math.min(1, (d - LOIN_0) / (LOIN_1 - LOIN_0))), q = (1 - 0.5 * loin) * (econome ? 0.5 : 1), F = FOYERS[modele] ?? FOYERS[0], r = f.r;
      // vitesse de la voiture, lue entre deux images : ce qui naît d'une épave qui glisse part avec elle
      const ux = dt > 0 ? (x - f.x) / dt : 0, uy = dt > 0 ? (y - f.y) / dt : 0; f.t = now; f.x = x; f.y = y; f.hs = hs;
      const ch = Math.cos(h), sh = Math.sin(h), mx = x + ch * F.moteur[0], my = y + sh * F.moteur[0], zm = F.moteur[1];
      // voiture abîmée : un filet de fumée grise au moteur prévient
      if (!hs) { eteint(f); for (let n = du(r, 0, 2.2 * q, dt); n > 0; n--) emit(now, FUMEE + 0.12, mx + (R() - 0.5) * 0.5, my + (R() - 0.5) * 0.5, zm + 0.3, 0, 0, 1.4 + R(), 1.8 + R() * 0.8, 1 + R() * 0.5, 0.6, 0, RESERVE_VOL, zm);
        // un coup de plus et elle explose : de petites flammes lèchent déjà le capot
        if (braise_) for (let n = du(r, 1, 7 * q, dt); n > 0; n--) emit(now, FLAMME, mx + (R() - 0.5) * 0.7 * F.l, my + (R() - 0.5) * 0.7 * F.l, zm + R() * 0.1, ux * 0.7, uy * 0.7, 0.15, 0.4 + R() * 0.3, (0.55 + R() * 0.4) * F.l);
        return; }
      // foyer principal, le moteur : des langues qui se relaient au même endroit ; un second, plus petit, aux vitres avant
      for (let n = du(r, 1, 12.5 * q, dt); n > 0; n--) emit(now, FLAMME, mx + (R() - 0.5) * 0.9 * F.l, my + (R() - 0.5) * 0.9 * F.l, zm - 0.08 + R() * 0.12, ux * 0.7, uy * 0.7, 0.15, 0.5 + R() * 0.35, (1 + R() * 0.75) * F.l);
      for (let n = du(r, 2, 5 * q, dt); n > 0; n--) {
        const c = R() < 0.5 ? -1 : 1, a = F.cabine[0] + (R() - 0.5) * 0.7 * F.l;
        emit(now, FLAMME, x + ch * a - sh * c * F.cabine[1], y + sh * a + ch * c * F.cabine[1], F.cabine[2] + R() * 0.1, ux * 0.7, uy * 0.7, 0.15, 0.4 + R() * 0.3, (0.55 + R() * 0.35) * F.l);
      }
      for (let n = du(r, 3, 5.5 * q * (1 - loin), dt); n > 0; n--) braise(now, mx + (R() - 0.5), my + (R() - 0.5), zm + 0.4 + R() * 0.5, 0, 0, 1.4 + R() * 1.6, RESERVE_TRAIT);
      // lumière chaude qui vacille au sol près du foyer ; au loin et au dernier cran de la garde elle peint moitié moins de surface,
      // comme les particules, et y passe en un quart de seconde
      const ts = sec(now); f.q = f.q < 0 ? q : f.q + Math.max(-2 * dt, Math.min(2 * dt, q - f.q));
      const lt = LUEUR_M * F.l * Math.sqrt(f.q); let neuve = false;
      if (f.s < 0 || mort[f.s] !== f.fin || f.fin <= ts) { f.s = emit(now, LUEUR_FEU, mx, my, 0, 0, 0, 0, 1e4, lt); f.fin = f.s < 0 ? 0 : mort[f.s]; neuve = true; }
      if (f.s >= 0 && (neuve || f.lx !== mx || f.ly !== my || Math.abs(f.lt - lt) > 1e-3)) {
        if (hypot(mx - f.hx, my - f.hy) > 0.5) { f.hx = mx; f.hy = my; f.h = hautLueur(mx, my, LUEUR_M * F.l / 2 + 0.5); }
        poseLueur(f.s, f.lx = mx, f.ly = my, f.h, f.lt = lt);
      }
      feuVivant(cle, mx, my, groundSmooth(mx, my) + zm + 0.4, d, ts);
      // colonne de fumée noire, née au-dessus des flammes, entre le moteur et l'habitacle
      // T251 : moins de bouffées, plus grandes, qui vivent plus longtemps ; elles sortent d'au-dessus du capot, jamais de la tôle
      const E = FUMEE_EPAVE, part = Math.min(1, PLAFOND / Math.max(1, brulent));
      for (let n = du(r, 0, E.cadence * q * part, dt); n > 0; n--) emit(now, FUMEE, x + ch * F.moteur[0] * 0.6 + (R() - 0.5) * 0.7, y + sh * F.moteur[0] * 0.6 + (R() - 0.5) * 0.7, zm + 0.9, ux * 0.5, uy * 0.5, 2.2 + R() * 1.2, E.vie[0] + R() * E.vie[1], (E.taille[0] + R() * E.taille[1]) * F.l ** 0.5, 0.92, 0, RESERVE_VOL, zm + 0.45);
    },
    oublie(cle) { const f = feux.get(cle); if (f) { eteint(f); feux.delete(cle); } },
    sobre(oui) { econome = oui; },
    update(now) {
      const t = sec(now);
      // horloge revenue en arrière (tests) : tout s'éteint
      if (t < uT.value - 0.5) { mort.fill(-1); for (let o = 7; o < data.length; o += PAS) data[o] = 0; sale0 = 0; sale1 = N - 1; feux.forEach(oublieLueur); }
      // une épave que le jeu ne montre plus (compte corrigé par le serveur) n'éclaire plus
      image = now; brulent = 0; feux.forEach(perdu);
      uT.value = t; feuxImage(t);
      for (const l of lots) { l.libre = 0; while (l.haut > 0 && mort[l.d + l.haut - 1] <= t) l.haut--; }
      const fin = trier(t);
      geo.setDrawRange(0, fin * 6); parts.visible = fin > 0;
      if (sale1 >= sale0) { buf.addUpdateRange(sale0 * 4 * PAS, (sale1 - sale0 + 1) * 4 * PAS); buf.needsUpdate = true; sale0 = N; sale1 = -1; }
    },
    stats(now) {
      const t = sec(now), o = { vivantes: 0, feu: 0, boule: 0, fumee: 0, etincelles: 0, dessine: parts.visible, sommets: geo.drawRange.count / 6 * 4, atlasMs };
      for (let s = 0; s < N; s++) {
        if (mort[s] <= t) continue;
        const g = genres[s], chaud = g === FEU && t - data[s * 4 * PAS + 6] < FEU_S; o.vivantes++;
        if (chaud) o.boule++; if (chaud || g === FLAMME) o.feu++; else if (g < 1.5) o.fumee++; else if (g === ETINCELLE) o.etincelles++;
      }
      return o;
    },
  };
}
