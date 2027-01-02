// T52, T444 — textures photo chargées à côté du montage du jeu, posées avant le départ, ou en jeu si le réseau est lent (propriétaire, 20 déc. : « oui c'est mieux, surtout sur les bâtiments »).
// Deux matériaux, les bâtiments seulement : pierre de façade (appareil, couleur « à plat » + normale/rugosité), calcaire des
// monuments (guérites, balustrades, colonnes, corniches, piles : couleur seule, pores cuits dedans). Le sol (dalles, pavés) a été
// retiré du paquet (T55, v3) : lue sans filtrage anisotrope, la photo rendait le sol flou à la caméra de jeu ; il garde son détail
// peint. En ASTC pré-encodé dans des KTX2 avec mipmaps (tools/tex/pack.py) : aucun transcodeur dans la page, le GPU lit le
// fichier tel quel. Le démarrage ne change pas : les matériaux de base sont compilés sans une ligne de plus (#ifdef HD) ; quand
// un matériau photo est arrivé, une variante du matériau est compilée en arrière-plan, posée, puis fondue en 1 s.
// On reste sur les textures actuelles si : ?hd=0, Save-Data, ASTC absent, débit trop faible sur le premier fichier, erreur
// réseau. Finesse au minimum au départ : on attend (état « attente ») qu'elle se tienne au-dessus STABLE_MS de suite. Rien ne dépend du cache : il n'est qu'un raccourci (versions anciennes effacées).
import { accorder } from './neige';
import { suivre } from './decor/devant';
import * as THREE from 'three';
import { pierreAuSoleil } from './soleil';

export const HD_VERSION = 'v3';
const CACHE = 'obelisque-tex-', FONDU_S = 1;
const DEBIT_MIN = 150e3;        // octets/s sur le premier fichier (1,2 Mbit/s) : en dessous, le paquet mettrait plus de 20 s
const DEBIT_APRES_MS = 1500;    // le débit est jugé après ce temps de réception (un fichier fini avant est assez rapide)
const DELAI_MS = 15000;         // un fichier qui n'arrive pas dans ce délai arrête tout
/** Mètres couverts par une répétition : assises de 0,4 m. */
const HD_PAS = { pierreU: 3.6, pierreV: 2.4, calcaire: 2.4 };
/** T95 — ce qu'on garde de la photo des façades : bornes de son facteur de clarté (joints, grains clairs) et part de son relief. */
export const HD_GRAIN = { joint: 0.985, clair: 1.02, relief: 0.12 };

type Mat = 'pierre' | 'calcaire';
type Genre = 'mur' | 'monu';
const ORDRE: Mat[] = ['pierre', 'calcaire'];
/** Nombre de matériaux du paquet (pastille des i/s). */
export const HD_N = ORDRE.length;
const GENRE: Record<Mat, Genre> = { pierre: 'mur', calcaire: 'monu' };
/** Cartes par matériau : c = couleur, n = normale + rugosité (le calcaire n'en a pas : ses pores sont cuits dans la couleur). */
const CARTES: Record<Mat, ('c' | 'n')[]> = { pierre: ['c', 'n'], calcaire: ['c'] };

/** Uniformes partagés par toutes les variantes (une seule valeur à animer). */
export const hdU = {
  hdMur: { value: 0 }, hdMonu: { value: 0 },
  hdPieC: { value: null as THREE.Texture | null }, hdPieN: { value: null as THREE.Texture | null },
  hdCalC: { value: null as THREE.Texture | null },
};
const TEX: Record<Mat, { value: THREE.Texture | null }[]> = { pierre: [hdU.hdPieC, hdU.hdPieN], calcaire: [hdU.hdCalC] };

// ---------------------------------------------------------------- shaders (insérés par scene.ts, inertes sans #define HD)

/** Clé du programme Lambert à texture des arcades des palais (`decor/palais.ts`) ; le fût de l'obélisque la partage (T254). */
export const CLE_ARCADES = 'arcades';
/** Façades (palais, hôtels) : coordonnées prises dans le monde (mètres le long du mur, hauteur), pierre seulement (les vitres,
 *  métal du masque, gardent leur reflet). `standard` : matériau à rugosité et métal ; sinon Lambert (soubassement à arcades). */
