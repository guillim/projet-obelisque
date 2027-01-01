// T263 : rien ne cache le joueur. Une règle pour tout le décor, sans liste d'objets : quand quelque chose de solide se dresse sur
// le segment caméra → joueur (décidé une fois par image, ici, d'après les obstacles partagés), les matériaux éclairés du décor
// passent à leur variante tramée, qui rejette les pixels situés devant le joueur dans une ellipse autour de lui à l'écran (un cône
// dont la pointe est la caméra). T290 : quand l'obstacle tient la caméra ou remplit le cadre (rayons jetés à travers l'image,
// `occupe`), l'ellipse ne suffit plus : tout ce qui est devant le joueur s'ouvre, sur tout l'écran, en fondu. Le reste du temps ils gardent leur programme ordinaire, sans `discard` (les puces d'iPhone
// perdent le rejet précoce en profondeur dès qu'un programme en contient un).
// Les deux variantes sont compilées et dessinées une fois au chargement (jeu/boucle.ts). Ensuite, tout programme qui naît pour un
// matériau inscrit (neige de Noël, photos, zone, ombre coupée) fait demander son jumeau de l'autre variante dans les images qui
// suivent (`jumeler`) : le premier obstacle ne lie rien. La variante n'est pas un `#define` du matériau (l'ordre des `defines`
// entre dans la clé du programme : NEIGE puis DEVANT n'est pas DEVANT puis NEIGE) mais un drapeau lu par la clé et par le texte.
// Qui suit la règle : tout matériau Lambert, standard ou sans éclairage, opaque, de la scène qui habille au moins un maillage dressé (plus haut
// que `plat`). Le sol, les marquages et les ombres cuites sont plats ou transparents : ils restent. Les personnes et les voitures
// sont posées hors de la règle par `horsDevant` (jeu/monde.ts), au chargement comme plus tard (paquet des personnes). Ce qui s'efface déjà par instance (T251, T256) garde sa règle.
import * as THREE from 'three';
import { boxU, boxV, reliefEn, SOLIDS, WORLD, type BoxShape, type SolidShape } from '../../../shared/world';
import { RELIEFS } from '../../../shared/relief';
import { ARC, ESCALIER, surTerrasse } from '../../../shared/arc';
import { dansAire, dansZone, zonesOuvertes } from '../../../shared/zones';
import { dansUnMur, TAGS_MUR, TAGS_PALAIS, type Mur } from '../zones/camera-mur';
import { sujetVise } from './efface';
import { ouvrirCouronnes } from './ouvre';
import { hors, ranger, TRANCHE, tranchesDe } from './tranches';
import { OUVERT, SH } from '../soleil';

/** Réglages (m, s). `entree`/`sortie` : marge autour du segment pour qu'un obstacle compte, plus large une fois la trame posée
 *  (hystérésis) ; `haut` : l'obstacle compte si son sommet dépasse la ligne caméra → taille du joueur (`taille`, `tailleAuto` en
 *  voiture) de `haut[0]`, et ne compte plus sous `haut[1]`. `dos`/`fin` : rien n'est rejeté plus loin que le dos du joueur (sa demi-longueur × `dos`),
 *  tout `fin` m plus près de la caméra : le panneau auquel il s'adosse part en entier. `rx`/`ry` : marge de l'ellipse autour du corps ; `bord` : part du rayon (au carré) où le fondu du bord commence.
 *  `bordAire` : la caméra sortie de l'aire de jeu de plus de `bordAire[0]` m (derrière une pile, dans une façade) vaut un obstacle,
 *  jusqu'à ce qu'elle y soit rentrée de `bordAire[1]` m ; pas à plus de `ciel` m au-dessus du joueur (ballon).
 *  `rayons` : grille (colonnes, lignes) de rayons jetés de la caméra à travers l'image. Tout s'ouvre quand la part des rayons arrêtés
 *  par un obstacle avant le dos du joueur atteint `envahi[0]` et qu'une colonne du bord en arrête `bords[0]`, de bas en haut (l'obstacle sort du
 *  cadre : plus étroit que lui, il garde l'ellipse) ; ou qu'elle atteint `traverse[0]` et que les deux bords en arrêtent deux (un pavillon à hauteur de caméra, plus large que le cadre, T425) ; on revient à l'ellipse sous `envahi[1]` et les seconds seuils (hystérésis).
 *  `emporte` : part de l'ouverture entière à partir de laquelle ce qui se tient sur l'objet ouvert part avec lui, et sous laquelle il revient (T296).
 *  `monte`/`descend` : durée du fondu. `plat` : hauteur sous laquelle un maillage est du sol. `parImage` : matériaux basculés par image. */
export const DEVANT = { entree: 0.1, sortie: 0.25, haut: [0.1, -0.15], taille: 1, tailleAuto: 0.7, dos: 0.7, fin: 0.15, rx: 0.95, ry: 0.75, centre: 0.9, bord: 0.45, bordAire: [0.1, 0.35], ciel: 6, monte: 0.22, descend: 0.3, plat: 0.5, parImage: 24, rayons: [6, 4], envahi: [0.4, 0.28], bords: [4, 3], traverse: [0.5, 0.4], emporte: [0.6, 0.4],
  // `ras` : rien n'est rejeté sous cette hauteur (m) : le quai est à 0, la rue lointaine à −0,03 (T423 ; 3 cm laissait un trait au pied des piliers effacés, T426) ; `mur` : voir `profil` ; `epaule` : demi-largeur du joueur qu'un coin d'immeuble ne doit pas cacher, `lui` : demi-côté de la place qu'on lui dégage (T425)
  // `dessous` : un objet ouvert (T396) part d'un bloc, son ombre posée comprise, mais pas ce qui est sous cette hauteur (le sol lointain, à -0,06)
  dessous: -0.03, ras: 0.008, mur: [2.75, 0.6, 5], epaule: 0.35, lui: 0.5 };

/** Familles qui s'effacent déjà par instance (T251, T256) ou que la règle ne touche pas (voitures garées) : elles ne la déclenchent pas. */
const SANS = new Set(['lamp', 'edgelamp', 'pavilion', 'garee']);
/** Plateaux où quelqu'un se tient (la chanteuse) : au-dessus d'eux la caméra est au milieu de ce qu'ils portent (T421). */
const PLATEAUX = new Set(['scene']);
/** L'aire de la place, en une boîte. */
const PLACE: BoxShape = { kind: 'box', tag: 'place', x: 0, y: 0, hw: WORLD.halfW, hh: WORLD.halfH };
type P3 = { x: number; y: number; z: number };

/** Quelque chose de solide se dresse-t-il entre la caméra et le joueur ? Repère de la simulation, z : hauteur (caméra, pieds).
 *  `corps` : demi-largeur et demi-longueur du joueur ou de sa voiture ; `tenu` : la trame est déjà posée (marges de sortie).
 *  `dessous` (T160) : ne compte que ce que la caméra surplombe, son aplomb tombant dans l'emprise (dos à la scène du concert, la
 *  caméra est au-dessus du plateau, plus bas qu'elle : l'ellipse laissait le plateau et la chanteuse devant l'objectif).
 *  Un plateau où l'on se tient (PLATEAUX) compte dès que la caméra le surplombe et que le joueur est plus bas, même sans le cacher :
 *  sinon il se referme quand on s'en éloigne et la caméra traverse la chanteuse (T421) ; pas du ballon. */
