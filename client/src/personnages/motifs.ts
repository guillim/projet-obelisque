// T158 : motifs des hauts, calculés dans le nuanceur à partir de la pose de repos (aucune texture, aucun téléchargement). Le même
// texte GLSL sert au matériau des corps proches (proches.ts) et à celui des corps de foule (materiaux.ts), et le code du motif
// d'une personne vient de la même graine dans ses deux corps : rien ne change à l'échange de corps. Repère de repos du paquet :
// +x devant, y en haut, z sur les côtés, bras à 45° vers le bas.
// Code d'une personne : partie entière = le motif, partie décimale = le tirage de la seconde couleur.
//   0 uni · 1 raies fines · 2 raies larges · 3 carreaux · 4 manches contrastées · 5 empiècement (haut du buste et manches) ·
//   6 bande de poitrine · 7 tenue du joueur (haut écru, bas des manches et petit écusson du dos de sa couleur : `TENUE_GLSL`) ; 8 : la même, sous le tissu de `tenue-heros.ts` (T1161)
//   9, 10 : tenues de football (T1398, `FOOT_GLSL` plus bas), corps du paquet seulement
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
export const TENUE = { toile: [0.52, 0.52, 0.505], blanc: [0.80, 0.80, 0.78], ourlet: -0.44, bras: 0.52, manche: 0.13, poignet: 0.06, dos: -0.09, reduit: 1.35, brode: [0.05, 0.055, 0.08], semelle: 0.028 } as const;
// Tenue du joueur (code 7 du paquet, drapeau `vRepos.w` des profils de secours : `rendu.ts`, T224) ; un joueur n'a ni corps de foule
// ni silhouette. T1161 : haut écru mat à manches remontées (le blouson presque noir de T158 cachait tous les plis), bande de la couleur
// du joueur au bas des manches, petit écusson brodé entre les épaules. De près, le vrai tissu de `tenue-heros.ts` (mêmes couleurs) est posé
// dessus ; ce texte peint reste vu au loin, sur les corps de secours et sans le fichier de la tenue. La manche couvre la peau du bras
// jusqu'à `manche` m du poignet : un modèle en manches courtes a la même tenue.
// p : repos ; C : couleur du joueur ; corps : (z de la couture, y de l'épaule) ; coupe : (épaule → poignet, ·, bas du haut sous
// l'épaule) ; px : pixel (m). poids : masque du haut à l'entrée, étendu à la peau couverte ; pli : relief du tissu (celui de la
// peau, pliPeau, sous la manche) ; peau : masque de peau, annulé sous la manche. Rend la teinte du tissu.
export const TENUE_GLSL = `${EMBLEME_GLSL}
vec3 tenueJoueur( vec3 p, vec3 C, vec2 corps, vec3 coupe, float px, inout float poids, inout float pli, inout float peau, float pliPeau ) {
	float az = abs( p.z ), dy = p.y - corps.y;
	float manche = smoothstep( corps.x - px, corps.x + ${n(COUPE.couture)} + px, az ) * step( ${n(COUPE.bras)}, az - corps.x + dy ), buste = 1.0 - manche;
	float t = ( az - corps.x - dy ) * 0.7071;
	float couvre = manche * ( 1.0 - smoothstep( coupe.x - ${n(TENUE.manche)} - px, coupe.x - ${n(TENUE.manche)} + px, t ) ) * peau;
	if ( couvre > poids ) pli = pliPeau;
	poids = max( poids, couvre ); peau *= 1.0 - couvre;
	vec3 col = mix( ${v3(TENUE.toile)}, C, manche * smoothstep( -px, px, t - ( coupe.x - ${n(TENUE.manche + TENUE.poignet)} ) ) );
	vec2 q = vec2( p.z, dy - ${n(TENUE.dos)} ) * ${n(TENUE.reduit)};
	if ( p.x < 0.0 && abs( q.x ) < ${n(EMBLEME.large)} && q.y > ${n(EMBLEME.bas)} && q.y < ${n(EMBLEME.haut)} ) { vec3 em = emblemeDos( q, px * ${n(TENUE.reduit)} ) * buste; col = mix( mix( col, C, em.x ), ${v3(TENUE.brode)}, max( em.y, em.z ) ); }
	return col;
}
`;

