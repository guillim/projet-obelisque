// T438 : les vitres des palais nord vues de près. Avant, une vitre était un métal sombre et plat, tiré au sort bleu nuit ou beige par carreau.
// Le matériau vitré (`glazed`, palais.ts) calcule maintenant, sur les seuls pixels de vitre et sans une lecture de texture de plus :
//  - le reflet : chaque carreau est posé un peu de travers et renvoie donc un autre morceau de ciel que son voisin (sa pente est dans
//    le vert du masque, dont le bois porte le milieu : le filtrage la ramène à zéro, rien ne se déchire au bord d'un carreau ni ne
//    scintille au loin) ; plus fort en biais que de face ; le rayon renvoyé
//    rencontre le dos des colonnes et le dessous de l'entablement, qui glissent dans la vitre quand on marche ;
//  - la pièce derrière : plafond, fond et murs trouvés par le calcul (le regard coupe une boîte d'une travée), donc en vraie perspective ;
//  - les voilages peints : derrière la vitre, sous le reflet.
// `uVi.x` à 0 (rue Royale, zones) : l'ancien calcul, au bit près.
import { suivreRenvois, type Monde } from '../soleil';
import { VIE_GLSL } from './vie-fenetres';

export const VITRE_REFLET = 1.9, VITRE_LEVEE = 0.22;   // T38 : gain du reflet d'environnement sur les vitres des façades (1 + gain), relèvement de leur normale

/** `pente` : inclinaison d'un carreau pour ± 1 dans le masque ; `levee` : relèvement commun (le bleu plutôt que la bande d'horizon) ;
 *  `f0` : part renvoyée de face ; `ciel` : gain et teinte du ciel renvoyé (moins bleu que lui : le verre et la poussière) ; `pierre` : ce
 *  que renvoient colonnes et plafond, vus de dos donc à l'ombre, en part de la lumière d'ambiance ; `piece` : lumière de la pièce, de même. */
export const VITRAGE = { pente: [0.05, 0.075], levee: 0.1, f0: 0.34, rugosite: 0.05, ciel: [2.7, 2.6, 2.45], gris: 0.5, pierre: [0.62, 0.58, 0.52], piece: 1.8, fond: 4.4 };
/** Masque : vert = pente du carreau autour de `g`, ± `dg` (les deux pentes s'en déduisent) ; le bois porte `g`, le verre `b` en bleu.
 *  `bois` : rugosité la plus basse de ce qui n'est pas du verre. */
export const MASQUE = { g: 60, dg: 50, b: 235, bois: 0.75 };
/** Ce que les vitres d'un mur ont devant et derrière elles. `axe` : abscisse du milieu du palais (les deux sont symétriques) ; `centre` : du
 *  milieu de la travée du mur à cet axe ; `col` : pas des colonnes, distance de leur axe aux vitres ; `piece` : pas des pièces ;
 *  `plafond` : hauteur et avancée du dessous de l'entablement ; `flanc` : milieu d'une fenêtre des flancs (z du rendu), une tous les 6,8 m. */
export interface Vis { axe: number; centre: number; col: [number, number]; piece: number; plafond: [number, number]; flanc: number }
/** Par monde : part du ciel renvoyé ; lumière de la pièce et des colonnes (la nuit, l'ambiance du festival est rouge : les pièces
 *  éteintes paraissaient en feu). */
export const VITRE_MONDE: Record<Monde, [number, number]> = { jour: [1, 1], nuit: [0.6, 0.12], noel: [0.8, 0.6] };
const parMonde = { value: VITRE_MONDE.jour };
suivreRenvois(m => { parMonde.value = VITRE_MONDE[m]; });
const NEUTRE = { a: { value: [0, 0, 0, 0] }, b: { value: [1, 1, 0, 0] } };
const v = (a: readonly number[]) => a.map(x => x.toFixed(3)).join(', ');