export function obstrue(cam: P3, sujet: P3, corps: readonly [number, number], listes: readonly (readonly SolidShape[])[], tenu: boolean, dessous = false): boolean {
  let ux = sujet.x - cam.x, uy = sujet.y - cam.y; const L = Math.sqrt(ux * ux + uy * uy); if (L < 0.5) return false;
  ux /= L; uy /= L;
  // ce qui est contre le joueur (à côté de lui, sous sa main) ne compte pas
  const fin = L - corps[1] * DEVANT.dos; if (fin <= 0) return false;
  const m = tenu ? DEVANT.sortie : DEVANT.entree, seuil = DEVANT.haut[tenu ? 1 : 0], mi = sujet.z + (corps[1] > 1 ? DEVANT.tailleAuto : DEVANT.taille);
  const mx = cam.x + ux * fin * 0.5, my = cam.y + uy * fin * 0.5, demi = fin * 0.5 + m;
  for (let k = 0; k < listes.length; k++) { const l = listes[k], t = tranchesDe(l);
    for (let j = 0; j < l.length; j += TRANCHE) if (!t || !hors(t, j, mx, my, demi)) for (let i = j, n = Math.min(l.length, j + TRANCHE); i < n; i++) { const s = l[i], r = s.kind === 'circle' ? s.r : s.hw + s.hh;
      if (Math.abs(s.x - mx) > demi + r || Math.abs(s.y - my) > demi + r || SANS.has(s.tag)) continue;
      if (dessous && !(s.kind === 'circle' ? (s.x - cam.x) ** 2 + (s.y - cam.y) ** 2 < (s.r + (tenu ? m : 0)) ** 2 : Math.abs(boxU(s, cam.x, cam.y)) < s.hw + (tenu ? m : 0) && Math.abs(boxV(s, cam.x, cam.y)) < s.hh + (tenu ? m : 0))) continue;
      if (dessous && PLATEAUX.has(s.tag) && s.z < cam.z && sujet.z < s.z - 0.5 && cam.z - sujet.z < DEVANT.ciel) return true;
      // abscisse, le long du segment, du point de l'obstacle le plus proche du joueur (là où la ligne de visée est la plus basse)
      let a = -1, a0 = 0;
      if (s.kind === 'circle') {
        const px = s.x - cam.x, py = s.y - cam.y, t = Math.max(0, Math.min(fin, px * ux + py * uy)), dx = px - ux * t, dy = py - uy * t, R = s.r + m, d2 = dx * dx + dy * dy;
        if (d2 < R * R) { a = Math.min(fin, t + Math.sqrt(R * R - d2)); a0 = Math.max(0, t - Math.sqrt(R * R - d2)); }
      } else {
        // segment dans le repère de la boîte, coupé par ses deux paires de faces
        const pu = boxU(s, cam.x, cam.y), pv = boxV(s, cam.x, cam.y), du = boxU(s, cam.x + ux, cam.y + uy) - pu, dv = boxV(s, cam.x + ux, cam.y + uy) - pv;
        let t0 = 0, t1 = fin;
        if (Math.abs(du) < 1e-9) { if (Math.abs(pu) > s.hw + m) t1 = -1; } else { const q0 = (-s.hw - m - pu) / du, q1 = (s.hw + m - pu) / du; t0 = Math.max(t0, Math.min(q0, q1)); t1 = Math.min(t1, Math.max(q0, q1)); }
        if (Math.abs(dv) < 1e-9) { if (Math.abs(pv) > s.hh + m) t1 = -1; } else { const q0 = (-s.hh - m - pv) / dv, q1 = (s.hh + m - pv) / dv; t0 = Math.max(t0, Math.min(q0, q1)); t1 = Math.min(t1, Math.max(q0, q1)); }
        if (t0 <= t1) { a = t1; a0 = t0; }
      }
      // B610 : sous un parasol, la ligne de visée déjà passée sous sa toile à son bord d'entrée ne le croise pas
      if (s.z0 !== undefined && cam.z + (mi - cam.z) * (a0 / L) < s.z0 - (tenu ? 0.1 : 0)) continue;
      if (a >= 0 && s.z > cam.z + (mi - cam.z) * (a / L) + seuil) return true;
    }
  }
  return false;
}

/** Solides posés pour la vue seulement (chalets de Noël : on ne les heurte qu'à pied, ils ne sont pas dans `SOLIDS`). */
export const OCCULTE: SolidShape[] = [];
/** Piles du portail de la Madeleine : dessinées à côté de leur grille, elles ne sont pas dans les obstacles et cachaient le joueur (T425). */
const PILES: SolidShape[] = [-5, 5].map(x => ({ kind: 'box', x, y: 492, hw: 0.5, hh: 0.5, z: 2.8, tag: 'pile' }));

/** T1386 : le pavillon de l'escalier sur la terrasse de l'Arc, au-dessus de son toit dessiné (etoile_sommet.py). Regardé et compté comme un
 *  obstacle seulement quand le joueur est là-haut : rien ne s'y ouvre alors sous la terrasse (`solDevant`), dont les dalles restent. */
const EDICULE: SolidShape[] = [{ kind: 'box', x: ESCALIER.x, y: ESCALIER.y - 0.24, hw: 1.18, hh: 1.74, z0: ARC.haut, z: ARC.haut + 2.6, tag: 'edicule' }];
const surArc = (j: P3): boolean => j.z > ARC.haut - 0.1 && surTerrasse(j.x, j.y);
/** T1387 : les dalles restent jusqu'au bout du fondu quand il quitte la terrasse (saut), tant que la caméra est au-dessus d'elle. T1388 : à l'aplomb de
 *  celle-ci, pas seulement plus haut : téléporté sur un relief au-dessus de 49,54 m, vue bouchée, le maintien restait collé. */
let dalles = false;

/** La vue : avant, droite et haut de la caméra (unitaires, repère de la simulation), demi-ouvertures (tangentes). */
export interface Vue { f: P3; r: P3; u: P3; tx: number; ty: number }
// obstacles à portée de la caméra, réutilisés d'une image à l'autre
const PRES: SolidShape[] = [];
/** Profondeur de vue à laquelle le rayon entre dans le solide dressé (0 si la caméra est dedans), ou Infinity. */
function entreeRayon(s: SolidShape, c: P3, dx: number, dy: number, dz: number, m: number): number {
  // tranche en hauteur : du sol (ou du dessous, B610) au sommet
  let t0 = 0, t1 = Infinity; const bas = s.z0 ?? 0;
  if (Math.abs(dz) < 1e-9) { if (c.z < bas || c.z > s.z + m) return Infinity; } else { const a = (bas - c.z) / dz, b = (s.z + m - c.z) / dz; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)); }
  if (s.kind === 'circle') {
    const px = c.x - s.x, py = c.y - s.y, A = dx * dx + dy * dy, B = px * dx + py * dy, C = px * px + py * py - (s.r + m) * (s.r + m);
    if (A < 1e-12) { if (C > 0) return Infinity; } else { const D = B * B - A * C; if (D < 0) return Infinity; const q = Math.sqrt(D); t0 = Math.max(t0, (-B - q) / A); t1 = Math.min(t1, (-B + q) / A); }
  } else {
    const pu = boxU(s, c.x, c.y), pv = boxV(s, c.x, c.y), du = boxU(s, c.x + dx, c.y + dy) - pu, dv = boxV(s, c.x + dx, c.y + dy) - pv;
    if (Math.abs(du) < 1e-9) { if (Math.abs(pu) > s.hw + m) return Infinity; } else { const a = (-s.hw - m - pu) / du, b = (s.hw + m - pu) / du; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)); }
    if (Math.abs(dv) < 1e-9) { if (Math.abs(pv) > s.hh + m) return Infinity; } else { const a = (-s.hh - m - pv) / dv, b = (s.hh + m - pv) / dv; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)); }
  }
  return t0 <= t1 ? t0 : Infinity;
}
/** T506 : un long mur de rue (terrasse, grille, façade) que la caméra et le joueur longent du même côté remplit la moitié de l'image sans rien
 *  cacher : ouvert, il laissait voir le vide derrière lui sur tout le quai. `LONG` : demi-longueur à partir de laquelle c'est un mur. */
const LONG = 5;
function longe(s: SolidShape, cam: P3, sujet: P3): boolean {
  if (s.kind !== 'box' || !s.tag?.startsWith('zone-')) return false;
  const du = (a: number, b: number, h: number) => Math.abs(a) > h && Math.abs(b) > h && a > 0 === b > 0;
  return (s.hh >= LONG && du(boxU(s, cam.x, cam.y), boxU(s, sujet.x, sujet.y), s.hw)) || (s.hw >= LONG && du(boxV(s, cam.x, cam.y), boxV(s, sujet.x, sujet.y), s.hh));
}
/** La caméra est-elle dans un objet, ou un objet plus large que le cadre en remplit-il une grande part, avant la profondeur de vue
 *  `loin` (le dos du joueur) ? Un fût, un panneau, un camion entier dans l'image n'y suffisent pas. `tenu` : tout est déjà ouvert. */
