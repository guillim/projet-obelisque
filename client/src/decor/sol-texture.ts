// Grande texture du sol (T16 D-1, T11) : couleurs, marquages, usure, ombres et occlusion cuites ; texture de détail répétée.
import { agrandir, cadre, type Morceau, type Releve } from './sol-garees';
import * as THREE from 'three';
import { DEUX_ROUES, DR_OMBRE } from '@shared/deux-roues';
import { BALUSTRADES, BLOCKS, CHANTIERS, CHAUSSEES_EST, EDGE, EDGE_LAMPS, HERAS_LINES, ISLETS, LANES, makeProps, PARKED, PK, PLAZA, SCENERY_LAMPS, START_LINE, STATICS, STONE_BLOCKS, surfaceSansSorties as surfaceAt, TRENCH, turnX, turnY, type BoxShape, WORLD } from '@shared/world';
import { G, inPolyXY, rng } from './outils';
import { SH } from '../soleil';
import * as MOS from '@shared/mosaique';
import { ombresScene, STAGE } from '@shared/concert';
import { OSM_FOUNTAINS, OSM_ISLAND } from '@shared/map-data';
import { TREES } from './arbres';
import { piedFeuillage } from './feuillage';
import { MUR_BATI } from './mur';
import { peindreCaniveaux, peindreSolVie, TROTTOIRS } from '../sol-vie';
import { PELLES } from '../temporaire';
import { masqueAires, masqueCalepin, peindreAires, masqueObelisque, peindreCalepin, peindreObelisque, peindreTabliers } from './calepinage';
import { peindreVecu, tronconner } from './sol-vecu';
import { groundPlanes, planeTexture } from '../ycc';
import { paintBreakup } from '../densite';
import { paintMarks } from '../marks';

// Ombres fines des candélabres (T81), calculées pixel par pixel en pleine résolution : [écart-type en travers au pied et au
// bout (m), couverture au pied et au bout]. Un profil en cloche d'au moins un pixel d'écart-type se relit sans marche
// d'escalier ni perles ; il s'élargit et s'éclaircit avec la distance au fût (la pénombre). Grands candélabres, puis ceux de 5 m.
const FUT_GRAND = [0.14, 0.26, 0.95, 0.55], FUT_PETIT = [0.105, 0.17, 0.85, 0.5];
/** B306 (T172) — mâts des projecteurs LED (`MATS_LED`, 8,2 m, fût conique de 20 à 11 cm) : même calcul que les candélabres,
 *  fût plus mince donc ombre plus légère ; la traverse et ses trois projecteurs font la tache du bout. */
export const MAT_LED_H = 8.2, FUT_MAT = [0.105, 0.2, 0.8, 0.45];
/** B306 — paquets de barrières Vauban rangées debout (`VAUBAN_PILES`) : hauteur et part du soleil arrêtée par les lames
 *  serrées (un treillis, comme les tours de la scène : la moitié). */
export const PILE_H = 1.1, PILE_COUV = 0.5;
/** (T200, B294) Les quatre coins d'une boîte de `STATICS`, tournée ou non (les pavillons le sont depuis T117), élargie de `e` m :
 *  l'ombre portée, l'ombre de contact et les herbes au pied suivent l'emprise que dessine le maillage. */
export const coinsBoite = (b: BoxShape, e = 0): [number, number][] => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]): [number, number] => [b.x + turnX(b, u * (b.hw + e), v * (b.hh + e)), b.y + turnY(b, u * (b.hw + e), v * (b.hh + e))]);
/** Ombre au sol d'un volume droit posé sur l'emprise convexe `coins`, haut de `h` : enveloppe convexe de l'emprise et de son
 *  image décalée de h × k le long du soleil. D'un seul tenant, donc peinte en un remplissage : elle peut porter une couverture
 *  partielle sans se recouvrir elle-même. */
export function ombreVolume(coins: number[][], h: number): [number, number][] {
  const ox = SH.dx * h * SH.k, oy = SH.dy * h * SH.k, P = [...coins, ...coins.map(([x, y]) => [x + ox, y + oy])].sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  const tour = (Q: number[][]) => { const E: number[][] = [];
    for (const p of Q) { while (E.length > 1 && (E[E.length - 1][0] - E[E.length - 2][0]) * (p[1] - E[E.length - 2][1]) - (E[E.length - 1][1] - E[E.length - 2][1]) * (p[0] - E[E.length - 2][0]) <= 0) E.pop(); E.push(p); }
    E.pop(); return E; };
  return [...tour(P), ...tour(P.slice().reverse())].map(([x, y]): [number, number] => [x, y]);
}
/** Hauteur du volume d'ombre d'un pavillon, et recul des herbes folles autour de son pied (m). */
export const PAVILLON_H = 6.4, PAVILLON_HERBES = 0.35;
/** Emprise rectangulaire centrée en (x, y), tournée du cap `cap`, de x0 à x1 le long du cap et de demi-largeur `hw`. */
const emprise = (x: number, y: number, cap: number, x0: number, x1: number, hw: number): number[][] => { const c = Math.cos(cap), s = Math.sin(cap);
  return [[x0, -hw], [x1, -hw], [x1, hw], [x0, hw]].map(([u, v]) => [x + c * u - s * v, y + s * u + c * v]); };
/** B363 (T172) — volumes d'ombre des deux modèles garés (`PARKED.model`, indice de `CAR_MODELS` : 0 SUV, 1 citadine), dans le repère de la voiture
 *  (avant = +x) : [arrière, avant, demi-largeur, hauteur] de la caisse puis du pavillon, tirés des gabarits de `cars.ts`. */
export const GAREE_OMBRE: [number, number, number, number][][] = [
  [[-2.31, 2.32, 0.95, 1.15], [-2.0, 0.9, 0.72, 1.7]],
  [[-1.99, 1.99, 0.86, 1.0], [-1.7, 0.7, 0.66, 1.52]]];
/** Ombres cuites des voitures garées (B363) : elles ne bougent jamais, leur ombre est donc dans le calque du sol comme celle du
 *  mobilier, et se pose sur la chaussée comme sur le dessus d'un trottoir surélevé (la tache étirée, dessinée 3 cm au-dessus
 *  de la chaussée, passait sous la dalle). Deux pièces par voiture. */
export function ombresGarees(): [number, number][][] {
  return PARKED.flatMap(v => GAREE_OMBRE[v.model].map(([x0, x1, hw, h]) => ombreVolume(emprise(v.x, v.y, v.h, x0, x1, hw), h)));
}
// Occlusion de contact cuite dans le sol (T45), par étiquette de `STATICS` : [portée du halo (m), part de lumière retirée au
// contact] ; null : rien (grillages et lisses ajourés, trous, voitures garées qui ont leur contact dynamique, pieds fins traités à part).
const AO_DEFAUT: [number, number] = [0.6, 0.55];
/** Ombre portée cuite des véhicules de la fermeture de l'avenue (T297) : hauteur de leur arête de toit. */
const OMBRE_ENGIN: Record<string, number> = { 'ouv-autocar': 3.05, 'ouv-camionnette': 2.4 };
const AO_SOL: Record<string, [number, number] | null> = { obelisk: [2.0, 0.62], fountain: [1.7, 0.62], pavilion: [1.8, 0.62], lamp: [1.2, 0.6], balustrade: [0.8, 0.55], truck: [0.7, 0.3], scene: [1.2, 0.6],
  enceinte: [0.8, 0.55], 'ouv-autocar': [1.0, 0.66], 'ouv-camionnette': [1.0, 0.66], 'ouv-separateur': [0.5, 0.45], 'ouv-pont': null, 'ouv-ilot': null, 'ouv-grille': null, 'ouv-lisse': null,
  heras: null, chantier: null, tranchee: null, garee: null, edgelamp: null, balpost: null, scooter: null };

// ---------- Sol (T16 D-1) ----------
// Trois matériaux réels et le gravier : pavés en éventail (chaussées), dalles de granit (terre-plein, aires, trottoirs),
// asphalte (quart sud-ouest, rustines, pont, demi-place est en gris clair), gravier compacté (promenade sud, grille des Tuileries).
// La grande texture porte les couleurs, l'usure et les ombres ; un masque basse résolution dit quel matériau de détail
// appliquer (R pavés, V dalles, B asphalte, reste = gravier) et, dans A, le poli des passages de roues sur les pavés, la
// couronne de pavés droits des fontaines sur les dalles, les grandes dalles de la demi-place est sur l'asphalte (T81).
/** (T291) Petites dalles de la texture de détail : écart de ton d'une dalle à l'autre (0,14 avant), part du creux du joint (du plus comblé au plus creux). */
export const DALLE_TON = 0.035, DALLE_JOINT = [0.3, 1] as const;
/** (T291) La toile du sol vécu est ce nombre de fois moins définie que la texture du sol. */
export const VECU_DIV = 4;
/** Usure des files de circulation (T81, montée par T293) : [largeur en m, opacité au plus fort] du film gras dans l'axe et des deux
 *  bandes de roulement polies, plus pâles. À 0,07 et 0,10 d'un bout à l'autre, les pavés devant les palais se lisaient d'un seul gris. */
export const ROULEMENT = { gras: [0.9, 0.24], poli: [0.7, 0.3] } as const;
/** Anciennes files de la chaussée pavée devant le palais est (x, y de la simulation), d'est en ouest : deux tout droit, la
 *  troisième tourne vers la rue Royale. Notre dessin : la demi-place est piétonne depuis 2024, les traces restent. */
export const FILES_PALAIS: readonly (readonly [number, number][])[] = [[[100, 145.6], [60, 145.2], [22, 145.9], [-2, 145.4]], [[100, 151.4], [55, 151.8], [20, 151.2], [8, 153.5]], [[100, 158.2], [50, 157.8], [24, 158.4], [12, 160.5], [8.5, 163.5]]];
export const DETAIL_TILE = 2.4;                       // m couverts par une répétition de la texture de détail
/** Couverture de l'ombre cuite sous les arbres (T81 étape 2) : 1 = ombre pleine d'un mur. */
const OMBRE_ARBRES = 0.89;
/** Damier de la ligne de départ (T159) : côté d'une case en mètres, nombre de rangs, les deux peintures. */
/** (T291) Rustines des chaussées pavées : ton de base et écart tiré (les pavés autour sont à 156), opacité du creux. */
export const RUSTINE = { ton: 136, ecart: 14, creux: 0.1 };
export const DAMIER = { cote: 0.8, rangs: 2, clair: '#eceae2', sombre: '#27262b' };
/** Cases de la ligne de départ sur un canevas à `s` pixels par mètre : [x, y, côté, claire ?] en pixels entiers, pour que chaque
 *  bord tombe entre deux texels. `x0`, `x1` : bouts de la ligne chronométrée, `yc` : son axe, en pixels. Le damier est centré sur
 *  la ligne, n'en dépasse pas, et ne sert qu'au dessin : le chronomètre lit `START_LINE` (`shared/lap.ts`). */
