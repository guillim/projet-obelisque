// Toile de fond de la scène du concert (T92) : une affiche originale dessinée en triangles à couleurs de sommets, fusionnée
// avec la scène dans le matériau partagé vcMetal (classe MAT.ecran : mate, éclairée par la place et un peu par elle-même,
// davantage la nuit). Aucune texture, aucun appel de dessin, aucun texte, aucune marque : un soleil d'été dans les anneaux
// de sa lueur (pas de rayons : des bandes concentriques, de l'ambre au prune), l'obélisque en silhouette devant les toits,
// trois vagues. Composition décentrée : la chanteuse, au milieu, ne cache ni le soleil ni l'obélisque.
// Les aplats sont posés en couches écartées de `TOILE.pas` (14 mm). Calcul, non mesuré sur téléphone : avec un tampon de
// profondeur de 24 bits et un plan proche à 0,5 m, deux surfaces se confondent sous d² / (0,5 × 2²⁴) m d'écart, soit 11 mm
// à 305 m, le point de la place le plus éloigné de la scène (revue : un écart de 4 mm scintillait à 190 m, la formule donne 4,3).
// T127 — la toile bouge doucement dans le vent, tout dans le vertex shader de vcMetal (`ventDeToile`, plus bas) : ni appel de
// dessin, ni matériau, ni programme en plus. Les neuf couches sont découpées autrement les unes des autres : un déplacement
// calculé à chaque sommet les ferait se traverser (14 mm d'écart). La toile est donc recoupée sur une grille de facettes
// (`ONDE.nx` × `ONDE.ny` cases coupées en deux) : aucun triangle ne dépasse d'une facette, et le shader interpole dans la
// facette l'onde prise à ses trois nœuds. Le déplacement est alors la même fonction du point pour toutes les couches,
// linéaire dans chaque triangle : elles bougent d'un bloc, l'écart de 14 mm ne change pas, aucune fente ne s'ouvre.
import * as THREE from 'three';
import { MAT, vcMetal } from './ornements';
import { VENT } from './saison';
import { PORTIQUE } from '@shared/concert';

/** Dimensions de la toile (m) : largeur entre les tours du portique, hauteur au-dessus du plateau ; `pas` : écart entre deux couches. */
export const TOILE = { l: PORTIQUE.toile[0], h: PORTIQUE.toile[1], pas: 0.014 };
/**
 * Mouvement de la toile (T127). `nx` × `ny` : cases de la grille de facettes ; `ampl` : déplacement le plus grand (m), au
 * plus fort d'une rafale ; `calme` : part qui reste entre deux rafales ; `teinte` : part de clarté que l'onde retire au plus (les creux
 * s'assombrissent, rien ne devient plus clair que l'affiche de T92 ; vue de face, le gonflement ne se lit que par elle) ; `dos` : recul du molleton noir, qui bouge avec la
 * toile ; deux ondes qui courent vers l'est, le sens du vent des arbres (`k` en rad/m, `w` en rad/s, `p` leurs parts).
 * `rafale` : cadence et pente des rafales, les mêmes que celles de `ventBloc` (saison.ts), pour que la toile se gonfle quand
 * la rafale fait pencher les arbres voisins (un test compare les deux).
 */
export const ONDE = { nx: 8, ny: 5, ampl: 0.08, calme: 0.35, teinte: 0.16, dos: 0.07,
  k1: 0.52, w1: 1.4, p1: 0.6, k2: 0.97, k3: 0.6, w2: 2.15, p2: 0.4, rafale: [0.57, 0.05, 0.021] as const };
