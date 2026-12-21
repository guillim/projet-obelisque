// Personnages : dix profils fabriqués hors ligne (tools/humans) à partir du maillage humain MakeHuman (CC0) :
// morphologie, visage, mains, vêtements et coiffure propres à chacun, textures peintes par code.
// Rendu : un maillage instancié par profil et par niveau de détail, déformé par un squelette de 22 os
// dont les matrices sont rangées dans une petite texture (une ligne par personne).
// Animation : clips CC0 de Quaternius recalés hors ligne sur ce squelette (tools/anim), mélangés ici selon la vitesse ; seuls les bras du câlin sont calculés.
// Gestes ponctuels (coup de poing, réaction à un coup, chute en arrière) : un clip joué par-dessus, sur le haut du corps seul quand la personne se déplace.
import * as THREE from 'three';
import { groundSmooth } from '@shared/world';
import { META, BIN, BODY, FACE, MASK } from './humans-data';
import { ANIM, ANIM_BIN } from './anim-data';
import { CROWD_LOD, CROWD_BIN } from './crowd-data';
import { FAR_LOD, FAR_BIN } from './far-data';
import { unpackBlob } from './blob';
import { OMBRE_CENTRE, SH } from './soleil';
import { TACHE, taches } from './contact';
import { planeTexture, YCC_GLSL } from './ycc';

// act : geste en cours (ACT_*), actT : secondes écoulées depuis son début ; hang : 1 pendu à la ficelle d'un ballon cœur (T25)
// angry : sur le point de frapper (riposte) : froncement de sourcils (T4) ; smile : ami de quelqu'un (T22), léger sourire
// loop : boucle du concert jouée à l'arrêt à la place de l'attente (LOOP_*, T24), loopT : avancement dans la boucle (0..1)
export interface Pose { x: number; y: number; h: number; phase: number; speed: number; lift?: number; tilt?: number; near?: boolean; hug?: boolean; hugLo?: boolean; lull?: boolean; act?: number; actT?: number; hang?: number; angry?: boolean; smile?: boolean; floor?: number; crowd?: boolean; hold?: boolean; loop?: number; loopT?: number;
  /** Selfie (T43) : 1 téléphone en main devant soi, 2 bras levé à bout de bras ; huddle : serré contre qui le tient, à sa droite (1) ou à sa gauche (-1). */
  selfie?: number; huddle?: number;
  /** Plaquage au sol à deux (ACT_DUO_*, T28) : racine imposée du corps (position et cap), commune aux deux personnes ; actT est alors le temps dans le clip ; aw : poids du geste (élan manqué), absent : 1. */
  ax?: number; ay?: number; ah?: number; aw?: number }
/** Foule du concert (T24) : spectateurs dessinés au niveau « foule » (tools/humans/foule.mjs), poses tirées d'images de boucles précalculées. */
export interface CrowdMesh {
  /** Commence une image ; puis add() pour chaque spectateur dessiné, et end(). */
  begin(): void;
  /** slot : profil de la foule (0..3) ; tier : niveau (0 premiers rangs ~580 triangles, 1 milieu ~280, 2 fond ~100) ;
   *  (x, y) au sol à la hauteur g ; cap h ; boucle et avancement (0..1) ; haut (couleur). Appeler du plus proche au plus loin. */
  add(slot: number, tier: number, x: number, y: number, g: number, h: number, loop: number, phase: number, shirt: number, blob?: boolean): void;
  /** Fin de l'image : visible = la foule est dans le champ (sinon rien n'est dessiné). */
  end(visible: boolean): void;
  drawn(): number; tris(): number;
}
export interface People {
  ready: Promise<void>; limit(count: number): void; look(i: number, profile: number, shirt: number): void; pose(i: number, p: Pose, t: number): void;
  hide(i: number): void;
  /** Prépare l'image : niveau de détail selon la distance à (cx, cz) ; avec cam, les personnes simplifiées hors du champ ne sont pas dessinées. */
  commit(cx?: number, cz?: number, cam?: THREE.Camera): void; profileOf(i: number): number;
  /** Hauteur du haut de la tête de la personne i debout (m, cheveux compris), selon son profil : les bulles d'émoji s'y posent. */
  height(i: number): number;
  /** Tests : fixe le cycle de pas (0..1) et, si donné, l'avancement du relevé (0..1) ; la vitesse suivante est prise sans lissage. */
  debug(i: number, cycle: number, up?: number): void;
  /** Tests : articulations de la personne i à sa prochaine pose, dans son repère (avant +x, haut +y), trois nombres par os dans l'ordre de META.bones. */
  probe(i: number): Float32Array;
  /** Tests : nombre de personnes dessinées (maillages détaillés et simplifiés) au dernier commit. */
  drawn(): number;
  /** Creux de la main droite de la personne i à sa dernière pose, en coordonnées du monde (objet tenu, T26) ; false si cachée. head : y reçoit ses yeux (selfie, T43). */
  hand(i: number, out: THREE.Vector3, head?: THREE.Vector3): boolean;
  /** Tests : triangles des personnes au dernier commit, [maillages détaillés, simplifiés] (sans l'ombre portée). */
  tris(): number[];
  /** Tests : prochain clignement de la personne i à l'instant t (s) ; expr() : ses poids d'expression à la dernière pose (clignement, sourire, grimace, colère). */
  blinkAt(i: number, t: number): void; expr(i: number): number[];
  /** Foule du concert (T24) : un maillage instancié par profil de CROWD_LOD, au plus cap spectateurs (ombres au sol comprises). */
  crowd(cap: number): CrowdMesh;
}
export const PROFILE_COUNT = META.profiles.length;

const NB = META.bones.length, B = Object.fromEntries(META.bones.map((n, i) => [n, i])) as Record<string, number>;
// T33d : au-delà de FAR_DIST de la caméra, troisième niveau (~1 100 à 1 500 triangles, far-data.ts) ; on n'en revient qu'à
// FAR_DIST − FAR_KEEP (pas de va-et-vient d'une image à l'autre pour qui marche sur la limite).
const FAR_DIST = 30, FAR_KEEP = 3;
const LOD_DIST = 13;   // m (11 avec T4 + ballons ; revenu à 13 après la revue T4 : niveau lointain plus riche, budget tenu)
// Une ligne de la texture des os par personne : 3 texels par os, puis un texel de regard (décalage de la pastille de l'iris)
const ROW = (NB * 3 + 1) * 4;
// Expressions et regard s'effacent entre ces distances, avant le passage au niveau simplifié (pas de saut à la coupure, revue T4)
const EX_FADE = [LOD_DIST - 2.2, LOD_DIST - 0.6];
// Regard : vers la personne la plus proche à moins de GAZE_R m devant soi ; décalage de la pastille (u, v) pour un écart d'un radian
const GAZE_R = 4, GAZE_U = 0.0449, GAZE_MAX = 0.32;   // au-delà, le bord de la pastille apparaît au coin de l’œil
// Au plus NEAR_MAX personnes en maillage détaillé à la fois (les plus proches) : sans ce plafond, une foule groupée près
// de la caméra dépassait le budget de triangles. Hystérésis : qui était détaillé garde 2,5 m d'avance, pour éviter le clignotement.
// Prioritaires, toujours détaillés dans LOD_DIST : le personnage du joueur (Pose.near) et quiconque est dans un câlin,
// bercé ou dans une action à deux (coup, plaquage : Pose.act) ; ils passent avant les plus proches.
const NEAR_MAX = 6, NEAR_KEEP = 2.5;
/** Selfie (T43) : directions du bras et de l'avant-bras levés, dans le repère du corps (avant, haut, côté du bras). */
const SEL_U = [0.72, 0.6, 0.25], SEL_F = [0.8, 0.55, 0.1];
// Pose.crowd : personnes immobiles serrées au même endroit (file du camion à crêpes, T26) ; parmi elles, seules les CROWD_NEAR plus
// proches de la caméra sont détaillées, les autres gardent le niveau simplifié (sans cela, la file ajoutait 3 à 5 corps détaillés).
const CROWD_NEAR = 1;
// Phases du cycle de pas où les deux pieds sont côte à côte (mesurées sur « marche ») : un arrêt finit là, un départ en part
const STEP_REST = [0.25, 0.75];
// Chute après un choc : la hauteur du vol balistique de la simulation n'est montrée qu'en partie (les pieds quittent à peine le sol, le corps est poussé en arrière)
const FALL_LIFT = 0.4;
const STEP_T = 0.3, STEP_LIFT = 0.06, STEP_D = 0.12, STEP_Y = 0.5;   // T50 : petit pas à l'arrêt (durée s, levée m, écart m et cap rad qui le déclenchent)
const IDLE_WAIT = 3.5, IDLE_FADE = 2.5;

