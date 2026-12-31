// B874, B1051 : l'arbre qui passe entre la caméra et le joueur s'ouvre. Sa couronne rentre dans sa cime, dans le vertex shader (vu
// du sol, ce qu'il en reste sort par le haut de l'image), et son bois se dissout avec elle (`efface.ts`). Au repos un arbre est
// entier ou parti, jamais entre les deux : la décision a deux seuils, l'un pour partir, l'autre pour revenir, et le passage se fait
// dans le temps. Elle est prise ici, une fois par image et par arbre voisin ; le shader ne fait que lire la part des quelques arbres
// ouverts. Aucun pixel rejeté sur les couronnes, aucun programme ni appel de plus, et une couronne partie ne coûte plus un pixel.
import type * as THREE from 'three';
import { CORPS, EFFACE, SUJET } from './efface';

/** Réglages, en mètres (repère de l'arbre pour les trois premiers). La couronne est un ellipsoïde de `rayon` m de demi-largeur,
 *  de `bas` à `haut` (ceux de `feuillage.ts`, qui lit ce fichier : un essai compare). Le couloir va de la caméra au joueur (visé
 *  à `vise` m au-dessus de ses pieds) : `bord` m de rayon contre la caméra, `corps` + la demi-largeur du joueur près de lui ; il s'arrête `pres` m avant lui : ce qui est à côté ou derrière reste.
 *  `jeu` : écart entre la couronne et le couloir sous lequel l'arbre part, et au-delà duquel il revient, quand le tronc (de rayon
 *  `tronc`) est effacé ; tant que le tronc est là (joueur à son pied, arbre au bord du chemin), ces deux écarts sont plus courts
 *  de `tient` m : il ne part que s'il cache le joueur (en l'air, au ballon, le tronc ne compte plus). Un jeune arbre (échelle sous `jeune`) a sa couronne dans l'image, à pied :
 *  elle flotterait sur un tronc en pointillé. Il part donc dès que son tronc commence à s'effacer, revient `jeu[1] - jeu[0]` m plus
 *  loin, sauf si sa couronne passe à plus de `loin` m du couloir (vue de haut). `monte`, `descend` : durée du départ et du retour (s) ; plus vite quand le
 *  joueur file, en `course` m de chemin. Au-delà de `saut` m en une image (téléportation), sans fondu. `max` : arbres ouverts à la
 *  fois ; `portee` : arbres suivis autour du joueur, liste refaite tous les `pas` m. */
export const OUVRE = { rayon: 4.3, bas: 4.5, haut: 11.5, vise: 1, bord: 0.1, corps: 0.25, pres: 0.3, jeu: [0.5, 1.1], tient: 0.75, tronc: 0.3, jeune: 0.78, loin: 4, monte: 0.22, descend: 0.3, course: 1.5, saut: 5, max: 16, portee: 32, pas: 3 } as const;
const CENTRE = (OUVRE.bas + OUVRE.haut) / 2, DEMI = (OUVRE.haut - OUVRE.bas) / 2;

const lisse = (a: number, b: number, v: number) => { const k = Math.max(0, Math.min(1, (v - a) / (b - a))); return k * k * (3 - 2 * k); };
type P3 = { x: number; y: number; z: number };
/** Une couronne plantée en (x, z), pied de feuillage à `y`, de largeur `large` et d'échelle `haut`. */
export type Couronne = P3 & { large: number; haut: number };

/** Écart (m) entre la couronne et le couloir caméra → joueur, tronc compris (`tient`) : à comparer aux deux seuils `jeu`. `corps` :
 *  demi-largeur et demi-longueur du joueur ou de sa voiture. */