type Shader = { uniforms: Record<string, unknown>; vertexShader: string; fragmentShader: string };
/** T480 : un mur de lieu dérive de `t38-vitres`, donc de la loggia, la première trouvée : il garde le programme, pas les colonnes, la pièce ni le
 *  plafond des palais (calculés à leurs coordonnées, ils blanchissaient les vitres des rues). */
export function vitreSansPalais(sh: Pick<Shader, 'uniforms'>): void { if (sh.uniforms.uVi) { sh.uniforms.uVi = NEUTRE.a; sh.uniforms.uVj = NEUTRE.b; } }
/** À poser avant `hdMurShader` ; `ancien` : [relèvement, gain de reflet] des vitrages sans `vis`. */
export function vitrageShader(sh: Shader, vis: Vis | null, [levee, reflet]: [number, number]): void {
  const V = VITRAGE, M = MASQUE;
  sh.uniforms.uVi = vis ? { value: [vis.col[0], vis.col[1], vis.plafond[0], vis.plafond[1]] } : NEUTRE.a;
  sh.uniforms.uVk = parMonde;
  sh.uniforms.uVj = vis ? { value: [vis.axe, vis.centre, vis.piece, vis.flanc] } : NEUTRE.b;
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 uVi;\nuniform vec4 uVj;\nuniform vec2 uVk;')
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>${VIE_GLSL}
	float viV = 0.0;
	{ vec3 viH = ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz;
	if ( uVi.x > 0.0 ) {
		viV = smoothstep( 0.4, 0.75, metalnessFactor ); roughnessFactor = max( roughnessFactor, ${M.bois.toFixed(2)} );
		if ( viV > 0.0 ) {
			float viQt = clamp( ( texelRoughness.g * 255.0 - ${M.g}.0 ) / ${M.dg}.0, -1.0, 1.0 ); vec2 viQ = vec2( viQt, sin( 5.0 * viQt ) ) * vec2( ${v(V.pente)} );
			normal = normalize( normal + ( cross( viH, normal ) * viQ.x + viH * ( viQ.y + ${V.levee.toFixed(3)} ) ) * viV );
			roughnessFactor = mix( roughnessFactor, ${V.rugosite.toFixed(3)}, viV ); metalnessFactor *= 1.0 - viV;
		}
	} else normal = normalize( normal + viH * ( ${levee.toFixed(2)} * metalnessFactor ) ); }`)
    .replace('#include <aomap_fragment>', `if ( uVi.x > 0.0 ) { if ( viV > 0.0 ) {
		vec3 viD = - normalize( ( vec4( vViewPosition, 0.0 ) * viewMatrix ).xyz ), viP = cameraPosition - ( vec4( vViewPosition, 0.0 ) * viewMatrix ).xyz;
		vec3 viN = ( vec4( nonPerturbedNormal, 0.0 ) * viewMatrix ).xyz, viR = reflect( viD, viN ), viL = irradiance * RECIPROCAL_PI;
		float viF = step( 0.5, viN.z ), viC = 1.0 - clamp( - dot( viD, viN ), 0.0, 1.0 ), viO = max( dot( viR, viN ), 0.05 );
		// reflet : colonnes (de face seulement) et dessous de l'entablement devant le ciel  ; sur la
		// vitre droite : la pente des carreaux, à 5 m de la colonne, la briserait en éclats
		float viT = uVi.y / viO, viX = abs( abs( abs( viP.x + viR.x * viT ) - uVj.x ) - uVj.y );
		float viB = ( 1.0 - smoothstep( 0.52, 0.76, abs( fract( viX / uVi.x ) - 0.5 ) * uVi.x ) ) * viF;
		viB = max( viB, ( 1.0 - smoothstep( uVi.w - 0.5, uVi.w + 0.3, ( uVi.z - viP.y ) * viO / max( viR.y, 0.02 ) ) ) * viF );
		vec3 viS = mix( radiance, vec3( dot( radiance, vec3( 0.3, 0.59, 0.11 ) ) ), ${V.gris.toFixed(2)} ) * vec3( ${v(V.ciel)} ) * uVk.x;
		viC *= viC; float viK = ${V.f0.toFixed(3)} + ${(1 - V.f0).toFixed(3)} * viC * viC;
		// pièce : boîte d'une travée, son plafond à la hauteur de l'étage ; claire près de la fenêtre, sombre au fond
		float viU = abs( abs( viP.x ) - uVj.x ) - uVj.y, viE = viD.x * sign( viP.x ) * sign( abs( viP.x ) - uVj.x ), viA = uVj.z;
		if ( viF < 0.5 ) { viU = viP.z - uVj.w; viE = viD.z; viA = 6.8; }
		viU -= floor( viU / viA + 0.5 ) * viA;
		float viZ = max( - dot( viD, viN ), 0.05 ), viH = viP.y < 14.4 ? 14.3 : 18.9, viTc = ( ( viD.y > 0.0 ? viH : viH - 6.2 ) - viP.y ) / ( abs( viD.y ) < 0.01 ? 0.01 : viD.y );
		float viTm = ( 0.5 * viA - viU * sign( viE ) ) / max( abs( viE ), 0.01 ), viTf = ${V.fond.toFixed(1)} / viZ, viTt = min( viTf, min( viTc, viTm ) );
		vec3 viI = viTt == viTc ? vec3( 0.74, 0.68, 0.58 ) : viTt == viTm ? vec3( 0.42, 0.33, 0.24 ) : vec3( 0.2, 0.15, 0.11 );
		viI *= viL * ( uVk.y * ${V.piece.toFixed(2)} * exp2( - 0.55 * viTt * viZ ) );
		float viG = smoothstep( 0.015, 0.09, dot( diffuseColor.rgb, vec3( 0.333 ) ) );
		reflectedLight.indirectDiffuse += viI * ( viV * ( 1.0 - viG ) );
		reflectedLight.indirectSpecular = mix( reflectedLight.indirectSpecular, viK * mix( viS, viL * uVk.y * vec3( ${v(V.pierre)} ), viB ), viV );
	} } else { reflectedLight.indirectSpecular *= ( 1.0 + ${reflet.toFixed(2)} * metalnessFactor ) * vieJ.w; reflectedLight.indirectDiffuse *= vieJ.rgb; }
#include <aomap_fragment>`);
}