export function envahit(cam: P3, vue: Vue, loin: number, listes: readonly (readonly SolidShape[])[], tenu: boolean, sujet: P3 | null = null): boolean {
  if (loin <= 0) return false;
  // une fois ouvert, les solides sont grossis : marge en mètres en plus de la marge en rayons
  const m = tenu ? DEVANT.sortie : 0;
  // portée horizontale du plus long rayon
  const portee = loin * Math.sqrt(1 + vue.tx * vue.tx + vue.ty * vue.ty);
  // un mur du jardin que je longe remplit la moitié de l'image sans rien cacher : il ne compte que si la caméra est dedans
  // (de même un palais des Champs-Élysées, T572)
  const mure = !auJardin(cam.x, cam.y) || listes.some(l => dansUnMur(l as unknown as Mur[], cam.x, cam.y));
  let n = 0;
  for (let k = 0; k < listes.length; k++) { const l = listes[k], t = tranchesDe(l);
    for (let j = 0; j < l.length; j += TRANCHE) if (!t || !hors(t, j, cam.x, cam.y, portee)) for (let i = j, fin = Math.min(l.length, j + TRANCHE); i < fin; i++) { const s = l[i], r = portee + (s.kind === 'circle' ? s.r : s.hw + s.hh);
      if (Math.abs(s.x - cam.x) <= r && Math.abs(s.y - cam.y) <= r && !SANS.has(s.tag) && (mure || !TAGS_MUR.has(s.tag)) && (!TAGS_PALAIS.has(s.tag) || s.kind === 'box' && Math.abs(boxU(s, cam.x, cam.y)) < s.hw && Math.abs(boxV(s, cam.x, cam.y)) < s.hh) && !(sujet && longe(s, cam, sujet))) PRES[n++] = s;
    }
  }
  const nx = DEVANT.rayons[0], ny = DEVANT.rayons[1]; let pris = 0, gauche = 0, droite = 0, bas = 0;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const a = ((2 * i + 1) / nx - 1) * vue.tx, b = ((2 * j + 1) / ny - 1) * vue.ty;
    const dx = vue.f.x + vue.r.x * a + vue.u.x * b, dy = vue.f.y + vue.r.y * a + vue.u.y * b, dz = vue.f.z + vue.r.z * a + vue.u.z * b;
    for (let k = 0; k < n; k++) if (entreeRayon(PRES[k], cam, dx, dy, dz, m) < loin) { pris++; if (PRES[k].z < cam.z - 0.5) bas++; if (i === 0) gauche++; else if (i === nx - 1) droite++; break; }
  }
  const h = tenu ? 1 : 0;
  return pris >= DEVANT.envahi[h] * nx * ny && (Math.max(gauche, droite) >= DEVANT.bords[h] || (pris - bas >= DEVANT.traverse[h] * nx * ny && Math.min(gauche, droite) >= 2));
}

/** La caméra est-elle sortie de l'aire de jeu (place et zones ouvertes) ? Ce qui borde l'aire (piles, façades, arcades) n'est pas
 *  dans les obstacles partagés : le joueur ne peut pas y aller, la caméra si. */
export function dehors(cam: P3, sujet: P3, tenu: boolean): boolean {
  return cam.z - sujet.z < DEVANT.ciel && !dansAire(cam.x, cam.y, tenu ? DEVANT.bordAire[1] : -DEVANT.bordAire[0]);
}

/** T425 : ce qui n'est pas l'aire (immeubles des rues, arcades et piles de la place) est un obstacle comme un autre : tout ce qui est devant le
 *  joueur s'ouvre quand la caméra y est, ou qu'un coin s'en dresse entre elle et lui (son axe, ses deux épaules). Pas au jardin, bordé d'arbres. */
export function immeuble(cam: P3, sujet: P3, tenu: boolean): boolean {
  if (auJardin(sujet.x, sujet.y) || cam.z - sujet.z >= DEVANT.ciel) return false;
  if (dehors(cam, sujet, tenu)) return true;
  const m = tenu ? 0 : -DEVANT.bordAire[0], dx = sujet.x - cam.x, dy = sujet.y - cam.y, L = Math.sqrt(dx * dx + dy * dy), n = Math.ceil(L / 0.15);
  // les épaules jusqu'à 1 m de lui : plus près, le mur qu'il longe compterait
  for (let c = -1; c <= 1; c++) for (let k = 1; k < n - (c ? 7 : 1); k++) { const t = k / n, e = c * DEVANT.epaule * t / L; if (!dansAire(cam.x + dx * t - dy * e, cam.y + dy * t + dx * e, m)) return true; }
  return false;
}
/** Le point est-il dans une zone sans voitures (le jardin) ? Ses murs ferment la vue, son bord n'est pas bâti. */
function auJardin(x: number, y: number): boolean {
  const zones = zonesOuvertes(); for (let i = 0; i < zones.length; i++) if (zones[i].pietons && dansZone(x, y, 0, zones[i].aire)) return true;
  return false;
}

/** Jusqu'où l'immeuble qui s'ouvre va dans l'image (T425), dans la direction (dx, dy), par mètre devant la caméra : distance devant elle jusqu'à laquelle tout
 *  part, le mur et `mur[0]` m devant lui (stores, terrasse, jardinières adossées ; 0,2 m sur la place), sans toucher la façade d'en face. Le premier retour dans
 *  l'aire compte, quel que soit son bord : coins, retours et porches compris. Une direction qui n'y revient pas s'ouvre `mur[2]` m derrière le
 *  joueur (à `loin`) ; 0 si elle ne traverse aucun immeuble avant lui. T426 : pareil quand la caméra est dans la rue et qu'un coin s'avance (sous un porche,
 *  le mur restait en travers de l'image). */
// la place du joueur : adossé à un mur, il est plus près du bord que `mur[1]`
const LUI: BoxShape = { kind: 'box', tag: 'joueur', x: 0, y: 0, hw: 0, hh: 0 };
const T0 = new Float32Array(256), T1 = new Float32Array(256), PENTE = new Float32Array(256), MARGE = new Float32Array(256);
/** Pièces des aires ouvertes que les rayons peuvent atteindre (60 m), relevées une fois par image. */
const AIRES: BoxShape[] = [];
function profil(cam: P3, sujet: P3, dx: number, dy: number, loin: number): number {
  const [devant, s, fond] = DEVANT.mur; let n = 0;
  LUI.x = sujet.x; LUI.y = sujet.y; LUI.hw = LUI.hh = s + DEVANT.lui;
  // passages du rayon dans l'aire, au bord rentré de `mur[1]` m : la caméra qui revient dans la rue ne fait pas sauter ce qui se referme
  const boite = (b: BoxShape, marge: number) => {
    const pu = boxU(b, cam.x, cam.y), pv = boxV(b, cam.x, cam.y), du = boxU(b, cam.x + dx, cam.y + dy) - pu || 1e-9, dv = boxV(b, cam.x + dx, cam.y + dy) - pv || 1e-9, hu = b.hw - s, hv = b.hh - s;
    const u0 = (du > 0 ? -hu - pu : hu - pu) / du, u1 = (du > 0 ? hu - pu : -hu - pu) / du, v0 = (dv > 0 ? -hv - pv : hv - pv) / dv, v1 = (dv > 0 ? hv - pv : -hv - pv) / dv, e = Math.max(u0, v0, 0), g = Math.min(u1, v1);
    if (e < g && e < 60 && n < 256) { T0[n] = e; T1[n] = g; MARGE[n] = marge - s; PENTE[n++] = Math.max(0.15, u0 > v0 ? Math.abs(du) : Math.abs(dv)); }
  };
  boite(PLACE, 0.2); for (let i = 0; i < AIRES.length; i++) boite(AIRES[i], devant);
  // bout de l'aire d'un seul tenant depuis `t`
  const bout = (t: number) => { for (let k = 0; k < n; k++) if (T0[k] <= t + 0.01 && T1[k] > t + 0.01) { t = T1[k]; k = -1; } return t; };
  let e = 0, g = 1, m = 0, sort = bout(0);
  // la caméra est dans la rue et un coin s'avance : on s'arrête 15 cm devant le joueur
  if (sort) boite(LUI, s + DEVANT.lui - 0.15);
  while (sort < loin) {
    let t = 60; for (let k = 0; k < n; k++) if (T0[k] > sort + 0.01 && T0[k] < t) { t = T0[k]; g = PENTE[k]; m = MARGE[k]; }
    if (t >= 60 || (e && t > loin + fond)) { if (!e) { e = loin + fond; g = 0; } break; }
    e = t; sort = bout(e);
  }
  return e && g ? Math.min(e + m / g, bout(e)) : e;
}