export function hdMurShader(sh: { uniforms: Record<string, unknown>; vertexShader: string; fragmentShader: string }, standard: boolean): void {
  pierreAuSoleil(sh, true, 'mur');
  Object.assign(sh.uniforms, hdU);
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n#ifdef HD\nvarying vec2 vHdUv;\n#endif')
    .replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef HD
	{ vec3 hp = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz, hn = normalize( mat3( modelMatrix ) * objectNormal );
	  vHdUv = vec2( hp.x * hn.z - hp.z * hn.x, hp.y ) / vec2( ${HD_PAS.pierreU.toFixed(1)}, ${HD_PAS.pierreV.toFixed(1)} ); }
#endif`);
  const couleur = `
#ifdef HD
	float hW = hdMur${standard ? ' * ( 1.0 - metalnessFactor )' : ''};
	// relief et rugosité lus de près seulement (fondu de 1 à 2 cm par pixel ; plus loin les joints restent dans la couleur) : lecture dans une branche,
	// dérivées prises avant elle (textureGrad)
	vec2 hGx = dFdx( vHdUv ), hGy = dFdy( vHdUv ), hM = vec2( ${HD_PAS.pierreU.toFixed(1)}, ${HD_PAS.pierreV.toFixed(1)} );
	float hF = max( dot( hGx * hM, hGx * hM ), dot( hGy * hM, hGy * hM ) ), hK = 1.0 - smoothstep( 0.0001, 0.0004, hF );
	vec3 hNR = vec3( 0.5 );
	if ( hK * hW > 0.0 ) hNR = mix( hNR, textureGrad( hdPieN, vHdUv, hGx, hGy ).rgb, hK );
	// T95 : le grain seul. La photo est un appareil de petits moellons bruns : on n'en garde que la clarté (pas sa teinte), et ses
	// joints sombres sont bornés à ${(1 - HD_GRAIN.joint) * 100 | 0} % (la vraie pierre des palais est lisse, à joints fins) ; son relief est réduit d'autant plus bas
	{ float hG = dot( texture2D( hdPieC, vHdUv ).rgb, vec3( 0.3333 ) ); diffuseColor.rgb *= mix( 1.0, clamp( hG * hG * 4.0, ${HD_GRAIN.joint.toFixed(2)}, ${HD_GRAIN.clair.toFixed(2)} ), hW ); }
${standard ? '	roughnessFactor = clamp( roughnessFactor * mix( 1.0, 0.5 + hNR.b, hW ), 0.18, 1.0 );\n' : ''}#endif`;
  const apres = standard ? '#include <metalnessmap_fragment>' : '#include <map_fragment>';
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n#ifdef HD\nuniform float hdMur; uniform sampler2D hdPieC; uniform sampler2D hdPieN; varying vec2 vHdUv;\n#endif')
    .replace(apres, apres + couleur)
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
#ifdef HD
	{ vec2 hn = ( hNR.rg * 2.0 - 1.0 ) * ( hW * ${HD_GRAIN.relief.toFixed(2)} ); vec3 hT = normalize( cross( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz, normal ) );
	  normal = normalize( normal + hn.x * hT + hn.y * cross( normal, hT ) ); }
#endif`);
}

/** Pierre des monuments (guérites, balustrades, colonnes, corniches, piles, chevaux) : matériaux Lambert à couleurs de sommet,
 *  partagés avec d'autres objets. Une lecture de couleur par pixel, sans carte normale ; projection sur le plan le plus face à la
 *  normale (choisie par pixel : pas de traînée sur les cylindres) ; seuls les sommets couleur pierre (clairs, chauds) la reçoivent
 *  (ardoise, métal peint, vitres sombres, bronze restent tels quels). Fondu par `hdMonu`. Instancié ou non. */
export function hdMonuShader(sh: { uniforms: Record<string, unknown>; vertexShader: string; fragmentShader: string }): void {
  pierreAuSoleil(sh);
  Object.assign(sh.uniforms, hdU);
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n#ifdef HD\nvarying vec3 vHdP; varying vec3 vHdN;\n#endif')
    .replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef HD
	{ vec4 hp = vec4( transformed, 1.0 ); vec3 hn = objectNormal;
	#ifdef USE_INSTANCING
	  hp = instanceMatrix * hp; hn = mat3( instanceMatrix ) * hn;
	#endif
	  vHdP = ( modelMatrix * hp ).xyz; vHdN = mat3( modelMatrix ) * hn; }
#endif`);
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n#ifdef HD\nuniform float hdMonu; uniform sampler2D hdCalC; varying vec3 vHdP; varying vec3 vHdN;\n#endif')
    .replace('#include <emissivemap_fragment>', `#ifdef HD
	{ vec3 hn = abs( vHdN ); vec2 hq = hn.y > max( hn.x, hn.z ) ? vHdP.xz : ( hn.x > hn.z ? vHdP.zy : vHdP.xy );
	  float hS = smoothstep( 0.22, 0.36, dot( vColor.rgb, vec3( 0.3, 0.59, 0.11 ) ) ) * smoothstep( 0.03, 0.07, vColor.r - vColor.b ) * step( min( vColor.r, min( vColor.g, vColor.b ) ), 0.76 ) * hdMonu;
	  // (lecture sans branche : une branche avec textureGrad, qui devait épargner la lecture hors pierre et au loin, coûtait plus
	  // en émulation qu'elle n'épargnait ; non mesuré sur un GPU d'iPhone)
	  float hC = dot( texture2D( hdCalC, hq / ${HD_PAS.calcaire.toFixed(1)} ).rgb, vec3( 0.3333 ) );
	  // contraste poussé (× 1,7) : à la caméra de jeu les pores fins ne se lisent plus, seules les variations moyennes restent
	  // T95 : la clarté de la photo seulement, pour que la pierre garde sa teinte quand le paquet arrive
	  diffuseColor.rgb *= max( mix( 1.0, hC * hC * 4.0, hS * 1.7 ), 0.25 ); }
#endif
#include <emissivemap_fragment>`);
}

// ---------------------------------------------------------------- matériaux inscrits et variantes

