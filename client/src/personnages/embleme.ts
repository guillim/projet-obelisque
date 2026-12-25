// Écusson brodé au dos du blouson du joueur (T258) : dessin original du jeu, sans marque ni emprunt. Un obélisque ivoire à pointe
// dorée sur son socle, dans une couronne de laurier de la couleur du joueur ouverte en haut, et « CONCORDE » en capitales dessous.
// Il remplace le grand disque uni (T158), que le propriétaire a sous les yeux en permanence. Calculé par pixel, pour les seuls
// pixels du dos d'un joueur (une branche), sans texture ; `embleme` est le jumeau JavaScript du GLSL (tests).
/** Cotes (m) autour du centre de l'écusson, y vers le haut : couronne (rayon, pas angulaire, ouverture en haut, feuille), obélisque
 *  (bas et haut du fût, pointe, demi-largeurs, socle), lettres (maille, haut du mot ; 8 lettres de 3 × 5 mailles, une d'écart). */
export const EMBLEME = { r: 0.09, pas: 0.36, ouvert: 2.5, tige: 0.0028, feuille: [0.019, 0.0075, 0.011], y0: -0.05, y1: 0.05, y2: 0.074, w0: 0.015, w1: 0.0095, socle: [0.016, 0.025], maille: 0.0055, mot: -0.122,
  ivoire: [0.78, 0.74, 0.62], or: [0.72, 0.5, 0.14], haut: 0.115, bas: -0.155, large: 0.125 } as const;