/** Repère de la toile pour le shader : x et hauteur de son coin bas gauche (repère du rendu), phase de la rafale à cet endroit. Posé par `toileDeFond`. */
export const TOILE_REPERE = { value: new THREE.Vector3() };
/** Force de la rafale à l'instant t (s), entre `ONDE.calme` et 1. */
export const rafaleToile = (t: number, phase: number): number => ONDE.calme + (1 - ONDE.calme) * (0.5 + 0.5 * Math.sin(t * ONDE.rafale[0] + phase));
/** Part de l'onde qu'un nœud (i, j) de la grille peut prendre : 1 au milieu, 0 sur les quatre bords (la toile est lacée aux tubes et aux tours). */
export const tenueNoeud = (i: number, j: number): number => { const a = i / ONDE.nx, b = j / ONDE.ny; return 16 * a * (1 - a) * b * (1 - b); };
/** Onde au nœud (i, j) de la grille à l'instant t, entre -1 et 1. */
export function ondeNoeud(i: number, j: number, t: number, phase = 0): number {
  const u = i / ONDE.nx * TOILE.l, v = j / ONDE.ny * TOILE.h;
  return tenueNoeud(i, j) * rafaleToile(t, phase) * (ONDE.p1 * Math.sin(ONDE.k1 * u - ONDE.w1 * t) + ONDE.p2 * Math.sin(ONDE.k2 * u + ONDE.k3 * v - ONDE.w2 * t));
}
/** Valeur au point (u, v) de la toile (m) d'une grandeur donnée aux nœuds : celle des trois nœuds de sa facette, interpolée. */
export function surFacette(u: number, v: number, noeud: (i: number, j: number) => number): number {
  const cx = u / TOILE.l * ONDE.nx, cy = v / TOILE.h * ONDE.ny;
  const i = Math.min(Math.max(Math.floor(cx), 0), ONDE.nx - 1), j = Math.min(Math.max(Math.floor(cy), 0), ONDE.ny - 1), fx = cx - i, fy = cy - j;
  // la diagonale de la case va de (1, 0) à (0, 1) : triangle du bas (coin (0, 0)) ou du haut (coin (1, 1))
  const bas = fx + fy <= 1, qx = bas ? fx : 1 - fy, qy = bas ? fy : 1 - fx, c = bas ? 0 : 1;
  return (1 - qx - qy) * noeud(i + c, j + c) + qx * noeud(i + 1, j) + qy * noeud(i, j + 1);
}
/** Onde au point (u, v) de la toile à l'instant t ; jumeau du shader, pour les tests. Déplacement vers le public : × `ONDE.ampl`. */
export const ondeToile = (u: number, v: number, t: number, phase = 0): number => surFacette(u, v, (i, j) => ondeNoeud(i, j, t, phase));
const gl = (v: number) => v.toFixed(5);
/** Le bloc GLSL du mouvement, à poser après `#include <begin_vertex>` ; ne touche que les sommets de classe `MAT.toile`. */
export function glslToile(): string {
  const O = ONDE;
  return `
	if ( vColor.a > ${gl(MAT.toile - 0.5)} ) {
	  vec2 tc = ( position.xy - uToile.xy ) * vec2( ${gl(O.nx / TOILE.l)}, ${gl(O.ny / TOILE.h)} );
	  vec2 ti = clamp( floor( tc ), vec2( 0.0 ), vec2( ${gl(O.nx - 1)}, ${gl(O.ny - 1)} ) ), tf = tc - ti;
	  float tb = step( tf.x + tf.y, 1.0 );
	  vec2 tq = mix( 1.0 - tf.yx, tf, tb );
	  float to = ( ${gl(O.calme)} + ${gl((1 - O.calme) / 2)} * ( 1.0 + sin( uVent * ${gl(O.rafale[0])} + uToile.z ) ) )
	    * ( ( 1.0 - tq.x - tq.y ) * ondeToile( ti + 1.0 - tb ) + tq.x * ondeToile( ti + vec2( 1.0, 0.0 ) ) + tq.y * ondeToile( ti + vec2( 0.0, 1.0 ) ) );
	  transformed.z -= ${gl(O.ampl)} * to;
	  vColor.rgb *= 1.0 - ${gl(O.teinte / 2)} * ( 1.0 - to );
	}`;
}
/** Déclarations GLSL du mouvement : l'horloge du vent, le repère de la toile, l'onde à un nœud de la grille. */
export function glslToilePars(): string {
  const O = ONDE;
  return `
uniform float uVent;
uniform vec3 uToile;
float ondeToile( vec2 n ) {
	vec2 a = n * vec2( ${gl(1 / O.nx)}, ${gl(1 / O.ny)} ), m = a * vec2( ${gl(TOILE.l)}, ${gl(TOILE.h)} );
	return 16.0 * a.x * ( 1.0 - a.x ) * a.y * ( 1.0 - a.y )
	  * ( ${gl(O.p1)} * sin( ${gl(O.k1)} * m.x - ${gl(O.w1)} * uVent ) + ${gl(O.p2)} * sin( ${gl(O.k2)} * m.x + ${gl(O.k3)} * m.y - ${gl(O.w2)} * uVent ) );
}`;
}
// Le crochet de vcMetal est enveloppé une fois, au chargement de ce module (avant toute compilation) : même programme, même
// clé ; les autres sommets du matériau (réverbères, grilles, scène) ne paient qu'une comparaison.
{ const avant = vcMetal.onBeforeCompile;
  vcMetal.onBeforeCompile = (sh, r) => {
    avant.call(vcMetal, sh, r);
    sh.uniforms.uVent = VENT; sh.uniforms.uToile = TOILE_REPERE;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>' + glslToilePars())
      .replace('#include <begin_vertex>', '#include <begin_vertex>' + glslToile());
  }; }