const inscrits: { base: THREE.Material; genre: Genre; hd: THREE.Material | null }[] = [];
/** scene.ts inscrit les matériaux dont le shader porte les blocs #ifdef HD. */
export function hdInscrire<T extends THREE.Material>(base: T, genre: Genre): T { inscrits.push({ base, genre, hd: null }); return base; }
/** Le matériau d'origine d'une variante du paquet photo (ou le matériau lui-même). T191 : les zones dérivent les leurs de celui-là. */
export const hdBase = (m: THREE.Material): THREE.Material => inscrits.find(e => e.hd === m)?.base ?? m;
/** Ajoute le calcaire photo (inerte sans #define HD) au shader d'un matériau Lambert à couleurs de sommet, et l'inscrit. La clé de
 *  programme ne change pas : sans paquet, le programme est le même que celui du matériau d'origine. */
export function hdMonu<T extends THREE.Material>(m: T): T {
  const avant = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => { avant.call(m, sh, r); hdMonuShader(sh); };
  return hdInscrire(m, 'monu');
}

// ---------------------------------------------------------------- lecteur KTX2 (sans supercompression, formats ci-dessous)

/** Formats lus (VK_FORMAT_ASTC_nxn_UNORM_BLOCK) → format interne WebGL (COMPRESSED_RGBA_ASTC_nxn_KHR) et taille de bloc. */
const FORMATS: Record<number, [number, number]> = { 157: [0x93B0, 4], 161: [0x93B2, 5], 165: [0x93B4, 6], 171: [0x93B7, 8] };
const KTX2_ID = [0xAB, 0x4B, 0x54, 0x58, 0x20, 0x32, 0x30, 0xBB, 0x0D, 0x0A, 0x1A, 0x0A];
/** Lit un KTX2 écrit par tools/tex/pack.py. Lève une erreur sur tout autre contenu (page d'erreur HTML, fichier tronqué). */
export interface Ktx2 { format: number; bloc: number; largeur: number; hauteur: number; niveaux: { data: Uint8Array; width: number; height: number }[] }
export function lireKtx2(buf: ArrayBuffer): Ktx2 {
  const d = new DataView(buf);
  if (buf.byteLength < 104 || KTX2_ID.some((v, i) => d.getUint8(i) !== v)) throw new Error('pas un KTX2');
  const vk = d.getUint32(12, true), largeur = d.getUint32(20, true), hauteur = d.getUint32(24, true), n = d.getUint32(40, true);
  const f = FORMATS[vk];
  if (f === undefined || d.getUint32(44, true) !== 0 || n < 1 || n > 16) throw new Error('KTX2 non pris en charge');
  const niveaux = [];
  for (let i = 0; i < n; i++) {
    const o = d.getUint32(80 + 24 * i, true), l = d.getUint32(88 + 24 * i, true);
    if (d.getUint32(84 + 24 * i, true) !== 0 || o + l > buf.byteLength || l === 0) throw new Error('KTX2 tronqué');
    niveaux.push({ data: new Uint8Array(buf, o, l), width: Math.max(1, largeur >> i), height: Math.max(1, hauteur >> i) });
  }
  return { format: f[0], bloc: f[1], largeur, hauteur, niveaux };
}
// ---------------------------------------------------------------- envoi au GPU par petits morceaux
// Three enverrait les 11 niveaux d'un fichier d'un coup (jusqu'à 517 ms d'image figée en émulation, où l'ASTC est décodé à
// l'envoi). Ici la texture est allouée (texStorage2D) puis remplie par bandes de blocs, OCTETS_IMAGE au plus par image, depuis
// hdTick ; Three la lit comme une ExternalTexture (aucun envoi de sa part). Elle est libérée ici, jamais par Three.
const OCTETS_IMAGE = 64 * 1024;
// T298, T444 : derrière l'écran de chargement personne ne voit une image longue : bandes huit fois plus larges
const OCTETS_ACCUEIL = 8 * OCTETS_IMAGE;
interface Envoi { k: Ktx2; gl: WebGLTexture; /** −1 : texture simple ; sinon couche d'un tableau */ couche: number; niveau: number; ligne: number; fait: () => void; rate: (e: Error) => void }
const envois: Envoi[] = [];
const vivantes = new Set<WebGLTexture>();
// rendu0 : le rendu donné avant le départ (hdAvance), pour l'envoi du modèle du joueur derrière l'écran d'accueil (paquet.ts)
let rendu0: THREE.WebGLRenderer | null = null;
const rendu = (): THREE.WebGLRenderer => ctx?.renderer ?? rendu0!;
function glDe(): WebGL2RenderingContext { return rendu().getContext() as WebGL2RenderingContext; }
function lier(t: WebGLTexture, tableau = false): void { const gl = glDe(); rendu().state.bindTexture(tableau ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_2D, t); }
/** Alloue la texture et met ses niveaux dans la file ; la promesse se résout quand tout est envoyé. */
function envoyer(k: Ktx2, net = 0): { t: THREE.ExternalTexture; fin: Promise<void> } {
  const gl = glDe(), tex = gl.createTexture()!; vivantes.add(tex); lier(tex);
  gl.texStorage2D(gl.TEXTURE_2D, k.niveaux.length, k.format, k.largeur, k.hauteur);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  // un seul niveau lu (pas trilinéaire) : moitié moins de texels ; la photo aplanie ne montre pas de marche entre niveaux ; sans
  // filtrage anisotrope (l'anisotropie 2 de l'étude coûtait ~10 % d'image en émulation, vue de jeu)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_NEAREST);
  // T1451 : un visage plein écran se lit entre deux niveaux, et de biais (joues, tempes)
  if (net) { const e = gl.getExtension('EXT_texture_filter_anisotropic'); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); if (e) gl.texParameterf(gl.TEXTURE_2D, e.TEXTURE_MAX_ANISOTROPY_EXT, net); }
  const fin = new Promise<void>((fait, rate) => envois.push({ k, gl: tex, couche: -1, niveau: k.niveaux.length - 1, ligne: 0, fait, rate }));   // petits niveaux d'abord
  if (ctx?.instantane) pousser(Infinity);
  return { t: new THREE.ExternalTexture(tex), fin };
}
/** Vrai si la dernière image a envoyé des octets de texture d'un paquet à la carte graphique (T196 : une zone ne monte rien dans
 *  cette image-là, client/src/zones/zones.ts). */
