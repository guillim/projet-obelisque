// T158 : motifs des hauts, calculés dans le nuanceur à partir de la pose de repos (aucune texture, aucun téléchargement). Le même
// texte GLSL sert au matériau des corps proches (proches.ts) et à celui des corps de foule (materiaux.ts), et le code du motif
// d'une personne vient de la même graine dans ses deux corps : rien ne change à l'échange de corps. Repère de repos du paquet :
// +x devant, y en haut, z sur les côtés, bras à 45° vers le bas.
// Code d'une personne : partie entière = le motif, partie décimale = le tirage de la seconde couleur.
//   0 uni · 1 raies fines · 2 raies larges · 3 carreaux · 4 manches contrastées · 5 empiècement (haut du buste et manches) ·
//   6 bande de poitrine · 7 tenue du joueur (blouson sombre, manches et disque du dos de la couleur du joueur : `TENUE_GLSL`)
// LA TEINTE D'UNE PERSONNE RESTE LA COULEUR MOYENNE DE SON HAUT. Les silhouettes lointaines (silhouettes.ts), les règles de sosies
// et les teintes de tenues.ts lisent cette teinte : un motif ne la déplace donc pas. Ses deux couleurs sont tirées de part et
// d'autre de la teinte M, sur la droite qui va de M à une couleur de contraste : base = M − κ g, seconde = M + κ d, avec
// g = d µ / (1 − µ) et µ la part de la seconde couleur sur le haut, donc (1 − µ) base + µ seconde = M exactement ; κ est le plus
// grand qui garde la base entre 0 et 0,94. Raies et carreaux s'effacent vers µ quand un pixel couvre plus d'un tiers de leur pas :
// au loin ils ne scintillent pas, ils deviennent M. La tenue du joueur (7) n'est pas tenue à cette règle : un joueur n'a ni corps
// de foule ni silhouette, et la couleur de son buste est sa couleur de joueur telle quelle.
import * as THREE from 'three';
import { FESTIVAL } from './tenues';

export const MOTIF_JOUEUR = 7;
/** Part de chaque motif parmi les passants et les foules (pour mille), dans l'ordre des codes 0 à 6. */
export const PARTS = [380, 140, 80, 100, 120, 80, 100];
/** Raies : pas (m) et part µ de la seconde couleur ; les mêmes nombres dans le GLSL ci-dessous. */
export const RAIES = { fines: [0.045, 0.22], larges: [0.105, 0.5], carreaux: [0.066, 0.5] } as const;
/** Le motif devient sa teinte moyenne entre ces deux rapports taille du pixel / pas. */
export const FONDU_RAIES = [0.3, 0.8] as const;
/** Géométrie des motifs de surface (m, par rapport à l'articulation de l'épaule) ; mêmes nombres dans le GLSL et dans `part`. */
export const COUPE = { empiecement: -0.075, bande: -0.2, demi: 0.05, bras: -0.14, couture: 0.012, dessus: 0.075, tourne: -0.07 } as const;
/** Part µ des motifs de surface (manches, empiècement, bande) quand le modèle n'a pas de corps de foule où la mesurer. */
export const MOY_DEFAUT = [0.24, 0.42, 0.14] as const;
/** Plafond d'une teinte de tissu dans les deux nuanceurs (min( …, 0.94 )). */
const PLAFOND = 0.94, SEUIL_CLAIR = 0.28;
const FONCES = [[0.022, 0.035, 0.1], [0.012, 0.11, 0.075], [0.028, 0.03, 0.034]];
const v3 = (c: readonly number[]) => `vec3( ${c.map(x => x.toFixed(3)).join(', ')} )`, n = (x: number) => x.toFixed(3), v2 = (c: readonly number[]) => `vec2( ${c.map(x => x.toFixed(3)).join(', ')} )`;