export function casesDepart(s: number, x0: number, x1: number, yc: number): [number, number, number, boolean][] {
  const c = Math.max(1, Math.round(DAMIER.cote * s)), g = Math.ceil(x0), n = Math.floor((x1 - g) / c), px = g + Math.floor((Math.floor(x1) - g - n * c) / 2), py = Math.round(yc - DAMIER.rangs * c / 2);
  const cases: [number, number, number, boolean][] = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < DAMIER.rangs; j++) cases.push([px + i * c, py + j * c, c, (i + j) % 2 === 1]);
  return cases;
}
const MASK_DIV = 3;                            // le masque est 3 fois moins défini que la grande texture (≈ 0,33 m par pixel)
// Zones d'asphalte sombre sur la chaussée (relevés photo 2026, voir docs/details-concorde.md §3)
const ASPHALT_SO: [number, number][] = [[-107, -9], [-36, -9], [-36, -58], [-44, -76], [-66, -98], [-107, -98]];
const FOUNTAIN_RINGS = OSM_FOUNTAINS.map(([x, y, r]) => [x, y, r + 0.1] as const);
export const BIKE_LANES: [number, number, number, number][] = [[-55, 35, -23.2, -21.6], [-15, 16, 24.2, 25.8], [-90, -55, 18.6, 25.4]];

/** Hauteur (m) des objets renversables qui portent une tache d'ombre (T45, maillage `ombres-mobilier`). */
export const PROP_H: Partial<Record<number, number>> = { [PK.POST]: 0.9, [PK.BORNE]: 0.9, [PK.MUSOIR]: 0.95 };
/** Tronçon [début, fin] (m, le long de l'axe du soleil depuis le centre de l'objet) de la tache portée d'un objet de `PROP_H`
 *  qui tombe au soleil ; null : entièrement dans l'ombre cuite, pas de tache. */
type Portee = readonly [number, number] | null;
/** `map` : luminance (R) et couverture d'ombre cuite (V, T81) ; `chroma` : les deux chrominances à demi-résolution. */
export type Groundmaps = { map: THREE.DataTexture; chroma: THREE.DataTexture; mask: THREE.DataTexture; tufts: [number, number][]; portees: Portee[]; releve: Releve };   // touffes d'herbe ; index de makeProps()
/** Ombre cuite reçue par les personnes (T74) : la couche des ombres de la place gardée en petite texture d'un canal (255 = ombre,
 *  un quart de la résolution du sol), lue par sommet dans leurs matériaux (personnages/materiaux.ts). Noire avant la peinture du sol. */
