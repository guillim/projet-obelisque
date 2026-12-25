// T210, T230 — chevaux cabrés des bords de la place, sculptés.
// Les quatre groupes (chevaux de Marly à la tête de l'avenue, chevaux ailés à la grille du jardin) sont modelés par le code,
// de mémoire d'après les originaux du XVIIIe siècle (domaine public), dans le champ de distance de `sculpture.ts`. Seule la
// silhouette compte : à 60 m sur un téléphone, un groupe fait une cinquantaine de pixels de haut.
// T230 : vus de la place, donc de face, les groupes de T210 étaient une masse de pierre cabrée. Trois choses changent.
//  - La pose : le cheval est posé de biais sur son piédestal (`LACET`, l'avant vers l'extérieur de la paire), si bien que de
//    la place on le voit de trois quarts, presque de profil : ventre, jambes et queue se détachent sur le ciel ; l'encolure est
//    longue et arquée, la tête longue et ramenée, tournée vers l'intérieur (`TETE`) ; la queue en panache s'écarte de la croupe.
//  - La finesse : tête, encolure, crins, bas des membres et bras sont maillés à `FIN`, le reste à `MAILLE` (deux maillages du
//    même champ, `Sculpt.mesh(…, zone)`), au lieu d'une maille de 20 cm partout où oreilles et canons disparaissaient.
//  - Les pendants : les deux groupes d'une paire sont le miroir l'un de l'autre (`miroir` retourne la géométrie ; une
//    instance ne peut pas l'être sans retourner ses faces), dans un seul maillage par paire (`paire`).
// Au loin (`LOIN_D`), un niveau de quelques centaines de triangles tiré du même champ (`LOIN`).
// Repère d'une figure : z vers la place (grand axe du piédestal), y vers le haut depuis le dessus du piédestal, x en travers,
// +x vers l'extérieur de la paire pour le groupe de référence. Le cheval est décrit dans son propre repère (z vers son avant)
// puis tourné de `LACET` par `corps`.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Sculpt } from '../sculpture';
import { cadre, moulure } from './volumes';

type V = [number, number, number];
/** Dessus du piédestal (m) ; mailles du champ (m, avant l'échelle) : masses, pièces fines, niveau lointain et son gonflement
 *  (les membres plus minces que la maille y tiendraient en perles) ; échelle du groupe une fois maillé : plus grand que
 *  nature, comme la figure d'avant T210 (5 m), pour se lire de la place. */
export const SOCLE = 5.85, MAILLE = 0.22, FIN = 0.13, LOIN = 0.42, GONFLE = 0.05, ECHELLE = 1.25;
/** Lacet du cheval sur son piédestal (rad, l'avant vers +x) autour de la verticale passant par `PIVOT` (z) ; angle dont la
 *  tête revient vers l'intérieur, autour de la verticale du haut de l'encolure. */
export const LACET = 35 * Math.PI / 180, PIVOT = -0.2, TETE = 20 * Math.PI / 180;
/** Triangles d'un groupe de T210, piédestal compris (Marly, jardin) : la mesure du budget de T230. */
export const T210_TRIANGLES = { marly: 2086, aile: 2352 } as const;
/** Distance (m, du joueur au milieu de la paire) où le niveau lointain prend le relais, et marge de part et d'autre. T397 : 200 m au lieu
 *  de 120 ; à cette maille les jambes se perdent et le cheval flotte au-dessus de son socle, ce qui se voyait depuis l'autre moitié de la place (B754). */
export const LOIN_D = 200, LOIN_MARGE = 3;
/** Pierre des groupes (marbre clair) et de leur rocher, piédestal et sa tablette (teintes de toujours). */
export const TEINTES = { marbre: 0xe6e3da, roche: 0xd4d1c8, piedestal: 0xcccbc4, tablette: 0xc6c4ba } as const;