/** Déclarations communes aux deux étages des deux nuanceurs. */
export const MOTIF_GLSL = `
// Les deux couleurs d'un haut de teinte moyenne M : base (retour) et seconde (deux). moy : µ des motifs de surface du modèle.
vec3 motifCouleurs( vec3 M, float code, vec3 moy, out vec3 deux ) {
	float f = fract( code );
	vec3 cible = dot( M, vec3( 0.2126, 0.7152, 0.0722 ) ) >= ${n(SEUIL_CLAIR)} ? ( f < 0.45 ? ${v3(FONCES[0])} : f < 0.75 ? ${v3(FONCES[1])} : ${v3(FONCES[2])} ) : min( M * ( f < 0.6 ? 4.0 : 6.0 ) + 0.03, vec3( 0.9 ) );
	float mu = code < 2.0 ? ${n(RAIES.fines[1])} : code < 4.0 ? ${n(RAIES.larges[1])} : code < 5.0 ? moy.x : code < 6.0 ? moy.y : moy.z;
	vec3 d = cible - M, g = d * mu / ( 1.0 - mu );
	vec3 lim = mix( M / max( g, vec3( 1e-4 ) ), ( M - ${n(PLAFOND)} ) / min( g, vec3( -1e-4 ) ), step( g, vec3( 0.0 ) ) );
	float kap = code < 1.0 || code >= 7.0 ? 0.0 : clamp( min( lim.x, min( lim.y, lim.z ) ), 0.0, 1.0 );
	deux = M + kap * d; return M - kap * g;
}
float motifRaies( float u, float pas, float part, float px ) {
	float s = abs( fract( u / pas ) - 0.5 ) * 2.0, e = clamp( 2.0 * px / pas, 0.002, 1.0 );
	return mix( 1.0 - smoothstep( part - e, part + e, s ), part, smoothstep( ${n(FONDU_RAIES[0])}, ${n(FONDU_RAIES[1])}, px / pas ) );
}
// x : part de la seconde couleur ; y : part de la troisième (le foncé de la couleur du haut : tenue du joueur).
// corps : z de la couture d'épaule et y de l'articulation de l'épaule, au repos ; px : taille d'un pixel (m) pour les bords,
// pr : la même pour les raies (1 : teinte moyenne, pour les sommets).
vec2 motifPart( vec3 p, float code, vec2 corps, float px, float pr ) {
	if ( code < 1.0 || code >= 7.0 ) return vec2( 0.0 );
	float az = abs( p.z ), dy = p.y - corps.y;
	float manche = smoothstep( corps.x - px, corps.x + ${n(COUPE.couture)} + px, az ) * step( ${n(COUPE.bras)}, az - corps.x + dy );
	if ( code < 4.0 ) {
		// T398 : les raies du buste et celles de la manche sont calculées à part puis mêlées. Une seule coordonnée mêlée sur les 12 mm de la
		// couture en traversait plusieurs dizaines de centimètres : une file de points sur l'épaule. Et le dessus de l'épaule est presque
		// horizontal : une raie à hauteur constante y devenait un pâté ; le tissu y tourne, la raie suit donc l'avant et l'arrière.
		float ub = p.y + smoothstep( ${n(COUPE.tourne)}, 0.0, dy ) * max( 0.0, ${n(COUPE.dessus)} - abs( p.x ) ), um = az * 1.414;
		vec2 r = code < 2.0 ? ${v2(RAIES.fines)} : code < 3.0 ? ${v2(RAIES.larges)} : ${v2(RAIES.carreaux)};
		float x = mix( motifRaies( ub, r.x, r.y, pr ), motifRaies( um, r.x, r.y, pr ), manche );
		if ( code >= 3.0 ) x = 0.5 * ( x + mix( motifRaies( p.z, r.x, r.y, pr ), motifRaies( p.x * 1.3, r.x, r.y, pr ), manche ) );
		return vec2( x, 0.0 );
	}
	if ( code < 5.0 ) return vec2( manche, 0.0 );
	if ( code < 6.0 ) return vec2( max( manche, smoothstep( ${n(COUPE.empiecement)} - px, ${n(COUPE.empiecement)} + px, dy ) ), 0.0 );
	float buste = 1.0 - manche;
	return vec2( buste * ( 1.0 - smoothstep( ${n(COUPE.demi)} - px, ${n(COUPE.demi)} + px, abs( dy - ( ${n(COUPE.bande)} ) ) ) ), 0.0 );
}
vec3 motifTeinte( vec3 base, vec3 deux, vec2 part ) { return mix( base, deux, part.x ); }
`;