export const hdEnvoie = (): boolean => envoiImage;
let envoiImage = false;
/** Envoie au plus `budget` octets (au moins une bande de blocs). */
function pousser(budget: number): void {
  envoiImage = envois.length > 0;
  if (!envois.length) return;
  const gl = glDe();
  while (envois.length && budget > 0) {
    const e = envois[0], n = e.k.niveaux[e.niveau], b = e.k.bloc, bx = Math.ceil(n.width / b), by = Math.ceil(n.height / b), rang = bx * 16;
    const lignes = Math.min(by - e.ligne, Math.max(1, Math.floor(budget / rang))), y = e.ligne * b;
    const h = Math.min(lignes * b, n.height - y), octets = n.data.subarray(e.ligne * rang, (e.ligne + lignes) * rang); lier(e.gl, e.couche >= 0);
    if (e.couche < 0) gl.compressedTexSubImage2D(gl.TEXTURE_2D, e.niveau, 0, y, n.width, h, e.k.format, octets);
    else gl.compressedTexSubImage3D(gl.TEXTURE_2D_ARRAY, e.niveau, 0, y, e.couche, n.width, h, 1, e.k.format, octets);
    budget -= lignes * rang; e.ligne += lignes;
    if (e.ligne >= by) { e.ligne = 0; e.niveau--; if (e.niveau < 0) { envois.shift(); e.fait(); } }
  }
}
function liberer(t: THREE.Texture | null): void {
  const gl = (t as THREE.ExternalTexture | null)?.sourceTexture as WebGLTexture | undefined;
  if (gl && vivantes.delete(gl)) glDe().deleteTexture(gl);
  etat.textures = vivantes.size;
}

/** Paquet des personnes proches (T74) : la même file d'envoi par bandes pour ses KTX2. `srgb` : format ASTC sRGB, le GPU décode
 *  la couleur ; `net` : filtrage entre niveaux, avec cette anisotropie. Null sans ASTC, ou avant hdDemarrer et hdAvance ; la texture rendue se libère avec hdLiberer. */
export function hdEnvoyer(k: Ktx2, srgb: boolean, net = 0): { t: THREE.ExternalTexture; fin: Promise<void> } | null {
  if (!(ctx || rendu0) || !rendu().extensions.has('WEBGL_compressed_texture_astc')) return null;
  return envoyer(srgb ? { ...k, format: k.format + 0x20 } : k, net);
}
/** T1231 : un tableau de cartes de même format et de même taille, une par couche, rempli par la même file (têtes des passants, paquet.ts). Alloué à la première, qui en fixe le format ;
 *  `envoyer` se résout quand la couche est au GPU. Mêmes conditions que hdEnvoyer. */