export const OMBRE_U: { value: THREE.DataTexture } = { value: new THREE.DataTexture(new Uint8Array([0]), 1, 1, THREE.RedFormat) };
OMBRE_U.value.needsUpdate = true;
function ombreTexture(sc: HTMLCanvasElement): THREE.DataTexture {
  const w = sc.width >> 1, h = sc.height >> 1, c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true })!; g.imageSmoothingEnabled = true; g.drawImage(sc, 0, 0, w, h);
  const px = g.getImageData(0, 0, w, h).data, d = new Uint8Array(w * h); for (let i = 0; i < d.length; i++) d[i] = px[i * 4 + 3];
  const t = new THREE.DataTexture(d, w, h, THREE.RedFormat); t.unpackAlignment = 1; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; c.width = c.height = 0;
  return t;
}
/** D'un bloc (essais) ; le jeu suit `peindreSol`, qui rend la main entre deux couches (T444). */
export function groundTextures(maxSize: number): Groundmaps { const g = peindreSol(maxSize); let r = g.next(); while (!r.done) r = g.next(); return r.value; }
export function* peindreSol(maxSize: number): Generator<undefined, Groundmaps, void> {
  // La place est plus longue (nord-sud) que large : le grand côté de la texture suit l'axe y.
  const H = Math.min(3072, maxSize), W = Math.round(H * WORLD.halfW / WORLD.halfH / 4) * 4;
  const MW = Math.round(W / MASK_DIV), MH = Math.round(H / MASK_DIV);
  const mk = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c.getContext('2d', { willReadFrequently: true })!; };
  const gm = mk(MW, MH), gp = mk(MW, MH);                                   // masque des matériaux, poli des roues
  // Échelles séparées en x et en y : la largeur de la texture est arrondie, une échelle unique décalait le sud de 0,3 à
  // 0,5 m (et différemment entre couleur et masque : bord flou gravier/dallage, revue D-1). Les tailles utilisent s.
  const ctx = (c: G, w: number, h: number) => { const s = w / (WORLD.halfW * 2), sy = h / (WORLD.halfH * 2);
    const X = (x: number) => (x + WORLD.halfW) * s, Y = (y: number) => (WORLD.halfH - y) * sy;
    return { c, s, X, Y,
      poly(pts: readonly [number, number][]) { c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(X(x), Y(y)) : c.moveTo(X(x), Y(y))); c.closePath(); },
      rect(x0: number, x1: number, y0: number, y1: number) { c.beginPath(); c.rect(X(x0), Y(y1), (x1 - x0) * s, (y1 - y0) * sy); },
      // rectangle tourné (centre, longueur, largeur, angle en radians dans le repère de la simulation)
      obox(x: number, y: number, l: number, w: number, a: number) { const ca = Math.cos(a), sa = Math.sin(a), pts: [number, number][] = [];
        for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) pts.push([x + ca * u * l / 2 - sa * v * w / 2, y + sa * u * l / 2 + ca * v * w / 2]);
        this.poly(pts); },
      blob(x: number, y: number, r: number, seed: number) { const rr = rng(seed); c.beginPath();
        for (let k = 0; k < 9; k++) { const a = k / 9 * Math.PI * 2, q = r * (0.65 + rr() * 0.5); k ? c.lineTo(X(x + Math.cos(a) * q), Y(y + Math.sin(a) * q)) : c.moveTo(X(x + Math.cos(a) * q), Y(y + Math.sin(a) * q)); }
        c.closePath(); },
    }; };
  const M = ctx(gm, MW, MH), Pp = ctx(gp, MW, MH), tufts: Groundmaps['tufts'] = [], portees: Portee[] = [];
  const SETT = '#ff0000', SLAB = '#00ff00', ASPH = '#0000ff', GRAVEL = '#000000';
  const walks = TROTTOIRS;
  const onRoad = (x: number, y: number) => surfaceAt(x, y) === 'road' && !inPolyXY(ASPHALT_SO, x, y);
  // Rustines (tranchées rebouchées) et pavés affaissés : tirés une fois, partagés par la couleur et le masque
  const r0 = rng(41), patches: [number, number, number, number, number][] = [];
  // T91 : plus de longues tranchées (4 à 15 m sur 0,6 à 1,2 m, sombres : elles se lisaient comme des planches posées sur les pavés)
  for (let t = 0; patches.length < 10 && t < 2000; t++) {
    const x = -104 + r0() * 208, y = -142 + r0() * 305, l = 1.4 + r0() * 1.8, w = 1.2 + r0() * 1.6;
    const a = (r0() < 0.5 ? 0 : Math.PI / 2) + (r0() - 0.5) * 0.06, ca = Math.cos(a), sa = Math.sin(a);
    if ([[0, 0], [1, 1], [-1, 1], [1, -1], [-1, -1]].every(([u, v]) => onRoad(x + ca * u * l / 2 - sa * v * w / 2, y + sa * u * l / 2 + ca * v * w / 2))) patches.push([x, y, l, w, a]);
  }
  // Devant l'Hôtel de la Marine, les rustines se resserrent (tranchées de réseaux)
  for (let i = 0; i < 5; i++) patches.push([-14 + i * 15 + r0() * 6, 152 + r0() * 9, 1.5 + r0() * 1.5, 1.1 + r0() * 0.9, (r0() - 0.5) * 0.05]);
  const sunk: [number, number, number][] = [];
  for (let t = 0; sunk.length < 30 && t < 3000; t++) { const bad = t % 3 !== 0, x = bad ? -104 + r0() * 84 : -104 + r0() * 208, y = bad ? -142 + r0() * 62 : -142 + r0() * 305;
    if (onRoad(x, y)) sunk.push([x, y, 0.25 + r0() * 0.45]); }

  // --- Masque ---
  gm.fillStyle = SETT; gm.fillRect(0, 0, MW, MH);
  gm.fillStyle = ASPH; M.poly(ASPHALT_SO); gm.fill();
  M.rect(-EDGE.bridgeHalf, EDGE.bridgeHalf, -WORLD.halfH, EDGE.south); gm.fill();
  for (const [x, y, l, w, a] of patches) { M.obox(x, y, l, w, a); gm.fill(); }
  for (const [x0, x1, y0, y1] of BIKE_LANES) { M.rect(x0, x1, y0, y1); gm.fill(); }
  gm.fillStyle = SLAB; for (const w of walks) { M.rect(...w); gm.fill(); }
  gm.fillStyle = GRAVEL; M.rect(-WORLD.halfW, -EDGE.bridgeHalf, -WORLD.halfH, EDGE.south - 4.5); gm.fill(); M.rect(EDGE.bridgeHalf, WORLD.halfW, -WORLD.halfH, EDGE.south - 4.5); gm.fill();
  M.rect(EDGE.east, WORLD.halfW, -EDGE.gateHalf, EDGE.gateHalf); gm.fill();
  gm.fillStyle = ASPH; M.poly(PLAZA); gm.fill();
  gm.fillStyle = SLAB; for (const b of [...ISLETS, ...BLOCKS, OSM_ISLAND]) { M.poly(b); gm.fill(); }
  // Poli : deux traces de roues par file, plus marquées au milieu des chaussées pavées
  yield;
  gp.fillStyle = '#000'; gp.fillRect(0, 0, MW, MH);
  gp.lineJoin = 'round'; gp.lineWidth = 0.5 * Pp.s; gp.strokeStyle = 'rgba(255,255,255,0.75)';
  for (const l of LANES) for (const side of [-0.8, 0.8]) { gp.beginPath();
    for (let i = 0; i <= l.n; i++) { const k = i % l.n, x = l.x[k] - Math.sin(l.h[k]) * side, y = l.y[k] + Math.cos(l.h[k]) * side; if (i) gp.lineTo(Pp.X(x), Pp.Y(y)); else gp.moveTo(Pp.X(x), Pp.Y(y)); }
    gp.stroke(); }
  // Hors chaussée, pas de poli (les voies passent parfois au ras d'un trottoir)
  // T81 : A sur l'asphalte = les grandes dalles de la demi-place est (dessinées par le shader) ; plus de poli sur l'enrobé sombre
  gp.fillStyle = '#000'; Pp.poly(ASPHALT_SO); gp.fill(); Pp.rect(-EDGE.bridgeHalf, EDGE.bridgeHalf, -WORLD.halfH, EDGE.south); gp.fill();
  for (const [x, y, l, w, a] of patches) { Pp.obox(x, y, l + 0.7, w + 0.7, a); gp.fill(); } for (const [x0, x1, y0, y1] of BIKE_LANES) { Pp.rect(x0 - 0.4, x1 + 0.4, y0 - 0.4, y1 + 0.4); gp.fill(); }
  gp.fillStyle = '#fff'; Pp.poly(PLAZA); gp.fill();
  masqueCalepin(M, Pp, SLAB, walks);   // T253 : cours de pavés au pied des bordures, bandes transversales, caniveau central
  gp.fillStyle = '#000'; for (const w of walks) { Pp.rect(...w); gp.fill(); } for (const b of [...ISLETS, ...BLOCKS, OSM_ISLAND]) { Pp.poly(b); gp.fill(); }
  // T501 : chaussées des sorties est, pavée vers la rue de Rivoli, d'enrobé vers le quai
  CHAUSSEES_EST.forEach((p, i) => { gm.fillStyle = i ? ASPH : SETT; M.poly(p); gm.fill(); Pp.poly(p); gp.fill(); });
  // Couronne de pavés en rangs droits autour des fontaines (A sur un dallage : lu comme tel par le shader du sol)
  gp.fillStyle = '#fff'; for (const [x, y, r] of FOUNTAIN_RINGS) { gp.beginPath(); gp.arc(Pp.X(x), Pp.Y(y), (r + 4.8) * Pp.s, 0, 7); gp.arc(Pp.X(x), Pp.Y(y), r * Pp.s, 0, 7, true); gp.fill(); }
  masqueAires(M, Pp);           // T291 (B536) : les cours de T253 sur les aires surélevées de la demi-place est
  masqueObelisque(Pp);          // T253 : les deux cours de pavés autour de l'obélisque
  yield;
  const md = gm.getImageData(0, 0, MW, MH).data, pd = gp.getImageData(0, 0, MW, MH).data, mdata = new Uint8Array(MW * MH * 4);
  for (let j = 0; j < MH; j++) { const src = (MH - 1 - j) * MW * 4, dst = j * MW * 4;           // retournement : ligne 0 = sud (v = 0)
    for (let i = 0; i < MW * 4; i += 4) { mdata[dst + i] = md[src + i]; mdata[dst + i + 1] = md[src + i + 1]; mdata[dst + i + 2] = md[src + i + 2]; mdata[dst + i + 3] = pd[src + i]; } }
  const mask = new THREE.DataTexture(mdata, MW, MH, THREE.RGBAFormat);
  mask.magFilter = THREE.LinearFilter; mask.minFilter = THREE.LinearMipmapLinearFilter; mask.generateMipmaps = true; mask.needsUpdate = true;

  // --- Couleurs, usure et ombres ---
  // (T11) peintes sur une toile, puis rangées en deux textures (ycc.ts) : luminance et chrominance jaune–bleu en pleine résolution,
  // chrominance restante à demi-résolution ; 2,25 octets par texel au lieu de 4. La toile (23 Mo) est rendue aussitôt.
  yield;
  const gcv = document.createElement('canvas'); gcv.width = W; gcv.height = H;
  const ombre = new Uint8Array(W * H);   // couverture d'ombre cuite (ligne 0 en haut, comme la toile)
  const garees: (Omit<Morceau, 'fut' | 'lum'> & { fin: Uint8Array; polys: [number, number][][] })[] = [];
  const gctx = gcv.getContext('2d')!;
  yield* (function* (g: G): Generator<undefined, void, void> {
    const C = ctx(g, W, H), { s, X, Y } = C, poly = C.poly.bind(C);
    // Marbrures basse fréquence : taches douces claires et sombres, pour qu'aucune zone ne soit unie de loin
    const mottle = (n: number, rmin: number, rmax: number, a: number, seed: number, warm = false) => { const r = rng(seed);
      for (let i = 0; i < n; i++) { const x = r() * W, y = r() * H, rad = (rmin + r() * (rmax - rmin)) * s, dark = r() < 0.55, gr = g.createRadialGradient(x, y, 0, x, y, rad);
        const col = dark ? (warm ? '60,48,36' : '30,30,34') : (warm ? '255,240,210' : '235,235,240');
        gr.addColorStop(0, `rgba(${col},${a * (0.4 + r() * 0.6)})`); gr.addColorStop(1, `rgba(${col},0)`); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); } };
    // Chaussée : pavés de granit gris en éventail
    g.fillStyle = '#9c9b88'; g.fillRect(0, 0, W, H);   // T91 : un peu plus sombre (#a3a28e), la chaussée se détache du dallage
    mottle(260, 3, 14, 0.045, 21);   // T81 : marbrures à peine visibles (à 0,10 elles se lisaient en camouflage) ; la variété vient des pierres
    yield;
    // Zone « pavés en mauvais état » du sud-ouest : plus sombre, plus sale
    g.save(); C.rect(-WORLD.halfW, -21, -WORLD.halfH, -80); g.clip(); mottle(70, 2, 7, 0.07, 22, true); g.restore();
    // Asphalte sombre (quart sud-ouest, pont), rustines plus claires ou plus fraîches. T291 : la bande d'enrobé de 80 × 8,5 m devant
    // l'Hôtel de la Marine est retirée : un rectangle sombre à bords nets posé sur les pavés, un bloc noir la nuit ; la chaussée y est pavée
    g.fillStyle = '#726b60'; poly(ASPHALT_SO); g.fill(); C.rect(-EDGE.bridgeHalf, EDGE.bridgeHalf, -WORLD.halfH, EDGE.south); g.fill();
    g.save(); poly(ASPHALT_SO); g.clip(); mottle(40, 2, 8, 0.05, 23);
    // reprises d'enrobé plus sombres, découpées à la scie : bords droits, joint de bitume (T81 : c'étaient des taches rondes)
    const ra = rng(24); for (let i = 0; i < 9; i++) { g.fillStyle = 'rgba(46,46,50,0.2)'; C.obox(-100 + ra() * 60, -90 + ra() * 80, 2 + ra() * 5, 1.2 + ra() * 2, ra() < 0.5 ? 0 : Math.PI / 2); g.fill(); g.lineWidth = 0.08 * s; g.strokeStyle = 'rgba(25,25,28,0.4)'; g.stroke(); }
    g.restore();
    const rp = rng(25);
    // T291 : une rustine a le ton de ses voisins (`RUSTINE` ; 116 à 142 sur des pavés à 156 : des rectangles sombres), un joint scié
    // fin entre deux liserés de poussière claire (le bord usé) et un creux à peine plus sombre vers son milieu (elle s'affaisse)
    for (const [x, y, l, w, a] of patches) { const v = RUSTINE.ton + Math.floor(rp() * RUSTINE.ecart); g.fillStyle = `rgb(${v + 8},${v + 5},${v - 8})`; C.obox(x, y, l, w, a); g.fill();
      g.lineWidth = 0.24 * s; g.strokeStyle = 'rgba(206,200,182,0.1)'; g.stroke(); g.lineWidth = 0.05 * s; g.strokeStyle = 'rgba(44,44,48,0.28)'; g.stroke();
      const rc = Math.max(l, w) * 0.5 * s, gr = g.createRadialGradient(X(x), Y(y), 0, X(x), Y(y), rc); gr.addColorStop(0, `rgba(40,38,36,${RUSTINE.creux})`); gr.addColorStop(1, 'rgba(40,38,36,0)');
      g.save(); C.obox(x, y, l, w, a); g.clip(); g.fillStyle = gr; g.fillRect(X(x) - rc, Y(y) - rc, 2 * rc, 2 * rc); g.restore(); }
    // Pavés affaissés ou manquants rebouchés : petites taches sombres, et leur auréole d'eau croupie
    for (const [i, [x, y, r]] of sunk.entries()) { g.fillStyle = 'rgba(40,38,40,0.07)'; C.blob(x, y, r * 2.2, 100 + i); g.fill(); g.fillStyle = 'rgba(48,46,48,0.55)'; C.blob(x, y, r * 0.8, 200 + i); g.fill(); }
    yield;
    // Pistes cyclables récentes en béton clair
    g.fillStyle = '#b9b09c'; for (const [x0, x1, y0, y1] of BIKE_LANES) { C.rect(x0, x1, y0, y1); g.fill(); }
    // Usure le long des trajets de la circulation (T81) : l'usure suit l'usage. Deux bandes de roulement plus pâles (la pierre
    // et l'enrobé polis par les pneus) et, entre elles, un film gras à peine plus sombre
    g.lineJoin = 'round';
    // T293 : bandes et film vont et viennent le long d'une file (`tronconner`, niveaux 0 à 3) : continus, ils se lisaient comme des rails
    const file = (side: number) => LANES.map(l => Array.from({ length: l.n }, (_, k): [number, number] => [l.x[k] - Math.sin(l.h[k]) * side, l.y[k] + Math.cos(l.h[k]) * side]));
    // devant le palais est aucune file ne passe plus (demi-place piétonne) : les anciennes y ont laissé leurs traces (`FILES_PALAIS`)
    // T1022 (B611) : un niveau plus bas que les files d'aujourd'hui, donc plus rares et au plus aux deux tiers : six bandes pâles s'y lisaient au cordeau
    const ancienne = (side: number) => FILES_PALAIS.map(p => p.map(([x, y], i): [number, number] => { const [ax, ay] = p[Math.max(0, i - 1)], [bx, by] = p[Math.min(p.length - 1, i + 1)], d = Math.hypot(bx - ax, by - ay); return [x - (by - ay) / d * side, y + (bx - ax) / d * side]; }));
    const roulement = ([large, a]: readonly [number, number], rgb: string, side: number, graine: number) => { const tron = tronconner(file(side), true, graine), anc = tronconner(ancienne(side), false, graine + 1); g.lineWidth = large * s;
      for (let q = 1; q < tron.length; q++) { g.strokeStyle = `rgba(${rgb},${(a * q / (tron.length - 1)).toFixed(3)})`; g.beginPath(); for (const m of [...tron[q], ...(anc[q + 1] ?? [])]) m.forEach(([x, y], i) => i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y))); g.stroke(); } };
    roulement(ROULEMENT.gras, '32,26,20', 0, 13); roulement(ROULEMENT.poli, '240,236,226', -0.8, 17); roulement(ROULEMENT.poli, '240,236,226', 0.8, 19);
    peindreCaniveaux(C);   // T46 : crasse et sable du fil d'eau, recouverts ensuite côté dallage
    yield;
    // Trottoirs du pourtour, ouverts devant la rue Royale, le pont, la grille des Tuileries et l'avenue : dalles de granit
    g.fillStyle = '#cbcbb8'; for (const w of walks) { C.rect(...w); g.fill(); }
    g.save(); g.beginPath(); for (const [x0, x1, y0, y1] of walks) g.rect(X(x0), Y(y1), (x1 - x0) * s, (y1 - y0) * s); g.clip(); mottle(160, 2, 8, 0.06, 26, true); g.restore();
    // Promenade sud et entrée des Tuileries : gravier compacté beige, taches de terre sèche et grains clairs (été, T36)
    g.fillStyle = '#cbb88e';
    const grav: [number, number, number, number][] = [[-WORLD.halfW, -EDGE.bridgeHalf, -WORLD.halfH, EDGE.south - 4.5], [EDGE.bridgeHalf, WORLD.halfW, -WORLD.halfH, EDGE.south - 4.5], [EDGE.east, WORLD.halfW, -EDGE.gateHalf, EDGE.gateHalf]];
    for (const r of grav) { C.rect(...r); g.fill(); }
    g.save(); g.beginPath(); for (const [x0, x1, y0, y1] of grav) g.rect(X(x0), Y(y1), (x1 - x0) * s, (y1 - y0) * s); g.clip();
    mottle(90, 1.5, 6, 0.1, 27, true);
    const rl = rng(28); for (let i = 0; i < 26; i++) { g.fillStyle = 'rgba(120,104,78,0.14)'; C.blob(-106 + rl() * 212, -171 + rl() * 24, 0.5 + rl() * 1.4, 300 + i); g.fill(); }
    for (let i = 0; i < 1600; i++) { const v = rl(); g.fillStyle = v < 0.5 ? 'rgba(238,222,180,0.3)' : v < 0.8 ? 'rgba(150,130,96,0.25)' : 'rgba(252,244,216,0.3)';
      g.fillRect(X(-106 + rl() * 212), Y(-148 - rl() * 24), 0.12 * s + 1, 0.09 * s + 1); }
    g.restore();
    // Bordurette de granit à fleur entre gravier et dallage : arête nette (revue D-1)
    g.lineWidth = 0.26 * s; g.strokeStyle = '#7f7a71'; for (const [x0, x1, y0, y1] of grav) g.strokeRect(X(x0), Y(y1), (x1 - x0) * s, (y1 - y0) * s);
    yield;
    // Demi-place est piétonne : revêtement lisse gris clair, traces de pneus pâles des véhicules de service, craie
    g.fillStyle = '#d3d4c2'; poly(PLAZA); g.fill();   // T91 : un peu plus clair (#c7c8b6) : le dallage au soleil est ce que l'image a de plus étendu
    // T81 : plus de traces de pneus sur la demi-place piétonne (aucune voiture n'y passe d'ordinaire), marbrures à peine visibles
    // T91 : la variété du dallage est à l'échelle de 3 à 10 m (marbrures un peu plus franches, chemins d'usure plus clairs là où l'on
    // marche : promenades nord-sud, traversées vers la grille des Tuileries), plus dans la teinte de chaque dalle (± 4 %)
    g.save(); poly(PLAZA); g.clip(); mottle(220, 3, 10, 0.055, 29);
    g.lineCap = g.lineJoin = 'round';
    yield;
    for (const ch of [[[30, -122], [28, -60], [22, 0], [26, 60], [34, 126]], [[60, -126], [64, -60], [70, 0], [66, 70], [60, 130]], [[8, -56], [40, -30], [75, -10], [99, -1]], [[8, 56], [45, 30], [99, 2]]])
      for (const [lw, al] of [[8, 0.035], [5, 0.04], [2.6, 0.045]]) { g.strokeStyle = `rgba(240,240,232,${al})`; g.lineWidth = lw * s;
        g.beginPath(); ch.forEach(([x, y], i) => i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y))); g.stroke(); }
    // (T253 : les douze reprises de revêtement, bandes sombres de 8 à 33 m à bords nets, étaient celles d'un enrobé ; sur un
    // dallage elles se lisaient comme des taches. Ce qui structure la demi-place est peint par calepinage.ts.)
    mottle(120, 0.6, 2.2, 0.05, 34);
    // Marelles et traits de craie (aucun texte)
    g.strokeStyle = 'rgba(250,250,245,0.4)'; g.lineWidth = Math.max(1, 0.05 * s);
    for (const [x, y, a] of [[44, 30, 0.3], [70, -40, 1.9], [30, -96, 0.8]]) { g.save(); g.translate(X(x), Y(y)); g.rotate(-a);
      for (let k = 0; k < 7; k++) { const cx = (k - 3) * 0.6 * s; if (k === 2 || k === 4) { g.strokeRect(cx - 0.3 * s, -0.6 * s, 0.6 * s, 0.6 * s); g.strokeRect(cx - 0.3 * s, 0, 0.6 * s, 0.6 * s); } else g.strokeRect(cx - 0.3 * s, -0.3 * s, 0.6 * s, 0.6 * s); }
      g.restore(); }
    // (gribouillis de craie retirés en D-4 : un trait d'un texel, 25 cm, fait une tache blanche à forme de corps une fois la peinture affûtée en D-2)
    g.restore();
    peindreCalepin(C, walks);   // T253 : bandes de petites dalles, cours de pavés, caniveau central
    g.lineWidth = 0.35 * s; g.strokeStyle = '#7f7a73'; poly(PLAZA); g.stroke();
    // T501 : chaussées des sorties est, par-dessus trottoir, gravier et cours de pavés ; quelques marbrures
    { const rs = rng(501); CHAUSSEES_EST.forEach((p, i) => { g.save(); poly(p); g.fillStyle = i ? '#726b60' : '#9c9b88'; g.fill(); g.clip();
      for (let k = 0; k < 26; k++) { g.fillStyle = rs() < 0.5 ? 'rgba(30,30,34,0.05)' : 'rgba(235,235,240,0.05)'; C.blob(92 + rs() * 15, (i ? -172 : 152) + rs() * (i ? 28 : 20), 0.8 + rs() * 2.4, 5010 + k); g.fill(); }
      g.restore(); }); }
    yield;
    // Refuges, aires d'angle et terre-plein : dalles de granit (le dessin des dalles vient de la texture de détail)
    const slabs = (b: readonly [number, number][], col: string, _edge: string, _wEdge: number) => { g.fillStyle = col; poly(b); g.fill(); };   // le bord est la bordure de granit (D-2)
    for (const b of ISLETS) slabs(b, '#cdcdba', '#958d80', 0.5);
    for (const b of BLOCKS) slabs(b, '#d0d0bc', '#958b78', 0.7);
    slabs(OSM_ISLAND, '#dcdbca', '#968b77', 0.9);   // T91 : terre-plein plus clair que la demi-place (#d3d3bf : tout le sol piéton avait la même teinte)
    peindreAires(C);   // T291 (B536), T399 : travées, rangs et cours de pavés de toutes les aires et du terre-plein, une fois remplis
    // Pavés en rangs droits autour des fontaines : plus clairs, pierres de teintes variées (le dessin vient du détail)
    for (const [x, y, r] of FOUNTAIN_RINGS) { g.save(); g.beginPath(); g.arc(X(x), Y(y), (r + 4.8) * s, 0, 7); g.arc(X(x), Y(y), r * s, 0, 7, true); g.clip();
      g.fillStyle = '#d5d5c2'; g.fillRect(X(x - r - 5), Y(y + r + 5), (r + 5) * 2 * s, (r + 5) * 2 * s); const rr = rng(35 + Math.round(y));
      for (let i = 0; i < 160; i++) { const an = rr() * 7, d = r + rr() * 4.8; const f = rr() < 0.5; g.fillStyle = `rgba(${f ? '90,84,76' : '245,240,228'},${(0.08 + rr() * 0.14) * (f ? 0.4 : 1)})`; C.blob(x + Math.cos(an) * d, y + Math.sin(an) * d, 0.3 + rr() * 0.9, 600 + i); g.fill(); }
      g.restore(); }
    peindreTabliers(C);   // T253 : cours de dalles claires autour de la couronne pavée des fontaines
    yield;
    // Crasse : bord des dallages plus sombre (poussière poussée contre les bordures), auréoles humides, chewing-gums
    g.save(); g.beginPath(); for (const b of [...ISLETS, ...BLOCKS, OSM_ISLAND]) { b.forEach(([x, y], i) => i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y))); g.closePath(); } g.clip();
    mottle(260, 1.5, 6, 0.07, 31, true);
    g.lineWidth = 1.2 * s; g.strokeStyle = 'rgba(60,58,54,0.09)'; for (const b of [...ISLETS, ...BLOCKS, OSM_ISLAND]) { poly(b); g.stroke(); }
    peindreObelisque(C);   // T253 : deux cours de pavés gris entre joints (c'étaient deux traits bruns : une tache)
    const rg = rng(32);
    for (const [cx, cy, rad, n] of [[0, -6, 14, 500], [0, 70, 9, 250], [0, -70, 9, 250], [0, 0, 30, 400]] as const) for (let i = 0; i < n; i++) {
      const a = rg() * 7, d = Math.sqrt(rg()) * rad; g.fillStyle = `rgba(40,36,34,${0.25 + rg() * 0.3})`; g.beginPath(); g.arc(X(cx + Math.cos(a) * d), Y(cy + Math.sin(a) * d), (0.03 + rg() * 0.03) * s, 0, 7); g.fill(); }
    g.restore();
    for (const [x, y] of [...EDGE_LAMPS, ...SCENERY_LAMPS]) { const gr = g.createRadialGradient(X(x), Y(y), 0, X(x), Y(y), 1.3 * s);   // pied des candélabres : salissures
      gr.addColorStop(0, 'rgba(50,44,38,0.22)'); gr.addColorStop(1, 'rgba(50,44,38,0)'); g.fillStyle = gr; g.fillRect(X(x) - 1.3 * s, Y(y) - 1.3 * s, 2.6 * s, 2.6 * s); }
    yield;
    // Marquages réels (T16 D-2) : passages piétons, lignes de voies, couloirs de bus, hachures, bandes podotactiles, fil d'eau
    paintMarks(g, X, Y, s);
    // Ligne de départ à damier (T159) : petites cases nettes, pleines, calées sur les texels (`casesDepart`). Les anciennes, de
    // 2,84 × 1,6 m, à 62 % et mouchetées d'usure, se lisaient comme des dalles sombres en travers du dallage (1,6 × 0,8 m).
    for (const [px, py, c, clair] of casesDepart(s, X(START_LINE.x0), X(START_LINE.x1), Y(START_LINE.y))) { g.fillStyle = clair ? DAMIER.clair : DAMIER.sombre; g.fillRect(px, py, c, c); }
    peindreSolVie(C);
    yield;
    // T291 : crasse vers les bordures, chemins usés, auréoles des bassins, coulures et nappes (sol-vecu.ts). Peints à part sur une
    // toile `VECU_DIV` fois moins définie (0,44 m par pixel : rien n'y est plus fin que 2 m), posée ensuite d'un seul coup : peints
    // en pleine définition, ces traits larges et ces dégradés de 10 m allongeaient la cuisson de plus de moitié (mesure dans decor.md)
    { const vw = Math.round(W / VECU_DIV), vh = Math.round(H / VECU_DIV), gv = mk(vw, vh); peindreVecu(ctx(gv, vw, vh), walks); g.drawImage(gv.canvas, 0, 0, W, H); }
    // T46 : dalles encrassées ou remplacées, taches, gouttes d'huile, reprises de la demi-place, gravier débordant
    // (le grain clair/sombre, 16 000 points, est posé sur les pixels à la fin : voir plus bas)
    yield;
    // Ombres du décor (T36, soleil d'été) : nettes et longues. Dessinées opaques à demi-résolution (0,22 m par pixel : la pénombre
    // d'une ombre de plusieurs mètres) sur un calque de couverture : deux ombres qui se recouvrent n'assombrissent pas deux fois.
    // T81 : ce calque n'est plus peint dans la couleur du sol ; il devient le canal d'ombre de la texture (voir plus bas).
    const q = 2, sc = document.createElement('canvas'); sc.width = W / q; sc.height = H / q;
    const c = sc.getContext('2d', { willReadFrequently: true })!; c.scale(1 / q, 1 / q); c.fillStyle = '#000';
    const futs: [number, number, number, number[]][] = [];   // candélabres : pied, hauteur, profil
    const pg = (pts: number[][]) => { c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(X(x), Y(y)) : c.moveTo(X(x), Y(y))); c.closePath(); c.fill(); };
    const quad = (x: number, y: number, half: number, h: number, tip = half) => { const px = -SH.dy, py = SH.dx, L = h * SH.k;
      pg([[x + px * half, y + py * half], [x - px * half, y - py * half], [x + SH.dx * L - px * tip, y + SH.dy * L - py * tip], [x + SH.dx * L + px * tip, y + SH.dy * L + py * tip]]); };
    const blob = (x: number, y: number, r: number) => { c.beginPath(); c.arc(X(x), Y(y), r * s, 0, 7); c.fill(); };
    // volume droit sur une emprise rectangulaire : l'emprise, son image décalée de h × k et les quatre flancs balayés
    const boxSh = (x: number, y: number, hw: number, hh: number, h: number) => { const ox = SH.dx * h * SH.k, oy = SH.dy * h * SH.k, P = [[x - hw, y - hh], [x + hw, y - hh], [x + hw, y + hh], [x - hw, y + hh]];
      pg(P); pg(P.map(([u, v]) => [u + ox, v + oy]));
      for (let i = 0; i < 4; i++) { const [ax, ay] = P[i], [bx, by] = P[(i + 1) % 4]; pg([[ax, ay], [bx, by], [bx + ox, by + oy], [ax + ox, ay + oy]]); } };
    yield;
    // Arbres des alignements : tronc, puis couronne en amas d'ellipses allongées dans l'axe du soleil ; trouées de soleil ensuite
    { const rt = rng(63), ang = -Math.atan2(SH.dy, SH.dx), st = Math.hypot(1, SH.k), near: [number, number, number][] = [];
      const ell = (x: number, y: number, r: number) => { c.beginPath(); c.ellipse(X(x), Y(y), r * st * s, r * s, ang, 0, 7); c.fill(); };
      const at = (cx: number, cy: number, u: number, v: number): [number, number] => [cx + SH.dx * u * st - SH.dy * v, cy + SH.dy * u * st + SH.dx * v];
      for (const t of TREES) { const Lc = (piedFeuillage(t.sc) + 8 * t.sc) * SH.k, cx = t.x + SH.dx * Lc, cy = t.y + SH.dy * Lc;
        if (Math.abs(cx) > WORLD.halfW + 14 || Math.abs(cy) > WORLD.halfH + 14) continue;
        near.push([cx, cy, t.sc]); quad(t.x, t.y, 0.28 * t.sc, 6 * t.sc, 0.2 * t.sc);
        for (let i = 0; i < 5; i++) { const a = rt() * 7, d = i ? 2.0 * t.sc : 0; ell(...at(cx, cy, Math.cos(a) * d, Math.sin(a) * d), (i ? 2.5 + rt() * 0.6 : 3.0) * t.sc); } }
      c.globalCompositeOperation = 'destination-out';
      for (const [cx, cy, k] of near) for (let i = 0; i < 7; i++) { const a = rt() * 7, d = (1.2 + rt() * 3.2) * k; c.globalAlpha = 0.45 + rt() * 0.4; ell(...at(cx, cy, Math.cos(a) * d, Math.sin(a) * d), (0.22 + rt() * 0.3) * k); }
      // T81 étape 2 (B173) : la voûte laisse passer de la lumière. Son ombre couvre à OMBRE_ARBRES, pas à 100 % comme celle d'un
      // mur (sur les pavés, l'ombre pleine des arbres était plus sombre de 11 niveaux que le voile à 70 % d'avant T81) ; ce qui
      // est peint ensuite (monuments, mobilier) recouvre à 100 %
      c.globalAlpha = 1 - OMBRE_ARBRES; c.fillRect(0, 0, W, H);
      c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; }
    for (const sh of STATICS) {
      if (sh.tag === 'obelisk') { quad(sh.x, sh.y, 4.6, 5.5); quad(sh.x, sh.y, 1.5, 28.5, 0.15); blob(sh.x, sh.y, 6.5); }
      else if (sh.kind === 'circle' && sh.tag === 'fountain') { const k = sh.r / 9.5; quad(sh.x, sh.y, sh.r, 1.3); quad(sh.x, sh.y, 3.4 * k, 5, 3 * k); quad(sh.x, sh.y, 1.6 * k, 8, 1.2 * k); blob(sh.x, sh.y, sh.r + 0.8); }
      else if (sh.tag === 'pavilion' && sh.kind === 'box') { pg(ombreVolume(coinsBoite(sh), PAVILLON_H)); quad(sh.x, sh.y, 1.2, 10, 0.8); blob(sh.x, sh.y, 5.0); }
      else if (sh.tag === 'lamp') { futs.push([sh.x, sh.y, 9.5, FUT_GRAND]); blob(sh.x, sh.y, 1); }
      else if (sh.kind === 'box' && sh.tag === 'balustrade') boxSh(sh.x, sh.y, sh.hw, sh.hh, 1.05);
      else if (sh.tag === 'morris') { quad(sh.x, sh.y, 0.68, 3.5, 0.3); blob(sh.x, sh.y, 0.95); }
      else if (sh.kind === 'box' && sh.tag === 'shelter') boxSh(sh.x, sh.y, sh.hw, sh.hh, 2.5);
      else if (sh.kind === 'box' && sh.tag === 'truck') boxSh(sh.x, sh.y, sh.hw, sh.hh, 2.75);          // camion à crêpes (toit à 2,75 m)
      else if (sh.kind === 'box' && sh.tag in OMBRE_ENGIN) boxSh(sh.x, sh.y, sh.hw - 0.05, sh.hh - 0.1, OMBRE_ENGIN[sh.tag]);
      else if (sh.tag === 'cabine') { quad(sh.x, sh.y, 0.62, 2.4, 0.6); blob(sh.x, sh.y, 1.0); }      // toilettes de chantier (T64a)
      else if (sh.tag === 'mat') futs.push([sh.x, sh.y, MAT_LED_H, FUT_MAT]);                           // mâts LED (B306)
    }
    yield;
    // Mini-pelles (T297) : train de chenilles, capot, cabine (à gauche de l'axe), flèche et godet
    for (const p of PELLES) { const a = p.h + p.tourne, ca = Math.cos(a), sa = Math.sin(a);
      pg(ombreVolume(emprise(p.x, p.y, p.h, -1, 1.25, 0.76), 0.45)); pg(ombreVolume(emprise(p.x, p.y, a, -0.98, 0.75, 0.7), 1.2));
      pg(ombreVolume(emprise(p.x - 0.37 * sa, p.y + 0.37 * ca, a, -0.1, 0.78, 0.36), 2.35)); pg(ombreVolume(emprise(p.x + 0.3 * sa, p.y - 0.3 * ca, a, 0.6, p.portee + 0.25, 0.12), 1)); }
    // Paquets de barrières rangées (B306) : une seule pièce chacun, à demi-couverture
    c.globalAlpha = PILE_COUV;
    for (const sh of STATICS) if (sh.kind === 'box' && sh.tag === 'pile') pg(ombreVolume(emprise(sh.x, sh.y, 0, -sh.hw, sh.hw, sh.hh), PILE_H));
    c.globalAlpha = 1;
    // Deux-roues garés (T325) : avant le relevé de T300, donc dans le calque « sans les voitures »
    for (const b of DEUX_ROUES) for (const [x0, x1, hw, h] of DR_OMBRE) pg(ombreVolume(emprise(b.x, b.y, b.h, x0, x1, hw), h));
    yield;
    // Voitures garées (B363) ; T300 : le calque est relevé autour de chaque place avant et après, pour pouvoir effacer son ombre
    const polys = ombresGarees().map(o => o.map(([x, y]): [number, number] => [X(x) / q, Y(y) / q]));
    const paires = PARKED.map((_, i) => polys.slice(2 * i, 2 * i + 2));
    const cadres = paires.map(p => cadre(p, sc.width, sc.height)), alpha = (k: { x0: number; y0: number; w: number; h: number }) => { const d = c.getImageData(k.x0, k.y0, k.w, k.h).data; return Uint8Array.from({ length: k.w * k.h }, (_, i) => d[i * 4 + 3]); };
    const avant = cadres.map(alpha);
    for (const o of ombresGarees()) pg(o);
    const avec = cadres.map(alpha);
    // Scène du concert (T118 : B98, B228) : toile de fond, tours, poutre et projecteurs, enceintes (shared/concert.ts)
    for (const o of ombresScene(SH.dx, SH.dy, SH.k)) { c.globalAlpha = o.couv; pg(o.pts); }
    c.globalAlpha = 1;
    // Mosaïque de pixels (T64e) : le mur est mince et levé sur deux pieds ; chaque gros pixel plein porte un parallélogramme
    // (son bas et son haut décalés le long du soleil), le vide des coins reste clair ; les pieds et leurs socles à part.
    { const ox = SH.dx * SH.k, oy = SH.dy * SH.k, G = MOS.COLS / MOS.PAS, h = MOS.PAS * MOS.CARREAU;
      for (let gr = 0; gr < MOS.LIGNES / MOS.PAS; gr++) for (let gc = 0; gc < G; gc++) if (MOS.gros(gc, gr)) {
        const a = MOS.colonneXY(gc * MOS.PAS - 0.5), b = MOS.colonneXY((gc + 1) * MOS.PAS - 0.5), z0 = MOS.PIED_H + (MOS.LIGNES - (gr + 1) * MOS.PAS) * MOS.CARREAU, z1 = z0 + h;
        pg([[a.x + ox * z0, a.y + oy * z0], [b.x + ox * z0, b.y + oy * z0], [b.x + ox * z1, b.y + oy * z1], [a.x + ox * z1, a.y + oy * z1]]);
      }
      for (const c of MOS.PIEDS) { const p = MOS.colonneXY(c); quad(p.x, p.y, 0.1, MOS.PIED_H + 0.1, 0.08); blob(p.x, p.y, 0.4); } }
    // T45 : la tache portée d'un potelet ou d'une borne (hors de cette couche : ils tombent) assombrirait une seconde fois le sol
    // déjà dans l'ombre cuite. On lit la couche le long de l'axe de chaque tache (pas de 8 cm) et on n'en garde que le plus long
    // tronçon au soleil ; s'il fait moins de 25 cm, pas de tache. Hors de la texture : au soleil.
    { const od = c.getImageData(0, 0, sc.width, sc.height).data, sw = sc.width, sh2 = sc.height;
      const ombre = (x: number, y: number) => { const i = Math.floor(X(x) / q), j = Math.floor(Y(y) / q); return i >= 0 && j >= 0 && i < sw && j < sh2 && od[(j * sw + i) * 4 + 3] >= 128; };
      for (const p of makeProps()) { const hp = PROP_H[p.kind]; if (!hp) { portees.push(null); continue; }
        const t0 = -2 * p.r, t1 = hp * SH.k, n = Math.ceil((t1 - t0) / 0.08), dt = (t1 - t0) / n; let ia = -1, bi = -1, bj = -2;
        for (let i = 0; i <= n + 1; i++) { const soleil = i <= n && !ombre(p.x + SH.dx * (t0 + i * dt), p.y + SH.dy * (t0 + i * dt));
          if (soleil && ia < 0) ia = i; else if (!soleil && ia >= 0) { if (i - 1 - ia > bj - bi) { bi = ia; bj = i - 1; } ia = -1; } }
        const ta = bi <= 0 ? t0 : t0 + (bi - 0.5) * dt, tb = bj >= n ? t1 : t0 + (bj + 0.5) * dt;
        portees.push(bj >= bi && tb - ta >= 0.25 ? [ta, tb] : null); } }
    yield;
    // (T78) la couche à demi-résolution sert aussi de carte d'ombre aux personnes ; les ombres fines des candélabres (T81) n'y sont pas
    OMBRE_U.value.dispose(); OMBRE_U.value = ombreTexture(sc);
    for (const [x, y] of [...EDGE_LAMPS, ...SCENERY_LAMPS]) futs.push([x, y, 5.0, FUT_PETIT]);
    yield;
    // --- Occlusion ambiante de contact (T45) : le sol s'assombrit au pied de tout ce qui y est posé, soleil ou ombre. Halo en
    // niveaux de gris autour de chaque emprise (le plus sombre l'emporte : deux halos voisins ne s'additionnent pas), dessiné à
    // demi-résolution puis multiplié au sol en une fois. L'emprise elle-même est pleine : sombre sous un véhicule ou un abri.
    { const ao = document.createElement('canvas'); ao.width = W / q; ao.height = H / q;
      const a = ao.getContext('2d')!; a.fillStyle = '#fff'; a.fillRect(0, 0, ao.width, ao.height); a.scale(1 / q, 1 / q); a.globalCompositeOperation = 'darken'; a.lineJoin = 'round';
      const gris = (v: number) => { const n = Math.round(255 * v); return `rgb(${n},${n},${n})`; }, PAS = 6;
      const halo = (trace: () => void, r: number, k: number) => { for (let i = PAS - 1; i >= 0; i--) { const u = 1 - i / PAS; a.strokeStyle = gris(1 - k * u * u); a.lineWidth = 2 * r * (i + 1) / PAS * s; trace(); a.stroke(); } };
      for (const sh of STATICS) { const p = sh.tag in AO_SOL ? AO_SOL[sh.tag] : AO_DEFAUT; if (!p) continue;
        const trace = sh.kind === 'box' ? sh.ca === undefined ? () => { a.beginPath(); a.rect(X(sh.x - sh.hw), Y(sh.y + sh.hh), sh.hw * 2 * s, sh.hh * 2 * s); }
          : () => { a.beginPath(); coinsBoite(sh).forEach(([x, y], i) => i ? a.lineTo(X(x), Y(y)) : a.moveTo(X(x), Y(y))); a.closePath(); } : () => { a.beginPath(); a.arc(X(sh.x), Y(sh.y), sh.r * s, 0, 7); };
        // T396 : la scène est jupée jusqu'au sol, son dessous ne se voit que lorsqu'elle s'ouvre devant le joueur : laissé clair
        halo(trace, p[0], p[1]); a.fillStyle = gris(sh.tag === 'scene' ? 1 : 1 - p[1]); trace(); if (sh.tag === 'scene') a.globalCompositeOperation = 'source-over'; a.fill(); a.globalCompositeOperation = 'darken'; }
      // mur de soutènement des Tuileries, dans le plan du bord est de la texture, de part et d'autre de la grille
      for (const sg of [-1, 1]) halo(() => { a.beginPath(); a.moveTo(X(WORLD.halfW), Y(sg * (EDGE.gateHalf + 2.4))); a.lineTo(X(WORLD.halfW), Y(sg * (EDGE.gateHalf + MUR_BATI))); }, 1.5, 0.5);
      g.globalCompositeOperation = 'multiply';   // si le mode de fusion n'était pas pris en charge, rien n'est posé (sinon le calque blanc recouvrirait le sol)
      if (g.globalCompositeOperation === 'multiply') g.drawImage(ao, 0, 0, W, H);
      g.globalCompositeOperation = 'source-over'; ao.width = ao.height = 0;
      // Pieds fins (fûts, troncs, bornes, potelets, feux, mâts des ballons) : un disque estompé en pleine résolution.
      // Celui d'un objet renversable reste après sa chute : la trace de son scellement.
      const pied = (x: number, y: number, r0: number, r: number, k: number) => { const gr = g.createRadialGradient(X(x), Y(y), r0 * s, X(x), Y(y), (r0 + r) * s);
        gr.addColorStop(0, `rgba(16,14,18,${k})`); gr.addColorStop(1, 'rgba(16,14,18,0)'); g.fillStyle = gr; g.beginPath(); g.arc(X(x), Y(y), (r0 + r) * s, 0, 7); g.fill(); };
      for (const [x, y] of [...EDGE_LAMPS, ...SCENERY_LAMPS]) pied(x, y, 0.2, 0.75, 0.62);
      for (const t of TREES) pied(t.x, t.y, 0.28 * t.sc, 1.1, 0.55);
      // (T81 : 0,40 m et 0,78 au lieu de 0,36 et 0,58 : la tache portée, qui multiplie désormais le sol, fonce moins le pied qu'avant)
      for (const p of makeProps()) if (p.kind !== PK.VAUBAN && p.kind !== PK.DEUX_ROUES) pied(p.x, p.y, p.r, 0.4, 0.78);
      // (T326 : pas de tache de pied gravée pour les trottinettes : une trottinette se déplace quand on la prend ; sa tache de contact est posée à chaque image par jeu/trottinettes.ts)
      for (const sh of STATICS) if (sh.kind === 'circle' && sh.tag === 'balpost') pied(sh.x, sh.y, sh.r * 0.6, 0.5, 0.5);
    }
    yield;
    // --- Couches temporaires (T16 D-6) : dans les emprises, pavés déposés en rectangle, sable et terre à nu, ornières ;
    // autour, boue traînée ; ombre légère des grillages (le fil laisse passer la lumière) et des glissières de la tranchée.
    const rc = rng(61);
    for (const [x0, x1, y0, y1] of CHANTIERS) {
      g.fillStyle = 'rgba(96,84,66,0.22)'; C.rect(x0 - 1.2, x1 + 1.2, y0 - 1.2, y1 + 1.2); g.fill();
      for (let i = 0; i < 8; i++) { g.fillStyle = 'rgba(104,88,66,0.2)'; C.blob(x0 + rc() * (x1 - x0), rc() < 0.5 ? y0 - 0.8 : y1 + 0.8, 0.8 + rc() * 1.4, 720 + i); g.fill(); }
      g.save(); C.rect(x0, x1, y0, y1); g.clip();
      const fx0 = x0 + (x1 - x0) * 0.15, fx1 = x1 - (x1 - x0) * 0.2, fy0 = y0 + (y1 - y0) * 0.2, fy1 = y1 - (y1 - y0) * 0.25;
      g.fillStyle = '#9b8c70'; C.rect(fx0, fx1, fy0, fy1); g.fill();                                      // forme de sable
      for (let i = 0; i < 14; i++) { g.fillStyle = rc() < 0.5 ? 'rgba(122,98,66,0.55)' : 'rgba(170,154,122,0.5)'; C.blob(fx0 + rc() * (fx1 - fx0), fy0 + rc() * (fy1 - fy0), 0.5 + rc() * 1.2, 740 + i); g.fill(); }
      g.strokeStyle = 'rgba(70,62,52,0.6)'; g.lineWidth = 0.12 * s; C.rect(fx0, fx1, fy0, fy1); g.stroke();   // bord net des pavés déposés
      g.strokeStyle = 'rgba(80,68,52,0.35)'; g.lineWidth = 0.3 * s;                                       // ornières de la mini-pelle
      for (const o of [-0.6, 0.6]) { g.beginPath(); g.moveTo(X(x0), Y((y0 + y1) / 2 + o)); g.lineTo(X(x1), Y((y0 + y1) / 2 + o + (rc() - 0.5) * 2)); g.stroke(); }
      g.restore();
      c.globalAlpha = 0.2;
      for (const [ax, ay, bx, by] of [[x0, y0, x1, y0], [x1, y0, x1, y1], [x0, y1, x1, y1], [x0, y0, x0, y1]]) { const L = 2 * SH.k;
        pg([[ax, ay], [bx, by], [bx + SH.dx * L, by + SH.dy * L], [ax + SH.dx * L, ay + SH.dy * L]]); }
    }
    // Plateau du concert (T118) : peint après la carte des personnes, pour que la chanteuse, debout dessus au soleil, n'y lise pas d'ombre
    c.globalAlpha = 1; boxSh(STAGE.x, STAGE.y, STAGE.hw, STAGE.hh, STAGE.z);
    c.globalAlpha = 0.2;
    for (const [ax, ay, bx, by] of HERAS_LINES) { const L = 2 * SH.k; pg([[ax, ay], [bx, by], [bx + SH.dx * L, by + SH.dy * L], [ax + SH.dx * L, ay + SH.dy * L]]); }
    if (TRENCH) { c.globalAlpha = 0.45; const L = 0.8 * SH.k;
      for (const [ax, ay, bx, by] of [[TRENCH.x0 - 0.6, TRENCH.y1 + 0.6, TRENCH.x1 + 0.6, TRENCH.y1 + 0.6], [TRENCH.x1 + 0.6, TRENCH.y0 - 0.6, TRENCH.x1 + 0.6, TRENCH.y1 + 0.6]])
        pg([[ax, ay], [bx, by], [bx + SH.dx * L, by + SH.dy * L], [ax + SH.dx * L, ay + SH.dy * L]]); }
    c.globalAlpha = 0.6;
    for (const [x, y] of STONE_BLOCKS) { const L = 0.6 * SH.k, px = -SH.dy * 0.3, py = SH.dx * 0.3;
      pg([[x - SH.dx * 0.3 + px, y - SH.dy * 0.3 + py], [x - SH.dx * 0.3 - px, y - SH.dy * 0.3 - py], [x + SH.dx * (0.3 + L) - px, y + SH.dy * (0.3 + L) - py], [x + SH.dx * (0.3 + L) + px, y + SH.dy * (0.3 + L) + py]]); }
    c.globalAlpha = 1;
    // T300 : ce qui a été peint après les voitures (scène, grilles) reste dans la base
    for (const [n, k] of cadres.entries()) { const fin = alpha(k); garees.push({ ...k, fin, base: fin.map((v, i) => (v > avec[n][i] + 1 ? v : avant[n][i])), polys: paires[n] }); }
    yield;
    // --- Canal d'ombre (T81). Le calque à demi-résolution est adouci d'un pixel (les bords tracés par la toile se relisaient
    // en dents de scie), agrandi deux fois, puis les ombres fines des candélabres y sont calculées en pleine résolution
    // (le plus sombre l'emporte). Le shader du sol y lit ce qui reste de soleil : aucune teinte d'ombre n'est peinte.
    { const sw = sc.width, sh2 = sc.height, od = c.getImageData(0, 0, sw, sh2).data, A = new Float32Array(sw * sh2), B = new Float32Array(sw * sh2);
      for (let j = 0; j < sh2; j++) for (let i = 0; i < sw; i++) { const o = j * sw + i; A[o] = (od[(o - (i > 0 ? 1 : 0)) * 4 + 3] + 2 * od[o * 4 + 3] + od[(o + (i < sw - 1 ? 1 : 0)) * 4 + 3]) / 4; }
      for (let j = 0; j < sh2; j++) for (let i = 0; i < sw; i++) { const o = j * sw + i; B[o] = (A[o - (j > 0 ? sw : 0)] + 2 * A[o] + A[o + (j < sh2 - 1 ? sw : 0)]) / 4; }
      for (let j = 0; j < H; j++) { const fy = Math.min(sh2 - 1, Math.max(0, (j + 0.5) / q - 0.5)), j0 = Math.floor(fy), j1 = Math.min(sh2 - 1, j0 + 1), ty = fy - j0;
        for (let i = 0; i < W; i++) { const fx = Math.min(sw - 1, Math.max(0, (i + 0.5) / q - 0.5)), i0 = Math.floor(fx), i1 = Math.min(sw - 1, i0 + 1), tx = fx - i0;
          ombre[j * W + i] = (B[j0 * sw + i0] * (1 - tx) + B[j0 * sw + i1] * tx) * (1 - ty) + (B[j1 * sw + i0] * (1 - tx) + B[j1 * sw + i1] * tx) * ty; } }
      sc.width = sc.height = 0;
      const sy = H / (WORLD.halfH * 2);
      for (const [x, y, h, [e0, e1, k0, k1]] of futs) { const L = h * SH.k, m = 1.6, tx = x + SH.dx * (L + 0.5), ty = y + SH.dy * (L + 0.5);
        const i0 = Math.max(0, Math.floor(X(Math.min(x, tx) - m))), i1 = Math.min(W - 1, Math.ceil(X(Math.max(x, tx) + m))), j0 = Math.max(0, Math.floor(Y(Math.max(y, ty) + m))), j1 = Math.min(H - 1, Math.ceil(Y(Math.min(y, ty) - m)));
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const rx = (i + 0.5) / s - WORLD.halfW - x, ry = WORLD.halfH - (j + 0.5) / sy - y, t = rx * SH.dx + ry * SH.dy, u = ry * SH.dx - rx * SH.dy;
          const a = Math.min(1, Math.max(0, t / L)), e = e0 + (e1 - e0) * a, hors = t < 0 ? t : t > L ? t - L : 0;
          // fût, puis lanterne au bout (tache allongée dans l'axe du soleil)
          const fut = (k0 + (k1 - k0) * a) * Math.exp(-(u * u + hors * hors) / (2 * e * e)), dl = t - L - 0.5, lan = k1 * 1.1 * Math.exp(-(dl * dl) / 0.6 - (u * u) / 0.16);
          const v = 255 * Math.max(fut, lan), o = j * W + i; if (v > ombre[o]) ombre[o] = v; } } }
    yield;
    // --- Été (T36) : ni feuilles mortes ni flaques ; herbes folles au pied des murs, poussière claire poussée contre les
    // balustrades, dans les caniveaux et sous les arbres de l'ouest ---
    const rw = rng(51);
    const weeds = (x0: number, y0: number, x1: number, y1: number, n: number) => {
      for (let i = 0; i < n; i++) { const t = rw(), x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t; tufts.push([x, y]);
        for (let k = 0; k < 3 + rw() * 4; k++) { g.fillStyle = ['rgba(86,118,44,0.85)', 'rgba(118,132,54,0.8)', 'rgba(66,96,40,0.85)', 'rgba(170,150,84,0.7)'][Math.floor(rw() * 4)];
          g.fillRect(X(x + (rw() - 0.5) * 0.25), Y(y + (rw() - 0.5) * 0.12), Math.max(1, 0.07 * s), Math.max(1, 0.07 * s)); } } };
    const dust = (x0: number, y0: number, x1: number, y1: number, wd: number) => { const L = Math.hypot(x1 - x0, y1 - y0) || 1, ux = (x1 - x0) / L, uy = (y1 - y0) / L;
      for (let i = 0; i < Math.max(2, L / 0.9); i++) { const t = rw(), o = (rw() - 0.5) * wd * 0.6, cx = x0 + ux * L * t - uy * o, cy = y0 + uy * L * t + ux * o, r = wd * (0.5 + rw() * 0.7);
        const gr = g.createRadialGradient(X(cx), Y(cy), 0, X(cx), Y(cy), r * s); gr.addColorStop(0, 'rgba(232,214,174,0.3)'); gr.addColorStop(1, 'rgba(232,214,174,0)');
        g.fillStyle = gr; g.fillRect(X(cx) - r * s, Y(cy) - r * s, 2 * r * s, 2 * r * s); } };
    for (const [x, y, hw, hh] of BALUSTRADES) {
      const ns = hh > hw, e = ns ? hw + 0.32 : hh + 0.32;
      if (ns) { dust(x - e - 0.2, y - hh, x - e - 0.2, y + hh, 0.8); weeds(x - e + 0.1, y - hh, x - e + 0.1, y + hh, hh * 1.2); weeds(x + e - 0.1, y - hh, x + e - 0.1, y + hh, hh * 0.8); }
      else { dust(x - hw, y - e - 0.2, x + hw, y - e - 0.2, 0.8); weeds(x - hw, y - e + 0.1, x + hw, y - e + 0.1, hw * 1.2); weeds(x - hw, y + e - 0.1, x + hw, y + e - 0.1, hw * 0.8); }
    }
    for (const sh of STATICS) if (sh.tag === 'pavilion' && sh.kind === 'box') { const k = coinsBoite(sh, PAVILLON_HERBES);
      for (let i = 0; i < 4; i++) weeds(k[i][0], k[i][1], k[(i + 1) % 4][0], k[(i + 1) % 4][1], 9); }
    for (const [x, y, r] of OSM_FOUNTAINS) for (let k = 0; k < 40; k++) { const a = rw() * 7; weeds(x + Math.cos(a) * (r + 0.18), y + Math.sin(a) * (r + 0.18), x + Math.cos(a + 0.03) * (r + 0.18), y + Math.sin(a + 0.03) * (r + 0.18), 1); }
    for (const [y0, y1] of [[-EDGE.gateHalf - MUR_BATI, -EDGE.gateHalf], [EDGE.gateHalf, EDGE.gateHalf + MUR_BATI]]) weeds(WORLD.halfW - 0.12, y0, WORLD.halfW - 0.12, y1, 120);
    for (const [y0, y1] of [[EDGE.avenueHalf, WORLD.halfH], [-WORLD.halfH, -EDGE.avenueHalf]]) dust(-WORLD.halfW + 0.9, y0, -WORLD.halfW + 0.9, y1, 1.6);   // trottoir ouest, sous les arbres
    for (const b of [...ISLETS, ...BLOCKS, OSM_ISLAND]) { const cx = b.reduce((a, p) => a + p[0], 0) / b.length, cy = b.reduce((a, p) => a + p[1], 0) / b.length;
      for (let i = 0; i < b.length; i++) { if (rw() > 0.45) continue; const [ax, ay] = b[i], [bx, by] = b[(i + 1) % b.length], mx = (ax + bx) / 2 - cx, my = (ay + by) / 2 - cy, m = Math.hypot(mx, my) || 1;
        dust(ax + mx / m * 0.35, ay + my / m * 0.35, bx + mx / m * 0.35, by + my / m * 0.35, 0.35); } }
    yield;
    // Lumière de fin d'après-midi : un peu plus chaude côté soleil, un peu plus bleue à l'opposé
    const grad = g.createLinearGradient(0, H, W, 0);
    grad.addColorStop(0, 'rgba(255,224,176,0.07)'); grad.addColorStop(1, 'rgba(150,172,210,0.05)');
    g.fillStyle = grad; g.fillRect(0, 0, W, H);
    // Étalonnage du sol (T37) : l'ensemble tiré d'un cran vers le chaud par un aplat multiplié (les marquages blancs deviennent à
    // peine crème). T42 (photos du propriétaire, granit gris bleuté) : aplat moins beige (#f6eee0 → #f8f4ec) et dalles et pavés peints
    // plus gris (rouge −3, vert +5, bleu +2 : le vert entre rouge et bleu, sans virer au mauve sous le ciel) ; le sol reste un granit gris réchauffé par la lumière, pas une peinture beige.
    g.globalCompositeOperation = 'multiply'; g.fillStyle = '#f8f4ec'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over';
  })(gctx);
  yield;
  paintBreakup(gctx, W, H);   // T39 : plaques, reprises d'enrobé, traces de pneus et taches (client/src/densite.ts)
  yield;
  const px = gctx.getImageData(0, 0, W, H).data; gcv.width = gcv.height = 0;
  // Grain (T11) : les mêmes 16 000 points clairs ou sombres à 3 % que speckle(), posés directement sur les pixels (un quart de
  // seconde de moins sur la toile) ; arrondis au pixel, et peints après le reste plutôt qu'au milieu : invisible à cette opacité.
  yield;
  { const r = rng(7), a = 0.03;
    for (let i = 0; i < 16000; i++) { const light = r() > 0.5, x0 = r() * W, y0 = r() * H, x1 = Math.min(W, Math.round(x0 + 1 + r() * 3)), y1 = Math.min(H, Math.round(y0 + 1 + r() * 3)), k = light ? a : a * 1.2;
      for (let y = Math.round(y0); y < y1; y++) for (let x = Math.round(x0); x < x1; x++) { const o = (y * W + x) * 4;
        for (let c = 0; c < 3; c++) px[o + c] = light ? px[o + c] + (255 - px[o + c]) * k : px[o + c] * (1 - k); } } }
  yield;
  const pl = groundPlanes(px, ombre, W, H);
  yield;
  const map = planeTexture(pl.full, W, H, THREE.RGFormat), chroma = planeTexture(pl.half, W / 2, H / 2, THREE.RGFormat, 1);   // basse fréquence : sans filtrage anisotrope
  // T300 : de quoi recomposer l'ombre autour de chaque voiture garée qu'on prend (sol-garees.ts)
  yield;
  const releve: Releve = { polys: garees.map(g => g.polys), morceaux: garees.map(({ fin, polys: _, ...k }) => {
    const L = 2 * k.w, plein = agrandir(fin, k.w, k.h), fut = new Uint8Array(L * 2 * k.h), lum = new Uint8Array(L * 2 * k.h);
    for (let j = 0; j < 2 * k.h; j++) for (let i = 0; i < L; i++) { const x = 2 * k.x0 + i, y = 2 * k.y0 + j, o = j * L + i;
      lum[o] = pl.full[((H - 1 - y) * W + x) * 2]; if (ombre[y * W + x] > plein[o] + 1) fut[o] = ombre[y * W + x]; }
    return { ...k, fut, lum };
  }) };
  return { map, chroma, mask, tufts, portees, releve };
}