// T258 : l'écusson du dos. Importé ici, près de son seul usage, et non en tête : la branche des tenues de festival (PR 95) ajoute
// son import sous celui de three, deux lignes voisines se seraient heurtées à la fusion.
import { EMBLEME, EMBLEME_GLSL } from './embleme';
/** Tenue du joueur : couleurs fixes (lumière linéaire) et coupe (m), les mêmes nombres dans `TENUE_GLSL`. `ourlet` : bas du
 * haut sous l'épaule quand le modèle n'a pas de corps de foule où le mesurer ; `bras` : épaule → poignet, même cas. */
export const TENUE = { nuit: [0.024, 0.026, 0.033], blanc: [0.80, 0.80, 0.78], ourlet: -0.44, bras: 0.52, maillot: 0.022, cote: 0.05, poignet: 0.07, dos: -0.165, ecusson: [-0.078, -0.1, 0.034], semelle: 0.028, satin: 0.9 } as const;
// Tenue du joueur (code 7 du paquet, drapeau `vRepos.w` des profils de secours : `rendu.ts`, T224) ; un joueur n'a ni corps de foule
// ni silhouette. Blouson sombre à manches
// longues de la couleur du joueur, disque de cette couleur dans le dos, écusson rond sur la poitrine à gauche (le même disque,
// déplacé et réduit devant : z, y sous l'épaule, rayon), bords-côtes sombres à liseré (ourlet, poignets),
// fermeture devant, maillot blanc qui dépasse sous l'ourlet. Pas de liseré au col (T164) : une ligne à hauteur constante court
// sur le dessus des épaules et du dos, presque horizontal, où quelques millimètres de pli la coupent en points et en pâtés ;
// ourlet et poignets coupent leur surface en travers, leur liseré reste un trait. La manche couvre la peau du bras jusqu'au poignet : sur un modèle
// en manches courtes le bras nu devient la manche (c'était « un gilet sur des bras nus »).
// p : repos ; C : couleur du joueur ; corps : (z de la couture, y de l'épaule) ; coupe : (épaule → poignet, ·, bas du haut sous
// l'épaule) ; px : pixel (m). poids : masque du haut à l'entrée, étendu à la peau couverte ; pli : relief du tissu (celui de la
// peau, pliPeau, sous la manche) ; peau : masque de peau, annulé sous la manche. Rend la teinte du tissu.
export const TENUE_GLSL = `${EMBLEME_GLSL}
vec3 tenueJoueur( vec3 p, vec3 C, vec2 corps, vec3 coupe, float px, inout float poids, inout float pli, inout float peau, float pliPeau ) {
	float az = abs( p.z ), dy = p.y - corps.y;
	float manche = smoothstep( corps.x - px, corps.x + ${n(COUPE.couture)} + px, az ) * step( ${n(COUPE.bras)}, az - corps.x + dy ), buste = 1.0 - manche;
	float t = ( az - corps.x - dy ) * 0.7071;
	float couvre = manche * ( 1.0 - smoothstep( coupe.x - 0.02 - px, coupe.x - 0.02 + px, t ) ) * peau;
	if ( couvre > poids ) pli = pliPeau;
	poids = max( poids, couvre ); peau *= 1.0 - couvre;
	// T272 : satin, le haut du dos et les épaules prennent le ciel (un aplat presque noir sinon : aucun volume ne s'y lisait)
	vec3 nuit = ${v3(TENUE.nuit)} * ( 1.0 + ${n(TENUE.satin)} * smoothstep( -0.34, 0.02, dy ) );
	vec3 rond = ${v3(TENUE.ecusson)};
	float disque = buste * step( 0.0, p.x ) * ( 1.0 - smoothstep( rond.z - px, rond.z + px, length( vec2( p.z, dy ) - rond.xy ) ) );
	vec3 col = mix( nuit, C, max( manche, disque ) );
	if ( p.x < 0.0 && az < ${n(EMBLEME.large)} && dy > ${n(TENUE.dos + EMBLEME.bas)} && dy < ${n(TENUE.dos + EMBLEME.haut)} ) { vec3 em = emblemeDos( vec2( p.z, dy - ${n(TENUE.dos)} ), px ) * buste; col = mix( mix( mix( col, C, em.x ), ${v3(EMBLEME.ivoire)}, em.y ), ${v3(EMBLEME.or)}, em.z ); }
	float ho = dy - coupe.z - ${n(TENUE.maillot)}, cote = buste * step( 0.0, ho ) * ( 1.0 - smoothstep( ${n(TENUE.cote)} - px, ${n(TENUE.cote)} + px, ho ) );
	float tp = t - ( coupe.x - ${n(TENUE.poignet)} ), poignet = manche * smoothstep( -px, px, tp );
	float bord = max( cote, poignet ), u = mix( ho, tp, poignet );
	col = mix( col, mix( nuit, C, 1.0 - smoothstep( 0.007 - px, 0.007 + px, abs( u - 0.025 ) ) ), bord );
	col = mix( col, mix( nuit, C, 0.5 ), buste * step( 0.0, p.x ) * ( 1.0 - bord ) * ( 1.0 - smoothstep( 0.004, 0.004 + px, az ) ) );
	return mix( col, ${v3(TENUE.blanc)}, buste * ( 1.0 - smoothstep( -px, px, ho ) ) );
}
`;

