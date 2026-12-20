// T52 — textures photo chargées en arrière-plan, après le départ (propriétaire, 20 déc. : « oui c'est mieux, surtout sur les bâtiments »).
// Quatre matériaux, les bâtiments d'abord : pierre de façade (appareil, couleur « à plat » + normale/rugosité), calcaire des
// monuments (guérites, balustrades, colonnes, corniches, piles : couleur seule, pores cuits dedans), dalles de granit et pavés en
// éventail (couleur + normale/rugosité), en ASTC pré-encodé dans des KTX2 avec mipmaps (tools/tex/pack.py) : aucun transcodeur dans la page, le GPU lit le
// fichier tel quel. Le démarrage ne change pas : les matériaux de base sont compilés sans une ligne de plus (#ifdef HD) ; quand
// un matériau photo est arrivé, une variante du matériau est compilée en arrière-plan, posée, puis fondue en 1 s.
// On reste sur les textures actuelles si : ?hd=0, Save-Data, ASTC absent, garde-fou de fluidité déjà descendu, débit trop
// faible sur le premier fichier, erreur réseau. Rien ne dépend du cache : il n'est qu'un raccourci (versions anciennes effacées).
import * as THREE from 'three';

export const HD_VERSION = 'v2';
const CACHE = 'obelisque-tex-', FONDU_S = 1;
const DEBIT_MIN = 150e3;        // octets/s sur le premier fichier (1,2 Mbit/s) : en dessous, le paquet mettrait plus de 20 s
const DEBIT_APRES_MS = 1500;    // le débit est jugé après ce temps de réception (un fichier fini avant est assez rapide)
const DELAI_MS = 15000;         // un fichier qui n'arrive pas dans ce délai arrête tout
/** Mètres couverts par une répétition : dalles de 1,2 × 0,6 m (5 × 5 par photo, étirée en longueur), pavés de 10 cm (32 par photo), assises de 0,4 m. */
export const HD_PAS = { dallesU: 6.0, dallesV: 3.0, paves: 3.2, pierreU: 3.6, pierreV: 2.4, calcaire: 2.4 };

type Mat = 'pierre' | 'calcaire' | 'dalles' | 'paves';
type Genre = 'sol' | 'mur' | 'monu';
const ORDRE: Mat[] = ['pierre', 'calcaire', 'dalles', 'paves'];   // les bâtiments d'abord (avis du propriétaire), puis le sol
/** Nombre de matériaux du paquet (pastille des i/s). */
export const HD_N = ORDRE.length;
const GENRE: Record<Mat, Genre> = { pierre: 'mur', calcaire: 'monu', dalles: 'sol', paves: 'sol' };
/** Cartes par matériau : c = couleur, n = normale + rugosité (le calcaire n'en a pas : ses pores sont cuits dans la couleur). */
const CARTES: Record<Mat, ('c' | 'n')[]> = { pierre: ['c', 'n'], calcaire: ['c'], dalles: ['c', 'n'], paves: ['c', 'n'] };

/** Uniformes partagés par toutes les variantes (une seule valeur à animer). */
export const hdU = {
  hdSol: { value: new THREE.Vector2(0, 0) },   // fondu des dalles (x) et des pavés (y)
  hdMur: { value: 0 }, hdMonu: { value: 0 },
  hdDalC: { value: null as THREE.Texture | null }, hdDalN: { value: null as THREE.Texture | null },
  hdPavC: { value: null as THREE.Texture | null }, hdPavN: { value: null as THREE.Texture | null },
  hdPieC: { value: null as THREE.Texture | null }, hdPieN: { value: null as THREE.Texture | null },
  hdCalC: { value: null as THREE.Texture | null },
};
const TEX: Record<Mat, { value: THREE.Texture | null }[]> = { dalles: [hdU.hdDalC, hdU.hdDalN], paves: [hdU.hdPavC, hdU.hdPavN], pierre: [hdU.hdPieC, hdU.hdPieN], calcaire: [hdU.hdCalC] };

// ---------------------------------------------------------------- shaders (insérés par scene.ts, inertes sans #define HD)

export const HD_SOL_PARS = `
#ifdef HD
uniform vec2 hdSol; uniform sampler2D hdDalC; uniform sampler2D hdDalN; uniform sampler2D hdPavC; uniform sampler2D hdPavN;
#endif`;
/** Sol, juste avant « diffuseColor.rgb *= dt * 2.0 » : la photo remplace le détail peint là où le masque dit dalles ou pavés.
 *  Une seule paire de lectures par pixel (branche sur le matériau dominant, dérivées prises avant la branche). Contre la
 *  répétition, sans lecture de plus : la photo est aplanie hors ligne (rien de gros ne se répète), nos couches peintes (usure,
 *  teinte basse fréquence, ombres) restent par-dessus, chaque dalle reçoit sa propre nuance, les pavés une modulation lente. */