// lettres de 3 × 5, ligne du haut d'abord, bit = ligne × 3 + colonne (colonne 0 à gauche)
const L = (...l: string[]): number => l.reduce((s, r, j) => s + [0, 1, 2].reduce((t, c) => t + (r[c] === '#' ? 1 << (j * 3 + c) : 0), 0), 0);
const ALPHA: Record<string, number> = { C: L('###', '#..', '#..', '#..', '###'), O: L('###', '#.#', '#.#', '#.#', '###'), N: L('#.#', '###', '###', '###', '#.#'), R: L('##.', '#.#', '##.', '#.#', '#.#'), D: L('##.', '#.#', '#.#', '#.#', '##.'), E: L('###', '#..', '##.', '#..', '###') };
export const MOT = 'CONCORDE', BITS = [...MOT].map(c => ALPHA[c]);
const n = (v: number): string => Number.isInteger(v) ? v.toFixed(1) : String(v);
const E = EMBLEME, COLS = MOT.length * 4 - 1, X0 = -COLS * E.maille / 2;
const lisse = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Parts (couleur du joueur, ivoire, or) au point q du dos (m ; x vers la droite de qui regarde le dos), px : taille du pixel (m). */
export function embleme(qx: number, qy: number, px: number): [number, number, number] {
  const r = Math.hypot(qx, qy), th = Math.atan2(Math.abs(qx), -qy), v = r - E.r, s = th / E.pas, u = (s - Math.floor(s) - 0.5) * E.pas * E.r;
  const tige = 1 - lisse(E.tige - px, E.tige + px, Math.abs(v)), fx = u, fy = Math.abs(v) - E.feuille[2], gx = fx * 0.82 + fy * 0.57, gy = fy * 0.82 - fx * 0.57, e = px / E.feuille[1];
  const feuille = 1 - lisse(1 - e, 1 + e, Math.hypot(gx / E.feuille[0], gy / E.feuille[1]));
  const laurier = Math.max(tige, feuille) * (1 - lisse(E.ouvert - 0.06, E.ouvert, th));
  const ax = Math.abs(qx), bande = (a: number, b: number) => lisse(a - px, a + px, qy) * (1 - lisse(b - px, b + px, qy)), plein = (d: number) => 1 - lisse(d - px, d + px, ax);
  const fut = plein(E.w0 + (E.w1 - E.w0) * (qy - E.y0) / (E.y1 - E.y0)) * bande(E.y0, E.y1), socle = plein(E.socle[1]) * bande(E.y0 - E.socle[0], E.y0);
  const pointe = plein(E.w1 * (E.y2 - qy) / (E.y2 - E.y1)) * bande(E.y1, E.y2);
  const tx = (qx - X0) / E.maille, tyy = (E.mot - qy) / E.maille; let mot = 0;
  if (tx >= 0 && tx < COLS && tyy >= 0 && tyy < 5) { const ci = Math.floor(tx), cc = ci % 4, bit = cc === 3 ? 0 : (BITS[Math.floor(ci / 4)] >> (Math.floor(tyy) * 3 + cc)) & 1; mot = bit + (0.5 - bit) * lisse(0.35, 0.9, px / E.maille); }
  return [Math.max(laurier, mot), Math.max(fut, socle), pointe];
}
export const EMBLEME_GLSL = `
const int MOT_DOS[ ${MOT.length} ] = int[ ${MOT.length} ]( ${BITS.join(', ')} );
vec3 emblemeDos( vec2 q, float px ) {
	float r = length( q ), th = atan( abs( q.x ), - q.y ), v = r - ${n(E.r)}, s = th / ${n(E.pas)}, u = ( fract( s ) - 0.5 ) * ${n(E.pas * E.r)};
	float tige = 1.0 - smoothstep( ${n(E.tige)} - px, ${n(E.tige)} + px, abs( v ) ); vec2 f = vec2( u, abs( v ) - ${n(E.feuille[2])} ), g = vec2( f.x * 0.82 + f.y * 0.57, f.y * 0.82 - f.x * 0.57 ); float e = px / ${n(E.feuille[1])};
	float feuille = 1.0 - smoothstep( 1.0 - e, 1.0 + e, length( g / vec2( ${n(E.feuille[0])}, ${n(E.feuille[1])} ) ) );
	float laurier = max( tige, feuille ) * ( 1.0 - smoothstep( ${n(E.ouvert - 0.06)}, ${n(E.ouvert)}, th ) );
	float ax = abs( q.x );
	float fut = ( 1.0 - smoothstep( - px, px, ax - mix( ${n(E.w0)}, ${n(E.w1)}, ( q.y - ${n(E.y0)} ) / ${n(E.y1 - E.y0)} ) ) ) * smoothstep( ${n(E.y0)} - px, ${n(E.y0)} + px, q.y ) * ( 1.0 - smoothstep( ${n(E.y1)} - px, ${n(E.y1)} + px, q.y ) );
	float socle = ( 1.0 - smoothstep( ${n(E.socle[1])} - px, ${n(E.socle[1])} + px, ax ) ) * smoothstep( ${n(E.y0 - E.socle[0])} - px, ${n(E.y0 - E.socle[0])} + px, q.y ) * ( 1.0 - smoothstep( ${n(E.y0)} - px, ${n(E.y0)} + px, q.y ) );
	float pointe = ( 1.0 - smoothstep( - px, px, ax - ${n(E.w1)} * ( ${n(E.y2)} - q.y ) / ${n(E.y2 - E.y1)} ) ) * smoothstep( ${n(E.y1)} - px, ${n(E.y1)} + px, q.y ) * ( 1.0 - smoothstep( ${n(E.y2)} - px, ${n(E.y2)} + px, q.y ) );
	vec2 t = vec2( ( q.x - ${n(X0)} ) / ${n(E.maille)}, ( ${n(E.mot)} - q.y ) / ${n(E.maille)} ); float mot = 0.0;
	if ( t.x >= 0.0 && t.x < ${n(COLS)} && t.y >= 0.0 && t.y < 5.0 ) { int ci = int( t.x ), cc = ci - ( ci / 4 ) * 4; float bit = cc == 3 ? 0.0 : float( ( MOT_DOS[ ci / 4 ] >> ( int( t.y ) * 3 + cc ) ) & 1 ); mot = mix( bit, 0.5, smoothstep( 0.35, 0.9, px / ${n(E.maille)} ) ); }
	return vec3( max( laurier, mot ), max( fut, socle ), pointe );
}
`;
