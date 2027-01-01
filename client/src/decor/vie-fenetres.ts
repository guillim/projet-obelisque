// T1372b : la vie par fenêtre. Les immeubles ordinaires des lieux répètent trois dessins de l'atlas (`tools/lieux/commun/facade_relief.py`) :
// même reflet, mêmes rideaux partout. Chaque fenêtre d'étage reçoit ici son décor (voilage, rideaux, store, lames, lampe), calculé dans la
// vitre par le nuanceur vitré : ni texture, ni triangle, ni programme de plus, et le paquet du lieu ne change pas.
//  - `grainesDeVie` (une fois, au chargement) : un nombre par quad, tiré de l'endroit du monde où tomberait l'origine de l'atlas. Deux quads qui
//    se partagent une fenêtre ont la même origine, donc le même décor ; la caméra n'y entre pas. Il voyage dans `aFen.z`, déjà dans le paquet et
//    libre dans un lieu (jamais ouvert la nuit). Sous `GRAINE_MIN` (partout ailleurs) : l'ancien calcul, au bit près.
//  - `VIE_GLSL` : la coordonnée de texture dit quelle fenêtre du dessin on lit (travée, étage) ; avec la graine, elle dit quelle vraie fenêtre.
import type { MailleZone, MatZone } from '../zones/paquet';

/** Atlas des façades, en mètres : largeur, hauteur ; haut du rez-de-chaussée et pas des étages ; rangée des lucarnes ; bande des balcons filants.
 *  Les mêmes que `zones_royale_facades.py` (AL, AH, RDC, ETAGE, Z_ARDOISE, Z_FER). */
export const ATLAS = { l: 23, h: 46, rdc: 4.3, etage: 3.1, etages: 6, lucarnes: [40.2, 43.9], balcon: 45 };
/** Les trois dessins : départ, nombre et largeur des travées (`DESSINS`), demi-largeur des croisées (`FEN`) ; puis les lucarnes. */
const DESSINS = [[0, 3, 9.2 / 3, 0.62], [9.2, 2, 3.45, 0.58], [16.1, 2, 3.45, 0.84]] as const, LUCARNE = [0, 6, 23 / 6, 0.45] as const;
/** Appui et hauteur d'une croisée au-dessus de son plancher (moyenne des étages). */
const APPUI = 0.4, HAUT = 2.08;
/** Pas de la graine d'une travée et d'un étage à l'autre : avec le nombre d'or du nuanceur, deux voisines tombent loin l'une de l'autre. */
const PAS_TRAVEE = 4, PAS_ETAGE = 7;
/** Plus petite graine : bien au-dessus des bandes allumées des palais, qui occupent la même composante la nuit (`BANDE`, au plus 2). */
export const GRAINE_MIN = 16;
/** Maillages qui la reçoivent, par lieu : ses murs, et leur image chez les voisins (`loin-haussmann-mur…`), pour que rien ne change au loin. */
export const VIE_LIEUX = /^(loin-)?haussmann-mur/;

type V3 = [number, number, number];
/** Une fenêtre de l'atlas touche-t-elle ce rectangle (mètres d'atlas) ? 1 : étages ou lucarnes ; 2 : bas des croisées derrière un balcon filant. */
function rangee(u0: number, u1: number, v0: number, v1: number): 0 | 1 | 2 {
  const A = ATLAS, travees = (d: readonly (readonly number[])[]) => d.some(([x, n, b, w]) => {
    for (let t = Math.floor(u0 / A.l); t <= Math.floor(u1 / A.l); t++) for (let c = 0; c < n; c++) { const m = t * A.l + x + (c + 0.5) * b; if (m + w > u0 + 0.01 && m - w < u1 - 0.01) return true; }
    return false; });
  if (v0 > A.balcon - 0.05) return travees(DESSINS) ? 2 : 0;
  if (v0 > A.lucarnes[0] - 0.05) return v1 < A.lucarnes[1] + 0.05 && travees([LUCARNE]) ? 1 : 0;
  if (v1 > A.rdc + A.etages * A.etage + 1.5) return 0;
  for (let k = 0; k < A.etages; k++) { const z = A.rdc + k * A.etage + APPUI; if (v0 < z + HAUT && v1 > z) return travees(DESSINS) ? 1 : 0; }
  return 0;
}
const brasser = (i: number, j: number, k: number) => { let h = Math.imul(i, 73856093) ^ Math.imul(j, 19349663) ^ Math.imul(k, 83492791); h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); return (h ^ (h >>> 13)) >>> 0; };

