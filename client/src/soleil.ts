// Soleil de la scène (T36) : ce que le décor, les voitures, les personnes et les chantiers partagent, sans dépendre de scene.ts.

/** Lumière du jour (T91) : soleil plus fort, de la même teinte qu'en T36 (plus chaud, #ffe6be, il orangeait les peaux et les
 *  chemises blanches au soleil : revue du 23 déc.), appoint de la même force, plus froid par le ciel et plus clair par le sol (le
 *  dallage au soleil renvoie sa lumière sur les murs et le côté à l'ombre des gens). Un appoint plus faible (hémisphère 0,42,
 *  environnement 0,5) a été essayé : les visages à l'ombre et à contre-jour tombaient à 59–88 % de leur luminance d'avant.
 *  `T36` : les valeurs auxquelles le feuillage, la foule et la nuit avaient été réglés ; ils s'y rapportent encore. */
import { Matrix4, Vector4 } from 'three';
import { ECLAIRS, ECLAIRS_GLSL, ECLAIRS_U, eclairTeinte } from './decor/eclairs';
import { STAGE } from '@shared/concert';
import { SITE } from '@shared/match-types';
export const JOUR = { soleil: 0xffe9c8, soleilI: 3.1, ciel: 0xc2d4f6, sol: 0xd0c0a0, hemiI: 0.5, env: 0.6 };
/** Heure dorée (T1090, adoptée le 30 déc.) : les lumières que la scène allume de jour. Un soleil de fin d'après-midi plus doré et un
 *  peu plus fort (sa teinte plus chaude porte moins de luminance : la même qu'en T91 à 2 % près, `t1090.test.ts`), un ciel d'appoint
 *  plus bleu et un rebond du sol plus chaud ; la direction ne bouge pas (tout est cuit avec). `JOUR` (T91) reste ce à quoi la ville
 *  lointaine cuite, les ombres cuites et la nuit se rapportent (B1526) : la nuit et Noël gardent ainsi leurs valeurs ; le feuillage
 *  suit de jour par `rapportDore`. */
export const LUMIERES_JOUR = { soleil: 0xffdca2, soleilI: 3.5, ciel: 0xb0c8fc, sol: 0xdcc090, hemiI: 0.5, env: 0.6 };
export const T36 = { soleil: 0xffe9c8, soleilI: 2.7, ciel: 0xd0dcf2, sol: 0xa8946e, hemiI: 0.5, env: 0.6 };
/** Couleur sRGB (0xrrggbb) en linéaire. */
export const lineaire = (hex: number): [number, number, number] => [hex >> 16 & 255, hex >> 8 & 255, hex & 255].map(v => { const c = v / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }) as [number, number, number];
/** Rapport, par canal, d'une lumière du jour à ce qu'elle valait en T36 : `soleil`, `ciel` ou `sol` (les deux derniers × l'hémisphère). */
export const rapportT36 = (k: 'soleil' | 'ciel' | 'sol'): [number, number, number] => { const a = lineaire(JOUR[k]), b = lineaire(T36[k]);
  const i = k === 'soleil' ? JOUR.soleilI / T36.soleilI : JOUR.hemiI / T36.hemiI; return a.map((v, c) => v * i / b[c]) as [number, number, number]; };

/** T1090 : rapport, par canal, d'une lumière de la scène de jour (`LUMIERES_JOUR`) à celle de `JOUR`. Pour ce qui est éclairé hors des
 *  lumières de la scène et réglé sur `JOUR` (feuillage). */