/** T426 : l'ouverture suit `profil` en fondu, direction par direction. Les directions sont celles du monde (`CAPS` autour de la caméra), pas les colonnes de
 *  l'image : la caméra qui tourne n'emporte pas le fondu avec elle. Pour chacune : tout est parti jusqu'à `PLEIN` m ; de là à `BORD`, une part `PART`, qui
 *  monte (`SENS` 1) ou redescend (−1) ; 0 : posé, les deux distances sont égales. Une cible qui bouge de moins de `suit` m se suit sans fondu ; une
 *  cible qui saute pendant un fondu attend sa fin si la prendre changeait l'image de plus de `pas` d'un coup. */
const COLONNES = 24, CAPS = 144;
const SUIVI = { suit: 0.8, pas: 0.25 };
const PLEIN = new Float32Array(CAPS), BORD = new Float32Array(CAPS), PART = new Float64Array(CAPS), SENS = new Int8Array(CAPS), VU = new Int32Array(CAPS).fill(-9);
let tour = 0;
/** Fait avancer la direction `i` vers la cible `t` (m). */
function suivreCap(i: number, t: number, dt: number): void {
  const { suit, pas } = SUIVI; let lo = PLEIN[i], hi = BORD[i], k = PART[i], s = SENS[i];
  if (!s) { if (Math.abs(t - hi) <= suit && (t > 0) === (hi > 0)) lo = hi = t; else if (t > hi) { hi = t; k = 0; s = 1; } else { lo = t; k = 1; s = -1; } }
  else if (t >= hi - suit) { s = 1; if (t <= hi + suit || k < pas) hi = t; }
  else if (t <= lo + suit) { s = -1; if (t >= lo - suit || k > 1 - pas) lo = t; }
  else if (k < pas) hi = t; else if (k > 1 - pas) lo = t;
  if (s) { k += s > 0 ? dt / DEVANT.monte : -dt / DEVANT.descend; if (k >= 1) { lo = hi; s = 0; } else if (k <= 0) { hi = lo; s = 0; } }
  PLEIN[i] = lo; BORD[i] = hi; PART[i] = k; SENS[i] = s;
}
const LARGEUR_CAP = 2 * Math.PI / CAPS, rang360 = (i: number) => ((i % CAPS) + CAPS) % CAPS;
/** À chaque image où l'immeuble s'ouvre ou se referme : les directions de l'image avancent, puis `out` reçoit, par colonne, (distance où tout est parti, distance
 *  du bord, part entre les deux). Rend la plus grande part ouverte : 0, plus rien à dessiner en trame. */
function suivreProfil(cam: P3, sujet: P3, vue: Vue, large: number, loin: number, ouvre: boolean, dt: number, out: Float32Array): number {
  const h = Math.sqrt(vue.f.x * vue.f.x + vue.f.y * vue.f.y), fx = vue.f.x / h, fy = vue.f.y / h, cap = Math.atan2(fy, fx) / LARGEUR_CAP, bord = Math.atan(large) / LARGEUR_CAP;
  const milieu = Math.round(cap), n = Math.ceil(bord) + 1; let part = 0; tour++;
  AIRES.length = 0; if (ouvre) for (const z of zonesOuvertes()) for (const b of z.aire) { const r = 60 / Math.cos(Math.atan(large)) + b.hw + b.hh; if (Math.abs(b.x - cam.x) < r && Math.abs(b.y - cam.y) < r) AIRES.push(b); }
  // du milieu vers les bords : une direction qui entre dans l'image prend le fondu où en est sa voisine
  for (let c = 0; c <= 2 * n; c++) {
    const j = c & 1 ? (c + 1) >> 1 : -(c >> 1), i = rang360(milieu + j), a = (milieu + j - cap) * LARGEUR_CAP, cos = Math.max(0.2, Math.cos(a)), b = (milieu + j) * LARGEUR_CAP;
    const t = ouvre ? profil(cam, sujet, Math.cos(b) / cos, Math.sin(b) / cos, loin) / cos : 0;
    if (VU[i] !== tour - 1) { const v = rang360(milieu + j - Math.sign(j)), monte = j && VU[v] === tour && SENS[v] > 0; SENS[i] = monte ? 1 : 0; PART[i] = monte ? PART[v] : 0; PLEIN[i] = monte || !dejaOuvert ? 0 : t; BORD[i] = monte || dejaOuvert ? t : 0; if (!monte) suivreCap(i, t, dt); }
    else suivreCap(i, t, dt);
    VU[i] = tour; if (BORD[i] > 0) part = Math.max(part, PLEIN[i] > 0 ? 1 : PART[i]);
  }
  for (let c = 0; c < COLONNES; c++) {
    const a = Math.atan(large * ((2 * c + 1) / COLONNES - 1)), i = rang360(Math.round(cap - a / LARGEUR_CAP)), cos = Math.cos(a);
    out[c * 3] = PLEIN[i] * cos; out[c * 3 + 1] = BORD[i] * cos; out[c * 3 + 2] = SENS[i] ? PART[i] : 1;
  }
  dejaOuvert = part > 0; return part;
}
let dejaOuvert = false;

/** Fondu dans le temps : la part monte en `monte` s quand la vue est bouchée, redescend en `descend` s. */
export function fondre(force: number, bouche: boolean, dt: number): number {
  return Math.max(0, Math.min(1, force + (bouche ? dt / DEVANT.monte : -dt / DEVANT.descend)));
}

/** (T396, B623) Les objets qui s'ouvrent d'un bloc. L'ouverture entière rejetait ce qui est plus près que le dos du joueur : ce qui dépassait
 *  derrière ce plan (rétroviseur, essuie-glaces, passage de roue, bord de l'auvent, ombre posée) restait en l'air. Quand l'un d'eux est devant
 *  l'objectif, tout pixel du décor dans sa boîte part avec lui, à n'importe quelle profondeur. [étiquettes réunies, marges x−, x+, y−, y+, hauteur au-dessus
 *  du plus haut solide] : la marge couvre ce qui est dessiné hors des obstacles (auvent côté ouest du camion, ombre posée côté est). */
export const OBJETS: readonly (readonly [readonly string[], number, number, number, number, number])[] = [
  [['truck'], 1.5, 1, 0.8, 0.8, 1.2], [['scene', 'enceinte'], 0.8, 0.8, 0.8, 0.8, 2], [['shelter'], 0.5, 0.5, 0.4, 0.4, 0.5],
  [['ouv-autocar'], 0.5, 0.5, 0.5, 0.5, 0.5], [['ouv-camionnette'], 0.5, 0.5, 0.5, 0.5, 0.5],
];
export interface Objet { x: number; y: number; hw: number; hh: number; z: number; ca?: number; sa?: number; plein: readonly [number, number, number, number] }
const objets: Objet[] = [];
/** Boîtes des objets (repère de la simulation), relevées une fois sur les obstacles partagés. `plein` : emprise des seuls obstacles. */
export function objetsOuvrants(): readonly Objet[] {
  if (!objets.length) for (const [tags, ox0, ox1, oy0, oy1, oz] of OBJETS) {
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z = 0;
    for (const b of SOLIDS) { if (b.kind !== 'box' || !tags.includes(b.tag)) continue; x0 = Math.min(x0, b.x - b.hw); x1 = Math.max(x1, b.x + b.hw); y0 = Math.min(y0, b.y - b.hh); y1 = Math.max(y1, b.y + b.hh); z = Math.max(z, b.z); }
    if (z) objets.push({ x: (x0 - ox0 + x1 + ox1) / 2, y: (y0 - oy0 + y1 + oy1) / 2, hw: (x1 + ox1 - x0 + ox0) / 2, hh: (y1 + oy1 - y0 + oy0) / 2, z: z + oz, plein: [x0, x1, y0, y1] });
  }
  return objets;
}
const dansPlein = (o: Objet, x: number, y: number) => x > o.plein[0] && x < o.plein[1] && y > o.plein[2] && y < o.plein[3];
/** L'objet que la caméra a devant elle : le segment caméra → joueur le traverse, ou la caméra y est. Aucun si le joueur se tient dedans ou
 *  dessus (la scène s'ouvrirait sous ses pieds) ; il garde alors la règle du dos. */
