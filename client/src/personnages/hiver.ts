// T393 (B639) : la tenue d'hiver du monde de Noël. Aucun maillage de vêtement en plus : dans la pose de repos, la peau des bras devient la
// manche du haut, celle des jambes un collant ou un pantalon, celle des mains un gant, le cou un col ; au-dessus du front, cheveux et
// peau deviennent un bonnet pour les trois quarts des gens. Le même texte GLSL sert aux corps proches (proches.ts) et aux corps de foule
// (materiaux.ts), par pixel et par sommet, sous une condition uniforme : rien n'est compilé au changement de monde, rien n'est calculé le
// jour. De près, le bonnet et l'écharpe en volume de l'équipement (jeu/noel.ts) se posent par-dessus, de la même laine.
// La laine d'une personne vient de son code de motif (motifs.ts), donc de la même graine à tous les niveaux de détail.
import * as THREE from 'three';
import { MOTIF_JOUEUR, melange } from './motifs';

/** Laines des bonnets, écharpes, cols et gants (0xrrggbb). */
export const LAINES = [0xb01e2a, 0x1f5f4a, 0x23407a, 0xe4e6ea, 0x2f7f8c, 0x6a2a5c, 0x2a2d36, 0x7f93b8] as const;
/** Part des gens en bonnet ; hauteur sous l'épaule où finissent les bras et commencent les jambes ;
 *  col au-dessus de l'épaule ; bottines ; un collant est plus sombre que le vêtement du bas. */
export const HIVER = { bonnets: 0.75, revers: 0.046, jambe: -0.5, col: 0.085, botte: 0.1, collant: 0.6, gant: 0.035 } as const;
export const HIVER_U = { uHiver: { value: 0 } };

/** Tirage (0 à 1) d'une personne dans la partie décimale de son code de motif. */
const tirage = (code: number): number => { const c = Math.fround(code); return c - Math.floor(c); };
export const laineDe = (code: number): number => LAINES[Math.min(LAINES.length - 1, Math.floor(tirage(code) * LAINES.length * 1.02))];
export const enBonnet = (code: number): boolean => { const u = tirage(code) * 37; return u - Math.floor(u) < HIVER.bonnets; };
/** T437 : code d'un joueur : le motif du joueur, et dans la partie décimale une laine tirée de sa couleur et de son profil, que chaque téléphone
 *  connaît déjà : le même bonnet sur tous les écrans, sans message de plus. Un joueur en porte toujours un. */
export function codeJoueur(couleur: number, profil: number): number {
  for (let g = melange(Math.imul(couleur + 1, 0x9e3779b1) ^ profil); ; g++) { const c = MOTIF_JOUEUR + (g % 997) / 997 * 0.98; if (enBonnet(c)) return c; }
}
/** T437 : le volume du bonnet dans la pose de repos, un superellipsoïde (exposant POT) posé sur un plan incliné : bas sur le front, sur le haut
 *  des oreilles, plus bas sur la nuque. Tous les modèles du paquet ont le même crâne autour des yeux (mesuré : front à +1,8 cm, arrière à −18 cm,
 *  8,2 cm de demi-largeur, sommet à +11 cm) ; seul change le volume de cheveux qu'il faut loger. Mètres, depuis le milieu des yeux. */
export const BONNET = { recul: 0.083, bord: 0.012, pente: 0.33, r: [0.105, 0.122, 0.089], pot: 2.5, serre: 0.985 } as const;
/** Milieu des yeux au repos [y, x] (m), par rang de modèle : ce que tools/humans/yeux.py mesure sur le paquet. */
const YEUX = [[1.6861, 0.1144], [1.6126, 0.0459], [1.6856, 0.1149], [1.6863, 0.1156], [1.6126, 0.0458], [1.6861, 0.1157], [1.6861, 0.116], [1.6113, 0.0449]];
/** Cheveux logés sous le bonnet (m), par rang de modèle : ras, chignon, carré, boucles et afros tassées. */
const VOLUMES = [0, 0.005, 0, 0.02, 0.009, 0.004, 0.009, 0.022];
export interface FormeBonnet { cx: number; y: number; rx: number; ry: number; rz: number }
export function formeTete(rang: number): FormeBonnet {
  const [y, x] = YEUX[Math.max(0, rang)] ?? YEUX[0], v = VOLUMES[Math.max(0, rang)] ?? 0;
  return { cx: x - BONNET.recul - v * 0.5, y: y + BONNET.bord, rx: BONNET.r[0] + v * 0.7, ry: BONNET.r[1] + v, rz: BONNET.r[2] + v };
}
/** Uniformes du bonnet d'un modèle, les mêmes pour ses deux matériaux. */
export function uniformesBonnet(rang: number): Record<string, THREE.IUniform> {
  const t = formeTete(rang); return { uBonA: { value: new THREE.Vector3(t.cx, t.y, BONNET.pente) }, uBonR: { value: new THREE.Vector3(t.rx, t.ry, t.rz) } };
}