/** Pose les graines des murs de `mailles` (attribut `aFen`, composante z) ; rend le nombre de quads peuplés. Aucun sommet ajouté ni déplacé. */
export function* grainesDeVie(mailles: MailleZone[], mats: MatZone[]): Generator<void, number, void> {
  const A = ATLAS, murs = mailles.filter(m => VIE_LIEUX.test(m.nom) && m.att.aFen && mats.find(d => d.nom === m.mat)?.tex.map === 'facade');
  // une origine par quad : point du monde en (0, 0) de l'atlas, et montée d'un mètre d'atlas
  const quads: { o: V3; pv: V3; s: number }[] = [], cases = new Map<number, number[]>(), balcons: { f: Float32Array; i: number[]; o: V3 }[] = [];
  const graine = (o: V3, pv: V3): number => {
    const r = o.map(Math.round) as V3;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) for (const q of cases.get(brasser(r[0] + a, r[1] + b, r[2] + c)) ?? [])
      if (Math.hypot(quads[q].o[0] - o[0], quads[q].o[1] - o[1], quads[q].o[2] - o[2]) < 0.25) return quads[q].s;
    const h = brasser(...r), s = GRAINE_MIN + h % 4000; (cases.get(h) ?? cases.set(h, []).get(h)!).push(quads.length); quads.push({ o, pv, s }); return s;
  };
  for (const m of murs) {
    const P = m.att.position.a, U = m.att.uv.a, F = m.att.aFen.a;
    for (let t = 0; t < m.idx.length; t += 3) {
      const i = [m.idx[t], m.idx[t + 1], m.idx[t + 2]], u = i.map(k => U[2 * k] * A.l), v = i.map(k => U[2 * k + 1] * A.h);
      const r = rangee(Math.min(...u), Math.max(...u), Math.min(...v), Math.max(...v)); if (!r) continue;
      const a = u[1] - u[0], b = v[1] - v[0], c = u[2] - u[0], d = v[2] - v[0], det = a * d - c * b; if (Math.abs(det) < 1e-6) continue;
      const pv: V3 = [0, 0, 0], o: V3 = [0, 0, 0];
      for (let k = 0; k < 3; k++) { const p = P[3 * i[0] + k], e = P[3 * i[1] + k] - p, f = P[3 * i[2] + k] - p, pu = (e * d - f * b) / det; pv[k] = (f * a - e * c) / det; o[k] = p - pu * u[0] - pv[k] * v[0]; }
      if (r === 2) { balcons.push({ f: F, i, o: o.map((x, k) => x + pv[k] * A.balcon) as V3 }); continue; }
      // le second triangle d'un quad prend la graine du premier, par ses sommets communs
      const s = F[4 * i[0] + 2] || F[4 * i[1] + 2] || F[4 * i[2] + 2] || graine(o, pv); for (const k of i) F[4 * k + 2] ||= s;
    }
    yield;
  }
  // un balcon filant laisse voir le bas des croisées de son étage : la graine du mur derrière lui, montée à cet étage
  for (const { f, i, o } of balcons) {
    let s = 0, pres = 1.3;
    for (const q of quads) for (let k = 0; k < A.etages; k++) { const z = A.rdc + k * A.etage, y = q.o[1] + q.pv[1] * z - o[1]; if (Math.abs(y) > 0.5) continue;
      const d = Math.hypot(q.o[0] + q.pv[0] * z - o[0], q.o[2] + q.pv[2] * z - o[2]); if (d < pres) { pres = d; s = q.s + k * PAS_ETAGE; } }
    for (const k of i) f[4 * k + 2] ||= s;
  }
  return quads.length;
}

