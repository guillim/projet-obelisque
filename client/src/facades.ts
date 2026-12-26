// T48 : relief des façades proches des deux palais nord. Repère d'un palais : origine au pied de la façade sur son axe,
// plan des arcades à z = 0, +z vers la place. Le niveau lointain (boîte des arcades, plan de la loggia à fenêtres peintes) ne change
// pas ; de près (paliers à 45 et 30 m du plan de façade, voir `scene.ts`) :
//  - les 17 arcades du soubassement sont percées : embrasure de 1,6 m (piédroits et intrados en pierre, assombris vers le fond)
//    et fond en couleurs de sommet (le dégradé de la peinture d'origine : sombre en haut, lueur chaude en bas) ;
//  - les 26 fenêtres de l'étage noble et de la mezzanine sont percées dans le mur de la loggia : vitre en retrait de 30 / 20 cm,
//    tableaux en pierre, chambranles ;
//  - balustrade à balustres tournés entre les colonnes de la loggia ; balcon sur consoles et balustrade aux pavillons d'about.
// (Pilastres derrière les colonnes essayés puis retirés : cachés par les colonnes à la caméra du jeu, surdessin payé pour rien.)
// Sans texture nouvelle : la pierre est en couleurs de sommet (calcaire photo T52 par projection en espace monde), les murs percés
// gardent les UV de la face qu'ils remplacent (pierre T52 en espace monde aussi).
import { poserFen, type Fen } from './decor/fenetres-nuit';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { NL_SUD, OMBRE_FACADE, ombreMur, PIERRE_SOLEIL_JOUR, type Monde } from './soleil';

type V3 = [number, number, number];
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** Triangles à plat, normale par face, couleur par sommet ; le sens est choisi pour que la face regarde `n`. */
class Maille {
  p: number[] = []; n: number[] = []; c: number[] = []; uv: number[] = [];
  constructor(private uvDe: ((p: V3) => [number, number]) | null = null) {}
  tri(a: V3, b: V3, d: V3, n: V3, col: [V3, V3, V3] | null = null): void {
    const k = cross(sub(b, a), sub(d, a)), s = k[0] * n[0] + k[1] * n[1] + k[2] * n[2];
    const pts = s >= 0 ? [a, b, d] : [a, d, b], cs = col ? (s >= 0 ? col : [col[0], col[2], col[1]]) : null;
    const l = Math.hypot(k[0], k[1], k[2]) || 1, nn = (s >= 0 ? k : [-k[0], -k[1], -k[2]]).map(v => v / l);
    pts.forEach((q, i) => { this.p.push(...q); this.n.push(...nn); if (cs) this.c.push(...cs[i]); if (this.uvDe) this.uv.push(...this.uvDe(q)); });
  }
  quad(a: V3, b: V3, d: V3, e: V3, n: V3, ca?: V3, cb?: V3): void {   // a-b-d-e dans l'ordre du pourtour ; ca sur a et e, cb sur b et d
    const A = ca ?? null, B = cb ?? ca ?? null;
    this.tri(a, b, d, n, A && B ? [A, B, B] : null); this.tri(a, d, e, n, A && B ? [A, B, A] : null);
  }
  geo(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    if (this.c.length) g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    if (this.uv.length) g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    return g;
  }
}
const rgb = (hex: number): V3 => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
const fonce = (c: V3, k: number): V3 => [c[0] * k, c[1] * k, c[2] * k];

// --- T84 : ombres cuites des palais nord (soleil de `soleil.ts`, façade qui regarde le sud) ---
/** Ce qu'un mur des palais garde de sa lumière à l'ombre (linéaire, par canal). */
export const OMBRE_PALAIS: V3 = ombreMur(NL_SUD, PIERRE_SOLEIL_JOUR);
const mul = (c: V3, k: V3): V3 => [c[0] * k[0], c[1] * k[1], c[2] * k[2]];
/** Couleur `hex` (sRGB) multipliée en linéaire par `k`, rendue en sRGB (pour `colored` et les peintures sur canevas). */
export function ombrer(hex: number, k: V3): number { const c = new THREE.Color(hex); return c.setRGB(c.r * k[0], c.g * k[1], c.b * k[2]).getHex(); }
/** T322 : ce que les ombres des palais gardent de lumière, en parts de `OMBRE_PALAIS`. La place au soleil, devant une façade qui regarde
 *  le sud, renvoie sur ses murs à l'ombre une lumière chaude ; avec la seule part froide du ciel, la loggia et la galerie se
 *  lisaient comme du béton gris derrière des colonnes crème. `teinte` : cette lumière par canal ; `loggia` : au pied du mur, sous le plafond, et ce que
 *  le dernier mètre et demi perd encore ; `galerie` : au sol, à la voûte ; `nu` : ombres portées sur le mur et les fûts. `fond` : ce que
 *  l'embrasure des arcades garde au fond. La nuit, rien à renvoyer : les valeurs d'avant ; à Noël la neige renvoie plus, sans chaleur
 *  (`suivreRenvois`, soleil.ts). */
