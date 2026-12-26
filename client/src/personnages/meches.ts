// T398 : la matière des cheveux des personnes proches. L'atlas du paquet donne environ deux pixels de carte par millimètre de crâne au mieux, et la
// teinte par personne en resserre le contraste : de près, une chevelure n'était qu'un casque lisse. Une petite carte répétée, dessinée ici au
// chargement (aucun téléchargement), porte des mèches (cheveux raides) et des boucles (cheveux frisés) ; le nuanceur de proches.ts la pose dans la
// pose de repos, autour de la tête, et en tire la profondeur (racine sombre, pointe claire), le relief, le reflet et le contour des mèches.
// Une carte par genre (mèches, le long de v ; boucles) : R hauteur, V ton de la mèche, B et A pente de la hauteur en travers et le long.
// La pente vient de la carte et non des dérivées de l'écran : celles-ci sont constantes par carré de 2 × 2 pixels et pavaient les boucles.
// Une seule lecture par pixel de cheveux, au niveau de réduction calculé (les raccords de la projection ne montrent pas de couture).
import * as THREE from 'three';
import type { Proche } from './proches';
import { B } from './squelette';

export const MECHES = {
  /** Côté de la carte (px) et taille au sol d'une répétition (m) : boucles, puis mèches en travers ; `long` : étirement le long d'une mèche. */
  cote: 256, boucles: 0.17, tours: 5, long: 0.42,
  /** Profondeur : ton de la racine et de la pointe, rapportés à la teinte. */
  racine: 0.42, pointe: 1.5, ton: 0.42,
  /** Relief (m) d'une boucle et d'une mèche. */
  relief: [0.0042, 0.0022],
  /** Contour : part de la hauteur qui mord l'alpha des cartes de cheveux. */
  contour: 1.1,
  /** Reflet teint du soleil, et ce qui le borne quand les cheveux sont clairs (T434) : lobe / (1 + borne × luminance²). */
  lobe: 0.55, borne: 60,
} as const;

/** Tirage fixe : la même carte sur tous les téléphones. */
function tirage(g: number): () => number { return () => { g = Math.imul(g ^ g >>> 15, g | 1); g ^= g + Math.imul(g ^ g >>> 7, g | 61); return ((g ^ g >>> 14) >>> 0) / 4294967296; }; }