/** Empreinte d'un pixel au sol (m², carré du plus grand axe) où la photo du sol s'efface : pleine sous la première, absente au-delà de la seconde. */
const HD_SOL_NET = [0.006 ** 2, 0.012 ** 2];
export const hdSolCouleur = (w: number, h: number) => `
#ifdef HD
	vec2 hP = vMapUv * vec2( ${w.toFixed(1)}, ${h.toFixed(1)} );
	vec2 hGx = dFdx( hP ), hGy = dFdy( hP );
	// (flou, 20 déc.) la photo n'est posée que de près, là où elle est au moins aussi nette que le détail peint : lue sans filtrage
	// anisotrope, elle devenait une bouillie au-delà de quelques mètres (pavés en éventail perdus, netteté du sol −18 à −38 % à la
	// caméra de jeu) ; plus loin le détail peint (anisotropie 8) reste seul, et la photo n'y est plus lue du tout
	float hF = max( dot( hGx, hGx ), dot( hGy, hGy ) ), hN = 1.0 - smoothstep( ${HD_SOL_NET[0].toExponential(2)}, ${HD_SOL_NET[1].toExponential(2)}, hF );
	float hwD = wm.g * ( 1.0 - mk.a ) * hdSol.x * hN, hwP = wm.r * hdSol.y * hN, hW = max( hwD, hwP );
	vec3 hC = vec3( 0.5 ), hNR = vec3( 0.5 ); float hV = 1.0;
	// relief et rugosité ne se lisent que de près : au-delà de 2 cm par pixel la carte n'est plus lue (fondu avant la coupure)
	float hK = 1.0 - smoothstep( 0.0001, 0.0004, hF );
	if ( hwP > hwD ) {
		hC = textureGrad( hdPavC, hP / ${HD_PAS.paves.toFixed(1)}, hGx / ${HD_PAS.paves.toFixed(1)}, hGy / ${HD_PAS.paves.toFixed(1)} ).rgb;
		if ( hK > 0.0 ) hNR = mix( hNR, textureGrad( hdPavN, hP / ${HD_PAS.paves.toFixed(1)}, hGx / ${HD_PAS.paves.toFixed(1)}, hGy / ${HD_PAS.paves.toFixed(1)} ).rgb, hK );
		hV = 1.0 + 0.09 * sin( hP.x * 0.37 + 2.0 * sin( hP.y * 0.23 ) ) * sin( hP.y * 0.31 + 2.0 * sin( hP.x * 0.19 ) );
	} else if ( hwD > 0.0 ) {
		// dalles de 1,2 × 0,6 m comme sur la place : la photo (5 × 5 dalles carrées) est étirée en longueur et un rang sur deux
		// est décalé d'une demi-dalle (le décalage tombe sur un joint ; les dérivées sont prises avant, sans couture)
		vec2 hS = vec2( ${HD_PAS.dallesU.toFixed(1)}, ${HD_PAS.dallesV.toFixed(1)} ), hQ = hP / hS;
		hQ.x += 0.1 * mod( floor( hQ.y * 5.0 ), 2.0 );
		hC = textureGrad( hdDalC, hQ, hGx / hS, hGy / hS ).rgb;
		if ( hK > 0.0 ) hNR = mix( hNR, textureGrad( hdDalN, hQ, hGx / hS, hGy / hS ).rgb, hK );
		hV = 0.91 + 0.18 * fract( sin( dot( floor( hQ * 5.0 ), vec2( 12.9898, 78.233 ) ) ) * 43758.5453 );
	}
	dt = mix( dt, 0.5, hW );
	diffuseColor.rgb *= mix( vec3( 1.0 ), hC * hC * ( 4.0 * hV ), hW );
#endif`;
export const HD_SOL_RUGOSITE = `
#ifdef HD
	roughnessFactor = clamp( roughnessFactor * mix( 1.0, 0.5 + hNR.b, hW ), 0.18, 1.0 );
#endif`;
export const HD_SOL_NORMALE = `
#ifdef HD
	{ vec2 hn = ( hNR.rg * 2.0 - 1.0 ) * hW;
	  normal = normalize( normal + ( viewMatrix * vec4( hn.x, 0.0, - hn.y, 0.0 ) ).xyz ); }
#endif`;