export function objetDevant(cam: P3, sujet: P3): Objet | null {
  for (const o of objetsOuvrants()) { if (dansPlein(o, sujet.x, sujet.y)) continue;
    let t0 = 0, t1 = 1; const dx = sujet.x - cam.x, dy = sujet.y - cam.y, m = DEVANT.sortie;
    for (const [c, d, a, b] of [[cam.x, dx, o.plein[0] - m, o.plein[1] + m], [cam.y, dy, o.plein[2] - m, o.plein[3] + m]]) {
      if (Math.abs(d) < 1e-9) { if (c < a || c > b) t1 = -1; } else { t0 = Math.max(t0, Math.min((a - c) / d, (b - c) / d)); t1 = Math.min(t1, Math.max((a - c) / d, (b - c) / d)); } }
    if (t0 <= t1) return o;
  }
  return null;
}
/** (T506) Les piliers d'une galerie. Un seul prenait jusqu'à la moitié de l'écran et l'ellipse n'en ouvrait qu'un trou : quand l'un d'eux est entre la caméra
 *  et moi (à une épaule près), toute sa rangée s'ouvre, du sol aux arcs, jusqu'à mon dos. La rangée, pas le pilier : en marchant, rien ne saute de l'un à l'autre.
 *  `ecart` : distance au plus entre deux piliers d'une rangée ; `long` : demi-longueur de ce qui s'ouvre ; `marge` : ce qui dépasse du fût. */
const PILIER = { tag: 'zone-pilier', ecart: 6.5, long: 30, marge: 0.3 } as const;
let rangee: Objet | null = null, partRangee = 0;
export function pilierDevant(cam: P3, sujet: P3, listes: readonly (readonly SolidShape[])[], tenue: Objet | null): Objet | null {
  const dx = sujet.x - cam.x, dy = sujet.y - cam.y, L = Math.sqrt(dx * dx + dy * dy), m = DEVANT.epaule + (tenue ? DEVANT.sortie : 0); if (L < 1) return null;
  let p: BoxShape & { z: number } | null = null, pres = 1e9; const fin = L - DEVANT.epaule;
  const devant = (s: SolidShape) => { const px = s.x - cam.x, py = s.y - cam.y, t = (px * dx + py * dy) / L; return t > -1 && t < fin && Math.abs(px * dy - py * dx) / L < m + (s.kind === 'box' ? Math.min(s.hw, s.hh) : s.r) ? t : 1e9; };
  for (const l of listes) { const r = tranchesDe(l); for (let j = 0; j < l.length; j += TRANCHE) if (!r || !hors(r, j, cam.x, cam.y, 8)) for (let i = j, n = Math.min(l.length, j + TRANCHE); i < n; i++) { const s = l[i];
    if (s.kind === 'box' && s.tag === PILIER.tag && Math.abs(s.x - cam.x) < 8 && Math.abs(s.y - cam.y) < 8) { const t = devant(s); if (t < pres) { pres = t; p = s; } } } }
  if (!p) return null;
  // la rangée tenue le reste tant qu'un de ses piliers est devant
  if (tenue && Math.abs((p.x - tenue.x) * -tenue.sa! + (p.y - tenue.y) * tenue.ca!) < tenue.hh) return tenue;
  let v: SolidShape | null = null, d: number = PILIER.ecart;
  for (const l of listes) { const r = tranchesDe(l); for (let j = 0; j < l.length; j += TRANCHE) if (!r || !hors(r, j, p.x, p.y, PILIER.ecart)) for (let i = j, n = Math.min(l.length, j + TRANCHE); i < n; i++) { const s = l[i];
    if (s !== p && s.tag === PILIER.tag) { const e = Math.hypot(s.x - p.x, s.y - p.y); if (e > 1.5 && e < d) { d = e; v = s; } } } }
  if (!v) return null;
  const ca = (v.x - p.x) / d, sa = (v.y - p.y) / d;
  return { x: p.x, y: p.y, hw: PILIER.long, hh: Math.max(p.hw, p.hh) + PILIER.marge, z: p.z, ca, sa, plein: [0, 0, 0, 0] };
}
// Du pixel (x, y du tampon et profondeur de vue) à la boîte de l'objet ouvert, où elle va de −1 à 1 ; sans objet, tout tombe en 2, dehors.
const BOITE = OUVERT.boite, K = new THREE.Matrix4(), VERS = new THREE.Matrix4();
const viserBoite = (o: Objet | null, monde: THREE.Matrix4, tx: number, ty: number, largeur: number, hauteur: number): void => {
  OUVERT.ombre.value.z = 0;
  if (!o) { BOITE.value.set(0, 0, 0, 2, 0, 0, 0, 2, 0, 0, 0, 2, 0, 0, 0, 1); return; }
  K.set(2 * tx / largeur, 0, -tx, 0, 0, 2 * ty / hauteur, -ty, 0, 0, 0, -1, 0, 0, 0, 0, 1);
  const h = (o.z + 0.3) / 2;   // du sol, ombre posée comprise, au sommet
  const ca = o.ca ?? 1, sa = o.sa ?? 0;
  VERS.set(ca / o.hw, 0, -sa / o.hw, -(o.x * ca + o.y * sa) / o.hw, 0, 1 / h, 0, 0.3 / h - 1, sa / o.hh, 0, ca / o.hh, (o.y * ca - o.x * sa) / o.hh, 0, 0, 0, 1);
  BOITE.value.multiplyMatrices(VERS, monde).multiply(K);
  if (o === rangee) return;
  OUVERT.ombre.value.set(SH.dx * SH.k * o.z / o.hw, -SH.dy * SH.k * o.z / o.hh, force * large, 0);
};
// Centre de l'ellipse (pixels du tampon), inverse de ses rayons ; profondeur du dos du joueur, inverse de la rampe, force,
// part de l'ouverture entière (T290 : hors de l'ellipse aussi).
const ELLIPSE = { value: new THREE.Vector4(0, 0, 1, 1) }, PROF = { value: new THREE.Vector4(0, 1, 0, 0) };
// Hauteur d'un pixel (T423), et sa distance devant la caméra à plat (T425) : (x, y, 1) · xyz × profondeur + w ; de x à la colonne du `profil`
const HAUTEUR = { value: new THREE.Vector4(0, 0, 0, 1) }, AVANT = { value: new THREE.Vector4(0, 0, 1, 0) }, COL = { value: new THREE.Vector4() }, RUE = { value: new Float32Array(COLONNES * 3) };
const f = (v: number) => v.toFixed(3);
/** Rejet par pixel : devant le joueur (profondeur de vue : 1 / gl_FragCoord.w) et dans l'ellipse, ou partout quand tout s'ouvre ;
 *  T425 : ou, de l'intérieur d'un immeuble, jusqu'à la rue (`profil`) ; jamais au ras du sol (T423) ;
 *  trame de `matFondu`. */
export const DEVANT_FRAG = `
	{ vec2 dvE = ( gl_FragCoord.xy - uDevantE.xy ) * uDevantE.zw; float dvQ = dot( dvE, dvE );
	if ( dvQ < 1.0 || uDevantP.w > 0.0 || uDevantC.z > 0.0 || uDevantC.w != 0.0 ) { float dvD = 1.0 / gl_FragCoord.w; vec3 dvR = vec3( gl_FragCoord.xy, 1.0 ) * dvD; float dvH = dot( uDevantH.xyz, dvR ) + uDevantH.w;
		float dvP = uDevantP.z * max( uDevantP.w, 1.0 - smoothstep( ${f(DEVANT.bord)}, 1.0, dvQ ) ) * clamp( ( uDevantP.x - dvD ) * uDevantP.y, 0.0, 1.0 );
		if ( uDevantC.z > 0.0 ) { float dvA = dot( uDevantA.xyz, dvR ); vec3 dvB = uDevantR[ int( clamp( ${f(COLONNES / 2)} + ( gl_FragCoord.x * uDevantC.x + uDevantC.y ) * dvD / dvA, 0.0, ${f(COLONNES - 1)} ) ) ];
			if ( dvA < dvB.y ) dvP = max( dvP, dvA < dvB.x ? 1.0 : dvB.z ); }
		if ( dvH <= ${f(DEVANT.ras)} ) dvP = 0.0;
		if ( uDevantC.w != 0.0 && dvH > ( uDevantC.w > 0.0 ? ${f(DEVANT.dessous)} : ${f(DEVANT.ras)} ) ) { vec3 dvL = abs( ( uDevantO * vec4( dvR, 1.0 ) ).xyz ); if ( max( dvL.x, max( dvL.y, dvL.z ) ) < 1.0 ) dvP = max( dvP, uDevantC.w > 0.0 ? uDevantC.w : dvD < uDevantP.x ? - uDevantC.w : 0.0 ); }
		if ( dvP > 0.0 && fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ) < dvP ) discard; } }`;
