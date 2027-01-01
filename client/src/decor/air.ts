// T295 — l'air de jour : un voile qui commence près, monte avec la distance et change de teinte avec la direction (chaud et
// clair vers le soleil, bleu à l'opposé), pour que 60, 150 et 400 m soient trois plans distincts. Aucune passe, aucun appel de
// dessin, aucune texture, aucun programme de plus : les quatre blocs de brouillard de Three.js sont remplacés avant la première
// compilation (comme la fonction de tons de T91, `jeu/monde.ts`), donc chaque matériau à brouillard le reçoit.
//
// Le jour se reconnaît au signe de `fogNear` : `scene.fog.near` négatif = air de jour (−near est la distance où le voile commence,
// `far` le carré de la distance où il atteint la moitié au-delà) ; positif = le brouillard linéaire d'avant, que la nuit et Noël gardent tel
// quel (`decor/nuit.ts` pose leurs valeurs), au pixel près. La couleur du brouillard n'est pas passée par la fonction de tons :
// `froid` et `chaud` sont des couleurs d'écran.
//
// Passe 2 (25 déc.) : le voile de la première passe (x / (x + 520) dès 25 m : 19 % à 150 m, 30 % à 250 m) lavait le relief des
// palais. Il monte maintenant comme le carré de la distance, x² / (x² + moitie²) dès 40 m : rien dans les 60 premiers mètres
// (0,13 % à 60 m : les noirs proches ne grisent pas), 3,7 % à 150 m, 7,5 % à 200 m, 12 % à 250 m, 29 % à 400 m, la moitié à
// 600 m ; départ sans cassure (pente nulle). `scene.fog.far` porte moitie² de jour : une multiplication de plus par pixel.
import * as THREE from 'three';
import { SH, srgb, tons } from '../soleil';
import { PELLICULE, rapportScene, voileLineaire } from '../pellicule';
import { ARC } from '@shared/arc';

export const AIR = {
  /** Distance (m) où le voile commence, et distance au-delà où il atteint la moitié : voile = x² / (x² + moitie²). */
  debut: 40, moitie: 560,
  /** Couleur d'écran du voile (et de la dernière ligne du ciel) dos au soleil, et dans l'azimut du soleil. */
  // T1090 : doré dans l'azimut du soleil, bleu dos à lui (182 / 201 / 227 et 240 / 229 / 204 avant). La teinte dorée du jour borne ce que la
  // toile du ciel peut rendre (un blanc de toile sort à 248 / 244 / 236, et un bleu clair à 218 au plus) : les deux couleurs restent
  // dessous, sinon la bande d'horizon du ciel n'est plus celle du voile (`t295.test.ts`, 232 de bleu et 252 de rouge sortaient à 218 et 240)
  froid: [174, 197, 218] as readonly number[], chaud: [239, 220, 162] as readonly number[],
  /** T1090 : part du carré de la demi-distance retirée dans l'azimut du soleil (0 : même voile partout). À 0,88 la moitié
   *  du voile est atteinte à 194 m de `debut` vers le soleil (560 m ailleurs) : 24 % à 150 m, 54 % à 250 m, rien de plus dos au soleil ni de côté. */
  soleil: 0.88,
  /** Profondeur du bleu du ciel au-dessus de la bande d'horizon (1 = la table `CIEL`). */
  ciel: 1.08,
  /** Lumières de jour du feuillage, par canal, sur celles de T91 : soleil plus olive et chaud, ombre plus froide et sombre. */
  feuillage: { soleil: [1.36, 1.14, 2.1], ciel: [0.36, 0.46, 0.85], sol: [0.5, 0.5, 0.8] },
} as const;

/** Azimut du soleil dans le plan du rendu (x, z), normé : là où le voile et la bande d'horizon sont chauds. */
export const AIR_SOLEIL: readonly [number, number] = [-SH.dx / Math.hypot(SH.dx, SH.dy), SH.dy / Math.hypot(SH.dx, SH.dy)];

/** Lobe chaud selon le cosinus de l'écart d'azimut avec le soleil : cos² devant, rien derrière. */
export const lobeAir = (cos: number): number => { const a = Math.max(cos, 0); return a * a; };
/** Part de voile à la distance `d` (m), de jour ; `cos` : cosinus de l'écart d'azimut avec le soleil (T1090 : plus dense vers lui). */
export const voileAir = (d: number, cos = -1): number => { const x = Math.max(d - AIR.debut, 0); return x * x / (x * x + AIR.moitie * AIR.moitie * (1 - AIR.soleil * lobeAir(cos))); };
/** Couleur d'écran du voile (0–255) pour ce cosinus. */
export const couleurAir = (cos: number): number[] => AIR.froid.map((v, i) => v + (AIR.chaud[i] - v) * lobeAir(cos));
export const AIR_HEX = (AIR.froid[0] << 16) | (AIR.froid[1] << 8) | AIR.froid[2];

/** T1294 — l'air vu du haut de l'Arc : au sol le voile doré cache le bout des rues vers le soleil ; à 50 m il recouvrait tout l'ouest d'une
 *  étendue jaune (77 % à 400 m). Quand la caméra monte de `bas` à `haut`, à moins de `rayon[0]` m de l'Arc (rien au-delà de `rayon[1]`), le lobe chaud
 *  ne garde que `garde` : même voile bleu et aussi léger que dos au soleil. Sous `bas` et partout ailleurs le facteur vaut exactement 1. */
