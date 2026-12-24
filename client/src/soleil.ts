// Soleil de la scène (T36) : ce que le décor, les voitures, les personnes et les chantiers partagent, sans dépendre de scene.ts.

/** Lumière du jour (T91) : soleil plus fort, de la même teinte qu'en T36 (plus chaud, #ffe6be, il orangeait les peaux et les
 *  chemises blanches au soleil : revue du 23 déc.), appoint de la même force, plus froid par le ciel et plus clair par le sol (le
 *  dallage au soleil renvoie sa lumière sur les murs et le côté à l'ombre des gens). Un appoint plus faible (hémisphère 0,42,
 *  environnement 0,5) a été essayé : les visages à l'ombre et à contre-jour tombaient à 59–88 % de leur luminance d'avant.
 *  `T36` : les valeurs auxquelles le feuillage, la foule et la nuit avaient été réglés ; ils s'y rapportent encore. */
import { STAGE } from '@shared/concert';
export const JOUR = { soleil: 0xffe9c8, soleilI: 3.1, ciel: 0xc2d4f6, sol: 0xd0c0a0, hemiI: 0.5, env: 0.6 };
export const T36 = { soleil: 0xffe9c8, soleilI: 2.7, ciel: 0xd0dcf2, sol: 0xa8946e, hemiI: 0.5, env: 0.6 };
/** Couleur sRGB (0xrrggbb) en linéaire. */
export const lineaire = (hex: number): [number, number, number] => [hex >> 16 & 255, hex >> 8 & 255, hex & 255].map(v => { const c = v / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }) as [number, number, number];
/** Rapport, par canal, d'une lumière du jour à ce qu'elle valait en T36 : `soleil`, `ciel` ou `sol` (les deux derniers × l'hémisphère). */
export const rapportT36 = (k: 'soleil' | 'ciel' | 'sol'): [number, number, number] => { const a = lineaire(JOUR[k]), b = lineaire(T36[k]);
  const i = k === 'soleil' ? JOUR.soleilI / T36.soleilI : JOUR.hemiI / T36.hemiI; return a.map((v, c) => v * i / b[c]) as [number, number, number]; };

/** Étalonnage (T37, T91), sans passe plein écran : dans la fonction de tons de chaque matériau, la courbe Neutre de Three.js,
 *  puis du contraste et une teinte froide dans les ombres, à peine chaude dans les lumières.
 *  Contraste : la couleur × un facteur tiré de sa luminance (un seul nombre pour les trois canaux : la teinte ne bouge pas ;
 *  canal par canal, l'exposant 1,5 orangeait les peaux et les chemises au soleil). Le facteur est la racine de la luminance
 *  au-dessus de `genou` (exposant 1,5 : le soleil monte, les hautes lumières gardent leur modelé, 1 reste 1 : rien n'écrête) ;
 *  en dessous il a un pied : il ne descend pas sous 0,48 (racine de `pied` au noir, 0,58), les ombres sont comprimées, jamais écrasées
 *  (sans pied, un visage à peau foncée à contre-jour tombait de 26 à 9 sur 255 : revue du 23 déc.).
 *  `expo` compense : le gris moyen retrouve son niveau. La nuit du passage a son propre dosage (`contrasteNuit`, sans
 *  teinte) : le shader la reconnaît à l'exposition, seul uniforme commun à tous les matériaux (nuit : `expoNuit`, sous 0,5 ;
 *  la courbe passe du dosage de nuit à celui du jour entre 0,5 et 1). */
