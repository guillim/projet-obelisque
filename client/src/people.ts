// Personnages : dix profils fabriqués hors ligne (tools/humans) à partir du maillage humain MakeHuman (CC0) :
// morphologie, visage, mains, vêtements et coiffure propres à chacun, textures peintes par code.
// Rendu : un maillage instancié par profil et par niveau de détail, déformé par un squelette de 22 os
// dont les matrices sont rangées dans une petite texture (une ligne par personne).
// Animation : clips CC0 de Quaternius recalés hors ligne sur ce squelette (tools/anim), mélangés ici selon la vitesse ; seuls les bras du câlin sont calculés.
// Gestes ponctuels (coup de poing, coup encaissé, plaquage donné ou reçu) : clips joués sur l'horloge fournie par le jeu.
// Mouvement (T3) : en déplacement le cap affiché est celui de la simulation (déjà progressif) ; sur place il le rejoint à vitesse bornée et le corps piétine.
// Le corps penche dans les virages et à l'accélération, ramène le pied à l'arrêt, et une personne renversée par une voiture joue une vraie chute.
import * as THREE from 'three';
import { META, BIN, BODY, FACE, MASK } from './humans-data';
import { ANIM, ANIM_BIN } from './anim-data';
import { PUNCH_HIT_MS, TAKE_HIT_MS, HUG_MS } from '@shared/proto';

export interface Pose { x: number; y: number; h: number; phase: number; speed: number; lift?: number; tilt?: number; hug?: boolean; lull?: boolean;
  /** Geste en cours (ACT_*) et secondes écoulées depuis son départ ; ignoré avant 0 et après la fin du geste. */
  act?: number; actT?: number;
  /** Prise au sol à deux (ACT_DUO_*) : racine imposée du corps (position et cap), commune aux deux personnes ; actT est alors le temps dans le clip. */
  ax?: number; ay?: number; ah?: number;
  /** Poids du geste de prise (0..1), pour effacer un élan manqué ; absent : 1. */
  aw?: number }
export const ACT_DUO_A = 8, ACT_DUO_B = 9;   // prise au sol à deux (T18) : auteur, personne tenue
export const ACT_PUNCH_R = 1, ACT_PUNCH_L = 2, ACT_HIT = 3, ACT_TAKE = 4, ACT_DOWN = 5;   // direct du droit, direct du gauche, coup encaissé, plaquage donné, plaquage reçu
export const ACT_KICK = 9;   // coup de pied de face (T19) ; 6 à 8 sont laissés aux états du plaquage au sol (T18)
export interface People {
  ready: Promise<void>; limit(count: number): void; look(i: number, profile: number, shirt: number): void; pose(i: number, p: Pose, t: number): void;
  hide(i: number): void; shown(i: number): boolean; commit(cx?: number, cz?: number, first?: number): void; profileOf(i: number): number;
  /** Tests : fixe le cycle de pas (0..1) et, si donné, l'avancement du relevé (0..1) ; la vitesse suivante est prise sans lissage. */
  debug(i: number, cycle: number, up?: number): void;
  /** Tests : articulations de la personne i à sa prochaine pose, dans son repère (avant +x, haut +y), trois nombres par os dans l'ordre de META.bones,
   *  suivis du cap affiché, du roulis (virage) et du tangage (élan) de la racine, en radians. */
  probe(i: number): Float32Array;
  /** Tests : impose le visage de la personne i ([paupières, sourire, surprise, regard en lacet, en tangage], 0..1 et radians) ; sans valeur, rend la main au jeu. Renvoie l'état vivant [paupières, sourire, surprise, regard codé]. */
  expr(i: number, v?: number[]): Float32Array;
}
export const PROFILE_COUNT = META.profiles.length;

const HAIR_FAR_U = 990 / 1024;
const NB = META.bones.length, B = Object.fromEntries(META.bones.map((n, i) => [n, i])) as Record<string, number>;
const LOD_DIST = 13, NEAR_MAX = 3;   // maillage détaillé : à moins de 13 m de la caméra, et pour 3 personnes au plus (≈ 20k triangles chacune, ombre comprise)

// Clips : par image, 22 quaternions puis bassin (x, y, z, en hauteurs de hanche) et garde au sol du pied le plus bas
interface Clip { n: number; dur: number; loop: boolean; speed: number; data: Float32Array }
const FS = NB * 4 + 4;
const CLIPS: Record<string, Clip> = (() => {
  const s = atob(ANIM_BIN), raw = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) raw[i] = s.charCodeAt(i);
  const i16 = new Int16Array(raw.buffer), out: Record<string, Clip> = {};
  for (const m of ANIM.clips) {
    const data = new Float32Array(m.n * FS);
    for (let f = 0; f < m.n; f++) {
      const a = m.off + f * ANIM.stride, o = f * FS;
      for (let b = 0; b < NB; b++) { const x = i16[a + b * 3] / 32767, y = i16[a + b * 3 + 1] / 32767, z = i16[a + b * 3 + 2] / 32767; data[o + b * 4] = x; data[o + b * 4 + 1] = y; data[o + b * 4 + 2] = z; data[o + b * 4 + 3] = Math.sqrt(Math.max(0, 1 - x * x - y * y - z * z)); }
      for (let k = 0; k < 4; k++) data[o + NB * 4 + k] = i16[a + NB * 3 + k] / 20000;
    }
    out[m.name] = { n: m.n, dur: m.dur, loop: m.loop, speed: m.speed, data };
  }
  return out;
})();
const WALK = CLIPS.marche, JOG = CLIPS.trot, RUN = CLIPS.course, STEP = CLIPS.pietine, FLY = CLIPS.vol, UP = CLIPS.releve, LULL = CLIPS.torpeur, IDLES = [CLIPS.idle, CLIPS.idle_bras, CLIPS.idle_parle];
// Gestes : seul le haut du corps (de la colonne aux mains) suit le clip ; bassin et jambes restent à l'attente ou à la marche, les pieds ne glissent donc pas.
// Coup de poing : une frappe, pas une poussée. Le clip est relu sur une table [seconde, image] : garde levée, bras lancé en 60 ms,
// contact à PUNCH_HIT_MS, puis le bras revient aussitôt (le clip d'origine le laisse tendu un tiers de seconde ; ces images sont sautées).
// Coup encaissé : le clip part de la pose d'impact (buste et tête rejetés en arrière) et revient.
const HIT_S = PUNCH_HIT_MS / 1000, PUNCH_LEN = 0.46, HIT = CLIPS.touche, HIT_LEN = 0.75;
const PUNCH: [Clip, number[][]][] = [
  [CLIPS.poing, [[0, 4], [HIT_S - 0.06, 4], [HIT_S, 6], [HIT_S + 0.03, 6.6], [HIT_S + 0.031, 14.5], [HIT_S + 0.15, 22], [1, 24]]],
  [CLIPS.jab, [[0, 3], [HIT_S - 0.06, 3], [HIT_S, 5], [HIT_S + 0.03, 5.6], [HIT_S + 0.031, 9.5], [HIT_S + 0.15, 16], [1, 21]]],
];
// Plaquage : gestes du corps entier, mélangés aux autres clips. L'auteur se fend et pousse des deux mains (pose du clip « pousse »), bras tendus
// à l'instant du contact, puis se redresse. La cible joue « chute » à partir du contact : projetée en arrière, elle finit allongée sur le dos,
// dans la pose d'où part le clip « se relever ».
const PUSH = CLIPS.pousse, FALL = CLIPS.chute, TAKE_S = TAKE_HIT_MS / 1000, TAKE_LEN = TAKE_S + 0.62;
// Coup de pied de face (T19) : geste du corps entier écrit par code (tools/anim/retarget.py, fonction kick), joué en temps réel ; contact à KICK_HIT_MS.
const KICK = CLIPS.pied, KICK_LEN = KICK.dur;
// La chute est relue sur une table [seconde, image] : elle recule et s'assied en une demi-seconde (le temps de la glissade), bascule sur le dos, puis se pose.
const FALL_MAP = [[0, 1], [0.12, 2.6], [0.5, 6], [0.72, 7.5], [1.25, FALL.n - 1]], FALL_END = 1.25, DOWN_LEN = FALL_END + 0.3;
// Virages sur place (câlin, visée) : vitesse de rotation maximale du corps (rad/s) et gain (1/s) ; en déplacement le cap de la simulation, déjà lissé
// (shared/walker.ts), est repris tel quel, sans second retard. Angle parcouru par cycle de piétinement sur place ; durée du pas d'arrêt (s)
const TURN_MAX = 14, TURN_GAIN = 20, TURN_CYCLE = 1.7, STOP_S = 0.34;
// Renversé par une voiture : clip « vol » (plié par le choc, décollé, à l'horizontale jambes en l'air, puis retombé sur le dos). Images : départ → en l'air,
// image d'arrivée au sol, fin ; durées en secondes. La hauteur du corps vient de la simulation (vol balistique), le clip ne donne que la pose.
const FLY_AIR = 4, FLY_UP_S = 0.3, FLY_LAND = 9, FLY_LAND_S = 0.2, FLY_REST_S = 0.45;
// Prise au sol à deux (T18) : clips écrits dans tools/anim/prise.py, corps entier, joués autour d'une racine fixe donnée par le jeu (Pose.ax, ay, ah) pour que
// mains, hanches et appuis des deux corps tombent juste. L'auteur change de racine à la pose de contrôle (clip « prise_a2 », autour de l'endroit où il finit debout).
// Repères (images du clip) dans PRISE : sol, ctrl, serre, tape, lache, libre, fin.
export const PRISE = ANIM.prise;
const DUO_A = CLIPS.prise_a, DUO_A2 = CLIPS.prise_a2, DUO_B = CLIPS.prise_b, DUO_FREE = PRISE.libre / PRISE.fps, DUO_END = PRISE.fin / PRISE.fps;
const IDLE_OF = [0, 0, 1, 0, 0, 2, 0, 0, 1, 0, 0, 0, 0];   // variété d'attente selon le rang de la personne (surtout l'attente simple)

