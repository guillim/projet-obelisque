// Soleil de la scène (T36) : ce que le décor, les voitures, les personnes et les chantiers partagent, sans dépendre de scene.ts.

/** Lumière du jour (T91) : soleil plus fort et plus chaud, appoint du ciel plus faible et plus froid qu'en T36 (`T36` : les valeurs
 *  auxquelles le feuillage, la foule et la nuit avaient été réglés ; le feuillage et la nuit s'y rapportent encore). */
export const JOUR = { soleil: 0xffe6be, soleilI: 3.5, ciel: 0xc2d4f6, sol: 0xd0c0a0, hemiI: 0.42, env: 0.5 };
export const T36 = { soleil: 0xffe9c8, soleilI: 2.7, ciel: 0xd0dcf2, sol: 0xa8946e, hemiI: 0.5, env: 0.6 };
/** Couleur sRGB (0xrrggbb) en linéaire. */
export const lineaire = (hex: number): [number, number, number] => [hex >> 16 & 255, hex >> 8 & 255, hex & 255].map(v => { const c = v / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }) as [number, number, number];
/** Rapport, par canal, d'une lumière du jour à ce qu'elle valait en T36 : `soleil`, `ciel` ou `sol` (les deux derniers × l'hémisphère). */
export const rapportT36 = (k: 'soleil' | 'ciel' | 'sol'): [number, number, number] => { const a = lineaire(JOUR[k]), b = lineaire(T36[k]);
  const i = k === 'soleil' ? JOUR.soleilI / T36.soleilI : JOUR.hemiI / T36.hemiI; return a.map((v, c) => v * i / b[c]) as [number, number, number]; };

/** Étalonnage (T37, T91), sans passe plein écran : dans la fonction de tons de chaque matériau, la courbe Neutre de Three.js,
 *  puis du contraste (la couleur × sa racine, dosée par `contraste` : 1 = exposant 1,5, les ombres foncent, les hautes lumières
 *  gardent leur modelé, rien n'écrête puisque 1 reste 1) et une teinte froide dans les ombres, chaude dans les lumières.
 *  `expo` compense : le gris moyen retrouve son niveau, le soleil monte. La nuit du passage a son propre dosage
 *  (`contrasteNuit`, sans teinte) : le shader la reconnaît à l'exposition, seul uniforme commun à tous les matériaux
 *  (nuit : `expoNuit`, sous 0,5 ; la courbe passe du dosage de nuit à celui du jour entre 0,5 et 1). */
export const TONS = { expo: 1.6, expoNuit: 0.4536, contraste: 1, contrasteNuit: 0.1, froid: [0.9, 0.98, 1.1], chaud: [1, 0.972, 0.925], plein: 0.4 };
const NEUTRE = (c: number[], expo: number): number[] => {
  let v = c.map(x => x * expo); const x = Math.min(...v), d = 1 - 0.76;
  v = v.map(q => q - (x < 0.08 ? x - 6.25 * x * x : 0.04)); const pic = Math.max(...v); if (pic < 0.76) return v;
  const np = 1 - d * d / (pic + d - 0.76), g = 1 - 1 / (0.15 * (pic - np) + 1); return v.map(q => q * np / pic * (1 - g) + np * g);
};
/** La fonction de tons calculée hors du GPU (linéaire de la scène → linéaire de l'écran), jumelle du GLSL de `glslTons` : pour
 *  les couleurs posées sans passer par elle (horizon peint, taches d'ombre) et pour les tests. */