export const TONS = { expo: 1.54, expoNuit: 0.4536, contraste: 1, contrasteNuit: 0.1, pied: 0.34, genou: 0.3, froid: [0.94, 0.985, 1.08], chaud: [1, 0.99, 0.97], plein: 0.4 };
const LUMA = [0.3, 0.59, 0.11];
const NEUTRE = (c: number[], expo: number): number[] => {
  let v = c.map(x => x * expo); const x = Math.min(...v), d = 1 - 0.76;
  v = v.map(q => q - (x < 0.08 ? x - 6.25 * x * x : 0.04)); const pic = Math.max(...v); if (pic < 0.76) return v;
  const np = 1 - d * d / (pic + d - 0.76), g = 1 - 1 / (0.15 * (pic - np) + 1); return v.map(q => q * np / pic * (1 - g) + np * g);
};
/** La fonction de tons calculée hors du GPU (linéaire de la scène → linéaire de l'écran), jumelle du GLSL de `glslTons` : pour
 *  les couleurs posées sans passer par elle (horizon peint, taches d'ombre) et pour les tests. */
export function tons(c: number[], expo = TONS.expo): number[] {
  const n = NEUTRE(c, expo).map(v => Math.max(v, 0)), j = Math.min(1, Math.max(0, expo * 2 - 1)), k = TONS.contrasteNuit + (TONS.contraste - TONS.contrasteNuit) * j;
  const l = n[0] * LUMA[0] + n[1] * LUMA[1] + n[2] * LUMA[2], q = Math.max(1 - l / TONS.genou, 0), f = 1 - k + k * Math.sqrt(l + TONS.pied * q * q);
  const t = Math.min(1, Math.max(0, l * f / TONS.plein));
  return n.map((v, i) => v * f * (1 - j + j * (TONS.froid[i] + (TONS.chaud[i] - TONS.froid[i]) * t)));
}
/** Linéaire de l'écran → valeur sRGB (0 à 1). */
export const srgb = (v: number): number => v <= 0.0031308 ? v * 12.92 : 1.055 * Math.min(v, 1) ** (1 / 2.4) - 0.055;
/** Le GLSL de `CustomToneMapping`, à poser dans le bloc `tonemapping_pars_fragment` de Three.js (`jeu/monde.ts`). */
export function glslTons(): string {
  const f = (v: number) => v.toFixed(4), v3 = (a: number[]) => `vec3( ${a.map(f).join(', ')} )`;
  return `vec3 CustomToneMapping( vec3 color ) {
	vec3 c = max( NeutralToneMapping( color ), vec3( 0.0 ) );
	float j = clamp( toneMappingExposure * 2.0 - 1.0, 0.0, 1.0 );
	float l = dot( c, ${v3(LUMA)} ), q = max( 1.0 - l * ${f(1 / TONS.genou)}, 0.0 );
	float f = mix( 1.0, sqrt( l + ${f(TONS.pied)} * q * q ), mix( ${f(TONS.contrasteNuit)}, ${f(TONS.contraste)}, j ) );
	float t = clamp( l * f * ${f(1 / TONS.plein)}, 0.0, 1.0 );
	return c * ( f * mix( vec3( 1.0 ), mix( ${v3(TONS.froid)}, ${v3(TONS.chaud)}, t ), j ) );
}`;
}

/** Direction des ombres au sol (soleil d'ouest-sud-ouest, à 30° au-dessus de l'horizon : ombres longues) et allongement
 *  (longueur d'ombre par mètre de hauteur), en coordonnées de la simulation. */
export const SH = { dx: 0.92, dy: 0.39, k: 1.7 };
/** T200 (B297) — l'ombre du plateau du concert sur les personnes. Le plateau (1,2 m) est le seul volume bas sur lequel on se
 *  tient : sa propre ombre n'est pas dans la couche que lisent les personnes (elle y mettrait à l'ombre la chanteuse, debout
 *  dessus au soleil : T118). Elle est donc calculée, une boîte droite : un sommet sous le dessus du plateau est à l'ombre quand
 *  le rayon qui monte de lui vers le soleil traverse l'emprise avant d'atteindre cette hauteur. Au-dessus du plateau, jamais.
 *  Bords doux : pleine ombre quand le rayon parcourt `PLATEAU_BORD` m dans l'emprise, et sur les 10 cm sous le dessus.
 *  `p` : nom du vec3 de la position du monde du sommet ; `soleil` : la part de soleil à réduire. Lignes scalaires (le test les
 *  exécute), une vingtaine d'opérations par sommet, aucune lecture de texture, aucun uniforme. */