/** (T321) Un matériau peut garder pleins une partie de ses pixels : condition GLSL dans `userData.devantSauf` (le couvercle invisible
 *  des bouches de métro, qui tramé laissait passer les flaques de lumière). */
const devantFrag = (m: THREE.Material) => m.userData.devantSauf ? DEVANT_FRAG.replace('dvP > 0.0', `dvP > 0.0 && !( ${m.userData.devantSauf} )`) : DEVANT_FRAG;
/** Part effacée d'un pixel par l'immeuble qui s'ouvre. */
function parRue(x: number, y: number, profondeur: number): number {
  const w = AVANT.value, a = (w.x * x + w.y * y + w.z) * profondeur, c = Math.floor(Math.max(0, Math.min(COLONNES - 1, COLONNES / 2 + (x * COL.value.x + COL.value.y) * profondeur / a)));
  const r = RUE.value; return a < r[c * 3] ? 1 : a < r[c * 3 + 1] ? r[c * 3 + 2] : 0;
}
/** Jumeau du calcul par pixel, pour les tests : part rejetée d'un pixel (x, y du tampon) à la profondeur de vue donnée. */
export function partDevant(x: number, y: number, profondeur: number): number {
  const e = ELLIPSE.value, p = PROF.value, h = HAUTEUR.value, z = (h.x * x + h.y * y + h.z) * profondeur + h.w, ex = (x - e.x) * e.z, ey = (y - e.y) * e.w, q = ex * ex + ey * ey;
  const o = COL.value.w; let boite = 0;
  if (o && z > (o > 0 ? DEVANT.dessous : DEVANT.ras)) { const b = BOITE.value.elements, l = [0, 1, 2].map(i => Math.abs(b[i] * x * profondeur + b[4 + i] * y * profondeur + b[8 + i] * profondeur + b[12 + i])); if (Math.max(...l) < 1) boite = o > 0 ? o : profondeur < p.x ? -o : 0; }
  if (z <= DEVANT.ras) return boite;
  const rue = COL.value.z > 0 ? parRue(x, y, profondeur) : 0; if (q >= 1 && p.w <= 0) return Math.max(rue, boite);
  const t = Math.max(0, Math.min(1, (q - DEVANT.bord) / (1 - DEVANT.bord)));
  return Math.max(rue, boite, p.z * Math.max(p.w, 1 - t * t * (3 - 2 * t)) * Math.max(0, Math.min(1, (p.x - profondeur) * p.y)));
}

type Mat = THREE.Material & { defines?: Record<string, unknown> };
const inscrits: Mat[] = [], connus = new Set<THREE.Material>();
// `pose` : variante demandée ; `rang` : nombre de matériaux déjà passés à la variante tramée (ils basculent par lots)
let pose = false, rang = 0, force = 0, bouche = false, envahi = false, large = 0, parti = false, dos = 0, facade = false, objet: Objet | null = null;
const genre = (m: THREE.Material) => (m as THREE.MeshStandardMaterial).isMeshStandardMaterial || (m as THREE.MeshLambertMaterial).isMeshLambertMaterial || (m as THREE.MeshBasicMaterial).isMeshBasicMaterial;
/** Le matériau peut-il suivre la règle ? Lambert, standard ou sans éclairage (camion, clôtures, autocar), opaque, écrit la profondeur, et pas déjà effacé par instance (T251, T256).
 *  T296 : un matériau transparent qui le demande (`userData.devant === true` : ce qui est peint ou fixé sur un objet du décor, lettrage,
 *  enseigne, ombre posée) la suit aussi, pour partir avec son support. */
export function admis(m: THREE.Material): boolean {
  if (!genre(m) || ((m.transparent || !m.depthWrite) && m.userData.devant !== true) || m.userData.devant === false) return false;
  const c = m.customProgramCacheKey(); return !c.includes('|efface') && !c.includes('aplati');
}
/** Le matériau porte-t-il la variante tramée à cet instant ? */
export const trame = (m: THREE.Material): boolean => m.userData.trame === true;
function marquer(m: THREE.Material, on: boolean): void { if (trame(m) !== on) { m.userData.trame = on; m.needsUpdate = true; } }
const SUFFIXE = /\|devant1?/g, suffixe = (m: THREE.Material) => (trame(m) ? '|devant1' : '|devant');

// Programmes nés pour un matériau inscrit, dont le jumeau reste à demander : matériau, ses `defines` et sa variante à la naissance
const file: { m: Mat; defines: Record<string, unknown> | undefined; trame: boolean; essais: number }[] = [];
let jumelage = false, neuf = false, attente = 0;
const memes = (a: Record<string, unknown> | undefined, b: Record<string, unknown> | undefined) => JSON.stringify(a ?? {}) === JSON.stringify(b ?? {});
function naissance(m: Mat): void {
  if (jumelage || !connus.has(m)) return;
  for (let i = 0; i < file.length; i++) if (file[i].m === m && file[i].trame === trame(m) && memes(file[i].defines, m.defines)) return;
  file.push({ m, defines: m.defines ? { ...m.defines } : undefined, trame: trame(m), essais: 0 }); neuf = true;
}
function accrocher(m: Mat): void {
  if (!m.customProgramCacheKey().includes('|devant')) {
    // `this` : le matériau compilé, qui peut être une copie reprenant ce crochet (photos HD, hd.ts)
    const avant = m.onBeforeCompile, cle = m.customProgramCacheKey;
    m.onBeforeCompile = function (this: Mat, sh, r) {
      avant.call(this, sh, r);
      sh.uniforms.uDevantE = ELLIPSE; sh.uniforms.uDevantP = PROF; sh.uniforms.uDevantO = BOITE; sh.uniforms.uDevantH = HAUTEUR; sh.uniforms.uDevantA = AVANT; sh.uniforms.uDevantC = COL; sh.uniforms.uDevantR = RUE;
      // la feuille de sol des rues déclare déjà la boîte (ombre de l'objet ouvert, T396)
      if (trame(this)) sh.fragmentShader = `uniform vec4 uDevantE; uniform vec4 uDevantP; uniform vec4 uDevantH; uniform vec4 uDevantA; uniform vec4 uDevantC; uniform vec3 uDevantR[ ${COLONNES} ];\n` + (sh.fragmentShader.includes('uniform mat4 uDevantO;') ? '' : 'uniform mat4 uDevantO;\n') + sh.fragmentShader.replace('void main() {', 'void main() {' + devantFrag(this));
      naissance(this);
    };
    m.customProgramCacheKey = function (this: Mat) { return cle.call(this) + suffixe(this); };
  } else {
    // copie dont la clé a été figée avec celle de son modèle (hd.ts) : la variante y est relue à chaque demande
    const fixe = m.customProgramCacheKey;
    m.customProgramCacheKey = function (this: Mat) { return fixe.call(this).replace(SUFFIXE, '') + suffixe(this); };
  }
  connus.add(m); inscrits.push(m); m.needsUpdate = true;
  // le nouveau venu prend la variante en cours : les `rang` premiers inscrits sont tramés
  if (pose) { const k = inscrits.length - 1; inscrits[k] = inscrits[rang]; inscrits[rang++] = m; marquer(m, true); } else marquer(m, false);
}
const boite = new THREE.Box3();
function dresse(o: THREE.Mesh): number {
  const g = o.geometry; if (!g.boundingBox) g.computeBoundingBox(); const b = g.boundingBox!;
  if ((o as THREE.InstancedMesh).isInstancedMesh) return b.max.y - b.min.y;
  o.updateWorldMatrix(true, false); boite.copy(b).applyMatrix4(o.matrixWorld);
  // T456 : ce qui est tout entier sous `dessous` (le sol lointain) n'est jamais rejeté (DEVANT_FRAG) : pas de variante à lier
  return boite.max.y <= DEVANT.dessous ? 0 : boite.max.y - boite.min.y;
}
/** Met hors de la règle tout ce que le constructeur `f` ajoute à la scène, pendant sa construction et plus tard (le paquet des
 *  personnes arrive après le départ) : `f` reçoit la scène, vue à travers un relais qui marque ce qu'on lui ajoute. On ne voit
 *  jamais à travers les personnes ni les voitures. */