/** Les deux cartes, mèches puis boucles (0 à 255), répétables dans les deux sens. */
export function dessinerMeches(N: number = MECHES.cote): [Uint8Array, Uint8Array] {
  const al = tirage(398), h = new Float32Array(N * N), ton = new Float32Array(N * N);
  // boucles : des spirales posées les unes sur les autres, chacune un brin rond dont la hauteur suit son rang ; la dernière posée passe devant
  const K = Math.round(N * N / 88), e = N / 256;
  for (let k = 0; k < K; k++) {
    const x0 = al() * N, y0 = al() * N, r0 = (4.5 + 5 * al()) * e, a0 = al() * 6.283, sens = al() < 0.5 ? -1 : 1, tours = 0.9 + 0.8 * al(), dx = (al() - 0.5) * 14 * e, dy = (al() - 0.5) * 14 * e, t0 = al(), base = 0.1 + 0.6 * k / K, br = (1.15 + 0.6 * al()) * e;
    const pas = Math.ceil(tours * 6.283 * r0 / (0.7 * e));
    for (let s = 0; s <= pas; s++) {
      const u = s / pas, a = a0 + sens * u * tours * 6.283, r = r0 * (1 - 0.45 * u), x = x0 + Math.cos(a) * r + dx * u, y = y0 + Math.sin(a) * r * 0.8 + dy * u, l = Math.ceil(br);
      const haut = base + 0.3 * (0.5 + 0.5 * Math.sin(a + 0.8));
      for (let j = -l; j <= l; j++) for (let i = -l; i <= l; i++) {
        const px = Math.round(x) + i, py = Math.round(y) + j, d = ((px - x) ** 2 + (py - y) ** 2) / (br * br); if (d >= 1) continue;
        const q = ((py % N + N) % N) * N + (px % N + N) % N, v = haut * (0.45 + 0.55 * Math.sqrt(1 - d)); if (v > h[q] - 0.12) { h[q] = v; ton[q] = t0; }
      }
    }
  }
  // touffes : les boucles se rassemblent par paquets de 2 à 4 cm, plus creux entre eux
  const S = (k: number, p: number) => Math.sin(k * 6.283 / N + p);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const c = S(3 * x + y, 1) * S(4 * y - x, 2.2) + 0.7 * S(5 * x - 2 * y, 4) * S(3 * y + 4 * x, 0.6); h[y * N + x] += 0.16 * c; }
  // mèches : des brins qui ondulent ensemble par mèche, de largeur et de hauteur inégales
  const M = Math.round(N * 1.6), hm = new Float32Array(N * N), tm = new Float32Array(N * N), L = 14, phase = Array.from({ length: L }, () => [al() * 6.283, al() * 6.283, al(), 1.2 + 2.6 * al()]);
  for (let k = 0; k < M; k++) {
    const x0 = al() * N, li = Math.floor(x0 / N * L), p = phase[li], haut = 0.3 + 0.7 * al(), br = (0.8 + 1.5 * al() * al()) * e, w1 = al() * 6.283, y0 = al() * N, long = N * (0.45 + 0.55 * al());
    for (let s = 0; s < long; s++) {
      const v = (y0 + s) / N * 6.283, x = x0 + e * (p[3] * Math.sin(v + p[0]) + 1.6 * Math.sin(2 * v + p[1]) + 1.1 * Math.sin(3 * v + w1)), u = s / long, eff = Math.min(1, 6 * u, 6 * (1 - u)), l = Math.ceil(br), py = Math.floor(y0 + s) % N;
      for (let i = -l; i <= l; i++) { const px = Math.round(x) + i, d = Math.abs(px - x) / br; if (d >= 1) continue;
        const q = py * N + (px % N + N) % N, val = haut * eff * (0.35 + 0.65 * Math.sqrt(1 - d * d)) * (0.75 + 0.5 * p[2] * 0.5); if (val > hm[q]) { hm[q] = val; tm[q] = 0.6 * p[2] + 0.4 * (k * 0.618 % 1); } }
    }
  }
  // hauteurs étalées par rang : moyenne 0,5 et tout l'écart de 0 à 1, donc la teinte moyenne d'une chevelure ne dépend pas du dessin
  // pente : écart entre voisins de part et d'autre, sur la hauteur étalée, adoucie d'un cran (moitié de l'échelle : ±0,5 de hauteur par pixel)
  const carteDe = (a: Float32Array, t: Float32Array): Uint8Array => {
    const out = new Uint8Array(N * N * 4), o = Array.from(a.keys()).sort((x, y) => a[x] - a[y]), v = new Float32Array(N * N);
    for (let k = 0; k < o.length; k++) v[o[k]] = k / (o.length - 1);
    const at = (x: number, y: number) => v[((y + N) % N) * N + (x + N) % N], oct = (x: number) => Math.max(0, Math.min(255, Math.round(127.5 + x * 255)));
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const q = (y * N + x) * 4;
      out[q] = Math.round(v[y * N + x] * 255); out[q + 1] = Math.round(t[y * N + x] * 255);
      out[q + 2] = oct((2 * (at(x + 1, y) - at(x - 1, y)) + at(x + 1, y - 1) - at(x - 1, y - 1) + at(x + 1, y + 1) - at(x - 1, y + 1)) / 8);
      out[q + 3] = oct((2 * (at(x, y + 1) - at(x, y - 1)) + at(x + 1, y + 1) - at(x + 1, y - 1) + at(x - 1, y + 1) - at(x - 1, y - 1)) / 8); }
    return out;
  };
  return [carteDe(hm, tm), carteDe(h, ton)];
}

let cartes: THREE.DataTexture[] | null = null;
/** La carte d'une coiffure : 0 mèches, 1 boucles. */
export function carteMeches(boucles: number): THREE.DataTexture {
  cartes ??= dessinerMeches().map(d => { const t = new THREE.DataTexture(d, MECHES.cote, MECHES.cote); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; });
  return cartes[boucles > 0.5 ? 1 : 0];
}

/** Duvet (T398) : l'épaisseur des cheveux, posée sur le crâne de près. Les triangles des cheveux de la tête, recopiés à quelques millimètres
 *  au-dehors, s'ajoutent à la liste des mèches découpées du niveau proche : la même instance, le même appel de dessin. Le nuanceur n'en garde
 *  que le haut des mèches ou des boucles, dans le masque des cheveux : le contour du crâne n'est plus un trait lisse. */