export function tons(c: number[], expo = TONS.expo): number[] {
  const n = NEUTRE(c, expo).map(v => Math.max(v, 0)), j = Math.min(1, Math.max(0, expo * 2 - 1)), k = TONS.contrasteNuit + (TONS.contraste - TONS.contrasteNuit) * j;
  const o = n.map(v => v * (1 - k + k * Math.sqrt(v))), l = 0.3 * o[0] + 0.59 * o[1] + 0.11 * o[2], t = Math.min(1, Math.max(0, l / TONS.plein));
  return o.map((v, i) => v * (1 - j + j * (TONS.froid[i] + (TONS.chaud[i] - TONS.froid[i]) * t)));
}
/** Linéaire de l'écran → valeur sRGB (0 à 1). */
export const srgb = (v: number): number => v <= 0.0031308 ? v * 12.92 : 1.055 * Math.min(v, 1) ** (1 / 2.4) - 0.055;
/** Le GLSL de `CustomToneMapping`, à poser dans le bloc `tonemapping_pars_fragment` de Three.js (`jeu/monde.ts`). */
export function glslTons(): string {
  const f = (v: number) => v.toFixed(4), v3 = (a: number[]) => `vec3( ${a.map(f).join(', ')} )`;
  return `vec3 CustomToneMapping( vec3 color ) {
	vec3 c = max( NeutralToneMapping( color ), vec3( 0.0 ) );
	float j = clamp( toneMappingExposure * 2.0 - 1.0, 0.0, 1.0 );
	c *= mix( vec3( 1.0 ), sqrt( c ), mix( ${f(TONS.contrasteNuit)}, ${f(TONS.contraste)}, j ) );
	float t = clamp( dot( c, vec3( 0.3, 0.59, 0.11 ) ) * ${f(1 / TONS.plein)}, 0.0, 1.0 );
	return c * mix( vec3( 1.0 ), mix( ${v3(TONS.froid)}, ${v3(TONS.chaud)}, t ), j );
}`;
}

/** Direction des ombres au sol (soleil d'ouest-sud-ouest, à 30° au-dessus de l'horizon : ombres longues) et allongement
 *  (longueur d'ombre par mètre de hauteur), en coordonnées de la simulation. */
export const SH = { dx: 0.92, dy: 0.39, k: 1.7 };
/** Teinte des disques d'ombre à l'ancienne (pièces, silhouettes de secours) : gris froid, celle de l'ombre unique sur l'asphalte. */
export const OMBRE_RGB = '52,56,66';
/** L'ombre unique (T81) : ce qu'une ombre garde de la lumière du sol au soleil, par canal, en linéaire. Un gris froid à peine
 *  relevé par le ciel, le même pour l'ombre cuite, l'ombre dynamique et les taches (uniforme partagé : la nuit le change).
 *  Le rouge est tenu près du bleu : le pied de la courbe de tons (Neutral) retire à chaque canal une part du plus faible, ce qui
 *  bleuit et fonce les ombres à l'écran (0,15 / 0,17 / 0,22 donnait bleu / rouge = 1,56 à l'écran sur les pavés). */
export const OMBRE_JOUR = [0.225, 0.245, 0.3], OMBRE_NUIT = [0.5, 0.54, 0.62];
export const OMBRE_SOL = { value: [...OMBRE_JOUR] };
/** Granit gris au soleil (T91). Le soleil plus chaud et la teinte chaude des hautes lumières rosiraient les dalles ; les photos
 *  du propriétaire montrent un granit gris (`test/ressemblance.mjs` : rouge − bleu ≤ 12 à l'écran jusqu'au 23 déc. ; ce jour-là
 *  il a accepté 12 à 18, un sol un peu plus chaud que sur ses photos, encore gris, ni beige ni rose). Le sol et les bordures
 *  multiplient donc leur couleur au soleil par une teinte qui ramène cet écart à `GRANIT_ROUGE_MOINS_BLEU` (niveaux sur 255,
 *  dalles au soleil) : la seule constante à changer. `GRANIT_MESURE` : l'écart mesuré sans teinte (195 / 179 / 158) et ce
 *  qu'en retire une teinte de 0,1 (181 / 179 / 169), sur la vue des dalles de `ressemblance.mjs` ; les pavés de la chaussée,
 *  plus sombres, passent de 22 à 6 avec la même teinte. */
export const GRANIT_ROUGE_MOINS_BLEU = 15;
export const GRANIT_MESURE = { nu: 37, par01: 25 };
export const teinteGranit = (cible: number): [number, number, number] => { const t = Math.max(0, (GRANIT_MESURE.nu - cible) / GRANIT_MESURE.par01 * 0.1);
  return [1 - t, 1, 1 + t]; };
export const SOL_SOLEIL_JOUR = teinteGranit(GRANIT_ROUGE_MOINS_BLEU), SOL_SOLEIL = { value: [...SOL_SOLEIL_JOUR] };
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
export const PIERRE_GAIN = 1.3, PIERRE_FROID = 0.2;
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