export const RELEVE: Record<Monde, { teinte: V3; loggia: V3; galerie: [number, number]; nu: number; fond: V3 }> = {
  jour: { teinte: [1.5, 1.33, 1.04], loggia: [2.3, 1.85, 0.5], galerie: [2.25, 1], nu: 1.75, fond: [0.68, 0.62, 0.53] },
  nuit: { teinte: [1, 1, 1], loggia: [1.65, 1.35, 0], galerie: [0.8, 0.3], nu: 1, fond: [0.42, 0.42, 0.42] },
  noel: { teinte: [1.3, 1.25, 1.15], loggia: [2.3, 1.8, 0.5], galerie: [2.1, 1], nu: 1.6, fond: [0.62, 0.6, 0.57] } };
/** Loggia : bas et haut du mur du fond, dessous de l'entablement. L'entablement avance de 6,8 m devant ce mur : le soleil ne
 *  l'atteindrait plus que sous 9,3 m, par une bande basse crénelée d'ombres de colonnes (essayée, retirée : à 30 m elle se lisait
 *  comme des créneaux, et la balustrade la cache de plus près) ; tout le mur est à l'ombre. */
export const LOGGIA = { bas: 7, haut: 19.6, plafond: 19.55 };
/** Mur de la loggia à la hauteur y : la teinte de l'ombre unique, un peu relevée en bas par le rebond du sol de la loggia
 *  et de la place au soleil (× 1,3 en bas, × 1,05 sous le plafond) : le mur reste dans les tons du haut des fûts, à l'ombre comme lui
 *  (mesures à l'écran : PROGRESS T84). */
export function ombreLoggia(y: number, monde: Monde = 'jour'): V3 { const t = Math.min(1, Math.max(0, (y - LOGGIA.bas) / (LOGGIA.haut - LOGGIA.bas))), { teinte, loggia: [a, b, c] } = RELEVE[monde];
  return fonce(mul(OMBRE_PALAIS, teinte), a + (b - a) * t - c * Math.max(0, t - 0.85) / 0.15); }
/** Galerie derrière les arcades, à la hauteur y : aucun soleil n'atteint le fond, la lumière vient du sol de la place. */
export function ombreGalerie(y: number, monde: Monde = 'jour'): V3 { const { teinte, galerie: [a, b] } = RELEVE[monde];
  return fonce(mul(OMBRE_PALAIS, teinte), a + (b - a) * Math.min(1, Math.max(0, y / (ARC.yc + ARC.r)))); }
/** Ombre portée sur le nu de la façade et le haut des fûts : pile, bandeau, portique, entablement. */
export function ombreNue(monde: Monde = 'jour'): V3 { const { teinte, nu } = RELEVE[monde]; return fonce(mul(OMBRE_PALAIS, teinte), nu); }
/** Porte au fond de chaque arcade (demi-largeur, hauteur des vantaux, largeur du chambranle ; imposte en demi-cercle au-dessus) et
 *  lanterne pendue à la clé, à mi-profondeur : mêmes cotes pour le fond peint (niveau lointain) et le fond en relief. */
export const PORTE = { hw: 0.85, h: 3.3, cadre: 0.14, vantail: 0x232a26, imposte: 0x2b3440 };
export const LANTERNE = { bas: 4.75, haut: 5.25, hw: 0.16, corps: 0x2a2e28, verre: 0x9a8f6a };

/** Fût d'une colonne des palais (repère de la colonne : pied à y = 0, axe vertical, +z vers la place), 14 pans, sans disques.
 *  L'ombre de l'entablement y est cuite dans les couleurs de sommet : son bord inférieur, à `plafond` au-dessus du pied, avance
 *  de `saillie` devant l'axe ; la ligne d'ombre descend en tournant vers l'arrière du fût (deux anneaux à 6 cm l'un de l'autre). */