export const DUVET = { boucles: 0.013, meches: 0.005, sol: 0.9 } as const;
export function duvet(m: Proche, rang: number): Proche {
  const co = COIFFES[rang] ?? COIFFES[0], c = m.joints[B.head], k = co[2] > 0.5 ? DUVET.boucles : DUVET.meches, tete = m.listes.find(l => !l.coupe)!, P = m.pos;
  const dehors = (i: number) => m.uv[i * 2 + 1] > 0.6667 && m.uv[i * 2] < 0.5 && (P[i * 3 + 1] - c.y - CENTRE_TETE > 0.045 || P[i * 3] - c.x < 0.03) && P[i * 3 + 1] - c.y > -0.02;
  const neuf = new Map<number, number>(), ix: number[] = [], n0 = P.length / 3; let n = n0;
  for (let j = 0; j < tete.idx[0].length; j += 3) { const t = [tete.idx[0][j], tete.idx[0][j + 1], tete.idx[0][j + 2]]; if (!t.every(dehors)) continue;
    for (const i of t) { if (!neuf.has(i)) neuf.set(i, n++); ix.push(neuf.get(i)!); } }
  if (n > 65535 || !ix.length) return m;
  const plus = (a: Float32Array, w: number) => { const o = new Float32Array(n * w); o.set(a); for (const [de, vers] of neuf) for (let q = 0; q < w; q++) o[vers * w + q] = a[de * w + q]; return o; };
  // une copie : les corps de la foule et la pose des objets gardent le modèle tel que livré
  const r: Proche = { ...m, pos: plus(P, 3), nrm: plus(m.nrm, 3), uv: plus(m.uv, 2), bi: plus(m.bi, 4), bw: plus(m.bw, 4), listes: m.listes.map(l => ({ coupe: l.coupe, idx: l.idx.slice() })) };
  for (const v of neuf.values()) for (let q = 0; q < 3; q++) r.pos[v * 3 + q] += r.nrm[v * 3 + q] * k;
  let l = r.listes.find(x => x.coupe);
  if (!l) r.listes.push(l = { coupe: true, idx: [new Uint16Array(0), new Uint16Array(0), new Uint16Array(0)] });
  const t = new Uint16Array(l.idx[0].length + ix.length); t.set(l.idx[0]); t.set(ix, l.idx[0].length); l.idx[0] = t;
  return r;
}

/** Coiffure d'un modèle du paquet, par rang (h1, f1, h2, h3, f2, h4, h5, f3) : épi d'où partent les mèches, dans le plan du profil (x devant,
 *  y en haut), et part de boucles. f1 : cheveux tirés vers le chignon, derrière. */
export const COIFFES: readonly (readonly [number, number, number])[] = [[-0.45, 0.89, 0], [-0.93, 0.37, 0], [-0.45, 0.89, 0], [-0.3, 0.95, 1], [-0.05, 1, 0], [-0.45, 0.89, 0], [-0.4, 0.92, 0.18], [-0.3, 0.95, 1]];
/** Hauteur du centre de la tête au-dessus de son os (m), comme CENTRE_TETE de pack.py. */
export const CENTRE_TETE = 0.11;

const f = (x: number) => x.toFixed(4);
/** T434 : une personne, une couleur de cheveux. Le relief de l'atlas sous une teinte est resserré autour de 1 : tel quel, un crâne aux tempes
 *  grises (h4) allait de 0,35 à 2,45 fois sa teinte, donc des plaques blondes ou blanches sur une tête grise. Pente, plancher, plafond. */
export const RELIEF_TEINTE = { pente: 0.55, bas: 0.6, haut: 1.15 } as const;
/** Le même texte pour les corps proches et les corps de foule : sans le plafond de T398, la même tête s'éclaircissait en changeant de niveau. */
export const TEINTE_CHEVEUX = `vec3 teinteCheveux( vec3 t, float lum, vec2 chev ) {
	return t * min( clamp( ${f(1 - RELIEF_TEINTE.pente)} + ${f(RELIEF_TEINTE.pente)} * pow( lum * chev.x, chev.y ), ${f(RELIEF_TEINTE.bas)}, ${f(RELIEF_TEINTE.haut)} ), 0.94 / max( max( t.r, t.g ), max( t.b, 0.05 ) ) ); }`;
/** Lecture de la matière en un point du repos. `gMeche` : hauteur (x), ton (y), ramenés à leur moyenne au loin par la réduction de la carte ;
 *  `gPente` : pente de la hauteur (m par m) dans la pose de repos. */