/** T1398 : tenues de football, corps d'homme du paquet seulement (tous ont le même squelette au repos). Code 9 : bande verticale rouge bordée de blanc
 *  au milieu du torse (le dos reste uni sous le numéro), bas de la couleur du short ; code 10 : manches blanches, bas de la couleur du maillot. Partie décimale : huitièmes, `uni` (4) pour un
 *  gardien ou l'arbitre (ni bande ni manches blanches), plus le rang des chaussures (0 à 3) ; puis trente-deuxièmes, la barbe (0 à 3), et
 *  cent-vingt-huitièmes, la coupe (0 à 3), un deux-cent-cinquante-sixième, le visage (0 ou 1), un cinq-cent-douzième, les yeux clairs ; T1455 : deux-mille-quarante-huitièmes, où pousse la barbe (0 à 3), et huit-mille-cent-quatre-vingt-douzièmes, la nuance (0 à 3) : le dernier chiffre que garde le nombre une fois `SANS_TETE` ajouté. Mètres ; hauteurs au sol, longueurs depuis l'épaule. */
export const FOOT = { psg: 9, arsenal: 10, rouge: [0.62, 0.012, 0.03], blanc: [0.80, 0.80, 0.78], bande: 0.05, lisere: 0.068, manche: 0.25, col: 0.072, cote: 0.014, taille: 0.9, short: 0.6, bas: 0.43, revers: 0.035, pied: 0.105,
  chaussures: [[0.8, 0.8, 0.78], [0.025, 0.026, 0.03], [0.75, 0.16, 0.03], [0.5, 0.72, 0.06]] } as const;
/** Barbes : rien, de trois jours, courte, pleine. Coupes, selon le corps (T1455). Crépu : rase, afro courte, boucles du corps aux côtés dégradés. Court : plaquée en
 *  arrière, relevée devant, ondulée. Long : `corps`, rejeté en arrière jusqu'aux épaules. */