/** Du repère du cheval à celui du groupe. */
export function corps(v: V): V { const c = Math.cos(LACET), s = Math.sin(LACET), z = v[2] - PIVOT; return [v[0] * c + z * s, v[1], -v[0] * s + z * c + PIVOT]; }
/** Haut de l'encolure, autour duquel la tête tourne. */
const COU: V = [0, 3.86, 0.8];
/** Point de la tête, dans le repère du cheval, une fois la tête tournée vers l'intérieur (−x). */
function tete(v: V): V { const c = Math.cos(TETE), s = Math.sin(TETE), x = v[0] - COU[0], z = v[2] - COU[2]; return [COU[0] + x * c - z * s, v[1], COU[2] + x * s + z * c]; }
/** Repères de la silhouette dans le repère du cheval (avant `corps`), lus par le test : croupe, garrot, nuque, bout du nez
 *  (tête tournée), genou et sabot de l'antérieur haut, jarret et sabot postérieurs, panache et bout de la queue. */
export const REPERES = { croupe: [0, 1.9, -0.62] as V, garrot: [0, 2.98, 0.26] as V, nuque: tete([0, 4.06, 1.1]), nez: tete([0, 3.2, 1.6]),
  genou: [0.29, 2.92, 1.26] as V, sabotAvant: [0.29, 2.14, 1.16] as V, jarret: [0.31, 0.84, -0.9] as V, sabotArriere: [0.31, 0.12, -0.62] as V,
  panache: [-0.14, 2.3, -1.78] as V, queue: [-0.2, 0.9, -1.82] as V };
/** Repères des figures humaines et des ailes : tête du palefrenier dans le repère du groupe ; pointe d'une aile et tête du
 *  cavalier dans celui du cheval. */
export const FIGURES = { palefrenier: [1.1, 2.1, 2.12] as V, aile: [1.04, 3.9, -0.66] as V, cavalier: [-0.14, 3.86, -0.54] as V };

/** Le cheval cabré, commun aux deux groupes, sur son appui. Les masses (tronc, encolure, haut des membres, queue) vont à la
 *  maille large ; tête, oreilles, crins, canons et sabots sont les pièces fines. */