export function ecartCouronne(cam: P3, sujet: P3, corps: P2, a: Couronne): number {
  const ax = cam.x - a.x, ay = cam.y - a.y - CENTRE * a.haut, az = cam.z - a.z, rx = 1 / (OUVRE.rayon * a.large), ry = 1 / (DEMI * a.haut);
  let bx = sujet.x - cam.x, by = sujet.y + OUVRE.vise - cam.y, bz = sujet.z - cam.z;
  const c = Math.max(0, 1 - (corps.y + OUVRE.pres) / Math.max(Math.hypot(bx, by, bz), 0.5)); bx *= c; by *= c; bz *= c;
  const dd = (bx * bx + bz * bz) * rx * rx + by * by * ry * ry, t = Math.max(0, Math.min(1, -((ax * bx + az * bz) * rx * rx + ay * by * ry * ry) / Math.max(dd, 1e-4)));
  const qx = ax + bx * t, qy = ay + by * t, qz = az + bz * t, n = Math.max(Math.hypot(qx * rx, qy * ry, qz * rx), 0.01);
  // part effacée du tronc : la règle de `efface.ts`, sans la hauteur
  const hx = sujet.x - cam.x, hz = sujet.z - cam.z, l = Math.max(Math.hypot(hx, hz), 0.5), s = -(ax * hx + az * hz) / l, d = Math.abs(ax * hz - az * hx) / l;
  const e = Math.max(0, Math.min(1, s / l)), w = 1 - lisse(EFFACE.cam[0], EFFACE.cam[1], s), r = OUVRE.tronc + EFFACE.bord + corps.x * e + EFFACE.bordCam * w, r1 = r + EFFACE.rampe + EFFACE.rampeLoin * e + EFFACE.rampeCam * w;
  const parti = (1 - lisse(r, r1, d)) * lisse(corps.y + EFFACE.pres, corps.y + EFFACE.fin, l - s);
  const g = Math.hypot(qx, qy, qz) * (1 - 1 / n) - OUVRE.bord - (OUVRE.corps + corps.x) * t, cache = g + OUVRE.tient * (1 - parti) * Math.max(0, Math.min(1, 1 + a.y - sujet.y));
  // de combien le tronc est hors de ce qui s'efface : à côté du cône, assez près du joueur, ou derrière la caméra avec toute sa couronne
  return a.haut >= OUVRE.jeune ? cache : Math.min(cache, Math.max(d - r1, corps.y + EFFACE.pres - (l - s), -s - OUVRE.rayon * a.large, g - OUVRE.loin) + OUVRE.jeu[0]);
}
type P2 = { x: number; y: number };
/** L'arbre doit-il partir ? `avant` : il l'était déjà. */
export const doitPartir = (ecart: number, avant: boolean): boolean => ecart < OUVRE.jeu[avant ? 1 : 0];

// Lu par les shaders : place (x, z) et part gardée (0 parti, 1 entier) des arbres ouverts ; part 2 : place libre, et toutes les suivantes.
const LU = { value: new Float32Array(OUVRE.max * 3) };
interface Ouvert extends Couronne { part: number; part01: number; ouvert: boolean }
const ouverts: Ouvert[] = [], pres: Couronne[] = [], vus: THREE.InstancedMesh[] = [];
let signe = -1, lx = 1e9, lz = 1e9, sx = 1e9, sz = 1e9;
// les arbres ouverts d'abord : le shader s'arrête à la première place libre
const ecrire = () => { for (let i = 0; i < OUVRE.max; i++) { const o = ouverts[i]; LU.value[i * 3] = o ? o.x : 0; LU.value[i * 3 + 1] = o ? o.z : 0; LU.value[i * 3 + 2] = o ? o.part : 2; } };
ecrire();