export const PLATEAU_BORD = 0.4;
export function ombrePlateau(p: string, soleil: string): string {
  const f = (v: number) => v.toFixed(4), ox = SH.dx * SH.k, oy = SH.dy * SH.k, S = STAGE;
  return `
	float pdz = max( ${f(S.z)} - ${p}.y, 0.001 ), pix = - 1.0 / ( ${f(ox)} * pdz ), piz = 1.0 / ( ${f(oy)} * pdz );
	float pa = ( ${f(S.x - S.hw)} - ${p}.x ) * pix, pb = ( ${f(S.x + S.hw)} - ${p}.x ) * pix, pc = ( ${f(-S.y - S.hh)} - ${p}.z ) * piz, pd = ( ${f(-S.y + S.hh)} - ${p}.z ) * piz;
	float plateau = clamp( ( min( min( max( pa, pb ), max( pc, pd ) ), 1.0 ) - max( max( min( pa, pb ), min( pc, pd ) ), 0.0 ) ) * pdz * ${f(Math.hypot(ox, oy) / PLATEAU_BORD)}, 0.0, 1.0 ) * clamp( ( ${f(S.z - 0.02)} - ${p}.y ) * 10.0, 0.0, 1.0 );
	${soleil} *= 1.0 - plateau;`;
}
/** L'ombre unique (T81) : ce qu'une ombre garde de la lumière du sol au soleil, par canal, en linéaire. Un gris froid à peine
 *  relevé par le ciel, le même pour l'ombre cuite, l'ombre dynamique et les taches (uniforme partagé : la nuit le change).
 *  Le rouge est tenu près du bleu : le pied de la courbe de tons (Neutral) retire à chaque canal une part du plus faible, ce qui
 *  bleuit et fonce les ombres à l'écran (0,15 / 0,17 / 0,22 donnait bleu / rouge = 1,56 à l'écran sur les pavés). */
export const OMBRE_JOUR = [0.19, 0.21, 0.26], OMBRE_NUIT = [0.5, 0.54, 0.62];
export const OMBRE_SOL = { value: [...OMBRE_JOUR] };
/** (B173, T115) Sur un sol sombre, le pied de la courbe de tons fonce et bleuit l'ombre plus que sur les dalles claires : à
 *  l'écran elle ne gardait que 0,28 de la lumière du sol au soleil sur l'enrobé (0,335 sur les dalles) pour un bleu / rouge de
 *  1,73 (1,26). L'ombre y garde donc plus de lumière, canal par canal (le rouge d'abord), en proportion de ce qui manque à la
 *  luminance linéaire du sol pour atteindre `seuil` ; rien ne change au-dessus (dalles, peinture des marquages). Calculé avec
 *  `tons` (`lumiere.test.ts`), pas mesuré à l'écran. Avant : 0,4 sur les trois canaux sous 0,30, sans effet sur les pavés. */
export const OMBRE_FONCE = { seuil: 0.5, gain: [0.62, 0.52, 0.34] };
/** Ce que l'ombre garde de la lumière sur un sol de luminance linéaire `lum` (jumelle du GLSL du sol, `decor/sol.ts`). */
export const ombreSurSol = (lum: number, ombre: readonly number[] = OMBRE_JOUR): number[] => {
  const r = Math.max(0, Math.min(1, 1 - lum / OMBRE_FONCE.seuil)); return ombre.map((v, i) => v * (1 + OMBRE_FONCE.gain[i] * r)); };