function cheval(s: Sculpt): void {
  const R = REPERES, B = corps, H = (v: V): V => corps(tete(v));
  const cap = (a: V, b: V, ra: number, rb: number, k: number) => s.cap(B(a), B(b), ra, rb, k);
  const chaine = (p: V[], r: number[], k: number) => s.chain(p.map(B), r, k);
  // --- masses : rocher bas aux pieds du cheval (celui des originaux monte jusqu'au ventre et les porte : ici il bouchait
  // le jour entre le ventre et les jambes, par où le cheval se lit de loin), croupe, tronc, poitrail, épaules
  s.fin = false;
  s.ell(B([0.04, 0.02, 0.34]), [0.52, 0.34, 0.6], undefined, 0.1, TEINTES.roche, undefined, 0.035);
  cap([0, 1.72, -0.8], [0, 2.0, -0.6], 0.4, 0.42, 0.12); cap(R.croupe, [0, 2.85, 0.2], 0.42, 0.42, 0.15); cap([0, 2.86, 0.24], [0, 2.66, 0.52], 0.4, 0.32, 0.14);
  // encolure longue et arquée, qui s'amincit vers la gorge ; queue en panache : elle monte de la croupe, s'en écarte et retombe
  s.chain([B(R.garrot), B([0, 3.46, 0.5]), B(COU), B(R.nuque)], [0.33, 0.25, 0.19, 0.165], 0.1);
  chaine([[0, 2.0, -0.98], [-0.06, 2.36, -1.34], R.panache, [-0.2, 1.84, -2.02], [-0.22, 1.3, -1.98]], [0.14, 0.2, 0.24, 0.2, 0.13], 0.08);
  for (const sx of [-1, 1]) { const a = sx < 0 ? 0.22 : 0, b = sx < 0 ? -0.36 : 0;
    // épaule et avant-bras jusqu'au genou ; cuisse et jambe jusqu'au jarret (le postérieur gauche plus en avant)
    cap([0.24 * sx, 2.84, 0.34], [0.26 * sx, 2.58, 0.56], 0.25, 0.2, 0.1); cap([0.26 * sx, 2.58, 0.56], [R.genou[0] * sx, R.genou[1] + b, R.genou[2]], 0.19, 0.12, 0.08);
    cap([0.25 * sx, 1.78, -0.7], [0.31 * sx, 1.25, -0.22 + a], 0.3, 0.2, 0.1); cap([0.31 * sx, 1.25, -0.22 + a], [R.jarret[0] * sx, R.jarret[1], R.jarret[2] + a], 0.19, 0.12, 0.06); }
  // --- pièces fines
  s.fin = true;
  // tête longue, ramenée et tournée : chanfrein, ganaches, bout du nez, oreilles
  s.cap(B(R.nuque), B(R.nez), 0.2, 0.11, 0.05).cap(H([0, 3.88, 1.14]), H([0, 3.54, 1.32]), 0.21, 0.14, 0.05).cap(B(R.nez), H([0, 3.16, 1.62]), 0.122, 0.115, 0.03);
  for (const sx of [-1, 1]) s.cap(H([0.11 * sx, 4.16, 1.06]), H([0.16 * sx, 4.52, 0.95]), 0.085, 0.045, 0.03);
  // crinière : crête sur le dessus de l'encolure, grosses mèches en flammes rejetées vers l'arrière, toupet
  s.chain([H([0, 4.2, 1.02]), B([0, 4.03, 0.68]), B([0, 3.62, 0.29]), B([0, 3.14, -0.04])], [0.07, 0.11, 0.12, 0.09], 0.06);
  chaine([[0, 4.03, 0.68], [-0.06, 4.12, 0.44], [-0.1, 3.96, 0.26]], [0.1, 0.11, 0.05], 0.06); chaine([[0, 3.75, 0.4], [0.08, 3.84, 0.14], [0.12, 3.66, -0.04]], [0.11, 0.12, 0.05], 0.06);
  chaine([[0, 3.4, 0.14], [-0.08, 3.48, -0.14], [-0.12, 3.3, -0.32]], [0.11, 0.12, 0.05], 0.06); cap([0, 3.14, -0.04], [0.06, 3.16, -0.3], 0.09, 0.05, 0.05);
  s.cap(H([0, 4.2, 1.1]), H([0.02, 3.98, 1.4]), 0.075, 0.045, 0.04);
  // antérieurs repliés, battant l'air : genou, canon qui revient sous l'avant-bras, sabot ; celui de l'intérieur plus bas
  for (const sx of [-1, 1]) { const b = sx < 0 ? -0.36 : 0, g: V = [R.genou[0] * sx, R.genou[1] + b, R.genou[2]], p: V = [R.sabotAvant[0] * sx, R.sabotAvant[1] + b, R.sabotAvant[2]], f: V = [p[0], p[1] + 0.18, p[2] - 0.1];
    cap(g, f, 0.115, 0.08, 0.04); cap(f, p, 0.085, 0.118, 0.03); }
  // postérieurs : jarret, canon, sabot posé
  for (const sx of [-1, 1]) { const a = sx < 0 ? 0.22 : 0, o = (v: V): V => [v[0] * sx, v[1], v[2] + a], f = o([0.31, 0.32, -0.74]);
    cap(o(R.jarret), f, 0.115, 0.085, 0.04); cap(f, o(R.sabotArriere), 0.09, 0.125, 0.03); }
  // bout de la queue
  cap([-0.22, 1.3, -1.98], R.queue, 0.12, 0.05, 0.05);
  s.fin = false;
}
/** Figure humaine debout ou assise : bassin, poitrine, tête, deux jambes (hanche, genou, pied), deux bras (épaule, coude,
 *  main). Tronc et cuisses à la maille large ; tête, bras et bas des jambes en pièces fines. `t` : repère des points donnés. */