export const MECHES_GLSL = `uniform sampler2D uMeches; uniform vec4 uCoiffe; uniform vec3 uTeteC;
vec2 gMeche = vec2( 0.5 ); float gChev = 0.0; vec3 gPente = vec3( 0.0 );
void lireMeche( vec3 p, float px ) {
	vec3 d = p - uTeteC, a = normalize( d ), ab = abs( a ); vec4 t;
	if ( uCoiffe.z > 0.5 ) {
		// boucles : la face de cube la plus en face, chacune à un endroit de la carte (les raccords se perdent dans les boucles)
		bool fy = ab.y > ab.x && ab.y > ab.z, fx = ab.x > ab.z;
		vec2 q = fy ? d.xz + 0.031 : fx ? d.zy + vec2( 0.083, 0.057 ) : d.xy + vec2( 0.017, 0.101 );
		t = textureLod( uMeches, q / ${f(MECHES.boucles)}, max( 0.0, log2( px * ${f(MECHES.cote / MECHES.boucles)} ) - 0.4 ) );
		vec2 g = ( t.ba - 0.5 ) * ${f(MECHES.relief[0] * MECHES.cote / MECHES.boucles)}; gPente = fy ? vec3( g.x, 0.0, g.y ) : fx ? vec3( 0.0, g.y, g.x ) : vec3( g, 0.0 );
	} else {
		// mèches : elles partent de l'épi et suivent les méridiens de la tête
		vec3 e = vec3( uCoiffe.xy, 0.0 ), l = vec3( uCoiffe.y, - uCoiffe.x, 0.0 ); float h = dot( a, e ), s = sqrt( max( 1.0 - h * h, 0.0025 ) ), r = length( d );
		vec2 q = vec2( atan( a.z, dot( a, l ) ) * ${f(MECHES.tours / (2 * Math.PI))} + 0.12 * h, acos( clamp( h, -1.0, 1.0 ) ) * r / ${f(MECHES.long)} );
		t = textureLod( uMeches, q, max( 0.0, log2( px * ${f(MECHES.cote * MECHES.tours / (2 * Math.PI))} / ( s * r ) ) - 0.6 ) );
		gPente = cross( a, e ) / s * ( ( t.b - 0.5 ) * ${f(MECHES.relief[1] * MECHES.cote * MECHES.tours / (2 * Math.PI))} / ( s * r ) );
	}
	gMeche = t.rg;
}
// racine sombre, pointe claire et un peu plus chaude, ton de la mèche : moyenne 1 (la teinte de la personne reste celle de sa chevelure)
// clair : une chevelure blonde ou blanche a des creux moins sombres (la lumière y passe d'un cheveu à l'autre)
vec3 tonMeche( float clair ) {
	float h = gMeche.x; float k = h < 0.5 ? mix( ${f(MECHES.racine)}, 1.0, 2.0 * h ) : mix( 1.0, ${f(MECHES.pointe)}, 2.0 * h - 1.0 );
	k = mix( k, 0.58 + 0.42 * k, smoothstep( 0.12, 0.45, clair ) );
	return k * ( 1.0 + ${f(MECHES.ton)} * ( gMeche.y - 0.5 ) ) * mix( vec3( 1.0 ), vec3( 1.08, 1.0, 0.9 ), h );
}
// Reflet d'un cheveu : il s'étire en travers des mèches (l'anneau clair du crâne), un lobe étroit de la couleur du soleil et un large de celle
// des cheveux, décalés mèche par mèche ; et la lumière qui traverse les pointes quand le soleil est derrière la tête. T434 : le tout
// est borné par la clarté des cheveux ; sur des cheveux gris ou blancs il triplait presque la lumière diffuse (plaques paille, tempes brûlées).
vec3 refletMeche( vec3 L, vec3 N, vec3 V, float nl, vec3 teinte ) {
	vec3 H = normalize( L + V ), T = vBaseM - N * dot( vBaseM, N ); T = normalize( T + N * ( ( gMeche.y - 0.5 ) * 0.5 + ( gMeche.x - 0.5 ) * 0.25 ) );
	float c = dot( T, H ), s = saturate( 1.0 - c * c ), jour = smoothstep( -0.05, 0.35, nl ) * ( 0.35 + 0.65 * gMeche.x );
	float boucle = step( 0.5, uCoiffe.z ), bord = 1.0 - saturate( dot( N, V ) ), clair = dot( teinte, vec3( 0.2126, 0.7152, 0.0722 ) ), borne = 1.0 / ( 1.0 + ${f(MECHES.borne)} * clair * clair );
	return ( vec3( 0.030 ) * pow( s, 60.0 ) + ( teinte + 0.012 ) * ${f(MECHES.lobe)} * pow( s, 12.0 ) ) * borne * jour * ( 1.0 - 0.7 * boucle )
		+ ( teinte + 0.01 ) * 1.6 * borne * pow( saturate( - dot( V, L ) ), 3.0 ) * bord * bord * gMeche.x;
}
`;