/** Façades (palais, hôtels) : coordonnées prises dans le monde (mètres le long du mur, hauteur), pierre seulement (les vitres,
 *  métal du masque, gardent leur reflet). `standard` : matériau à rugosité et métal ; sinon Lambert (soubassement à arcades). */
export function hdMurShader(sh: { uniforms: Record<string, unknown>; vertexShader: string; fragmentShader: string }, standard: boolean): void {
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
	// dérivées prises avant elle (textureGrad), comme au sol
	vec2 hGx = dFdx( vHdUv ), hGy = dFdy( vHdUv ), hM = vec2( ${HD_PAS.pierreU.toFixed(1)}, ${HD_PAS.pierreV.toFixed(1)} );
	float hF = max( dot( hGx * hM, hGx * hM ), dot( hGy * hM, hGy * hM ) ), hK = 1.0 - smoothstep( 0.0001, 0.0004, hF );
	vec3 hNR = vec3( 0.5 );
	if ( hK * hW > 0.0 ) hNR = mix( hNR, textureGrad( hdPieN, vHdUv, hGx, hGy ).rgb, hK );
	{ vec3 hC = texture2D( hdPieC, vHdUv ).rgb; diffuseColor.rgb *= mix( vec3( 1.0 ), hC * hC * 4.0, hW ); }
${standard ? '	roughnessFactor = clamp( roughnessFactor * mix( 1.0, 0.5 + hNR.b, hW ), 0.18, 1.0 );\n' : ''}#endif`;
  const apres = standard ? '#include <metalnessmap_fragment>' : '#include <map_fragment>';
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n#ifdef HD\nuniform float hdMur; uniform sampler2D hdPieC; uniform sampler2D hdPieN; varying vec2 vHdUv;\n#endif')
    .replace(apres, apres + couleur)
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
#ifdef HD
	{ vec2 hn = ( hNR.rg * 2.0 - 1.0 ) * hW; vec3 hT = normalize( cross( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz, normal ) );
	  normal = normalize( normal + hn.x * hT + hn.y * cross( normal, hT ) ); }
#endif`);
}

/** Pierre des monuments (guérites, balustrades, colonnes, corniches, piles, chevaux) : matériaux Lambert à couleurs de sommet,
 *  partagés avec d'autres objets. Une lecture de couleur par pixel, sans carte normale ; projection sur le plan le plus face à la
 *  normale (choisie par pixel : pas de traînée sur les cylindres) ; seuls les sommets couleur pierre (clairs, chauds) la reçoivent
 *  (ardoise, métal peint, vitres sombres, bronze restent tels quels). Fondu par `hdMonu`. Instancié ou non. */
export function hdMonuShader(sh: { uniforms: Record<string, unknown>; vertexShader: string; fragmentShader: string }): void {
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
	  float hS = smoothstep( 0.22, 0.36, dot( vColor.rgb, vec3( 0.3, 0.59, 0.11 ) ) ) * smoothstep( 0.08, 0.18, vColor.r - vColor.b ) * hdMonu;
	  // (lecture sans branche : une branche avec textureGrad, qui devait épargner la lecture hors pierre et au loin, coûtait plus
	  // en émulation qu'elle n'épargnait ; non mesuré sur un GPU d'iPhone)
	  vec3 hC = texture2D( hdCalC, hq / ${HD_PAS.calcaire.toFixed(1)} ).rgb;
	  // contraste poussé (× 1,7) : à la caméra de jeu les pores fins ne se lisent plus, seules les variations moyennes restent
	  diffuseColor.rgb *= max( mix( vec3( 1.0 ), hC * hC * 4.0, hS * 1.7 ), 0.25 ); }
#endif
#include <emissivemap_fragment>`);
}

// ---------------------------------------------------------------- matériaux inscrits et variantes