function bytes(): ArrayBuffer { const s = atob(BIN), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a.buffer; }

const SKIN_VERT = `
attribute vec4 aBi; attribute vec4 aBw; attribute vec2 aUv2; attribute float aFw; attribute vec3 aShirt;
uniform highp sampler2D uBones; varying vec2 vUv2; varying float vFw; varying vec3 vShirt; varying vec3 vHp; mat4 skM;
#ifdef FACE_MORPH
attribute float aMi; attribute vec4 aExp; uniform highp sampler2D uMorph; uniform vec3 uEye[ 2 ]; mat3 gzM; vec3 gzC, moP, moN;
#endif
mat4 pBone( float i ) { int x = int( i + 0.5 ) * 3;
	vec4 a = texelFetch( uBones, ivec2( x, gl_InstanceID ), 0 ), b = texelFetch( uBones, ivec2( x + 1, gl_InstanceID ), 0 ), c = texelFetch( uBones, ivec2( x + 2, gl_InstanceID ), 0 );
	return mat4( a.x, b.x, c.x, 0.0, a.y, b.y, c.y, 0.0, a.z, b.z, c.z, 0.0, a.w, b.w, c.w, 1.0 ); }
void main() {
	skM = aBw.x * pBone( aBi.x ) + aBw.y * pBone( aBi.y ) + aBw.z * pBone( aBi.z ) + aBw.w * pBone( aBi.w );
	vUv2 = aUv2; vFw = aFw; vShirt = aShirt; vHp = position;
#ifdef FACE_MORPH
	gzM = mat3( 1.0 ); moP = vec3( 0.0 ); moN = vec3( 0.0 );
	if ( aMi > -0.5 ) {      // sommet du visage : écarts de position et de normale des trois canaux
		int mi = int( aMi + 0.5 ); ivec2 mc = ivec2( ( mi % 64 ) * 6, mi / 64 );
		moP = aExp.x * texelFetch( uMorph, mc, 0 ).xyz + aExp.y * texelFetch( uMorph, mc + ivec2( 1, 0 ), 0 ).xyz + aExp.z * texelFetch( uMorph, mc + ivec2( 2, 0 ), 0 ).xyz;
		moN = aExp.x * texelFetch( uMorph, mc + ivec2( 3, 0 ), 0 ).xyz + aExp.y * texelFetch( uMorph, mc + ivec2( 4, 0 ), 0 ).xyz + aExp.z * texelFetch( uMorph, mc + ivec2( 5, 0 ), 0 ).xyz;
	} else if ( aMi < -1.5 ) {      // globe oculaire : tourne autour de son centre (regard)
		float ya = ( floor( aExp.w ) - 128.0 ) * 0.005, pa = ( floor( fract( aExp.w ) * 256.0 + 0.5 ) - 128.0 ) * 0.005, cy = cos( ya ), sy = sin( ya ), cp = cos( pa ), sp = sin( pa );
		gzM = mat3( cy * cp, sp, -sy * cp, -cy * sp, cp, sy * sp, sy, 0.0, cy ); gzC = aMi < -2.5 ? uEye[ 1 ] : uEye[ 0 ];
	}
#endif`;
// Visage (maillage détaillé seulement) : chaque sommet du visage porte un rang dans une petite texture d'écarts (trois canaux : paupières,
// sourire, surprise ; pour chacun un écart de position et un écart de normale, pour que la lumière suive l'expression), pondérés par
// personne (aExp). Les globes oculaires tournent autour de leur centre et reculent d'un rien quand la paupière passe.
const MORPH_VERT = `
#ifdef FACE_MORPH
	if ( aMi > -0.5 ) transformed += moP; else if ( aMi < -1.5 ) { transformed = gzC + gzM * ( transformed - gzC ); transformed.x -= 0.0025 * aExp.x; }
#endif`;
// Cheveux : les mèches sont calculées, pas peintes. Autour de l'axe de l'épi (uHa, uHb), l'angle donne un numéro de mèche ; trois
// échelles de bruit (touffes, mèches, cheveux) forment une « force » de mèche. Le sommet porte un seuil de coupe : le pixel est écarté
// si sa mèche est plus faible (test alpha, ni mélange ni tri), ce qui effile les bords et les pointes. De loin, chaque échelle se fond
// dans sa moyenne dès qu'elle passe sous le pixel : pas de fourmillement. La même force nuance la couleur et décale le reflet.
// Ce shader n'habille que la chevelure du maillage détaillé (son propre groupe de triangles, 3 personnes au plus) : le corps et tout le
// niveau lointain gardent un shader sans « discard », pour que le rejet précoce en profondeur reste entier sur les GPU à tuiles.
const HAIR_FRAG = `uniform vec3 uHc, uHa, uHb, uHair; varying vec2 vUv2; varying float vFw; varying vec3 vHp;
float hHash( float n ) { return fract( sin( n * 12.9898 ) * 43758.5453 ); }
float hNoise( float x, float per ) { float i = floor( x ), f = fract( x ); f = f * f * ( 3.0 - 2.0 * f ); return mix( hHash( mod( i, per ) + per ), hHash( mod( i + 1.0, per ) + per ), f ); }
float hNoise2( vec2 p, float per ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); float a = mod( i.x, per ) + i.y * 57.0 + per, b = mod( i.x + 1.0, per ) + i.y * 57.0 + per;
	return mix( mix( hHash( a ), hHash( b ), f.x ), mix( hHash( a + 57.0 ), hHash( b + 57.0 ), f.x ), f.y ); }
vec3 hairColor( vec3 base ) {
	float cut = -vFw - 1.0, v = vUv2.x;
	vec3 d = vHp - uHc; float a = dot( d, uHa ), b = dot( d, uHb ), r2 = a * a + b * b + 1e-6;
	float ang = atan( a, b ), x = ang * 10.18592 + 32.0;      // 64 touffes par tour
	float fw = 10.18592 * ( abs( b * dFdx( a ) - a * dFdx( b ) ) + abs( b * dFdy( a ) - a * dFdy( b ) ) ) / r2;
	float k1 = clamp( 0.45 / max( fw, 1e-4 ), 0.0, 1.0 ), k2 = clamp( 0.45 / max( fw * 4.0, 1e-4 ), 0.0, 1.0 ), k3 = clamp( 0.45 / max( fw * 12.0, 1e-4 ), 0.0, 1.0 );
	float s1, s2, s3;
	if ( uHair.x > 0.5 ) {      // cheveux crépus : des boucles serrées plutôt que des mèches
		float y = v * 26.0; s1 = hNoise2( vec2( x, y ), 64.0 ); s2 = hNoise2( vec2( x * 3.0, y * 3.0 + 7.3 ), 192.0 ); s3 = hNoise2( vec2( x * 8.0, y * 8.0 + 3.1 ), 512.0 ); k2 = clamp( 0.45 / max( fw * 3.0, 1e-4 ), 0.0, 1.0 ); k3 = clamp( 0.45 / max( fw * 8.0, 1e-4 ), 0.0, 1.0 );
	} else {
		x += 0.3 * sin( v * 7.0 + ang * 5.0 ) + 0.05 * sin( v * 19.0 + ang * 17.0 );      // les mèches ondulent un peu
		s1 = hNoise( x, 64.0 ); s2 = hNoise( x * 4.0, 256.0 ); s3 = hNoise( x * 12.0, 768.0 );
	}
	s1 = mix( 0.5, s1, k1 ); s2 = mix( 0.5, s2, k2 ); s3 = mix( 0.5, s3, k3 );
	float s = 0.42 * s1 + 0.36 * s2 + 0.22 * s3;
	if ( s < cut ) discard;
	float tone = ( 0.5 + 0.62 * s + uHair.z * 0.5 * ( s2 - 0.5 ) ) * ( 0.86 + 0.28 * s3 ) * ( 1.0 + 0.16 * step( 0.3, cut ) );      // creux entre les touffes plus sombres, mèches du dessus plus claires
	float hl = exp( -pow( ( v - 0.5 - ( s - 0.5 ) * 0.35 ) / 0.13, 2.0 ) ) + 0.6 * exp( -pow( ( v - 1.75 - ( s - 0.5 ) * 0.4 ) / 0.2, 2.0 ) );
	return base * tone * ( 1.0 - 0.18 * smoothstep( 0.25, 0.0, v ) ) + ( base * 0.9 + 0.06 ) * hl * uHair.y * ( 0.4 + 0.6 * s2 );
}
`;
function patch(m: THREE.Material, bones: THREE.DataTexture, extra?: (sh: { uniforms: Record<string, THREE.IUniform>; fragmentShader: string }) => void, key = 'd'): void {
  m.onBeforeCompile = sh => {
    sh.uniforms.uBones = { value: bones };
    sh.vertexShader = sh.vertexShader.replace('void main() {', SKIN_VERT)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n#ifdef FACE_MORPH\n\tobjectNormal = normalize( gzM * objectNormal + moN );\n#endif\n\tobjectNormal = mat3( skM ) * objectNormal;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>' + MORPH_VERT + '\n\ttransformed = ( skM * vec4( transformed, 1.0 ) ).xyz;');
    extra?.(sh);
  };
  m.customProgramCacheKey = () => 'people' + key;
}