export function horsDevant<T>(scene: THREE.Scene, f: (scene: THREE.Scene) => T): T {
  const ajouter = (...o: THREE.Object3D[]) => { for (const x of o) x.userData.devant = false; scene.add(...o); return relais; };
  const relais: THREE.Scene = new Proxy(scene, {
    get: (t, k) => { if (k === 'add') return ajouter; const v = Reflect.get(t, k) as unknown; return typeof v === 'function' ? (v as (...a: unknown[]) => unknown).bind(t) : v; },
    set: (t, k, v) => Reflect.set(t, k, v),
  });
  return f(relais);
}
/** Inscrit les matériaux du décor sous `racine` (sans effet sur ceux qui le sont déjà) ; rend le nombre de nouveaux venus. */
export function inscrire(racine: THREE.Object3D): number {
  let n = 0;
  const voir = (o: THREE.Object3D) => {
    if (o.userData.devant === false) return;
    const me = o as THREE.Mesh;
    if (me.isMesh && me.geometry) for (const m of Array.isArray(me.material) ? me.material : [me.material]) {
      if (!m || connus.has(m) || !admis(m) || !(dresse(me) > DEVANT.plat)) continue;
      accrocher(m); n++;
    }
    for (let i = 0; i < o.children.length; i++) voir(o.children[i]);
  };
  voir(racine);
  return n;
}
/** T736 : retire de la règle un matériau qu'on libère en cours de partie (devanture proche) : la liste le garderait, et ses textures avec lui. */
export function desinscrire(m: THREE.Material): void {
  let i = inscrits.indexOf(m); if (i < 0) return;
  // les `rang` premiers restent les tramés
  if (i < rang) { inscrits[i] = inscrits[--rang]; i = rang; }
  inscrits[i] = inscrits[inscrits.length - 1]; inscrits.pop(); connus.delete(m); parMat.delete(m);
  for (let k = file.length - 1; k >= 0; k--) if (file[k].m === m) file.splice(k, 1);
}
/** Une copie d'un matériau inscrit, posée en cours de route (photos HD), suit la même règle. */
export function suivre(m: THREE.Material): void { if (!connus.has(m) && admis(m) && m.customProgramCacheKey().includes('|devant')) accrocher(m); }
/** Le matériau suit-il la règle ? */
export const tramable = (m: THREE.Material): boolean => connus.has(m);
/** Le temps de `f`, tous les inscrits portent la variante tramée (ou l'ordinaire) : compilation et image forcée du chargement. */
export function avecTrame<T>(on: boolean, f: () => T): T {
  const avant = inscrits.map(trame);
  inscrits.forEach(m => marquer(m, on));
  try { return f(); } finally { inscrits.forEach((m, i) => marquer(m, avant[i])); }
}

const ESSAIS = 40, PATIENCE = 15, parMat = new Map<THREE.Material, THREE.Mesh[]>(), sorte = (o: THREE.Mesh) => { const im = o as THREE.InstancedMesh, g = o.geometry;
  return [!!im.isInstancedMesh, !!im.instanceColor, g.attributes.color?.itemSize, !!g.attributes.tangent, Object.keys(g.morphAttributes).length, o.receiveShadow].join(); };
/** À chaque image : demande le jumeau (l'autre variante, mêmes `defines`) des programmes nés depuis la dernière fois, et les deux
 *  variantes pour chaque sorte de maillage qui porte le matériau, pendant `budget` ms au plus (un au moins). Un matériau qu'aucun maillage de la scène
 *  ne porte encore (photos en cours de pose, zone en chantier) attend : un essai toutes les `PATIENCE` images, `ESSAIS` au plus.
 *  Rien quand la file est vide. */
export function jumeler(renderer: THREE.WebGLRenderer, camera: THREE.Camera, scene: THREE.Scene, budget = 3): number {
  // scène cachée (l'image du départ que rien ne dessine, boucle.ts) : `compile` n'y trouverait aucune lumière et lierait des programmes inutiles (T474)
  if (!scene.visible) return 0;
  if (!file.length || (!neuf && ++attente % PATIENCE !== 0)) return 0;
  const t0 = performance.now(); let faits = 0; neuf = false;
  parMat.clear(); for (let i = 0; i < file.length; i++) parMat.set(file[i].m, []);
  scene.traverse(o => { const me = o as THREE.Mesh, l = me.isMesh && !Array.isArray(me.material) ? parMat.get(me.material) : undefined; if (!l) return;
    const s = sorte(me); for (let i = 0; i < l.length; i++) if (sorte(l[i]) === s) return; l.push(me); });
  jumelage = true;
  try {
    for (let i = 0; i < file.length && (faits === 0 || performance.now() - t0 < budget);) {
      const e = file[i], l = parMat.get(e.m)!;
      if (!l.length) { if (++e.essais > ESSAIS) file.splice(i, 1); else i++; continue; }
      const m = e.m, d = m.defines, t = trame(m);
      // les deux variantes, pour chaque sorte de maillage : le programme né ne l'a été que pour l'une d'elles
      m.defines = e.defines;
      try { for (let v = 0; v < 2; v++) { m.userData.trame = v === 0 ? !e.trame : e.trame; for (let k = 0; k < l.length; k++) renderer.compile(l[k], camera, scene); } }
      finally { m.defines = d; m.userData.trame = t; m.needsUpdate = true; }
      file.splice(i, 1); faits++;
    }
    // ce qui reste faute de temps repasse à l'image suivante ; ce qui attend un maillage, plus tard
    for (let i = 0; i < file.length; i++) if (file[i].essais === 0) neuf = true;
  } finally { jumelage = false; parMat.clear(); }
  return faits;
}

const LISTES: (readonly SolidShape[])[] = [];
const VUE: Vue = { f: { x: 1, y: 0, z: 0 }, r: { x: 0, y: -1, z: 0 }, u: { x: 0, y: 0, z: 1 }, tx: 1, ty: 0.5 };
// colonne `i` de la matrice de la caméra (repère du rendu) dans le repère de la simulation
const axe = (a: P3, e: ArrayLike<number>, i: number, signe: number) => { a.x = signe * e[i]; a.y = -signe * e[i + 2]; a.z = signe * e[i + 1]; };
const centre = new THREE.Vector3(), CAM: P3 = { x: 0, y: 0, z: 0 }, SUJ: P3 = { x: 0, y: 0, z: 0 }, CORPS: [number, number] = [0.3, 0.3];
/** T1249 : hauteur sous laquelle rien ne s'ouvre dans un lieu en relief ; 0 ailleurs. C'est le point le plus haut du sol entre la caméra et le joueur :
 *  en descendant un escalier, ce sol est plus haut que lui et, compté depuis 0, il s'ouvrait sur le ciel. Mais si ce sol cache le joueur (la terrasse
 *  au-dessus du mur de soutènement où il s'adosse), c'est le sol du joueur : mur et terrasse s'ouvrent. `falaise` : part de l'un à l'autre, en fondu ;
 *  15 cm de marge pour en revenir. Et 0,2 m de plus (une marche), qui s'annule avec la pente. */
let falaise = 0;
function solDevant(c: P3, j: P3, dt: number): number {
  if (dalles) return ARC.haut + 0.05;
  if (!RELIEFS.length) return 0;
  const bas = Math.max(0, reliefEn(j.x, j.y)), marge = falaise > 0 ? 0.15 : 0; let h = bas, cache = false;
  for (let i = 0; i < 12; i++) {
    const t = i / 12, sol = reliefEn(c.x + (j.x - c.x) * t, c.y + (j.y - c.y) * t); h = Math.max(h, sol);
    if (sol + marge > c.z + (j.z + DEVANT.centre - c.z) * t) cache = true;
  }
  falaise = fondre(falaise, cache, dt); h += (bas - h) * falaise;
  return h + Math.min(0.2, h);
}
/** T1249 : pente du sol en travers du regard (m par m, vers la droite), à mi-chemin du joueur : ce seuil penche avec elle, sinon un escalier vu de biais
 *  s'ouvre du côté où il monte. La plus douce des deux moitiés, 0 si elles se contredisent : un mur d'un seul côté ne compte pas. */