export const BARBE = { rien: 0, naissante: 1, courte: 2, pleine: 3 } as const, CRANES = { corps: 0, rase: 1, courte: 2, bouclee: 3 } as const;
/** T1455 : où pousse la barbe (joues comprises, moustache et menton, menton seul), et ce qui n'a pas la teinte des cheveux : pointes décolorées, mèches plus claires, barbe rousse. */
export const POUSSE = { joues: 0, bouc: 1, menton: 2 } as const, NUANCE = { aucune: 0, pointes: 1, meches: 2, rousse: 3 } as const;
/** Code d'une tenue de football : `camp` 0 (PSG) ou 1 (Arsenal). */
export const codeFoot = (camp: number, uni: boolean, chaussures: number, barbe = 0, coupe = 0, visage = 0, clairs = false, pousse = 0, nuance = 0): number => FOOT.psg + camp + (uni ? 0.5 : 0) + (chaussures & 3) / 8 + (barbe & 3) / 32 + (coupe & 3) / 128 + (visage & 1) / 256 + (clairs ? 1 / 512 : 0) + (pousse & 3) / 2048 + (nuance & 3) / 8192;
/** Matière d'un point du corps au repos : 1 tissu, 2 peau, 3 chaussure. */
export const PEINT = { tissu: 1, peau: 2, chaussure: 3 } as const;
// Huit programmes portent ces textes : leurs espaces ne partent pas à la carte
export const serre = (s: string): string => s.replace(/ *([(){},;=+*/<>?:]) */g, '$1');
// Part de chevelure d'un point de la tête au repos, pour une coupe peinte : front, tempe, dessus de l'oreille, nuque ; d : largeur du bord.
const CHEVELURE = `
float chevelure( vec3 p, float d ) {
	float l = p.x > 0.03 ? mix( 1.69, 1.747, smoothstep( 0.03, 0.06, p.x ) ) + 0.005 * smoothstep( 0.018, 0.045, abs( p.z ) ) * smoothstep( 0.05, 0.07, p.x ) : mix( 1.6, 1.695, smoothstep( -0.045, -0.02, p.x ) );
	return smoothstep( l - d, l + d, p.y );
}
`;
// Crâne de h3 sous sa boule de cheveux : centre et demi-axes
const CRANE_O = 'vec3( 0.022, 1.71, 0.0 )', CRANE_R = 'vec3( 0.105, 0.103, 0.086 )';
// Le corps promené dans Paris est en pantalon et en manches longues : short, peau des jambes et bas sont peints dessus, et `jambeFoot` (étage
// des sommets) ramène le pantalon à l'épaisseur d'une jambe. Axe de la jambe au repos : hanche, genou, cheville du squelette des hommes.
export const FOOT_JAMBE_GLSL = serre(`
vec2 axeJambe( float y ) { return y > 0.497 ? mix( vec2( 0.016, 0.109 ), vec2( 0.0, 0.088 ), ( y - 0.497 ) / 0.398 ) : mix( vec2( -0.015, 0.117 ), vec2( 0.016, 0.109 ), ( y - 0.102 ) / 0.395 ); }
vec3 jambeFoot( vec3 p, inout vec3 nor ) {
	if ( p.y > 0.84 || p.y < 0.075 || abs( p.z ) > 0.3 ) return p;
	float s = p.z < 0.0 ? -1.0 : 1.0; vec2 a = axeJambe( p.y ), d = vec2( p.x, p.z * s ) - a; float r = length( d );
	// épaisseur : cheville, mollet (rejeté en arrière), genou, cuisse nue
	float y = p.y, m = y < 0.3 ? mix( 0.04, 0.062, smoothstep( 0.1, 0.3, y ) ) : y < 0.47 ? mix( 0.062, 0.056, smoothstep( 0.3, 0.47, y ) ) : mix( 0.056, 0.078, smoothstep( 0.47, ${n(FOOT.short)}, y ) );
	m += 0.012 * max( 0.0, -d.x / max( r, 1e-3 ) ) * smoothstep( 0.14, 0.3, y ) * ( 1.0 - smoothstep( 0.33, 0.45, y ) );
	float k = y < ${n(FOOT.short)} - 0.02 ? min( r, m ) / max( r, 1e-4 ) : 1.0 + 0.3 * ( 1.0 - smoothstep( ${n(FOOT.short)} - 0.02, 0.84, y ) ) * smoothstep( -0.06, 0.02, d.y );
	if ( y < 0.13 ) k = mix( 1.0, k, smoothstep( 0.075, 0.13, y ) );
	// sous l'ourlet, la jambe rentre sous le short au lieu d'y mener en pente, et son relief est celui d'un cylindre
	float sous = clamp( ( ${n(FOOT.short)} - y ) / 0.12, 0.0, 1.0 ), hy = y < ${n(FOOT.short)} && y > ${n(FOOT.short - 0.12)} ? ${n(FOOT.short)} - 0.12 * sous * sous : y;
	if ( y > 0.14 ) nor = normalize( mix( nor, vec3( d.x, 0.0, d.y * s ) / max( r, 1e-4 ), 0.75 * smoothstep( 0.0, 0.3, sous ) ) );
	d = a + d * k; return vec3( d.x, hy, d.y * s );
}
${CHEVELURE}// Tête d'un joueur. Coupe : sur h1, tête sans chevelure modelée, elle pousse sous la teinte ; sur h3 (boucles, crep) la boule de cheveux est ramenée sur un
// ellipsoïde posé sur le crâne, c'est la coupe qui dit de combien ; sur h5 la nuque s'épaissit et la frange est retirée par proches.ts. Visage 1 : mâchoire plus large, nez et menton plus forts. Aucun maillage de plus
vec3 coupeFoot( vec3 p, float code, vec3 c, float crep, inout vec3 nor ) {
	float e = floor( code * 128.0 + 0.0005 ), q = mod( e, 4.0 ), v = step( 0.49, fract( code * 128.0 ) ), az = abs( p.z ), haut = smoothstep( 1.7, 1.78, p.y );
	// bosses : le contour d'une chevelure n'est pas celui d'une boule
	vec3 g = sin( p * vec3( 97.0, 83.0, 101.0 ) + p.zxy * 60.0 ); float bosse = g.x * g.y + g.z * 0.5;
	if ( crep > 0.5 && q > 0.5 ) {
		vec3 o = ${CRANE_O}, R = ${CRANE_R} * ( q < 1.5 ? 0.97 : q < 2.5 ? 1.02 + 0.1 * haut + 0.02 * bosse : 1.02 + 0.3 * haut + 0.05 * bosse ), d = p - o; float l = length( d / R );
		// le front et l'oreille tiennent dans l'ellipsoïde : seuls les cheveux en dépassent
		float w = max( p.x > 0.03 ? smoothstep( 1.71, 1.72, p.y ) : p.x > -0.05 ? smoothstep( 1.7, 1.71, p.y ) : smoothstep( 1.58, 1.61, p.y ), max( step( 0.099, az ) * step( 1.685, p.y ), step( 0.09, az ) * step( 1.65, p.y ) * step( 0.025, p.x ) ) ) * step( 1.0, l );
		nor = normalize( mix( nor, d / ( R * R ) * 0.1, w ) ); p = mix( p, o + d / max( l, 1.0 ), w );
	} else {
		float av = smoothstep( -0.03, 0.08, p.x );
		p += normalize( p - c ) * ( q < 0.5 ? ( 0.016 + 0.004 * bosse ) * smoothstep( 0.02, -0.03, p.x ) * smoothstep( 1.5, 1.56, p.y ) : ( q < 1.5 ? 0.005 * haut : q < 2.5 ? 0.002 + haut * ( 0.008 + 0.018 * av * ( 1.0 + 5.0 * p.z ) + 0.002 * bosse ) : 0.008 + haut * ( 0.008 + 0.006 * av ) + 0.005 * bosse ) * chevelure( p, 0.014 ) );
	}
	float av = v * smoothstep( 0.02, 0.06, p.x ), nez = smoothstep( 0.115, 0.13, p.x ) * smoothstep( 1.625, 1.64, p.y ) * ( 1.0 - smoothstep( 1.65, 1.675, p.y ) ) * ( 1.0 - smoothstep( 0.025, 0.035, az ) );
	float mach = smoothstep( 1.53, 1.56, p.y ) * ( 1.0 - smoothstep( 1.61, 1.67, p.y ) );
	p.z *= 1.0 + av * ( 0.16 * nez + 0.09 * mach ); p.x += av * ( 0.005 * smoothstep( 1.59, 1.57, p.y ) * mach - 0.004 * nez ); return p;
}
// Col d'un maillot : revers, capuche et col de polo rentrent contre le cou et l'épaule ; le devant ouvert est ramené sur une poitrine lisse
vec3 colFoot( vec3 p, inout vec3 nor ) {
	float h = p.y - 1.46, s = p.z < 0.0 ? -1.0 : 1.0, az = abs( p.z ), b = h > 0.03 ? min( az, mix( 0.2, 0.084, smoothstep( 0.03, 0.09, h ) ) ) : az; if ( h < -0.24 || h > 0.2 || az > 0.2 ) return p;
	float w = step( 0.03, p.x ) * step( h, 0.02 ) * smoothstep( -0.24, -0.18, h ) * ( 1.0 - smoothstep( 0.09, 0.12, az ) );
	nor = normalize( mix( mix( nor, vec3( 0.9, 0.3, p.z * 3.0 ), w ), normalize( vec3( p.x + 0.02, 0.05, p.z * 0.7 ) ), 0.85 * smoothstep( -0.1, -0.05, h ) * ( 1.0 - smoothstep( 0.1, 0.16, az ) ) ) );
	p.x = mix( p.x, 0.135 - 0.41 * max( 0.0, h + 0.12 ) - 1.5 * p.z * p.z, w );
	return vec3( h < -0.1 ? p.x : clamp( p.x, -mix( 0.13, 0.08, clamp( h / 0.1, 0.0, 1.0 ) ), mix( 0.125, 0.072, min( h * 7.0 + 0.7, 1.0 ) ) ), 1.46 + min( h, 0.075 - 0.5 * max( 0.0, b - 0.07 ) ), s * b );
}
`);
// p : repos ; H, S : teintes du maillot et du short ; corps : (z de la couture, y de l'épaule) ; bras : épaule → poignet ; px : pixel (m).
// Rend la teinte et la matière (PEINT). Le jumeau de ce texte est `tenueFoot`.
export const FOOT_GLSL = serre(`
vec4 tenueFoot( vec3 p, float code, vec3 H, vec3 S, vec2 corps, float bras, float px ) {
	float az = abs( p.z ), dy = p.y - corps.y, t = ( az - corps.x - dy ) * 0.7071, f = fract( code ), uni = step( 0.5, f ); bool psg = code < ${n(FOOT.arsenal)};
	const vec3 blanc = ${v3(FOOT.blanc)};
	if ( az > corps.x - 0.01 && az - corps.x + dy > ${n(COUPE.bras)} ) {
		if ( t > ${n(FOOT.manche)} ) return vec4( H, 2.0 );
		return vec4( psg ? H : mix( mix( H, blanc, smoothstep( -px, px, az - corps.x ) ), H, max( uni, smoothstep( -px, px, t - ${n(FOOT.manche - 0.018)} ) ) ), 1.0 );
	}
	if ( p.y > ${n(FOOT.taille)} ) {
		// col rond, plus bas devant (p : surface repliée par colFoot) ; au-dessus, le col et la capuche d'origine sont peints en peau
		float c = ${n(FOOT.col)} - 0.35 * p.x + 8.0 * az * az - dy, b = psg ? ( 1.0 - uni ) * step( 0.0, p.x ) * step( ${n(FOOT.cote)}, c ) : 0.0;
		if ( c < 0.0 ) return vec4( H, 2.0 );
		if ( c < ${n(FOOT.cote)} ) H *= 0.7;
		return vec4( mix( H, mix( ${v3(FOOT.rouge)}, blanc, smoothstep( ${n(FOOT.bande)} - px, ${n(FOOT.bande)} + px, az ) ), b * ( 1.0 - smoothstep( ${n(FOOT.lisere)} - px, ${n(FOOT.lisere)} + px, az ) ) ), 1.0 );
	}
	if ( p.y > ${n(FOOT.short)} ) return vec4( S * ( 0.72 + 0.28 * smoothstep( 0.0, 0.045, ${n(FOOT.taille)} - p.y ) ), 1.0 );
	if ( p.y > ${n(FOOT.bas)} ) return vec4( S, 2.0 );
	if ( p.y > ${n(FOOT.pied)} ) return vec4( psg ? S : mix( H, blanc, ( 1.0 - uni ) * step( ${n(FOOT.bas - FOOT.revers)}, p.y ) ), 1.0 );
	int c = int( floor( f * 8.0 + 0.0005 ) ) & 3; return vec4( c == 0 ? ${v3(FOOT.chaussures[0])} : c == 1 ? ${v3(FOOT.chaussures[1])} : c == 2 ? ${v3(FOOT.chaussures[2])} : ${v3(FOOT.chaussures[3])}, 3.0 );
}
`);
// Coupe et barbe peintes sur la tête au repos (x vers l'avant ; yeux à 1,686 m, bouche à 1,617) : (part de barbe, part de cheveux, grain)
export const TETE_FOOT_GLSL = serre(`${CHEVELURE}float boucle;
vec3 teteFoot( vec3 p, float code, float px, float crep ) {
	float e = floor( code * 128.0 + 0.0005 ), q = mod( e, 4.0 ), b = mod( floor( e / 4.0 ), 4.0 ), az = abs( p.z ), zone = mod( floor( code * 2048.0 + 0.0005 ), 4.0 );
	// un grain sans trame (le produit de sinus se lisait comme un tricot), étiré en brins sur des cheveux lisses
	vec3 g = sin( p * 420.0 ); float grain = ( fract( sin( dot( floor( p * vec3( 650.0, crep > 0.5 ? 650.0 : 160.0, 650.0 ) + g * 0.8 ), vec3( 12.99, 78.23, 37.72 ) ) ) * 43758.5 ) - 0.5 ) * ( 1.0 - smoothstep( 0.0015, 0.006, px ) );
	// boucles et ondes : des creux sombres entre des bosses, plus larges sur des cheveux lisses
	vec3 w = p * ( crep > 0.5 ? ( q > 2.5 ? 300.0 : 560.0 ) : 150.0 ); w = sin( w + 1.7 * sin( w.yzx * 0.53 + 1.3 ) ); boucle = ( w.x * w.y + w.y * w.z + w.z * w.x ) * 0.6 * ( 1.0 - smoothstep( 0.0025, 0.008, px ) );
	// bords fondus et irréguliers : une barbe s'éclaircit vers la joue, le cou et l'oreille
	float d = max( 0.02, px ), y = p.y + 0.006 * grain, haut = mix( 1.672, 1.612, smoothstep( 0.01, 0.07, p.x ) ), bas = mix( 1.6, 1.553, smoothstep( 0.0, 0.08, p.x ) );
	float m = smoothstep( -d, d, haut - y ) * smoothstep( -d, d, y - bas ) * smoothstep( -0.005, 0.045, p.x );
	if ( zone > 0.5 ) m *= smoothstep( 0.04, 0.022, az ) * smoothstep( 0.07, 0.09, p.x ) * ( zone > 1.5 ? smoothstep( 1.608, 1.594, y ) : 1.0 );
	d = max( 0.008, px );
	// moustache, puis les lèvres laissées nues
	if ( zone < 1.5 ) m = max( m, smoothstep( -d, d, 0.03 - az ) * smoothstep( -d, d, 0.004 - abs( y - 1.634 ) ) * step( 0.08, p.x ) );
	m *= 1.0 - step( 0.08, p.x ) * ( 1.0 - smoothstep( 0.7, 1.3, length( vec2( p.z / 0.027, ( p.y - 1.6165 ) / 0.0095 ) ) ) );
	float h = 0.0;
	if ( crep > 0.5 ) {
		// la boule et la peau qu'elle touche portent la même teinte au même endroit du crâne : ni arête, ni plaque claire à la tempe
		vec3 k = p - ${CRANE_O}; k = ${CRANE_O} + k / max( length( k / ${CRANE_R} ), 1.0 );
		h = chevelure( k + vec3( 0.0, 0.006 * grain + 0.003 * boucle, 0.0 ), 0.01 ) * mix( 1.0, mix( q < 1.5 ? 0.55 : 0.4, 1.0, smoothstep( 1.68, 1.75, k.y ) ), smoothstep( 0.05, 0.075, abs( k.z ) ) ) * ( q < 1.5 ? 0.92 : 0.97 );
	} else if ( q > 0.5 ) h = chevelure( p + vec3( 0.0, 0.004 * grain + ( q > 2.5 ? 0.012 + 0.008 * boucle : 0.0 ), 0.0 ), max( 0.011, px ) );
	else h = smoothstep( 0.0, -0.02, p.x ) * smoothstep( 1.5, 1.52, p.y );
	return vec3( m * ( 0.9 + 0.3 * grain ) * ( b < 0.5 ? 0.0 : b < 1.5 ? 0.24 : b < 2.5 ? 0.55 : 0.98 ), h, grain );
}
`);
/** Le même choix que `tenueFoot` du nuanceur, bords francs : [teinte, matière]. */
export function tenueFoot(p: readonly number[], code: number, H: readonly number[], S: readonly number[], corps: { x: number; y: number }, bras: number): [readonly number[], number] {
  const az = Math.abs(p[2]), dy = p[1] - corps.y, t = (az - corps.x - dy) * 0.7071, f = code - Math.floor(code), uni = f >= 0.5, psg = code < FOOT.arsenal;
  if (az > corps.x - 0.01 && az - corps.x + dy > COUPE.bras) return t > FOOT.manche ? [H, PEINT.peau] : [psg || uni || az < corps.x || t > FOOT.manche - 0.018 ? H : FOOT.blanc, PEINT.tissu];
  if (p[1] > FOOT.taille) { const c = FOOT.col - 0.35 * p[0] + 8 * az * az - dy; return c < 0 ? [H, PEINT.peau] : c < FOOT.cote ? [H.map(v => v * 0.7), PEINT.tissu] : [psg && !uni && p[0] >= 0 && az < FOOT.lisere ? az < FOOT.bande ? FOOT.rouge : FOOT.blanc : H, PEINT.tissu]; }
  if (p[1] > FOOT.short) return [S, PEINT.tissu];
  if (p[1] > FOOT.bas) return [S, PEINT.peau];
  if (p[1] > FOOT.pied) return [psg ? S : !uni && p[1] >= FOOT.bas - FOOT.revers ? FOOT.blanc : H, PEINT.tissu];
  return [FOOT.chaussures[Math.floor(f * 8 + 0.0005) & 3], PEINT.chaussure];
}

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