/** Les mêmes deux couleurs que `motifCouleurs` du nuanceur, en lumière linéaire : [base, seconde] (tests, mesures). */
export function couleurs(M: readonly number[], code: number, moy: readonly number[] = MOY_DEFAUT): [number[], number[]] {
  const f = code - Math.floor(code);
  if (code >= 7) return [[...M], [...M]];
  const clair = 0.2126 * M[0] + 0.7152 * M[1] + 0.0722 * M[2] >= SEUIL_CLAIR;
  const cible = clair ? FONCES[f < 0.45 ? 0 : f < 0.75 ? 1 : 2] : M.map(c => Math.min(c * (f < 0.6 ? 4 : 6) + 0.03, 0.9));
  const mu = partMoyenne(code, moy), d = cible.map((c, j) => c - M[j]), g = d.map(x => x * mu / (1 - mu));
  const kap = code < 1 ? 0 : Math.min(1, Math.max(0, Math.min(...g.map((x, j) => x > 0 ? M[j] / Math.max(x, 1e-4) : (M[j] - PLAFOND) / Math.min(x, -1e-4)))));
  return [M.map((c, j) => c - kap * g[j]), M.map((c, j) => c + kap * d[j])];
}
/** µ : part de la seconde couleur sur le haut pour ce code (0 pour l'uni). */
export const partMoyenne = (code: number, moy: readonly number[] = MOY_DEFAUT): number => code < 1 ? 0 : code < 2 ? RAIES.fines[1] : code < 4 ? 0.5 : code < 5 ? moy[0] : code < 6 ? moy[1] : moy[2];
/** Part de la seconde couleur au point p du repos, bords francs, comme `motifPart` (raies : selon leur phase). */
export function part(p: readonly number[], code: number, corps: { x: number; y: number }): number {
  const az = Math.abs(p[2]), dy = p[1] - corps.y, manche = az > corps.x + COUPE.couture / 2 && az - corps.x + dy >= COUPE.bras;
  const raie = (u: number, pas: number, pt: number) => Math.abs((((u / pas) % 1) + 1) % 1 - 0.5) * 2 < pt ? 1 : 0, w = Math.min(1, Math.max(0, (dy - COUPE.tourne) / -COUPE.tourne)), u = manche ? az * 1.414 : p[1] + w * w * (3 - 2 * w) * Math.max(0, COUPE.dessus - Math.abs(p[0]));
  switch (Math.floor(code)) {
    case 1: return raie(u, RAIES.fines[0], RAIES.fines[1]);
    case 2: return raie(u, RAIES.larges[0], RAIES.larges[1]);
    case 3: return 0.5 * (raie(u, RAIES.carreaux[0], 0.5) + raie(manche ? p[0] * 1.3 : p[2], RAIES.carreaux[0], 0.5));
    case 4: return manche ? 1 : 0;
    case 5: return manche || dy > COUPE.empiecement ? 1 : 0;
    case 6: return !manche && Math.abs(dy - COUPE.bande) < COUPE.demi ? 1 : 0;
    default: return 0;
  }
}
/** Moyenne de f sur les triangles du haut (classe 1, portée par le dernier sommet) d'un corps de foule, pondérée par l'aire. */
export function surHaut(g: THREE.BufferGeometry, f: (p: number[]) => number): number {
  const P = g.attributes.position, K = g.attributes.aClasse, ix = g.index!, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), N = 12;
  let s = 0, w = 0;
  for (let t = 0; t < ix.count; t += 3) {
    if (K.getX(ix.getX(t + 2)) !== 1) continue;
    a.fromBufferAttribute(P, ix.getX(t)); b.fromBufferAttribute(P, ix.getX(t + 1)); c.fromBufferAttribute(P, ix.getX(t + 2));
    const aire = b.clone().sub(a).cross(c.clone().sub(a)).length() / 2; let m = 0, k = 0;
    for (let i = 0; i < N; i++) for (let j = 0; i + j < N; j++) { const u = (i + 1 / 3) / N, v = (j + 1 / 3) / N, q = 1 - u - v; m += f([a.x * q + b.x * u + c.x * v, a.y * q + b.y * u + c.y * v, a.z * q + b.z * u + c.z * v]); k++; }
    s += aire * m / k; w += aire;
  }
  return w ? s / w : 0;
}