/** Granit gris au soleil (T91). Le soleil plus chaud et la teinte chaude des hautes lumières rosiraient les dalles ; les photos
 *  du propriétaire montrent un granit gris (`test/ressemblance.mjs` : rouge − bleu ≤ 12 à l'écran jusqu'au 23 déc. ; ce jour-là
 *  il a accepté 12 à 18, un sol un peu plus chaud que sur ses photos, encore gris, ni beige ni rose). Le sol et les bordures
 *  multiplient donc leur couleur au soleil par une teinte qui ramène cet écart à `GRANIT_ROUGE_MOINS_BLEU` (niveaux sur 255,
 *  dalles au soleil) : la seule constante à changer. `GRANIT_MESURE` : l'écart mesuré sans teinte (181 / 177 / 172) et ce
 *  qu'en retire une teinte de 0,1 (171 / 176 / 179), sur la vue des dalles de `ressemblance.mjs` ; les pavés de la chaussée,
 *  plus sombres, passent de 5 à −6 avec la même teinte. Depuis la revue (soleil à sa teinte de T36, contraste tiré de la
 *  luminance) le sol sans teinte n'est qu'à 9 : la teinte le réchauffe un peu, et peut réchauffer comme refroidir. */
export const GRANIT_ROUGE_MOINS_BLEU = 15;
export const GRANIT_MESURE = { nu: 9, par01: 17 };
export const teinteGranit = (cible: number): [number, number, number] => { const t = Math.max(-0.15, Math.min(0.15, (GRANIT_MESURE.nu - cible) / GRANIT_MESURE.par01 * 0.1));
  return [1 - t, 1, 1 + t]; };
export const SOL_SOLEIL_JOUR = teinteGranit(GRANIT_ROUGE_MOINS_BLEU), SOL_SOLEIL = { value: [...SOL_SOLEIL_JOUR] };
/** Part gardée du reflet du soleil sur le sol, de jour (T91 : entier, avec le soleil et l'exposition de T91, il devenait une nappe
 *  beige de 30 m vers le soleil) ; 1 la nuit, où la lune garde son reflet d'avant. Uniforme partagé, posé par `basculerNuit`. */
export const REFLET_SOL_JOUR = 0.6, SOL_REFLET = { value: REFLET_SOL_JOUR };
/** Ombres cuites sur les façades (T84). Un mur qui regarde le sud (palais nord) reçoit l'ombre de ce qui le précède de `d` m
 *  décalée de `est` × d vers l'est et de `bas` × d vers le bas : même soleil que `SH`. */
export const OMBRE_FACADE = { est: SH.dx / SH.dy, bas: 1 / (SH.k * SH.dy) };
/** Part de la lumière qu'un mur garde à l'ombre, par canal, en linéaire : l'ombre unique du sol ramenée à l'éclairement du mur.
 *  Le sol au soleil reçoit sin(hauteur du soleil), le mur `nl` (cosinus entre sa normale et le soleil) ; la lumière d'ambiance
 *  qui reste à l'ombre est celle que `OMBRE_JOUR` donne au sol. */
export function ombreMur(nl: number, gain: readonly number[] = [1, 1, 1]): [number, number, number] {
  const sol = Math.sin(Math.atan(1 / SH.k));
  return OMBRE_JOUR.map((o, k) => { const a = o * sol / (1 - o); return a / (a + nl * gain[k]); }) as [number, number, number];
}
/** Pierre claire au soleil (T95). Les palais regardent le sud et le soleil de `SH` les rase (cosinus 0,336, le sol reçoit 0,5) :
 *  même blanche, leur pierre restait sous le sol au soleil, et le soleil chaud la tirait vers l'orange. Les matériaux de pierre
 *  claire (palais, guérites, balustrades, mur des Tuileries) multiplient donc leur part de soleil direct par cette teinte :
 *  `PIERRE_GAIN` l'éclaircit, `PIERRE_FROID` en retire du rouge (un quart autant de vert) et y remet du bleu : crème, pas orange.
 *  Ce sont les deux seules constantes à retoucher si la teinte chaude de la lumière change. L'ombre garde la lumière
 *  d'ambiance telle quelle. Neutre la nuit (`basculerNuit`), comme la teinte du granit. Une multiplication par pixel, aucun programme de plus. */
