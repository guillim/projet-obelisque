// Vernis net des voitures proches (T439). La couche d'avant (T38) reprenait la lecture d'environnement de la couche de base, à la
// rugosité 0,32 : deux tons flous, un voile rose en haut, orange en bas, et rien de net nulle part. Ici le reflet est calculé dans la
// direction réfléchie, sans texture : le sol clair, assombri sous la caisse ; la silhouette de la place (palais au nord, arbres
// ailleurs) là où le rayon sort de la boîte de la place, donc elle glisse sur la tôle quand la voiture avance comme quand elle
// tourne ; le ciel, pâle en bas et profond en haut, avec des traînées de nuages. La nuit et à Noël, les vrais réverbères passent dessus :
// une lecture de leur carte (personnages/lampes.ts), sous un test d'uniforme, donc aucune le jour.
// Bords : chaque trait est élargi à la taille du pixel (`fwidth`), sans quoi il ramperait sur la tôle en roulant.
import * as THREE from 'three';
import { LAMPES_U } from './personnages/lampes';

export interface ReglageVernis { bas: number[]; haut: number[]; ville: number[]; sol: number[]; nuages: number; lampes: number }
/** Couleurs réfléchies (linéaires, unités de la scène) : ciel à l'horizon et en haut, silhouette, sol ; force des traînées, des lampes. */
export const VERNIS: Record<'jour' | 'nuit' | 'noel', ReglageVernis> = {
  jour: { bas: [3.1, 3.2, 3.4], haut: [0.09, 0.15, 0.27], ville: [0.012, 0.012, 0.01], sol: [0.19, 0.18, 0.165], nuages: 1.8, lampes: 0 },
  nuit: { bas: [1.8, 1.0, 1.6], haut: [0.06, 0.05, 0.14], ville: [0.05, 0.03, 0.05], sol: [0.08, 0.07, 0.09], nuages: 0, lampes: 34 },
  noel: { bas: [1.7, 1.8, 2.5], haut: [0.12, 0.17, 0.36], ville: [0.05, 0.06, 0.1], sol: [0.3, 0.36, 0.5], nuages: 0.4, lampes: 18 },
};
/** Reflet de face, plafond en incidence rasante (au-delà, le bord des ailes virait au blanc), et distance où le vernis net rejoint la couche floue. */
export const VERNIS_NET = { face: 0.075, rasant: 0.34, pres: 20, loin: 30, bosse: 0.15, terne: 0.5 } as const;
/** Teinte profonde : une laque vue en vrai garde sa couleur dominante et perd les deux autres ; un gris ou un blanc ne bouge presque pas. Calculé une fois par voiture et par image, sur le
 *  processeur : même teinte à tous les niveaux de détail, rien au pixel. */
export const PROFONDEUR = { force: 1.2, clarte: 0.54 };
export function teinteProfonde(c: THREE.Color): THREE.Color {
  const m = Math.max(c.r, c.g, c.b, 1e-4), s = 1 - Math.min(c.r, c.g, c.b) / m, p = PROFONDEUR.force * s * s * s * s, k = 1 + (PROFONDEUR.clarte - 1) * s;
  c.r *= k * Math.pow(Math.max(c.r / m, 1e-3), p); c.g *= k * Math.pow(Math.max(c.g / m, 1e-3), p); c.b *= k * Math.pow(Math.max(c.b / m, 1e-3), p);
  return c;
}
const v3 = () => ({ value: new THREE.Vector3() });
export const VERNIS_U = { uVerBas: v3(), uVerHaut: v3(), uVerVille: v3(), uVerSol: v3(), uVerK: { value: new THREE.Vector2() }, uLampes: LAMPES_U.uLampes, uLampesK: LAMPES_U.uLampesK };
/** Règle le vernis sur le monde affiché (appelé par `eclairer`, decor/nuit.ts). */
export function vernisDuMonde(m: keyof typeof VERNIS): void {
  const r = VERNIS[m]; VERNIS_U.uVerBas.value.fromArray(r.bas); VERNIS_U.uVerHaut.value.fromArray(r.haut); VERNIS_U.uVerVille.value.fromArray(r.ville); VERNIS_U.uVerSol.value.fromArray(r.sol); VERNIS_U.uVerK.value.set(r.nuages, r.lampes);
}
vernisDuMonde('jour');