/** (z de la couture, y de l'articulation) à partir de l'articulation de l'épaule au repos : l'uniforme uCorps d'un modèle. */
export const corpsMotif = (epaule: { y: number; z: number } | ArrayLike<number>): THREE.Vector2 => {
  const y = 'y' in epaule ? epaule.y : epaule[1], z = 'z' in epaule ? epaule.z : epaule[2];
  return new THREE.Vector2(Math.abs(z) - 0.015, y);
};
// µ des motifs de surface par rang de modèle dans le paquet : l'uniforme uMoy, partagé par le matériau proche et le matériau de
// foule du même modèle (même objet), mesuré sur le corps de foule le plus simple, celui qui passe la main à la silhouette.
const MOY = new Map<number, THREE.Vector3>();
export const moyMotif = (rang: number): THREE.Vector3 => { let v = MOY.get(rang); if (!v) MOY.set(rang, v = new THREE.Vector3(...MOY_DEFAUT)); return v; };
// Coupe de la tenue du joueur par rang de modèle : l'uniforme uCoupe du matériau proche (x : épaule → poignet, y : 1 / luminance
// moyenne de la peau, posés par proches.ts ; z : bas du haut sous l'épaule, mesuré ici sur le buste du corps de foule).
const COUPES = new Map<number, THREE.Vector3>();
export const coupeTenue = (rang: number): THREE.Vector3 => { let v = COUPES.get(rang); if (!v) COUPES.set(rang, v = new THREE.Vector3(TENUE.bras, 2, TENUE.ourlet)); return v; };
/** Bas du haut (classe 1) sur le buste d'un corps de foule, en hauteur sous l'articulation de l'épaule (négatif). */
export function basDuHaut(g: THREE.BufferGeometry, corps: THREE.Vector2): number {
  const P = g.attributes.position, K = g.attributes.aClasse, ix = g.index!; let y = Infinity;
  for (let t = 0; t < ix.count; t += 3) { if (K.getX(ix.getX(t + 2)) !== 1) continue; for (let k = 0; k < 3; k++) { const s = ix.getX(t + k); if (Math.abs(P.getZ(s)) < corps.x - 0.03) y = Math.min(y, P.getY(s)); } }
  return y === Infinity ? TENUE.ourlet : y - corps.y;
}
/** Coupe de la tenue sur un profil de secours, d'après son épaule `e` et sa main `m` au repos : couture et épaule, longueur de la manche dans le plan où `tenueJoueur` la mesure
 *  (l'avant-bras y est fléchi vers l'avant), bas du haut lu sur les sommets marqués (`sm`, deux drapeaux par sommet : court, long). */