type G = CanvasRenderingContext2D;
export type Rect = [number, number, number, number];
const alea = (n: number) => { const s = Math.sin(n * 12.9898) * 43758.5453; return s - Math.floor(s); };
/** Menuiserie d'une fenêtre (pixels de la travée, 2,1 cm) : dormant, battement du milieu, petits-bois. Une vitre par carreau, 2 × 4. */
export const MENUISERIE = { dormant: 6, battement: 7, bois: 3, teinte: '#f0ebe0' };
/** Carreaux d'une fenêtre : ce que la menuiserie laisse voir. Mêmes rangs que `lueurMasque` (fenetres-nuit.ts). */
export function carreaux([x, y, w, h]: Rect): Rect[] {
  const { dormant: d, battement: b, bois } = MENUISERIE, out: Rect[] = [];
  for (let r = 0; r < 4; r++) for (let c = 0; c < 2; c++) {
    const x0 = c ? x + (w + b) / 2 : x + d, x1 = c ? x + w - d : x + (w - b) / 2, y0 = y + (r ? h * r / 4 + bois / 2 : d), y1 = y + (r < 3 ? h * (r + 1) / 4 - bois / 2 : h - d);
    out.push([x0, y0, x1 - x0, y1 - y0]);
  }
  return out;
}
/** Vitres dans le masque : par carreau, une pente tirée au sort et une courbure légère (verre ancien). */
export function peindreCarreaux(g: G, fenetres: Rect[]): void {
  const M = MASQUE;
  fenetres.forEach((f, i) => carreaux(f).forEach(([x, y, w, h], k) => {
    const n = i * 17 + k * 3 + f[0] * 0.13, a = (alea(n + 1) * 2 - 1) * 0.88, c = (alea(n + 3) - 0.5) * 0.2, d = g.createLinearGradient(x, y, x + w * 0.6, y + h);
    for (const q of [0, 1]) d.addColorStop(q, `rgb(0,${Math.round(M.g + M.dg * (a + c * (q * 2 - 1)))},${M.b})`);
    g.fillStyle = d; g.fillRect(x, y, w, h);
  }));
}
/** Bois dans le masque, par-dessus la lueur : mat, et noir devant une fenêtre allumée. */
export function peindreBois(g: G, fenetres: Rect[]): void {
  g.fillStyle = `rgb(0,${MASQUE.g},0)`; for (const f of fenetres) for (const r of bois(f)) g.fillRect(...r);
}
/** Les pièces de bois d'une fenêtre. */
export function bois([x, y, w, h]: Rect): Rect[] {
  const { dormant: d, battement: b, bois: p } = MENUISERIE, l: Rect[] = [[x, y, w, d], [x, y + h - d, w, d], [x, y, d, h], [x + w - d, y, d, h], [x + (w - b) / 2, y, b, h]];
  for (let r = 1; r < 4; r++) l.push([x, y + h * r / 4 - p / 2, w, p]); return l;
}

