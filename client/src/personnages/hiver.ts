// T393 (B639) : la tenue d'hiver du monde de Noël. Aucun maillage de vêtement en plus : dans la pose de repos, la peau des bras devient la
// manche du haut, celle des jambes un collant ou un pantalon, celle des mains un gant, le cou un col ; au-dessus du front, cheveux et
// peau deviennent un bonnet pour les trois quarts des gens. Le même texte GLSL sert aux corps proches (proches.ts) et aux corps de foule
// (materiaux.ts), par pixel et par sommet, sous une condition uniforme : rien n'est compilé au changement de monde, rien n'est calculé le
// jour. De près, le bonnet et l'écharpe en volume de l'équipement (jeu/noel.ts) se posent par-dessus, de la même laine.
// La laine d'une personne vient de son code de motif (motifs.ts), donc de la même graine à tous les niveaux de détail.
import * as THREE from 'three';

/** Laines des bonnets, écharpes, cols et gants (0xrrggbb). */
export const LAINES = [0xb01e2a, 0x1f5f4a, 0x23407a, 0xe4e6ea, 0x2f7f8c, 0x6a2a5c, 0x2a2d36, 0x7f93b8] as const;
/** Part des gens en bonnet ; sommet du crâne → bord du bonnet (m) ; hauteur sous l'épaule où finissent les bras et commencent les jambes ;
 *  col au-dessus de l'épaule ; bottines ; un collant est plus sombre que le vêtement du bas. */
export const HIVER = { bonnets: 0.75, bord: 0.1, nuque: 0.05, jambe: -0.5, col: 0.085, botte: 0.1, collant: 0.6, gant: 0.035 } as const;
export const HIVER_U = { uHiver: { value: 0 } };

/** Tirage (0 à 1) d'une personne dans la partie décimale de son code de motif. */
const tirage = (code: number): number => { const c = Math.fround(code); return c - Math.floor(c); };
export const laineDe = (code: number): number => LAINES[Math.min(LAINES.length - 1, Math.floor(tirage(code) * LAINES.length * 1.02))];
export const enBonnet = (code: number): boolean => { const u = tirage(code) * 37; return u - Math.floor(u) < HIVER.bonnets; };
/** Hauteur du bord du bonnet par rang de modèle dans la pose de repos : l'uniforme uBord, partagé par ses deux matériaux. */
const BORDS = new Map<number, { value: number }>();
export const bordBonnet = (rang: number): { value: number } => { let b = BORDS.get(rang); if (!b) BORDS.set(rang, b = { value: 1.62 }); return b; };

const f = (x: number) => x.toFixed(3), lin = new THREE.Color();
export const HIVER_GLSL = `uniform float uHiver; uniform float uBord;
const vec3 LAINES[ ${LAINES.length} ] = vec3[ ${LAINES.length} ]( ${LAINES.map(h => { lin.setHex(h); return `vec3( ${[lin.r, lin.g, lin.b].map(x => x.toFixed(4)).join(', ')} )`; }).join(', ')} );
// Hauteur au-dessus du bord du bonnet (m), et part couverte par lui (0 pour qui n'en porte pas ; un joueur, code 7, jamais).
float bordB( vec3 p ) { return p.y - uBord + ( p.x < 0.0 ? ${f(HIVER.nuque)} : 0.0 ); }
float sousBonnet( vec3 p, float code, float px ) { return ( 1.0 - step( 7.0, code ) ) * step( fract( fract( code ) * 37.0 ), ${f(HIVER.bonnets)} ) * smoothstep( - px, px, bordB( p ) ); }
// c : couleur sans l'hiver ; p : repos ; corps : (z de la couture, y de l'épaule) ; bras : épaule → poignet ; H, B : teintes du haut (motif
// compris) et du bas ; pli : relief de la peau ; poil : relief des cheveux ; cheveux, vetu (haut ou bas), peau : masques. La peau couverte sort de son masque.
// Le masque de peau des atlas s'arrête par plaques aux genoux, aux tibias, au cou-de-pied et sur des mains : au-delà du poignet et sous la
// taille, ce qui n'est pas un vêtement est du corps ; au ras du sol, seulement ce qui a la teinte d'une peau (une chaussure garde la sienne).
vec3 hiver( vec3 c, vec3 p, float code, vec2 corps, float bras, float px, vec3 H, vec3 B, float pli, float poil, float cheveux, float vetu, inout float peau ) {
	float az = abs( p.z ), dy = p.y - corps.y, u = fract( code ), t = ( az - corps.x - dy ) * 0.7071;
	vec3 laine = LAINES[ min( ${LAINES.length - 1}, int( u * ${f(LAINES.length * 1.02)} ) ) ];
	float brasM = step( corps.x, az ) * step( -0.14, az - corps.x + dy ), bas = 1.0 - brasM;
	vec3 tissu = mix( H, laine, max( brasM * smoothstep( bras - ${f(HIVER.gant)} - px, bras - ${f(HIVER.gant)} + px, t ), bas * step( 0.0, dy ) ) );
	tissu = mix( tissu, B.r < 0.0 ? vec3( 0.03, 0.034, 0.045 ) : B * ${f(HIVER.collant)}, bas * step( dy, ${f(HIVER.jambe)} ) );
	tissu = mix( tissu, vec3( 0.03, 0.024, 0.022 ), bas * step( p.y, ${f(HIVER.botte)} ) );
	float nue = max( brasM * step( bras - 0.1, t ), bas * step( dy, ${f(HIVER.jambe)} ) * mix( 1.0, step( 1.25 * c.b, c.r ) * step( 0.06, c.r ), step( p.y, ${f(HIVER.botte)} ) ) );
	float couvre = max( peau, nue * ( 1.0 - vetu ) ) * ( 1.0 - bas * smoothstep( ${f(HIVER.col)} - px, ${f(HIVER.col)} + px, dy ) );
	c = mix( c, min( clamp( pli, 0.7, 1.2 ) * tissu, vec3( 0.94 ) ), couvre ); peau *= 1.0 - couvre;
	float yb = bordB( p ), bonnet = max( cheveux, peau ) * sousBonnet( p, code, px );
	c = mix( c, laine * clamp( poil, 0.75, 1.15 ) * ( 0.8 + 0.2 * smoothstep( 0.03, 0.035, yb ) ), bonnet ); peau *= 1.0 - bonnet;
	return c;
}
`;