// Clips : par image, 22 quaternions puis bassin (x, y, z, en hauteurs de hanche) et garde au sol du pied le plus bas
interface Clip { n: number; dur: number; loop: boolean; speed: number; data: Float32Array }
const FS = NB * 4 + 4;
const CLIPS: Record<string, Clip> = (() => {
  const i16 = new Int16Array(unpackBlob(ANIM_BIN, ANIM.blob.segs, ANIM.blob.size)), out: Record<string, Clip> = {};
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
// Boucles du concert (T24) : balancement, mains qui frappent, bras levés, chanteuse au micro (une mesure, deux pour la chanteuse)
export const LOOP_SWAY = 0, LOOP_CLAP = 1, LOOP_ARMS = 2, LOOP_SING = 3;
const LOOPC = [CLIPS.foule_balance, CLIPS.foule_tape, CLIPS.foule_bras, CLIPS.chanteur];
// Boucles de la foule à bas coût : les trois du concert, puis attente, discussion et marche (foule d'ambiance, T39 : A_IDLE, A_TALK, A_WALK)
const CROWD_LOOPS = [CLIPS.foule_balance, CLIPS.foule_tape, CLIPS.foule_bras, CLIPS.idle, CLIPS.idle_parle, CLIPS.marche];
const CROWD_F = 24;   // images précalculées par boucle de la foule (une ligne de la texture des os chacune)
const WALK = CLIPS.marche, JOG = CLIPS.trot, RUN = CLIPS.course, UP = CLIPS.releve, FALL = CLIPS.chute, LULL = CLIPS.torpeur, IDLES = [CLIPS.idle, CLIPS.idle_bras, CLIPS.idle_parle];
// Gestes : clip, vitesse de lecture, corps entier (sinon haut du corps quand la personne bouge), posé au sol par l'os le plus bas, fondu de sortie
// Chute (troisième coup de poing, plaquage) : le clip « se relever » joué à l'envers (rev) : les genoux cèdent, la personne s'assoit et roule sur le dos, sans vol plané ;
// elle finit exactement dans la pose allongée d'où part le relevé. Plaquage : l'attaquant se fend, saisit et descend sur un genou puis se relève.
// Coup de pied (T20) : genou levé, jambe qui se détend devant, puis reposée ; appui sur l'autre pied (clip écrit dans tools/anim/retarget.py).
export const ACT_JAB = 0, ACT_CROSS = 1, ACT_HIT_HEAD = 2, ACT_HIT_CHEST = 3, ACT_FALL = 4, ACT_TAKE = 5, ACT_TAKEN = 6, ACT_KICK = 7;
// Plaquage au sol à deux (T28, venu de T18 sur main) : clips écrits dans tools/anim/prise.py, corps entier, joués autour d'une racine fixe donnée par le jeu
// (Pose.ax, ay, ah) pour que mains, hanches et appuis des deux corps tombent juste. L'auteur change de racine à la pose de contrôle (clip « prise_a2 »).
export const ACT_DUO_A = 8, ACT_DUO_B = 9;
// Coups variés (T44, shared/coups.ts) : crochet du bras avant, uppercut et coup au corps du bras arrière, coup de pied circulaire et bas ;
// réactions assorties : tête qui part à gauche ou à droite, menton levé, buste plié, genou qui cède (clips écrits dans tools/anim/retarget.py).
export const ACT_HOOK = 10, ACT_UPPER = 11, ACT_BODY = 12, ACT_KICK_ROUND = 13, ACT_KICK_LOW = 14;
export const ACT_HIT_LEFT = 15, ACT_HIT_RIGHT = 16, ACT_HIT_CHIN = 17, ACT_HIT_BEND = 18, ACT_HIT_LEG = 19;
export const PRISE = ANIM.prise;
const DUO_A = CLIPS.prise_a, DUO_A2 = CLIPS.prise_a2, DUO_B = CLIPS.prise_b, DUO_FREE_S = PRISE.libre / PRISE.fps, DUO_END_S = PRISE.fin / PRISE.fps;
const ACTS = [
  { clip: CLIPS.direct, rate: 1.35, full: false, out: 0.16, in: 0.07 },
  { clip: CLIPS.crochet, rate: 1.35, full: false, out: 0.16, in: 0.07 },
  { clip: CLIPS.coup_tete, rate: 0.75, full: false, out: 0.2, in: 0.07 },
  { clip: CLIPS.coup_buste, rate: 0.75, full: false, out: 0.2, in: 0.07 },
  { clip: UP, rate: 1.7, full: true, out: 0, in: 0.1, rev: true },
  { clip: CLIPS.plaquage, rate: 1.2, full: true, out: 0.25, in: 0.14, feet: true },
  { clip: UP, rate: 1.4, full: true, out: 0, in: 0.12, rev: true },
  { clip: CLIPS.coup_pied, rate: 1, full: true, out: 0.15, in: 0.06, feet: true },
  null, null,                                                                  // ACT_DUO_A, ACT_DUO_B : écrits à part (prise au sol)
  { clip: CLIPS.crochet_large, rate: 1.2, full: false, out: 0.16, in: 0.07 },
  { clip: CLIPS.uppercut, rate: 1.45, full: false, out: 0.16, in: 0.07 },
  { clip: CLIPS.coup_corps, rate: 1.45, full: false, out: 0.16, in: 0.07 },
  { clip: CLIPS.pied_circulaire, rate: 1.05, full: true, out: 0.15, in: 0.06, feet: true },
  { clip: CLIPS.pied_bas, rate: 1.1, full: true, out: 0.15, in: 0.06, feet: true },
  { clip: CLIPS.tete_gauche, rate: 0.75, full: false, out: 0.2, in: 0.07 },
  { clip: CLIPS.tete_droite, rate: 0.75, full: false, out: 0.2, in: 0.07 },
  { clip: CLIPS.menton, rate: 0.75, full: false, out: 0.2, in: 0.07 },
  { clip: CLIPS.plie, rate: 0.9, full: false, out: 0.22, in: 0.07 },
  { clip: CLIPS.jambe, rate: 0.9, full: false, out: 0.22, in: 0.07, legs: 0.75 },   // jambes jouées même en reculant (genou qui cède)
];
/** Durée d'un geste en secondes (à sa vitesse de lecture). */
export const actDuration = (k: number) => k === ACT_DUO_A ? DUO_END_S : k === ACT_DUO_B ? DUO_FREE_S + 0.3 : ACTS[k]!.clip.dur / ACTS[k]!.rate;
/** Repoussé par un coup (petits pas en arrière) : tout geste à partir de ACT_HIT_HEAD, sauf les coups variés de l'attaquant (T44). */
export const reeling = (k: number) => k >= ACT_HIT_HEAD && (k < ACT_HOOK || k >= ACT_HIT_LEFT);
const IDLE_OF = [0, 0, 1, 0, 0, 2, 0, 0, 1, 0, 0, 0, 0];   // variété d'attente selon le rang de la personne (surtout l'attente simple)

function bytes(): ArrayBuffer { return unpackBlob(BIN, META.blob.segs, META.blob.size); }
// Textures des corps et des visages (T11) : une image en niveaux de gris par carte, plans Y (n × n) puis Cb | Cr (n/2 × n/2) dessous
// (tools/humans/pack.py). Séparés ici en deux textures, luminance R8 et chrominance RG8 à demi-résolution (ycc.ts).
type Planes = { y: THREE.DataTexture; c: THREE.DataTexture };
type PlaneU = { y: { value: THREE.Texture }; c: { value: THREE.Texture } };
let cv2: CanvasRenderingContext2D | null = null;
function splitPlanes(im: HTMLImageElement): Planes {
  const n = im.width, h = n / 2;
  if (!cv2) { const c = document.createElement('canvas'); cv2 = c.getContext('2d', { willReadFrequently: true })!; }
  const c = cv2.canvas; if (c.width !== n || c.height !== n + h) { c.width = n; c.height = n + h; }
  cv2.drawImage(im, 0, 0); const px = cv2.getImageData(0, 0, n, n + h).data, Y = new Uint8Array(n * n), C = new Uint8Array(h * h * 2);
  // retournement vertical (ligne 0 = bas, comme une image chargée avec flipY)
  for (let r = 0; r < n; r++) { const s = (n - 1 - r) * n * 4, d = r * n; for (let i = 0; i < n; i++) Y[d + i] = px[s + i * 4]; }
  for (let r = 0; r < h; r++) { const s = (n + h - 1 - r) * n * 4, d = r * h * 2; for (let i = 0; i < h; i++) { C[d + i * 2] = px[s + i * 4]; C[d + i * 2 + 1] = px[s + (h + i) * 4]; } }
  return { y: planeTexture(Y, n, n, THREE.RedFormat), c: planeTexture(C, h, h, THREE.RGFormat, 1) };   // chrominance : sans filtrage anisotrope
}

const SKIN_VERT = `
attribute vec4 aBi; attribute vec4 aBw; attribute vec2 aUv2; attribute float aFw; attribute vec3 aShirt; attribute vec2 aSm;
uniform highp sampler2D uBones; varying vec2 vUv2; varying float vFw; varying vec3 vShirt; varying vec2 vSm; mat4 skM;
mat4 pBone( float i ) { int x = int( i + 0.5 ) * 3;
	vec4 a = texelFetch( uBones, ivec2( x, gl_InstanceID ), 0 ), b = texelFetch( uBones, ivec2( x + 1, gl_InstanceID ), 0 ), c = texelFetch( uBones, ivec2( x + 2, gl_InstanceID ), 0 );
	return mat4( a.x, b.x, c.x, 0.0, a.y, b.y, c.y, 0.0, a.z, b.z, c.z, 0.0, a.w, b.w, c.w, 1.0 ); }
void main() {
	skM = aBw.x * pBone( aBi.x ) + aBw.y * pBone( aBi.y ) + aBw.z * pBone( aBi.z ) + aBw.w * pBone( aBi.w );
	vUv2 = aUv2; vFw = aFw; vShirt = aShirt; vSm = aSm;`;
// Expressions (niveau proche seulement) : quatre jeux de déplacements par sommet du visage, dans une petite texture flottante
// (texel (k % 1024, (k / 1024) * 4 + canal) pour le sommet k du visage), mélangés avec les poids de la personne (aEx) avant le squelette.
const MORPH_VERT = `
#ifdef FACE_MORPH
	if ( aMi > -0.5 && aEx.x + aEx.y + aEx.z + aEx.w > 0.003 ) {
		int mk = int( aMi + 0.5 ), mx = mk - ( mk / 1024 ) * 1024, my = ( mk / 1024 ) * 4;
		transformed += uMs * ( aEx.x * texelFetch( uMorph, ivec2( mx, my ), 0 ).xyz + aEx.y * texelFetch( uMorph, ivec2( mx, my + 1 ), 0 ).xyz
			+ aEx.z * texelFetch( uMorph, ivec2( mx, my + 2 ), 0 ).xyz + aEx.w * texelFetch( uMorph, ivec2( mx, my + 3 ), 0 ).xyz );
	}
#endif`;
// Regard (niveau proche) : les globes (aMi = -2) lisent la pastille de l'iris décalée de (gx, gy), rangés après les os dans la ligne de la personne
const GAZE_VERT = `
#ifdef FACE_MORPH
	if ( aMi < -1.5 ) vMapUv += texelFetch( uBones, ivec2( ${NB * 3}, gl_InstanceID ), 0 ).xy;
#endif`;
// Peau (revue T4) : éclairage diffus « enveloppant » (la lumière passe un peu le terminateur, ombre plus douce) et teinte chaude
// de diffusion sous la surface dans cette zone ; fort sur le visage (gSkin = poids du visage hors lèvres), léger ailleurs (vêtements, mains)
const SKIN_LIGHT = THREE.ShaderChunk.lights_physical_pars_fragment.replace('reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );', `
	float nlR = dot( geometryNormal, directLight.direction ), wr = mix( 0.12, 0.5, gSkin ), wNL = saturate( ( nlR + wr ) / ( 1.0 + wr ) );
	vec3 sss = mix( vec3( 1.0 ), vec3( 1.0, 0.6, 0.48 ), saturate( ( wNL - dotNL ) * 2.2 ) * gSkin );
	reflectedLight.directDiffuse += wNL * sss * directLight.color * diffuseBRDF * ( 1.0 - F );`);
if (SKIN_LIGHT === THREE.ShaderChunk.lights_physical_pars_fragment) throw new Error('people : morceau de nuanceur introuvable');
function patch(m: THREE.Material, bones: THREE.DataTexture, extra?: (sh: { uniforms: Record<string, THREE.IUniform>; fragmentShader: string }) => void, morph?: { tex: THREE.DataTexture; s: number }): void {
  m.onBeforeCompile = sh => {
    sh.uniforms.uBones = { value: bones };
    if (morph) { sh.uniforms.uMorph = { value: morph.tex }; sh.uniforms.uMs = { value: morph.s }; }
    sh.vertexShader = sh.vertexShader.replace('void main() {', (morph ? '#define FACE_MORPH\nattribute float aMi; attribute vec4 aEx; uniform highp sampler2D uMorph; uniform float uMs;\n' : '') + SKIN_VERT)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n\tobjectNormal = mat3( skM ) * objectNormal;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>' + MORPH_VERT + '\n\ttransformed = ( skM * vec4( transformed, 1.0 ) ).xyz;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>' + GAZE_VERT);
    extra?.(sh);
  };
  m.customProgramCacheKey = () => 'people' + m.type + (extra ? 'c' : 'd') + (morph ? 'm' : '');
}

// Foule du concert (T24) : matériau sans éclairage par pixel. La ligne de la texture des os vient de l'attribut d'instance aRow
// (une image de boucle partagée par tous) et non du rang de l'instance ; deux os par sommet (les deux plus lourds, renormalisés) ;
// l'éclairage (ciel, sol, soleil de la scène, sans reflet) est calculé par sommet ; aucune ombre reçue ni portée, aucune transparence.
// Le haut garde la teinte de la personne ; là où un triangle simplifié déborde de la peinture du t-shirt sur le fond sombre de la
// texture (fentes au dos), on relève la valeur peinte.
// body, face : cartes en plans Y + CbCr (T11), posées dans les uniformes une fois décodées ; gray : luminance neutre en attendant
function crowdMat(body: PlaneU, face: PlaneU, gray: THREE.Texture, mask: THREE.Texture, bones: THREE.DataTexture, sel: THREE.Vector2, scene: THREE.Scene): THREE.MeshBasicMaterial {
  const m = new THREE.MeshBasicMaterial({ map: gray });
  m.onBeforeRender = () => { m.map = body.y.value; };
  const sky = new THREE.Color(), ground = new THREE.Color(), sun = new THREE.Color(), sunDir = new THREE.Vector3(0, 1, 0);
  m.onBeforeCompile = sh => {
    scene.traverse(o => {
      if (o instanceof THREE.HemisphereLight) { sky.copy(o.color).multiplyScalar(o.intensity); ground.copy(o.groundColor).multiplyScalar(o.intensity); }
      else if (o instanceof THREE.DirectionalLight) { sun.copy(o.color).multiplyScalar(o.intensity); sunDir.subVectors(o.position, o.target.position).normalize(); }
    });
    Object.assign(sh.uniforms, { uBones: { value: bones }, uFace: face.y, uFaceC: face.c, uBodyC: body.c, uMask: { value: mask }, uSel: { value: sel }, uSky: { value: sky }, uGround: { value: ground }, uSun: { value: sun }, uSunDir: { value: sunDir } });
    sh.vertexShader = sh.vertexShader.replace('void main() {', 'attribute float aRow; uniform vec3 uSky; uniform vec3 uGround; uniform vec3 uSun; uniform vec3 uSunDir; varying vec3 vLit;\n'
      + SKIN_VERT.replace(/gl_InstanceID/g, 'int( aRow + 0.5 )').replace(/skM = aBw\.x \* pBone\( aBi\.x \) \+ aBw\.y \* pBone\( aBi\.y \) \+ aBw\.z \* pBone\( aBi\.z \) \+ aBw\.w \* pBone\( aBi\.w \);/,
        'skM = ( aBw.x * pBone( aBi.x ) + aBw.y * pBone( aBi.y ) ) / max( aBw.x + aBw.y, 1e-4 );'))
      .replace('#include <begin_vertex>', `#include <begin_vertex>
	transformed = ( skM * vec4( transformed, 1.0 ) ).xyz;
	vec3 wn = normalize( mat3( modelMatrix ) * mat3( instanceMatrix ) * mat3( skM ) * normal );
	vLit = ( mix( uGround, uSky, 0.5 + 0.5 * wn.y ) + uSun * max( dot( wn, uSunDir ), 0.0 ) ) * RECIPROCAL_PI;`);
    sh.fragmentShader = 'uniform sampler2D uFace; uniform sampler2D uFaceC; uniform sampler2D uBodyC; uniform sampler2D uMask; uniform vec2 uSel; varying vec2 vUv2; varying float vFw; varying vec3 vShirt; varying vec2 vSm; varying vec3 vLit;\n' + YCC_GLSL + '\n' + sh.fragmentShader
      .replace('#include <map_fragment>', `
	vec3 pc = yccLin( mix( vec3( texture2D( map, vMapUv ).r, texture2D( uBodyC, vMapUv ).rg ), vec3( texture2D( uFace, vUv2 ).r, texture2D( uFaceC, vUv2 ).rg ), vFw ) );
	float fs = dot( vSm, uSel );
	float sm = ( fs > 0.01 && fs < 0.99 ? smoothstep( 0.05, 0.4, dot( texture2D( uMask, vMapUv ).rg, uSel ) ) : fs ) * ( 1.0 - vFw );
	pc = mix( pc, max( pc, vec3( 0.5 ) ), sm );
	diffuseColor.rgb *= pc * mix( vec3( 1.0 ), vShirt, sm ) * vLit;`);
    if (!sh.vertexShader.includes('/ max( aBw.x + aBw.y') || !sh.fragmentShader.includes('max( pc, vec3( 0.5 ) )')) throw new Error('people : nuanceur de la foule');
  };
  m.customProgramCacheKey = () => 'foule';
  return m;
}
const OMBRE_CAP = Math.atan2(SH.dy, SH.dx);   // rotation (autour de la verticale) qui couche une tache d'ombre dans l'axe du soleil
export function buildPeople(scene: THREE.Scene, n: number, crowdCap = 0): People {
  const buf = bytes(), nC = META.nC, nS = META.nS;
  const view = <T>(C: new (b: ArrayBuffer, o: number, l: number) => T, r: number[]) => new C(buf, r[0], r[1]);
  const uv = view(Uint16Array, META.uv), uv2 = view(Uint16Array, META.uv2), fw = view(Uint8Array, META.fw), sm = view(Uint8Array, META.sm), ds = view(Uint16Array, META.ds), bi = view(Uint8Array, META.bi), bw = view(Uint8Array, META.bw);
  const farBuf = unpackBlob(FAR_BIN, FAR_LOD.segs, FAR_LOD.size), farView = (r: number[]) => new Uint16Array(farBuf, r[0], r[1]);
  const idx = [view(Uint16Array, META.hi), view(Uint16Array, META.lo), farView(FAR_LOD.body)];
  // Expressions : sommet rendu → sommet du visage (aMi, -1 ailleurs) et texture des déplacements (octets signés → unités du maillage)
  const XM = META.morph, xmap = view(Uint16Array, XM.map), xd = view(Int8Array, XM.d), MI = new Float32Array(nC).fill(-1);
  for (let k = 0; k < xmap.length; k += 2) MI[xmap[k]] = xmap[k + 1];
  const mRows = Math.ceil(XM.n / 1024) * 4, mData = new Float32Array(1024 * mRows * 4);
  for (let k = 0; k < XM.n; k++) for (let ch = 0; ch < 4; ch++) { const o = ((Math.floor(k / 1024) * 4 + ch) * 1024 + k % 1024) * 4, a = (k * 4 + ch) * 3; for (let c = 0; c < 3; c++) mData[o + c] = xd[a + c] / 127 * XM.scale; }
  const morphTex = new THREE.DataTexture(mData, 1024, mRows, THREE.RGBAFormat, THREE.FloatType); morphTex.needsUpdate = true;
  const loader = new THREE.TextureLoader(), pending: Promise<unknown>[] = [];
  // avant le décodage des images : gris neutre (Y = 0,5, chrominance nulle)
  const flat = (data: number[], f: THREE.PixelFormat) => { const t = new THREE.DataTexture(new Uint8Array(data), 1, 1, f); t.needsUpdate = true; return t; };
  const grayY = flat([128], THREE.RedFormat), grayC = flat([128, 128], THREE.RGFormat);
  // une carte en plans : les textures sont posées dans les uniformes (u.y, u.c) dès que l'image est décodée
  const planes = (url: string) => { const u = { y: { value: grayY as THREE.Texture }, c: { value: grayC as THREE.Texture } };
    pending.push(new Promise<void>(r => { const im = new Image(); im.onload = () => { const p = splitPlanes(im); u.y.value = p.y; u.c.value = p.c; r(); }; im.onerror = () => r(); im.src = url; }));
    return u; };
  const load = (url: string, srgb = true) => { const t = loader.load(url); pending.push(new Promise(r => { const im = new Image(); im.onload = im.onerror = r; im.src = url; })); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  const mask = load(MASK, false);

  interface Mesh { im: THREE.InstancedMesh; bones: THREE.DataTexture; data: Float32Array; shirt: THREE.InstancedBufferAttribute; ex: THREE.InstancedBufferAttribute | null }
  const meshes: Mesh[][] = [], rest: THREE.Vector3[][] = [];
  const matOf: ((bones: THREE.DataTexture, lod: number) => THREE.MeshStandardMaterial)[] = [], crowdMatOf: ((bones: THREE.DataTexture) => THREE.MeshBasicMaterial)[] = [];
  META.profiles.forEach((pm, pi) => {
    const nV = nC + pm.nE, AMI = new Float32Array(nV).fill(-1); AMI.set(MI); AMI.fill(-2, nC, nC + pm.nEye);   // -2 : sommets des globes (regard)
    const pq = view(Int16Array, pm.pos), nq = view(Int8Array, pm.nrm), euv = view(Uint16Array, pm.euv), eidx = [view(Uint16Array, pm.eidx), view(Uint16Array, pm.eidxLo), farView(FAR_LOD.extra[pi])];
    const pos = new Float32Array(nV * 3), nrm = new Float32Array(nV * 3), U = new Float32Array(nV * 2), SM = new Float32Array(nV * 2), U2 = new Float32Array(nV * 2), FW = new Float32Array(nV), BI = new Float32Array(nV * 4), BW = new Float32Array(nV * 4);
    for (let i = 0; i < nV; i++) {
      // sommets nS → nC (bandes des ourlets) : pas stockés, recopiés plus bas depuis leur source
      const si = i < nS ? i : i - (nC - nS);
      if (i >= nS && i < nC) { const d = ds[i - nS]; pos.copyWithin(i * 3, d * 3, d * 3 + 3); nrm.copyWithin(i * 3, d * 3, d * 3 + 3); }
      else {
      for (let k = 0; k < 3; k++) pos[i * 3 + k] = pq[si * 3 + k] / 32767 * 1.25 + (k === 1 ? 1 : 0);
      // normale en projection octaédrique (deux octets)
      let ox = nq[si * 2] / 127, oy = nq[si * 2 + 1] / 127; const oz = 1 - Math.abs(ox) - Math.abs(oy);
      if (oz < 0) { const tx = (1 - Math.abs(oy)) * (ox >= 0 ? 1 : -1), ty = (1 - Math.abs(ox)) * (oy >= 0 ? 1 : -1); ox = tx; oy = ty; }
      const nl = Math.hypot(ox, oy, oz) || 1; nrm[i * 3] = ox / nl; nrm[i * 3 + 1] = oy / nl; nrm[i * 3 + 2] = oz / nl;
      }
      if (i < nC) { U[i * 2] = uv[i * 2] / 65535; U[i * 2 + 1] = uv[i * 2 + 1] / 65535; U2[i * 2] = uv2[i * 2] / 65535; U2[i * 2 + 1] = uv2[i * 2 + 1] / 65535; FW[i] = fw[i] / 255; SM[i * 2] = sm[i] & 1; SM[i * 2 + 1] = sm[i] >> 1; for (let k = 0; k < 4; k++) { BI[i * 4 + k] = bi[i * 4 + k]; BW[i * 4 + k] = bw[i * 4 + k] / 255; } }
      else { const e = i - nC; U[i * 2] = euv[e * 2] / 65535; U[i * 2 + 1] = euv[e * 2 + 1] / 65535; BI[i * 4] = B.head; BW[i * 4] = 1; }
    }
    rest.push(pm.joints.map(j => new THREE.Vector3(j[0], j[1], j[2])));
    const body = planes(BODY[pi]), face = planes(FACE[pi]);
    matOf[pi] = (bones, lod) => {
      const mat = new THREE.MeshStandardMaterial({ map: grayY, roughness: 0.74, metalness: 0, envMapIntensity: 0.55 });
      mat.onBeforeRender = () => { mat.map = body.y.value; };   // luminance du corps une fois décodée (la carte reste présente : pas de recompilation)
      patch(mat, bones, sh => {
        sh.uniforms.uFace = face.y; sh.uniforms.uFaceC = face.c; sh.uniforms.uBodyC = body.c; sh.uniforms.uMask = { value: mask }; sh.uniforms.uSel = { value: new THREE.Vector2(pm.long ? 0 : 1, pm.long ? 1 : 0) };
        sh.fragmentShader = 'uniform sampler2D uFace; uniform sampler2D uFaceC; uniform sampler2D uBodyC; uniform sampler2D uMask; uniform vec2 uSel; varying vec2 vUv2; varying float vFw; varying vec3 vShirt; varying vec2 vSm;\nfloat gSkin = 0.0;\n' + sh.fragmentShader
          .replace('#include <lights_physical_pars_fragment>', SKIN_LIGHT + YCC_GLSL).replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
	material.specularColor *= 1.0 - 0.5 * gSkin; material.specularF90 *= 1.0 - 0.6 * gSkin;   // peau du visage : moins de reflet « plastique »`)
          .replace('#include <map_fragment>', `
	vec4 mk = texture2D( uMask, vMapUv );
	if ( mk.b < 0.5 ) discard;   // mèches des cartes de cheveux (transparence par seuil)
	vec3 pc = yccLin( mix( vec3( texture2D( map, vMapUv ).r, texture2D( uBodyC, vMapUv ).rg ), vec3( texture2D( uFace, vUv2 ).r, texture2D( uFaceC, vUv2 ).rg ), vFw ) );
	// haut teinté : drapeau par sommet (exact au niveau proche, où le maillage est coupé aux ourlets) ; sur une face à cheval (niveau lointain), le masque peint
	float fs = dot( vSm, uSel );
	float sm = ( fs > 0.01 && fs < 0.99 ? smoothstep( 0.05, 0.4, dot( mk.rg, uSel ) ) : fs ) * ( 1.0 - vFw );
	diffuseColor.rgb *= pc * mix( vec3( 1.0 ), vShirt, sm );`).replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
	// yeux humides : la pastille de l'œil (carte du corps) presque lisse, cornée plus encore ; lèvres un peu satinées (carte du visage)
	vec2 eo = ( vMapUv - vec2( 0.0625, 0.4531 ) ) / 0.0449;
	if ( max( abs( eo.x ), abs( eo.y ) ) < 1.08 ) roughnessFactor = mix( 0.05, 0.3, smoothstep( 0.45, 0.6, length( eo ) ) );
	vec2 lo = ( vUv2 - vec2( 0.5, 0.25 ) ) / vec2( 0.075, 0.04 );
	roughnessFactor = mix( roughnessFactor, 0.42, vFw * smoothstep( 1.0, 0.6, length( lo ) ) );
	gSkin = vFw * smoothstep( 0.7, 1.1, length( lo ) );`);
      }, lod === 0 ? { tex: morphTex, s: pm.s } : undefined);
      return mat;
    };
    crowdMatOf[pi] = bones => crowdMat(body, face, grayY, mask, bones, new THREE.Vector2(pm.long ? 0 : 1, pm.long ? 1 : 0), scene);
    const a = (arr: Float32Array, s: number) => new THREE.BufferAttribute(arr, s);
    // les trois niveaux ne diffèrent que par leur liste de triangles : les sommets sont créés une fois par profil et partagés
    // (un seul jeu de tampons sur le GPU au lieu d'un par niveau)
    const verts: [string, THREE.BufferAttribute][] = [['position', a(pos, 3)], ['normal', a(nrm, 3)], ['uv', a(U, 2)], ['aUv2', a(U2, 2)], ['aFw', a(FW, 1)], ['aSm', a(SM, 2)], ['aBi', a(BI, 4)], ['aBw', a(BW, 4)]];
    meshes.push([0, 1, 2].map(lod => {
      const g = new THREE.BufferGeometry();
      for (const [name, at] of verts) g.setAttribute(name, at);
      const ix = new Uint16Array(idx[lod].length + eidx[lod].length); ix.set(idx[lod]); ix.set(eidx[lod], idx[lod].length); g.setIndex(new THREE.BufferAttribute(ix, 1));
      const shirt = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3); g.setAttribute('aShirt', shirt);
      const ex = lod === 0 ? new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4) : null;
      if (ex) { g.setAttribute('aEx', ex); g.setAttribute('aMi', a(AMI, 1)); }
      const data = new Float32Array(ROW * n), bones = new THREE.DataTexture(data, NB * 3 + 1, n, THREE.RGBAFormat, THREE.FloatType); bones.needsUpdate = true;
      const mat = matOf[pi](bones, lod);
      const im = new THREE.InstancedMesh(g, mat, n); im.count = 0; im.frustumCulled = false; im.castShadow = lod === 0; im.receiveShadow = false;
      if (lod === 0) {   // ombre portée : les cartes de cheveux découpées comme à l'écran (opacité dans le canal B du masque)
        const dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, alphaMap: mask, alphaTest: 0.5 });
        patch(dm, bones, sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <alphamap_fragment>', '#ifdef USE_ALPHAMAP\n\tdiffuseColor.a *= texture2D( alphaMap, vAlphaMapUv ).b;\n#endif'); });
        im.customDepthMaterial = dm;
      }
      scene.add(im); return { im, bones, data, shirt, ex };
    }));
  });
  const { im: shadow, tuile } = taches(n + crowdCap); shadow.name = 'ombres-personnes';
  shadow.count = 0; scene.add(shadow);

  // État par personne
  const prof = new Int8Array(n), vis = new Uint8Array(n), px = new Float32Array(n), pz = new Float32Array(n), ph_ = new Float32Array(n), col = new Float32Array(n * 3), mats = new Float32Array(n * NB * 12);
  const prio = new Uint8Array(n), gy = new Float32Array(n), couche = new Float32Array(n), wasNear = new Uint8Array(n), wasFar = new Uint8Array(n), nearD = new Float32Array(n), cand = new Float32Array(n);
  const frustum = new THREE.Frustum(), PV = new THREE.Matrix4(), sphere = new THREE.Sphere(), V3 = new THREE.Vector3();
  const cyc = new Float32Array(n), spd = new Float32Array(n), lastT = new Float64Array(n).fill(-1e9), lx = new Float32Array(n), ly = new Float32Array(n), prevTilt = new Float32Array(n), fallen = new Uint8Array(n), rise = new Float32Array(n), hugA = new Float32Array(n), lullA = new Float32Array(n), smileA = new Float32Array(n), snap = new Uint8Array(n);
  // T3 : cap précédent, vitesse de rotation et accélération lissées (inclinaisons), temps depuis le début d'une chute
  const lh = new Float32Array(n), yawR = new Float32Array(n), acl = new Float32Array(n), fallT = new Float32Array(n), fallH = new Float32Array(n), upT = new Float32Array(n), viaUp = new Uint8Array(n), hugR = new Uint8Array(n).fill(2), hugW = new Float32Array(n);
  // Temps passé immobile : les attentes à gestes (bras croisés, parler) ne viennent qu'après quelques secondes debout, en fondu lent
  const still = new Float32Array(n);
  const handTmp = new THREE.Vector3();
  // T25 : part de la pose « pendu au ballon » (lissée) et hauteur au-dessus du sol (ombre plus petite, tri hors champ)
  const hangA = new Float32Array(n), lf = new Float32Array(n), holdA = new Float32Array(n), selA = new Float32Array(n), hudA = new Float32Array(n), crowd = new Uint8Array(n), crowdD = new Float32Array(n);
  let probed = -1; const probeOut = new Float32Array(NB * 3 + 1);   // positions des os (repère du corps), puis cap rendu
  // Visage (T4) : prochain clignement (s, horloge des poses), tirage propre à chacun, grimace et colère lissées, poids envoyés au nuanceur
  const nextBlink = new Float64Array(n).fill(-1e9), seed = Uint32Array.from({ length: n }, (_, i) => (i * 2654435761 + 12345) >>> 0 || 1), wince = new Float32Array(n), frown = new Float32Array(n), exw = new Float32Array(n * 4);
  // dernier instant où la personne avait mal (la grimace tient encore un peu après la secousse de la tête) ; regard lissé (écart en radians)
  const hurtAt = new Float64Array(n).fill(-1e9), gaze = new Float32Array(n);
  const rnd = (i: number) => { seed[i] = (seed[i] * 1664525 + 1013904223) >>> 0; return seed[i] / 4294967296; };
  // Correction de pose de repos, par profil : amène chaque os de notre pose en A sur la pose en T des clips (les rotations des clips sont relatives à celle-ci)
  const corr = rest.map(R => META.bones.map((_, b) => { const d = ANIM.dirs[b], kid = META.parent.indexOf(b); return d ? new THREE.Quaternion().setFromUnitVectors(R[kid].clone().sub(R[b]).normalize(), new THREE.Vector3(d[0], d[1], d[2])) : new THREE.Quaternion(); }));
  for (const C of corr) { C[B.hand_l].copy(C[B.lowerarm_l]); C[B.hand_r].copy(C[B.lowerarm_r]); C[B.ball_l].copy(C[B.foot_l]); C[B.ball_r].copy(C[B.foot_r]); }
  // Bras du câlin (calculés, le pack n'a pas de clip) : rotations qui amènent bras et avant-bras de la pose de repos à la verticale
  const q0 = rest.map(R => {
    const arc = (a: number, b: number) => new THREE.Quaternion().setFromUnitVectors(R[b].clone().sub(R[a]).normalize(), new THREE.Vector3(0, -1, 0));
    return { uL: arc(B.upperarm_l, B.lowerarm_l), fL: arc(B.lowerarm_l, B.hand_l), uR: arc(B.upperarm_r, B.lowerarm_r), fR: arc(B.lowerarm_r, B.hand_r) };
  });
  // Câlin (T5) : bras posés par cinématique inverse à deux os dans le repère du buste (épaule → poignet visé, coude vers l'extérieur).
  // Par os : axe et creux du coude au repos (devant), paume (vers le corps) ; iF ramène ce repère de repos à l'identité.
  const hugK = rest.map(R => {
    const arm = (u: number, l: number, h: number) => { const a0 = R[l].clone().sub(R[u]), f0 = R[h].clone().sub(R[l]), Lu = a0.length(), Lf = f0.length(), sz = Math.sign(R[u].z) || 1; a0.normalize(); f0.normalize();
      const n0 = new THREE.Vector3(1, 0, 0).addScaledVector(a0, -a0.x).normalize();
      return { Lu, Lf, sz, f0, p0: new THREE.Vector3(0, 0, -sz), iF: new THREE.Matrix4().makeBasis(a0, n0, a0.clone().cross(n0)).transpose() }; };
    return { l: arm(B.upperarm_l, B.lowerarm_l, B.hand_l), r: arm(B.upperarm_r, B.lowerarm_r, B.hand_r) };
  });
  // Poignet visé par rapport à l'épaule (devant, haut, vers l'axe du corps, m, pour un bras de HUG_REACH m, à l'échelle du bras) et direction du coude (haut, dehors) : celui qui câline passe
  // les bras par-dessus les épaules de l'autre, l'autre sous les siens, autour du dos ; mêmes valeurs pour tous les profils. Poids du geste : hugA adouci
  // (smoothstep) et limité à HUG_RATE par seconde, pour qu'aucun coude ni poignet ne saute à l'entrée ou à la sortie (revue T5).
  const HUG_UP = [B.spine_01, B.spine_02, B.spine_03, B.neck_01, B.head, B.clavicle_l, B.clavicle_r], HUG_HI = [0.37, -0.03, 0.11, 0.35], HUG_LO = [0.33, -0.23, 0.1, -0.6], HUG_REACH = 0.53, HUG_RATE = 3, HUG_LEAN = 0.13, HUG_HEAD = [0.26, 0.4], HUG_SIDE = 0.07;
  const hI = new THREE.Quaternion(), hT = new THREE.Vector3(), hE = new THREE.Vector3(), hP = new THREE.Vector3(), hU = new THREE.Vector3(), hF = new THREE.Vector3(), hN = new THREE.Vector3(), hM = new THREE.Matrix4(), hQ = new THREE.Quaternion(), hS = new THREE.Quaternion();
  // Pendu au ballon (T25, calculé) : bras tendus au-dessus de la tête, les mains se rejoignent sur la ficelle (légèrement devant)
  const qUp = rest.map(R => {
    const arc = (a: number, b: number, x: number, y: number, z: number) => new THREE.Quaternion().setFromUnitVectors(R[b].clone().sub(R[a]).normalize(), new THREE.Vector3(x, y, z).normalize());
    const sl = Math.sign(R[B.upperarm_l].z) || 1, sr = Math.sign(R[B.upperarm_r].z) || -1;
    return { uL: arc(B.upperarm_l, B.lowerarm_l, 0.06, 1, -sl * 0.26), fL: arc(B.lowerarm_l, B.hand_l, 0.08, 1, -sl * 0.08), uR: arc(B.upperarm_r, B.lowerarm_r, 0.06, 1, -sr * 0.26), fR: arc(B.lowerarm_r, B.hand_r, 0.08, 1, -sr * 0.12) };
  });
  // Selfie (T43, calculé) : bras droit levé devant, en haut et sur le côté, avant-bras presque tendu ; le téléphone revient vers le visage
  const qSel = rest.map(R => {
    const arc = (a: number, b: number, x: number, y: number, z: number) => new THREE.Quaternion().setFromUnitVectors(R[b].clone().sub(R[a]).normalize(), new THREE.Vector3(x, y, z).normalize());
    const sr = Math.sign(R[B.upperarm_r].z) || -1;
    return { u: arc(B.upperarm_r, B.lowerarm_r, SEL_U[0], SEL_U[1], sr * SEL_U[2]), f: arc(B.lowerarm_r, B.hand_r, SEL_F[0], SEL_F[1], sr * SEL_F[2]), sr };
  });
  // Rayon approximatif du corps autour de chaque os, pour poser au sol une personne allongée
  const RAD = META.bones.map(nm => /pelvis|spine/.test(nm) ? 0.09 : /head/.test(nm) ? 0.1 : /neck|clav|thigh/.test(nm) ? 0.07 : 0.045);
  const Q = Array.from({ length: NB }, () => new THREE.Quaternion()), P = Array.from({ length: NB }, () => new THREE.Vector3());
  const e = new THREE.Euler(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), qc = new THREE.Quaternion(), v = new THREE.Vector3(), M = new THREE.Matrix4(), Rm = new THREE.Matrix4(), T = new THREE.Matrix4(), c = new THREE.Color(), ONE = new THREE.Vector3(1, 1, 1);
  const eul = (out: THREE.Quaternion, rx: number, ry: number, rz: number) => out.setFromEuler(e.set(rx, ry, rz, 'YXZ'));
  const sstep = (a: number, b: number, x: number) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
  // T50 : appui des pieds. Pendant l'appui (cheville à sa hauteur de repos), la cheville reste à sa place dans le monde (deux os de la jambe
  // résolus analytiquement, le pied garde l'orientation du clip et son cap du moment où il s'est posé) ; hors appui l'écart avec le clip se
  // résorbe en l'air ; à l'arrêt, un écart trop grand (virage sur place, poussée) se rattrape par un petit pas, un pied après l'autre.
  // État par pied : écart affiché − clip (fO, m, dans le monde), point tenu (fL : cheville ou avant du pied, le plus bas, fPt), écart de cap (fY),
  // pas en cours (fSt, 0→1, −1 sinon ; à partir de n × 2 : pas rapide, 0,21 s, pour un grand écart, demi-tour), position du clip à l'image précédente (fW, repère du modèle, et racine fR : un pied qui file au ras du sol n'est pas un appui ;
  // la vitesse vers l'avant est prise au cap actuel, pour qu'un pivot du corps ne compte pas comme un mouvement du pied).
  const fO = new Float32Array(n * 4), fL = new Float32Array(n * 4), fY = new Float32Array(n * 2), fLH = new Float32Array(n * 2), fLk = new Uint8Array(n * 2), fSt = new Float32Array(n * 4).fill(-1), fS0 = new Float32Array(n * 6), fPt = new Uint8Array(n * 2), fW = new Float32Array(n * 8), fR = new Float32Array(n * 2);
  const LEGS = [[B.thigh_l, B.calf_l, B.foot_l, B.ball_l], [B.thigh_r, B.calf_r, B.foot_r, B.ball_r]], AY = new THREE.Vector3(0, 1, 0);
  const vA = new THREE.Vector3(), vB = new THREE.Vector3(), vN = new THREE.Vector3(), vT = new THREE.Vector3(), qi = new THREE.Quaternion();
  const pieds = (i: number, R: THREE.Vector3[], q: Pose, dt: number, fresh: boolean, on: boolean, standing: boolean, sp: number) => {
    const ch = Math.cos(q.h), sh = Math.sin(q.h); let stepping = fSt[i * 2] >= 0 && fSt[i * 2] < 0.5 || fSt[i * 2 + 1] >= 0 && fSt[i * 2 + 1] < 0.5;   // l'autre pied peut partir à mi-pas
    for (let s = 0; s < 2; s++) {
      const [th, ca, ft, bl] = LEGS[s], j = i * 2 + s, k = j * 2, ax = P[ft].x, az = P[ft].z;
      const wx = q.x + ax * ch + az * sh, wz = -q.y - ax * sh + az * ch;   // cheville du clip dans le monde
      const bx = q.x + P[bl].x * ch + P[bl].z * sh, bz = -q.y - P[bl].x * sh + P[bl].z * ch, hA = P[ft].y - R[ft].y, hB = P[bl].y - R[bl].y;
      const pb = hB < hA - 0.005 ? 1 : 0, px = pb ? bx : wx, pz = pb ? bz : wz, w4 = j * 4 + pb * 2;
      const mx = (pb ? P[bl].x : ax) - fW[w4], mz = (pb ? P[bl].z : az) - fW[w4 + 1], rdx = q.x - fR[i * 2], rdy = q.y - fR[i * 2 + 1];
      const vp = dt > 0 && !fresh ? ((rdx + mx * ch + mz * sh) * ch + (rdy + mx * sh - mz * ch) * sh) / dt : 0;   // vers l'avant seulement : un pied d'appui que le clip recule est tenu
      fW[j * 4] = ax; fW[j * 4 + 1] = az; fW[j * 4 + 2] = P[bl].x; fW[j * 4 + 3] = P[bl].z;
      let ox = fO[k], oz = fO[k + 1], y = fY[j], lift = 0;
      if (fresh || ox * ox + oz * oz > 1) { ox = oz = y = 0; fLk[j] = 0; fSt[j] = -1; }   // nouvelle personne ou téléportée
      if (!on) { fLk[j] = 0; fSt[j] = -1; const d = Math.exp(-dt * 12); ox *= d; oz *= d; y *= d; }
      else if (fSt[j] >= 0) {   // petit pas : le pied quitte sa place (tenue dans le monde), rejoint le clip et se repose en 0,3 s (levé de 6 cm à mi-course)
        const u = fSt[j] = Math.min(1, fSt[j] + dt / (fSt[j + n * 2] > 0 ? STEP_T * 0.7 : STEP_T)), m = Math.max(0, Math.min(1, (u - 0.15) / 0.7)), w = 1 - m * m * (3 - 2 * m);
        ox = (fS0[j * 3] - wx) * w; oz = (fS0[j * 3 + 1] - wz) * w; y = Math.atan2(Math.sin(fS0[j * 3 + 2] - q.h), Math.cos(fS0[j * 3 + 2] - q.h)) * w; lift = STEP_LIFT * Math.sqrt(Math.sin(Math.PI * u));
        if (u >= 1) { fSt[j] = -1; fLk[j] = 1; fPt[j] = pb; fL[k] = px; fL[k + 1] = pz; fLH[j] = q.h; }
      } else if (Math.min(hA, hB) < (fLk[j] ? 0.035 : 0.02) && vp < 1.5 + sp) {   // appui : tenu (le talon se lève : l'avant du pied prend le relais, sans saut)
        if (!fLk[j]) fLH[j] = q.h + y;
        // le pied tourne de son écart de cap autour de la cheville : l'avant du pied tenu en tient compte (rp : cheville → avant du pied, tourné)
        y = Math.atan2(Math.sin(fLH[j] - q.h), Math.cos(fLH[j] - q.h)); const cy = Math.cos(y), sy = Math.sin(y), rx = px - wx, rz = pz - wz, rpx = rx * cy + rz * sy, rpz = rz * cy - rx * sy;
        if (!fLk[j] || fPt[j] !== pb) { fLk[j] = 1; fPt[j] = pb; fL[k] = wx + ox + rpx; fL[k + 1] = wz + oz + rpz; }
        ox = fL[k] - rpx - wx; oz = fL[k + 1] - rpz - wz;
        const e2 = ox * ox + oz * oz;
        if (standing ? !stepping && (e2 > STEP_D * STEP_D || Math.abs(y) > STEP_Y) : e2 > 0.09) { fLk[j] = 0; if (standing) { fS0[j * 3] = wx + ox; fS0[j * 3 + 1] = wz + oz; fS0[j * 3 + 2] = fLH[j]; fSt[j] = 0; fSt[j + n * 2] = Math.abs(y) > 1 || e2 > 0.09 ? 1 : 0; stepping = true; } }
      } else { fLk[j] = 0; const d = Math.exp(-dt * 10); ox *= d; oz *= d; y *= d; }   // en l'air : l'écart se résorbe
      fO[k] = ox; fO[k + 1] = oz; fY[j] = y;
      if (ox * ox + oz * oz < 1e-8 && Math.abs(y) < 1e-4 && lift === 0) continue;
      // cible de la cheville (repère du modèle), puis jambe à deux os : plier le genou à la bonne distance, puis tourner la jambe depuis la hanche
      vT.set(ax + ox * ch - oz * sh, P[ft].y + lift, az + ox * sh + oz * ch);
      const H = P[th], K = P[ca], a = K.distanceTo(H), b = P[ft].distanceTo(K);
      const d = Math.max(Math.abs(a - b) + 1e-3, Math.min((a + b) * 0.999, vT.distanceTo(H)));
      vA.copy(H).sub(K); vB.copy(P[ft]).sub(K); vN.crossVectors(vA, vB);
      if (vN.lengthSq() > 1e-10) { qi.setFromAxisAngle(vN.normalize(), Math.acos(Math.max(-1, Math.min(1, (a * a + b * b - d * d) / (2 * a * b)))) - vA.angleTo(vB)); Q[ca].premultiply(qi); }
      vA.copy(R[ft]).sub(R[ca]).applyQuaternion(Q[ca]).add(K).sub(H); qi.setFromUnitVectors(vA.normalize(), vB.copy(vT).sub(H).normalize());
      Q[th].premultiply(qi); Q[ca].premultiply(qi);
      if (y !== 0) { qi.setFromAxisAngle(AY, y); Q[ft].premultiply(qi); Q[bl].premultiply(qi); }
      P[ca].copy(R[ca]).sub(R[th]).applyQuaternion(Q[th]).add(H); P[ft].copy(R[ft]).sub(R[ca]).applyQuaternion(Q[ca]).add(P[ca]); P[bl].copy(R[bl]).sub(R[ft]).applyQuaternion(Q[ft]).add(P[ft]);
    }
    fR[i * 2] = q.x; fR[i * 2 + 1] = q.y;
  };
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
  // Une image d'un clip non bouclé (geste), interpolée, dans ab
  const ab = new Float32Array(FS);
  const sample = (cl: Clip, f: number) => {
    const i0 = Math.max(0, Math.min(cl.n - 1, Math.floor(f))), i1 = Math.min(cl.n - 1, i0 + 1), fr = Math.max(0, Math.min(1, f - i0)), d = cl.data, o0 = i0 * FS, o1 = i1 * FS;
    for (let k = 0; k < NB * 4; k += 4) {
      const sg = d[o0 + k] * d[o1 + k] + d[o0 + k + 1] * d[o1 + k + 1] + d[o0 + k + 2] * d[o1 + k + 2] + d[o0 + k + 3] * d[o1 + k + 3] < 0 ? -1 : 1;
      for (let c = 0; c < 4; c++) ab[k + c] = d[o0 + k + c] + (d[o1 + k + c] * sg - d[o0 + k + c]) * fr;
    }
    for (let k = NB * 4; k < FS; k++) ab[k] = d[o0 + k] + (d[o1 + k] - d[o0 + k]) * fr;
  };
  // Os du haut du corps : ceux qui jouent le geste même quand les jambes marchent
  const UPPER = META.bones.map(nm => /spine|neck|head|clav|arm|hand/.test(nm) ? 1 : 0);
  // Virage en course : os et ses descendants (pour courber la colonne autour d'une vertèbre), part de l'inclinaison prise par chaque vertèbre, bras intérieur rentré
  const SUB = META.bones.map((_, b) => META.bones.map((_, k) => k).filter(k => { for (let a = k; a >= 0; a = a ? META.parent[a] : -1) if (a === b) return true; return false; }));
  const BEND: [number, number][] = [[B.spine_01, 0.25], [B.spine_02, 0.25], [B.spine_03, 0.2]], TUCK = 1.1, AX = new THREE.Vector3(1, 0, 0), AZ = new THREE.Vector3(0, 0, 1);
  // Foule du concert (T24) : matrices des os d'une image de boucle pour le profil pf, dans le repère de la personne (avant +x),
  // pieds posés au sol comme dans pose() ; écrites dans out à partir de off (même disposition qu'une ligne de la texture des os).
  let crowdBlob = new Float32Array(0), crowdBlobs = 0;
  const bake = (pf: number, cl: Clip, f: number, out: Float32Array, off: number) => {
    const R = rest[pf], C = corr[pf], hipH = R[B.pelvis].y, o4 = NB * 4;
    acc.fill(0); wsum = 0; add(cl, f, 1);
    for (let b = 0; b < NB; b++) { const k = b * 4; Q[b].set(acc[k], acc[k + 1], acc[k + 2], acc[k + 3]).normalize().multiply(C[b]); }
    P[B.pelvis].set(R[B.pelvis].x + acc[o4] * hipH, R[B.pelvis].y + acc[o4 + 1] * hipH, R[B.pelvis].z + acc[o4 + 2] * hipH);
    for (let b = 1; b < NB; b++) { const pa = META.parent[b]; P[b].copy(v.copy(R[b]).sub(R[pa]).applyQuaternion(Q[pa])).add(P[pa]); }
    let feet = 1e9; for (const ft of [B.foot_l, B.ball_l, B.foot_r, B.ball_r]) feet = Math.min(feet, P[ft].y - R[ft].y);
    const dy = feet - acc[o4 + 3] * hipH; for (let b = 0; b < NB; b++) P[b].y -= dy;
    for (let b = 0; b < NB; b++) {
      M.compose(P[b], Q[b], ONE); T.makeTranslation(-R[b].x, -R[b].y, -R[b].z); M.multiply(T);
      const m = M.elements, k = off + b * 12;
      out[k] = m[0]; out[k + 1] = m[4]; out[k + 2] = m[8]; out[k + 3] = m[12]; out[k + 4] = m[1]; out[k + 5] = m[5]; out[k + 6] = m[9]; out[k + 7] = m[13]; out[k + 8] = m[2]; out[k + 9] = m[6]; out[k + 10] = m[10]; out[k + 11] = m[14];
    }
  };

  return {
    ready: Promise.all(pending).then(() => undefined),
    profileOf: i => prof[i],
    height: i => META.profiles[prof[i]].height,
    limit() { /* le nombre d'instances est recalculé à chaque image */ },
    look(i, profile, shirt) { prof[i] = ((profile % PROFILE_COUNT) + PROFILE_COUNT) % PROFILE_COUNT; c.setHex(shirt); col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; },
    hide(i) { vis[i] = 0; wasFar[i] = 0; },
    hand(i, out, head) {
      if (!vis[i]) return false;
      const R = rest[prof[i]], o = i * NB * 12;
      const at = (b: number, v: THREE.Vector3) => { const k = o + b * 12, r = R[b];
        return v.set(mats[k] * r.x + mats[k + 1] * r.y + mats[k + 2] * r.z + mats[k + 3], mats[k + 4] * r.x + mats[k + 5] * r.y + mats[k + 6] * r.z + mats[k + 7], mats[k + 8] * r.x + mats[k + 9] * r.y + mats[k + 10] * r.z + mats[k + 11]); };
      at(B.hand_r, out); at(B.lowerarm_r, handTmp);
      if (head) { at(B.head, head); head.y += 0.09; }                       // la tête : au niveau des yeux
      return !!out.addScaledVector(handTmp.sub(out).normalize(), -0.085);   // poignet + 8,5 cm dans le prolongement de l'avant-bras
    },
    probe(i) { probed = i; return probeOut; },
    blinkAt(i, t) { nextBlink[i] = t; },
    expr(i) { return Array.from(exw.subarray(i * 4, i * 4 + 4)); },
    tris() { const o = [0, 0, 0]; for (const pm of meshes) pm.forEach((m, l) => { o[l] += m.im.count * (m.im.geometry.index?.count ?? 0) / 3; }); return o; },
    drawn() { let k = 0; for (const pm of meshes) for (const m of pm) k += m.im.count; return k; },
    debug(i, cycle, up) { cyc[i] = cycle; snap[i] = 1; if (up !== undefined) { fallen[i] = 2; rise[i] = up; upT[i] = 1; } },
    pose(i, q, t) {
      const pf = prof[i], R = rest[pf], C = corr[pf], hipH = R[B.pelvis].y, tilt = q.tilt ?? 0;
      // Temps écoulé et distance parcourue depuis la dernière image de cette personne
      let dt = t - lastT[i]; const fresh = !(dt >= 0 && dt < 0.5) || snap[i] === 1; lastT[i] = t; snap[i] = 0; dt = fresh ? 0 : Math.min(dt, 0.1);
      let dist = Math.hypot(q.x - lx[i], q.y - ly[i]); if (fresh || dist > 1.5) dist = 0;
      if ((q.x - lx[i]) * Math.cos(q.h) + (q.y - ly[i]) * Math.sin(q.h) < -0.5 * dist) dist = -dist;   // repoussé en arrière : le cycle de pas se joue à l'envers
      lx[i] = q.x; ly[i] = q.y;
      const ease = (k: number) => fresh ? 1 : 1 - Math.exp(-dt * k);
      const sp0 = spd[i]; spd[i] += (q.speed - spd[i]) * ease(9);
      // Virage et élan : vitesse de rotation du cap et accélération, lissées (lues plus bas pour pencher le corps)
      let dh = q.h - lh[i]; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); lh[i] = q.h;
      yawR[i] += ((dt > 0 ? Math.max(-6, Math.min(6, dh / dt)) : 0) - yawR[i]) * (fresh ? 1 : ease(7)); acl[i] += ((dt > 0 ? (spd[i] - sp0) / dt : 0) - acl[i]) * (fresh ? 1 : ease(6)); hugA[i] += ((q.hug ? 1 : 0) - hugA[i]) * ease(9); hugW[i] += Math.max(-HUG_RATE * dt, Math.min(HUG_RATE * dt, sstep(0, 1, hugA[i]) - hugW[i])); lullA[i] += ((q.lull ? 1 : 0) - lullA[i]) * ease(4); smileA[i] += ((q.smile ? 0.7 : 0) - smileA[i]) * ease(3); hangA[i] += ((q.hang ?? 0) - hangA[i]) * ease(5); holdA[i] += ((q.hold || q.selfie ? 1 : 0) - holdA[i]) * ease(6); selA[i] += ((q.selfie === 2 ? 1 : 0) - selA[i]) * ease(8); hudA[i] += ((q.huddle ?? 0) - hudA[i]) * ease(4);
      const sp = spd[i];
      // Visage : clignement toutes les 2 à 6 s (tirage propre à chacun), 120 ms (50 pour fermer, 70 pour rouvrir)
      if (!(Math.abs(t - nextBlink[i]) < 30)) nextBlink[i] = t + 0.3 + 5 * rnd(i);
      let bt = t - nextBlink[i];
      if (bt > 0.12) { nextBlink[i] += 2 + 4 * rnd(i); if (nextBlink[i] < t) nextBlink[i] = t + 2 + 4 * rnd(i); bt = t - nextBlink[i]; }
      const blink = bt >= 0 && bt <= 0.12 ? Math.sin(Math.PI * (bt < 0.05 ? bt / 0.1 : 0.5 + (bt - 0.05) / 0.14)) : 0;
      // Grimace : reçoit un coup, tombe ou est au sol (vite à l'arrivée, lentement au départ) ; colère : sur le point de riposter
      const ak = q.act ?? -1, hurt = (ak === ACT_DUO_B && (q.actT ?? 0) >= 0.25 && (q.actT ?? 0) < 0.75) || ak === ACT_HIT_HEAD || ak === ACT_HIT_CHEST || ak === ACT_FALL || ak === ACT_TAKEN || ak >= ACT_HIT_LEFT || fallen[i] === 1 || tilt > 0.05 ? 1 : fallen[i] === 2 ? 0.5 * (1 - rise[i]) : 0;
      // la grimace tient 0,45 s de plus à plein après la fin du coup : la tête projetée revient de face pendant qu'elle se lit encore (revue T4)
      if (fresh) hurtAt[i] = -1e9;   // nouvelle personne dans cet emplacement (ou téléportée) : pas de reste de grimace
      if (hurt >= 1) hurtAt[i] = t; const hurtH = Math.max(hurt, t - hurtAt[i] < 0.45 ? 1 : 0);
      wince[i] += (hurtH - wince[i]) * (hurtH > wince[i] ? ease(25) : ease(2.2));
      // Colère : quiconque arme un coup de poing, un coup de pied ou un plaquage (joueur, joueur distant, promeneur : même geste, même visage),
      // ou un promeneur qui vient riposter (q.angry) ; vite à l'armé, lentement après
      const atk = ak === ACT_JAB || ak === ACT_CROSS || ak === ACT_KICK || ak === ACT_TAKE || (ak >= ACT_HOOK && ak < ACT_HIT_LEFT), fr = q.angry || atk ? 1 : 0;   // T44 : coups variés (10–14) ; leurs réactions (15–19) grimacent
      frown[i] += (fr - frown[i]) * ease(fr > frown[i] ? (atk ? 16 : 5) : 3);
      // Regard : vers la personne visible la plus proche à moins de GAZE_R m, dans un cône devant soi (positions de l'image précédente)
      let gd = GAZE_R * GAZE_R, gf = 0, gl = 0; const ch = Math.cos(q.h), sh = Math.sin(q.h);
      if (wasNear[i]) for (let k = 0; k < n; k++) {   // seulement pour qui était détaillé à l'image précédente (le regard n'existe qu'au niveau proche)
        if (k === i || !vis[k]) continue;
        const dx = px[k] - q.x, dy = -pz[k] - q.y, d2 = dx * dx + dy * dy; if (d2 >= gd || d2 < 0.04) continue;
        const f = dx * ch + dy * sh; if (f * f < 0.07 * d2 || f < 0) continue;   // cône de ±75° devant soi (cos² 75° ≈ 0,07)
        gd = d2; gf = f; gl = dy * ch - dx * sh;
      }
      const ga = gf > 0 ? Math.max(-GAZE_MAX, Math.min(GAZE_MAX, Math.atan2(gl, gf))) : 0;
      gaze[i] += (ga - gaze[i]) * ease(10);
      const wc = wince[i], ew = i * 4;
      exw[ew] = Math.max(blink, 0.45 * lullA[i]) * (1 - 0.7 * wc);   // bercé : paupières mi-closes
      exw[ew + 1] = Math.max(hugA[i], lullA[i], smileA[i]) * (1 - wc);   // sourire pendant un câlin, bercé, et ami (T22)
      exw[ew + 2] = wc; exw[ew + 3] = frown[i] * (1 - wc) * (1 - hugA[i]);
      // Marche et course : le cycle avance avec la distance parcourue (une foulée du clip = sa longueur réelle à l'échelle du profil), les pieds ne glissent donc pas
      // Trois allures : marche, petite foulée, sprint (gardé pour la vitesse de pointe), fondues deux à deux sur des plages de vitesse étroites
      const vW = WALK.speed * hipH, vJ = JOG.speed * hipH, vR = RUN.speed * hipH, u1 = sstep(1.55 * vW, 0.74 * vJ, sp), u2 = sstep(1.3 * vJ, 0.86 * vR, sp);
      const wW = 1 - u1, wJ = u1 * (1 - u2), wR = u1 * u2, stride = vW * WALK.dur * wW + vJ * JOG.dur * wJ + vR * RUN.dur * wR;
      cyc[i] = ((cyc[i] + dist / stride) % 1 + 1) % 1;
      const move = sstep(0.08, 0.5 * vW, sp);
      // Arrêt : le pas en cours se termine jusqu'aux pieds côte à côte (phases STEP_REST du cycle) au lieu de glisser vers l'attente,
      // et le départ suivant part de là, d'un vrai premier pas. Seulement en ralentissant ou à l'arrêt, sous l'allure de marche.
      if (move < 1 && q.speed < sp - 0.02 || q.speed < 0.05) { const c = cyc[i], tg = c <= STEP_REST[0] ? STEP_REST[0] : c <= STEP_REST[1] ? STEP_REST[1] : STEP_REST[0] + 1; cyc[i] = (c + Math.min(tg - c, dt * 1.7)) % 1; }
      // Renversé : fondu vers la pose allongée pendant la chute, puis clip « se relever » joué sur sa propre horloge
      // Chute (clip « chute », projeté en arrière, sur sa propre horloge) ; relevé calé sur la simulation : l'avancement du clip suit
      // le redressement (tilt de π/2 à 0 en RISE_TIME, shared/takedown.ts), la personne est debout à l'instant où la simulation la libère (B15).
      // T5 : deux rendus sans pas de simulation entre eux (écran à 120 Hz) voient le même tilt : pendant le relevé ce n'est pas une nouvelle chute
      if (tilt > 0.05 && (tilt > prevTilt[i] + 1e-4 || fallen[i] !== 2 && tilt >= prevTilt[i] - 1e-4)) { if (fallen[i] !== 1) fallT[i] = 0; fallen[i] = 1; }
      else if (fallen[i] === 1) { if (tilt > 0.05 && prevTilt[i] - tilt < 0.5) { fallen[i] = 2; rise[i] = 0; upT[i] = 0; } else fallen[i] = 0; }
      if (fallen[i] === 1) fallT[i] += dt; else if (fallen[i] === 2) upT[i] += dt;
      if (fallen[i] === 1 && (q.act === ACT_FALL || q.act === ACT_TAKEN)) viaUp[i] = 1; else if (fallen[i] === 0) viaUp[i] = 0;   // chute jouée par le relevé à l'envers
      if (fallen[i] === 2) { rise[i] = tilt > 0 ? Math.max(rise[i], 1 - tilt / (Math.PI / 2)) : rise[i] + dt * 1.5 / UP.dur; if (rise[i] >= 1) fallen[i] = 0; }
      prevTilt[i] = tilt;
      const sol = fallen[i] === 1 ? Math.max(sstep(0, 0.1, fallT[i]), sstep(0, 1, tilt / (Math.PI / 2))) : fallen[i] === 2 ? (1 - sstep(0.82, 1, rise[i])) * (1 - sstep(1.5, 4, sp)) : 0;
      const lull = 0.3 * lullA[i] * (1 - hugA[i]), live = (1 - sol) * (1 - lull), idle = IDLES[IDLE_OF[i % IDLE_OF.length]], lp = q.loop !== undefined && q.loop >= 0 ? LOOPC[q.loop] : null;
      // Une personne qui apparaît est censée attendre depuis longtemps ; sinon le geste attend IDLE_WAIT s d'arrêt complet et se fond en IDLE_FADE s
      still[i] = fresh ? (q.speed < 0.05 ? IDLE_WAIT + IDLE_FADE : 0) : move > 0.02 || sol > 0 ? 0 : still[i] + dt;
      const vw = idle === IDLES[0] ? 0 : sstep(IDLE_WAIT, IDLE_WAIT + IDLE_FADE, still[i]), it = t * (0.85 + (i % 5) * 0.06) + i * 1.37;
      acc.fill(0); wsum = 0;
      if (lp) add(lp, (q.loopT ?? 0) * lp.n, live * (1 - move));   // concert (T24) : la boucle remplace l'attente
      else { add(IDLES[0], it / IDLES[0].dur * IDLES[0].n, live * (1 - move) * (1 - vw)); add(idle, it / idle.dur * idle.n, live * (1 - move) * vw); }
      add(WALK, cyc[i] * WALK.n, live * move * wW);
      add(JOG, cyc[i] * JOG.n, live * move * wJ);
      add(RUN, cyc[i] * RUN.n, live * move * wR);
      add(LULL, (t + i) / LULL.dur * LULL.n, (1 - sol) * lull);
      // T5 : sous une chute jouée par le relevé à l'envers (ACT_FALL, ACT_TAKEN, corps entier), la base passe à 0,5 s (geste à plein poids) à la pose où ce geste finit
      // (première image du relevé) : plus de saut à la fin du geste
      if (fallen[i] === 1) { if (viaUp[i] && fallT[i] > 0.5) add(UP, 0, sol); else add(FALL, Math.min(FALL.n - 1, fallT[i] * 0.75 * (FALL.n - 1) / FALL.dur), sol); }
      else {   // T5 : le relevé part de la pose allongée de la chute en 0,25 s (les bras ne sautent plus d'une pose à l'autre)
        const k = fallen[i] === 2 ? sstep(0, 0.25, upT[i]) : 1; add(UP, fallen[i] === 2 ? rise[i] * (UP.n - 1) : 0, sol * k); if (k < 1 && !viaUp[i]) add(FALL, FALL.n - 1, sol * (1 - k)); else if (k < 1) add(UP, 0, sol * (1 - k));
      }
      const o4 = NB * 4; for (let k = o4; k < FS; k++) acc[k] /= wsum;
      for (let b = 0; b < NB; b++) { const k = b * 4; Q[b].set(acc[k], acc[k + 1], acc[k + 2], acc[k + 3]).normalize(); }
      // Geste par-dessus : fondu d'entrée et de sortie selon le geste ; jambes et bassin seulement à l'arrêt (ou geste du corps entier)
      const duo = (q.act === ACT_DUO_A || q.act === ACT_DUO_B) && q.ax !== undefined && (q.actT ?? -1) >= 0;
      let aw = 0, fall = 0, dw = 0, legA = 0; const A = !duo && q.act !== undefined && q.act >= 0 && q.act < ACTS.length ? ACTS[q.act] : null;
      if (duo) {   // plaquage au sol : corps entier, image du clip, poids et part « allongée » de l'appui au sol
        const at = q.actT!, f = at * PRISE.fps; let fc: Clip, ff: number, flay: number;
        if (q.act === ACT_DUO_B) { fc = DUO_B; ff = f; dw = sstep(0, 0.12, at) * (1 - sstep(DUO_FREE_S, DUO_FREE_S + 0.3, at)); flay = sstep(0.35, 0.7, at); }
        else { const two = f >= PRISE.ctrl; fc = two ? DUO_A2 : DUO_A; ff = two ? f - PRISE.ctrl : f; dw = sstep(0, 0.12, at) * (1 - sstep(DUO_END_S - 0.25, DUO_END_S, at)) * (q.aw ?? 1); flay = sstep(0.5, 0.8, at) * (1 - sstep(DUO_END_S - 1.3, DUO_END_S - 0.7, at)); }
        if (dw > 0.002) {
          sample(fc, ff);
          for (let b = 0; b < NB; b++) Q[b].slerp(qa.set(ab[b * 4], ab[b * 4 + 1], ab[b * 4 + 2], ab[b * 4 + 3]).normalize(), dw);
          for (let k = o4; k < FS; k++) acc[k] += (ab[k] - acc[k]) * dw;
          // souffle et effort : un léger va-et-vient du buste (plus rapide chez la personne tenue)
          if (flay > 0.5) { qb.setFromAxisAngle(AZ, (q.act === ACT_DUO_A ? 0.02 * Math.sin(t * 2.6) : 0.014 * Math.sin(t * 4.4 + 1)) * dw * flay); for (let b = B.spine_02; b <= B.hand_r; b++) Q[b].premultiply(qb); }
          fall = flay * dw;
        }
      }
      if (A) {
        const at = q.actT ?? 0, len = A.clip.dur / A.rate;
        if (at >= 0 && at < len) {
          aw = Math.min(1, at / A.in) * (A.out ? Math.min(1, (len - at) / A.out) : 1); const u = at * A.rate / A.clip.dur; sample(A.clip, ('rev' in A ? 1 - u : u) * (A.clip.n - 1));
          const lw = aw * (A.full ? 1 : Math.max(1 - move, A.legs ?? 0)); legA = lw;
          for (let b = 0; b < NB; b++) { const w = UPPER[b] ? aw : lw; if (w > 0.002) Q[b].slerp(qa.set(ab[b * 4], ab[b * 4 + 1], ab[b * 4 + 2], ab[b * 4 + 3]).normalize(), w); }
          for (let k = o4; k < FS; k++) acc[k] += (ab[k] - acc[k]) * lw;
          if (A.full && !('feet' in A)) fall = aw;                                   // chute : posé au sol par l'os le plus bas ; plaquage : appui sur les pieds, comme le clip
        }
      }
      for (let b = 0; b < NB; b++) Q[b].multiply(C[b]);
      P[B.pelvis].set(R[B.pelvis].x + acc[o4] * hipH, R[B.pelvis].y + acc[o4 + 1] * hipH, R[B.pelvis].z + acc[o4 + 2] * hipH);
      // Câlin (T5) : les deux se penchent l'un vers l'autre, la tête passée chacun de son côté gauche ; bras autour du dos de l'autre (cinématique inverse)
      if (hugW[i] > 0.005) {
        if (hugR[i] === 2) hugR[i] = q.hugLo ? 1 : 0;   // rôle (bras hauts ou bas) gardé du début du geste jusqu'à ce que les bras soient retombés
        const H = hugK[pf], w = hugW[i], tg = hugR[i] ? HUG_LO : HUG_HI, hl = H.l.sz, sw = Math.min(1, w * 4);
        for (const k of HUG_UP) Q[k].slerp(C[k], 0.85 * w);   // buste redressé face à l'autre (ni torsion ni voûte du clip d'attente)
        qb.setFromAxisAngle(AZ, -HUG_LEAN * w); qc.setFromAxisAngle(AX, hl * HUG_SIDE * w); qb.multiply(qc); for (const k of SUB[B.spine_02]) Q[k].premultiply(qb); qa.copy(qb);   // repère du buste : celui du corps, penché
        eul(qb, hl * HUG_HEAD[0] * w, -hl * HUG_HEAD[1] * w, 0); for (const k of SUB[B.neck_01]) Q[k].premultiply(qb);
        for (const A of [H.l, H.r]) {
          const L = A === H.l, up = L ? B.upperarm_l : B.upperarm_r, lo = L ? B.lowerarm_l : B.lowerarm_r, ha = L ? B.hand_l : B.hand_r;
          // Le poignet va en ligne droite de sa place dans le clip à sa place dans le câlin (et le coude de sa direction du clip à la sienne) :
          // au début et à la fin du geste, aucun os ne prend le long chemin d'une rotation (revue T5)
          hE.copy(R[lo]).sub(R[up]).applyQuaternion(Q[up]); hT.copy(R[ha]).sub(R[lo]).applyQuaternion(Q[lo]).add(hE); hI.copy(qa).invert(); hE.applyQuaternion(hI).normalize(); hT.applyQuaternion(hI);
          hP.set(tg[0], tg[1], -A.sz * tg[2]).multiplyScalar((A.Lu + A.Lf) / HUG_REACH); hT.lerp(hP, w); const d = Math.max(Math.abs(A.Lu - A.Lf) + 0.01, Math.min((A.Lu + A.Lf) * 0.995, hT.length())); hT.normalize();
          hN.set(0, tg[3], A.sz).normalize().multiplyScalar(w).addScaledVector(hE, 1 - w); hP.copy(hN).addScaledVector(hT, -hN.dot(hT));
          if (hP.lengthSq() < 1e-8) hP.set(0, tg[3], A.sz).addScaledVector(hT, -(tg[3] * hT.y + A.sz * hT.z)); hP.normalize();
          const ca = (A.Lu * A.Lu - A.Lf * A.Lf + d * d) / (2 * d), hh = Math.sqrt(Math.max(0, A.Lu * A.Lu - ca * ca));
          hE.copy(hT).multiplyScalar(ca).addScaledVector(hP, hh); hU.copy(hE).divideScalar(A.Lu); hF.copy(hT).multiplyScalar(d).sub(hE).divideScalar(A.Lf);
          hN.copy(hF).addScaledVector(hU, -hF.dot(hU)).normalize(); hE.crossVectors(hU, hN);
          hQ.setFromRotationMatrix(hM.makeBasis(hU, hN, hE).multiply(A.iF));                                   // bras : axe et creux du coude
          hP.copy(A.f0).applyQuaternion(hQ); hS.setFromUnitVectors(hP, hF).multiply(hQ);                         // avant-bras : charnière du coude
          hP.copy(A.p0).applyQuaternion(hS); hE.set(-1, 0, 0).addScaledVector(hF, hF.x).normalize();              // paume tournée vers le dos de l'autre (vers soi)
          const tw = Math.atan2(hT.crossVectors(hP, hE).dot(hF), hP.dot(hE));
          Q[up].slerp(qb.copy(qa).multiply(hQ), sw);                                                         // positions : celles du calcul ; seule la torsion des os se fond
          Q[lo].slerp(qb.copy(qa).multiply(qc.setFromAxisAngle(hF, tw * 0.5 * w)).multiply(hS), sw);
          Q[ha].slerp(qb.copy(qa).multiply(qc.setFromAxisAngle(hF, tw * w)).multiply(hS), sw);
        }
      } else hugR[i] = 2;
      // Crêpe à la main (T26) : bras droit le long du corps, coude plié, avant-bras vers l'avant, le cornet tenu droit dans le poing
      // (calculé, en fondu sur le clip : le bras ne balance plus en marchant) ; un câlin ou le ballon passent par-dessus
      if (holdA[i] > 0.01) {
        const z0 = q0[pf], w = holdA[i] * (1 - hugA[i]); qa.copy(Q[B.spine_03]);
        eul(qb, 0.1, 0, 0.3); qc.copy(qa).multiply(qb); Q[B.upperarm_r].slerp(qb.copy(qc).multiply(z0.uR), w);
        eul(qb, 0, 0.5, 1.3); qc.multiply(qb).multiply(z0.fR); Q[B.lowerarm_r].slerp(qc, w); Q[B.hand_r].slerp(qc, w);
      }
      // Selfie (T43) : bras tendu vers le haut et le côté, tête un peu levée et tournée vers l'écran ; serré dans un selfie de groupe :
      // le haut du corps et la tête penchent vers qui tient le téléphone
      if (selA[i] > 0.01) {
        const z = qSel[pf], w = selA[i] * (1 - hugA[i]);
        Q[B.upperarm_r].slerp(z.u, w); Q[B.lowerarm_r].slerp(z.f, w); Q[B.hand_r].slerp(z.f, w);
        eul(qb, 0, -z.sr * 0.32 * w, 0.14 * w); Q[B.head].premultiply(qb);
      }
      if (Math.abs(hudA[i]) > 0.01) {
        const sr = qSel[pf].sr, a = hudA[i] * sr * (1 - hugA[i]);
        qb.setFromAxisAngle(AX, a * 0.12); for (const k of SUB[B.spine_02]) Q[k].premultiply(qb);
        qb.setFromAxisAngle(AX, a * 0.2); for (const k of SUB[B.neck_01]) Q[k].premultiply(qb);
      }
      if (hangA[i] > 0.01) {
        const z0 = qUp[pf], w = hangA[i];
        Q[B.upperarm_l].slerp(z0.uL, w); Q[B.lowerarm_l].slerp(z0.fL, w); Q[B.hand_l].slerp(z0.fL, w);
        Q[B.upperarm_r].slerp(z0.uR, w); Q[B.lowerarm_r].slerp(z0.fR, w); Q[B.hand_r].slerp(z0.fR, w);
      }
      // Virage : tout le corps penche vers l'intérieur, autour des pieds, d'autant plus qu'il va vite (tan θ = v ω / g, adouci et plafonné) ;
      // la tête compense à moitié (regard à l'horizontale) et regarde vers où l'on tourne. Élan : penché en avant en accélérant, en arrière en freinant.
      // En course (rk : part de sprint, demi-part de petite foulée) l'inclinaison se répartit : le bassin n'en porte que la moitié autour des pieds,
      // la colonne se courbe (épaules un peu plus penchées que le corps entier), la tête revient vers l'horizontale et le bras intérieur se rentre.
      const lean = (1 - dw) * move * (1 - sol) * Math.max(-1, Math.min(1, Math.atan(0.55 * sp * yawR[i] / 9.8) / (0.07 + 0.025 * sp))) * (0.07 + 0.025 * sp);
      const pitch = (1 - dw) * (1 - sol) * Math.max(-0.08, Math.min(0.12, 0.02 * acl[i]));
      const look = move * (1 - sol) * Math.max(-0.3, Math.min(0.3, 0.12 * yawR[i]));
      const rk = lean !== 0 ? wR + 0.5 * wJ : 0;
      if (rk > 0.01) {
        for (const [b, f] of BEND) { qb.setFromAxisAngle(AX, -f * lean * rk); for (const k of SUB[b]) Q[k].premultiply(qb); }
        qb.setFromAxisAngle(AX, -TUCK * lean * rk); for (const k of SUB[lean > 0 ? B.upperarm_l : B.upperarm_r]) Q[k].premultiply(qb);
      }
      if (lean !== 0 || look !== 0) { eul(qb, (0.5 + 0.4 * rk) * lean, look, 0); Q[B.head].premultiply(qb); }
      // Positions le long de la chaîne, puis appui : debout, le pied le plus bas est à la hauteur voulue par le clip ; allongé, rien ne passe sous le sol
      for (let b = 1; b < NB; b++) { const pa = META.parent[b]; P[b].copy(v.copy(R[b]).sub(R[pa]).applyQuaternion(Q[pa])).add(P[pa]); }
      let feet = 1e9, low = 1e9; const gs = Math.max(sol, fall);
      for (const f of [B.foot_l, B.ball_l, B.foot_r, B.ball_r]) feet = Math.min(feet, P[f].y - R[f].y);
      if (gs > 0) { for (let b = 0; b < NB; b++) low = Math.min(low, P[b].y - RAD[b]); if (!fall || duo) low = Math.min(low, 0); }   // prise au sol : rien sous le sol, sans descendre le corps posé par son clip
      const dy = (feet - acc[o4 + 3] * hipH) * (1 - gs) + (gs > 0 ? low * gs : 0);
      for (let b = 0; b < NB; b++) P[b].y -= dy;
      pieds(i, R, q, dt, fresh, gs === 0 && dw === 0 && legA < 0.01 && !((q.lift ?? 0) > 0.01) && hangA[i] < 0.01, move < 0.15, sp);
      if (i === probed) for (let b = 0; b < NB; b++) P[b].toArray(probeOut, b * 3);
      // Racine : position et cap (la pose allongée vient du clip, plus de bascule du corps entier)
      const g0 = groundSmooth(q.x, q.y) + (q.floor ?? 0);   // dallage surélevé (bordures, T16 D-2), en rampe douce (revue D-2)
      // Plaquage au sol : la racine que le jeu impose, au poids du clip (au départ et à la fin elle rejoint la position de la simulation sans que le corps bouge)
      // T5 : au sol, le corps garde le cap qu'il avait en tombant (un promeneur qui repart en se relevant ne fait plus pivoter ses jambes allongées) ;
      // il rejoint le cap de la simulation à mesure qu'il se redresse
      if (sol === 0) fallH[i] = q.h;
      let rx = q.x, ry = q.y, rh = sol > 0 ? q.h + Math.atan2(Math.sin(fallH[i] - q.h), Math.cos(fallH[i] - q.h)) * sol : q.h;
      if (i === probed) probeOut[NB * 3] = rh;
      if (dw > 0) { rx += (q.ax! - rx) * dw; ry += (q.ay! - ry) * dw; rh += Math.atan2(Math.sin(q.ah! - rh), Math.cos(q.ah! - rh)) * dw; }
      Rm.makeRotationY(rh); if (lean !== 0 || pitch !== 0) Rm.multiply(T.makeRotationFromEuler(e.set(-lean * (1 - 0.5 * rk), 0, -pitch, 'YXZ'))); Rm.setPosition(rx, (q.lift ?? 0) * (fallen[i] === 1 ? FALL_LIFT : 1) + g0, -ry);
      const o = i * NB * 12;
      for (let b = 0; b < NB; b++) {
        M.compose(P[b], Q[b], ONE); T.makeTranslation(-R[b].x, -R[b].y, -R[b].z); M.multiply(T).premultiply(Rm);
        const m = M.elements, k = o + b * 12;
        mats[k] = m[0]; mats[k + 1] = m[4]; mats[k + 2] = m[8]; mats[k + 3] = m[12]; mats[k + 4] = m[1]; mats[k + 5] = m[5]; mats[k + 6] = m[9]; mats[k + 7] = m[13]; mats[k + 8] = m[2]; mats[k + 9] = m[6]; mats[k + 10] = m[10]; mats[k + 11] = m[14];
      }
      vis[i] = 1; px[i] = q.x; pz[i] = -q.y; ph_[i] = q.h;
      if (dw > 0) { v.copy(P[B.pelvis]).applyMatrix4(Rm); px[i] = v.x; pz[i] = v.z; } couche[i] = Math.min(1, Math.max(0, dw)); gy[i] = g0; lf[i] = q.lift ?? 0; prio[i] = q.near || q.hug || q.lull || (q.hang ?? 0) > 0 || q.act !== undefined ? 1 : 0; crowd[i] = q.crowd ? 1 : 0;   // l'ombre au sol et le niveau de détail suivent le bassin (la racine est fixe, le corps s'en éloigne)
    },
    commit(cx, cz, cam) {
      for (const pm of meshes) for (const m of pm) m.im.count = 0;
      let ns = 0, nc = 0;
      if (cx !== undefined && cz !== undefined) for (let i = 0; i < n; i++) {
        const r = vis[i] ? Math.hypot(px[i] - cx, pz[i] - cz) : 1e9, d = prio[i] && r < LOD_DIST ? -1 : r - (wasNear[i] ? NEAR_KEEP : 0);
        nearD[i] = d;
      }
      // file (Pose.crowd) : au-delà des CROWD_NEAR plus proches, niveau simplifié
      let ncr = 0;
      for (let i = 0; i < n; i++) if (vis[i] && crowd[i] && nearD[i] >= 0 && nearD[i] < LOD_DIST) crowdD[ncr++] = nearD[i];
      if (ncr > CROWD_NEAR) { const lc = crowdD.subarray(0, ncr).sort()[CROWD_NEAR - 1]; for (let i = 0; i < n; i++) if (vis[i] && crowd[i] && nearD[i] >= 0 && nearD[i] > lc) nearD[i] = 1e9; }
      for (let i = 0; i < n; i++) if (nearD[i] < LOD_DIST) cand[nc++] = nearD[i];
      // seuil = distance de la NEAR_MAX-ième personne la plus proche (petit tableau : tri direct)
      const lim = nc > NEAR_MAX ? cand.subarray(0, nc).sort()[NEAR_MAX - 1] : LOD_DIST;
      // Hors champ : une personne simplifiée derrière la caméra n'est pas dessinée (sa tache d'ombre reste) ; les détaillées
      // restent toutes, leur ombre portée peut entrer dans l'image.
      if (cam) { cam.updateMatrixWorld(); frustum.setFromProjectionMatrix(PV.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); }
      for (let i = 0; i < n; i++) {
        if (!vis[i]) continue;
        const far = cx === undefined || cz === undefined ? false : !(nearD[i] < LOD_DIST && nearD[i] <= lim);
        wasNear[i] = far ? 0 : 1;
        const lvl = !far ? 0 : Math.hypot(px[i] - cx!, pz[i] - cz!) > FAR_DIST - (wasFar[i] ? FAR_KEEP : 0) ? 2 : 1; wasFar[i] = lvl === 2 ? 1 : 0;
        // Tache d'ombre (T36) : qui porte une ombre dynamique (niveau proche, ombre non coupée par le garde-fou) ne garde qu'un
        // contact doux sous les pieds (T45 : disque estompé, plus large et plus sombre au centre que l'ancienne ellipse franche) ; les autres une tache allongée à l'opposé du soleil, de leur hauteur × l'allongement des ombres
        // (plus courte couchés, décalée quand ils sont en l'air sous un ballon).
        if (lvl === 0 && OMBRE_CENTRE.on) { const e = 1 / (1 + lf[i] * 0.06); M.makeRotationY(ph_[i]).scale(V3.set(0.74 * e, 1, 0.62 * e)); M.setPosition(px[i], gy[i], pz[i]); tuile.array[ns] = TACHE.PIEDS; }
        else { const len = 1.7 * SH.k * (1 - 0.72 * couche[i]), o = len / 2 - 0.12 + lf[i] * SH.k;
          M.makeRotationY(OMBRE_CAP).scale(V3.set(len * 1.2, 1, 0.66 + 0.5 * couche[i])); M.setPosition(px[i] + SH.dx * o, gy[i], pz[i] - SH.dy * o); tuile.array[ns] = TACHE.OMBRE; }
        shadow.setMatrixAt(ns++, M);
        if (cam && far && !frustum.intersectsSphere(sphere.set(V3.set(px[i], 0.9 + lf[i], pz[i]), 1.4))) continue;
        const m = meshes[prof[i]][lvl], k = m.im.count++;
        m.data.set(mats.subarray(i * NB * 12, (i + 1) * NB * 12), k * ROW); m.shirt.setXYZ(k, col[i * 3], col[i * 3 + 1], col[i * 3 + 2]);
        if (m.ex) {   // niveau proche : expressions et regard, effacés avant la distance de coupure
          const f = cx === undefined || cz === undefined ? 1 : 1 - sstep(EX_FADE[0], EX_FADE[1], Math.hypot(px[i] - cx, pz[i] - cz));
          m.ex.setXYZW(k, exw[i * 4] * f, exw[i * 4 + 1] * f, exw[i * 4 + 2] * f, exw[i * 4 + 3] * f);
          m.data[k * ROW + NB * 12] = -Math.sin(gaze[i]) * GAZE_U * f;
        }
      }
      for (const pm of meshes) for (const m of pm) if (m.im.count) { m.bones.needsUpdate = true; m.shirt.needsUpdate = true; if (m.ex) m.ex.needsUpdate = true; }
      for (let k = 0; k < crowdBlobs; k++) { shadow.instanceMatrix.array.set(crowdBlob.subarray(k * 16, k * 16 + 16), ns * 16); tuile.array[ns++] = TACHE.OMBRE; }   // foule du concert
      shadow.count = ns; shadow.instanceMatrix.needsUpdate = tuile.needsUpdate = true;
    },
    crowd(cap) {
      // Une texture des os partagée : une ligne par (profil de la foule, boucle, image) ; chaque spectateur lit la sienne (aRow).
      const PF = CROWD_LOD.profiles, nL = CROWD_LOOPS.length, rows = PF.length * nL * CROWD_F, data = new Float32Array(ROW * rows);
      PF.forEach((pf, s) => { for (let l = 0; l < nL; l++) for (let f = 0; f < CROWD_F; f++) bake(pf, CROWD_LOOPS[l], f / CROWD_F * CROWD_LOOPS[l].n, data, ((s * nL + l) * CROWD_F + f) * ROW); });
      const bones = new THREE.DataTexture(data, NB * 3 + 1, rows, THREE.RGBAFormat, THREE.FloatType); bones.needsUpdate = true;
      const bin = (() => { const t = atob(CROWD_BIN), u = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) u[i] = t.charCodeAt(i); return u.buffer; })();
      const part = (r: number[]) => new Uint16Array(bin, r[0], r[1]);
      // Un maillage par niveau (premiers rangs, milieu, fond) et par profil : attributs du niveau lointain partagés, indices propres.
      // Ordre de rendu : premiers rangs d'abord (les rangs cachés derrière sont écartés par le test de profondeur avant d'être peints).
      const mats = PF.map(pf => crowdMatOf[pf](bones));
      const ms = CROWD_LOD.tiers.flatMap((tier, t) => PF.map((pf, s) => {
        const src = meshes[pf][1].im.geometry, g = new THREE.BufferGeometry(), body = part(tier.body), ex = part(tier.extra[s]);
        for (const k of ['position', 'normal', 'uv', 'aUv2', 'aFw', 'aSm', 'aBi', 'aBw']) g.setAttribute(k, src.getAttribute(k));
        const ix = new Uint16Array(body.length + ex.length); ix.set(body); ix.set(ex, body.length); g.setIndex(new THREE.BufferAttribute(ix, 1));
        const shirt = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3), row = new THREE.InstancedBufferAttribute(new Float32Array(cap), 1);
        shirt.setUsage(THREE.DynamicDrawUsage); row.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aShirt', shirt); g.setAttribute('aRow', row);
        const im = new THREE.InstancedMesh(g, mats[s], cap); im.count = 0; im.frustumCulled = false; im.castShadow = false; im.receiveShadow = false; im.renderOrder = t - 3;
        im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(im);
        return { im, shirt, row, k: 0 };
      }));
      const cb = new THREE.Color(), MB = new THREE.Matrix4(), LB = 1.6 * SH.k, SB = new THREE.Vector3(LB * 1.2, 1, 0.62);
      crowdBlob = new Float32Array(cap * 16);
      return {
        begin() { for (const m of ms) m.k = 0; crowdBlobs = 0; },
        add(slot, tier, x, y, g, h, loop, phase, shirt, blob = tier === 0) {
          const m = ms[tier * PF.length + slot], k = m.k++, f = Math.floor(phase * CROWD_F) % CROWD_F;
          M.makeRotationY(h).setPosition(x, g, -y); m.im.setMatrixAt(k, M);
          m.row.setX(k, (slot * nL + loop) * CROWD_F + f); cb.setHex(shirt); m.shirt.setXYZ(k, cb.r, cb.g, cb.b);
          // ombre au sol, allongée à l'opposé du soleil (T36) : premiers rangs du concert, deux premiers niveaux de la foule d'ambiance (T39) (plus loin, le sol entre des gens serrés ne se voit plus)
          if (blob) { MB.makeRotationY(OMBRE_CAP).scale(SB).setPosition(x + SH.dx * (LB / 2 - 0.12), g, -y - SH.dy * (LB / 2 - 0.12)); MB.toArray(crowdBlob, crowdBlobs++ * 16); }
        },
        end(visible) {
          for (const m of ms) {
            m.im.count = visible ? m.k : 0; if (!m.im.count) continue;
            // envoi au GPU des seules instances utilisées
            const n = m.im.count, im = m.im.instanceMatrix;
            im.clearUpdateRanges(); im.addUpdateRange(0, n * 16); im.needsUpdate = true;
            m.row.clearUpdateRanges(); m.row.addUpdateRange(0, n); m.row.needsUpdate = true;
            m.shirt.clearUpdateRanges(); m.shirt.addUpdateRange(0, n * 3); m.shirt.needsUpdate = true;
          }
          if (!visible) crowdBlobs = 0;
        },
        drawn() { return ms.reduce((a, m) => a + m.im.count, 0); },
        tris() { return ms.reduce((a, m) => a + m.im.count * (m.im.geometry.index?.count ?? 0) / 3, 0); },
      };
    },
  };
}