function figure(s: Sculpt, t: (v: V) => V, bassin: V, poitrine: V, tete: V, jambes: [V, V, V][], bras: [V, V, V][], debout = true): void {
  const cap = (a: V, b: V, ra: number, rb: number, k: number) => s.cap(t(a), t(b), ra, rb, k);
  s.fin = false; cap(bassin, poitrine, 0.2, 0.24, 0.08); for (const [h, g] of jambes) cap(h, g, 0.15, 0.115, 0.06);
  s.fin = true; cap(poitrine, tete, 0.11, 0.1, 0.05); cap(tete, [tete[0], tete[1] + 0.06, tete[2] + 0.02], 0.15, 0.14, 0.04);
  // les jambes du cavalier, plaquées au flanc du cheval, restent à la maille large
  s.fin = debout; for (const [, g, p] of jambes) { cap(g, p, 0.11, 0.085, 0.04); cap(p, [p[0], p[1] - 0.03, p[2] + 0.16], 0.085, 0.075, 0.03); }
  s.fin = true;
  for (const [e, c, mn] of bras) { cap(e, c, 0.1, 0.085, 0.05); cap(c, mn, 0.085, 0.075, 0.04); }
  s.fin = false;
}
/** Groupe de Marly : le cheval et, devant lui du côté où il se jette, le palefrenier arc-bouté qui le retient par la bride,
 *  manteau au vent. De la place, il se détache sur le ciel à côté des antérieurs. */
export function marly(): Sculpt {
  const s = new Sculpt(TEINTES.marbre, 0); cheval(s);
  const id = (v: V): V => v, main: V = [0.74, 2.8, 1.7], bouche = corps(REPERES.nez);
  figure(s, id, [0.95, 1.22, 2.0], [1.05, 1.8, 2.08], FIGURES.palefrenier, [[[0.88, 1.2, 1.94], [0.8, 0.66, 1.72], [0.72, 0.1, 1.5]], [[1.02, 1.2, 2.04], [1.1, 0.66, 2.1], [1.14, 0.1, 2.06]]],
    [[[0.92, 1.88, 2.02], [0.8, 2.36, 1.86], main], [[1.2, 1.84, 2.14], [1.36, 1.46, 2.16], [1.34, 1.12, 2.0]]]);
  s.fin = true; s.cap(main, [bouche[0], bouche[1] - 0.06, bouche[2] + 0.04], 0.05, 0.05, 0.03);   // la bride, jusqu'au mors
  s.fin = false; s.cap([1.14, 1.72, 2.1], [1.3, 1.36, 1.62], 0.17, 0.1, 0.08);   // le manteau ; son pan, plus mince que la maille large, en pièce fine
  s.fin = true; s.cap([1.3, 1.36, 1.62], [1.26, 1.0, 1.24], 0.1, 0.06, 0.06); s.fin = false;
  return s;
}
/** Groupe du jardin : le cheval ailé et son cavalier, assis droit au-dessus des ailes, qui lève une trompette, manteau au
 *  vent. Les ailes partent des épaules en éventail, basses et rejetées en arrière : plus hautes, elles cachaient le cavalier. */
