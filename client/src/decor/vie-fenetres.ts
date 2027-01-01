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
/** Le numéro d'une fenêtre : graine du quad + travée (0 à 20 sur trois longueurs d'atlas) + PAS_ETAGE × étage. 128 numéros par quad, GRAINES quads :
 *  deux fenêtres d'un lieu n'ont jamais le même, et le plus grand (262 000) reste un entier exact après l'interpolation d'un flottant de 32 bits. */
const PAS_ETAGE = 21, PAR_QUAD = 128, GRAINES = 2048;
/** Plus petite graine : bien au-dessus des bandes allumées des palais, qui occupent la même composante la nuit (`BANDE`, au plus 2). */
export const GRAINE_MIN = 16;
/** Un garde-corps est au plus à cette distance de la vitre qu'il cache (m). */
const RETRAIT = 1.3;
/** Une pièce peinte tout entière dans ce bas de vitre (m), au premier étage, est posée devant la croisée : elle en prend le numéro, comme un garde-corps. */
const BASSE = 1;
/** Deux quads partis du même point à cela près (m) lisent le même dessin : tiré d'une vitre étroite, ce point a jusqu'à un demi-mètre d'erreur. */
const MEME = 0.6;
/** Maillages qui la reçoivent : les murs de ces lieux (`<lieu>-murs…`), sur un atlas entier, sans fenêtre à deux décors (`t1372b.test.mjs`). Nom entier : `maubeuge1`
 *  n'entraîne pas `maubeuge3`. Pas leur image chez un voisin (`loin-haussmann-mur…`) : l'atlas de `tronchet` est raccourci, le décor y tomberait à côté des vitres. */
export const VIE_LIEUX = new RegExp(`^(?:${['haussmann',
  // T1395
  'havre', 'garnier', 'amsterdam', 'clichy', 'malesherbes', 'mathurins', 'vignon', 'fayette', 'maubeuge1', 'maubeuge2', 'maubeuge4', 'capucines', 'bourbon', 'batignolles', 'notredame',
  'villiers', 'monceau', 'butte', 'courcelles', 'ternes', 'wagram'].join('|')})-murs(?:-|$)`);

type V3 = [number, number, number];
/** Un triangle de mur : plan, côtés, coordonnées d'atlas de ses sommets ; `f` et `k` : où lire sa graine. */
interface Pan { p: V3; e: V3; g: V3; n: V3; u: number[]; v: number[]; f: Float32Array; k: number }
/** Milieux (mètres d'atlas) des croisées d'une rangée qui débordent sur [u0, u1]. */
function croisees(d: readonly (readonly number[])[], u0: number, u1: number): number[] {
  const l: number[] = [];
  for (const [x, n, b, w] of d) for (let t = Math.floor(u0 / ATLAS.l); t <= Math.floor(u1 / ATLAS.l); t++) for (let c = 0; c < n; c++) {
    const m = t * ATLAS.l + x + (c + 0.5) * b, a = Math.max(m - w, u0), z = Math.min(m + w, u1); if (z > a + 0.01) l.push((a + z) / 2); }
  return l;
}
/** Une fenêtre de l'atlas touche-t-elle ce rectangle (mètres d'atlas) ? 1 : étages ou lucarnes ; 2 : bas des croisées derrière un balcon filant. */
function rangee(u0: number, u1: number, v0: number, v1: number): 0 | 1 | 2 {
  const A = ATLAS, travees = (d: readonly (readonly number[])[]) => croisees(d, u0, u1).length > 0;
  if (v0 > A.balcon - 0.05) return travees(DESSINS) ? 2 : 0;
  if (v0 > A.lucarnes[0] - 0.05) return v1 < A.lucarnes[1] + 0.05 && travees([LUCARNE]) ? 1 : 0;
  if (v1 > A.rdc + A.etages * A.etage + 1.5) return 0;
  for (let k = 0; k < A.etages; k++) { const z = A.rdc + k * A.etage + APPUI; if (v0 < z + HAUT && v1 > z) return travees(DESSINS) ? 1 : 0; }
  return 0;
}
const brasser = (i: number, j: number, k: number) => { let h = Math.imul(i, 73856093) ^ Math.imul(j, 19349663) ^ Math.imul(k, 83492791); h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); return (h ^ (h >>> 13)) >>> 0; };