const n = (x: number) => x.toFixed(4);
/** Rien au rez-de-chaussée (boutiques peintes). Dans `main`, avant que le relief des vitres ne lise métal et couleur. `vieP` : taille du pixel en mètres d'atlas, prise hors de toute branche. */
export const VIE_GLSL = `
	vec4 vieJ = vec4( 1.0 ); vec2 vieP = fwidth( vMapUv ) * vec2( ${n(ATLAS.l)}, ${n(ATLAS.h)} );
	if ( vFenB.x > ${n(GRAINE_MIN - 0.5)} && vMapUv.y > ${n(ATLAS.rdc / ATLAS.h)} && max( metalnessFactor, vieP.x ) > 0.05 ) {
		float vieU = fract( vMapUv.x ) * ${n(ATLAS.l)}, vieV = vMapUv.y * ${n(ATLAS.h)}, vieT = floor( vMapUv.x ), vieR = 0.0;
		// travée du dessin : départ, largeur, demi-croisée, rang
		vec4 vieD = vieU < ${n(DESSINS[1][0])} ? vec4( ${n(DESSINS[0][0])}, ${n(DESSINS[0][2])}, ${n(DESSINS[0][3])}, 0.0 ) : vec4( vieU < ${n(DESSINS[2][0])} ? vec2( ${n(DESSINS[1][0])}, ${n(DESSINS[1][2])} ) : vec2( ${n(DESSINS[2][0])}, ${n(DESSINS[2][2])} ), vieU < ${n(DESSINS[2][0])} ? vec2( ${n(DESSINS[1][3])}, 3.0 ) : vec2( ${n(DESSINS[2][3])}, 5.0 ) );
		vec2 vieZ = vec2( ${n(APPUI)}, ${n(HAUT)} );
		if ( vieV > ${n(ATLAS.balcon)} ) vieV -= ${n(ATLAS.balcon)};
		else if ( vieV > ${n(ATLAS.lucarnes[0])} ) { vieD = vec4( ${n(LUCARNE[0])}, ${n(LUCARNE[2])}, ${n(LUCARNE[3])}, 0.0 ); vieV -= ${n(ATLAS.lucarnes[0])}; vieZ.y = 1.6; }
		else { vieR = floor( ( vieV - ${n(ATLAS.rdc)} ) / ${n(ATLAS.etage)} ); vieV -= ${n(ATLAS.rdc)} + ${n(ATLAS.etage)} * vieR; vieZ.y -= vieR < 0.5 ? 0.06 : vieR > 4.5 ? 0.16 : 0.0; }
		float vieB = floor( ( vieU - vieD.x ) / vieD.y ), vieX = ( vieU - vieD.x - ( vieB + 0.5 ) * vieD.y ) / vieD.z, vieY = ( vieV - vieZ.x ) / vieZ.y;
		float vieI = floor( vFenB.x + 0.5 ) + ${n(PAS_TRAVEE)} * ( vieD.w + vieB + 7.0 * vieT ) + ${n(PAS_ETAGE)} * vieR;
		vec3 vieH = fract( vieI * vec3( 0.6180340, 0.7548777, 0.5698403 ) ); float vieG = fract( vieH.x * 17.0 + vieH.y * 5.0 );
		// le décor : demi-ouverture des pans, bas du store, teinte ; hors de la croisée, rien
		float vieO = 2.0, vieS = 2.0, vieL = 0.0, vieBr = - 2.0; vec3 vieC = vec3( 0.44, 0.46, 0.47 );
		if ( vieH.x > 0.86 ) { vieS = vieH.y < 0.25 ? -1.0 : 0.25 + 0.5 * vieH.y; vieL = 1.0; }
		else if ( vieH.x > 0.66 ) { vieS = 0.2 + 0.65 * vieH.y; vieC = vieH.z < 0.5 ? vec3( 0.40, 0.31, 0.19 ) : vec3( 0.36, 0.38, 0.40 ); }
		else if ( vieH.x > 0.5 ) { vieO = 0.25 + 0.3 * vieH.z; vieC = vieH.y < 0.36 ? vec3( 0.40, 0.13, 0.075 ) : vieH.y < 0.72 ? vec3( 0.50, 0.29, 0.10 ) : vieH.y < 0.85 ? vieC : vec3( 0.24, 0.32, 0.19 ); }
		else if ( vieH.x > 0.18 ) { if ( vieH.y < 0.33 ) vieO = - 2.0; else if ( vieH.y < 0.72 ) vieO = 0.15 + 0.4 * vieH.z; else vieBr = 0.45 + 0.2 * vieH.z; }
		// bords, plis et lames lissés à la taille du pixel, puis remplacés par leur moyenne
		float viePx = vieP.x / vieD.z, viePy = vieP.y / vieZ.y, vieF = 34.0 * viePx, vieN = 24.0 * viePy;
		float vieE = abs( vieX + 0.3 * ( vieG - 0.5 ) ) - vieO - 0.08 * ( 0.5 - vieY );
		float vieK = max( smoothstep( - 0.02 - viePx, 0.02 + viePx, vieE ), max( smoothstep( - 0.005 - viePy, 0.005 + viePy, vieY - vieS ), 1.0 - smoothstep( - 0.005 - viePy, 0.005 + viePy, vieY - vieBr ) ) );
		float vieM = vieL > 0.5 ? 1.0 - 0.34 * mix( 0.5, smoothstep( 0.0, 0.8, fract( vieY * 24.0 ) ), 1.0 - smoothstep( 0.3, 0.9, vieN ) )
			: 1.0 - ( vieS < 1.5 ? 0.0 : 0.5 ) * ( 0.5 + 0.5 * cos( vieX * 34.0 + 2.5 * sin( vieX * 7.0 + vieI ) ) * ( 1.0 - smoothstep( 0.8, 2.6, vieF ) ) );
		// plis larges, lisibles plus loin ; le haut du tissu reste dans l'ombre du tableau
		if ( vieS > 1.5 ) vieM *= 0.9 + 0.16 * cos( vieX * 10.0 + 6.0 * vieG );
		vieM *= mix( 1.12, 0.62, smoothstep( 0.25, 1.0, vieY ) ) * ( 0.5 + 0.5 * smoothstep( 1.02, 0.9, vieY ) ) * ( 0.62 + 0.38 * smoothstep( - 1.0, - 0.82, vieX ) );
		// bois et fer de la croisée : ceux du dessin ; la vitre nue garde un peu de ses toits d'en face
		// de loin, le masque (9 cm, sans moyenne) grésille : le rectangle de la croisée prend sa place, à moitié derrière le garde-corps
		float vieQc = ( 1.0 - smoothstep( 1.0 - viePx, 1.0 + viePx, abs( vieX ) ) ) * ( 1.0 - smoothstep( 1.0 - viePy, 1.0 + viePy, vieY ) ) * mix( 0.4, 1.0, smoothstep( 0.3 - viePy, 0.3 + viePy, vieY ) ) * step( 0.0, vieY );
		float vieW = mix( smoothstep( 0.3, 0.7, metalnessFactor ), vieQc, smoothstep( 0.05, 0.1, vieP.x ) ) * ( 1.0 - smoothstep( 0.46, 0.6, sampledDiffuseColor.r ) );
		// montants, dormant et imposte recalculés quand l'atlas les brouille : part du pixel que le bois couvre, donc aucun grésillement
		vec2 vieQm = vec2( abs( vieX ) * vieD.z, vieY * vieZ.y ), vieQp = max( vieP, vec2( 0.001 ) );
		float vieTr = vieR > 0.5 && vieR < 1.5 || vieR > 3.5 && vieR < 4.5 && abs( vieD.w - 3.0 ) > 0.5 ? vieZ.y - 0.52 : 9.0;
		vec4 vieBa = vec4( 0.0, vieD.z - 0.035, vieTr, vieZ.y - 0.035 ), vieBl = vec4( 0.05, 0.04, 0.045, 0.04 );
		vec4 vieBq = vieQm.xxyy - vieBa, vieBp = 0.5 * vieQp.xxyy;
		vec4 vieBc = clamp( min( vieBq + vieBp, vieBl ) - max( vieBq - vieBp, - vieBl ), 0.0, 1.0 ) / ( 2.0 * vieBp );
		float vieBo = max( max( vieBc.x, vieBc.y ), max( vieBc.z, vieBc.w ) ) * vieQc * smoothstep( 0.02, 0.05, vieP.x );
		diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.66, 0.65, 0.62 ), vieBo ); metalnessFactor *= 1.0 - vieBo; vieW *= 1.0 - vieBo;
		vec3 vieA = ( vieH.x > 0.18 ? mix( diffuseColor.rgb, vec3( 0.13, 0.12, 0.11 ), 0.65 ) : diffuseColor.rgb ) * ( 0.55 + 0.6 * vieG );
		diffuseColor.rgb = mix( diffuseColor.rgb, mix( vieA, vieC * vieM, vieK ), vieW );
		if ( vieH.x > 0.18 && vieG > 0.84 ) {
			vec2 vieQ = vec2( ( vieX - 0.35 ) * vieD.z, ( vieY - 0.42 ) * vieZ.y );
			totalEmissiveRadiance += vieW * ( vec3( 1.0, 0.5, 0.18 ) * ( 0.1 + 0.55 * exp( - 6.0 * dot( vieQ, vieQ ) ) + 0.5 * exp( - 60.0 * dot( vieQ, vieQ ) ) ) * mix( 1.0, 0.45, vieK ) );
		}
		// le tissu prend le jour de la pièce autant que celui de la rue ; le ciel s'y reflète moins, et jamais pareil
		vieJ = mix( vieJ, mix( vec4( 1.0, 1.0, 1.0, vieH.x > 0.18 ? 0.3 + 0.4 * vieG : 0.75 + 0.25 * vieG ), vec4( 4.7, 4.45, 3.15, 0.6 + 0.4 * vieG ), vieK ), vieW );
		metalnessFactor = mix( metalnessFactor, 0.04, vieW * vieK );
	}`;