/** Pierre de taille : assises et blocs aux joints fins, un ton par bloc, coulures et souillures. `sx`, `sy` : pixels par mètre.
 *  `bossage` : profondeur des refends (0 : joints fins). */
export function appareil(g: G, w: number, h: number, sx: number, sy: number, graine: number, assise = 0.49, bossage = 0): void {
  const a = assise * sy, n = Math.ceil(h / a);
  for (let j = 0; j < n; j++) {
    const y = h - (j + 1) * a; let x = -alea(graine + j * 1.7) * 1.1 * sx;
    for (let k = 0; x < w; k++) {
      const l = (0.85 + 0.6 * alea(graine * 3 + j * 7.3 + k)) * sx, t = alea(graine * 5 + j * 3.1 + k * 11.7) - 0.5;
      g.fillStyle = t < 0 ? `rgba(104,92,74,${(-t * 0.17).toFixed(3)})` : `rgba(255,252,242,${(t * 0.4).toFixed(3)})`; g.fillRect(x, y, l, a);
      g.fillStyle = 'rgba(74,65,54,0.22)'; g.fillRect(x, y, 1.3, a); g.fillStyle = 'rgba(255,253,246,0.16)'; g.fillRect(x + 1.4, y + 1, 1.2, a - 2);
      x += l;
    }
    g.fillStyle = `rgba(70,61,50,${0.27 + bossage * 0.2})`; g.fillRect(0, y, w, 1.4 + bossage * 1.8);
    g.fillStyle = 'rgba(255,253,246,0.2)'; g.fillRect(0, y + 1.4 + bossage * 1.8, w, 1.3);
  }
}
/** Coulure : traînée sombre qui part d'une arête et s'efface en descendant. */
export function coulure(g: G, x: number, y: number, l: number, h: number, a: number): void {
  const d = g.createLinearGradient(0, y, 0, y + h); d.addColorStop(0, `rgba(62,54,44,${a})`); d.addColorStop(0.35, `rgba(66,58,48,${a * 0.6})`); d.addColorStop(1, 'rgba(70,62,52,0)');
  g.fillStyle = d; g.beginPath(); g.moveTo(x, y); g.lineTo(x + l, y); g.lineTo(x + l * 0.72, y + h); g.lineTo(x + l * 0.3, y + h * 0.9); g.closePath(); g.fill();
}