type Pt = [u: number, v: number];
type Teinte = [number, number, number];

const lin = (hex: number): Teinte => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
const entre = (a: Teinte, b: Teinte, t: number): Teinte => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
/**
 * Géométrie de la toile, face vers +y de la simulation (le public) : (u, v) de la toile va en (x0 + u, z0 + v), la couche k
 * à y + k × `TOILE.pas`, puis le dos en molleton à y − `ONDE.dos`, tourné vers l'arrière. Couleurs RGBA de vcMetal
 * (A = MAT.toile), prête pour `mparts` (couleur < 0). Pose aussi le repère du mouvement (`TOILE_REPERE`).
 */
export function toileDeFond(x0: number, y: number, z0: number): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = [], { l: L, h: H, pas: PAS } = TOILE;
  let couche = 0;
  // Triangle de la couche courante, recoupé sur la grille de facettes (T127) ; l'ordre des sommets est remis pour que la face
  // regarde le public (normale -z du rendu), ou le fond de scène pour le dos (`face` = -1).
  type Som = [u: number, v: number, t: Teinte];
  let face = 1, recul = 0;
  const pousse = (a: Som, b: Som, c: Som) => {
    const aire = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    if (Math.abs(aire) < 1e-7) return;
    const z = -(y + couche * PAS - recul);
    for (const p of aire * face > 0 ? [a, c, b] : [a, b, c]) { pos.push(x0 + p[0], z0 + p[1], z); col.push(p[2][0], p[2][1], p[2][2], MAT.toile); }
  };
  // garde la part du polygone où s >= 0 (s linéaire en u, v) ; les couleurs suivent la coupe
  const coupe = (pts: Som[], s: (p: Som) => number): Som[] => {
    const out: Som[] = [];
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], q = pts[(i + 1) % pts.length], sp = s(p), sq = s(q);
      if (sp >= -1e-9) out.push(p);
      if ((sp < -1e-9 && sq > 1e-9) || (sp > 1e-9 && sq < -1e-9)) { const k = sp / (sp - sq); out.push([p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, entre(p[2], q[2], k)]); }
    }
    return out;
  };
  const cu = L / ONDE.nx, cv = H / ONDE.ny;
  const tri = (a: Pt, b: Pt, c: Pt, ca: Teinte, cb: Teinte, cc: Teinte) => {
    const T: Som[] = [[a[0], a[1], ca], [b[0], b[1], cb], [c[0], c[1], cc]];
    const borne = (v: number, n: number) => Math.min(Math.max(v, 0), n - 1);
    const i0 = borne(Math.floor(Math.min(a[0], b[0], c[0]) / cu), ONDE.nx), i1 = borne(Math.floor(Math.max(a[0], b[0], c[0]) / cu), ONDE.nx);
    const j0 = borne(Math.floor(Math.min(a[1], b[1], c[1]) / cv), ONDE.ny), j1 = borne(Math.floor(Math.max(a[1], b[1], c[1]) / cv), ONDE.ny);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) for (const bas of [1, -1]) {
      // les deux facettes de la case, de part et d'autre de la diagonale (1, 0) – (0, 1), comme dans le shader
      const fx = (p: Som) => p[0] / cu - i, fy = (p: Som) => p[1] / cv - j;
      let pts = coupe(T, p => bas * (1 - fx(p) - fy(p)));
      pts = coupe(pts, p => bas > 0 ? fx(p) : 1 - fx(p)); pts = coupe(pts, p => bas > 0 ? fy(p) : 1 - fy(p));
      for (let k = 1; k + 1 < pts.length; k++) pousse(pts[0], pts[k], pts[k + 1]);
    }
  };
  const quad = (a: Pt, b: Pt, c: Pt, d: Pt, ca: Teinte, cb: Teinte, cc: Teinte, cd: Teinte) => { tri(a, b, c, ca, cb, cc); tri(a, c, d, ca, cc, cd); };
  const poly = (pts: Pt[], t: Teinte) => { for (let i = 1; i < pts.length - 1; i++) tri(pts[0], pts[i], pts[i + 1], t, t, t); };
  const rect = (u0: number, v0: number, u1: number, v1: number, t: Teinte) => poly([[u0, v0], [u1, v0], [u1, v1], [u0, v1]], t);

  // --- Couche 0 : la lueur du soleil en bandes concentriques, de l'ambre près du disque au prune dans les coins ; chaque bande
  // s'assombrit un peu vers son bord extérieur. Pas de rayons (revue : seize rayons autour d'un disque rappelaient un pavillon de guerre). ---
  const C: Pt = [5.75, 3.0], TRANCHES = 64;
  const BANDES: [r: number, t: Teinte][] = [[0, lin(0xf0b260)], [2.15, lin(0xe58a58)], [3.05, lin(0xcc5f6a)], [4.0, lin(0xa24a78)], [5.0, lin(0x7a4182)], [99, lin(0x5f3676)]];
  // distance du centre au bord de la toile dans la direction a
  const bord = (a: number) => { const dx = Math.cos(a), dy = Math.sin(a);
    return Math.min(dx > 1e-9 ? (L - C[0]) / dx : dx < -1e-9 ? -C[0] / dx : Infinity, dy > 1e-9 ? (H - C[1]) / dy : dy < -1e-9 ? -C[1] / dy : Infinity); };
  const coins = [[0, 0], [L, 0], [L, H], [0, H]].map(([u, v]) => (Math.atan2(v - C[1], u - C[0]) + 2 * Math.PI) % (2 * Math.PI));
  const pasA = 2 * Math.PI / TRANCHES, pt = (a: number, r: number): Pt => [C[0] + Math.cos(a) * r, C[1] + Math.sin(a) * r];
  for (let k = 0; k < TRANCHES; k++) {
    const a0 = k * pasA, a1 = a0 + pasA;
    // les coins de la toile coupent la tranche qui les contient : le bord reste droit
    const coupes = [a0, ...coins.filter(c => c > a0 + 1e-6 && c < a1 - 1e-6).sort((p, q) => p - q), a1];
    for (let j = 0; j + 1 < coupes.length; j++) {
      const b0 = coupes[j], b1 = coupes[j + 1], d0 = bord(b0), d1 = bord(b1);
      for (let n = 0; n + 1 < BANDES.length; n++) {
        const [ri, t] = BANDES[n], re = BANDES[n + 1][0], te = entre(t, BANDES[n + 1][1], 0.3);
        quad(pt(b0, Math.min(ri, d0)), pt(b0, Math.min(re, d0)), pt(b1, Math.min(re, d1)), pt(b1, Math.min(ri, d1)), t, te, te, t);
      }
    }
  }
  // --- Couches 1 et 2 : halo en anneau puis disque du soleil (or pâle au cœur) ---
  const SEG = 40, cercle = (r: number, i: number): Pt => [C[0] + Math.cos(i / SEG * 2 * Math.PI) * r, C[1] + Math.sin(i / SEG * 2 * Math.PI) * r];
  couche = 1;
  { const t = lin(0xf3c27a); for (let i = 0; i < SEG; i++) quad(cercle(1.62, i), cercle(1.84, i), cercle(1.84, i + 1), cercle(1.62, i + 1), t, t, t, t); }
  couche = 2;
  { const coeur = lin(0xf6dc9c), rive = lin(0xf0b858); for (let i = 0; i < SEG; i++) tri(C, cercle(1.3, i), cercle(1.3, i + 1), coeur, rive, rive); }
  // --- Couche 3 : toits de Paris en silhouette (combles, cheminées), d'un bord à l'autre ---
  couche = 3;
  { const toit = lin(0x4a2c62), HZ = 1.2; let u = 0, g = 7;
    const alea = () => { g = (g * 16807) % 2147483647; return g / 2147483647; };
    while (u < L) {
      const w = Math.min(0.55 + alea() * 0.75, L - u), h = HZ + 0.22 + alea() * 0.5, pan = Math.min(0.12, w / 4);
      poly([[u, 0], [u + w, 0], [u + w, h - 0.16], [u + w - pan, h], [u + pan, h], [u, h - 0.16]], toit);
      if (w > 0.7) { const cu = u + pan + alea() * (w - 2 * pan - 0.14); rect(cu, h, cu + 0.12, h + 0.2, toit); }
      u += w;
    } }
  // --- Couche 4 : l'obélisque sur son piédestal, face au soleil plus claire, pyramidion doré ---
  couche = 4;
  { const ux = 2.35, bas = 1.05, haut = 4.55, nuitF = lin(0x1b2148), jourF = lin(0x2e3a6e), or = lin(0xe9bd5a), orS = lin(0xb98a3a);
    rect(ux - 0.48, 0, ux + 0.48, 0.45, nuitF); rect(ux - 0.4, 0.45, ux, bas - 0.08, nuitF); rect(ux - 0.44, bas - 0.08, ux + 0.44, bas, nuitF);
    rect(ux, 0.45, ux + 0.4, bas - 0.08, jourF);
    poly([[ux - 0.27, bas], [ux, bas], [ux, haut], [ux - 0.19, haut]], nuitF);
    poly([[ux, bas], [ux + 0.27, bas], [ux + 0.19, haut], [ux, haut]], jourF);
    poly([[ux - 0.19, haut], [ux, haut], [ux, haut + 0.34]], orS);
    poly([[ux, haut], [ux + 0.19, haut], [ux, haut + 0.34]], or); }
  // --- Couches 5 à 7 : trois vagues (la Seine, ou le son), de la plus lointaine à la plus proche ---
  const vague = (niveau: number, ampl: number, onde: number, phase: number, haut: Teinte, bas: Teinte) => {
    const N = 54, cr = (u: number) => niveau + ampl * Math.sin(u / onde * 2 * Math.PI + phase) + ampl * 0.35 * Math.sin(u / onde * 5.1 + phase * 2.3);
    for (let i = 0; i < N; i++) { const u0 = i / N * L, u1 = (i + 1) / N * L; quad([u0, 0], [u1, 0], [u1, cr(u1)], [u0, cr(u0)], bas, bas, haut, haut); }
  };
  couche = 5; vague(1.02, 0.13, 3.4, 0.6, lin(0x2a9a98), lin(0x1f7c84));
  couche = 6; vague(0.68, 0.11, 2.7, 2.4, lin(0xecdcb6), lin(0xd9c394));
  couche = 7; vague(0.5, 0.12, 2.9, 2.9, lin(0x23346c), lin(0x18224c));
  // --- Couche 8 : ourlet sombre de la bâche ---
  couche = 8;
  { const o = lin(0x15182c), e = 0.07; rect(0, 0, L, e, o); rect(0, H - e, L, H, o); rect(0, e, e, H - e, o); rect(L - e, e, L, H - e, o); }
  // --- Dos (T127) : le molleton noir, `ONDE.dos` derrière l'affiche, tourné vers le fond de scène ; sur les mêmes facettes,
  // il bouge avec elle ---
  const devant = pos.length / 3;
  couche = 0; face = -1; recul = ONDE.dos;
  rect(0, 0, L, H, lin(0x1d1f2a));
  TOILE_REPERE.value.set(x0, z0, -(x0 + L / 2) * ONDE.rafale[1] - y * ONDE.rafale[2]);

  const g = new THREE.BufferGeometry(), n = pos.length / 3, nor = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) nor[i * 3 + 2] = i < devant ? -1 : 1;
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(col), 4));
  return g;
}