export function aile(): Sculpt {
  const s = new Sculpt(TEINTES.marbre, 0); cheval(s);
  const a = FIGURES.aile, B = corps, main: V = [-0.64, 4.04, -0.3];
  // aile : quatre rémiges en éventail depuis l'épaule, levées et rejetées en arrière, fondues en une seule nappe au bord festonné
  // (trois rémiges séparées se lisaient de la place comme des piquants)
  for (const sx of [-1, 1]) for (const [p, ra] of [[a, 0.19], [[1.12, 3.64, -0.92], 0.17], [[1.14, 3.34, -1.12], 0.16], [[1.06, 3.04, -1.24], 0.15]] as [V, number][])
    s.cap(B([0.36 * sx, 2.92, 0.1]), B([p[0] * sx, p[1], p[2]]), ra, 0.1, 0.3);
  // le cavalier penche vers l'intérieur de la paire et lève sa trompette de ce côté, celui d'où la place le regarde
  figure(s, B, [0, 2.86, -0.54], [-0.1, 3.5, -0.56], FIGURES.cavalier, [[[0.2, 2.82, -0.44], [0.5, 2.54, -0.1], [0.56, 2.06, -0.26]], [[-0.2, 2.82, -0.44], [-0.5, 2.54, -0.1], [-0.56, 2.06, -0.26]]],
    [[[-0.34, 3.58, -0.56], [-0.54, 3.8, -0.46], main], [[0.14, 3.54, -0.52], [0.26, 3.24, -0.2], [0.08, 3.16, 0.1]]], false);
  s.cap(B(main), B([-0.8, 4.5, 0.2]), 0.07, 0.08, 0.03).cap(B([-0.8, 4.5, 0.2]), B([-0.84, 4.64, 0.36]), 0.1, 0.2, 0.03);   // trompette et pavillon
  s.fin = false; s.cap(B([-0.06, 3.46, -0.66]), B([0, 3.5, -1.12]), 0.2, 0.14, 0.08).cap(B([0, 3.5, -1.12]), B([0.06, 3.36, -1.5]), 0.14, 0.11, 0.06);   // manteau   // manteau
  return s;
}
/** Tailles du piédestal (T252) : dé de 3,4 × 5,6 m à panneaux en creux entre une base moulurée et une corniche ; saillie
 *  de 0,2 m au plus, l'enveloppe de la boîte de toujours (3,8 × 6 m sous la tablette : solide et ombre cuite inchangés). */
export const PIEDESTAL = { l: 3.4, p: 5.6, de: [0.9, 4.75], saillie: 0.2, marge: 0.5, creux: 0.07, ombre: 0.74 } as const;
/** Piédestal (T252 : la boîte nue et sa tablette se lisaient comme un bloc de béton) : plinthe et base moulurée, dé dont
 *  chaque face porte un panneau en creux, corniche à larmier. L'ombre de la corniche sur le haut du dé et le dessous des
 *  moulures sont cuits dans les couleurs de sommets (`ombre`), le reste vient de la lumière. Indexé, sans uv. */
function piedestal(): THREE.BufferGeometry[] {
  const { l, p, de: [y0, y1], saillie: S, marge, creux, ombre } = PIEDESTAL, h = y1 - y0, ym = (y0 + y1) / 2;
  const base = moulure(l, p, [[S, 0], [S, 0.42], [0.11, 0.5], [0.11, 0.66], [0.04, 0.78], [0, y0]], false);
  const corniche = moulure(l, p, [[0, y1], [0.05, y1 + 0.1], [0.05, y1 + 0.22], [S, y1 + 0.45], [S, SOCLE]]);
  const de = [0, 1, 2, 3].map(k => cadre(k % 2 ? p : l, h, marge, creux).translate(0, ym, (k % 2 ? l : p) / 2).rotateY(k * Math.PI / 2));
  return ([[base, TEINTES.tablette], [corniche, TEINTES.tablette], ...de.map(g => [g, TEINTES.piedestal])] as [THREE.BufferGeometry, number][]).map(([g, c], j) => {
    const col = new THREE.Color(c), P = g.attributes.position, N = g.attributes.normal, n = P.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const y = P.getY(i), ny = N.getY(i), k = ny < -0.3 || (y > y1 - 0.01 && y < y1 + 0.01) ? ombre : ny > 0.3 && y < SOCLE - 0.01 ? 1.05 : 1;
      a[i * 3] = col.r * k; a[i * 3 + 1] = col.g * k; a[i * 3 + 2] = col.b * k; }
    // T397 : repère de la face pour le marbre (`marbre.ts`) : abscisse le long de la face, puis son genre (`FACE`)
    const b = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { const nx = N.getX(i), nz = N.getZ(i); b[i * 4] = Math.abs(nx) > Math.abs(nz) ? -Math.sign(nx) * P.getZ(i) : (Math.sign(nz) || 1) * P.getX(i);
      b[i * 4 + 3] = j < 2 ? FACE.moulure : j % 2 ? FACE.long : j === 2 ? FACE.place : FACE.court; }
    g.setAttribute('marbre', new THREE.BufferAttribute(b, 4)); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; });
}
/** T397 — genre d'une face du piédestal, lu par le marbre : base et corniche, grand côté du dé, petit côté, petit côté vers la place (inscription). */
export const FACE = { moulure: 1, long: 2, court: 3, place: 4 } as const;
/** Les morceaux d'une figure, tirés du même champ : `'gros'` (masses, à `MAILLE`), `'fin'` (pièces fines, à `FIN`) ou
 *  `'loin'` (toute la figure à `LOIN`, gonflée). Un morceau par tâche différée : aucun ne coûte plus que la figure de T210. */