const inscrits: { base: THREE.Material; genre: Genre; hd: THREE.Material | null }[] = [];
/** scene.ts inscrit les matériaux dont le shader porte les blocs #ifdef HD. */
export function hdInscrire<T extends THREE.Material>(base: T, genre: Genre): T { inscrits.push({ base, genre, hd: null }); return base; }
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
interface Envoi { k: Ktx2; gl: WebGLTexture; niveau: number; ligne: number; fait: () => void; rate: (e: Error) => void }
const envois: Envoi[] = [];
const vivantes = new Set<WebGLTexture>();
function glDe(): WebGL2RenderingContext { return ctx!.renderer.getContext() as WebGL2RenderingContext; }
function lier(t: WebGLTexture): void { ctx!.renderer.state.bindTexture(glDe().TEXTURE_2D, t); }
/** Alloue la texture et met ses niveaux dans la file ; la promesse se résout quand tout est envoyé. */
function envoyer(k: Ktx2): { t: THREE.ExternalTexture; fin: Promise<void> } {
  const gl = glDe(), tex = gl.createTexture()!; vivantes.add(tex); lier(tex);
  gl.texStorage2D(gl.TEXTURE_2D, k.niveaux.length, k.format, k.largeur, k.hauteur);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  // un seul niveau lu (pas trilinéaire) : moitié moins de texels ; la photo aplanie ne montre pas de marche entre niveaux ; sans
  // filtrage anisotrope (l'anisotropie 2 de l'étude coûtait ~10 % d'image en émulation, vue de jeu)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_NEAREST);
  const fin = new Promise<void>((fait, rate) => envois.push({ k, gl: tex, niveau: k.niveaux.length - 1, ligne: 0, fait, rate }));   // petits niveaux d'abord
  if (ctx!.instantane) pousser(Infinity);
  return { t: new THREE.ExternalTexture(tex), fin };
}
/** Envoie au plus `budget` octets (au moins une bande de blocs). */
function pousser(budget: number): void {
  if (!envois.length) return;
  const gl = glDe();
  while (envois.length && budget > 0) {
    const e = envois[0], n = e.k.niveaux[e.niveau], b = e.k.bloc, bx = Math.ceil(n.width / b), by = Math.ceil(n.height / b), rang = bx * 16;
    const lignes = Math.min(by - e.ligne, Math.max(1, Math.floor(budget / rang))), y = e.ligne * b;
    lier(e.gl);
    gl.compressedTexSubImage2D(gl.TEXTURE_2D, e.niveau, 0, y, n.width, Math.min(lignes * b, n.height - y), e.k.format, n.data.subarray(e.ligne * rang, (e.ligne + lignes) * rang));
    budget -= lignes * rang; e.ligne += lignes;
    if (e.ligne >= by) { e.ligne = 0; e.niveau--; if (e.niveau < 0) { envois.shift(); e.fait(); } }
  }
}
function liberer(t: THREE.Texture | null): void {
  const gl = (t as THREE.ExternalTexture | null)?.sourceTexture as WebGLTexture | undefined;
  if (gl && vivantes.delete(gl)) glDe().deleteTexture(gl);
  etat.textures = vivantes.size;
}

// ---------------------------------------------------------------- chargement

export interface HdEtat {
  /** 'repos' avant le départ, 'charge' pendant, 'actif' dès qu'un matériau est posé, 'ignore' si on reste sur les textures actuelles. */
  etat: 'repos' | 'charge' | 'actif' | 'ignore'; raison: string;
  /** par fichier : octets du KTX2, octets reçus du réseau (base64 : un tiers de plus ; 0 si cache), ms, pris dans le cache ? */
  fichiers: { nom: string; octets: number; recus: number; ms: number; cache: boolean }[];
  debit: number;            // octets/s mesurés sur le premier fichier venu du réseau (0 : non mesuré)
  poses: Mat[];             // matériaux posés, dans l'ordre
  compileMs: number[];      // attente de la compilation en arrière-plan, par variante
  octetsGpu: number;        // mémoire graphique des textures envoyées
  textures: number;         // textures du paquet vivantes au GPU
  pireImageMs: number;      // plus longue image pendant le chargement (horloge réelle, entre deux appels de hdTick)
}
const etat: HdEtat = { etat: 'repos', raison: '', fichiers: [], debit: 0, poses: [], compileMs: [], octetsGpu: 0, textures: 0, pireImageMs: 0 };
export const hdEtat = (): HdEtat => etat;
export const hdActif = (): boolean => etat.etat === 'actif' || etat.etat === 'charge';

interface Ctx { renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.Camera; instantane: boolean; degrade: () => boolean }
let ctx: Ctx | null = null, annule: AbortController | null = null, enCours: THREE.Texture[] = [];
const cible: Record<Mat, number> = { dalles: 0, paves: 0, pierre: 0, calcaire: 0 };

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