function devers(c: P3, j: P3): number {
  if (!RELIEFS.length) return 0;
  const x = (c.x + j.x) / 2, y = (c.y + j.y) / 2, dx = VUE.r.x * 1.5, dy = VUE.r.y * 1.5, ici = reliefEn(x, y), d = (reliefEn(x + dx, y + dy) - ici) / 1.5, g = (ici - reliefEn(x - dx, y - dy)) / 1.5;
  return d * g <= 0 ? 0 : Math.min(1, Math.abs(d), Math.abs(g)) * Math.sign(d);
}
/** À chaque image, caméra posée et tournée : décide si la vue est bouchée, fait monter ou descendre la trame, bascule les
 *  matériaux (par lots de `parImage`) et vise l'ellipse. `largeur`, `hauteur` : le tampon de dessin, en pixels. */
export function regarderDevant(camera: THREE.PerspectiveCamera, dt: number, largeur: number, hauteur: number): void {
  ouvrirCouronnes(camera.position, dt);
  const s = sujetVise(), zones = zonesOuvertes();
  LISTES.length = 0; LISTES.push(SOLIDS, OCCULTE, PILES); for (let i = 0; i < zones.length; i++) LISTES.push(ranger(zones[i].solides));
  CAM.x = camera.position.x; CAM.y = -camera.position.z; CAM.z = camera.position.y; SUJ.x = s.sujet.x; SUJ.y = -s.sujet.z; SUJ.z = s.sujet.y; CORPS[0] = s.corps.x; CORPS[1] = s.corps.y;
  if (surArc(SUJ)) LISTES.push(EDICULE);
  const auto = CORPS[1] > 1, hc = auto ? DEVANT.tailleAuto : DEVANT.centre;
  camera.updateMatrixWorld(); centre.set(s.sujet.x, s.sujet.y + hc, s.sujet.z).applyMatrix4(camera.matrixWorldInverse);
  // profondeur de vue du joueur ; rien n'est rejeté plus loin que son dos
  const d = -centre.z, loin = d - CORPS[1] * DEVANT.dos, e = camera.projectionMatrix.elements, w = camera.matrixWorld.elements;
  axe(VUE.f, w, 8, -1); axe(VUE.r, w, 0, 1); axe(VUE.u, w, 4, 1); VUE.tx = 1 / e[0]; VUE.ty = 1 / e[5];
  envahi = s.sujet.w > 0 && (envahit(CAM, VUE, loin, LISTES, envahi, SUJ) || obstrue(CAM, SUJ, CORPS, LISTES, envahi, true));
  facade = s.sujet.w > 0 && immeuble(CAM, SUJ, facade);
  // l'ellipse aussi : entre la façade ouverte et lui, une barrière ou une enseigne n'est pas dans les obstacles
  bouche = envahi || facade || (s.sujet.w > 0 && (dehors(CAM, SUJ, bouche) || obstrue(CAM, SUJ, CORPS, LISTES, bouche)));
  force = fondre(force, bouche, dt); large = fondre(large, envahi, dt);
  dalles = surArc(SUJ) || (dalles && (force > 0 || large > 0) && CAM.z > ARC.haut && surTerrasse(CAM.x, CAM.y));
  const plat = Math.sqrt(VUE.f.x * VUE.f.x + VUE.f.y * VUE.f.y), cote = VUE.tx / Math.max(0.1, plat - Math.abs(VUE.f.z) * VUE.ty);
  COL.value.z = facade || COL.value.z > 0 ? suivreProfil(CAM, SUJ, VUE, cote, loin, facade, dt, RUE.value) : 0; pose = bouche || force > 0 || COL.value.z > 0;
  // l'objet ouvert est gardé jusqu'à la fin du fondu de retour, sauf si un autre prend sa place ; le joueur qui monte dessus le rend
  if (!large || (objet && dansPlein(objet, SUJ.x, SUJ.y))) objet = null; else if (envahi) objet = objetDevant(CAM, SUJ) ?? objet;
  const pilier = s.sujet.w > 0 && !auto ? pilierDevant(CAM, SUJ, LISTES, rangee) : null;
  if (pilier && !partRangee) rangee = pilier;
  partRangee = fondre(partRangee, !!pilier && pilier === rangee, dt); if (!partRangee) rangee = null;
  pose ||= partRangee > 0;
  viserBoite(objet ?? rangee, camera.matrixWorld, VUE.tx, VUE.ty, largeur, hauteur); COL.value.w = objet ? force * large : -partRangee;
  parti = large > DEVANT.emporte[parti ? 1 : 0]; dos = loin;
  // bascule par lots : `rang` avance vers tous (tramés) ou recule vers zéro
  for (let k = 0; k < DEVANT.parImage && (pose ? rang < inscrits.length : rang > 0); k++) { if (pose) marquer(inscrits[rang++], true); else marquer(inscrits[--rang], false); }
  if (!pose || d < 0.3) { PROF.value.z = COL.value.w = 0; return; }
  const ppm = e[5] * 0.5 * hauteur / d;
  ELLIPSE.value.set((e[0] * centre.x / d * 0.5 + 0.5) * largeur, (e[5] * centre.y / d * 0.5 + 0.5) * hauteur, 1 / ((DEVANT.rx + (auto ? Math.max(CORPS[0], CORPS[1] * 0.6) : CORPS[0])) * ppm), 1 / ((DEVANT.ry + hc) * ppm));
  // tout ouvert, la coupe est nette : la rampe mouchetait les murs vus en enfilade
  PROF.value.set(loin, 1 / (DEVANT.fin * (1 - large) + 0.005), force, large);
  const pente = devers(CAM, SUJ), ecart = (SUJ.x - CAM.x) * VUE.r.x + (SUJ.y - CAM.y) * VUE.r.y;
  lineaire(HAUTEUR.value, -pente * VUE.r.x, -pente * VUE.r.y, 1, largeur, hauteur).w = CAM.z - solDevant(CAM, SUJ, dt) - Math.max(0, -pente * ecart);
  lineaire(AVANT.value, VUE.f.x / plat, VUE.f.y / plat, 0, largeur, hauteur); COL.value.x = COLONNES * VUE.tx / cote / largeur; COL.value.y = -COLONNES * VUE.tx / cote / 2;
}
/** La composante (x, y, z) d'un point de l'image, par mètre de profondeur : une fonction affine du pixel. */
function lineaire(v: THREE.Vector4, x: number, y: number, z: number, largeur: number, hauteur: number): THREE.Vector4 {
  const r = (x * VUE.r.x + y * VUE.r.y + z * VUE.r.z) * VUE.tx, u = (x * VUE.u.x + y * VUE.u.y + z * VUE.u.z) * VUE.ty;
  return v.set(2 * r / largeur, 2 * u / hauteur, x * VUE.f.x + y * VUE.f.y + z * VUE.f.z - r - u, 0);
}
/** T296 : ce qui se tient sur un objet ouvert en entier part avec lui. Un point posé en hauteur (`z` m au-dessus du sol : une
 *  chanteuse sur sa scène) est-il devant le dos du joueur alors que tout y est ouvert ? Qui le dessine le cache alors : personne ne
 *  reste debout en l'air. État de la dernière image regardée ; hystérésis sur la part de l'ouverture (`DEVANT.emporte`). */
export function emporte(x: number, y: number, z: number): boolean {
  if (parti && objet && z > 0 && dansPlein(objet, x, y)) return true;   // (T396) sur le plancher de l'objet ouvert (le vendeur) : il part avec lui, où qu'il s'y tienne
  return parti && z > DEVANT.plat && (x - CAM.x) * VUE.f.x + (y - CAM.y) * VUE.f.y + (z + DEVANT.centre - CAM.z) * VUE.f.z < dos;
}
/** Le décor est-il en train de s'ouvrir devant le joueur (trame posée, même en fondu) ? T391 : ce qui se tenait derrière doit alors être dessiné. */
export const ouvert = (): boolean => pose;
/** Pour les tests et les sondes. */
export function etatDevant(): { objet: Objet | null; bouche: boolean; envahi: boolean; large: number; facade: number; force: number; pose: boolean; trames: number; inscrits: number; file: number } {
  return { objet, bouche, envahi, large, facade: COL.value.z, force, pose, trames: rang, inscrits: inscrits.length, file: file.length };
}