export const AIR_HAUT = { bas: 12, haut: 30, garde: 0.12, rayon: [300, 400], x: ARC.x, z: -ARC.y } as const;
const pas = (a: number, b: number, v: number): number => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Part du lobe chaud gardée pour une caméra en (`x`, `y`, `z`), repère du rendu. */
export const airHaut = (x: number, y: number, z: number): number => { const H = AIR_HAUT;
  return 1 - (1 - H.garde) * pas(H.bas, H.haut, y) * (1 - pas(H.rayon[0], H.rayon[1], Math.hypot(x - H.x, z - H.z))); };

const lin = (v: number): number => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
/** Couleur de toile (0–255) qui, passée par la fonction de tons du jour, donne la couleur d'écran `e` (0–255) : le ciel est un
 *  matériau qui passe par la fonction de tons, sa bande d'horizon doit pourtant être exactement la couleur du voile. */
export function versToile(e: readonly number[]): number[] {
  const cible = e.map(lin); let x = [...cible];
  for (let k = 0; k < 30; k++) { const t = tons(x); x = x.map((v, i) => Math.min(1, Math.max(1e-5, v * cible[i] / Math.max(t[i], 1e-6)))); }
  return x.map(v => Math.round(srgb(v) * 255));
}

const f = (v: number): string => v.toFixed(4);
const D = PELLICULE ? rapportScene(AIR.chaud.map(lin), AIR.froid.map(lin)) : AIR.chaud.map((v, i) => v / AIR.froid[i] - 1);
/** Fonctions GLSL du voile, déclarées avec les uniformes du brouillard : `airVoile()` et `airCouleur()`, que reprennent les
 *  matériaux qui écrivent leur propre brouillard (`lointain.ts`, `decor/arbres-loin.ts`). De jour : une multiplication et une division pour le voile,
 *  une pour le lobe, une multiplication-addition de trois composantes ; ni exponentielle, ni lecture de texture. Le facteur de
 *  hauteur (T1294) est le même pour toute l'image : calculé au sommet (`AIR_HAUTEUR`), il arrive au pixel dans `vAir.w`, place libre du même varying. */
const AIR_HAUTEUR = `1.0 - ${f(1 - AIR_HAUT.garde)} * smoothstep( ${f(AIR_HAUT.bas)}, ${f(AIR_HAUT.haut)}, cameraPosition.y ) * ( 1.0 - smoothstep( ${f(AIR_HAUT.rayon[0])}, ${f(AIR_HAUT.rayon[1])}, distance( cameraPosition.xz, vec2( ${f(AIR_HAUT.x)}, ${f(AIR_HAUT.z)} ) ) ) )`;
export const AIR_PARS = `
	float airLobe() {
		float a = max( vAir.x, 0.0 );
		return a * a / ( dot( vAir.xy, vAir.xy ) + 1e-4 ) * vAir.w;
	}
	float airVoile() {
		if ( fogNear < 0.0 ) { float x = max( vFogDepth + fogNear, 0.0 ); x *= x; return x / ( x + fogFar * ( 1.0 - ${f(AIR.soleil)} * airLobe() ) ); }
		return smoothstep( fogNear, fogFar, vFogDepth );
	}
	vec3 airCouleur() {
		if ( fogNear >= 0.0 ) return fogColor;
		return fogColor * ( 1.0 + vec3( ${D.map(f).join(', ')} ) * airLobe() );
	}`;

const AVANT = {
  fog_pars_vertex: 'varying float vFogDepth;',
  fog_vertex: 'vFogDepth = - mvPosition.z;',
  fog_pars_fragment: '\t\tuniform float fogFar;\n\t#endif',
  fog_fragment: '\t#else\n\t\tfloat fogFactor = smoothstep( fogNear, fogFar, vFogDepth );\n\t#endif\n\tgl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );',
} as const;
/** Pose l'air dans les blocs de brouillard de Three.js ; à appeler une fois, avant la compilation du premier shader. Lève une
 *  erreur si une montée de version de Three.js a changé ces blocs. `vAir` : la position vue projetée sur l'azimut du soleil et
 *  sur sa perpendiculaire, linéaire en position, donc exacte sur les grands triangles du sol. */
export function poserAir(blocs: Record<string, string> = THREE.ShaderChunk as unknown as Record<string, string>): void {
  const [sx, sz] = AIR_SOLEIL;
  const APRES = {
    fog_pars_vertex: 'varying float vFogDepth;\n\tvarying vec4 vAir;',
    fog_vertex: `vFogDepth = - mvPosition.z;\n\tvAir.xy = vec2( dot( mvPosition.xyz, mat3( viewMatrix ) * vec3( ${f(sx)}, 0.0, ${f(sz)} ) ), dot( mvPosition.xyz, mat3( viewMatrix ) * vec3( ${f(-sz)}, 0.0, ${f(sx)} ) ) );\n\tvAir.z = 1.0;\n\tvAir.w = ${AIR_HAUTEUR};`,
    fog_pars_fragment: `\t\tuniform float fogFar;\n\t\tvarying vec4 vAir;${AIR_PARS}\n\t#endif`,
    fog_fragment: `\t\tgl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );\n\t#else\n\t\tgl_FragColor.rgb = mix( gl_FragColor.rgb, airCouleur(), ${voileLineaire('airVoile()')} );\n\t#endif`,
  } as const;
  for (const k of Object.keys(AVANT) as (keyof typeof AVANT)[]) {
    if (blocs[k].includes(APRES[k])) continue;
    if (!blocs[k].includes(AVANT[k])) throw new Error(`air : le bloc ${k} de Three.js a changé`);
    blocs[k] = blocs[k].replace(AVANT[k], APRES[k]);
  }
}