export function morceau(s: Sculpt, quoi: 'gros' | 'fin' | 'loin'): THREE.BufferGeometry {
  return quoi === 'loin' ? s.mesh(LOIN, 0.01, GONFLE) : s.mesh(quoi === 'fin' ? FIN : MAILLE, 0.01, 0.02, quoi);
}
/** Maillage d'un groupe sur son piédestal à partir de ses morceaux : position, normale lissée, couleur à trois composantes
 *  (plus l'attribut `marbre`, T397), indexé ; sans morceau, le piédestal seul. */
export function groupe(morceaux: THREE.BufferGeometry[] = []): THREE.BufferGeometry {
  return mergeGeometries([...morceaux.map(m => { const g = m.clone().scale(ECHELLE, ECHELLE, ECHELLE).translate(0, SOCLE, 0), c4 = g.attributes.color.array, n = g.attributes.position.count, c3 = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { c3[i * 3] = c4[i * 4]; c3[i * 3 + 1] = c4[i * 4 + 1]; c3[i * 3 + 2] = c4[i * 4 + 2]; }
    if (!g.attributes.marbre) g.setAttribute('marbre', new THREE.BufferAttribute(new Float32Array(n * 4), 4));
    g.setAttribute('color', new THREE.BufferAttribute(c3, 3)); return g; }), ...piedestal()])!;
}
/** Le pendant d'un groupe : la même géométrie vue dans un miroir (x → −x), faces retournées pour rester tournées vers
 *  l'extérieur. */
export function miroir(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const m = g.clone(), p = m.attributes.position, n = m.attributes.normal, ix = m.index!;
  for (let i = 0; i < p.count; i++) { p.setX(i, -p.getX(i)); n.setX(i, -n.getX(i)); }
  for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i + 1); ix.setX(i + 1, ix.getX(i + 2)); ix.setX(i + 2, a); }
  return m;
}
/** Les deux groupes d'une paire dans un seul maillage : le groupe `g` posé par chaque matrice, en miroir là où `pendant` le dit. */
export function paire(g: THREE.BufferGeometry, ms: THREE.Matrix4[], pendant: boolean[]): THREE.BufferGeometry {
  return mergeGeometries(ms.map((m, i) => { const q = (pendant[i] ? miroir(g) : g.clone()).applyMatrix4(m), a = q.attributes.marbre, b = new Float32Array(a.count * 3);
    // T397 : une figure garde son creux et l'ombre du soleil de sa pose ; un piédestal, l'abscisse de sa face, retournée avec le miroir
    for (let v = 0; v < a.count; v++) { const face = a.getW(v); b[v * 3] = a.getX(v) * (face && pendant[i] ? -1 : 1); b[v * 3 + 1] = pendant[i] ? a.getZ(v) : a.getY(v); b[v * 3 + 2] = face; }
    q.setAttribute('marbre', new THREE.BufferAttribute(b, 3)); return q; }))!;
}
/** Niveau d'une paire selon la distance du joueur : proche en deçà de `LOIN_D`, lointain au-delà, et dans la marge celui
 *  qu'elle avait (rien ne bascule pour un pas de côté autour du seuil). */
export function proche(etait: boolean, dist: number): boolean { return etait ? dist < LOIN_D + LOIN_MARGE : dist < LOIN_D - LOIN_MARGE; }