const f = (x: number) => x.toFixed(3), lin = new THREE.Color();
export const HIVER_GLSL = `uniform float uHiver; uniform vec3 uBonA; uniform vec3 uBonR;
const vec3 LAINES[ ${LAINES.length} ] = vec3[ ${LAINES.length} ]( ${LAINES.map(h => { lin.setHex(h); return `vec3( ${[lin.r, lin.g, lin.b].map(x => x.toFixed(4)).join(', ')} )`; }).join(', ')} );
// Hauteur au-dessus du bord du bonnet (m), et part couverte par lui (0 pour qui n'en porte pas).
float bordB( vec3 p ) { return p.y - uBonA.y - uBonA.z * ( p.x - uBonA.x ); }
float porteB( float code ) { return step( fract( fract( code ) * 37.0 ), ${f(HIVER.bonnets)} ); }
float sousBonnet( vec3 p, float code, float px ) { return porteB( code ) * smoothstep( - px, px, bordB( p ) ); }
// c : couleur sans l'hiver ; p : repos ; corps : (z de la couture, y de l'épaule) ; bras : épaule → poignet ; H, B : teintes du haut (motif
// compris) et du bas ; pli : relief de la peau ; vetu (haut ou bas), peau : masques. La peau couverte sort de son masque.
// Le masque de peau des atlas s'arrête par plaques aux genoux, aux tibias, au cou-de-pied et sur des mains : au-delà du poignet et sous la
// taille, ce qui n'est pas un vêtement est du corps ; au ras du sol, seulement ce qui a la teinte d'une peau (une chaussure garde la sienne).
vec3 hiver( vec3 c, vec3 p, float code, vec2 corps, float bras, float px, vec3 H, vec3 B, float pli, float vetu, inout float peau ) {
	float az = abs( p.z ), dy = p.y - corps.y, u = fract( code ), t = ( az - corps.x - dy ) * 0.7071;
	vec3 laine = LAINES[ min( ${LAINES.length - 1}, int( u * ${f(LAINES.length * 1.02)} ) ) ];
	float brasM = step( corps.x, az ) * step( -0.14, az - corps.x + dy ), bas = 1.0 - brasM;
	vec3 tissu = mix( H, laine, max( brasM * smoothstep( bras - ${f(HIVER.gant)} - px, bras - ${f(HIVER.gant)} + px, t ), bas * step( 0.0, dy ) ) );
	tissu = mix( tissu, B.r < 0.0 ? vec3( 0.03, 0.034, 0.045 ) : B * ${f(HIVER.collant)}, bas * step( dy, ${f(HIVER.jambe)} ) );
	tissu = mix( tissu, vec3( 0.03, 0.024, 0.022 ), bas * step( p.y, ${f(HIVER.botte)} ) );
	float nue = max( brasM * step( bras - 0.1, t ), bas * step( dy, ${f(HIVER.jambe)} ) * mix( 1.0, step( 1.25 * c.b, c.r ) * step( 0.06, c.r ), step( p.y, ${f(HIVER.botte)} ) ) );
	float couvre = max( peau, nue * ( 1.0 - vetu ) ) * ( 1.0 - bas * smoothstep( ${f(HIVER.col)} - px, ${f(HIVER.col)} + px, dy ) );
	c = mix( c, min( clamp( pli, 0.7, 1.2 ) * tissu, vec3( 0.94 ) ), couvre ); peau *= 1.0 - couvre;
	float yb = bordB( p ), bonnet = sousBonnet( p, code, px );
	c = mix( c, laine * ( 1.0 - 0.12 * smoothstep( ${f(HIVER.revers)} - px, ${f(HIVER.revers)} + px, yb ) - 0.3 * ( 1.0 - smoothstep( 0.003, 0.003 + px, abs( yb - ${f(HIVER.revers)} ) ) ) ), bonnet ); peau *= 1.0 - bonnet;
	return c;
}
`;
/** T437, nuanceur de sommets : sous le bonnet, tout ce qui est au-dessus de son bord (crâne, chignon, afro) se range sur son volume ; juste
 *  dessous, ce qui dépasse s'en rapproche, donc les cheveux sortent de la laine au lieu de la traverser. Au loin, ce volume peint est le bonnet. */
export const TASSER_GLSL = `void tasser( inout vec3 p, inout vec3 n, float code ) {
	float h = bordB( p ); if ( h < -0.035 || porteB( code ) < 0.5 ) return;
	vec3 q = vec3( p.x - uBonA.x, max( h, 0.0 ), p.z ) / uBonR; float r = pow( dot( q.xz, q.xz ), ${f(BONNET.pot / 4 - 0.5)} ), rho = pow( pow( q.y, ${f(BONNET.pot)} ) + r * dot( q.xz, q.xz ), ${f(1 / BONNET.pot)} );
	float e = mix( 1.0, ${f(BONNET.serre)} / max( rho, 0.2 ), rho > ${f(BONNET.serre)} ? smoothstep( -0.035, 0.0, h ) : smoothstep( 0.0, 0.02, h ) );
	vec3 g = vec3( r * q.x, pow( q.y, ${f(BONNET.pot - 1)} ), r * q.z ) / uBonR; g.x -= uBonA.z * g.y;
	n = mix( n, normalize( g + vec3( 0.0, 1e-4, 0.0 ) ) * length( n ), smoothstep( 0.0, 0.01, h ) );
	p.xz = vec2( uBonA.x, 0.0 ) + ( p.xz - vec2( uBonA.x, 0.0 ) ) * e; p.y = uBonA.y + uBonA.z * ( p.x - uBonA.x ) + ( h > 0.0 ? h * e : h );
}
`;