export function futColonne(teinte: number, plafond: number, saillie: number, monde: Monde = 'jour'): THREE.BufferGeometry {
  const N = 14, y0 = 0.6, y1 = 11.8, r0 = 0.72, r1 = 0.62, C = rgb(teinte), O = mul(C, ombreNue(monde)), p: number[] = [], n: number[] = [], c: number[] = [];
  const pt = (k: number, niveau: number): [V3, V3, V3] => { const a = k / N * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
    const yl = plafond - OMBRE_FACADE.bas * (saillie - 0.67 * sa), y = [y0, yl - 0.03, yl + 0.03, y1][niveau], r = r0 + (r1 - r0) * (y - y0) / (y1 - y0);
    return [[r * ca, y, r * sa], [ca, 0, sa], niveau < 2 ? C : O]; };
  for (let k = 0; k < N; k++) for (let v = 0; v < 3; v++) for (const [dk, dv] of [[0, 0], [0, 1], [1, 1], [0, 0], [1, 1], [1, 0]]) {
    const q = pt(k + dk, v + dv); p.push(...q[0]); n.push(...q[1]); c.push(...q[2]); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  return g;
}

/** Mur z = cte percé, découpé en bandes verticales (triangles bien formés : une triangulation libre de 17 à 26 trous donnait de
 *  longs éclats, coûteux en tuiles sur un GPU d'iPhone). Une colonne par trou : [gauche, droite, [[bas, haut], …], plein cintre
 *  posé sur le haut du dernier]. UV par `uvDe`, normale +z. */
function percee(x0: number, x1: number, y0: number, y1: number, z: number, trous: [number, number, [number, number][], boolean][], uvDe: (p: V3) => [number, number]): THREE.BufferGeometry {
  const m = new Maille(uvDe), n: V3 = [0, 0, 1];
  const q = (xa: number, xb: number, ya: number, yb: number) => { if (xb > xa && yb > ya) m.quad([xa, ya, z], [xb, ya, z], [xb, yb, z], [xa, yb, z], n); };
  let x = x0;
  for (const [xg, xd, ys, cintre] of [...trous].sort((a, c) => a[0] - c[0])) {
    q(x, xg, y0, y1); let y = y0;
    for (const [bas, haut] of ys) { q(xg, xd, y, bas); y = haut; }
    if (!cintre) q(xg, xd, y, y1);
    else { const r = (xd - xg) / 2, xc = xg + r, pt = (s: number) => [xc + r * Math.cos(Math.PI * s / ARC.seg), y + r * Math.sin(Math.PI * s / ARC.seg)];
      for (let s = 0; s < ARC.seg; s++) { const [ax, ay] = pt(s), [bx, by] = pt(s + 1); m.quad([bx, by, z], [ax, ay, z], [ax, y1, z], [bx, y1, z], n); } }
    x = xd;
  }
  q(x, x1, y0, y1);
  return m.geo();
}

// --- Arcades du soubassement (même dessin que la texture `arcadeTexture` : 17 travées sur 96 m, 7 m de haut) ---
export const ARC = { n: 17, w: 96, h: 7, r: 1.544, yc: 4.594, prof: 1.6, seg: 8 };
export const arcX = (i: number) => -ARC.w / 2 + (i + 0.5) * ARC.w / ARC.n;
function contourArc(x: number): [number, number][] {
  const pts: [number, number][] = [[x - ARC.r, -0.1], [x + ARC.r, -0.1]];
  for (let s = 0; s <= ARC.seg; s++) { const a = Math.PI * s / ARC.seg; pts.push([x + ARC.r * Math.cos(a), ARC.yc + ARC.r * Math.sin(a)]); }
  return pts;
}
/** Face avant percée des arcades (matériau de la texture des arcades, UV de la face avant de `texBox(96, 7, 20)`). */
export function arcadesMur(): THREE.BufferGeometry {
  const uvDe = (p: V3): [number, number] => [(p[0] + ARC.w / 2) / ARC.w, p[1] / ARC.h];
  const trous = Array.from({ length: ARC.n }, (_, i): [number, number, [number, number][], boolean] => [arcX(i) - ARC.r, arcX(i) + ARC.r, [[-0.3, ARC.yc]], true]);
  return percee(-ARC.w / 2, ARC.w / 2, -0.3, ARC.h, 0, trous, uvDe);
}

// --- Loggia de l'étage noble (plan 70 × 12,6 m à z = -6, centré à 13,3 m ; 13 travées de la texture `loggiaTexture`) ---
const LOG = { n: 13, w: 70, h: 12.6, yc: 13.3, z: -6, pas: 70 / 13 };
/** Axes des douze colonnes de la loggia, à 5,5 m l'une de l'autre (repère du palais). */
export const LOG_COLS = Array.from({ length: 12 }, (_, i) => -30.25 + i * 5.5);
/** Axe de la fenêtre de la travée `i` (T111, B198) : le milieu de son entrecolonnement. Les travées étaient réparties sur les 70 m du
 *  mur (pas de 5,38 m) alors que les colonnes sont à 5,5 m : de face, les fenêtres glissaient jusqu'à 58 cm de l'axe. Les deux
 *  travées de bout, plus étroites, sont axées entre le fût de la dernière colonne et le mur du pavillon (à 34 m). */
export const logX = (i: number): number => i === 0 ? -32.4 : i === LOG.n - 1 ? 32.4 : (LOG_COLS[i - 1] + LOG_COLS[i]) / 2;
/** Bord gauche de la travée `i` (13 : bord droit de la dernière) : l'axe d'une colonne, ou le bout du mur. */
const logBord = (i: number): number => i === 0 ? -LOG.w / 2 : i === LOG.n ? LOG.w / 2 : LOG_COLS[i - 1];
/** Variantes de travée peintes côte à côte dans la texture de la loggia et dans son masque (T111, B101 et B236). */
export const LOG_VARIANTES = 4;
/** Par travée : [variante, sens]. Une seule travée répétée treize fois montrait treize fois les mêmes voilages et les mêmes carreaux
 *  clairs. Chaque travée lit maintenant l'une des variantes, à l'endroit ou en miroir (sens −1 : il déplace les carreaux
 *  clairs, et le pan tiré de la variante 2 ; les voilages des trois autres sont symétriques), jamais deux fois la même côte à côte ; le second palais lit la même suite décalée (`dec`). Sans lecture, uniforme ni draw call de plus : seuls les
 *  UV changent. */
export const LOG_SUITE: [number, number][] = [[2, 1], [3, -1], [0, 1], [1, 1], [3, 1], [2, -1], [1, -1], [3, -1], [0, -1], [2, 1], [1, 1], [3, 1], [0, 1]];
/** UV de la travée `i` : la largeur d'une variante vaut le pas d'origine (5,38 m), pour que les baies percées et leurs cadres restent
 *  calés sur les vitres peintes (`LOGGIA_GLASS`) ; une travée de 5,5 m déborde donc de 1 % sur la pierre nue de ses voisines. */
export function logUvDe(i: number, dec = 0): (p: V3) => [number, number] {
  const [v, m] = LOG_SUITE[(i + dec) % LOG.n], x0 = logX(i);
  return p => [(v + 0.5 + m * (p[0] - x0) / LOG.pas) / LOG_VARIANTES, (p[1] - LOG.yc + LOG.h / 2) / LOG.h];
}
// [demi-largeur, bas, haut, retrait] : grande baie et mezzanine, calées sur les vitres peintes (LOGGIA_GLASS) ; la mezzanine est percée à la
// largeur de la grande baie (une bande par travée) : son retrait montre de chaque côté le cadre peint de la texture, comme un tableau
const BAIES: [number, number, number, number][] = [[0.925, 8.28, 13.45, 0.3], [0.925, 15.17, 17.88, 0.2]];
/** Mur plein de la loggia, niveau lointain : un quad par travée (26 triangles au lieu de 2), chacun avec les UV de sa variante. */
export function loggiaPlan(dec = 0, fen: Record<number, Fen> = {}): THREE.BufferGeometry {
  const y0 = LOG.yc - LOG.h / 2, y1 = LOG.yc + LOG.h / 2, parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < LOG.n; i++) parts.push(poserFen(percee(logBord(i), logBord(i + 1), y0, y1, LOG.z, [], logUvDe(i, dec)), fen[i]));
  return mergeGeometries(parts)!;
}
/** Mur de la loggia percé et vitres en retrait (matériau vitré de la loggia, mêmes UV que le mur plein), travée par travée. */
export function loggiaMur(dec = 0, fen: Record<number, Fen> = {}): THREE.BufferGeometry {
  const hw = BAIES[0][0], y0 = LOG.yc - LOG.h / 2, y1 = LOG.yc + LOG.h / 2, murs: THREE.BufferGeometry[] = [], vitres: THREE.BufferGeometry[] = [];
  for (let i = 0; i < LOG.n; i++) {
    const x = logX(i), uv = logUvDe(i, dec), v = new Maille(uv);
    for (const [, b0, b1, r] of BAIES) { const z = LOG.z - r; v.quad([x - hw, b0, z], [x + hw, b0, z], [x + hw, b1, z], [x - hw, b1, z], [0, 0, 1]); }
    murs.push(poserFen(percee(logBord(i), logBord(i + 1), y0, y1, LOG.z, [[x - hw, x + hw, BAIES.map(([, b0, b1]) => [b0, b1] as [number, number]), false]], uv), fen[i])); vitres.push(poserFen(v.geo(), fen[i]));
  }
  return mergeGeometries([...murs, ...vitres])!;
}