/** Télécharge un fichier ; sur le premier, juge le débit en cours de route et abandonne s'il est trop faible. */
async function telecharger(url: string, jugeDebit: boolean, signal: AbortSignal): Promise<ArrayBuffer> {
  const r = await fetch(url, { signal, credentials: 'omit' });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  if (!r.body) return r.arrayBuffer();
  const lecteur = r.body.getReader(), morceaux: Uint8Array[] = []; let n = 0, t0 = 0;
  for (;;) {
    const { done, value } = await lecteur.read();
    if (done) break;
    if (!t0) t0 = performance.now();          // le débit se compte à partir du premier morceau reçu
    morceaux.push(value); n += value.length;
    const dt = performance.now() - t0;
    if (jugeDebit && dt >= DEBIT_APRES_MS) {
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
    v.customProgramCacheKey = () => cle; v.defines = { ...(v.defines ?? {}), HD: 1 }; e.hd = v;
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
  for (const { m, hd } of cibles) m.material = hd;
}

async function charger(): Promise<void> {
  const c = ctx!, q = params();
  void menage();
  // page ouverte en fichier (tests du dépôt) : pas de demande, sauf adresse donnée exprès (?hdbase=, mesures)
  if (location.protocol === 'file:' && !q.get('hdbase')) return ignorer('page locale');
  const conn = (navigator as unknown as { connection?: { saveData?: boolean } }).connection;
  if (q.get('hd') === '0') return ignorer('?hd=0');
  if (conn?.saveData) return ignorer('économie de données');
  if (!c.renderer.extensions.has('WEBGL_compressed_texture_astc')) return ignorer('ASTC absent');
  if (c.degrade()) return ignorer('garde-fou');
  etat.etat = 'charge'; annule = new AbortController();
  let premier = true;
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
      await poser(GENRE[mat]);
      if ((etat.etat as string) === 'ignore') return;
      etat.etat = 'actif'; etat.poses.push(mat); cible[mat] = 1;
      if (c.instantane) hdTick(FONDU_S);
    }
  } catch (e) {
    for (const t of enCours) liberer(t);   // textures déjà envoyées d'un matériau incomplet
    enCours = []; envois.length = 0;
    if ((etat.etat as string) === 'ignore') return;   // coupé par le garde-fou pendant le chargement
    const m = e instanceof Error ? e.message : String(e);
    // ce qui est déjà posé reste ; le reste garde les textures actuelles
    if (etat.poses.length) etat.raison = 'incomplet : ' + m; else ignorer(m === 'débit' ? 'débit trop faible' : annule?.signal.aborted ? 'délai dépassé' : 'réseau : ' + m);
  }
}
function ignorer(raison: string): void { etat.etat = 'ignore'; etat.raison = raison; }

/** À appeler au départ de la partie (jamais avant : le démarrage ne change pas). `instantane` : sans fondu (tests sans boucle). */
export function hdDemarrer(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, degrade: () => boolean, instantane = false): Promise<void> {
  if (ctx) return Promise.resolve();
  ctx = { renderer, scene, camera, degrade, instantane };
  return charger();
}
/** Fondu des matériaux posés ; à appeler à chaque image. Horloge réelle (le pas du jeu est plafonné à 0,1 s : sur un
 *  téléphone lent le fondu durerait plus d'une seconde) ; `force` : avance de ce nombre de secondes (tests sans boucle). */
let dernierTick = 0;
export function hdTick(force?: number): void {
  const now = performance.now(), dt = force ?? (dernierTick ? (now - dernierTick) / 1000 : 0); dernierTick = now;
  if (etat.etat === 'charge' && force === undefined) etat.pireImageMs = Math.max(etat.pireImageMs, Math.round(dt * 1000));
  pousser(force === undefined ? OCTETS_IMAGE : Infinity);
  const s = hdU.hdSol.value, k = dt / FONDU_S;
  if (s.x < cible.dalles) s.x = Math.min(cible.dalles, s.x + k);
  if (s.y < cible.paves) s.y = Math.min(cible.paves, s.y + k);
  if (hdU.hdMur.value < cible.pierre) hdU.hdMur.value = Math.min(cible.pierre, hdU.hdMur.value + k);
  if (hdU.hdMonu.value < cible.calcaire) hdU.hdMonu.value = Math.min(cible.calcaire, hdU.hdMonu.value + k);
}
/** Retour aux textures actuelles (garde-fou de fluidité) : matériaux de base reposés, textures et variantes libérées. */
export function hdCouper(raison: string): void {
  if (!ctx || etat.etat === 'ignore' || etat.etat === 'repos') return;
  annule?.abort(); ignorer(raison);
  for (const e of envois.splice(0)) e.rate(new Error('coupé'));
  ctx.scene.traverse(o => { const m = o as THREE.Mesh; if (!m.isMesh) return; const e = inscrits.find(x => x.hd === m.material); if (e) m.material = e.base; });
  for (const e of inscrits) { e.hd?.dispose(); e.hd = null; }
  for (const m of ORDRE) { for (const u of TEX[m]) { liberer(u.value); u.value = null; } cible[m] = 0; }
  for (const t of enCours) liberer(t);
  hdU.hdSol.value.set(0, 0); hdU.hdMur.value = 0; hdU.hdMonu.value = 0; etat.octetsGpu = 0; etat.poses.length = 0;
}