export const PIERRE_GAIN = 1.3, PIERRE_FROID = 0.11;
export const PIERRE_SOLEIL_JOUR: [number, number, number] = [PIERRE_GAIN * (1 - PIERRE_FROID), PIERRE_GAIN * (1 - PIERRE_FROID / 4), PIERRE_GAIN * (1 + PIERRE_FROID)];
export const PIERRE_SOLEIL = { value: [...PIERRE_SOLEIL_JOUR] };
const PIERRE_NEUTRE = { value: [1, 1, 1] };
/** Pose la teinte de la pierre au soleil dans un matériau Lambert ou standard (une seule fois, même si deux crochets l'appellent).
 *  `pierre` faux : la ligne est posée avec une teinte neutre, sauf si un autre crochet du matériau a déjà demandé la pierre.
 *  C'est le cas de `aoSol` : Three.js ne compte pas le crochet dans la clé d'un programme, donc `vcFlatP` (pierre) et `vcFlat`
 *  (mobilier) partagent le même ; il doit contenir la même ligne pour tous, et chaque matériau y apporte sa valeur. */
export function pierreAuSoleil(sh: { uniforms: Record<string, unknown>; fragmentShader: string }, pierre = true): void {
  if (pierre || !sh.uniforms.pierreSoleil) sh.uniforms.pierreSoleil = pierre ? PIERRE_SOLEIL : PIERRE_NEUTRE;
  if (sh.fragmentShader.includes('pierreSoleil')) return;
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 pierreSoleil;')
    .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n\treflectedLight.directDiffuse *= pierreSoleil;');
}
/** Cosinus entre le soleil et la normale d'un mur qui regarde le sud. */
export const NL_SUD = Math.cos(Math.atan(1 / SH.k)) * SH.dy / Math.hypot(SH.dx, SH.dy);
/** Bloc GLSL de l'ombre unique pour un matériau éclairé (`Lambert` ou `Physical`), à poser après ses `lights_*_pars_fragment` :
 *  le soleil éclaire comme s'il n'y avait pas d'ombre, et `solReste` reçoit ce qu'il en reste vraiment, le plus petit de
 *  l'ombre dynamique (relue dans la couleur de lumière que Three.js passe à `RE_Direct`) et de `solCuit` (1 = au soleil, que le
 *  matériau baisse avant l'éclairage s'il lit une ombre cuite). Au matériau de ramener ensuite sa couleur vers × `solOmbre`. */
export const ombreUniquePars = (modele: 'Lambert' | 'Physical'): string => `
uniform vec3 solOmbre;
uniform vec3 solSoleil;
uniform float solReflet;
float solCuit = 1.0, solReste = 1.0;
#if NUM_DIR_LIGHTS > 0
void RE_Direct_Sol( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ${modele}Material material, inout ReflectedLight reflectedLight ) {
	IncidentLight l = directLight;
	l.color = directionalLights[ 0 ].color;
	solReste = min( solCuit, directLight.color.g / max( l.color.g, 1e-5 ) );
	RE_Direct_${modele}( l, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
}
#undef RE_Direct
#define RE_Direct RE_Direct_Sol
#endif`;
/** Texture du sol dont le canal V porte la couverture d'ombre cuite (remplie par `sols`), et demi-étendue de la place : les
 *  taches d'ombre portée la lisent pour ne pas assombrir une seconde fois le sol déjà à l'ombre. */
export const OMBRE_CUITE: { value: unknown } = { value: null };
/** Ombre dynamique : son centre (elle suit le joueur, portée ±24 m) et si elle est dessinée (le garde-fou de fluidité la coupe).
 *  Qui n'en reçoit pas (voiture ou personne hors du niveau proche, hors de portée, ombre coupée) allonge sa tache d'ombre. */
export const OMBRE_CENTRE = { x: 0, y: 0, on: true };
/** Demi-côté (m) de la boîte de l'ombre dynamique dans le repère de la lumière (`decor/ciel.ts`) : au sol, ± cette valeur en travers du
 *  soleil et ± cette valeur / sin(hauteur du soleil) le long de son azimut. */
export const OMBRE_DEMI = 24;