// Texture de détail du sol, 512 px pour DETAIL_TILE mètres, un matériau par canal (niveaux de gris, moyenne ramenée
// à 50 % : multipliée par 2 dans le shader, elle est neutre de loin) :
// R pavés de granit en éventail, V dalles de granit 1,2 × 0,6 m à joints décalés, B asphalte, A gravier compacté.
export function detailTexture(): THREE.DataTexture {
  const N = 512, PX = N / DETAIL_TILE, out = new Uint8Array(N * N * 4), ch = [0, 1, 2, 3].map(() => new Float32Array(N * N));
  const hash = (a: number, b: number, c = 0) => { let h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const wrap = (v: number, n: number) => ((v % n) + n) % n;
  // bruit de valeur périodique (période = n cellules sur la tuile), réseau tiré d'avance
  const lattices = new Map<number, Float32Array>();
  const vnoise = (x: number, y: number, n: number, seed: number) => { const key = n * 100 + seed; let L = lattices.get(key);
    if (!L) { L = new Float32Array(n * n); for (let k = 0; k < n * n; k++) L[k] = hash(k % n, (k / n) | 0, seed); lattices.set(key, L); }
    const fx = x / N * n, fy = y / N * n, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy, sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
    const i0 = ix % n, i1 = (ix + 1) % n, j0 = (iy % n) * n, j1 = ((iy + 1) % n) * n;
    return (L[j0 + i0] * (1 - sx) + L[j0 + i1] * sx) * (1 - sy) + (L[j1 + i0] * (1 - sx) + L[j1 + i1] * sx) * sy; };
  // grain par pixel : trois tirages indépendants
  const rnd = rng(77), grains = new Float32Array(N * N * 3); for (let k = 0; k < grains.length; k++) grains[k] = rnd();
  // Pavés en éventail : écailles de 1,2 m de corde, rangées tous les 0,6 m décalées d'une demi-écaille ;
  // dans chaque écaille, pierres de ~10 × 11 cm posées en arcs concentriques
  const FW = 1.2, FR = 0.86, ROWS = Math.round(DETAIL_TILE / (FW / 2)), COLS = Math.round(DETAIL_TILE / FW);
  const ring = 0.1, stoneL = 0.11, joint = 0.009;
  // galets du gravier : un par cellule de 8 px, tirés d'avance
  const GC = 8, GN = N / GC, pebX = new Float32Array(GN * GN), pebY = new Float32Array(GN * GN), pebR = new Float32Array(GN * GN), pebT = new Float32Array(GN * GN);
  for (let c = 0; c < GN * GN; c++) { pebX[c] = hash(c, 1, 21) * GC; pebY[c] = hash(c, 2, 22) * GC; pebR[c] = 1.6 + hash(c, 3, 23) * 3; pebT[c] = 0.3 + hash(c, 4, 24) * 0.7; }
  for (let py = 0; py < N; py++) for (let px = 0; px < N; px++) {
    const x = px / PX, y = py / PX, k = py * N + px, grain = grains[k * 3];
    // — pavés —
    // l'écaille visible est celle de la rangée la plus haute qui contient le point : on descend et on s'arrête à la première
    let bi = 0, bj = 0, bdx = 0, bdy = 0;
    search: for (let j = Math.ceil((y + FR) / (FW / 2)); j >= Math.floor((y - FR) / (FW / 2)); j--) {
      const ox = wrap(j, 2) ? FW / 2 : 0;
      for (let i = Math.floor((x - FR - ox) / FW); i <= Math.ceil((x + FR - ox) / FW); i++) {
        const dx = x - i * FW - ox, dy = y - j * FW / 2;
        if (dx * dx + dy * dy < FR * FR) { bi = i; bj = j; bdx = dx; bdy = dy; break search; }
      }
    }
    const d = Math.sqrt(bdx * bdx + bdy * bdy), th = Math.atan2(bdy, bdx), rk = Math.floor(d / ring), sh = hash(rk, wrap(bi, COLS), wrap(bj, ROWS)) * 7;
    const sp = th * (rk + 0.5) * ring / stoneL + sh, sk = Math.floor(sp);
    const er = Math.min(d - rk * ring, (rk + 1) * ring - d), et = Math.min(sp - sk, sk + 1 - sp) * stoneL;
    const edge = Math.min(er, et, FR - d), round = Math.sqrt(Math.max(0, 0.02 - er) ** 2 + Math.max(0, 0.02 - et) ** 2);
    const id = hash(sk & 1023, rk + 64 * wrap(bi, COLS), wrap(bj, ROWS) + 11), tone = 0.52 + (id - 0.5) * 0.22;
    let v = edge < joint || round > 0.02 - joint ? 0.22 + grain * 0.06 : tone * (0.86 + 0.14 * Math.min(1, (edge - joint) / 0.02)) + (grain - 0.5) * 0.07;
    ch[0][k] = v;
    // — dalles —
    const sj = Math.floor(y / 0.6), off = wrap(sj, 2) ? 0.6 : 0, si = Math.floor((x - off) / 1.2), lx = x - off - si * 1.2, ly = y - sj * 0.6;
    const se = Math.min(lx, 1.2 - lx, ly, 0.6 - ly), sid = hash(wrap(si, COLS * 2), wrap(sj, ROWS * 2), 3);
    const fleck = grains[k * 3 + 1], speck = fleck < 0.05 ? -0.14 : fleck > 0.96 ? 0.08 : 0;
    // T291 : d'une dalle à l'autre le ton bouge à peine (`DALLE_TON` ; ± 7 % avant : huit dalles de trois gris répétées tous les
    // 2,4 m, un carrelage) ; la variété est dans la dalle (nappes de 0,6 m) et dans la cuisson (sol-vecu.ts). Le joint va et vient :
    // creux par endroits, presque comblé ailleurs (bruit de 0,8 m)
    v = 0.53 + (sid - 0.5) * DALLE_TON + speck + (grain - 0.5) * 0.06 + (vnoise(px, py, 16, 5) - 0.5) * 0.05 + (vnoise(px, py, 4, 12) - 0.5) * 0.045;
    if (se < 0.006) v -= (v - 0.24 - grain * 0.05) * (DALLE_JOINT[0] + (DALLE_JOINT[1] - DALLE_JOINT[0]) * Math.min(1, Math.max(0, vnoise(px, py, 3, 13) * 2 - 0.5))); else if (se < 0.016) v *= 0.95;
    // éclat au coin de quelques dalles
    const cxn = Math.min(lx, 1.2 - lx), cyn = Math.min(ly, 0.6 - ly); if (sid > 0.8 && cxn + cyn < 0.05) v = 0.3;
    ch[1][k] = v;
    // — asphalte : granulats clairs sur liant sombre, nappes basse fréquence —
    const ag = grains[((py >> 1) * N + (px >> 1)) * 3 + 2];
    v = 0.48 + (grain - 0.5) * 0.12 + (ag > 0.9 ? 0.12 : ag < 0.06 ? -0.08 : 0) + (vnoise(px, py, 8, 6) - 0.5) * 0.08 + (vnoise(px, py, 32, 8) - 0.5) * 0.05;
    ch[2][k] = v;
    // — gravier : galets de 2 à 8 mm sur sable —
    const gx = Math.floor(px / GC), gy = Math.floor(py / GC); let peb = 0;
    for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) { const c = wrap(gy + oy, GN) * GN + wrap(gx + ox, GN);
      const ddx = px - (gx + ox) * GC - pebX[c], ddy = py - (gy + oy) * GC - pebY[c], rr = pebR[c], dd = ddx * ddx + ddy * ddy;
      if (dd < rr * rr) peb = Math.max(peb, pebT[c] * (1 - Math.sqrt(dd) / rr * 0.5)); }
    ch[3][k] = 0.42 + (grain - 0.5) * 0.12 + peb * 0.3 + (vnoise(px, py, 16, 9) - 0.5) * 0.1;
  }
  for (let c = 0; c < 4; c++) { let m = 0; for (const v of ch[c]) m += v; m /= N * N;
    for (let k = 0; k < N * N; k++) out[k * 4 + c] = Math.max(0, Math.min(255, Math.round(ch[c][k] * 0.5 / m * 255))); }
  const t = new THREE.DataTexture(out, N, N, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  return t;
}