/** Balustre en vase à panse basse, 0,7 m : 4 pans tournés de 45° et 3 étages, 24 triangles (6 pans et 4 étages coûtaient 2,5 % d'image
 *  de plus en émulation devant les palais pour une différence invisible à la caméra du jeu). */
function balustre(): THREE.BufferGeometry {
  const prof: [number, number][] = [[0.08, 0], [0.125, 0.22], [0.05, 0.58], [0.085, 0.7]];
  return new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r * Math.SQRT2, y)), 4, Math.PI / 4).toNonIndexed();
}

/** Pierre du relief proche d'un palais (couleurs de sommet, normales par face) : embrasures des arcades, tableaux et chambranles des
 *  fenêtres de la loggia, balustrade entre les colonnes, balcon des pavillons d'about sur consoles. `cols` : abscisses des
 *  colonnes de la loggia ; `bouts` : bords intérieurs des pavillons d'about ; `about` : axes des pavillons d'about (4 colonnes à 3,6 m).
 *  Trois morceaux : embrasures, fonds et balcons ; fenêtres de la loggia ; balustrades (paliers de bascule : `scene.ts`). */
export function reliefPierre(cols: number[], bouts: number, about: number[], monde: Monde = 'jour'): { arcades: THREE.BufferGeometry; fenetres: THREE.BufferGeometry; balustres: THREE.BufferGeometry } {
  let m = new Maille();
  const P = rgb(0xe3e0d8), PF = mul(P, RELEVE[monde].fond), CH = rgb(0xebe8e0), CHS = CH, TABS = fonce(P, 0.78);   // pierre crème (B113)
  // embrasures des arcades : piédroits et intrados, du nu de la façade (couleur pierre) au fond (assombri : l'arcade est une galerie)
  for (let i = 0; i < ARC.n; i++) {
    const c = contourArc(arcX(i)), z0 = 0, z1 = -ARC.prof, x = arcX(i);
    const j = (a: [number, number], b: [number, number]) => {
      const mid: V3 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0], n: V3 = [x - mid[0], (a[1] > ARC.yc - 0.01 ? ARC.yc : mid[1]) - mid[1], 0];
      m.quad([a[0], a[1], z0], [a[0], a[1], z1], [b[0], b[1], z1], [b[0], b[1], z0], n, P, PF);
    };
    j(c[0], [c[0][0], ARC.yc]); j([c[1][0], ARC.yc], c[1]);   // piédroits (de -0,1 à la naissance)
    for (let k = 2; k + 1 < c.length; k++) j(c[k], c[k + 1]);
  }
  // fonds des arcades en couleurs de sommet (avant : la texture des arcades et sa lecture de pierre T52, plus chères au pixel). T84 : une
  // galerie à l'ombre (pierre éclairée par le sol de la place, plus sombre vers la voûte), une porte à deux vantaux sous une imposte
  // vitrée et une lanterne pendue à la clé, à mi-profondeur : elle glisse devant la porte quand on marche
  // Ordre des triangles : lanterne, porte, puis fond, du plus proche au plus lointain (le test de profondeur épargne au fond les
  // pixels que la porte couvre).
  for (let i = 0; i < ARC.n; i++) {
    const x = arcX(i), c = contourArc(x), z = -ARC.prof, col = (y: number): V3 => mul(P, ombreGalerie(y, monde)), b0: V3 = [c[0][0], c[0][1], z], N: V3 = [0, 0, 1];
    const L = LANTERNE, zl = -ARC.prof / 2, CO = rgb(L.corps), VE = rgb(L.verre), a = L.hw;
    m.quad([x - a * 0.6, L.bas + 0.08, zl + a + 0.01], [x + a * 0.6, L.bas + 0.08, zl + a + 0.01], [x + a * 0.6, L.haut - 0.1, zl + a + 0.01], [x - a * 0.6, L.haut - 0.1, zl + a + 0.01], N, VE);
    m.quad([x - a, L.bas, zl + a], [x + a, L.bas, zl + a], [x + a, L.haut, zl + a], [x - a, L.haut, zl + a], N, CO);
    m.quad([x - a, L.bas, zl - a], [x - a, L.bas, zl + a], [x - a, L.haut, zl + a], [x - a, L.haut, zl - a], [-1, 0, 0], CO); m.quad([x + a, L.bas, zl - a], [x + a, L.bas, zl + a], [x + a, L.haut, zl + a], [x + a, L.haut, zl - a], [1, 0, 0], CO);
    m.quad([x - 0.02, L.haut, zl], [x + 0.02, L.haut, zl], [x + 0.02, ARC.yc + ARC.r, zl], [x - 0.02, ARC.yc + ARC.r, zl], N, CO);
    // porte : vantaux et imposte devant, chambranle d'un seul tenant derrière eux (un quad et un éventail)
    const { hw, h, cadre } = PORTE, zp = z + 0.04, zc = z + 0.02, CA = mul(CH, ombreGalerie(1, monde)), VA = rgb(PORTE.vantail), IM = rgb(PORTE.imposte), S = 6;
    const arc = (r: number, s: number, zz: number): V3 => [x - r * Math.cos(Math.PI * s / S), h + r * Math.sin(Math.PI * s / S), zz];
    m.quad([x - hw, -0.1, zp], [x - 0.02, -0.1, zp], [x - 0.02, h, zp], [x - hw, h, zp], N, VA); m.quad([x + 0.02, -0.1, zp], [x + hw, -0.1, zp], [x + hw, h, zp], [x + 0.02, h, zp], N, fonce(VA, 0.8));
    for (let s = 0; s < S; s++) m.tri([x, h, zp], arc(hw, s, zp), arc(hw, s + 1, zp), N, [IM, IM, IM]);
    m.quad([x - hw - cadre, -0.1, zc], [x + hw + cadre, -0.1, zc], [x + hw + cadre, h, zc], [x - hw - cadre, h, zc], N, CA);
    for (let s = 0; s < S; s++) m.tri([x, h, zc], arc(hw + cadre, s, zc), arc(hw + cadre, s + 1, zc), N, [CA, CA, CA]);
    for (let k = 1; k + 1 < c.length; k++) { const p1: V3 = [c[k][0], c[k][1], z], p2: V3 = [c[k + 1][0], c[k + 1][1], z]; m.tri(b0, p1, p2, N, [col(b0[1]), col(p1[1]), col(p2[1])]); }
  }
  const arcades = m.geo(); m = new Maille();
  // fenêtres de la loggia : tableaux (4 faces vers l'intérieur de la baie) et chambranle saillant de 8 cm
  const boite = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, col: V3) => {
    const f: [V3, V3, V3, V3, V3][] = [
      [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1]], [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0]],
      [[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0], [1, 0, 0]], [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], [0, 1, 0]],
      [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0]]];
    for (const [a, b, d, e, n] of f) m.quad(a, b, d, e, n, col);
  };
  // T84 : ces fenêtres sont à l'ombre de l'entablement, comme le mur peint qui les porte
  for (let i = 0; i < LOG.n; i++) for (const [hw, y0, y1, r] of BAIES) {
    const x = logX(i), z0 = LOG.z, z1 = LOG.z - r, o = ombreLoggia((y0 + y1) / 2, monde), CH = mul(CHS, o), TAB = mul(TABS, o);
    m.quad([x - hw, y0, z0], [x - hw, y0, z1], [x - hw, y1, z1], [x - hw, y1, z0], [1, 0, 0], CH, TAB);
    m.quad([x + hw, y0, z0], [x + hw, y0, z1], [x + hw, y1, z1], [x + hw, y1, z0], [-1, 0, 0], CH, TAB);
    m.quad([x - hw, y1, z0], [x - hw, y1, z1], [x + hw, y1, z1], [x + hw, y1, z0], [0, -1, 0], CH, TAB);
    m.quad([x - hw, y0, z0], [x - hw, y0, z1], [x + hw, y0, z1], [x + hw, y0, z0], [0, 1, 0], CH, TAB);
    const e = 0.2, zc = LOG.z + 0.08;   // chambranle : montants et linteau (l'appui et la corniche de T7 sont déjà là pour la grande baie)
    boite(x - hw - e, x - hw, y0, y1, LOG.z, zc, CH); boite(x + hw, x + hw + e, y0, y1, LOG.z, zc, CH);
    if (r < 0.25) { boite(x - hw - e, x + hw + e, y1, y1 + e, LOG.z, zc, CH); boite(x - hw - e, x + hw + e, y0 - e, y0, LOG.z, zc, CH); }
  }
  const fenetres = m.geo(); m = new Maille();
  // balustrades entre les colonnes : socle, balustres, tablette ; celle de la loggia va jusqu'aux pavillons d'about
  const yS = 7.33, hS = 0.16, hB = 0.7, hT = 0.16, pas = 0.34, b = balustre(), geos: THREE.BufferGeometry[] = [];
  const balustrade = (xc: number[], zb: number) => {
    const xs = xc.flatMap(x => [x - 0.875, x + 0.875]).slice(1, -1);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const a = xs[k], c = xs[k + 1], n = Math.max(1, Math.floor((c - a - 0.2) / pas));
      boite(a, c, yS, yS + hS, zb - 0.24, zb + 0.24, CH); boite(a, c, yS + hS + hB, yS + hS + hB + hT, zb - 0.27, zb + 0.27, CH);
      for (let q = 0; q < n; q++) geos.push(b.clone().translate(a + (c - a) * (q + 0.5) / n, yS + hS, zb));
    }
  };
  balustrade([-bouts - 0.875, ...cols, bouts + 0.875], -1.0);
  // pavillons d'about : balcon sur consoles qui porte leurs quatre colonnes engagées (avant : bases en l'air devant les arcades)
  for (const ex of about) balustrade([-1.5, -0.5, 0.5, 1.5].map(k => ex + k * 3.6), 1.1);
  const tablettes = m.geo(); m = new Maille();
  for (const ex of about) {   // le balcon et ses consoles vont avec les embrasures (niveau à 45 m) : sans eux, les bases des colonnes flottent
    boite(ex - 6.5, ex + 6.5, 6.98, yS, 0, 1.95, P);
    for (let k = -1.5; k <= 1.5; k++) { const x = ex + k * 3.6; boite(x - 0.3, x + 0.3, 6.1, 6.98, 0, 1.6, CH); boite(x - 0.24, x + 0.24, 5.5, 6.1, 0, 0.7, CH); }
  }
  const bal = mergeGeometries(geos)!, nb = bal.attributes.position.count, cb = new Float32Array(nb * 3);
  for (let i = 0; i < nb; i++) cb.set(CH, i * 3);
  bal.setAttribute('color', new THREE.BufferAttribute(cb, 3)); bal.deleteAttribute('uv'); bal.computeVertexNormals();
  return { arcades: mergeGeometries([arcades, m.geo()])!, fenetres, balustres: mergeGeometries([tablettes, bal])! };
}

/** Corniche moulurée (profil extrudé sur toute la longueur) : filet, quart-de-rond, larmier, doucine. Repère : nu de la frise à z = 0. */
export function corniche(long: number, y0: number): THREE.BufferGeometry {
  const prof: [number, number][] = [[0, 0], [0.1, 0.05], [0.1, 0.14], [0.3, 0.32], [0.55, 0.36], [0.55, 0.62], [0.62, 0.66], [0.78, 0.88], [0.78, 0.98], [0, 0.98]];
  const s = new THREE.Shape(prof.map(([z, y]) => new THREE.Vector2(z, y + y0)));
  return new THREE.ExtrudeGeometry(s, { depth: long, bevelEnabled: false, curveSegments: 1 }).rotateY(-Math.PI / 2).translate(long / 2, 0, 0);
}

/** Moulure carrée à 4 pans (tour de 45°) pour les guérites : profil [demi-côté, hauteur], normales par face. */
export function mouluresCarrees(prof: [number, number][]): THREE.BufferGeometry {
  const g = new THREE.LatheGeometry(prof.map(([h, y]) => new THREE.Vector2(h * Math.SQRT2, y)), 4, Math.PI / 4).toNonIndexed();
  g.computeVertexNormals(); return g;
}