const pv3 = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], ps = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const ecart = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

/** Pose les graines des murs de `mailles` (attribut `aFen`, composante z) ; rend le nombre de quads peuplés. Aucun sommet ajouté ni déplacé.
 *  Une pause tous les TRIS triangles : une tranche de chantier (4 ms) n'attend jamais la fin d'un grand mur. */
export function* grainesDeVie(mailles: MailleZone[], mats: MatZone[]): Generator<void, number, void> {
  const A = ATLAS, TRIS = 24, murs = mailles.filter(m => VIE_LIEUX.test(m.nom) && m.att.aFen && mats.find(d => d.nom === m.mat)?.tex.map === 'facade');
  // une origine par quad : point du monde en (0, 0) de l'atlas, et un mètre plus loin (deux façades partent parfois du même angle) ; les murs rangés par cases de 4 m au sol, pour les balcons
  const quads: { o: V3; x: V3; s: number }[] = [], cases = new Map<number, number[]>(), pris = new Set<number>(), sol = new Map<number, Pan[]>(), balcons: { f: Float32Array; i: number[]; c: V3[]; o: [V3, V3] | null; u: number[] }[] = [];
  const graine = (o: V3, x: V3): number => {
    const r = o.map(Math.round) as V3;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) for (const q of cases.get(brasser(r[0] + a, r[1] + b, r[2] + c)) ?? [])
      if (Math.hypot(...ecart(quads[q].o, o)) < MEME && Math.hypot(...ecart(quads[q].x, x)) < MEME) return quads[q].s;
    // place déjà prise par un autre quad : la suivante
    const h = brasser(...r); let j = h % GRAINES; while (pris.has(j) && pris.size < GRAINES) j = (j + 1) % GRAINES;
    pris.add(j); const s = GRAINE_MIN + PAR_QUAD * j; (cases.get(h) ?? cases.set(h, []).get(h)!).push(quads.length); quads.push({ o, x, s }); return s;
  };
  let faits = 0;
  for (const m of murs) {
    const P = m.att.position.a, U = m.att.uv.a, F = m.att.aFen.a, point = (k: number): V3 => [P[3 * k], P[3 * k + 1], P[3 * k + 2]];
    for (let t = 0; t < m.idx.length; t += 3) {
      if (++faits % TRIS === 0) yield;
      const i = [m.idx[t], m.idx[t + 1], m.idx[t + 2]], u = i.map(k => U[2 * k] * A.l), v = i.map(k => U[2 * k + 1] * A.h), u0 = Math.min(...u), u1 = Math.max(...u);
      const r = rangee(u0, u1, Math.min(...v), Math.max(...v)); if (!r) continue;
      const a = u[1] - u[0], b = v[1] - v[0], c = u[2] - u[0], d = v[2] - v[0], det = a * d - c * b; if (Math.abs(det) < 1e-6) continue;
      const p = point(i[0]), e = ecart(point(i[1]), p), g = ecart(point(i[2]), p);
      // le point du monde peint en (x, y) de l'atlas
      const lieu = (x: number, y: number): V3 => { const s = ((x - u[0]) * d - c * (y - v[0])) / det, q = (a * (y - v[0]) - (x - u[0]) * b) / det; return [p[0] + s * e[0] + q * g[0], p[1] + s * e[1] + q * g[1], p[2] + s * e[2] + q * g[2]]; };
      const bas = Math.min(...v), haut = Math.max(...v);
      if (r === 2 || (bas > A.rdc + APPUI && haut < A.rdc + APPUI + BASSE)) { const l = croisees(DESSINS, u0, u1), y = r === 2 ? A.balcon + 0.6 : (bas + haut) / 2; balcons.push({ f: F, i, u: l, c: l.map(x => lieu(x, y)), o: r === 2 ? null : [lieu(0, 0), lieu(1, 0)] }); continue; }
      // le second triangle d'un quad prend la graine du premier, par ses sommets communs
      const s = F[4 * i[0] + 2] || F[4 * i[1] + 2] || F[4 * i[2] + 2] || graine(lieu(0, 0), lieu(1, 0)); for (const k of i) F[4 * k + 2] ||= s;
      const x = i.map(k => P[3 * k]), z = i.map(k => P[3 * k + 2]), n = pv3(e, g), q = 1 / Math.hypot(...n), mur: Pan = { p, e, g, n: [n[0] * q, n[1] * q, n[2] * q], u, v, f: F, k: 4 * i[0] + 2 };
      for (let X = Math.floor((Math.min(...x) - RETRAIT) / 4); X <= (Math.max(...x) + RETRAIT) / 4; X++) for (let Z = Math.floor((Math.min(...z) - RETRAIT) / 4); Z <= (Math.max(...z) + RETRAIT) / 4; Z++) {
        const h = brasser(X, 0, Z); (sol.get(h) ?? sol.set(h, []).get(h)!).push(mur); }
    }
  }
  // un balcon filant laisse voir le bas des croisées de son étage : le numéro lu sur le mur, droit derrière chaque croisée ; muet ou en désaccord, l'ancienne vitre reste
  for (const { f, i, c, u, o: seul } of balcons) {
    if (++faits % TRIS === 0) yield;
    const lus = new Set<number>();
    c.forEach((o, j) => {
      let s = 0, pres = RETRAIT;
      for (const m of sol.get(brasser(Math.floor(o[0] / 4), 0, Math.floor(o[2] / 4))) ?? []) {
        const w = ecart(o, m.p), d = ps(w, m.n); if (d < 0 || d >= pres) continue;
        const a = ps(m.e, m.e), b = ps(m.e, m.g), g = ps(m.g, m.g), x = ps(w, m.e), y = ps(w, m.g), det = a * g - b * b, q = (g * x - b * y) / det, r = (a * y - b * x) / det; if (q < -1e-3 || r < -1e-3 || q + r > 1.001) continue;
        const lu = (l: number[]) => l[0] + q * (l[1] - l[0]) + r * (l[2] - l[0]), etage = Math.floor((lu(m.v) - A.rdc) / A.etage);
        if (Math.abs(lu(m.u) - u[j]) < 0.2 && etage >= 0 && etage < A.etages) { pres = d; s = m.f[m.k] + etage * PAS_ETAGE; }
      }
      lus.add(s);
    });
    const s = lus.size === 1 && [...lus][0] || (seul && graine(seul[0], seul[1])); if (s) for (const k of i) f[4 * k + 2] ||= s;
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
		// numéro de la fenêtre, puis brassage d'entiers réversible : deux numéros, deux décors
		float vieNo = floor( vFenB.x + 0.5 ) + vieD.w + vieB + 7.0 * vieT + ${n(PAS_ETAGE)} * vieR;
		uint vieI = uint( vieNo ); vieI *= 2654435761u; vieI ^= vieI >> 15u; vieI *= 739982445u; vieI ^= vieI >> 13u;
		vec3 vieH = vec3( float( vieI & 255u ) / 256.0, float( vieI >> 8u & 255u ) / 256.0, float( vieI >> 16u & 255u ) / 256.0 ); float vieG = float( vieI >> 24u ) / 256.0;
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
			: 1.0 - ( vieS < 1.5 ? 0.0 : 0.5 ) * ( 0.5 + 0.5 * cos( vieX * 34.0 + 2.5 * sin( vieX * 7.0 + 40.0 * vieG ) ) * ( 1.0 - smoothstep( 0.8, 2.6, vieF ) ) );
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