/** Les arbres voisins, relevés dans les instances des couronnes dessinées à l'image d'avant : place, zones et massifs compris. */
function relever(x: number, z: number): void {
  let s = 0; for (const w of vus) s = (s * 31 + w.id * 7 + w.instanceMatrix.version * 3 + w.count) % 1e9;
  if (s === signe && Math.hypot(x - lx, z - lz) < OUVRE.pas) { vus.length = 0; return; }
  signe = s; lx = x; lz = z; pres.length = 0;
  for (const w of vus) { const e = w.instanceMatrix.array;
    for (let i = 0; i < w.count; i++) { const k = i * 16, ax = e[k + 12], az = e[k + 14];
      if (Math.abs(ax - x) > OUVRE.portee || Math.abs(az - z) > OUVRE.portee || pres.some(p => p.x === ax && p.z === az)) continue;
      pres.push({ x: ax, y: e[k + 13], z: az, large: (Math.hypot(e[k], e[k + 1], e[k + 2]) + Math.hypot(e[k + 8], e[k + 9], e[k + 10])) / 2, haut: Math.hypot(e[k + 4], e[k + 5], e[k + 6]) }); } }
  vus.length = 0;
}
/** À chaque image, caméra posée, juste avant le tracé : qui part, qui revient, et où en est chacun. */
export function ouvrirCouronnes(cam: P3, dt: number): void {
  const s = SUJET.value, c = CORPS.value, chemin = Math.hypot(s.x - sx, s.z - sz), coupe = chemin > OUVRE.saut; sx = s.x; sz = s.z;
  relever(s.x, s.z);
  for (const a of pres) {
    if (s.w === 0 || ouverts.length === OUVRE.max) break;
    if (!ouverts.some(o => o.x === a.x && o.z === a.z) && doitPartir(ecartCouronne(cam, s, c, a), false)) ouverts.push({ ...a, part: 1, part01: 1, ouvert: true });
  }
  for (let i = ouverts.length - 1; i >= 0; i--) { const o = ouverts[i]; o.ouvert = s.w > 0 && doitPartir(ecartCouronne(cam, s, c, o), o.ouvert);
    const pas = coupe ? 1 : Math.max(dt / (o.ouvert ? OUVRE.monte : OUVRE.descend), chemin / OUVRE.course);
    o.part01 = Math.max(0, Math.min(1, o.part01 + (o.ouvert ? -pas : pas))); o.part = lisse(0, 1, o.part01);
    if (!o.ouvert && o.part01 === 1) ouverts.splice(i, 1); }
  ecrire();
}
/** Part gardée de l'arbre planté en (x, z) : jumeau de `hPart`. */
export function partLue(x: number, z: number): number {
  for (let i = 0; i < OUVRE.max && LU.value[i * 3 + 2] < 1.5; i++) if (Math.hypot(x - LU.value[i * 3], z - LU.value[i * 3 + 1]) < 0.02) return LU.value[i * 3 + 2]; return 1;
}

/** Part gardée de l'arbre planté en `p`, puis le point `w` de sa couronne. `m` : matrice de l'instance ; `r` : largeur, échelle. */
const GLSL_PART = `
uniform vec3 uOuvre[ ${OUVRE.max} ];
float hPart( vec2 p ) { for ( int i = 0; i < ${OUVRE.max}; i ++ ) { vec3 o = uOuvre[ i ]; if ( o.z > 1.5 ) break; if ( distance( p, o.xy ) < 0.02 ) return o.z; } return 1.0; }`;
export const GLSL_OUVRE = GLSL_PART + `
vec3 hOuvre( vec3 w, mat4 m, vec2 r ) { return mix( m[3].xyz + vec3( 0.0, ${OUVRE.haut.toFixed(3)} * r.y, 0.0 ), w, hPart( m[3].xz ) ); }`;
export function ouvrir(uniforms: Record<string, unknown>): void { uniforms.uOuvre = LU; }
/** Un matériau de couronne : ses maillages dessinés disent où sont les arbres. */
export function suivreCouronnes(m: THREE.Material): void { m.onBeforeRender = (_r, _s, _c, _g, o) => { if (!vus.includes(o as THREE.InstancedMesh)) vus.push(o as THREE.InstancedMesh); }; }
/** Le bois des arbres, qui s'efface déjà comme un fût (`effacer`), part et revient aussi avec sa couronne. */
export function partirAvec(m: THREE.Material): void {
  const avant = m.onBeforeCompile, cle = m.customProgramCacheKey;
  m.onBeforeCompile = (sh, r) => { avant.call(m, sh, r); ouvrir(sh.uniforms); sh.vertexShader = GLSL_PART + '\n' + sh.vertexShader.replace('if ( vEfface >', 'vEfface = max( vEfface, 1.0 - hPart( eO.xz ) ); if ( vEfface >'); };
  m.customProgramCacheKey = () => cle.call(m) + '|ouvre';
}