export const rapportDore = (k: 'soleil' | 'ciel' | 'sol'): [number, number, number] => { const a = lineaire(LUMIERES_JOUR[k]), b = lineaire(JOUR[k]);
  const i = k === 'soleil' ? LUMIERES_JOUR.soleilI / JOUR.soleilI : LUMIERES_JOUR.hemiI / JOUR.hemiI; return a.map((v, c) => v * i / b[c]) as [number, number, number]; };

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
export const TONS = { expo: 1.54, expoNuit: 0.4536, contraste: 1, contrasteNuit: 0.1, pied: 0.34, genou: 0.3, froid: [0.94, 0.985, 1.08], chaud: [1, 0.99, 0.97], plein: 0.4,
  /** T1090 : teinte du jour, ombres plus bleues et lumières plus dorées. Elle remplace `froid` et `chaud` au-dessus de l'exposition
   *  1,25 et n'y touche pas sous 1 : Noël est à 0,74 et prend 48 % de `froid` / `chaud`, qu'il garde tels quels. */
  dore: { froid: [0.9, 0.98, 1.13], chaud: [1.03, 0.995, 0.92] } };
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
  const d = TONS.dore, jd = Math.min(1, Math.max(0, expo * 4 - 4));
  return n.map((v, i) => { const fr = TONS.froid[i] + (d.froid[i] - TONS.froid[i]) * jd, ch = TONS.chaud[i] + (d.chaud[i] - TONS.chaud[i]) * jd;
    return v * f * (1 - j + j * (fr + (ch - fr) * t)); });
}
/** Linéaire de l'écran → valeur sRGB (0 à 1). */
export const srgb = (v: number): number => v <= 0.0031308 ? v * 12.92 : 1.055 * Math.min(v, 1) ** (1 / 2.4) - 0.055;
/** Le GLSL de `CustomToneMapping`, à poser dans le bloc `tonemapping_pars_fragment` de Three.js (`jeu/monde.ts`). */
export function glslTons(): string {
  const f = (v: number) => v.toFixed(4), v3 = (a: number[]) => `vec3( ${a.map(f).join(', ')} )`, d = TONS.dore;
  const dore = ` + clamp( toneMappingExposure * 4.0 - 4.0, 0.0, 1.0 ) * mix( ${v3(d.froid.map((v, i) => v - TONS.froid[i]))}, ${v3(d.chaud.map((v, i) => v - TONS.chaud[i]))}, t )`;
  return `vec3 CustomToneMapping( vec3 color ) {
	vec3 c = max( NeutralToneMapping( color ), vec3( 0.0 ) );
	float j = clamp( toneMappingExposure * 2.0 - 1.0, 0.0, 1.0 );
	float l = dot( c, ${v3(LUMA)} ), q = max( 1.0 - l * ${f(1 / TONS.genou)}, 0.0 );
	float f = mix( 1.0, sqrt( l + ${f(TONS.pied)} * q * q ), mix( ${f(TONS.contrasteNuit)}, ${f(TONS.contraste)}, j ) );
	float t = clamp( l * f * ${f(1 / TONS.plein)}, 0.0, 1.0 );
	return c * ( f * mix( vec3( 1.0 ), mix( ${v3(TONS.froid)}, ${v3(TONS.chaud)}, t )${dore}, j ) );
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
/** T1403 : le bord du toit du stade vu du soleil, celui que `tools/parc/parc.py` (`ombre`) a cuit dans la pelouse : un contour arrondi de demi-axes
 *  `a`, `b`, d'exposant 5, glissé de `h` mètres de hauteur le long du soleil. `raide` : inverse du passage, 1,2 m environ du soleil à l'ombre. */
const TOIT = { a: 62 + 6.5, b: 41.5 + 6.5, h: 28 + 4.2, raide: 9.5 } as const;
/** Part de soleil (0 à l'ombre du toit, 1 au soleil) du point (x, y) de la simulation, à `z` m du sol ; 1 partout hors du stade. */
export function soleilStade(x: number, y: number, z = 0): number {
  const X = x - SITE.x, Y = y - SITE.y, h = (z - TOIT.h) * SH.k; if (Math.abs(X) > 90 || Math.abs(Y) > 75) return 1;
  return Math.min(1, Math.max(0, 0.5 - ((Math.abs(X + h * SH.dx) / TOIT.a) ** 5 + (Math.abs(Y + h * SH.dy) / TOIT.b) ** 5 - 1) * TOIT.raide));
}
/** Son jumeau dans les nuanceurs des personnes : part d'OMBRE du point `gs`, déjà glissé au sol le long du soleil. Zéro exactement hors du stade. */
export const ombreStade = (gs: string): string => { const f = (v: number) => v.toFixed(6), x = f(SITE.x), y = f(SITE.y);
  return `step( abs( ${gs}.x - ${x} ), 90.0 ) * step( abs( ${gs}.y - ( ${y} ) ), 75.0 ) * clamp( 0.5 + ( pow( abs( ${gs}.x - ${f(SITE.x + TOIT.h * SH.k * SH.dx)} ) * ${f(1 / TOIT.a)}, 5.0 ) + pow( abs( ${gs}.y - ( ${f(SITE.y + TOIT.h * SH.k * SH.dy)} ) ) * ${f(1 / TOIT.b)}, 5.0 ) - 1.0 ) * ${f(TOIT.raide)}, 0.0, 1.0 )`; };
/** L'ombre unique (T81) : ce qu'une ombre garde de la lumière du sol au soleil, par canal, en linéaire. Un gris froid à peine
 *  relevé par le ciel, le même pour l'ombre cuite, l'ombre dynamique et les taches (uniforme partagé : la nuit le change).
 *  Le rouge est tenu près du bleu : le pied de la courbe de tons (Neutral) retire à chaque canal une part du plus faible, ce qui
 *  bleuit et fonce les ombres à l'écran (0,15 / 0,17 / 0,22 donnait bleu / rouge = 1,56 à l'écran sur les pavés). */
export const OMBRE_JOUR = [0.19, 0.21, 0.26], OMBRE_NUIT = [0.5, 0.54, 0.62];
/** T1090 : l'ombre que l'uniforme du sol porte de jour, plus bleue (le ciel seul l'éclaire) et plus creusée (T1160 : creusée encore, moins
 *  bleue : 0,155 / 0,2 / 0,3 avant, qui tirait au marine une fois l'ombre plus basse). Les ombres cuites
 *  des murs et les taches gardent `OMBRE_JOUR`, auquel la nuit se rapporte aussi (B1526). */
export const OMBRE_DU_JOUR: readonly number[] = [0.145, 0.172, 0.23];
export const OMBRE_SOL = { value: [...OMBRE_DU_JOUR] };
/** T1160 : à l'ombre, le sol de jour est une masse. `fin` : part du contraste de la pierre (joints, dessus usés) retirée en pleine ombre ;
 *  `plein` : part ajoutée à la couverture d'une ombre cuite (celle des arbres, 0,89, se ferme) ; `paves` : relief ajouté aux joints
 *  des pavés (0,45 la nuit et à Noël : la valeur d'avant ; négatif de jour : la chaussée se calme) ;
 *  `pres` : ce qui leur revient autour du joueur, où `fin` est aussi réduit de moitié. Uniforme partagé ; la nuit et à Noël `fin` et
 *  `plein` valent 0 et leurs deux facteurs exactement 1. */
export const MASSE_JOUR = { fin: 0.8, plein: 0.15, paves: -0.1, pres: 0.28 };
export const solMasse = (jour: boolean): [number, number, number, number] => jour ? [MASSE_JOUR.fin, MASSE_JOUR.plein, MASSE_JOUR.paves, MASSE_JOUR.pres] : [0, 0, 0.45, 0];
export const SOL_MASSE = { value: solMasse(true) };
/** (B173, T115) Sur un sol sombre, le pied de la courbe de tons fonce et bleuit l'ombre plus que sur les dalles claires : à
 *  l'écran elle ne gardait que 0,28 de la lumière du sol au soleil sur l'enrobé (0,335 sur les dalles) pour un bleu / rouge de
 *  1,73 (1,26). L'ombre y garde donc plus de lumière, canal par canal (le rouge d'abord), en proportion de ce qui manque à la
 *  luminance linéaire du sol pour atteindre `seuil` ; rien ne change au-dessus (dalles, peinture des marquages). Calculé avec
 *  `tons` (`lumiere.test.ts`), pas mesuré à l'écran. Avant : 0,4 sur les trois canaux sous 0,30, sans effet sur les pavés. */
export const OMBRE_FONCE = { seuil: 0.5, gain: [0.62, 0.52, 0.34], carre: [0, 0, 0] };
/** (T295, B622) Le relevé du jour, depuis que le sol de jour est assombri (`SOL_JOUR`) : dalles à 0,47 de luminance, pavés à
 *  0,24, enrobé à 0,14, où le pied de la courbe mord bien plus. Relevé = 1 + r × (gain + carre × r), r = ce qui manque à la
 *  luminance pour atteindre `seuil` : ajusté (plus grand écart rendu minimal) sur le relevé qui garde à l'écran, canal par canal, le rapport
 *  ombre / soleil des dalles d'avant (0,304 / 0,338 / 0,417), de 0,14 à 0,47 de luminance, à 2,7 % près. La même part partout :
 *  la tache (`contact.ts`) n'a donc plus qu'une teinte de jour. La nuit et Noël gardent `OMBRE_FONCE`, par les mêmes uniformes
 *  (`SOL_FONCE`, `SOL_FONCE2`, posés par `eclairer`) : trois multiplications-additions de plus par pixel du sol. */
/** T1160 (B1527) : refait de la même façon sur l'ombre d'aujourd'hui (`OMBRE_DU_JOUR`) : de 0,14 à 0,6 de
 *  luminance, l'ombre garde à l'écran, par canal, la part de lumière qu'elle a sur les dalles (0,237 / 0,289 / 0,406), à 5 % près. */
export const OMBRE_FONCE_JOUR = { seuil: 0.5, gain: [-0.14, -0.21, -0.2], carre: [1.53, 1.34, 0.95] };
type Fonce = { readonly seuil: number, readonly gain: readonly number[], readonly carre: readonly number[] };
export const solFonce = (jour: boolean): { a: number[], b: number[] } => { const f: Fonce = jour ? OMBRE_FONCE_JOUR : OMBRE_FONCE; return { a: [...f.gain, 1 / f.seuil], b: [...f.carre] }; };
export const SOL_FONCE = { value: solFonce(true).a }, SOL_FONCE2 = { value: solFonce(true).b };
/** Ce que l'ombre garde de la lumière sur un sol de luminance linéaire `lum`, gain du jour compris (jumelle du GLSL du sol,
 *  `decor/sol.ts`) ; `f` : le relevé du jour, ou `OMBRE_FONCE` pour la nuit, Noël et un sol que le gain du jour n'assombrit pas. */
export const ombreSurSol = (lum: number, ombre: readonly number[] = OMBRE_JOUR, f: Fonce = OMBRE_FONCE_JOUR): number[] => {
  const r = Math.max(0, Math.min(1, 1 - lum / f.seuil)); return ombre.map((v, i) => v * (1 + r * (f.gain[i] + f.carre[i] * r))); };
/** Granit gris au soleil (T91). Le soleil plus chaud et la teinte chaude des hautes lumières rosiraient les dalles ; les photos
 *  du propriétaire montrent un granit gris (`test/ressemblance.mjs` : rouge − bleu ≤ 12 à l'écran jusqu'au 23 déc. ; ce jour-là
 *  il a accepté 12 à 18, un sol un peu plus chaud que sur ses photos, encore gris, ni beige ni rose). Le sol et les bordures
 *  multiplient donc leur couleur au soleil par une teinte qui ramène cet écart à `GRANIT_ROUGE_MOINS_BLEU` (niveaux sur 255,
 *  dalles au soleil) : la seule constante à changer. `GRANIT_MESURE` : l'écart mesuré sans teinte (181 / 177 / 172) et ce
 *  qu'en retire une teinte de 0,1 (171 / 176 / 179), sur la vue des dalles de `ressemblance.mjs` ; les pavés de la chaussée,
 *  plus sombres, passent de 5 à −6 avec la même teinte. Depuis la revue (soleil à sa teinte de T36, contraste tiré de la
 *  luminance) le sol sans teinte n'est qu'à 9 : la teinte le réchauffe un peu, et peut réchauffer comme refroidir.
 *  T295 (B622) : sol de jour assombri (`SOL_JOUR`), donc écarts plus petits à teinte égale ; cible 13, proche du rapport
 *  rouge / bleu d'avant (185 / 170) sur des dalles plus sombres, dans les 12 à 18 du propriétaire. Recalé sur une vue de jeu
 *  (vers le soleil, dalles les plus claires). Mesuré ensuite avec ces valeurs, même vue : 6,2 sans teinte, −7,8 à 0,1, 12,1
 *  livré (T436 : cible 15 sur des dalles plus claires ; à l'écran 17, 16 et 13 sur trois boîtes au soleil) ; sur trois boîtes de dalles à la caméra du jeu : 16, 12 et 10 (158 / 150 / 142, 154 / 148 / 142, 153 / 148 / 143). */
export const GRANIT_MESURE = { nu: 6.8, par01: 14.9 };
export const GRANIT_ROUGE_MOINS_BLEU = 15;
export const teinteGranit = (cible: number): [number, number, number] => { const t = Math.max(-0.15, Math.min(0.15, (GRANIT_MESURE.nu - cible) / GRANIT_MESURE.par01 * 0.1));
  return [1 - t, 1, 1 + t]; };
export const SOL_SOLEIL_JOUR = teinteGranit(GRANIT_ROUGE_MOINS_BLEU);
/** T1090 : la teinte que l'uniforme du sol porte de jour (`SOL_SOLEIL_JOUR` reste celle de la chaussée lointaine cuite de la rue Royale). Le soleil doré réchauffe déjà les dalles et leur ôte du vert (elles
 *  tiraient au saumon, 159 / 146 / 136, avec la teinte rouge / bleu de `teinteGranit`) : ici ni rouge ajouté, un peu de vert, un peu moins de bleu. */
export const SOL_SOLEIL_DU_JOUR: readonly number[] = [0.99, 1.02, 0.985];
export const SOL_SOLEIL: { value: readonly number[] } = { value: [...SOL_SOLEIL_DU_JOUR] };
/** Part gardée du reflet du soleil sur le sol, de jour (T91 : 0,6, car entier, avec le soleil et l'exposition de T91, il devenait une nappe
 *  beige de 30 m vers le soleil ; T370 : par canal, et multiplié par le ton de la pierre, 0,5 en moyenne : environ 0,76 ;
 *  la nappe est rompue de pierre en pierre ; un peu moins de rouge, un peu plus de bleu : un éclat blanc chaud, pas crème) ; 2 la nuit, soit 1 en moyenne, où la lune garde son reflet d'avant. Uniforme partagé, posé par `basculerNuit`. */
export const REFLET_SOL_JOUR: readonly number[] = [1.48, 1.52, 1.66], SOL_REFLET: { value: readonly number[] } = { value: REFLET_SOL_JOUR };
/** (T291) Écart de ton du sol creusé la nuit du festival : le shader multiplie la couleur cuite par `x + y × luminance cuite`.
 *  De jour et à Noël (1, 0) : × 1 exactement. La nuit, `pente` autour du `pivot` (une luminance cuite entre pavés et dallages) :
 *  les dallages un peu plus clairs (× 1,11 mesuré sur leur luminance cuite de 0,78), les pavés un peu plus sombres (× 0,89 à 0,5),
 *  l'écart entre crasse et chemins usés creusé de moitié ; entre
 *  les flaques des réverbères le sol n'est plus une nappe unie. Uniforme partagé, posé par `eclairer`. */
export const SOL_VECU_NUIT = { pivot: 0.64, pente: 0.8 };
/** (T295, B622) Gain du sol de jour : le sol clair, 60 % de l'image, tenait la médiane de l'image à 154–167 sur 255 quand les
 *  références du propriétaire sont à 80–126. Par le facteur de T291, donc sans opération de plus ; la nuit et Noël gardent 1. */
export const SOL_JOUR = 0.75;
/** (T436) Le jour aussi, l'écart de ton du sol est creusé : `SOL_JOUR` vaut au `pivot` (les pavés, qui ne bougent pas), les dalles au
 *  soleil remontent (× 0,95 à leur luminance cuite de 0,78, contre 0,75), l'enrobé et la crasse descendent un peu. Le plein soleil peut remonter
 *  parce que l'ombre des nuages (`decor/nuages.ts`) en reprend ailleurs. Mêmes deux nombres, donc aucune opération de plus. */
export const SOL_VECU_JOUR = { pivot: 0.5, pente: 0.7 };
export const solVecu = (monde: Monde): [number, number] => monde === 'nuit' ? [1 - SOL_VECU_NUIT.pente * SOL_VECU_NUIT.pivot, SOL_VECU_NUIT.pente]
  : monde === 'jour' ? [SOL_JOUR - SOL_VECU_JOUR.pente * SOL_VECU_JOUR.pivot, SOL_VECU_JOUR.pente] : [1, 0];
export const SOL_VECU: { value: [number, number] } = { value: solVecu('jour') };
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
/** T271 : murs de la rue Royale qui tournent le dos au soleil : le jour, les façades ensoleillées d'en face leur renvoient une lumière
 *  chaude (gain par canal de leur couleur) ; la nuit il n'y a rien à renvoyer. `renvoyer` pose la teinte du jour et inscrit le matériau,
 *  `basculerRenvois` (appelé par `basculerNuit`) l'ôte et la remet. `noel` (T435) : gain sous le ciel bleu de Noël. */
const RENVOIS: { m: { color: { setRGB(r: number, g: number, b: number): unknown } }; pierre: readonly number[]; gain: readonly number[]; noel: readonly number[] }[] = [];
export function renvoyer<M extends { color: { setRGB(r: number, g: number, b: number): unknown } }>(m: M, pierre: readonly number[], gain: readonly number[], noel: readonly number[] = [1, 1, 1]): M { RENVOIS.push({ m, pierre, gain, noel }); m.color.setRGB(pierre[0] * gain[0], pierre[1] * gain[1], pierre[2] * gain[2]); return m; }
/** T322 : ce qui est cuit (textures, couleurs de sommets) avec la lumière renvoyée du jour s'abonne ici : appelé à chaque changement,
 *  dans le noir du passage, pour reposer la cuisson du monde où l'on entre (la nuit : celle d'avant T322). */
export type Monde = 'jour' | 'nuit' | 'noel';
const ABONNES: ((monde: Monde) => void)[] = [];
let renvoiDe: Monde = 'jour';
export function suivreRenvois(f: (monde: Monde) => void): void { ABONNES.push(f); }
export function basculerRenvois(monde: Monde): void { const jour = monde === 'jour'; if (monde !== renvoiDe) { renvoiDe = monde; for (const f of ABONNES) f(monde); }
  for (const { m, pierre: p, gain, noel } of RENVOIS) { const g = jour ? gain : monde === 'noel' ? noel : [1, 1, 1]; m.color.setRGB(p[0] * g[0], p[1] * g[1], p[2] * g[2]); } }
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
/** Pierre de nuit (T254). La nuit du festival, la lumière chaude d'en bas (hémisphère) donnait à toute face verticale le même
 *  saumon, quelles que soient sa hauteur et sa place. Les matériaux de pierre multiplient donc leur lumière d'ambiance par
 *  `a + b.rgb × f²`, où f descend de 1 au sol à 0 à la hauteur 1 / b.a (hauteur du monde) : chaude et dorée au pied, là où
 *  seraient les projecteurs et où portent les réverbères, bleu-violet sombre en haut, où il ne reste que le ciel. Le jour et à
 *  Noël a = 1 et b.rgb = 0 (de jour aussi avant T1160, qui assombrit `mur` et `relief` : `PIERRE_JOUR`) : le facteur vaut exactement 1 et l'image ne bouge pas. Trois classes, chacune sa paire d'uniformes
 *  partagés : `relief` (colonnes, entablements, piédestaux, balustrades, mur des Tuileries), `mur` (murs des palais, plus
 *  sombres et plus froids pour que les colonnes s'en détachent), `aiguille` (le fût de l'obélisque : granit rose clair et chaud
 *  au pied, sombre et bleuté vers la pointe, T255).
 *  Coût par pixel de pierre : 13 opérations scalaires (un clamp, un carré, un produit-somme et une multiplication de vec3),
 *  aucune lecture de texture ; un varying (la hauteur). */
export const PIERRE_NUIT_REGLAGE = {
  relief: { haut: [0.3, 0.4, 1.0], pied: [1.16, 1.5, 0.62], h: 9 },
  mur: { haut: [0.16, 0.2, 0.6], pied: [1.0, 1.25, 0.5], h: 11 },
  aiguille: { haut: [0.09, 0.13, 0.4], pied: [1.9, 3.0, 2.4], h: 26 },
  // T257 : bordures de trottoir. Leur face, verticale, prenait de plein fouet la lumière chaude du festival (× 5,2 par en
  // dessous) : un trait orange-rouge saturé autour de chaque îlot. Même facteur à toute hauteur (12 cm) : moins de rouge.
  bordure: { haut: [0.46, 0.8, 0.72], pied: [0.46, 0.8, 0.72], h: 1 },
  // T321 : bouches de métro. Leur pierre ne garde presque plus d'ambiance ; `decor/mobilier-pres.ts` y met la lueur des plafonniers,
  // de la couleur 1 − pied. Neutre dès `h` : affiches et enseignes, dans le même matériau, ne bougent pas (hauteur fixée par sommet).
  bouche: { haut: [1, 1, 1], pied: [0.1, 0.2, 0.36], h: 1 },
} as const;
/** T1160 : de jour aussi la pierre des murs perd de sa lumière d'ambiance, par les mêmes uniformes : un mur au soleil y perd peu, un mur à l'ombre
 *  ou dos au soleil devient une masse sombre et froide, un peu plus au pied. Noël garde le facteur 1. */
export const PIERRE_JOUR: Partial<Record<keyof typeof PIERRE_NUIT_REGLAGE, { haut: readonly number[]; pied: readonly number[] }>> = {
  relief: { haut: [0.6, 0.66, 0.8], pied: [0.46, 0.51, 0.63] },
  mur: { haut: [0.5, 0.57, 0.74], pied: [0.38, 0.43, 0.56] },
};
export type ClassePierre = keyof typeof PIERRE_NUIT_REGLAGE;
const classeNuit = (h: number) => ({ a: { value: [1, 1, 1] }, b: { value: [0, 0, 0, 1 / h] } });
export const PIERRE_NUIT: Record<ClassePierre, ReturnType<typeof classeNuit>> = {
  relief: classeNuit(PIERRE_NUIT_REGLAGE.relief.h), mur: classeNuit(PIERRE_NUIT_REGLAGE.mur.h), aiguille: classeNuit(PIERRE_NUIT_REGLAGE.aiguille.h), bordure: classeNuit(PIERRE_NUIT_REGLAGE.bordure.h), bouche: classeNuit(PIERRE_NUIT_REGLAGE.bouche.h),
};
const NUIT_NEUTRE = classeNuit(1);
/** Pose la pierre d'un monde : seules des valeurs d'uniformes changent. */
export function pierreDeNuit(monde: Monde): void {
  for (const k of Object.keys(PIERRE_NUIT) as ClassePierre[]) {
    const { h } = PIERRE_NUIT_REGLAGE[k], r = monde === 'nuit' ? PIERRE_NUIT_REGLAGE[k] : monde === 'jour' ? PIERRE_JOUR[k] : undefined, u = PIERRE_NUIT[k];
    u.a.value = r ? [...r.haut] : [1, 1, 1];
    u.b.value = r ? [r.pied[0] - r.haut[0], r.pied[1] - r.haut[1], r.pied[2] - r.haut[2], 1 / h] : [0, 0, 0, 1 / h];
  }
}
pierreDeNuit('jour');
/** Jumeau TypeScript de la ligne du shader : facteur de la lumière d'ambiance d'une pierre à la hauteur `y` (m). */
export function facteurPierreNuit(k: ClassePierre, y: number): number[] {
  const u = PIERRE_NUIT[k], f = Math.min(1, Math.max(0, 1 - y * u.b.value[3]));
  return u.a.value.map((a, i) => a + u.b.value[i] * f * f);
}
/** Pour un matériau qui emprunte le programme d'une pierre sans en prendre le soleil (le fût de l'obélisque, sur le programme
 *  des arcades) : teinte de soleil neutre, classe de nuit `nuit`. À appeler après le crochet de pierre. */
export function pierreSansSoleil(sh: { uniforms: Record<string, unknown> }, nuit: ClassePierre): void {
  sh.uniforms.pierreSoleil = PIERRE_NEUTRE; sh.uniforms.pierreNuitA = PIERRE_NUIT[nuit].a; sh.uniforms.pierreNuitB = PIERRE_NUIT[nuit].b;
}
/** Pose la teinte de la pierre au soleil dans un matériau Lambert ou standard (une seule fois, même si deux crochets l'appellent).
 *  `pierre` faux : la ligne est posée avec une teinte neutre, sauf si un autre crochet du matériau a déjà demandé la pierre.
 *  C'est le cas de `aoSol` : Three.js ne compte pas le crochet dans la clé d'un programme, donc `vcFlatP` (pierre) et `vcFlat`
 *  (mobilier) partagent le même ; il doit contenir la même ligne pour tous, et chaque matériau y apporte sa valeur.
 *  `nuit` : classe de pierre de nuit (T254), posée avec la même règle (neutre si personne ne l'a demandée). */
export function pierreAuSoleil(sh: { uniforms: Record<string, unknown>; vertexShader: string; fragmentShader: string }, pierre = true, nuit: ClassePierre | null = pierre ? 'relief' : null): void {
  if (pierre || !sh.uniforms.pierreSoleil) sh.uniforms.pierreSoleil = pierre ? PIERRE_SOLEIL : PIERRE_NEUTRE;
  if (nuit || !sh.uniforms.pierreNuitA) { const u = nuit ? PIERRE_NUIT[nuit] : NUIT_NEUTRE; sh.uniforms.pierreNuitA = u.a; sh.uniforms.pierreNuitB = u.b; }
  if (sh.fragmentShader.includes('pierreSoleil')) return;
  Object.assign(sh.uniforms, ECLAIRS_U);
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vPnY;')
    .replace('#include <project_vertex>', `#include <project_vertex>
	{ vec4 pnP = vec4( transformed, 1.0 );
	#ifdef USE_INSTANCING
	pnP = instanceMatrix * pnP;
	#endif
	vPnY = ( modelMatrix * pnP ).y; }`);
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 pierreSoleil;\nuniform vec3 pierreNuitA;\nuniform vec4 pierreNuitB;\nvarying float vPnY;\n' + ECLAIRS_GLSL)
    .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
	reflectedLight.directDiffuse *= pierreSoleil;
	{ float pnF = clamp( 1.0 - vPnY * pierreNuitB.a, 0.0, 1.0 ); reflectedLight.indirectDiffuse *= pierreNuitA + pierreNuitB.rgb * ( pnF * pnF ); }
	// T395 : les phares d'une voiture sur la pierre, seulement quand il y en a d'allumés (decor/eclairs.ts)
	if ( uPharesN > 0 && vPnY < 9.0 ) reflectedLight.directDiffuse += diffuseColor.rgb * ${eclairTeinte(ECLAIRS.pierre)} * phareRecu( cameraPosition - ( vec4( vViewPosition, 0.0 ) * viewMatrix ).xyz, ( vec4( normal, 0.0 ) * viewMatrix ).xyz );`);
}
/** Cosinus entre le soleil et la normale d'un mur qui regarde le sud. */
export const NL_SUD = Math.cos(Math.atan(1 / SH.k)) * SH.dy / Math.hypot(SH.dx, SH.dy);
/** (T396) L'objet du décor ouvert devant le joueur (`decor/devant.ts`) : du pixel à sa boîte (−1 à 1), et l'ombre qu'il laisse, allongée de (x, y)
 *  demi-boîtes, part effacée en z (0 : rien, un seul test par pixel du sol). Son ombre cuite s'en va avec lui, sinon elle restait sans rien pour la jeter. */