export interface HdTableau { t: THREE.ExternalTexture; envoyer(k: Ktx2, couche: number): Promise<void> }
export function hdTableau(m: Ktx2, couches: number, srgb: boolean): HdTableau | null {
  if (!(ctx || rendu0) || !rendu().extensions.has('WEBGL_compressed_texture_astc')) return null;
  const gl = glDe(), tex = gl.createTexture()!, format = m.format + (srgb ? 0x20 : 0), T = gl.TEXTURE_2D_ARRAY; vivantes.add(tex); lier(tex, true);
  gl.texStorage3D(T, m.niveaux.length, format, m.largeur, m.hauteur, couches);
  gl.texParameteri(T, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(T, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.texParameteri(T, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(T, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_NEAREST);
  return { t: new THREE.ExternalTexture(tex), envoyer: (k, couche) => new Promise<void>((fait, rate) => {
    if (k.format !== m.format || k.largeur !== m.largeur || k.hauteur !== m.hauteur || k.niveaux.length !== m.niveaux.length) { rate(new Error('tableau : carte d\'un autre format')); return; }
    envois.push({ k: { ...k, format }, gl: tex, couche, niveau: k.niveaux.length - 1, ligne: 0, fait, rate }); if (ctx?.instantane) pousser(Infinity); }) };
}
export function hdLiberer(t: THREE.Texture): void { liberer(t); }
/** Avant le départ : ouvre la file d'envoi (hdEnvoyer, vidée par hdTick à chaque image) sans rien demander. Faux sans ASTC. */
export function hdAvance(renderer: THREE.WebGLRenderer): boolean { rendu0 = renderer; return renderer.extensions.has('WEBGL_compressed_texture_astc'); }
/** Ce qui part avec le paquet photo, au départ de la partie et quel que soit son sort (paquet.ts) : inscrit avant hdDemarrer. */
const suites: ((c: { stable: Promise<boolean>; instantane: boolean }) => Promise<void>)[] = [];
export function hdSuite(f: (c: { stable: Promise<boolean>; instantane: boolean }) => Promise<void>): void { suites.push(f); }

// ---------------------------------------------------------------- chargement

export interface HdEtat {
  /** 'repos' avant le départ, 'attente' tant que la finesse est au minimum (rien n'est chargé), 'charge' pendant, 'actif' dès qu'un
   *  matériau est posé, 'ignore' si on reste sur les textures actuelles. */
  etat: 'repos' | 'attente' | 'charge' | 'actif' | 'ignore'; raison: string;
  /** par fichier : octets du KTX2, octets reçus du réseau (base64 : un tiers de plus ; 0 si cache), ms, pris dans le cache ? */
  fichiers: { nom: string; octets: number; recus: number; ms: number; cache: boolean }[];
  debit: number;            // octets/s mesurés sur le premier fichier venu du réseau (0 : non mesuré)
  poses: Mat[];             // matériaux posés, dans l'ordre
  compileMs: number[];      // attente de la compilation en arrière-plan, par variante
  octetsGpu: number;        // mémoire graphique des textures envoyées
  textures: number;         // textures du paquet vivantes au GPU
  pireImageMs: number;      // plus longue image pendant le chargement (horloge réelle, entre deux appels de hdTick)
  ciel: boolean;            // ciel photo reçu et confié à `ciel-photo.ts` (envoi par bandes puis fondu)
}
const etat: HdEtat = { etat: 'repos', raison: '', fichiers: [], debit: 0, poses: [], compileMs: [], octetsGpu: 0, textures: 0, pireImageMs: 0, ciel: false };
export const hdEtat = (): HdEtat => etat;
export const hdActif = (): boolean => etat.etat === 'actif' || etat.etat === 'charge';

interface Ctx { renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.Camera; instantane: boolean; degrade: () => boolean }
// T444 : derrière l'écran de chargement (hdAccueil), les paquets sont envoyés par larges bandes, sans fondu, et le débit n'est pas jugé
// (l'attente est bornée par boucle.ts) ; la partie lancée, 64 Ko par image et fondus, comme avant
let accueil = false;
// T444 : la pose des photos attend que les matières d'origine soient préparées (programmes liés et dessinés une fois) : si le garde-fou
// retire les photos en jeu, elles reviennent sans rien lier (règle T34)
let porte: Promise<void> = Promise.resolve(), retenue = false;
export function hdRetenirPose(p: Promise<void>): void { retenue = true; porte = p.then(() => { retenue = false; }); }
export function hdAccueil(v: boolean): void { accueil = v; }
let ctx: Ctx | null = null, annule: AbortController | null = null, enCours: THREE.Texture[] = [];
const cible: Record<Mat, number> = { pierre: 0, calcaire: 0 };

const params = () => new URLSearchParams(location.search);
const ENV = (import.meta as unknown as { env?: Record<string, string> }).env ?? {};
/** Extension servie, fixée à la construction (VITE_HD_EXT). Par défaut `.ktx2.txt` : le KTX2 en base64, texte ASCII, décodé ici
 *  après réception (l'hébergeur d'artefacts refuse `.ktx2` ; GitHub Pages compresse le texte en transit) ; le même fichier sert
 *  aux deux endroits. `VITE_HD_EXT=.ktx2` : le binaire tel quel, pour un hébergement ordinaire (`pack.py --bin`). */
const EXT = ENV.VITE_HD_EXT ?? '.ktx2.txt', B64 = EXT.endsWith('.txt');
/** Base64 ASCII → octets. Tout autre contenu (page d'erreur) est refusé comme un fichier qui n'est pas un KTX2. */
export function deBase64(buf: ArrayBuffer): ArrayBuffer {
  try {
    const s = new TextDecoder().decode(buf), natif = (Uint8Array as unknown as { fromBase64?: (s: string) => Uint8Array }).fromBase64;
    if (natif) return natif.call(Uint8Array, s).buffer as ArrayBuffer;
    const b = atob(s), out = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) out[i] = b.charCodeAt(i);
    return out.buffer;
  } catch { throw new Error('pas un KTX2'); }
}
function base(): string {
  const b = params().get('hdbase') ?? ENV.VITE_HD_BASE ?? 'tex/';
  return b.endsWith('/') ? b : b + '/';
}
async function menage(): Promise<void> {
  try { for (const k of await caches.keys()) if (k.startsWith(CACHE) && k !== CACHE + HD_VERSION) await caches.delete(k); } catch { /* pas de cache ici (cadre isolé) */ }
}
async function duCache(url: string): Promise<ArrayBuffer | null> {
  try { const r = await (await caches.open(CACHE + HD_VERSION)).match(url); return r ? await r.arrayBuffer() : null; } catch { return null; }
}
async function auCache(url: string, buf: ArrayBuffer): Promise<void> {
  try { await (await caches.open(CACHE + HD_VERSION)).put(url, new Response(buf.slice(0), { headers: { 'Content-Type': 'image/ktx2' } })); } catch { /* quota, cadre isolé */ }
}

// credentials: 'same-origin' et non 'omit' : sur l'artefact, les fichiers tex/ répondent HTTP 403 sans le cookie de la page (iPhone, 23 déc.) ; 'omit' les privait de ce cookie
/** Télécharge un fichier ; sur le premier, juge le débit en cours de route et abandonne s'il est trop faible. */
async function telecharger(url: string, jugeDebit: boolean, signal: AbortSignal): Promise<ArrayBuffer> {
  const r = await fetch(url, { signal, credentials: 'same-origin' });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  if (!r.body) return r.arrayBuffer();
  const lecteur = r.body.getReader(), morceaux: Uint8Array[] = []; let n = 0, t0 = 0;
  for (;;) {
    const { done, value } = await lecteur.read();
    if (done) break;
    if (!t0) t0 = performance.now();          // le débit se compte à partir du premier morceau reçu
    morceaux.push(value); n += value.length;
    const dt = performance.now() - t0;
    if (jugeDebit && !accueil && dt >= DEBIT_APRES_MS) {
      etat.debit = n / dt * 1000;
      if (etat.debit < DEBIT_MIN) { void lecteur.cancel(); throw new Error('débit'); }
      jugeDebit = false;
    }
  }
  if (jugeDebit && t0) etat.debit = n / Math.max(1, performance.now() - t0) * 1000;
  const out = new Uint8Array(n); let o = 0; for (const m of morceaux) { out.set(m, o); o += m.length; }
  return out.buffer;
}

/** Compile en arrière-plan les variantes HD des matériaux du genre, puis les pose. */
async function poser(genre: Genre): Promise<void> {
  const c = ctx!, aFaire = inscrits.filter(e => e.genre === genre && !e.hd);
  if (!aFaire.length) return;
  for (const e of aFaire) {
    const v = e.base.clone(); v.onBeforeCompile = e.base.onBeforeCompile; const cle = e.base.customProgramCacheKey();
    // T271 : la couleur est partagée, pas copiée : la nuit change celle des murs éclairés par renvoi (`basculerRenvois`, soleil.ts)
    if ('color' in e.base) (v as unknown as { color: unknown }).color = e.base.color;
    v.customProgramCacheKey = () => cle; v.defines = { ...(v.defines ?? {}), HD: 1 }; accorder(v); suivre(v); e.hd = v;
  }
  // mêmes maillages, mêmes réglages d'ombre : le programme compilé ici est celui que le rendu demandera
  const cibles: { m: THREE.Mesh; hd: THREE.Material }[] = [], tmp = new THREE.Group();
  c.scene.traverse(o => { const m = o as THREE.Mesh; if (!m.isMesh || Array.isArray(m.material)) return;
    const e = aFaire.find(x => x.base === m.material); if (!e) return;
    cibles.push({ m, hd: e.hd! });
    // un maillage instancié compile une autre variante du programme : le double doit l'être aussi (même tampon d'instances)
    const im = m as THREE.InstancedMesh, k = im.isInstancedMesh ? Object.assign(new THREE.InstancedMesh(m.geometry, e.hd!, im.count), { instanceMatrix: im.instanceMatrix, instanceColor: im.instanceColor }) : new THREE.Mesh(m.geometry, e.hd!);
    k.receiveShadow = m.receiveShadow; k.castShadow = m.castShadow; k.matrixAutoUpdate = false; k.matrixWorld.copy(m.matrixWorld); k.matrixWorldAutoUpdate = false; tmp.add(k); });
  const t0 = performance.now();
  await c.renderer.compileAsync(tmp, c.camera, c.scene);
  etat.compileMs.push(Math.round(performance.now() - t0));
  if (etat.etat === 'ignore') return;   // coupé entre-temps
  if (!masque) for (const { m, hd } of cibles) m.material = hd;
}
/** T444 : pari du départ perdu (finesse.ts). Les photos sont déjà au GPU : les matières d'origine, liées elles aussi, reprennent leur
 *  place, et les photos reviennent en fondu quand la finesse s'est tenue au-dessus du minimum, comme un paquet qui attend. */
let masque = false;
function habiller(photos: boolean): void {
  ctx!.scene.traverse(o => { const m = o as THREE.Mesh; if (!m.isMesh) return; const e = inscrits.find(x => x.hd && (photos ? x.base : x.hd) === m.material); if (e) { m.material = photos ? e.hd! : e.base; accorder(m.material); } });
}
export function hdMasquer(): void {
  if (!ctx || masque || !hdActif()) return;
  masque = true; stableDepuis = 0; habiller(false); hdU.hdMur.value = hdU.hdMonu.value = 0;
  etat.etat = 'attente'; etat.raison = 'finesse au minimum';
}
function demasquer(): void { masque = false; habiller(true); etat.etat = etat.poses.length ? 'actif' : 'charge'; etat.raison = ''; }

// Finesse au minimum au départ (T74, 22 déc. : l'iPhone du propriétaire, qui tient 60 i/s à x2, est une fois parti à x0,75 puis
// remonté ; le refus définitif d'avant lui aurait retiré les deux paquets pour toute la partie). On attend : rien n'est chargé
// tant que la finesse est au minimum ; les paquets partent quand elle s'est tenue au-dessus STABLE_MS de suite (hdTick). Un
// téléphone qui reste au minimum ne charge rien ; un paquet retiré par le garde-fou une fois chargé reste retiré (hdCouper).
const STABLE_MS = 4000;
// photos cachées par un pari perdu (hdMasquer) : le temps qu'elles auraient mis à venir. Revenues à 5 s, cinq téléphones simulés de
// finesse.test.ts passaient 4 s de plus sous 50 i/s
const RETOUR_MS = 8000;
let stableDepuis = 0, lever: ((ok: boolean) => void) | null = null;
function attendreFinesse(c: Ctx): Promise<boolean> {
  if (!c.degrade()) return Promise.resolve(true);
  etat.etat = 'attente'; etat.raison = 'finesse au minimum'; stableDepuis = 0;
  return new Promise(f => { lever = f; });
}
/** Vrai tant que les paquets attendent que la finesse quitte le minimum, même si les photos, elles, sont écartées (?hd=0, ASTC absent). */
export const hdAttendFinesse = (): boolean => lever !== null || masque;
function veiller(now: number): void {
  if ((!lever && !masque) || !ctx) return;
  if (ctx.degrade()) stableDepuis = 0;
  else if (!stableDepuis) stableDepuis = now;
  else if (now - stableDepuis >= (masque ? RETOUR_MS : STABLE_MS)) { if (masque) demasquer(); if (lever) { const f = lever; lever = null; f(true); } }
}
async function charger(stable: Promise<boolean>): Promise<void> {
  const c = ctx!, q = params();
  void menage();
  // page ouverte en fichier (tests du dépôt) : pas de demande, sauf adresse donnée exprès (?hdbase=, mesures)
  if (location.protocol === 'file:' && !q.get('hdbase')) return ignorer('page locale');
  const conn = (navigator as unknown as { connection?: { saveData?: boolean } }).connection;
  if (q.get('hd') === '0') return ignorer('?hd=0');
  if (conn?.saveData) return ignorer('économie de données');
  if (!c.renderer.extensions.has('WEBGL_compressed_texture_astc')) return ignorer('ASTC absent');
  // coupé pendant l'attente (hdCouper) : la raison reste
  if (!await stable) return;
  etat.raison = ''; etat.etat = 'charge'; annule = new AbortController();
  let premier = true, suite: Promise<void> = Promise.resolve();
  try {
    for (const mat of ORDRE) {
      const tex: THREE.ExternalTexture[] = []; enCours = tex;
      for (const carte of CARTES[mat]) {
        const nom = `${HD_VERSION}-${mat}-${carte}${EXT}`, url = new URL(base() + nom, document.baseURI).href, t0 = performance.now();
        let buf = await duCache(url), recus = 0; const cache = !!buf;   // le cache garde le fichier déjà décodé
        if (!buf) {
          const garde = window.setTimeout(() => annule?.abort(), DELAI_MS);
          try { buf = await telecharger(url, premier, annule.signal); } finally { clearTimeout(garde); }
          premier = false; recus = buf.byteLength;
          if (B64) buf = deBase64(buf);
        }
        const k = lireKtx2(buf);   // lève une erreur si ce n'est pas un KTX2 (rien n'est mis en cache)
        if (!cache) void auCache(url, buf);
        if ((etat.etat as string) === 'ignore') return;
        const { t, fin } = envoyer(k); tex.push(t); etat.textures = vivantes.size;
        await fin;                                                   // envoyé par morceaux, image après image
        etat.fichiers.push({ nom, octets: buf.byteLength, recus, ms: Math.round(performance.now() - t0), cache });
        etat.octetsGpu += k.niveaux.reduce((s, m) => s + m.data.byteLength, 0);
      }
      TEX[mat].forEach((u, i) => { u.value = tex[i]; }); enCours = [];
      const pose = suite.then(() => porte).then(async () => {
        if ((etat.etat as string) === 'ignore') return;
        await poser(GENRE[mat]);
        if ((etat.etat as string) === 'ignore') return;
        if (!masque) etat.etat = 'actif';
        etat.poses.push(mat); cible[mat] = 1;
        if (c.instantane) hdTick(FONDU_S);
      });
      // la pose retenue (porte) n'arrête pas les téléchargements suivants
      suite = pose; pose.catch(() => undefined);
      if (!retenue) await pose;
      if ((etat.etat as string) === 'ignore') return;
    }
    await chargerCiel(premier); await suite;
  } catch (e) {
    for (const t of enCours) liberer(t);   // textures déjà envoyées d'un matériau incomplet
    // seules les textures photo quittent la file : celles du paquet des personnes (T74) y restent et finissent d'être envoyées
    for (let i = envois.length - 1; i >= 0; i--) if (!vivantes.has(envois[i].gl)) envois.splice(i, 1);
    enCours = [];
    if ((etat.etat as string) === 'ignore') return;   // coupé par le garde-fou pendant le chargement
    const m = e instanceof Error ? e.message : String(e);
    // ce qui est déjà posé reste ; le reste garde les textures actuelles
    if (etat.poses.length) etat.raison = 'incomplet : ' + m; else ignorer(m === 'débit' ? 'débit trop faible' : annule?.signal.aborted ? 'délai dépassé' : 'réseau : ' + m);
  }
}
/** Le ciel photo se branche ici au chargement (`decor/ciel-photo.ts` ; ce fichier-ci reste sans import du décor, lu par vitest). */
let ciel: { nom: string; poser: (b: Blob, instantane: boolean) => Promise<void>; tick: (force?: number, vite?: boolean) => boolean } | null = null, cielEnRoute = false;
export function hdBrancherCiel(c: NonNullable<typeof ciel>): void { ciel = c; }
/** Le ciel photo (T80) : dernier fichier du paquet, sous les mêmes règles (débit, délai, cache, coupure
 *  par le garde-fou pendant la réception) ; s'il manque ou n'est pas l'image attendue, le ciel peint reste et le paquet est
 *  noté incomplet. Une fois posé il reste, même si le garde-fou retire les photos des bâtiments : il ne coûte rien par image. */
async function chargerCiel(jugeDebit: boolean): Promise<void> {
  if (!ciel) return;
  const url = new URL(`${base()}${ciel.nom}${B64 ? '.txt' : ''}`, document.baseURI).href;
  let buf = await duCache(url); const cache = !!buf;
  if (!buf) {
    const garde = window.setTimeout(() => annule?.abort(), DELAI_MS);
    try { buf = await telecharger(url, jugeDebit, annule!.signal); } finally { clearTimeout(garde); }
    if (B64) buf = deBase64(buf);
  }
  if (etat.etat === 'ignore') return;
  await ciel.poser(new Blob([buf], { type: 'image/jpeg' }), ctx!.instantane); cielEnRoute = !ctx!.instantane;
  if (!cache) void auCache(url, buf);
  etat.ciel = true;
}
function ignorer(raison: string): void { etat.etat = 'ignore'; etat.raison = raison; }

/** Une seule fois : derrière l'écran de chargement (T444), ou au départ pour un téléphone réglé au plus grossier. `degrade` : la finesse est au minimum (les paquets
 *  attendent qu'elle en soit sortie pour de bon). `instantane` : sans fondu (tests sans boucle). */
export function hdDemarrer(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, degrade: () => boolean, instantane = false): Promise<void> {
  if (ctx) return Promise.resolve();
  ctx = { renderer, scene, camera, degrade, instantane };
  const stable = attendreFinesse(ctx);
  return Promise.all([charger(stable), ...suites.map(f => f({ stable, instantane }))]).then(() => { fini = true; });
}
let fini = false;
/** Tout ce qui devait arriver (photos, ciel, paquet des personnes) est posé ou abandonné (banc de mesure, jeu/banc.ts). */
export const hdFini = (): boolean => fini;
/** T444 : et tout est à l'écran, ciel compris (envoi et fondus finis) : plus aucune texture ne changera. */
export const hdPose = (): boolean => fini && !cielEnRoute && !envois.length && hdU.hdMur.value >= cible.pierre && hdU.hdMonu.value >= cible.calcaire;
/** Fondu des matériaux posés ; à appeler à chaque image. Horloge réelle (le pas du jeu est plafonné à 0,1 s : sur un
 *  téléphone lent le fondu durerait plus d'une seconde) ; `force` : avance de ce nombre de secondes (tests sans boucle). */
let dernierTick = 0;
export function hdTick(force?: number): void {
  const now = performance.now(), dt = force ?? (dernierTick ? (now - dernierTick) / 1000 : 0); dernierTick = now;
  veiller(now);
  if (etat.etat === 'charge' && force === undefined) etat.pireImageMs = Math.max(etat.pireImageMs, Math.round(dt * 1000));
  pousser(force !== undefined ? Infinity : accueil ? OCTETS_ACCUEIL : OCTETS_IMAGE);
  const t0 = performance.now(), vite = accueil && force === undefined;
  do cielEnRoute = ciel?.tick(force, vite) ?? false; while (vite && cielEnRoute && performance.now() - t0 < 8);
  const k = accueil ? 1 : dt / FONDU_S;
  if (!masque && hdU.hdMur.value < cible.pierre) hdU.hdMur.value = Math.min(cible.pierre, hdU.hdMur.value + k);
  if (!masque && hdU.hdMonu.value < cible.calcaire) hdU.hdMonu.value = Math.min(cible.calcaire, hdU.hdMonu.value + k);
}
/** Retour aux textures actuelles (garde-fou de fluidité) : matériaux de base reposés, textures et variantes libérées. */
export function hdCouper(raison: string): void {
  if (!ctx || etat.etat === 'ignore' || etat.etat === 'repos') return;
  annule?.abort(); ignorer(raison); masque = false;
  if (lever) { const f = lever; lever = null; f(false); }
  for (const e of envois.splice(0)) e.rate(new Error('coupé'));
  ctx.scene.traverse(o => { const m = o as THREE.Mesh; if (!m.isMesh) return; const e = inscrits.find(x => x.hd === m.material); if (e) { m.material = e.base; accorder(e.base); } });
  for (const e of inscrits) { e.hd?.dispose(); e.hd = null; }
  for (const m of ORDRE) { for (const u of TEX[m]) { liberer(u.value); u.value = null; } cible[m] = 0; }
  for (const t of enCours) liberer(t);
  hdU.hdMur.value = 0; hdU.hdMonu.value = 0; etat.octetsGpu = 0; etat.poses.length = 0;
}