export function buildPeople(scene: THREE.Scene, n: number, blob: THREE.Texture): People {
  const buf = bytes(), nC = META.nC;
  const view = <T>(C: new (b: ArrayBuffer, o: number, l: number) => T, r: number[]) => new C(buf, r[0], r[1]);
  const uv = view(Uint16Array, META.uv), uv2 = view(Uint16Array, META.uv2), fw = view(Uint8Array, META.fw), bi = view(Uint8Array, META.bi), bw = view(Uint8Array, META.bw);
  const idx = [view(Uint16Array, META.hi), view(Uint16Array, META.lo)];
  const loader = new THREE.TextureLoader(), pending: Promise<unknown>[] = [];
  const load = (url: string, srgb = true) => { const t = loader.load(url); pending.push(new Promise(r => { const im = new Image(); im.onload = im.onerror = r; im.src = url; })); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  const mask = load(MASK, false);

  interface Mesh { im: THREE.InstancedMesh; bones: THREE.DataTexture; data: Float32Array; shirt: THREE.InstancedBufferAttribute; exp?: THREE.InstancedBufferAttribute }
  const meshes: Mesh[][] = [], rest: THREE.Vector3[][] = [];
  // Expressions : rangs des sommets animés et écarts partagés (sourire, surprise) ; la fermeture des paupières est propre à chaque profil
  const MO = META.mo, moIdx = view(Uint16Array, MO.idx), moBl = view(Uint16Array, MO.bl), moCh = MO.ch.map(c => ({ d: view(Int8Array, c[0] as number[]), sc: c[1] as number, n: view(Int8Array, c[2] as number[]), nsc: c[3] as number }));
  const MW = 64 * 6, MH = Math.ceil(moIdx.length / 64), eyeIdx = [view(Uint16Array, MO.eyeL), view(Uint16Array, MO.eyeR)];
  META.profiles.forEach((pm, pi) => {
    const nV = nC + pm.nE, pq = view(Int16Array, pm.pos), nq = view(Int8Array, pm.nrm), euv = view(Uint8Array, pm.euv), ebi = view(Uint8Array, pm.ebi), ebw = view(Uint8Array, pm.ebw), eh = view(Uint8Array, pm.eh);
    // Ajouts (revers, chaussures, chevelure, lunettes) : sommets propres au profil, listes de triangles partagées (indices locaux)
    const part = (k: number, hair: boolean) => pm.eparts.flatMap(q => q[k] < 0 || (q[0] >= pm.hOff) !== hair ? [] : Array.from(view(Uint16Array, META.eblocks[q[k]]), v => v + nC + q[0]));
    const eidx = [1, 2].map(k => [part(k, false), part(k, true)]);     // par niveau : ajouts du corps, puis chevelure (toujours en fin de liste)
    const pos = new Float32Array(nV * 3), nrm = new Float32Array(nV * 3), U = new Float32Array(nV * 2), UF = new Float32Array(nV * 2), U2 = new Float32Array(nV * 2), FW = new Float32Array(nV), BI = new Float32Array(nV * 4), BW = new Float32Array(nV * 4);
    for (let i = 0; i < nV; i++) {
      for (let k = 0; k < 3; k++) { pos[i * 3 + k] = pq[i * 3 + k] / 32767 * 1.25 + (k === 1 ? 1 : 0); nrm[i * 3 + k] = nq[i * 3 + k] / 127; }
      if (i < nC) { U[i * 2] = uv[i * 2] / 65535; U[i * 2 + 1] = uv[i * 2 + 1] / 65535; U2[i * 2] = uv2[i * 2] / 65535; U2[i * 2 + 1] = uv2[i * 2 + 1] / 65535; FW[i] = fw[i] / 255; for (let k = 0; k < 4; k++) { BI[i * 4 + k] = bi[i * 4 + k]; BW[i * 4 + k] = bw[i * 4 + k] / 255; } }
      else { const e = i - nC; U[i * 2] = euv[e * 2] / 255; U[i * 2 + 1] = euv[e * 2 + 1] / 255; if (e < pm.nES) { BI[i * 4] = ebi[e * 2]; BI[i * 4 + 1] = ebi[e * 2 + 1]; BW[i * 4] = ebw[e] / 255; BW[i * 4 + 1] = 1 - BW[i * 4]; } else { BI[i * 4] = B.head; BW[i * 4] = 1; }
        // chevelure : aFw négatif = -(1 + coupe), aUv2.x = position le long de la mèche (voir HAIR_FRAG)
        if (e >= pm.hOff) { const h = e - pm.hOff; U2[i * 2] = eh[h * 2] / 80; FW[i] = -1 - eh[h * 2 + 1] / 255; } }
    }
    // De loin la chevelure est pleine et unie : elle prend la teinte moyenne des mèches, peinte à droite de l'échantillon de cheveux
    UF.set(U); for (let i = nC + pm.hOff; i < nV; i++) UF[i * 2] = HAIR_FAR_U;
    const MI = new Float32Array(nV).fill(-1), md = new Float32Array(MW * MH * 4), bl = view(Int8Array, pm.bl[0] as number[]), blS = pm.bl[1] as number, bn = view(Int8Array, pm.bl[2] as number[]), bnS = pm.bl[3] as number;
    // par sommet animé, six texels : positions (paupières, sourire, surprise) puis normales dans le même ordre
    moIdx.forEach((v, m) => { MI[v] = m; for (let c = 0; c < 2; c++) for (let k = 0; k < 3; k++) { md[(m * 6 + 1 + c) * 4 + k] = moCh[c].d[m * 3 + k] * moCh[c].sc * pm.ms; md[(m * 6 + 4 + c) * 4 + k] = moCh[c].n[m * 3 + k] * moCh[c].nsc; } });
    moBl.forEach((m, j) => { for (let k = 0; k < 3; k++) { md[m * 24 + k] = bl[j * 3 + k] * blS; md[(m * 6 + 3) * 4 + k] = bn[j * 3 + k] * bnS; } });
    eyeIdx.forEach((a, s) => a.forEach(v => { MI[v] = -2 - s; }));
    const morph = new THREE.DataTexture(md, MW, MH, THREE.RGBAFormat, THREE.FloatType); morph.needsUpdate = true;
    rest.push(pm.joints.map(j => new THREE.Vector3(j[0], j[1], j[2])));
    const body = load(BODY[pi]), face = load(FACE[pi]);
    meshes.push([0, 1].map(lod => {
      const g = new THREE.BufferGeometry(), a = (arr: Float32Array, s: number) => new THREE.BufferAttribute(arr, s);
      g.setAttribute('position', a(pos, 3)); g.setAttribute('normal', a(nrm, 3)); g.setAttribute('uv', a(lod ? UF : U, 2)); g.setAttribute('aUv2', a(U2, 2)); g.setAttribute('aFw', a(FW, 1)); g.setAttribute('aBi', a(BI, 4)); g.setAttribute('aBw', a(BW, 4));
      let exp: THREE.InstancedBufferAttribute | undefined; if (lod === 0) { g.setAttribute('aMi', a(MI, 1)); exp = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); g.setAttribute('aExp', exp); }
      const eb = eidx[lod][0], eh2 = eidx[lod][1], nB = idx[lod].length + eb.length;
      const ix = new Uint16Array(nB + eh2.length); ix.set(idx[lod]); ix.set(eb, idx[lod].length); ix.set(eh2, nB); g.setIndex(new THREE.BufferAttribute(ix, 1));
      const split = lod === 0 && eh2.length > 0; if (split) { g.addGroup(0, nB, 0); g.addGroup(nB, eh2.length, 1); }
      const shirt = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3); g.setAttribute('aShirt', shirt);
      const data = new Float32Array(NB * 3 * n * 4), bones = new THREE.DataTexture(data, NB * 3, n, THREE.RGBAFormat, THREE.FloatType); bones.needsUpdate = true;
      const mat = new THREE.MeshStandardMaterial({ map: body, roughness: 0.74, metalness: 0, envMapIntensity: 0.55 });
      if (lod === 0) mat.defines = { ...mat.defines, FACE_MORPH: '' };
      patch(mat, bones, sh => {
        if (lod === 0) { sh.uniforms.uMorph = { value: morph }; sh.uniforms.uEye = { value: pm.eyes.map(e => new THREE.Vector3(...e)) }; }
        sh.uniforms.uFace = { value: face }; sh.uniforms.uMask = { value: mask }; sh.uniforms.uSel = { value: new THREE.Vector2(pm.long ? 0 : 1, pm.long ? 1 : 0) };
        sh.fragmentShader = 'uniform sampler2D uFace; uniform sampler2D uMask; uniform vec2 uSel; varying vec2 vUv2; varying float vFw; varying vec3 vShirt;\n' + sh.fragmentShader.replace('#include <map_fragment>', `
	float fwc = max( vFw, 0.0 );
	vec3 pc = mix( texture2D( map, vMapUv ).rgb, texture2D( uFace, vUv2 ).rgb, fwc );
	float sm = dot( texture2D( uMask, vMapUv ).rg, uSel ) * ( 1.0 - fwc );
	diffuseColor.rgb *= pc * mix( vec3( 1.0 ), vShirt, sm );`);
      }, lod ? 'c' : 'cm');
      let hairMat: THREE.MeshStandardMaterial | null = null;
      if (split) {
        hairMat = new THREE.MeshStandardMaterial({ map: body, roughness: 0.74, metalness: 0, envMapIntensity: 0.55 }); const H = pm.hair;
        patch(hairMat, bones, sh => {
          sh.uniforms.uHc = { value: new THREE.Vector3(...H.c) }; sh.uniforms.uHa = { value: new THREE.Vector3(...H.a) }; sh.uniforms.uHb = { value: new THREE.Vector3(...H.b) }; sh.uniforms.uHair = { value: new THREE.Vector3(H.curl, H.shine, H.mix) };
          sh.fragmentShader = HAIR_FRAG + sh.fragmentShader.replace('#include <map_fragment>', '\n\tdiffuseColor.rgb *= hairColor( texture2D( map, vMapUv ).rgb );');
        }, 'h');
      }
      const im = new THREE.InstancedMesh(g, hairMat ? [mat, hairMat] : mat, n); im.count = 0; im.frustumCulled = false; im.castShadow = lod === 0; im.receiveShadow = false;
      if (lod === 0) { const dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); patch(dm, bones); im.customDepthMaterial = dm; }
      scene.add(im); return { im, bones, data, shirt, exp };
    }));
  });
  const shadow = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.15, 1.0).rotateX(-Math.PI / 2).translate(0, 0.03, 0), new THREE.MeshBasicMaterial({ map: blob, transparent: true, depthWrite: false, opacity: 0.45 }), n);
  shadow.frustumCulled = false; shadow.count = 0; scene.add(shadow);

  // État par personne
  const nearIdx = new Int32Array(NEAR_MAX), nearKey = new Float64Array(NEAR_MAX);
  const prof = new Int8Array(n), vis = new Uint8Array(n), px = new Float32Array(n), pz = new Float32Array(n), ph_ = new Float32Array(n), col = new Float32Array(n * 3), mats = new Float32Array(n * NB * 12);
  const cyc = new Float32Array(n), spd = new Float32Array(n), lastT = new Float64Array(n).fill(-1e9), lx = new Float32Array(n), ly = new Float32Array(n), prevTilt = new Float32Array(n), fallen = new Uint8Array(n), ext = new Float32Array(n), rise = new Float32Array(n), upOut = new Float32Array(n), hv = new Float32Array(n), omS = new Float32Array(n), roll = new Float32Array(n), pit = new Float32Array(n), fallT = new Float32Array(n).fill(-1), landT = new Float32Array(n), airF = new Float32Array(n), stl = new Float32Array(n), stopA = new Float32Array(n), dbgUp = new Float32Array(n).fill(-1), hugA = new Float32Array(n), lullA = new Float32Array(n), snap = new Uint8Array(n);
  const probes = new Map<number, Float32Array>();   // tests : articulations (repère du personnage), cap, roulis, tangage, puis bassin dessiné dans le monde (x, hauteur, y)
  // Visage, par personne : [paupières, sourire, surprise, regard codé], prochain clignement, cible du regard (lacet, NaN = personne à regarder)
  const fx = new Float32Array(n * 4), gz = new Float32Array(n * 2), gzT = new Float32Array(n).fill(NaN), blinkAt = new Float64Array(n).fill(-1e9), blinkN = new Uint16Array(n), fTilt = new Float32Array(n), shockT = new Float32Array(n), smileTo = new Float64Array(n).fill(-1e9), forced: (number[] | undefined)[] = [];
  const BLINK = 0.13, hash = (i: number, k: number) => { const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };
  // Correction de pose de repos, par profil : amène chaque os de notre pose en A sur la pose en T des clips (les rotations des clips sont relatives à celle-ci)
  const corr = rest.map(R => META.bones.map((_, b) => { const d = ANIM.dirs[b], kid = META.parent.indexOf(b); return d ? new THREE.Quaternion().setFromUnitVectors(R[kid].clone().sub(R[b]).normalize(), new THREE.Vector3(d[0], d[1], d[2])) : new THREE.Quaternion(); }));
  for (const C of corr) { C[B.hand_l].copy(C[B.lowerarm_l]); C[B.hand_r].copy(C[B.lowerarm_r]); C[B.ball_l].copy(C[B.foot_l]); C[B.ball_r].copy(C[B.foot_r]); }
  // Bras du câlin (calculés, le pack n'a pas de clip) : rotations qui amènent bras et avant-bras de la pose de repos à la verticale
  const q0 = rest.map(R => {
    const arc = (a: number, b: number) => new THREE.Quaternion().setFromUnitVectors(R[b].clone().sub(R[a]).normalize(), new THREE.Vector3(0, -1, 0));
    return { uL: arc(B.upperarm_l, B.lowerarm_l), fL: arc(B.lowerarm_l, B.hand_l), uR: arc(B.upperarm_r, B.lowerarm_r), fR: arc(B.lowerarm_r, B.hand_r) };
  });
  // Rayon approximatif du corps autour de chaque os, pour poser au sol une personne allongée
  const RAD = META.bones.map(nm => /pelvis|spine/.test(nm) ? 0.09 : /head/.test(nm) ? 0.1 : /neck|clav|thigh/.test(nm) ? 0.07 : 0.045);
  const Q = Array.from({ length: NB }, () => new THREE.Quaternion()), P = Array.from({ length: NB }, () => new THREE.Vector3());
  const e = new THREE.Euler(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), qc = new THREE.Quaternion(), v = new THREE.Vector3(), M = new THREE.Matrix4(), Rm = new THREE.Matrix4(), T = new THREE.Matrix4(), c = new THREE.Color(), ONE = new THREE.Vector3(1, 1, 1);
  const eul = (out: THREE.Quaternion, rx: number, ry: number, rz: number) => out.setFromEuler(e.set(rx, ry, rz, 'YXZ'));
  const sstep = (a: number, b: number, x: number) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
  // Mélange de clips : somme pondérée des rotations (même hémisphère), du bassin et de la garde au sol
  const acc = new Float32Array(FS); let wsum = 0;
  const add = (cl: Clip, f: number, w: number) => {
    if (w < 0.002) return;
    let i0 = Math.floor(f), fr = f - i0, i1 = i0 + 1;
    if (cl.loop) { i0 = ((i0 % cl.n) + cl.n) % cl.n; i1 = (i0 + 1) % cl.n; } else if (i0 >= cl.n - 1) { i0 = i1 = cl.n - 1; fr = 0; } else if (i0 < 0) { i0 = i1 = 0; fr = 0; }
    const d = cl.data, o0 = i0 * FS, o1 = i1 * FS;
    for (let k = 0; k < NB * 4; k += 4) {
      const x0 = d[o0 + k], y0 = d[o0 + k + 1], z0 = d[o0 + k + 2], w0 = d[o0 + k + 3]; let x1 = d[o1 + k], y1 = d[o1 + k + 1], z1 = d[o1 + k + 2], w1 = d[o1 + k + 3];
      if (x0 * x1 + y0 * y1 + z0 * z1 + w0 * w1 < 0) { x1 = -x1; y1 = -y1; z1 = -z1; w1 = -w1; }
      const x = x0 + (x1 - x0) * fr, y = y0 + (y1 - y0) * fr, z = z0 + (z1 - z0) * fr, ww = w0 + (w1 - w0) * fr;
      const s = wsum > 0 && x * acc[k] + y * acc[k + 1] + z * acc[k + 2] + ww * acc[k + 3] < 0 ? -w : w;
      acc[k] += x * s; acc[k + 1] += y * s; acc[k + 2] += z * s; acc[k + 3] += ww * s;
    }
    for (let k = NB * 4; k < FS; k++) acc[k] += (d[o0 + k] + (d[o1 + k] - d[o0 + k]) * fr) * w;
    wsum += w;
  };

  // Visage : clignements irréguliers (toutes les 2 à 6 s, 130 ms, parfois doublés), sourire pendant le câlin et la léthargie (yeux mi-clos),
  // surprise au choc (coup, plaquage, renversé), regard qui se pose sur la personne la plus proche ou flâne. Tiré d'un hachage par personne : ni Math.random ni état partagé.
  const face = (i: number, q: Pose, t: number, dt: number, fresh: boolean) => {
    const o = i * 4, ease = (k: number) => fresh ? 1 : 1 - Math.exp(-dt * k), act = q.act ?? 0, at = q.actT ?? -1;
    // surprise : au coup reçu ou tant que le corps bascule, une seconde au plus ; une personne à terre retrouve un visage calme et cligne normalement
    const tilt = q.tilt ?? 0, falling = !fresh && tilt > fTilt[i] + 1e-4; fTilt[i] = tilt;
    const hit = ((act === ACT_HIT || act === ACT_DOWN) && at >= 0 && at < 0.9) || (falling && act !== ACT_DUO_B) || (act === ACT_DUO_B && at >= 0.25 && at < 0.75);   // prise au sol : surprise à l'amenée seulement, visage calme une fois à terre
    shockT[i] = hit ? shockT[i] + dt : 0;
    const shock = hit && shockT[i] < 1 ? 1 : 0;
    // sourire : tenu pendant toute la léthargie pour les deux (le geste du câlin ne dure que 0,9 s)
    if (q.hug) smileTo[i] = t + HUG_MS / 1000; if (t < smileTo[i] - HUG_MS / 1000 - 1) smileTo[i] = -1e9;
    const happy = t < smileTo[i] ? 1 : q.lull ? 0.8 : 0;
    fx[o + 2] += (shock - fx[o + 2]) * ease(shock ? 30 : 3);
    const sm = happy * (1 - fx[o + 2]); fx[o + 1] += (sm - fx[o + 1]) * ease(sm > fx[o + 1] ? 7 : 1.1);
    let b0 = blinkAt[i], bl = 0; if (!(t > b0 - 8 && t < b0 + 8)) { blinkN[i] = 0; b0 = blinkAt[i] = t + 0.4 + 4 * hash(i, 0); }
    const u = t - b0;
    if (u >= BLINK) { const h = hash(i, ++blinkN[i]); blinkAt[i] = b0 + (h < 0.12 ? 0.3 : 2 + 4 * hash(i + 0.5, blinkN[i])); }
    else if (u >= 0) bl = sstep(0, 0.045, u) * (1 - sstep(0.065, BLINK, u));
    fx[o] = Math.max(bl, 0.9 * lullA[i]) * (1 - 0.9 * fx[o + 2]);
    // regard : vers la cible trouvée au dernier commit, sinon petites saccades de flânerie ; baissé pendant la léthargie
    const slot = Math.floor(t / 2.3 + i * 0.37), tg = gzT[i], idle = hash(i, slot + 40) < 0.6;
    const ty = tg === tg ? tg : idle ? 0 : (hash(i, slot + 80) - 0.5) * 0.36, tp = q.lull ? -0.12 : tg === tg || idle ? 0 : (hash(i, slot + 120) - 0.5) * 0.1, k = ease(22);
    gz[i * 2] += (ty - gz[i * 2]) * k; gz[i * 2 + 1] += (tp - gz[i * 2 + 1]) * k;
    fx[o + 3] = Math.round(gz[i * 2] / 0.005) + 128 + (Math.round(gz[i * 2 + 1] / 0.005) + 128) / 256;
  };

  return {
    ready: Promise.all(pending).then(() => undefined),
    expr(i, v) { forced[i] = v; return fx.subarray(i * 4, i * 4 + 4); },
    profileOf: i => prof[i],
    limit() { /* le nombre d'instances est recalculé à chaque image */ },
    look(i, profile, shirt) { prof[i] = ((profile % PROFILE_COUNT) + PROFILE_COUNT) % PROFILE_COUNT; c.setHex(shirt); col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; },
    hide(i) { vis[i] = 0; },
    shown(i) { return vis[i] !== 0; },
    probe(i) { if (i < 0) { probes.clear(); return new Float32Array(NB * 3 + 6); } let a = probes.get(i); if (!a) { a = new Float32Array(NB * 3 + 6); probes.set(i, a); } return a; },
    debug(i, cycle, up) { cyc[i] = cycle; snap[i] = 1; dbgUp[i] = up ?? -1; },
    pose(i, q, t) {
      const pf = prof[i], R = rest[pf], C = corr[pf], hipH = R[B.pelvis].y, tilt = q.tilt ?? 0;
      // Temps écoulé et distance parcourue depuis la dernière image de cette personne
      let dt = t - lastT[i]; const fresh = !(dt >= 0 && dt < 0.5) || snap[i] === 1; lastT[i] = t; snap[i] = 0; dt = fresh ? 0 : Math.min(dt, 0.1);
      let dist = Math.hypot(q.x - lx[i], q.y - ly[i]); if (fresh || dist > 1.5) dist = 0;
      const ease = (k: number) => fresh ? 1 : 1 - Math.exp(-dt * k);
      // Cap affiché. En déplacement (part « go ») c'est le cap de la simulation, qui tourne déjà progressivement vers la direction de marche : pas de second retard.
      // Sur place, où la simulation tourne d'un coup (câlin, visée), il le rejoint à vitesse bornée ; à terre ou pendant un geste il le suit de près.
      const act = q.act ?? 0, at = q.actT ?? -1, quick = tilt > 0.02 || (act !== 0 && at >= 0 && at < 0.6); let turned = 0;
      if (fresh) { hv[i] = q.h; omS[i] = roll[i] = pit[i] = stl[i] = 0; fallT[i] = -1; }
      else if (dt > 1e-4) {
        const dh = Math.atan2(Math.sin(q.h - hv[i]), Math.cos(q.h - hv[i])), go = quick ? 0 : sstep(0.3, 1, q.speed), k = 1 - Math.exp(-dt * (quick ? 30 : TURN_GAIN)), cap = (quick ? 26 : TURN_MAX + 90 * go) * dt;
        turned = Math.max(-cap, Math.min(cap, dh * (k + (1 - k) * go))); hv[i] += turned; omS[i] += (turned / dt - omS[i]) * ease(12);
      }
      if ((q.x - lx[i]) * Math.cos(hv[i]) + (q.y - ly[i]) * Math.sin(hv[i]) < 0) dist = -dist;   // à reculons : le cycle de pas remonte, les pieds restent posés
      lx[i] = q.x; ly[i] = q.y;
      // Vitesse lissée (elle monte plus vite qu'elle ne retombe : au départ les pieds partent avec le corps) ; sa dérivée donne l'élan
      const sp0 = spd[i]; spd[i] += (q.speed - sp0) * ease(q.speed > sp0 ? 16 : 9); hugA[i] += ((q.hug ? 1 : 0) - hugA[i]) * ease(9); lullA[i] += ((q.lull ? 1 : 0) - lullA[i]) * ease(4);
      const sp = spd[i], gain = dt > 1e-4 ? (sp - sp0) / dt : 0;
      // Marche et course : le cycle avance avec la distance parcourue (une foulée du clip = sa longueur réelle à l'échelle du profil), les pieds ne glissent donc pas
      // Trois allures : marche, petite foulée, sprint (gardé pour la vitesse de pointe), fondues deux à deux sur des plages de vitesse étroites
      const vW = WALK.speed * hipH, vJ = JOG.speed * hipH, vR = RUN.speed * hipH, u1 = sstep(1.55 * vW, 0.74 * vJ, sp), u2 = sstep(1.3 * vJ, 0.86 * vR, sp);
      const wW = 1 - u1, wJ = u1 * (1 - u2), wR = u1 * u2, stride = vW * WALK.dur * wW + vJ * JOG.dur * wJ + vR * RUN.dur * wR;
      // Arrêt : la pose de marche ne se fige pas ; pendant STOP_S elle passe au piétinement sur place (même phase, pas très courts), qui ramène le pied resté
      // en arrière à côté de l'autre (le cycle continue jusqu'au passage des pieds, phases 0,25 et 0,75), puis se fond dans l'attente
      const going = sstep(0.08, 0.5 * vW, sp), halt = q.speed < 0.25;
      stl[i] = halt ? Math.max(0, stl[i] - dt / STOP_S) : going; stopA[i] += ((halt ? 1 : 0) - stopA[i]) * ease(14);
      const move = halt ? Math.max(going * (1 - stopA[i]), sstep(0, 1, stl[i])) : going, turnW = sstep(0.8, 2.6, Math.abs(omS[i])) * (1 - move);
      let adv = dist / stride;
      // Sur place : le corps qui tourne piétine (le cycle avance avec l'angle parcouru)
      if (turnW > 0.01) adv += Math.min(Math.abs(turned) / TURN_CYCLE, 2.3 * dt) * (1 - move);
      else if (halt && move > 0.03) { const c5 = cyc[i] % 0.5; adv += Math.min(c5 <= 0.25 ? 0.25 - c5 : 0.75 - c5, dt * 2.2); }
      cyc[i] = (cyc[i] + adv + 1) % 1;
      // Renversé : chute (clip « vol » si la personne est projetée, sinon fondu vers la pose allongée), puis clip « se relever » calé sur le redressement
      // de la simulation (tilt qui redescend en GETUP_S). États : 0 debout, 1 tombe ou reste à terre, 2 se relève. Le passage de l'un à l'autre se fait avec
      // une marge sur l'extremum de tilt (ext : le plus haut atteint à terre, le plus bas atteint en se relevant), jamais sur la comparaison de deux images
      // voisines : une image rendue sans pas de simulation (tilt identique) ne change donc pas d'état.
      const duo = (act === ACT_DUO_A || act === ACT_DUO_B) && at >= 0 && q.ax !== undefined;
      const tk = duo || (act === ACT_DOWN && at >= 0 && at < DOWN_LEN);   // plaquage reçu : c'est son clip qui joue la chute, jamais celui de la voiture
      if (dbgUp[i] >= 0) { fallen[i] = 2; rise[i] = dbgUp[i]; dbgUp[i] = -1; ext[i] = tilt; }
      else {
        const st = fallen[i];
        if (fresh) { fallen[i] = tilt > 0.05 ? 1 : 0; ext[i] = tilt; }   // apparaît déjà à terre : pose allongée, sans rejouer de chute
        else if (st === 0) { if (tilt > 0.05) { fallen[i] = 1; ext[i] = tilt; fallT[i] = 0; landT[i] = -1; } }
        else if (tilt <= 1e-3 || prevTilt[i] - tilt >= 0.5) fallen[i] = 0;   // debout (ou remis debout d'un coup)
        else if (st === 1) { if (tilt > ext[i]) ext[i] = tilt; else if (tilt < ext[i] - 0.02) { fallen[i] = 2; ext[i] = tilt; } }
        else if (tilt < ext[i]) ext[i] = tilt; else if (tilt > ext[i] + 0.06) { fallen[i] = 1; ext[i] = tilt; fallT[i] = 0; landT[i] = -1; }   // renversé de nouveau en se relevant
        if (fallen[i] === 2) rise[i] = 1 - tilt / (Math.PI / 2);
      }
      if (fallen[i] !== 1 || tk) fallT[i] = -1; else if (fallT[i] >= 0) fallT[i] += dt;
      prevTilt[i] = tilt;
      // La simulation rend la main avant la fin du relevé (GETUP_FREE) : dès que la personne repart, le clip s'efface en 0,2 s au profit de la marche (sans retour
      // en arrière si elle s'arrête de nouveau), elle ne glisse donc pas accroupie
      upOut[i] = fallen[i] !== 2 ? 0 : upOut[i] > 0 || (rise[i] > 0.5 && q.speed > 0.25) ? upOut[i] + (1 - upOut[i]) * ease(10) : 0;
      const sol = fallen[i] === 1 ? sstep(0, 1, tilt / (Math.PI / 2)) : fallen[i] === 2 ? (1 - sstep(0.82, 1, rise[i])) * (1 - upOut[i]) : 0;
      // Gestes : clip, image et poids
      let gc: Clip | undefined, gf = 0, gw = 0;
      if ((act === ACT_PUNCH_R || act === ACT_PUNCH_L) && at >= 0 && at < PUNCH_LEN) {
        const [cl, map] = PUNCH[act - 1]; let k = 1; while (map[k][0] < at) k++;
        gc = cl; gf = map[k - 1][1] + (map[k][1] - map[k - 1][1]) * (at - map[k - 1][0]) / (map[k][0] - map[k - 1][0]); gw = sstep(0, 0.09, at) * (1 - sstep(PUNCH_LEN - 0.14, PUNCH_LEN, at)) * (1 - sol);
      } else if (act === ACT_HIT && at >= 0 && at < HIT_LEN) { gc = HIT; gf = Math.min(HIT.n - 1, at * 0.7 * (HIT.n - 1) / HIT.dur); gw = 0.8 * sstep(0, 0.06, at) * (1 - sstep(HIT_LEN - 0.3, HIT_LEN, at)) * (1 - sol); }
      // Gestes du corps entier (plaquage) : clip, image, poids, et part « allongée » de l'appui au sol
      let fc: Clip | undefined, ff = 0, fw = 0, flay = 0;
      if (act === ACT_TAKE && at >= 0 && at < TAKE_LEN) { fc = PUSH; ff = at * 1.5; fw = sstep(0.08, TAKE_S, at) * (1 - sstep(TAKE_LEN - 0.38, TAKE_LEN, at)) * (1 - sol); }
      else if (act === ACT_DOWN && at >= 0 && at < DOWN_LEN) { fc = FALL; let k = 1; while (k < FALL_MAP.length - 1 && FALL_MAP[k][0] < at) k++;
        ff = Math.min(FALL.n - 1, FALL_MAP[k - 1][1] + (FALL_MAP[k][1] - FALL_MAP[k - 1][1]) * (at - FALL_MAP[k - 1][0]) / (FALL_MAP[k][0] - FALL_MAP[k - 1][0])); fw = sstep(0, 0.1, at) * (1 - sstep(FALL_END, DOWN_LEN, at)); flay = sstep(4.5, 6.5, ff); }
      else if (duo && act === ACT_DUO_B) { fc = DUO_B; ff = at * PRISE.fps; fw = sstep(0, 0.12, at) * (1 - sstep(DUO_FREE, DUO_FREE + 0.3, at)); flay = sstep(0.35, 0.7, at); }
      else if (duo) { const f = at * PRISE.fps, two = f >= PRISE.ctrl; fc = two ? DUO_A2 : DUO_A; ff = two ? f - PRISE.ctrl : f;
        fw = sstep(0, 0.12, at) * (1 - sstep(DUO_END - 0.25, DUO_END, at)) * (q.aw ?? 1); flay = sstep(0.5, 0.8, at) * (1 - sstep(DUO_END - 1.3, DUO_END - 0.7, at)); }
      else if (fallT[i] >= 0) {   // projeté par une voiture : départ sur l'horloge, pose en l'air tenue tant que le corps vole, réception dès qu'il touche le sol
        const ft = fallT[i]; let f = 0.6 + Math.min(1, ft / FLY_UP_S) * (FLY_AIR - 0.6) + Math.min(1.2, Math.max(0, ft - FLY_UP_S) * 1.5), fade = 1;
        if (landT[i] < 0 && ft >= FLY_UP_S && (q.lift ?? 0) < 0.04) { landT[i] = ft; airF[i] = f; }
        if (landT[i] >= 0) { const u = ft - landT[i]; f = u < FLY_LAND_S ? airF[i] + (FLY_LAND - airF[i]) * u / FLY_LAND_S : Math.min(FLY.n - 1, FLY_LAND + (u - FLY_LAND_S) * (FLY.n - 1 - FLY_LAND) / FLY_REST_S);
          fade = 1 - sstep(FLY_LAND_S + FLY_REST_S, FLY_LAND_S + FLY_REST_S + 0.3, u); if (fade <= 0) fallT[i] = -1; }
        fc = FLY; ff = f; fw = sstep(0, 0.08, ft) * fade; flay = sstep(1.2, 3, f);
      }
      if (!fc && act === ACT_KICK && at >= 0 && at < KICK_LEN) { fc = KICK; ff = at / KICK.dur * (KICK.n - 1); fw = sstep(0, 0.08, at) * (1 - sstep(KICK_LEN - 0.1, KICK_LEN, at)) * (1 - sol); }
      const rest1 = 1 - fw, lay = sol * rest1 + flay * fw;
      const lull = 0.3 * lullA[i], live = (1 - sol) * (1 - lull) * rest1, idle = IDLES[IDLE_OF[i % IDLE_OF.length]];
      acc.fill(0); wsum = 0;
      add(idle, (t * (0.85 + (i % 5) * 0.06) + i * 1.37) / idle.dur * idle.n, live * (1 - move) * (1 - turnW));
      add(STEP, cyc[i] * STEP.n, live * ((1 - move) * turnW + move * stopA[i]));
      const gait = live * move * (1 - stopA[i]);
      add(WALK, cyc[i] * WALK.n, gait * wW);
      add(JOG, cyc[i] * JOG.n, gait * wJ);
      add(RUN, cyc[i] * RUN.n, gait * wR);
      add(LULL, (t + i) / LULL.dur * LULL.n, (1 - sol) * lull * rest1);
      add(UP, fallen[i] === 2 ? rise[i] * (UP.n - 1) : 0, sol * rest1);
      if (fc) add(fc, ff, fw);
      for (let b = 0; b < NB; b++) { const k = b * 4; Q[b].set(acc[k], acc[k + 1], acc[k + 2], acc[k + 3]).normalize().multiply(C[b]); }
      if (gc && gw > 0) {
        const d = gc.data, i0 = Math.min(gc.n - 1, Math.floor(gf)), i1 = Math.min(gc.n - 1, i0 + 1), fr = gf - i0;
        for (let b = B.spine_01; b <= B.hand_r; b++) { const k0 = i0 * FS + b * 4, k1 = i1 * FS + b * 4; qa.set(d[k0], d[k0 + 1], d[k0 + 2], d[k0 + 3]); qb.set(d[k1], d[k1 + 1], d[k1 + 2], d[k1 + 3]); Q[b].slerp(qa.slerp(qb, fr).multiply(C[b]), gw); }
      }
      // Prise au sol : souffle et effort, un léger va-et-vient du buste (plus rapide chez la personne tenue)
      if (duo && flay > 0.5) { eul(qa, 0, 0, (act === ACT_DUO_A ? 0.02 * Math.sin(t * 2.6) : 0.014 * Math.sin(t * 4.4 + 1)) * fw * flay); for (let b = B.spine_02; b <= B.hand_r; b++) Q[b].premultiply(qa); }
      // Élan : le buste part en avant quand la personne accélère et se redresse en arrière quand elle freine (le reste est porté par la racine, plus bas)
      const up1 = (1 - lay) * (1 - hugA[i]);
      pit[i] += (Math.max(-0.2, Math.min(0.24, gain * 0.011)) * up1 - pit[i]) * ease(9);
      roll[i] += (Math.max(-1, Math.min(1, sp * omS[i] * 0.05 / (0.03 + 0.036 * sp))) * (0.03 + 0.036 * sp) * up1 - roll[i]) * ease(8);
      if (Math.abs(pit[i]) > 0.004) { eul(qa, 0, 0, -pit[i] * 0.55); for (let b = B.spine_01; b <= B.hand_r; b++) Q[b].premultiply(qa); }
      const o4 = NB * 4; P[B.pelvis].set(R[B.pelvis].x + acc[o4] * hipH / wsum, R[B.pelvis].y + acc[o4 + 1] * hipH / wsum, R[B.pelvis].z + acc[o4 + 2] * hipH / wsum);
      // Câlin : les deux bras se tendent vers l'avant (calculé), en fondu sur la pose du clip
      if (hugA[i] > 0.01) {
        const z0 = q0[pf]; qa.copy(Q[B.spine_03]);
        for (const side of [1, -1]) {
          const L = side < 0, up = L ? B.upperarm_l : B.upperarm_r, lo = L ? B.lowerarm_l : B.lowerarm_r, ha = L ? B.hand_l : B.hand_r;
          eul(qb, side * 0.2, 0, 1.25); qc.copy(qa).multiply(qb); Q[up].slerp(qb.copy(qc).multiply(L ? z0.uL : z0.uR), hugA[i]);
          eul(qb, 0, side * -0.85, 0.35); qc.multiply(qb).multiply(L ? z0.fL : z0.fR); Q[lo].slerp(qc, hugA[i]); Q[ha].slerp(qc, hugA[i]);
        }
      }
      // Positions le long de la chaîne, puis appui : debout, le pied le plus bas est à la hauteur voulue par le clip ; allongé, rien ne passe sous le sol
      for (let b = 1; b < NB; b++) { const pa = META.parent[b]; P[b].copy(v.copy(R[b]).sub(R[pa]).applyQuaternion(Q[pa])).add(P[pa]); }
      let feet = 1e9, low = 0;
      for (const f of [B.foot_l, B.ball_l, B.foot_r, B.ball_r]) feet = Math.min(feet, P[f].y - R[f].y);
      if (lay > 0) for (let b = 0; b < NB; b++) low = Math.min(low, P[b].y - RAD[b]);
      const dy = (feet - acc[o4 + 3] * hipH / wsum) * (1 - lay) + low * lay;
      for (let b = 0; b < NB; b++) P[b].y -= dy;
      const pr = probes.get(i);
      if (pr) { for (let b = 0; b < NB; b++) P[b].toArray(pr, b * 3); pr[NB * 3] = hv[i]; pr[NB * 3 + 1] = roll[i]; pr[NB * 3 + 2] = pit[i]; }
      // Racine. Prise au sol : celle que le jeu impose, au poids du clip (au départ et à la fin elle rejoint la position de la simulation sans que le corps bouge)
      let rx = q.x, ry = q.y, rh = hv[i];
      if (duo) { rx += (q.ax! - rx) * fw; ry += (q.ay! - ry) * fw; rh += Math.atan2(Math.sin(q.ah! - rh), Math.cos(q.ah! - rh)) * fw; }
      // Racine : position, cap affiché, et inclinaison du corps entier autour du point d'appui (penché vers l'intérieur du virage, un peu vers l'avant à l'accélération)
      Rm.makeRotationFromQuaternion(eul(qa, -roll[i], rh, -pit[i] * 0.45)); Rm.setPosition(rx, q.lift ?? 0, -ry);
      if (pr) { v.copy(P[B.pelvis]).applyMatrix4(Rm); pr[NB * 3 + 3] = v.x; pr[NB * 3 + 4] = v.y; pr[NB * 3 + 5] = -v.z; }
      const o = i * NB * 12;
      for (let b = 0; b < NB; b++) {
        M.compose(P[b], Q[b], ONE); T.makeTranslation(-R[b].x, -R[b].y, -R[b].z); M.multiply(T).premultiply(Rm);
        const m = M.elements, k = o + b * 12;
        mats[k] = m[0]; mats[k + 1] = m[4]; mats[k + 2] = m[8]; mats[k + 3] = m[12]; mats[k + 4] = m[1]; mats[k + 5] = m[5]; mats[k + 6] = m[9]; mats[k + 7] = m[13]; mats[k + 8] = m[2]; mats[k + 9] = m[6]; mats[k + 10] = m[10]; mats[k + 11] = m[14];
      }
      vis[i] = 1; px[i] = rx; pz[i] = -ry; ph_[i] = rh;
      if (duo) {   // l'ombre au sol suit le bassin (la racine est fixe, le corps s'en éloigne) ; tests : articulations ramenées au repère de la simulation (position et cap), comme hors de la prise
        v.copy(P[B.pelvis]).applyMatrix4(Rm); px[i] = v.x; pz[i] = v.z;
        if (pr) { const ch = Math.cos(hv[i]), sh = Math.sin(hv[i]); for (let b = 0; b < NB; b++) { v.copy(P[b]).applyMatrix4(Rm); const dx = v.x - q.x, dz = v.z + q.y; pr[b * 3] = dx * ch - dz * sh; pr[b * 3 + 1] = v.y; pr[b * 3 + 2] = dx * sh + dz * ch; } }
      }
      face(i, q, t, dt, fresh);
    },
    commit(cx, cz, first = n) {
      for (const pm of meshes) for (const m of pm) m.im.count = 0;
      // Maillage détaillé plafonné aux NEAR_MAX personnes les plus proches de la caméra ; celles d'indice ≥ first (joueurs, Mannequin) passent d'abord.
      const lod = cx !== undefined && cz !== undefined; let nn = 0;
      if (lod) for (let i = 0; i < n; i++) {
        if (!vis[i]) continue;
        const d = (px[i] - cx) ** 2 + (pz[i] - cz) ** 2; if (d > LOD_DIST * LOD_DIST) continue;
        const key = i >= first ? d - 1e6 : d; let k = Math.min(nn, NEAR_MAX - 1); if (nn === NEAR_MAX && key >= nearKey[k]) continue;
        for (; k > 0 && nearKey[k - 1] > key; k--) { nearKey[k] = nearKey[k - 1]; nearIdx[k] = nearIdx[k - 1]; }
        nearKey[k] = key; nearIdx[k] = i; if (nn < NEAR_MAX) nn++;
      }
      // Regard des personnes vues de près : la plus proche des autres, à moins de 4 m et dans le champ (± 70°) ; servi à la pose suivante
      gzT.fill(NaN);
      for (let k = 0; k < nn; k++) { const i = nearIdx[k]; let best = 16;
        for (let j = 0; j < n; j++) { if (j === i || !vis[j]) continue; const dx = px[j] - px[i], dz = pz[j] - pz[i], d = dx * dx + dz * dz; if (d >= best || d < 0.01) continue;
          let a = Math.atan2(-dz, dx) - ph_[i]; a -= Math.round(a / (2 * Math.PI)) * 2 * Math.PI; if (Math.abs(a) < 1.2) { best = d; gzT[i] = Math.max(-0.4, Math.min(0.4, a * 0.7)); } } }
      let ns = 0;
      for (let i = 0; i < n; i++) {
        if (!vis[i]) continue;
        let far = lod; for (let k = 0; k < nn; k++) if (nearIdx[k] === i) far = false;
        const m = meshes[prof[i]][far ? 1 : 0], k = m.im.count++;
        m.data.set(mats.subarray(i * NB * 12, (i + 1) * NB * 12), k * NB * 12); m.shirt.setXYZ(k, col[i * 3], col[i * 3 + 1], col[i * 3 + 2]);
        if (m.exp) {      // de loin (au-delà de 3 m de la caméra) sourire et surprise sont forcés, comme un maquillage de scène : le visage ne fait plus que quelques pixels
          const f = forced[i], far2 = lod ? sstep(3, 7, Math.hypot(px[i] - cx!, pz[i] - cz!)) : 0, ks = 1 + 0.5 * far2, ku = 1 + 0.3 * far2;
          if (f) m.exp.setXYZW(k, f[0], f[1] * ks, f[2] * ku, Math.round((f[3] ?? 0) / 0.005) + 128 + (Math.round((f[4] ?? 0) / 0.005) + 128) / 256); else m.exp.setXYZW(k, fx[i * 4], fx[i * 4 + 1] * ks, fx[i * 4 + 2] * ku, fx[i * 4 + 3]);
        }
        M.makeRotationY(ph_[i]); M.setPosition(px[i], 0, pz[i]); shadow.setMatrixAt(ns++, M);
      }
      for (const pm of meshes) for (const m of pm) if (m.im.count) { m.bones.needsUpdate = true; m.shirt.needsUpdate = true; if (m.exp) m.exp.needsUpdate = true; }
      shadow.count = ns; shadow.instanceMatrix.needsUpdate = true;
    },
  };
}