export const OUVERT = { boite: { value: new Matrix4() }, ombre: { value: new Vector4(1, 1, 0, 0) } };
/** Bloc GLSL de l'ombre unique pour un matériau éclairé (`Lambert` ou `Physical`), à poser après ses `lights_*_pars_fragment` :
 *  le soleil éclaire comme s'il n'y avait pas d'ombre, et `solReste` reçoit ce qu'il en reste vraiment, le plus petit de
 *  l'ombre dynamique (relue dans la couleur de lumière que Three.js passe à `RE_Direct`) et de `solCuit` (1 = au soleil, que le
 *  matériau baisse avant l'éclairage s'il lit une ombre cuite). Au matériau de ramener ensuite sa couleur vers × `solOmbre`. */
export const ombreUniquePars = (modele: 'Lambert' | 'Physical'): string => `
#define NUAGE_PIXEL
uniform sampler2D uNuages;
uniform vec4 uNuage;
uniform vec3 solOmbre;
uniform vec3 solSoleil;
uniform vec3 solReflet;
uniform mat4 uDevantO;
uniform vec4 uOuvert;
float solCuit = 1.0, solReste = 1.0;
#if NUM_DIR_LIGHTS > 0
void RE_Direct_Sol( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ${modele}Material material, inout ReflectedLight reflectedLight ) {
	IncidentLight l = directLight;
	l.color = directionalLights[ 0 ].color;
	float cuit = solCuit;
	if ( uOuvert.z > 0.0 ) {
		vec2 q = ( uDevantO * vec4( gl_FragCoord.xy / gl_FragCoord.w, 1.0 / gl_FragCoord.w, 1.0 ) ).xz, a = ( q - 1.0 ) / uOuvert.xy, b = ( q + 1.0 ) / uOuvert.xy, lo = min( a, b ), hi = max( a, b );
		if ( max( max( lo.x, lo.y ), 0.0 ) <= min( min( hi.x, hi.y ), 1.0 ) ) cuit = mix( cuit, 1.0, uOuvert.z );
	}
	solReste = min( cuit, directLight.color.g / max( l.color.g, 1e-5 ) );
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
/** (T396) Décalages de la carte d'ombre, sur la profondeur de la boîte (`OMBRE_FOND`, m) et le long de la normale (m). L'ombre d'un pied de
 *  hauteur nulle commence à `ecartOmbre()` de lui : 26 cm avant T396 (−0,0015 et 0,03), un trou de lumière entre les chaussures et leur ombre.
 *  Rien ne demande plus : le sol, les bordures et la peinture reçoivent l'ombre sans être dans la carte ; seules les barrières Vauban font les deux. */
export const BIAIS = { fond: -0.0003, normale: 0.01 }, OMBRE_FOND = 159;
export const ecartOmbre = (b = BIAIS): number => { const s = 1 / Math.hypot(1, SH.k); return (-b.fond * OMBRE_FOND * s + b.normale) * SH.k; };