export function coupeSecours(e: THREE.Vector3, m: THREE.Vector3, pos: ArrayLike<number>, sm: ArrayLike<number>, long: boolean): { corps: THREE.Vector2; coupe: THREE.Vector3 } {
  const corps = corpsMotif(e); let y = Infinity;
  for (let i = 0; i < sm.length / 2; i++) if (sm[i * 2 + (long ? 1 : 0)] > 0.5 && Math.abs(pos[i * 3 + 2]) < corps.x - 0.03) y = Math.min(y, pos[i * 3 + 1]);
  return { corps, coupe: new THREE.Vector3((Math.abs(m.z) - corps.x - m.y + e.y) * Math.SQRT1_2, 1, y - corps.y) };
}
export function mesurerMotif(rang: number, loin: THREE.BufferGeometry, corps: THREE.Vector2): THREE.Vector3 {
  coupeTenue(rang).z = basDuHaut(loin, corps);
  return moyMotif(rang).set(surHaut(loin, p => part(p, 4, corps)), surHaut(loin, p => part(p, 5, corps)), surHaut(loin, p => part(p, 6, corps)));
}

/** Mélange d'entiers sur 32 bits (stable d'une machine à l'autre : entiers seulement). */
export const melange = (h: number): number => { h = Math.imul(h ^ (h >>> 16), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35); return (h ^ (h >>> 16)) >>> 0; };
/** Graine d'un promeneur (sa place) et d'une personne des foules (sa tenue : haut, taille, carrure ; la même dans ses deux corps). */
export const grainePromeneur = (i: number): number => melange(Math.imul(i + 1, 0x9e3779b1));
const mk = (h: number, v: number): number => melange(h ^ Math.round(v * 65535));
export const graineTenue = (t: ArrayLike<number>, o: number): number => mk(mk(mk(mk(mk(0x2545f491, t[o]), t[o + 1]), t[o + 2]), t[o + 10]), t[o + 11]);
/** Code du motif pour une graine : motif tiré selon PARTS, seconde couleur dans la partie décimale. */
/** La nuit du festival (T64c) : moins d'unis, plus de raies, de manches contrastées et de bandes (mêmes motifs, même nuanceur). */
export const PARTS_FESTIVAL = [150, 200, 160, 80, 170, 110, 130];
export function motifDe(g: number, parts: readonly number[] = FESTIVAL.on ? PARTS_FESTIVAL : PARTS): number {
  let u = g % 1000, k = 0; while (k < parts.length - 1 && u >= parts[k]) u -= parts[k++];
  return k + ((g >>> 10) % 997) / 997 * 0.98;
}