const f = (v: number): string => v.toFixed(3);
/** Ce que la tôle renvoie depuis le point P dans la direction unitaire R (repère du rendu : x, hauteur, −y du jeu) ; `clair` : part de soleil au sol. */
export const VERNIS_PARS = `
uniform vec3 uVerBas; uniform vec3 uVerHaut; uniform vec3 uVerVille; uniform vec3 uVerSol; uniform vec2 uVerK; uniform sampler2D uLampes; uniform vec3 uLampesK;
vec3 vernisNet( vec3 P, vec3 R, float clair ) {
	float px = max( fwidth( R.y ), 0.004 ), l = max( length( R.xz ), 0.02 ); vec2 d = R.xz / l;
	// sortie de la boîte de la place : palais au nord (z négatif), arbres ailleurs
	vec2 b = vec2( d.x > 0.0 ? 112.0 : -112.0, d.y > 0.0 ? 205.0 : -166.0 ), t2 = ( b - P.xz ) / ( d + vec2( d.x > 0.0 ? 1e-3 : -1e-3, d.y > 0.0 ? 1e-3 : -1e-3 ) );
	float t = max( min( t2.x, t2.y ), 8.0 ), a = t2.x < t2.y ? P.z + d.y * t : P.x + d.x * t, nord = step( t2.y, t2.x ) * step( d.y, 0.0 );
	float cime = 12.0 + 2.2 * sin( a * 0.19 ) + 1.4 * sin( a * 0.47 + 1.0 ), pal = 14.0 + 10.5 * step( 13.0, abs( a ) ) * step( abs( a ), 92.0 );
	float bord = ( mix( cime, pal, nord ) - P.y ) * 1.7 * l / t;   // hauteur réfléchie (R.y) de la silhouette
	// ciel : pâle sur l'horizon, profond en haut ; traînées de nuages sur une nappe
	float h = clamp( R.y, 0.0, 1.0 ), k = 1.0 - h; vec2 c = R.xz / ( h + 0.22 );
	float n = sin( c.x * 2.1 + 1.7 * sin( c.y * 0.9 + 0.4 ) ) * sin( c.y * 1.3 + 0.8 * sin( c.x * 1.1 ) + 2.0 );
	vec3 ciel = mix( uVerHaut, uVerBas, k * k * k ) + uVerK.x * smoothstep( 0.15, 0.75, n ) * smoothstep( 0.08, 0.35, h );
	// sol : sombre au pied de la voiture, clair au-delà
	float s2 = max( - R.y, 0.02 ), q = P.y * l; vec3 sol = uVerSol * ( ( 0.3 + 0.7 * clair ) * smoothstep( 0.4, 5.0, q / s2 ) );
	vec3 r = mix( sol, mix( uVerVille, ciel, smoothstep( bord - px, bord + px, R.y ) ), smoothstep( - 0.012 - px, px - 0.012, R.y ) );
	// réverbères : la carte est lue où le rayon atteint la hauteur des lanternes, ou le sol (dont les flaques de lumière se reflètent en bas de caisse)
	if ( uVerK.y > 0.0 ) {
		vec2 o = P.xz + R.xz * min( R.y > 0.0 ? ( 4.6 - P.y ) / max( R.y, 0.02 ) : P.y / s2, 70.0 ); o *= vec2( uLampesK.x, - uLampesK.y );
		vec3 m = texture2D( uLampes, 0.5 + o ).rgb * step( max( abs( o.x ), abs( o.y ) ), 0.5 );   // hors de la place, la carte n'existe pas
		float g = R.y > 0.0 ? smoothstep( 0.7, 0.95, m.r ) * ( 1.0 - smoothstep( 0.1, 0.7, length( m.gb * 2.0 - 1.0 ) ) ) + 0.022 * m.r * m.r : 0.028 * m.r * smoothstep( 0.4, 3.0, q / s2 );
		r += vec3( 1.0, 0.66, 0.34 ) * ( uVerK.y * g * smoothstep( 0.0, 0.03 + px, abs( R.y ) ) );
	}
	return r;
}
`;
/** Le soleil dans le vernis : un halo, et un cœur net sur une tôle intacte. À poser avant l'air (`vAir.z`), que la puissance reprendrait. */
export const SOLEIL_VERNIS = `float bosse = smoothstep( 0.0, ${f(VERNIS_NET.bosse)}, vBosse.w ); vs *= 0.45 + 2.0 * ( 1.0 - bosse ) * vs * vs * vs * vs;`;
/** Le vernis au pixel, à la place du seul reflet flou ; `gain` : expression du gain du reflet flou (T38), `part` : part du vernis ici.
 *  Tôle enfoncée (`vBosse.w`, posé par `cabosse`) : la normale y change d'un pixel à l'autre, et un trait net y devient un semis de points blancs.
 *  Le reflet net et le cœur du soleil s'y éteignent, il reste un reflet flou et terne. Une tôle intacte a 0 exactement : rien n'y change. */
export const vernisPixel = (gain: string, part: string): string => `
   vec3 vf3 = radiance * ( vf * ${gain} * ( 1.0 - ${f(VERNIS_NET.terne)} * bosse ) ); float vd = vViewPosition.z;
   if ( vd < ${f(VERNIS_NET.loin)} ) {
    vec3 oe = - ( vec4( vViewPosition, 0.0 ) * viewMatrix ).xyz, Rm = reflect( normalize( oe ), ( vec4( geometryNormal, 0.0 ) * viewMatrix ).xyz );
    vf3 = mix( vernisNet( cameraPosition + oe, Rm, vSoleil ) * ( min( vf * ${f(VERNIS_NET.face / 0.04)}, ${f(VERNIS_NET.rasant)} ) * ${part} * ( 1.0 - smoothstep( 0.33, 0.52, roughnessFactor ) ) ), vf3, max( bosse, smoothstep( ${f(VERNIS_NET.pres)}, ${f(VERNIS_NET.loin)}, vd ) ) );
   }
`;
