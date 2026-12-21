// Décor de la place : tout est généré par code (géométrie et textures), aucun fichier externe.
// Artifices de fluidité : ombres du décor peintes dans le sol, une seule petite ombre dynamique qui suit le joueur,
// texture de détail répétée pour la netteté de près, objets répétés instanciés, lointain en volumes simples et plans peints (lointain.ts).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CHANTIERS, HERAS_LINES, STONE_BLOCKS, TRENCH } from '@shared/world';
import { BALUSTRADES, BINS, SLAB_H, BLOCKS, BUS_POLE_LIST, CAMERAS, CAMERAS_DECOR, EDGE, EDGE_LAMPS, groundAt, ISLETS, METRO, MORRIS_COLS, RACKS, SCENERY_LAMPS, SHELTERS, LANES, makeProps, PK, PLAZA, START_LINE, STATICS, surfaceAt, WORLD, type Lane, type Prop } from '@shared/world';
import { OSM_FOUNTAINS, OSM_HORSES, OSM_ISLAND, OSM_REF, OSM_TREES } from '@shared/map-data';
import { kerbGeometry, paintMarks, raisedTops } from './marks';
import { gateArms, tempMeshes, trenchHole, trenchTag, vaubanGeo } from './temporaire';
import { paintBreakup } from './densite';
import { balusterPanels, balusterTexture, flags, grimeMaterial, leafCrown, crownTexture, treeWood, tuftTexture, ventFeuillage, VENT, setSoot, tagQuad, tagTexture } from './saison';
import { stageGeo } from './concert';
import { buildLointain } from './lointain';
import { obeliskTexture, stoneShader } from './pierre';
import { GROUND_GLSL, groundPlanes, planeTexture, YCC_GLSL } from './ycc';
import { OMBRE_CENTRE, OMBRE_RGB, SH } from './soleil';
import { HD_SOL_NORMALE, HD_SOL_PARS, HD_SOL_RUGOSITE, hdInscrire, hdMonu, hdMurShader, hdSolCouleur, hdU } from './hd';
import { aoSol, TACHE, taches } from './contact';
import { arcadesMur, corniche, loggiaMur, mouluresCarrees, reliefPierre } from './facades';
import { basinGeo, candelabra, candelabraFar, consoleLantern, curtainGeo, curtainTexture, fountainMetal, lampA, lampAFar, obeliskMetal, pavilionStatue, pedestalBox, SCULPT, pedestalTextures, rostralColumn, rostralFar, vcMetal, waterGeo } from './ornements';

const VITRE_REFLET = 1.9, VITRE_LEVEE = 0.22;   // T38 : gain du reflet d'environnement sur les vitres des façades (1 + gain), relèvement de leur normale
const HAZE = 0xb2d0f0;   // brume bleutée et légère d'un après-midi d'été (T36), raccord avec l'horizon du ciel
export { OMBRE_CENTRE, SH };   // définis dans soleil.ts
// Ombres cuites dans le sol : opacité réglée sur l'ombre dynamique (T36)
const OMBRE = OMBRE_RGB, OMBRE_A = 0.7;
// Occlusion de contact cuite dans le sol (T45), par étiquette de `STATICS` : [portée du halo (m), part de lumière retirée au
// contact] ; null : rien (grillages et lisses ajourés, trous, voitures garées qui ont leur contact dynamique, pieds fins traités à part).
const AO_DEFAUT: [number, number] = [0.6, 0.55];
const AO_SOL: Record<string, [number, number] | null> = { obelisk: [2.0, 0.62], fountain: [1.7, 0.62], pavilion: [1.8, 0.62], lamp: [1.2, 0.6], balustrade: [0.8, 0.55], truck: [1.0, 0.66], scene: [1.2, 0.6],
  enceinte: [0.8, 0.55], 'ouv-autocar': [1.0, 0.66], 'ouv-camionnette': [1.0, 0.66], 'ouv-separateur': [0.5, 0.45], 'ouv-ilot': null, 'ouv-grille': null, 'ouv-lisse': null,
  heras: null, chantier: null, tranchee: null, garee: null, edgelamp: null, balpost: null, scooter: null };

function rng(seed: number) { return () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296); }
/** Arbres des alignements hors de la place (positions OSM), du plus proche du bord au plus lointain. Partagés par les maillages
 *  et par les ombres cuites au sol (T36) ; `tint` : teinte du feuillage, variée d'un arbre à l'autre. */
const TREES = (() => {
  const r = rng(42), outside = (x: number, y: number) => Math.max(Math.abs(x) - WORLD.halfW, Math.abs(y) - WORLD.halfH);
  const zF = -OSM_REF.north.facadeY, BANK = -OSM_REF.south.bankY;
  return OSM_TREES.filter(([x, y]) => outside(x, y) > 1.5 && -y < BANK - 2 && !(y > -zF - 2 && Math.abs(x) < WORLD.halfW + 4)).sort((p, q) => outside(p[0], p[1]) - outside(q[0], q[1])).slice(0, 380)
    .map(([x, y]) => { const young = r() < 0.15, sc = young ? 0.55 + r() * 0.15 : 0.8 + r() * 0.5;
      return { x, y, sc, rot: r() * 6.3, sx: sc * (0.9 + r() * 0.2), sz: sc * (0.9 + r() * 0.2), bark: 0.82 + r() * 0.3, tint: [0.84 + r() * 0.3, 0.9 + r() * 0.18, 0.7 + r() * 0.5] as const }; });
})();
type G = CanvasRenderingContext2D;
function canvasTex(w: number, h: number, draw: (g: G, w: number, h: number) => void, srgb = true): THREE.CanvasTexture {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  draw(cv.getContext('2d')!, w, h);
  const t = new THREE.CanvasTexture(cv); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function speckle(g: G, w: number, h: number, n: number, a: number, seed = 1): void {
  // (T11) même tirage qu'avant, mais deux passes d'une seule couleur chacune : changer de fillStyle à chaque point coûtait
  // l'essentiel du temps (lecture de la chaîne de couleur) ; l'ordre clair/sombre ne change rien de visible à 3 % d'opacité
  const r = rng(seed), pts = new Float32Array(n * 4), light = new Uint8Array(n);
  for (let i = 0; i < n; i++) { light[i] = r() > 0.5 ? 1 : 0; pts[i * 4] = r() * w; pts[i * 4 + 1] = r() * h; pts[i * 4 + 2] = 1 + r() * 3; pts[i * 4 + 3] = 1 + r() * 3; }
  for (const l of [1, 0]) { g.fillStyle = l ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a * 1.2})`;
    for (let i = 0; i < n; i++) if (light[i] === l) g.fillRect(pts[i * 4], pts[i * 4 + 1], pts[i * 4 + 2], pts[i * 4 + 3]); }
}
function inPolyXY(poly: readonly [number, number][], x: number, y: number): boolean {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > y) !== (yj > y) && x < xi + (y - yi) * (xj - xi) / (yj - yi)) c = !c; }
  return c;
}
function roundRect(g: G, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}

// ---------- Textures ----------

// ---------- Sol (T16 D-1) ----------
// Trois matériaux réels et le gravier : pavés en éventail (chaussées), dalles de granit (terre-plein, aires, trottoirs),
// asphalte (quart sud-ouest, rustines, pont, demi-place est en gris clair), gravier compacté (promenade sud, grille des Tuileries).
// La grande texture porte les couleurs, l'usure et les ombres ; un masque basse résolution dit quel matériau de détail
// appliquer (R pavés, V dalles, B asphalte, reste = gravier) et, dans A, le poli des passages de roues.
const CROWN_NEAR = 36;                         // m : en deçà, couronne d'arbre détaillée (T36)
const DETAIL_TILE = 2.4;                       // m couverts par une répétition de la texture de détail
const MASK_DIV = 3;                            // le masque est 3 fois moins défini que la grande texture (≈ 0,33 m par pixel)
// Zones d'asphalte sombre sur la chaussée (relevés photo 2026, voir docs/details-concorde.md §3)
const ASPHALT_SO: [number, number][] = [[-107, -9], [-36, -9], [-36, -58], [-44, -76], [-66, -98], [-107, -98]];
const ASPHALT_MARINE: [number, number, number, number] = [-20, 60, 141, 149.5];
const FOUNTAIN_RINGS = OSM_FOUNTAINS.map(([x, y, r]) => [x, y, r + 0.1] as const);
const BIKE_LANES: [number, number, number, number][] = [[-55, 35, -23.2, -21.6], [-15, 16, 24.2, 25.8], [-90, -55, 18.6, 25.4]];

/** Hauteur (m) des objets renversables qui portent une tache d'ombre (T45, maillage `ombres-mobilier`). */
const PROP_H: Partial<Record<number, number>> = { [PK.POST]: 0.9, [PK.BORNE]: 0.9, [PK.MUSOIR]: 0.95 };
/** Tronçon [début, fin] (m, le long de l'axe du soleil depuis le centre de l'objet) de la tache portée d'un objet de `PROP_H`
 *  qui tombe au soleil ; null : entièrement dans l'ombre cuite, pas de tache. */
type Portee = readonly [number, number] | null;
type Groundmaps = { map: THREE.DataTexture; chroma: THREE.DataTexture; mask: THREE.DataTexture; tufts: [number, number][]; portees: Portee[] };   // touffes d'herbe ; index de makeProps()
function groundTextures(maxSize: number): Groundmaps {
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
  const walks: [number, number, number, number][] = [
    [-WORLD.halfW, -EDGE.royaleHalf, EDGE.north, WORLD.halfH], [EDGE.royaleHalf, WORLD.halfW, EDGE.north, WORLD.halfH],
    [-WORLD.halfW, -EDGE.bridgeHalf, -WORLD.halfH, EDGE.south], [EDGE.bridgeHalf, WORLD.halfW, -WORLD.halfH, EDGE.south],
    [EDGE.east, WORLD.halfW, EDGE.gateHalf, WORLD.halfH], [EDGE.east, WORLD.halfW, -WORLD.halfH, -EDGE.gateHalf],
    [-WORLD.halfW, EDGE.west, EDGE.avenueHalf, WORLD.halfH], [-WORLD.halfW, EDGE.west, -WORLD.halfH, -EDGE.avenueHalf],
  ];
  const onRoad = (x: number, y: number) => surfaceAt(x, y) === 'road' && !inPolyXY(ASPHALT_SO, x, y);
  // Rustines (tranchées rebouchées) et pavés affaissés : tirés une fois, partagés par la couleur et le masque
  const r0 = rng(41), patches: [number, number, number, number, number][] = [];
  for (let t = 0; patches.length < 16 && t < 2000; t++) {
    const x = -104 + r0() * 208, y = -142 + r0() * 305, long = r0() < 0.7, l = long ? 4 + r0() * 11 : 1.4 + r0() * 1.8, w = long ? 0.6 + r0() * 0.6 : 1.2 + r0() * 1.6;
    const a = (r0() < 0.5 ? 0 : Math.PI / 2) + (r0() - 0.5) * 0.06, ca = Math.cos(a), sa = Math.sin(a);
    if ([[0, 0], [1, 1], [-1, 1], [1, -1], [-1, -1]].every(([u, v]) => onRoad(x + ca * u * l / 2 - sa * v * w / 2, y + sa * u * l / 2 + ca * v * w / 2))) patches.push([x, y, l, w, a]);
  }
  // Devant l'Hôtel de la Marine, les rustines se resserrent (tranchées de réseaux)
  for (let i = 0; i < 5; i++) patches.push([-14 + i * 15 + r0() * 6, 152 + r0() * 9, 3 + r0() * 7, 0.7 + r0() * 0.5, (r0() - 0.5) * 0.05]);
  const sunk: [number, number, number][] = [];
  for (let t = 0; sunk.length < 30 && t < 3000; t++) { const bad = t % 3 !== 0, x = bad ? -104 + r0() * 84 : -104 + r0() * 208, y = bad ? -142 + r0() * 62 : -142 + r0() * 305;
    if (onRoad(x, y)) sunk.push([x, y, 0.25 + r0() * 0.45]); }

  // --- Masque ---
  gm.fillStyle = SETT; gm.fillRect(0, 0, MW, MH);
  gm.fillStyle = ASPH; M.poly(ASPHALT_SO); gm.fill(); M.rect(...ASPHALT_MARINE); gm.fill();
  M.rect(-EDGE.bridgeHalf, EDGE.bridgeHalf, -WORLD.halfH, EDGE.south); gm.fill();
  for (const [x, y, l, w, a] of patches) { M.obox(x, y, l, w, a); gm.fill(); }
  for (const [x0, x1, y0, y1] of BIKE_LANES) { M.rect(x0, x1, y0, y1); gm.fill(); }
  gm.fillStyle = SLAB; for (const w of walks) { M.rect(...w); gm.fill(); }
  gm.fillStyle = GRAVEL; M.rect(-WORLD.halfW, -EDGE.bridgeHalf, -WORLD.halfH, EDGE.south - 4.5); gm.fill(); M.rect(EDGE.bridgeHalf, WORLD.halfW, -WORLD.halfH, EDGE.south - 4.5); gm.fill();
  M.rect(EDGE.east, WORLD.halfW, -EDGE.gateHalf, EDGE.gateHalf); gm.fill();
  gm.fillStyle = ASPH; M.poly(PLAZA); gm.fill();
  gm.fillStyle = SLAB; for (const b of [...ISLETS, ...BLOCKS, OSM_ISLAND]) { M.poly(b); gm.fill(); }
  // Poli : deux traces de roues par file, plus marquées au milieu des chaussées pavées
  gp.fillStyle = '#000'; gp.fillRect(0, 0, MW, MH);
  gp.lineJoin = 'round'; gp.lineWidth = 0.5 * Pp.s; gp.strokeStyle = 'rgba(255,255,255,0.75)';
  for (const l of LANES) for (const side of [-0.8, 0.8]) { gp.beginPath();
    for (let i = 0; i <= l.n; i++) { const k = i % l.n, x = l.x[k] - Math.sin(l.h[k]) * side, y = l.y[k] + Math.cos(l.h[k]) * side; if (i) gp.lineTo(Pp.X(x), Pp.Y(y)); else gp.moveTo(Pp.X(x), Pp.Y(y)); }
    gp.stroke(); }
  // Hors chaussée, pas de poli (les voies passent parfois au ras d'un trottoir)
  gp.fillStyle = '#000'; for (const w of walks) { Pp.rect(...w); gp.fill(); } for (const b of [...ISLETS, ...BLOCKS, OSM_ISLAND, PLAZA]) { Pp.poly(b); gp.fill(); }
  // Couronne de pavés en rangs droits autour des fontaines (A sur un dallage : lu comme tel par le shader du sol)
  gp.fillStyle = '#fff'; for (const [x, y, r] of FOUNTAIN_RINGS) { gp.beginPath(); gp.arc(Pp.X(x), Pp.Y(y), (r + 4.8) * Pp.s, 0, 7); gp.arc(Pp.X(x), Pp.Y(y), r * Pp.s, 0, 7, true); gp.fill(); }
  const md = gm.getImageData(0, 0, MW, MH).data, pd = gp.getImageData(0, 0, MW, MH).data, mdata = new Uint8Array(MW * MH * 4);
  for (let j = 0; j < MH; j++) { const src = (MH - 1 - j) * MW * 4, dst = j * MW * 4;           // retournement : ligne 0 = sud (v = 0)
    for (let i = 0; i < MW * 4; i += 4) { mdata[dst + i] = md[src + i]; mdata[dst + i + 1] = md[src + i + 1]; mdata[dst + i + 2] = md[src + i + 2]; mdata[dst + i + 3] = pd[src + i]; } }
  const mask = new THREE.DataTexture(mdata, MW, MH, THREE.RGBAFormat);
  mask.magFilter = THREE.LinearFilter; mask.minFilter = THREE.LinearMipmapLinearFilter; mask.generateMipmaps = true; mask.needsUpdate = true;

  // --- Couleurs, usure et ombres ---
  // (T11) peintes sur une toile, puis rangées en deux textures (ycc.ts) : luminance et chrominance jaune–bleu en pleine résolution,
  // chrominance restante à demi-résolution ; 2,25 octets par texel au lieu de 4. La toile (23 Mo) est rendue aussitôt.
  const gcv = document.createElement('canvas'); gcv.width = W; gcv.height = H;
  const gctx = gcv.getContext('2d')!;
  (g => {
    const C = ctx(g, W, H), { s, X, Y } = C, poly = C.poly.bind(C);
    // Marbrures basse fréquence : taches douces claires et sombres, pour qu'aucune zone ne soit unie de loin
    const mottle = (n: number, rmin: number, rmax: number, a: number, seed: number, warm = false) => { const r = rng(seed);
      for (let i = 0; i < n; i++) { const x = r() * W, y = r() * H, rad = (rmin + r() * (rmax - rmin)) * s, dark = r() < 0.55, gr = g.createRadialGradient(x, y, 0, x, y, rad);
        const col = dark ? (warm ? '60,48,36' : '30,30,34') : (warm ? '255,240,210' : '235,235,240');
        gr.addColorStop(0, `rgba(${col},${a * (0.4 + r() * 0.6)})`); gr.addColorStop(1, `rgba(${col},0)`); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); } };
    // Chaussée : pavés de granit gris en éventail
    g.fillStyle = '#a3a28e'; g.fillRect(0, 0, W, H);
    mottle(260, 3, 14, 0.10, 21);
    // Zone « pavés en mauvais état » du sud-ouest : plus sombre, plus sale
    g.save(); C.rect(-WORLD.halfW, -21, -WORLD.halfH, -80); g.clip(); mottle(70, 2, 7, 0.16, 22, true); g.restore();
    // Asphalte sombre (quart sud-ouest, bande devant la Marine, pont), rustines plus claires ou plus fraîches
    g.fillStyle = '#726b60'; poly(ASPHALT_SO); g.fill(); C.rect(...ASPHALT_MARINE); g.fill(); C.rect(-EDGE.bridgeHalf, EDGE.bridgeHalf, -WORLD.halfH, EDGE.south); g.fill();
    g.save(); poly(ASPHALT_SO); g.clip(); mottle(40, 2, 8, 0.12, 23);
    const ra = rng(24); for (let i = 0; i < 9; i++) { g.fillStyle = 'rgba(46,46,50,0.22)'; C.blob(-100 + ra() * 60, -90 + ra() * 80, 1 + ra() * 2.5, 400 + i); g.fill(); }   // reprises sombres, sans bord droit
    g.restore();
    const rp = rng(25);
    for (const [x, y, l, w, a] of patches) { const v = 78 + Math.floor(rp() * 44); g.fillStyle = `rgb(${v + 8},${v + 3},${v - 6})`; C.obox(x, y, l, w, a); g.fill();
      g.lineWidth = 0.08 * s; g.strokeStyle = 'rgba(25,25,28,0.5)'; g.stroke(); }
    // Pavés affaissés ou manquants rebouchés : petites taches sombres, et leur auréole d'eau croupie
    for (const [i, [x, y, r]] of sunk.entries()) { g.fillStyle = 'rgba(40,38,40,0.22)'; C.blob(x, y, r * 2.2, 100 + i); g.fill(); g.fillStyle = 'rgba(48,46,48,0.85)'; C.blob(x, y, r, 200 + i); g.fill(); }
    // Plaques d'égout rondes alignées sur l'asphalte et quelques-unes dans les pavés
    const hole = (x: number, y: number, r: number) => { g.fillStyle = '#3e3d3f'; g.beginPath(); g.arc(X(x), Y(y), r * s, 0, 7); g.fill(); g.lineWidth = 0.07 * s; g.strokeStyle = '#6c6a68'; g.stroke(); };
    for (let y = -88; y < -12; y += 17) hole(-73.5, y, 0.4);
    for (const [x, y] of [[-60, 60], [-38, 118], [-66, 138], [-12, 152], [30, 156], [-90, 85], [-20, -130], [-72, -122]]) hole(x, y, 0.38);
    // Pistes cyclables récentes en béton clair
    g.fillStyle = '#b9b09c'; for (const [x0, x1, y0, y1] of BIKE_LANES) { C.rect(x0, x1, y0, y1); g.fill(); }
    // Usure le long des trajets de la circulation : traces de roues lustrées (plus sombres) et film gras entre les roues
    g.lineJoin = 'round';
    const along = (l: Lane, side: number) => { g.beginPath(); for (let i = 0; i <= l.n; i++) { const k = i % l.n, x = l.x[k] - Math.sin(l.h[k]) * side, y = l.y[k] + Math.cos(l.h[k]) * side; if (i) g.lineTo(X(x), Y(y)); else g.moveTo(X(x), Y(y)); } g.stroke(); };
    g.lineWidth = 1.1 * s; g.strokeStyle = 'rgba(32,26,20,0.10)'; for (const l of LANES) along(l, 0);
    g.lineWidth = 0.5 * s; g.strokeStyle = 'rgba(30,30,36,0.08)'; for (const l of LANES) { along(l, -0.8); along(l, 0.8); }
    // Trottoirs du pourtour, ouverts devant la rue Royale, le pont, la grille des Tuileries et l'avenue : dalles de granit
    g.fillStyle = '#cbcbb8'; for (const w of walks) { C.rect(...w); g.fill(); }
    g.save(); g.beginPath(); for (const [x0, x1, y0, y1] of walks) g.rect(X(x0), Y(y1), (x1 - x0) * s, (y1 - y0) * s); g.clip(); mottle(160, 2, 8, 0.18, 26, true); g.restore();
    // Promenade sud et entrée des Tuileries : gravier compacté beige, taches de terre sèche et grains clairs (été, T36)
    g.fillStyle = '#cbb88e';
    const grav: [number, number, number, number][] = [[-WORLD.halfW, -EDGE.bridgeHalf, -WORLD.halfH, EDGE.south - 4.5], [EDGE.bridgeHalf, WORLD.halfW, -WORLD.halfH, EDGE.south - 4.5], [EDGE.east, WORLD.halfW, -EDGE.gateHalf, EDGE.gateHalf]];
    for (const r of grav) { C.rect(...r); g.fill(); }
    g.save(); g.beginPath(); for (const [x0, x1, y0, y1] of grav) g.rect(X(x0), Y(y1), (x1 - x0) * s, (y1 - y0) * s); g.clip();
    mottle(90, 1.5, 6, 0.16, 27, true);
    const rl = rng(28); for (let i = 0; i < 26; i++) { g.fillStyle = 'rgba(120,104,78,0.14)'; C.blob(-106 + rl() * 212, -171 + rl() * 24, 0.5 + rl() * 1.4, 300 + i); g.fill(); }
    for (let i = 0; i < 1600; i++) { const v = rl(); g.fillStyle = v < 0.5 ? 'rgba(238,222,180,0.3)' : v < 0.8 ? 'rgba(150,130,96,0.25)' : 'rgba(252,244,216,0.3)';
      g.fillRect(X(-106 + rl() * 212), Y(-148 - rl() * 24), 0.12 * s + 1, 0.09 * s + 1); }
    g.restore();
    // Bordurette de granit à fleur entre gravier et dallage : arête nette (revue D-1)
    g.lineWidth = 0.26 * s; g.strokeStyle = '#7f7a71'; for (const [x0, x1, y0, y1] of grav) g.strokeRect(X(x0), Y(y1), (x1 - x0) * s, (y1 - y0) * s);
    // Demi-place est piétonne : revêtement lisse gris clair, traces de pneus pâles des véhicules de service, craie
    g.fillStyle = '#c7c8b6'; poly(PLAZA); g.fill();
    g.save(); poly(PLAZA); g.clip(); mottle(160, 3, 12, 0.08, 29);
    const rt = rng(30); g.lineCap = 'round';
    for (let i = 0; i < 14; i++) { const x = -10 + rt() * 105, y = -130 + rt() * 260, a = rt() * Math.PI * 2, L = 15 + rt() * 40, bend = (rt() - 0.5) * 0.9;
      g.lineWidth = 0.22 * s; g.strokeStyle = `rgba(60,58,62,${0.05 + rt() * 0.05})`;
      for (const off of [-0.8, 0.8]) { const nx = -Math.sin(a) * off, ny = Math.cos(a) * off; g.beginPath(); g.moveTo(X(x + nx), Y(y + ny));
        g.quadraticCurveTo(X(x + nx + Math.cos(a + bend) * L / 2), Y(y + ny + Math.sin(a + bend) * L / 2), X(x + nx + Math.cos(a + bend * 2) * L), Y(y + ny + Math.sin(a + bend * 2) * L)); g.stroke(); } }
    // Reprises de revêtement : bandes et carrés plus sombres à bords nets, joints de reprise
    for (let i = 0; i < 12; i++) { const x = -5 + rt() * 100, y = -125 + rt() * 250, long = rt() < 0.6;
      g.fillStyle = `rgba(${rt() < 0.5 ? '70,68,66' : '150,148,144'},${0.18 + rt() * 0.14})`; C.obox(x, y, long ? 8 + rt() * 25 : 2 + rt() * 3, long ? 0.8 + rt() * 0.8 : 2 + rt() * 2, (rt() < 0.5 ? 0 : Math.PI / 2) + (rt() - 0.5) * 0.04); g.fill();
      g.lineWidth = 0.05 * s; g.strokeStyle = 'rgba(50,48,46,0.35)'; g.stroke(); }
    mottle(120, 0.6, 2.2, 0.16, 34);
    // Marelles et traits de craie (aucun texte)
    g.strokeStyle = 'rgba(250,250,245,0.4)'; g.lineWidth = Math.max(1, 0.05 * s);
    for (const [x, y, a] of [[44, 30, 0.3], [70, -40, 1.9], [30, -96, 0.8]]) { g.save(); g.translate(X(x), Y(y)); g.rotate(-a);
      for (let k = 0; k < 7; k++) { const cx = (k - 3) * 0.6 * s; if (k === 2 || k === 4) { g.strokeRect(cx - 0.3 * s, -0.6 * s, 0.6 * s, 0.6 * s); g.strokeRect(cx - 0.3 * s, 0, 0.6 * s, 0.6 * s); } else g.strokeRect(cx - 0.3 * s, -0.3 * s, 0.6 * s, 0.6 * s); }
      g.restore(); }
    // (gribouillis de craie retirés en D-4 : un trait d'un texel, 25 cm, fait une tache blanche à forme de corps une fois la peinture affûtée en D-2)
    g.restore(); g.lineCap = 'butt';
    g.lineWidth = 0.35 * s; g.strokeStyle = '#7f7a73'; poly(PLAZA); g.stroke();
    // Refuges, aires d'angle et terre-plein : dalles de granit (le dessin des dalles vient de la texture de détail)
    const slabs = (b: readonly [number, number][], col: string, _edge: string, _wEdge: number) => { g.fillStyle = col; poly(b); g.fill(); };   // le bord est la bordure de granit (D-2)
    for (const b of ISLETS) slabs(b, '#cdcdba', '#958d80', 0.5);
    for (const b of BLOCKS) slabs(b, '#d0d0bc', '#958b78', 0.7);
    slabs(OSM_ISLAND, '#d3d3bf', '#968b77', 0.9);
    // Pavés en rangs droits autour des fontaines : plus clairs, pierres de teintes variées (le dessin vient du détail)
    for (const [x, y, r] of FOUNTAIN_RINGS) { g.save(); g.beginPath(); g.arc(X(x), Y(y), (r + 4.8) * s, 0, 7); g.arc(X(x), Y(y), r * s, 0, 7, true); g.clip();
      g.fillStyle = '#d5d5c2'; g.fillRect(X(x - r - 5), Y(y + r + 5), (r + 5) * 2 * s, (r + 5) * 2 * s); const rr = rng(35 + Math.round(y));
      for (let i = 0; i < 160; i++) { const an = rr() * 7, d = r + rr() * 4.8; g.fillStyle = `rgba(${rr() < 0.5 ? '90,84,76' : '245,240,228'},${0.08 + rr() * 0.14})`; C.blob(x + Math.cos(an) * d, y + Math.sin(an) * d, 0.3 + rr() * 0.9, 600 + i); g.fill(); }
      g.restore(); }
    // Crasse : bord des dallages plus sombre (poussière poussée contre les bordures), auréoles humides, chewing-gums
    g.save(); g.beginPath(); for (const b of [...ISLETS, ...BLOCKS, OSM_ISLAND]) { b.forEach(([x, y], i) => i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y))); g.closePath(); } g.clip();
    mottle(260, 1.5, 6, 0.2, 31, true);
    g.lineWidth = 1.2 * s; g.strokeStyle = 'rgba(60,58,54,0.09)'; for (const b of [...ISLETS, ...BLOCKS, OSM_ISLAND]) { poly(b); g.stroke(); }
    g.strokeStyle = 'rgba(150,120,80,0.45)'; g.lineWidth = 0.6 * s;                                 // motif autour de l'obélisque
    g.beginPath(); g.arc(X(0), Y(0), 9 * s, 0, 7); g.stroke(); g.beginPath(); g.arc(X(0), Y(0), 13.5 * s, 0, 7); g.stroke();
    const rg = rng(32);
    for (const [cx, cy, rad, n] of [[0, -6, 14, 500], [0, 70, 9, 250], [0, -70, 9, 250], [0, 0, 30, 400]] as const) for (let i = 0; i < n; i++) {
      const a = rg() * 7, d = Math.sqrt(rg()) * rad; g.fillStyle = `rgba(40,36,34,${0.25 + rg() * 0.3})`; g.beginPath(); g.arc(X(cx + Math.cos(a) * d), Y(cy + Math.sin(a) * d), (0.03 + rg() * 0.03) * s, 0, 7); g.fill(); }
    g.restore();
    for (const [x, y] of [...EDGE_LAMPS, ...SCENERY_LAMPS]) { const gr = g.createRadialGradient(X(x), Y(y), 0, X(x), Y(y), 1.3 * s);   // pied des candélabres : salissures
      gr.addColorStop(0, 'rgba(50,44,38,0.22)'); gr.addColorStop(1, 'rgba(50,44,38,0)'); g.fillStyle = gr; g.fillRect(X(x) - 1.3 * s, Y(y) - 1.3 * s, 2.6 * s, 2.6 * s); }
    // Marquages réels (T16 D-2) : passages piétons, lignes de voies, couloirs de bus, hachures, bandes podotactiles, fil d'eau
    paintMarks(g, X, Y, s, BIKE_LANES);
    // Ligne de départ à damier : peinture de jeu, usée et assourdie
    const n = 14, cw = (START_LINE.x1 - START_LINE.x0) / n, rs = rng(33);
    g.globalAlpha = 0.62;
    for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) {
      g.fillStyle = (i + j) % 2 ? '#e8e2d4' : '#2e2a30';
      g.fillRect(X(START_LINE.x0 + i * cw), Y(1.6 - j * 1.6), cw * s + 1, 1.6 * s + 1);
    }
    g.globalAlpha = 1; g.fillStyle = '#b2aea7';
    for (let i = 0; i < 700; i++) { const x = START_LINE.x0 + rs() * (START_LINE.x1 - START_LINE.x0), y = -1.6 + rs() * 3.2; g.globalAlpha = 0.3 + rs() * 0.5; g.fillRect(X(x), Y(y), (0.1 + rs() * 0.5) * s, (0.05 + rs() * 0.15) * s); }
    g.globalAlpha = 1;
    // (le grain clair/sombre, 16 000 points, est posé sur les pixels à la fin : voir plus bas)
    // Ombres du décor (T36, soleil d'été) : nettes et longues. Dessinées opaques à demi-résolution (0,22 m par pixel : la pénombre
    // d'une ombre de plusieurs mètres), puis posées d'un coup : deux ombres qui se recouvrent n'assombrissent pas deux fois.
    const q = 2, sc = document.createElement('canvas'); sc.width = W / q; sc.height = H / q;
    const c = sc.getContext('2d')!; c.scale(1 / q, 1 / q); c.fillStyle = `rgb(${OMBRE})`;
    const pg = (pts: number[][]) => { c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(X(x), Y(y)) : c.moveTo(X(x), Y(y))); c.closePath(); c.fill(); };
    const quad = (x: number, y: number, half: number, h: number, tip = half) => { const px = -SH.dy, py = SH.dx, L = h * SH.k;
      pg([[x + px * half, y + py * half], [x - px * half, y - py * half], [x + SH.dx * L - px * tip, y + SH.dy * L - py * tip], [x + SH.dx * L + px * tip, y + SH.dy * L + py * tip]]); };
    const blob = (x: number, y: number, r: number) => { c.beginPath(); c.arc(X(x), Y(y), r * s, 0, 7); c.fill(); };
    // volume droit sur une emprise rectangulaire : l'emprise, son image décalée de h × k et les quatre flancs balayés
    const boxSh = (x: number, y: number, hw: number, hh: number, h: number) => { const ox = SH.dx * h * SH.k, oy = SH.dy * h * SH.k, P = [[x - hw, y - hh], [x + hw, y - hh], [x + hw, y + hh], [x - hw, y + hh]];
      pg(P); pg(P.map(([u, v]) => [u + ox, v + oy]));
      for (let i = 0; i < 4; i++) { const [ax, ay] = P[i], [bx, by] = P[(i + 1) % 4]; pg([[ax, ay], [bx, by], [bx + ox, by + oy], [ax + ox, ay + oy]]); } };
    // Arbres des alignements : tronc, puis couronne en amas d'ellipses allongées dans l'axe du soleil ; trouées de soleil ensuite
    { const rt = rng(63), ang = -Math.atan2(SH.dy, SH.dx), st = Math.hypot(1, SH.k), near: [number, number, number][] = [];
      const ell = (x: number, y: number, r: number) => { c.beginPath(); c.ellipse(X(x), Y(y), r * st * s, r * s, ang, 0, 7); c.fill(); };
      const at = (cx: number, cy: number, u: number, v: number): [number, number] => [cx + SH.dx * u * st - SH.dy * v, cy + SH.dy * u * st + SH.dx * v];
      for (const t of TREES) { const Lc = 8 * t.sc * SH.k, cx = t.x + SH.dx * Lc, cy = t.y + SH.dy * Lc;
        if (Math.abs(cx) > WORLD.halfW + 14 || Math.abs(cy) > WORLD.halfH + 14) continue;
        near.push([cx, cy, t.sc]); quad(t.x, t.y, 0.28 * t.sc, 6 * t.sc, 0.2 * t.sc);
        for (let i = 0; i < 5; i++) { const a = rt() * 7, d = i ? 2.0 * t.sc : 0; ell(...at(cx, cy, Math.cos(a) * d, Math.sin(a) * d), (i ? 2.5 + rt() * 0.6 : 3.0) * t.sc); } }
      c.globalCompositeOperation = 'destination-out';
      for (const [cx, cy, k] of near) for (let i = 0; i < 7; i++) { const a = rt() * 7, d = (1.2 + rt() * 3.2) * k; c.globalAlpha = 0.45 + rt() * 0.4; ell(...at(cx, cy, Math.cos(a) * d, Math.sin(a) * d), (0.22 + rt() * 0.3) * k); }
      c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; }
    for (const sh of STATICS) {
      if (sh.tag === 'obelisk') { quad(sh.x, sh.y, 4.6, 5.5); quad(sh.x, sh.y, 1.5, 28.5, 0.15); blob(sh.x, sh.y, 6.5); }
      else if (sh.kind === 'circle' && sh.tag === 'fountain') { const k = sh.r / 9.5; quad(sh.x, sh.y, sh.r, 1.3); quad(sh.x, sh.y, 3.4 * k, 5, 3 * k); quad(sh.x, sh.y, 1.6 * k, 8, 1.2 * k); blob(sh.x, sh.y, sh.r + 0.8); }
      else if (sh.tag === 'pavilion') { boxSh(sh.x, sh.y, 3.5, 3.5, 6.4); quad(sh.x, sh.y, 1.2, 10, 0.8); blob(sh.x, sh.y, 5.0); }
      else if (sh.tag === 'lamp') { quad(sh.x, sh.y, 0.42, 9.5, 0.3); blob(sh.x, sh.y, 1); }
      else if (sh.kind === 'box' && sh.tag === 'balustrade') boxSh(sh.x, sh.y, sh.hw, sh.hh, 1.05);
      else if (sh.tag === 'morris') { quad(sh.x, sh.y, 0.68, 3.5, 0.3); blob(sh.x, sh.y, 0.95); }
      else if (sh.kind === 'box' && sh.tag === 'shelter') boxSh(sh.x, sh.y, sh.hw, sh.hh, 2.5);
      else if (sh.kind === 'box' && sh.tag === 'truck') boxSh(sh.x, sh.y, sh.hw, sh.hh, 2.75);          // camion à crêpes (toit à 2,75 m)
    }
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
    g.globalAlpha = OMBRE_A; g.imageSmoothingEnabled = true; g.drawImage(sc, 0, 0, W, H); g.globalAlpha = 1; sc.width = sc.height = 0;
    // Ombres des candélabres : un fût de 14 cm donne une ombre fine, tracée ici en pleine résolution (dans la couche à
    // demi-résolution, elle baverait) ; lanterne au bout.
    g.strokeStyle = g.fillStyle = `rgba(${OMBRE},${OMBRE_A * 0.9})`; g.lineCap = 'round'; g.lineWidth = Math.max(1.5, 0.16 * s);
    for (const [x, y] of [...EDGE_LAMPS, ...SCENERY_LAMPS]) {
      const L = 5.0 * SH.k, tx = x + SH.dx * L, ty = y + SH.dy * L;
      g.beginPath(); g.moveTo(X(x), Y(y)); g.lineTo(X(tx), Y(ty)); g.stroke();
      g.beginPath(); g.arc(X(tx + SH.dx * 0.5), Y(ty + SH.dy * 0.5), 0.32 * s, 0, 7); g.fill();
    }
    g.lineCap = 'butt';
    // --- Occlusion ambiante de contact (T45) : le sol s'assombrit au pied de tout ce qui y est posé, soleil ou ombre. Halo en
    // niveaux de gris autour de chaque emprise (le plus sombre l'emporte : deux halos voisins ne s'additionnent pas), dessiné à
    // demi-résolution puis multiplié au sol en une fois. L'emprise elle-même est pleine : sombre sous un véhicule ou un abri.
    { const ao = document.createElement('canvas'); ao.width = W / q; ao.height = H / q;
      const a = ao.getContext('2d')!; a.fillStyle = '#fff'; a.fillRect(0, 0, ao.width, ao.height); a.scale(1 / q, 1 / q); a.globalCompositeOperation = 'darken'; a.lineJoin = 'round';
      const gris = (v: number) => { const n = Math.round(255 * v); return `rgb(${n},${n},${n})`; }, PAS = 6;
      const halo = (trace: () => void, r: number, k: number) => { for (let i = PAS - 1; i >= 0; i--) { const u = 1 - i / PAS; a.strokeStyle = gris(1 - k * u * u); a.lineWidth = 2 * r * (i + 1) / PAS * s; trace(); a.stroke(); } };
      for (const sh of STATICS) { const p = sh.tag in AO_SOL ? AO_SOL[sh.tag] : AO_DEFAUT; if (!p) continue;
        const trace = sh.kind === 'box' ? () => { a.beginPath(); a.rect(X(sh.x - sh.hw), Y(sh.y + sh.hh), sh.hw * 2 * s, sh.hh * 2 * s); } : () => { a.beginPath(); a.arc(X(sh.x), Y(sh.y), sh.r * s, 0, 7); };
        halo(trace, p[0], p[1]); a.fillStyle = gris(1 - p[1]); trace(); a.fill(); }
      // mur de soutènement des Tuileries, dans le plan du bord est de la texture, de part et d'autre de la grille
      for (const sg of [-1, 1]) halo(() => { a.beginPath(); a.moveTo(X(WORLD.halfW), Y(sg * (EDGE.gateHalf + 2.4))); a.lineTo(X(WORLD.halfW), Y(sg * WORLD.halfH)); }, 1.5, 0.5);
      g.globalCompositeOperation = 'multiply';   // si le mode de fusion n'était pas pris en charge, rien n'est posé (sinon le calque blanc recouvrirait le sol)
      if (g.globalCompositeOperation === 'multiply') g.drawImage(ao, 0, 0, W, H);
      g.globalCompositeOperation = 'source-over'; ao.width = ao.height = 0;
      // Pieds fins (fûts, troncs, bornes, potelets, feux, mâts des ballons, scooters) : un disque estompé en pleine résolution.
      // Celui d'un objet renversable reste après sa chute : la trace de son scellement.
      const pied = (x: number, y: number, r0: number, r: number, k: number) => { const gr = g.createRadialGradient(X(x), Y(y), r0 * s, X(x), Y(y), (r0 + r) * s);
        gr.addColorStop(0, `rgba(16,14,18,${k})`); gr.addColorStop(1, 'rgba(16,14,18,0)'); g.fillStyle = gr; g.beginPath(); g.arc(X(x), Y(y), (r0 + r) * s, 0, 7); g.fill(); };
      for (const [x, y] of [...EDGE_LAMPS, ...SCENERY_LAMPS]) pied(x, y, 0.2, 0.75, 0.62);
      for (const t of TREES) pied(t.x, t.y, 0.28 * t.sc, 1.1, 0.55);
      for (const p of makeProps()) if (p.kind !== PK.VAUBAN) pied(p.x, p.y, p.r, 0.36, 0.58);
      for (const sh of STATICS) if (sh.kind === 'circle' && (sh.tag === 'balpost' || sh.tag === 'scooter')) pied(sh.x, sh.y, sh.r * 0.6, 0.5, 0.5);
    }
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
      g.fillStyle = `rgba(${OMBRE},0.2)`;
      for (const [ax, ay, bx, by] of [[x0, y0, x1, y0], [x1, y0, x1, y1], [x0, y1, x1, y1], [x0, y0, x0, y1]]) { const L = 2 * SH.k;
        C.poly([[ax, ay], [bx, by], [bx + SH.dx * L, by + SH.dy * L], [ax + SH.dx * L, ay + SH.dy * L]]); g.fill(); }
    }
    g.fillStyle = `rgba(${OMBRE},0.2)`;
    for (const [ax, ay, bx, by] of HERAS_LINES) { const L = 2 * SH.k; C.poly([[ax, ay], [bx, by], [bx + SH.dx * L, by + SH.dy * L], [ax + SH.dx * L, ay + SH.dy * L]]); g.fill(); }
    if (TRENCH) { g.fillStyle = `rgba(${OMBRE},0.45)`; const L = 0.8 * SH.k;
      for (const [ax, ay, bx, by] of [[TRENCH.x0 - 0.6, TRENCH.y1 + 0.6, TRENCH.x1 + 0.6, TRENCH.y1 + 0.6], [TRENCH.x1 + 0.6, TRENCH.y0 - 0.6, TRENCH.x1 + 0.6, TRENCH.y1 + 0.6]])
        { C.poly([[ax, ay], [bx, by], [bx + SH.dx * L, by + SH.dy * L], [ax + SH.dx * L, ay + SH.dy * L]]); g.fill(); } }
    for (const [x, y] of STONE_BLOCKS) { g.fillStyle = `rgba(${OMBRE},0.5)`; const L = 0.6 * SH.k; C.obox(x + SH.dx * L / 2, y + SH.dy * L / 2, 0.6 + L, 0.6, Math.atan2(SH.dy, SH.dx)); g.fill(); }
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
    for (const sh of STATICS) if (sh.tag === 'pavilion') { const e = 3.85;
      for (const [a, b, c, d] of [[-e, -e, -e, e], [-e, -e, e, -e], [e, -e, e, e], [-e, e, e, e]]) weeds(sh.x + a, sh.y + b, sh.x + c, sh.y + d, 9); }
    for (const [x, y, r] of OSM_FOUNTAINS) for (let k = 0; k < 40; k++) { const a = rw() * 7; weeds(x + Math.cos(a) * (r + 0.18), y + Math.sin(a) * (r + 0.18), x + Math.cos(a + 0.03) * (r + 0.18), y + Math.sin(a + 0.03) * (r + 0.18), 1); }
    weeds(WORLD.halfW - 0.12, -WORLD.halfH, WORLD.halfW - 0.12, -EDGE.gateHalf, 120); weeds(WORLD.halfW - 0.12, EDGE.gateHalf, WORLD.halfW - 0.12, WORLD.halfH, 120);
    for (const [y0, y1] of [[EDGE.avenueHalf, WORLD.halfH], [-WORLD.halfH, -EDGE.avenueHalf]]) dust(-WORLD.halfW + 0.9, y0, -WORLD.halfW + 0.9, y1, 1.6);   // trottoir ouest, sous les arbres
    for (const b of [...ISLETS, ...BLOCKS, OSM_ISLAND]) { const cx = b.reduce((a, p) => a + p[0], 0) / b.length, cy = b.reduce((a, p) => a + p[1], 0) / b.length;
      for (let i = 0; i < b.length; i++) { if (rw() > 0.45) continue; const [ax, ay] = b[i], [bx, by] = b[(i + 1) % b.length], mx = (ax + bx) / 2 - cx, my = (ay + by) / 2 - cy, m = Math.hypot(mx, my) || 1;
        dust(ax + mx / m * 0.35, ay + my / m * 0.35, bx + mx / m * 0.35, by + my / m * 0.35, 0.35); } }
    // Lumière de fin d'après-midi : un peu plus chaude côté soleil, un peu plus bleue à l'opposé
    const grad = g.createLinearGradient(0, H, W, 0);
    grad.addColorStop(0, 'rgba(255,224,176,0.07)'); grad.addColorStop(1, 'rgba(150,172,210,0.05)');
    g.fillStyle = grad; g.fillRect(0, 0, W, H);
    // Étalonnage du sol (T37) : l'ensemble tiré d'un cran vers le chaud par un aplat multiplié (les marquages blancs deviennent à
    // peine crème). T42 (photos du propriétaire, granit gris bleuté) : aplat moins beige (#f6eee0 → #f8f4ec) et dalles et pavés peints
    // plus gris (rouge −3, vert +5, bleu +2 : le vert entre rouge et bleu, sans virer au mauve sous le ciel) ; le sol reste un granit gris réchauffé par la lumière, pas une peinture beige.
    g.globalCompositeOperation = 'multiply'; g.fillStyle = '#f8f4ec'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over';
  })(gctx);
  paintBreakup(gctx, W, H);   // T39 : plaques, reprises d'enrobé, traces de pneus et taches (client/src/densite.ts)
  const px = gctx.getImageData(0, 0, W, H).data; gcv.width = gcv.height = 0;
  // Grain (T11) : les mêmes 16 000 points clairs ou sombres à 3 % que speckle(), posés directement sur les pixels (un quart de
  // seconde de moins sur la toile) ; arrondis au pixel, et peints après le reste plutôt qu'au milieu : invisible à cette opacité.
  { const r = rng(7), a = 0.03;
    for (let i = 0; i < 16000; i++) { const light = r() > 0.5, x0 = r() * W, y0 = r() * H, x1 = Math.min(W, Math.round(x0 + 1 + r() * 3)), y1 = Math.min(H, Math.round(y0 + 1 + r() * 3)), k = light ? a : a * 1.2;
      for (let y = Math.round(y0); y < y1; y++) for (let x = Math.round(x0); x < x1; x++) { const o = (y * W + x) * 4;
        for (let c = 0; c < 3; c++) px[o + c] = light ? px[o + c] + (255 - px[o + c]) * k : px[o + c] * (1 - k); } } }
  const pl = groundPlanes(px, W, H);
  const map = planeTexture(pl.full, W, H, THREE.RGFormat), chroma = planeTexture(pl.half, W / 2, H / 2, THREE.RedFormat, 1);   // basse fréquence : sans filtrage anisotrope
  return { map, chroma, mask, tufts, portees };
}

// Texture de détail du sol, 512 px pour DETAIL_TILE mètres, un matériau par canal (niveaux de gris, moyenne ramenée
// à 50 % : multipliée par 2 dans le shader, elle est neutre de loin) :
// R pavés de granit en éventail, V dalles de granit 1,2 × 0,6 m à joints décalés, B asphalte, A gravier compacté.
function detailTexture(): THREE.DataTexture {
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
    v = 0.53 + (sid - 0.5) * 0.14 + speck + (grain - 0.5) * 0.06 + (vnoise(px, py, 16, 5) - 0.5) * 0.05;
    if (se < 0.006) v = 0.22 + grain * 0.05; else if (se < 0.016) v *= 0.93;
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

function skyTexture(): THREE.CanvasTexture {
  // Ciel d'un après-midi d'été (T36) : bleu saturé au zénith qui pâlit vers l'horizon, cumulus de beau temps (sommets blancs
  // bourgeonnants, base plate gris-bleu, plus petits et plus serrés vers l'horizon), soleil net à 30° dans une trouée à
  // l'ouest-sud-ouest (aligné sur les ombres), voile bleuté sur l'horizon qui rejoint la brume.
  // La toile (2048 × 512) ne couvre que l'hémisphère du haut : deux fois plus fine que l'ancienne (1024 × 512 pour la sphère
  // entière) à l'endroit où le regard porte ; sous l'horizon, la sphère répète la dernière ligne (voir buildScene).
  // Les mesures ci-dessous sont en pixels de l'ancienne toile (w = 1024, horizon à h / 2 = 256) : tout est dessiné à l'échelle 2.
  return canvasTex(2048, 512, g => {
    const w = 1024, h = 512, K = 2; g.scale(K, K);
    const gr = g.createLinearGradient(0, 0, 0, h / 2);
    gr.addColorStop(0, '#0e4aae'); gr.addColorStop(0.4, '#1a62c6'); gr.addColorStop(0.72, '#3684e0'); gr.addColorStop(0.92, '#74aeee'); gr.addColorStop(1, '#b2d0f0');
    g.fillStyle = gr; g.fillRect(0, 0, w, h / 2);
    const su = 0.064 * w, sv = h * (0.5 - Math.atan(1 / SH.k) / Math.PI);
    // Un cumulus : disques blancs à bord franc empilés sur une base (corps, bourgeons, petits bourgeons du contour), creux
    // ombrés entre les bourgeons, ventre gris-bleu, base coupée à plat
    const cloud = (cx: number, base: number, wd: number, ht: number, seed: number, alpha: number) => {
      const cw = Math.ceil(wd * 1.25), ch = Math.ceil(ht * 1.35), cv = document.createElement('canvas'); cv.width = cw * K; cv.height = ch * K;
      const c = cv.getContext('2d')!, rr = rng(seed), n = 7 + Math.floor(rr() * 5), by = ch - ht * 0.1; c.scale(K, K);
      for (let pass = 0; pass < 3; pass++) for (let i = 0; i < n * (pass + 1); i++) { const t = (i + 0.5) / (n * (pass + 1)), env = Math.pow(Math.sin(Math.PI * t), 0.7);
        const rad = ht * (0.14 + 0.24 * env * (0.6 + rr() * 0.4)) * [1, 0.62, 0.36][pass], x = cw * (0.14 + 0.72 * t) + (rr() - 0.5) * wd * 0.06;
        const y = by - rad * 0.7 - env * ht * [0.1, 0.36, 0.52][pass] * (0.45 + rr() * 0.55);
        if (pass) { c.globalCompositeOperation = 'source-atop'; const sg = c.createRadialGradient(x + rad * 0.2, y + rad * 0.95, 0, x + rad * 0.2, y + rad * 0.95, rad);
          sg.addColorStop(0, 'rgba(140,164,202,0.38)'); sg.addColorStop(1, 'rgba(140,164,202,0)'); c.fillStyle = sg; c.fillRect(0, 0, cw, ch); c.globalCompositeOperation = 'source-over'; }
        const cg = c.createRadialGradient(x, y, rad * 0.8, x, y, rad); cg.addColorStop(0, 'rgba(255,255,255,1)'); cg.addColorStop(1, 'rgba(255,255,255,0)');
        c.fillStyle = cg; c.beginPath(); c.arc(x, y, rad, 0, 7); c.fill(); }
      c.globalCompositeOperation = 'source-atop';
      const belly = c.createLinearGradient(0, by - ht * 0.6, 0, by); belly.addColorStop(0, 'rgba(120,146,190,0)'); belly.addColorStop(1, 'rgba(108,134,180,0.9)');
      c.fillStyle = belly; c.fillRect(0, 0, cw, ch);
      c.globalCompositeOperation = 'destination-out';
      const cut = c.createLinearGradient(0, by - ht * 0.04, 0, by + ht * 0.03); cut.addColorStop(0, 'rgba(0,0,0,0)'); cut.addColorStop(1, 'rgba(0,0,0,1)');
      c.fillStyle = cut; c.fillRect(0, by - ht * 0.04, cw, ch);
      g.globalAlpha = alpha; for (const dx of [-w, 0, w]) g.drawImage(cv, cx - cw / 2 + dx, base - by, cw, ch); g.globalAlpha = 1; cv.width = cv.height = 0;
    };
    const r = rng(5), away = (x: number) => { const d = Math.abs(x - su); return Math.min(d, w - d); };
    // lointains d'abord (bas sur le ciel, petits, voilés), puis les grands cumulus proches, hors de la trouée du soleil
    for (let k = 0; k < 12; k++) { const x = r() * w, p = r(); cloud(x, h * (0.492 - 0.045 * p), 44 + p * 60 + r() * 26, 9 + p * 14, 100 + k, 0.72 + p * 0.22); }
    for (let k = 0; k < 8; k++) { const x = (k + 0.2 + r() * 0.6) / 8 * w, p = r(); if (away(x) < 120) continue; cloud(x, h * (0.468 - 0.17 * p * p), 110 + p * 110 + r() * 50, 36 + p * 34 + r() * 12, 200 + k, 0.98); }
    // Soleil : disque net et halo chaud serré (ciel clair : pas de grand voile)
    for (const dx of [0, w]) {
      const glow = g.createRadialGradient(su + dx, sv, 0, su + dx, sv, 150);
      glow.addColorStop(0, 'rgba(255,253,244,1)'); glow.addColorStop(0.06, 'rgba(255,251,236,1)'); glow.addColorStop(0.1, 'rgba(255,244,214,0.6)'); glow.addColorStop(0.4, 'rgba(255,240,210,0.14)'); glow.addColorStop(1, 'rgba(255,240,210,0)');
      g.fillStyle = glow; g.fillRect(0, 0, w, h / 2);
    }
    // Voile bleuté sur l'horizon, raccord avec la brume
    const hz = g.createLinearGradient(0, h * 0.458, 0, h * 0.5); hz.addColorStop(0, 'rgba(178,208,240,0)'); hz.addColorStop(1, 'rgba(178,208,240,0.9)');
    g.fillStyle = hz; g.fillRect(0, h * 0.458, w, h * 0.042);
  });
}

// Carte d'environnement (revue D-4, D-5 ; été en T36) : le ciel seul rendait l'or et le bronze plats. On y ajoute ce qu'un métal
// poli reflète vraiment sur la place : le ciel bleu et son soleil, l'horizon de façades crème ensoleillées à fenêtres sombres et
// toits d'ardoise, des arbres en feuilles, puis le sol clair. Image d'équirectangle, filtrée une fois par PMREM au chargement.
function envTexture(sky: THREE.CanvasTexture): THREE.CanvasTexture {
  const t = canvasTex(512, 256, (g, w, h) => {
    g.drawImage(sky.image as HTMLCanvasElement, 0, 0, w, h / 2);   // la toile du ciel ne couvre que l'hémisphère du haut
    const br = g.createLinearGradient(0, h * 0.18, 0, h * 0.42); br.addColorStop(0, 'rgba(255,255,255,0)'); br.addColorStop(0.7, 'rgba(250,250,248,0.2)'); br.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = br; g.fillRect(0, h * 0.18, w, h * 0.24);
    const r = rng(71), hz = h * 0.5;
    for (let x = 0; x < w;) {                                                  // façades et arbres sur l'horizon
      const bw = 12 + r() * 40, bh = h * (0.03 + r() * 0.07), tree = r() < 0.3;
      if (tree) { g.fillStyle = '#4d6a36'; g.beginPath(); g.ellipse(x + bw / 2, hz - bh * 0.6, bw / 2, bh * 0.7, 0, 0, 7); g.fill(); }
      else { g.fillStyle = r() < 0.5 ? '#dccba6' : '#c6b692'; g.fillRect(x, hz - bh, bw, bh); g.fillStyle = '#4c5260'; g.fillRect(x, hz - bh - 3, bw, 3);
        g.fillStyle = '#3a3c42'; for (let yy = hz - bh + 3; yy < hz - 3; yy += 5) for (let xx = x + 2; xx < x + bw - 2; xx += 4) g.fillRect(xx, yy, 2, 2.5); }
      x += bw + r() * 6;
    }
    const gr = g.createLinearGradient(0, hz, 0, h); gr.addColorStop(0, '#a3977f'); gr.addColorStop(0.15, '#7a705e'); gr.addColorStop(1, '#4c463c');
    g.fillStyle = gr; g.fillRect(0, hz, w, h - hz);
  });
  t.mapping = THREE.EquirectangularReflectionMapping; return t;
}

const STONE = '#d1cab9';
function stoneBase(g: G, w: number, h: number, color = STONE, seed = 2): void { g.fillStyle = color; g.fillRect(0, 0, w, h); speckle(g, w, h, w * h / 60, 0.035, seed); }

// Une travée du soubassement : bossages et arcade en plein cintre.
function arcadeTexture(): THREE.CanvasTexture {
  const t = canvasTex(256, 320, (g, w, h) => {
    stoneBase(g, w, h, '#c7bfae');
    g.strokeStyle = 'rgba(90,70,40,0.45)'; g.lineWidth = 3;
    for (let y = 0; y <= h; y += 40) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    for (let j = 0; j < 8; j++) for (let i = 0; i < 3; i++) { const x = (i + (j % 2) * 0.5) * w / 2.5; g.beginPath(); g.moveTo(x, j * 40); g.lineTo(x, j * 40 + 40); g.stroke(); }
    const ax = w / 2, aw = 70, top = 96;
    const ins = g.createLinearGradient(0, top - aw, 0, h); ins.addColorStop(0, '#17131c'); ins.addColorStop(1, '#3a3038');
    g.fillStyle = ins; g.beginPath(); g.moveTo(ax - aw, h); g.lineTo(ax - aw, top + aw * 0.2); g.arc(ax, top + aw * 0.2, aw, Math.PI, 0); g.lineTo(ax + aw, h); g.closePath(); g.fill();
    g.strokeStyle = '#e1d9cb'; g.lineWidth = 7; g.stroke();
    g.fillStyle = 'rgba(255,225,160,0.16)'; g.fillRect(ax - aw + 12, h - 150, aw * 2 - 24, 150);       // lueur intérieure
    const ao = g.createLinearGradient(0, h - 50, 0, h); ao.addColorStop(0, 'rgba(40,25,40,0)'); ao.addColorStop(1, 'rgba(40,25,40,0.45)');
    g.fillStyle = ao; g.fillRect(0, h - 50, w, 50);
    const co = g.createLinearGradient(0, 0, 0, 30); co.addColorStop(0, 'rgba(40,25,40,0.4)'); co.addColorStop(1, 'rgba(40,25,40,0)');   // T45 : sous le bandeau de l'entresol
    g.fillStyle = co; g.fillRect(0, 0, w, 30);
  });
  t.wrapS = THREE.RepeatWrapping; return t;
}

// T38 : teinte des vitres peintes. Le masque ORM en fait un métal lisse : cette teinte est donc leur réflectance, claire et à
// peine bleutée pour renvoyer le ciel (avant : bleu nuit, qui éteignait le reflet).
const VITRE = ['#7f8c99', '#98a6b2', '#6d7884'];

// Une travée de l'étage noble : mur (sombre s'il est en retrait derrière la colonnade), haute fenêtre et mezzanine.
function loggiaTexture(dark: boolean): THREE.CanvasTexture {
  const t = canvasTex(256, 512, (g, w, h) => {
    stoneBase(g, w, h, dark ? '#9d9587' : '#cbc3b2', 4);
    const win = (y: number, hh: number, ww: number, arch: boolean) => {
      g.fillStyle = '#ddd6c7'; g.fillRect(w / 2 - ww / 2 - 9, y - 9, ww + 18, hh + 14);
      const gl = g.createLinearGradient(0, y, 0, y + hh); gl.addColorStop(0, VITRE[0]); gl.addColorStop(0.6, VITRE[1]); gl.addColorStop(1, VITRE[2]);
      g.fillStyle = gl; g.fillRect(w / 2 - ww / 2, y, ww, hh);
      if (arch) { g.fillStyle = '#ddd6c7'; g.beginPath(); g.moveTo(w / 2 - ww / 2 - 16, y - 9); g.lineTo(w / 2, y - 34); g.lineTo(w / 2 + ww / 2 + 16, y - 9); g.closePath(); g.fill(); }
      g.strokeStyle = 'rgba(235,225,200,0.8)'; g.lineWidth = 3; g.beginPath(); g.moveTo(w / 2, y); g.lineTo(w / 2, y + hh);
      for (let k = 1; k < 4; k++) { g.moveTo(w / 2 - ww / 2, y + hh * k / 4); g.lineTo(w / 2 + ww / 2, y + hh * k / 4); } g.stroke();
      g.fillStyle = 'rgba(255,236,190,0.18)'; g.fillRect(w / 2 - ww / 2, y, ww * 0.45, hh);
    };
    win(70, 110, 78, false); win(250, 210, 88, true);
    g.fillStyle = 'rgba(60,45,30,0.35)'; g.fillRect(0, 468, w, 6); g.fillRect(0, 0, w, 10);
    const sh = g.createLinearGradient(0, 0, 0, 120); sh.addColorStop(0, 'rgba(30,20,40,0.45)'); sh.addColorStop(1, 'rgba(30,20,40,0)');
    g.fillStyle = sh; g.fillRect(0, 0, w, 120);
  });
  t.wrapS = THREE.RepeatWrapping; return t;
}

// Immeubles de rapport le long de la rue : rangées de fenêtres, balcons filants, combles.
function streetTexture(): THREE.CanvasTexture {
  const t = canvasTex(256, 512, (g, w, h) => {
    stoneBase(g, w, h, '#cfc7b9', 9);
    g.fillStyle = '#6a6e80'; g.fillRect(0, 0, w, 70);                                               // comble en zinc
    for (let j = 0; j < 5; j++) for (let i = 0; i < 2; i++) {
      const x = 36 + i * 128, y = 96 + j * 82, hh = j === 4 ? 64 : 58;
      g.fillStyle = j === 4 ? '#2a2630' : VITRE[1]; g.fillRect(x, y, 56, hh);
      g.fillStyle = 'rgba(255,230,170,0.15)'; g.fillRect(x, y, 24, hh);
      g.strokeStyle = '#e7e2d6'; g.lineWidth = 4; g.strokeRect(x - 3, y - 3, 62, hh + 6);
    }
    g.fillStyle = '#2b2730'; for (const y of [176, 422]) g.fillRect(0, y, w, 5);                     // balcons
    g.fillStyle = 'rgba(70,55,35,0.35)'; g.fillRect(0, 70, w, 6);
  });
  t.wrapS = THREE.RepeatWrapping; return t;
}

// Carte ORM (vert = rugosité, bleu = métal) : la pierre est mate, les vitres sont lisses et réfléchissantes.
function glassMask(w: number, h: number, rects: [number, number, number, number][]): THREE.CanvasTexture {
  const t = canvasTex(w, h, g => { g.fillStyle = 'rgb(0,235,0)'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgb(0,26,235)'; for (const [x, y, ww, hh] of rects) g.fillRect(x, y, ww, hh); }, false);
  t.wrapS = THREE.RepeatWrapping; return t;
}
const LOGGIA_GLASS: [number, number, number, number][] = [[89, 70, 78, 110], [84, 250, 88, 210]];
const STREET_GLASS: [number, number, number, number][] = [0, 1, 2, 3, 4].flatMap(j => [0, 1].map(i => [36 + i * 128, 96 + j * 82, 56, j === 4 ? 64 : 58] as [number, number, number, number]));

function waveNormals(): THREE.CanvasTexture {
  const N = 128, t = canvasTex(N, N, (g, w, h) => {
    const img = g.createImageData(w, h), H = (x: number, y: number) => Math.sin(x * 0.196 + y * 0.098) + 0.6 * Math.sin(x * 0.393 - y * 0.294 + 1.3) + 0.4 * Math.sin(-x * 0.147 + y * 0.589 + 2.1) + 0.3 * Math.sin(x * 0.785 + y * 0.687);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const dx = H(x + 1, y) - H(x - 1, y), dy = H(x, y + 1) - H(x, y - 1), i = (y * w + x) * 4;
      img.data[i] = 128 + dx * 60; img.data[i + 1] = 128 + dy * 60; img.data[i + 2] = 255; img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
  }, false);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

// La Seine (T38) : eau turquoise qui reflète le ciel, sans passe de rendu supplémentaire. Un seul fragment shader non éclairé,
// tenu au plus bas coût (revue : le fleuve couvre un quart de l'image depuis un ballon) :
// - deux lectures d'une texture de pentes qui défilent en sens croisés (coordonnées calculées par sommet, filtrage bilinéaire sur le
//   mip le plus proche, sans anisotropie) ; l'amplitude baisse avec la distance ;
// - réflexion au premier ordre en la pente (ni normalisation ni `reflect`) ;
// - le ciel réfléchi est lu dans une petite image « en dôme » (projection stéréographique de la toile du ciel, calculée une fois au
//   chargement) : une lecture de texture ordinaire, sans atan ni asin par pixel ; la ville voilée de l'autre rive y est déjà peinte
//   au ras de l'horizon ;
// - reflet du mur de quai quand le rayon réfléchi arrive sous son arête (sans division) ; Fresnel plafonné et éclat du soleil par
//   carrés successifs (aucun `pow`) ; brouillard de la scène.
const SEINE_Y = -2.6;
// Pentes des vaguelettes (R, V = pente en x et en y) : seize ondes de directions et de longueurs tirées au sort, à vecteurs d'onde
// entiers pour que la texture se répète sans couture ; sans la trame régulière de la houle des fontaines (quatre sinus).
function riverNormals(): THREE.CanvasTexture {
  const N = 128, r = rng(38), W = Array.from({ length: 16 }, () => { const kx = Math.round((r() - 0.5) * 8), ky = Math.round(1 + r() * 9) * (r() < 0.5 ? -1 : 1); return [kx, ky, r() * 6.283, 1 / Math.hypot(kx, ky)]; });
  const t = canvasTex(N, N, (g, w, h) => { const img = g.createImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let dx = 0, dy = 0;
      for (const [kx, ky, ph, am] of W) { const c = Math.cos((kx * x + ky * y) * 6.283185 / N + ph) * am; dx += c * kx; dy += c * ky; }
      const i = (y * w + x) * 4; img.data[i] = 128 + dx * 22; img.data[i + 1] = 128 + dy * 22; img.data[i + 2] = 255; img.data[i + 3] = 255; }
    g.putImageData(img, 0, 0); }, false);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 1; t.minFilter = THREE.LinearMipmapNearestFilter; return t;
}
// Ciel « en dôme » pour le reflet : direction R (R.y ≥ 0) ↔ point R.xz / (1 + R.y) du disque unité. Chaque texel relit la toile du
// ciel (même projection que la sphère : u = atan(z, −x) / 2π, v = hauteur / 90°), relevée de 4,5° au-dessus du voile pâle de
// l'horizon ; sous 1 à 5° de hauteur, la teinte de la ville voilée de l'autre rive.
function skyDome(sky: THREE.Texture, city: [number, number, number]): THREE.CanvasTexture {
  const src = sky.image as HTMLCanvasElement, sw = src.width, sh = src.height, S = src.getContext('2d')!.getImageData(0, 0, sw, sh).data, N = 256;
  const t = canvasTex(N, N, (g, w, h) => { const img = g.createImageData(w, h);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const px = (i + 0.5) / w * 2 - 1, pz = 1 - (j + 0.5) / h * 2, r2 = Math.min(1, px * px + pz * pz), ry = (1 - r2) / (1 + r2), k = (1 + ry) / Math.max(1, Math.hypot(px, pz));
      const u = Math.atan2(pz * k, -px * k) / 6.283185, v = Math.min(0.999, Math.asin(ry) / 1.570796 + 0.05);
      const o = (Math.min(sh - 1, Math.floor((1 - v) * sh)) * sw + Math.floor((u - Math.floor(u)) * sw) % sw) * 4, d = (j * w + i) * 4;
      const c = Math.min(1, Math.max(0, (ry - 0.02) / 0.065));   // 0 : ville voilée, 1 : ciel
      for (let q = 0; q < 3; q++) img.data[d + q] = city[q] + (S[o + q] - city[q]) * c;
      img.data[d + 3] = 255; }
    g.putImageData(img, 0, 0); });
  t.anisotropy = 1; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; return t;
}
function riverMaterial(sky: THREE.Texture, sun: THREE.Vector3, bank: number, far: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    name: 't38-seine', fog: true,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), tN: { value: riverNormals() }, tDome: { value: skyDome(sky, [143, 163, 184]) }, uT: { value: 0 }, uSun: { value: sun.clone() },
      uBank: { value: new THREE.Vector2(bank, far) }, uTop: { value: new THREE.Vector2(1.1 - SEINE_Y, -SEINE_Y) },   // hauteur du parapet de la place et du quai opposé au-dessus de l'eau
      uDeep: { value: new THREE.Color(0x0b6d7c) }, uShallow: { value: new THREE.Color(0x2aa5a4) }, uQuay: { value: new THREE.Color(0xc9b68e) } },   // uQuay : pierre du quai de la place (au soleil) ; le mur d'en face, à l'ombre, en garde 55 %
    vertexShader: `uniform float uT; varying vec3 vToCam; varying vec4 vUv; varying float vZ;
#include <fog_pars_vertex>
void main() { vec4 w = modelMatrix * vec4( position, 1.0 ); vToCam = cameraPosition - w.xyz; vZ = w.z;
  // les deux lectures de pentes, étirées dans le sens du courant (x), la seconde tournée de 37° ; tout est linéaire : exact par sommet
  vUv = vec4( w.xz * vec2( 0.021, 0.052 ) + uT * vec2( 0.016, 0.006 ), mat2( 0.8, -0.6, 0.6, 0.8 ) * w.xz * vec2( 0.047, 0.13 ) + uT * vec2( -0.023, 0.031 ) );
  vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
#include <fog_vertex>
}`,
    fragmentShader: `uniform sampler2D tN; uniform sampler2D tDome; uniform vec3 uSun; uniform vec2 uBank; uniform vec2 uTop; uniform vec3 uDeep; uniform vec3 uShallow; uniform vec3 uQuay;
varying vec3 vToCam; varying vec4 vUv; varying float vZ;
#include <common>
#include <fog_pars_fragment>
void main() {
  float d2 = dot( vToCam, vToCam ), inv = inversesqrt( d2 ); vec3 V = vToCam * inv;
  vec2 sl = ( texture2D( tN, vUv.xy ).xy + texture2D( tN, vUv.zw ).xy - 1.0 ) * ( 0.27 * clamp( 1.0 - d2 * inv * 0.0035, 0.3, 1.0 ) );
  // normale ( sl.x, 1, sl.y ) non normalisée : produit scalaire et rayon réfléchi au premier ordre en la pente
  float sv = dot( sl, V.xz ), nv = max( V.y + sv, 0.0 );
  vec3 R = vec3( 2.0 * nv * sl.x - V.x, abs( V.y + 2.0 * sv ) + 0.002, 2.0 * nv * sl.y - V.z );
  vec3 refl = texture2D( tDome, R.xz * ( 0.5 / ( 1.0 + R.y ) ) + 0.5 ).rgb;
  // mur de quai : le rayon réfléchi atteint la berge sous son arête quand R.y × distance à la berge < hauteur × |R.z|
  bool south = R.z > 0.0;
  float q = R.y * ( south ? uBank.y - vZ : vZ - uBank.x ) - ( south ? uTop.y : uTop.x ) * abs( R.z );
  refl = mix( south ? uQuay * 0.55 : uQuay, refl, clamp( q * 2.0 + 0.5, 0.0, 1.0 ) );
  float f = 1.0 - nv; f *= f; f = 0.03 + 0.62 * f * f;   // Fresnel plafonné : même en incidence rasante (caméra du jeu) l'eau garde sa teinte turquoise
  vec3 col = mix( mix( uDeep, uShallow, clamp( 0.3 + ( sl.x + sl.y ) * 2.2, 0.0, 1.0 ) * ( 0.3 + 0.7 * nv ) ), refl, f );
  // éclat du soleil : puissances 32 (halo) et 256 (étincelles) par carrés successifs
  float sp = max( dot( R, uSun ), 0.0 ); sp *= sp; sp *= sp; sp *= sp; sp *= sp; sp *= sp; float sp32 = sp; sp *= sp; sp *= sp; sp *= sp;
  col += vec3( 1.0, 0.93, 0.8 ) * ( sp * 5.0 + sp32 * 0.1 );
  gl_FragColor = vec4( col, 1.0 );
#include <tonemapping_fragment>
#include <colorspace_fragment>
#include <fog_fragment>
}`,
  });
}


// ---------- Géométrie utilitaire ----------

type Part = [geo: THREE.BufferGeometry, color: number];
function colored(parts: Part[]): THREE.BufferGeometry {
  const col = new THREE.Color();
  return mergeGeometries(parts.map(([geo, c]) => {
    const g = geo.index ? geo.toNonIndexed() : geo; g.deleteAttribute('uv');
    col.setHex(c); const n = g.attributes.position.count, arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { arr[i * 3] = col.r; arr[i * 3 + 1] = col.g; arr[i * 3 + 2] = col.b; }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3)); return g;
  }))!;
}
const box = (w: number, h: number, d: number, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const cyl = (rt: number, rb: number, h: number, seg: number, x = 0, y = 0, z = 0) => new THREE.CylinderGeometry(rt, rb, h, seg).translate(x, y, z);
let LO = false;   // géométries allégées (foule)
const ball = (r: number, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) => new THREE.SphereGeometry(r, LO ? 6 : 10, LO ? 4 : 8).scale(sx, sy, sz).translate(x, y, z);
const lathe = (pts: [number, number][], seg = 16) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
function texBox(w: number, h: number, d: number): THREE.BoxGeometry {
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv;
  for (let i = 0; i < 8; i++) uv.setX(i, uv.getX(i) * d / w);
  return g;
}
const vcFlat = aoSol(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));   // T45 : pied assombri par le sol
const vcSmooth = aoSol(new THREE.MeshLambertMaterial({ vertexColors: true }));
// T52 : les mêmes pour la pierre des palais, du quai, du pont et des chevaux, à part du mobilier et des personnages (le calcaire
// photo n'y est posé que sur les sommets couleur pierre) ; même programme que les deux ci-dessus tant que le paquet n'est pas là
const vcFlatP = hdMonu(aoSol(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })));
const vcSmoothP = hdMonu(aoSol(new THREE.MeshLambertMaterial({ vertexColors: true })));
// Pierre de taille (revue T7) : bassins et plate-forme de l'obélisque. Créés ici, avant le matériau du sol : three.js trie les opaques
// par numéro de matériau d'abord, et un mur dessiné après le sol laisse le coûteux shader du sol tourner sous lui (+15 % mesuré).
const basinMat = new THREE.MeshLambertMaterial({ vertexColors: true }), vcStone = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });

// Plan du sol (repère local : x, y de la simulation) percé de trous rectangulaires, avec les UV de PlaneGeometry.
function holedRect(hw: number, hh: number, holes: [number, number][][]): THREE.BufferGeometry {
  const c: [number, number][] = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]], hs = holes.map(h => [...h].reverse() as [number, number][]), p = [...c, ...hs.flat()];
  const tri = THREE.ShapeUtils.triangulateShape(c.map(([x, y]) => new THREE.Vector2(x, y)), hs.map(h => h.map(([x, y]) => new THREE.Vector2(x, y))));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p.flatMap(([x, y]) => [x, y, 0]), 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(p.flatMap(() => [0, 0, 1]), 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(p.flatMap(([x, y]) => [(x + hw) / (2 * hw), (y + hh) / (2 * hh)]), 2));
  g.setIndex(tri.flat()); return g;
}

// Encadrements en relief des fenêtres de l'étage noble (T7), calés sur les travées peintes de la loggia (13 travées sur 70 m, mur à z = +4
// dans le repère du palais) : appuis, corniches et frontons triangulaires des grandes baies. Ils avancent de
// 15 à 30 cm : la vitre peinte se lit en retrait et les faces de côté prennent l'ombrage. Mezzanine laissée peinte
// (chambranles, consoles et cadres de mezzanine retirés pour le coût d'image ; l'encadrement peint suffit).
function windowFrames(): Part[] {
  const P: Part[] = [], F = 0xdfd8c9, Z = 4;
  const pediment = new THREE.CylinderGeometry(1, 1, 0.3, 3, 1).rotateZ(Math.PI / 2).rotateY(Math.PI / 2);
  for (let i = 0; i < 13; i++) {
    const x = -35 + (i + 0.5) * 70 / 13;
    const y0 = 8.28, y1 = 13.45, w = 1.85;   // grande baie peinte (la mezzanine reste peinte)
    P.push([box(w + 0.6, 0.14, 0.3, x, y0 - 0.08, Z + 0.15), F], [box(w + 0.5, 0.16, 0.24, x, y1 + 0.16, Z + 0.12), F],
      [pediment.clone().scale(w / 2 + 0.35, 0.42, 1).translate(x, y1 + 0.45, Z + 0.14), F]);
  }
  // archivoltes des 17 arcades du soubassement (façade à z = +10), clé saillante
  for (let i = 0; i < 17; i++) {
    const x = -48 + (i + 0.5) * 96 / 17;
    P.push([new THREE.TorusGeometry(1.62, 0.1, 3, 5, Math.PI).scale(1, 1, 0.8).translate(x, 4.59, 10.04), 0xdfd8c9], [box(0.36, 0.5, 0.2, x, 6.3, 10.08), 0xdfd8c9]);
  }
  return P;
}

export interface World { scene: THREE.Scene; props: Prop[]; knockProp(i: number, dx: number, dy: number, now: number): void; update(t: number, px: number, py: number): void; setShadows(on: boolean): void;
  /** T34 : résolue quand les constructions différées (figures sculptées, niveaux proches) sont finies ; hater() les finit tout de suite. */
  ready: Promise<void>; hater(): void }

export function buildScene(renderer: THREE.WebGLRenderer): World {
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(HAZE, 120, 1100);
  const skyTex = skyTexture(); skyTex.repeat.set(1, 2); skyTex.offset.set(0, -1);   // hémisphère du haut seulement ; dessous : dernière ligne (horizon) répétée
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(900, 24, 16), new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false, depthWrite: false })));
  // Reflets : le ciel sert de carte d'environnement aux carrosseries, aux vitres et à l'eau
  const envSrc = envTexture(skyTex);
  const pm = new THREE.PMREMGenerator(renderer), env = pm.fromEquirectangular(envSrc).texture; scene.environment = env; pm.dispose(); envSrc.dispose();
  scene.environmentIntensity = 0.6;
  // T38 : `envMapIntensity` d'un matériau n'agit que si la carte lui est donnée en propre (sinon Three.js applique l'intensité de
  // la scène). Les matières qui doivent refléter le ciel la reçoivent donc explicitement : métal et dorures ici, vitres des palais,
  // eau des fontaines plus bas, carrosseries et vitres dans cars.ts (qui lit `scene.environment`).
  vcMetal.envMap = env;

  // Lumière d'été (T36) : soleil chaud et fort à 30°, ciel bleu en appoint ; l'ombre ne garde qu'un tiers de la lumière, à peine refroidie (revue : la pierre à l'ombre virait au bleu ardoise)
  scene.add(new THREE.HemisphereLight(0xd0dcf2, 0xa8946e, 0.5));
  const sun = new THREE.DirectionalLight(0xffe9c8, 2.7);
  const sunDir = new THREE.Vector3(-SH.dx * SH.k, 1, SH.dy * SH.k).normalize();
  sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
  const sc = sun.shadow.camera; sc.left = sc.bottom = -24; sc.right = sc.top = 24; sc.near = 1; sc.far = 160; sc.updateProjectionMatrix();
  sun.shadow.bias = -0.0015; sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);

  const tex = { arcade: arcadeTexture(), loggia: loggiaTexture(true), wall: loggiaTexture(false), street: streetTexture() };
  const orm = { loggia: glassMask(256, 512, LOGGIA_GLASS), street: glassMask(256, 512, STREET_GLASS) };
  const glazed = (map: THREE.CanvasTexture, mask: THREE.CanvasTexture, n: number) => { const m = mask.clone(); m.repeat.x = n; m.needsUpdate = true;
    const t = map.clone(); t.repeat.x = n; t.needsUpdate = true; const mat = new THREE.MeshStandardMaterial({ map: t, roughnessMap: m, metalnessMap: m, roughness: 1, metalness: 1 });
    // T38 : le reflet du ciel n'est renforcé que sur les vitres (métal du masque) ; la pierre garde l'éclairage d'ambiance de la scène
    // et la normale des vitres est relevée vers le ciel : vues de loin, à l'horizontale, elles renverraient sinon la bande d'horizon
    // de la carte (façades, arbres) au lieu du bleu ; l'astuce ne coûte qu'une addition par pixel de façade.
    mat.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n normal = normalize( normal + ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz * ( ${VITRE_LEVEE.toFixed(2)} * metalnessFactor ) );`)
      .replace('#include <aomap_fragment>', `reflectedLight.indirectSpecular *= 1.0 + ${VITRE_REFLET.toFixed(2)} * metalnessFactor;\n#include <aomap_fragment>`); hdMurShader(sh, true); };
    mat.customProgramCacheKey = () => 'vitres'; mat.name = 't38-vitres'; return hdInscrire(mat, 'mur'); };
  const rep = (t: THREE.CanvasTexture, n: number) => { const c = t.clone(); c.repeat.x = n; c.needsUpdate = true; return c; };
  const lam = (color: number, o: THREE.MeshLambertMaterialParameters = {}) => new THREE.MeshLambertMaterial({ color, ...o });
  const stone = lam(0xd7d0c0), slate = lam(0x596074);
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0, ry = 0) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; m.matrixAutoUpdate = false; m.updateMatrix(); scene.add(m); return m;
  };
  const inst = (geo: THREE.BufferGeometry, mat: THREE.Material, ms: THREE.Matrix4[]) => { const im = new THREE.InstancedMesh(geo, mat, ms.length); ms.forEach((m, i) => im.setMatrixAt(i, m)); scene.add(im); return im; };
  const T = (x: number, y: number, z: number, ry = 0, s = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(s, s, s));

  // --- Sol : grande texture (couleurs, marquages, ombres peintes) × pavés répétés pour la netteté de près ---
  const gt = groundTextures(renderer.capabilities.maxTextureSize), detail = detailTexture();
  const groundMat = new THREE.MeshStandardMaterial({ map: gt.map, roughness: 0.7, metalness: 0, envMapIntensity: 0.55 });
  // Détail : un seul échantillon de la texture à quatre matériaux, pondéré par le masque ; rugosité par matériau,
  // plus faible sur les traces de roues ; relief simulé par la pente du détail (dérivées écran, aucune texture de plus).
  groundMat.onBeforeCompile = sh => {
    sh.uniforms.detailMap = { value: detail }; sh.uniforms.groundC = { value: gt.chroma }; sh.uniforms.matMask = { value: gt.mask }; Object.assign(sh.uniforms, hdU);
    sh.fragmentShader = sh.fragmentShader.replace('uniform vec3 diffuse;', 'uniform vec3 diffuse;\nuniform sampler2D groundC;' + YCC_GLSL + GROUND_GLSL + '\nuniform sampler2D detailMap;\nuniform sampler2D matMask;' + HD_SOL_PARS)
      .replace('#include <map_fragment>', `
	// (T11) carte : luminance et chrominance jaune–bleu ; groundC (demi-résolution) : chrominance vert–magenta (ycc.ts)
	vec2 gF = texture2D( map, vMapUv ).rg;
	diffuseColor.rgb *= groundLin( gF.r, gF.g, texture2D( groundC, vMapUv ).r );
	vec2 dUv = vMapUv * vec2( ${(WORLD.halfW * 2 / DETAIL_TILE).toFixed(3)}, ${(WORLD.halfH * 2 / DETAIL_TILE).toFixed(3)} );
	vec4 mk = texture2D( matMask, vMapUv );
	vec4 wm = vec4( mk.rgb, max( 0.0, 1.0 - mk.r - mk.g - mk.b ) );
	wm = wm * wm * wm; wm /= max( dot( wm, vec4( 1.0 ) ), 1e-3 );          // transitions nettes malgré le masque à 0,33 m
	vec4 dd = texture2D( detailMap, dUv );
	// Couronne de pavés en rangs droits autour des fontaines : A sur dallage = pavés (le canal dalles, 6 fois plus fin)
	float ring = mk.a * wm.g, pol = mk.a - ring;
	// (rangs droits calculés, sans seconde lecture de texture : joints sombres d'une grille de 10 × 11 cm décalée d'un rang sur deux)
	vec2 rq = dUv * vec2( 24.0, 22.0 ); rq.x += 0.5 * mod( floor( rq.y ), 2.0 ); vec2 rf = abs( fract( rq ) - 0.5 );
	float rfd = clamp( 1.6 - length( fwidth( rq ) ) * 2.2, 0.0, 1.0 );           // s'efface au loin (pas de moiré)
	dd.g = mix( dd.g, 0.5 + rfd * ( 0.12 - 0.32 * smoothstep( 0.36, 0.48, max( rf.x, rf.y ) ) ), ring );
	float dt = dot( dd, wm );
	vec2 sg = dUv * vec2( 2.0, 4.0 ); sg.x -= 0.5 * mod( floor( sg.y ), 2.0 );
	dt *= 1.0 + wm.g * ( 1.0 - ring ) * ( fract( sin( dot( floor( sg ), vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ) - 0.5 ) * 0.2;
	// Contre la répétition : le détail s'efface avec la distance (là où sa grille se lit en moiré) et une teinte
	// basse fréquence, cuite dans la texture de sol, casse la répétition de 2,4 m. Une seule lecture du détail par pixel (revue de D-2).
	float fd = clamp( 1.45 - length( fwidth( dUv ) ) * 4.5, 0.3, 1.0 );
	dt = 0.5 + ( dt - 0.5 ) * fd;
	// (la teinte basse fréquence qui casse la répétition est cuite dans la texture de sol : plus de lecture floue ici)
	// Peinture des chaussées plus nette de près (revue de D-2) : la couverture de peinture, lue dans la luminance sur pavés et
	// asphalte (la peinture n'est jamais posée ailleurs), est raidie autour de 0,5 en proportion du grossissement de la texture.
	float pl = smoothstep( 0.3, 0.62, dot( diffuseColor.rgb, vec3( 0.3, 0.59, 0.11 ) ) ) * ( wm.r + wm.b );
	float pk = clamp( 0.22 / max( fwidth( pl ), 1e-4 ), 1.0, 5.0 );
	diffuseColor.rgb += ( clamp( ( pl - 0.5 ) * pk + 0.5, 0.0, 1.0 ) - pl ) * ( wm.r + wm.b ) * vec3( 0.36, 0.35, 0.33 );
${hdSolCouleur(WORLD.halfW * 2, WORLD.halfH * 2)}
	diffuseColor.rgb *= dt * 2.0;`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
	roughnessFactor = clamp( dot( wm, vec4( 0.8, 0.66, 0.9, 0.97 ) ) * ( 0.62 + dt * 0.76 ) * ( 1.0 - pol * 0.42 ), 0.18, 1.0 );${HD_SOL_RUGOSITE}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
	{ vec2 dh = vec2( dFdx( dt ), dFdy( dt ) ) * 0.9;
	  vec3 sx = normalize( dFdx( - vViewPosition ) ), sy = normalize( dFdy( - vViewPosition ) ), r1 = cross( sy, normal ), r2 = cross( normal, sx );
	  float fd = dot( sx, r1 ) * faceDirection;
	  normal = normalize( abs( fd ) * normal - sign( fd ) * ( dh.x * r1 + dh.y * r2 ) ); }${HD_SOL_NORMALE}`);
  };
  hdInscrire(groundMat, 'sol');   // T52 : variante photo posée après le départ
  // Dessus des dallages surélevés (T16 D-2) fusionnés dans le maillage du sol : même matériau, aucun draw call de plus
  // Tranchée du tunnel sud (T16 D-6) : le sol et le disque lointain sont percés au-dessus, la tranchée est dessinée dessous.
  const holes = trenchHole();
  const ground = new THREE.Mesh(mergeGeometries([...raisedTops(holes), holes.length ? holedRect(WORLD.halfW, WORLD.halfH, holes) : new THREE.PlaneGeometry(WORLD.halfW * 2, WORLD.halfH * 2)])!, groundMat);   // dessus d'abord : le plan caché derrière est rejeté par le test de profondeur
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  // bordures de granit : un seul maillage pour toute la place. T45 : le contact du caniveau ne monte que sur 30 cm (avec celui des
  // murs, 1,1 m, toute la face de 22 cm fonçait de 40 %) ; un programme de plus, aucun draw call.
  add(kerbGeometry(), aoSol(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), 0.3));
  // Sol lointain : dodécagone de 580 m (l'horizon de la ville, anneau à 560 m, se pose sur son bord). T38 : il couvrait le
  // fleuve ; il est maintenant coupé en deux le long des berges (calotte nord avec la place, calotte sud) et la Seine coule entre.
  const farRing = Array.from({ length: 12 }, (_, k) => new THREE.Vector2(580 * Math.cos(k * Math.PI / 6), 580 * Math.sin(k * Math.PI / 6)));
  const cap = (y0: number, north: boolean) => { const out: THREE.Vector2[] = [], inside = (q: THREE.Vector2) => north ? q.y >= y0 : q.y <= y0;
    farRing.forEach((q, k) => { const r = farRing[(k + 1) % 12], qi = inside(q); if (qi) out.push(q); if (qi !== inside(r)) out.push(new THREE.Vector2(q.x + (r.x - q.x) * (y0 - q.y) / (r.y - q.y), y0)); });
    return new THREE.Shape(out); };
  const farNorth = cap(OSM_REF.south.bankY, true), farSouth = cap(OSM_REF.south.farBankY, false);
  for (const h of holes) farNorth.holes.push(new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y))));
  // mur de quai de la rive opposée (face tournée vers la place), dans le même maillage : posé dans celui du pont, il en élargissait
  // la sphère englobante à 580 m et le pont n'était plus jamais écarté par le frustum (+1 draw call dans toutes les vues)
  const farWall = new THREE.PlaneGeometry(1120, 3).rotateX(-Math.PI / 2).translate(0, OSM_REF.south.farBankY, -1.5);
  const far = new THREE.Mesh(mergeGeometries([new THREE.ShapeGeometry([farNorth, farSouth]), farWall])!, lam(0xb3b0a6)); far.rotation.x = -Math.PI / 2; far.position.y = -0.06; far.name = 't38-sol-lointain'; scene.add(far);

  // --- Obélisque ---
  // Marches et plateforme de granit pâle, corniche grise, bande claire des appareils d'éclairage au pied du fût (T16 D-4)
  // (revue T7 : pierre de taille, appareil et teinte par bloc, dans le même draw call)
  vcStone.onBeforeCompile = sh => stoneShader(sh, '1.0'); vcStone.customProgramCacheKey = () => 'vcStone'; aoSol(vcStone);
  add(colored([[box(9.2, 0.5, 9.2, 0, 0.25, 0), 0xb4b0a6], [box(8, 0.5, 8, 0, 0.75, 0), 0xc2beb3], [box(4.6, 0.5, 4.6, 0, 5.45, 0), 0x9d9a94], [box(4.3, 0.12, 4.3, 0, 5.14, 0), 0x8a8782], [box(2.62, 0.2, 2.62, 0, 5.8, 0), 0xd8d6cf]]), vcStone);
  // Piédestal de granit gris : schémas de l'érection et inscriptions dorés (or métallique via le masque rugosité/métal)
  const ped = pedestalTextures();
  add(pedestalBox(4.1, 4.2), new THREE.MeshStandardMaterial({ map: ped.map, roughnessMap: ped.orm, metalnessMap: ped.orm, roughness: 1, metalness: 1, envMapIntensity: 1.4 }), 0, 3.1, 0);
  // fût de granit rose : signes abstraits en creux (ombre et arête claire peintes), cartouches, épaufrures et coulures (T7)
  add(new THREE.CylinderGeometry(1.08, 1.78, 22, 4, 1, true), lam(0xffffff, { map: obeliskTexture() }), 0, 16.7, 0, Math.PI / 4);
  // Pyramidion et pointe dorés, grille basse noire à pointes et palmettes dorées : un seul maillage
  add(obeliskMetal(), vcMetal);

  // Deux niveaux de détail par famille (proche ≤ R m, 45 par défaut ; lointain), réaffectés quand le joueur s'est déplacé de plus de 4 m :
  // 2 draw calls par famille. Couleurs d'instance facultatives (statues noircies ou restaurées), suivies lors des réaffectations.
  const lods: ((px: number, py: number) => void)[] = [];
  // Un niveau proche donné comme fonction (figures sculptées, T7) est calculé plus tard, une famille par tâche après la construction
  // de la scène : le chargement n'attend pas, et d'ici là le niveau proche montre la géométrie lointaine.
  const later: (() => void)[] = [];
  const lodSet = (near: THREE.BufferGeometry | (() => THREE.BufferGeometry), farG: THREE.BufferGeometry, ms: THREE.Matrix4[], R = 45, cols?: THREE.Color[]) => {
    const a = new THREE.InstancedMesh(typeof near === 'function' ? farG : near, vcMetal, ms.length), b = new THREE.InstancedMesh(farG, vcMetal, ms.length), p = new THREE.Vector3(), at = { x: 1e9, y: 1e9 };
    scene.add(a, b); if (cols) { a.setColorAt(0, cols[0]); b.setColorAt(0, cols[0]); }
    // tri hors champ (revue T7) : sphère englobante des seules instances affichées, recalculée à chaque réaffectation
    const xy = ms.map(m => { p.setFromMatrixPosition(m); return [p.x, -p.z]; });
    const f = (px: number, py: number) => { if (Math.hypot(px - at.x, py - at.y) < 4) return; at.x = px; at.y = py;
      let n = 0, k = 0; ms.forEach((m, i) => { const [o, j] = Math.hypot(xy[i][0] - px, xy[i][1] - py) < R ? [a, n++] : [b, k++]; o.setMatrixAt(j, m); if (cols) o.setColorAt(j, cols[i]); });
      a.count = n; b.count = k; a.instanceMatrix.needsUpdate = b.instanceMatrix.needsUpdate = true;
      if (cols) a.instanceColor!.needsUpdate = b.instanceColor!.needsUpdate = true;
      a.computeBoundingSphere(); b.computeBoundingSphere(); };
    f(0, 0); lods.push(f);
    if (typeof near === 'function') later.push(() => { a.geometry = near(); a.computeBoundingSphere(); });
  };

  // --- Fontaines : bassin, vasques en bronze, eau réfléchissante, jets animés ---
  // T16 D-4 + T7 : figures de bronze brun-vert et dorures (un maillage par fontaine), mur à pilastres et urnes (T42), margelle mouillée,
  // eau sombre à double houle, nappes qui tombent des vasques et écume (un maillage pour les deux fontaines), embruns en points.
  const waves = waveNormals(); waves.repeat.set(3, 3);
  const water = new THREE.MeshStandardMaterial({ color: 0x2d5a4a,   // T42 : eau verdâtre des photos (0x2c5658 avant)
    metalness: 0.05, roughness: 0.05, transparent: true, opacity: 0.9, normalMap: waves, normalScale: new THREE.Vector2(0.18, 0.18), envMap: env, envMapIntensity: 1.1 });   // T42 : 1,5 → 1,1, le ciel bleu masquait le vert
  // seconde lecture de la carte de houle, tournée et à une autre échelle : la répétition disparaît et l'eau semble bouger dans deux sens
  water.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;',
    'vec3 mapN = ( texture2D( normalMap, vNormalMapUv ).xyz + texture2D( normalMap, mat2( 0.8, -0.6, 0.6, 0.8 ) * vNormalMapUv * 1.7 + 0.31 ).xyz ) - 2.0; mapN.z = max( mapN.z, 0.4 );'); };
  const fountains = STATICS.filter(s => s.tag === 'fountain');
  const FS = (fountains[0] as { r: number }).r / 9.9;   // diamètre réel du bassin
  // mur du bassin : pierre de taille en cylindre autour de l'axe (blocs de 1 m d'arc, assises de 50 cm), même draw call (revue T7)
  basinMat.onBeforeCompile = sh => stoneShader(sh, '1.0', 'cyl', Math.round(9.9 * FS * Math.PI * 2));
  basinMat.customProgramCacheKey = () => 'basin'; aoSol(basinMat);
  const basin = basinGeo(FS), fMetal = fountainMetal(FS), fWater = waterGeo(FS), mouths: number[][] = [], curtains: THREE.BufferGeometry[] = [];
  for (const f of fountains) {
    add(basin, basinMat, f.x, 0, -f.y); add(fWater, water, f.x, 0, -f.y);
    for (const m of fMetal.mouths) { const l = Math.hypot(m.x, m.z); mouths.push([m.x + f.x, m.y, m.z - f.y, m.x / l, m.z / l]); }
    curtains.push(curtainGeo(FS).translate(f.x, 0, -f.y));
  }
  // figures sculptées de près (≤ 20 m du centre du bassin, ~10 m du bord), figures simples au-delà : toujours deux draw calls pour les deux fontaines (T7)
  lodSet(fMetal.near, fMetal.far, fountains.map(f => T(f.x, 0, -f.y, 0)), 20);
  const fall = curtainTexture(); fall.name = 'nappe-fontaine';
  add(mergeGeometries(curtains)!, new THREE.MeshBasicMaterial({ map: fall, color: 0xe4f0f2, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
  // Embruns : jet central, jets des poissons, brume au pied des nappes (un nuage de points, positions recalculées à chaque image)
  const PER = 12, MIST = 24, nSpray = fountains.length * (PER + MIST) + mouths.length * PER;
  const sprayPos = new Float32Array(nSpray * 3), sprayGeo = new THREE.BufferGeometry(); sprayGeo.setAttribute('position', new THREE.BufferAttribute(sprayPos, 3));
  const sprayTex = canvasTex(32, 32, g => { const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.4, 'rgba(240,248,255,0.35)'); gr.addColorStop(1, 'rgba(240,248,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 32, 32); });
  const spray = new THREE.Points(sprayGeo, new THREE.PointsMaterial({ map: sprayTex, color: 0xf2f8fb, size: 0.42, transparent: true, opacity: 0.8, depthWrite: false }));
  spray.frustumCulled = false; scene.add(spray);
  const dm = new THREE.Matrix4();

  // --- Pavillons d'angle (guérites) et statues assises ---
  // T16 D-5 : portes blanches à losanges, petites fenêtres, médaillons ovales à couronne sur les flancs ; patine calculée dans le
  // shader (croûtes noires, coulures sous la corniche, mousse au socle). Lille et Strasbourg (nord-est et est) sont restaurées,
  // claires ; les six autres sont noircies. Un attribut instancié porte la salissure : toujours un seul draw call.
  const W8 = 0xeeece6, DK = 0x4a4a48, LZ = 0x9a9890, MED = 0xcfc8b9, LAU = 0x8f8a6a;
  const pavParts: [THREE.BufferGeometry, number][] = [[mouluresCarrees([[3.7, 0], [3.7, 0.42], [3.55, 0.52], [3.45, 0.6], [3.3, 0.66]]), 0xbeb7a7], [box(6.6, 4.6, 6.6, 0, 2.9, 0), 0xd5cebe], [box(5.2, 3.2, 0.1, 0, 2.9, 3.31), 0xbcb5a5], [box(5.2, 3.2, 0.1, 0, 2.9, -3.31), 0xbcb5a5],
    [box(0.1, 3.2, 5.2, 3.31, 2.9, 0), 0xbcb5a5], [box(0.1, 3.2, 5.2, -3.31, 2.9, 0), 0xbcb5a5], 
    // T48 : corniche moulurée (filet, quart-de-rond, larmier, doucine) au lieu d'une dalle
    [mouluresCarrees([[3.3, 5.08], [3.42, 5.14], [3.42, 5.22], [3.6, 5.38], [3.8, 5.42], [3.8, 5.62], [3.86, 5.66], [3.86, 5.72], [2.2, 5.72]]), 0xc8c1b1], [box(4.4, 0.8, 4.4, 0, 6.1, 0), 0xd5cebe],
    // porte côté place : chambranle, battants blancs à panneaux losangés, imposte
    [box(0.08, 2.75, 1.75, 3.37, 1.97, 0), 0xada697], [box(0.06, 2.45, 1.4, 3.42, 1.83, 0), W8], [box(0.04, 0.5, 1.3, 3.44, 2.95, 0), DK],
    ...[-0.36, 0.36].flatMap(z => [1.2, 2.15].map((y): [THREE.BufferGeometry, number] => [new THREE.BoxGeometry(0.03, 0.42, 0.42).rotateX(Math.PI / 4).translate(3.46, y, z), LZ])),
    [box(0.03, 2.45, 0.04, 3.46, 1.83, 0), LZ],
    // petites fenêtres carrées sur la face arrière, médaillon ovale à couronne de laurier sur les flancs
    [box(0.05, 0.7, 0.7, -3.38, 3.4, -1.2), DK], [box(0.05, 0.7, 0.7, -3.38, 3.4, 1.2), DK],
    ...[-1, 1].flatMap((sz): [THREE.BufferGeometry, number][] => [[new THREE.CylinderGeometry(0.78, 0.78, 0.07, 14).rotateX(Math.PI / 2).scale(1, 1.3, 1).translate(0, 3.0, sz * 3.38), LAU],
      [new THREE.CylinderGeometry(0.58, 0.58, 0.1, 14).rotateX(Math.PI / 2).scale(1, 1.3, 1).translate(0, 3.0, sz * 3.4), MED]])];
  // T7 : bossages d'angle, bandeau et sous-face de corniche essayés puis retirés (≈ 3 % de temps d'image chacun sur la vue rapprochée,
  // le shader de patine les payait en surdessin).
  const pav = colored(pavParts);
  const pavS = STATICS.filter(s => s.tag === 'pavilion');
  const pavM = pavS.map(p => T(p.x, groundAt(p.x, p.y), -p.y, Math.atan2(-p.y, -p.x)));
  const restored = (x: number, y: number) => x > 0 && y > 60;                                 // Lille (67.5, 120.8) et Strasbourg (85.6, 86.8)
  pav.setAttribute('aSoot', new THREE.InstancedBufferAttribute(new Float32Array(pavS.flatMap((p, i) => [restored(p.x, p.y) ? 0.06 : 0.85 + 0.15 * Math.sin(i * 2.1), i * 3.7])), 2));
  const pavMat = hdMonu(grimeMaterial({ vertexColors: true, flatShading: true }, [5.18, 5.68], 0.75, 'pav'));   // T52 : calcaire photo
  inst(pav, pavMat, pavM).name = 'd5-guerites';
  // figure assise drapée et couronnée sur bloc à feuillage : allégorie modelée à moins de 18 m (on la voit alors d'en bas, de près), figure simple au-delà (T7) ;
  // statues restaurées claires, les autres noircies (couleur d'instance)
  lodSet(() => pavilionStatue(true), pavilionStatue(), pavM, 18, pavS.map(p => new THREE.Color().setScalar(restored(p.x, p.y) ? 1.12 : 0.3)));

  // --- Balustrades de pierre le long des anciens fossés ---
  // T16 D-5 : socle, dés carrés tous les ~2,6 m (et à chaque bout, y compris aux sections manquantes), balustres en vase sur deux
  // plans à alpha, couronnement mouluré ; coulures grises et lichen dans le shader ; celle de Strasbourg (est, restaurée en 1998) est propre.
  const balStone: THREE.BufferGeometry[] = [], balPanels: THREE.BufferGeometry[] = [];
  BALUSTRADES.forEach(([x, y, hw, hh], i) => {
    const ns = hh > hw, len = 2 * (ns ? hh : hw), ry = ns ? Math.PI / 2 : 0, soot = x > 80 && y > 10 && y < 90 ? 0.12 : 0.55 + 0.25 * Math.sin(i * 1.7), y0 = SLAB_H;
    const n = Math.max(1, Math.round(len / 2.6)), parts: [THREE.BufferGeometry, number][] = [[box(len + 0.3, 0.3 + y0, 0.6 + 0.3, 0, (0.3 + y0) / 2, 0), 0xc9b68e],
      [box(len + 0.3, 0.16, 0.6 + 0.3, 0, 1.0 + y0, 0), 0xd3c198], [box(len + 0.1, 0.06, 0.66, 0, 0.9 + y0, 0), 0xd8c7a0], [box(len, 0.06, 0.62, 0, 0.33 + y0, 0), 0xd8c7a0]];
    for (let k = 0; k <= n; k++) parts.push([box(0.5, 0.62, 0.62, -len / 2 + 0.25 + (len - 0.5) * k / n, 0.61 + y0, 0), 0xdcc9a2]);
    const st = colored(parts).rotateY(ry).translate(x, 0, -y); balStone.push(setSoot(st, soot, i * 5.3));
    const pn = balusterPanels(len, 0.36 + y0, 0.87 + y0), cc = new Float32Array(pn.attributes.position.count * 3).fill(1);
    pn.setAttribute('color', new THREE.BufferAttribute(cc, 3)); balPanels.push(setSoot(pn.rotateY(ry).translate(x, 0, -y), soot, i * 5.3));
  });
  add(mergeGeometries(balStone)!, hdMonu(grimeMaterial({ vertexColors: true, flatShading: true }, [0.92 + SLAB_H, 0.82 + SLAB_H], 0.3, 'bal'))).name = 'd5-balpierre';
  add(mergeGeometries(balPanels)!, grimeMaterial({ vertexColors: true, map: balusterTexture(), alphaTest: 0.5, side: THREE.DoubleSide }, [0.92 + SLAB_H], 0.3, 'balp')).name = 'd5-balustres';

  // --- Colonnes rostrales (T16 D-4) : socle gris à panneaux de marbre vert, fût cannelé vert-de-gris, proues, acanthes, globe et ancres dorés, lanterne Durenne ---
  const lamps = STATICS.filter(s => s.tag === 'lamp').map(l => T(l.x, groundAt(l.x, l.y), -l.y, Math.atan2(-l.y, -l.x)));   // pieds posés sur le dallage surélevé (revue D-2)
  lodSet(rostralColumn(), rostralFar(), lamps, 26);   // proche ≤ 26 m (revue T7 : la vue du quai est dépassait 350k triangles)

  // --- Réverbères du pourtour et des trottoirs (positions réelles, T16 D-4) ---
  // Famille A : fût cannelé vert-brun très sombre, bagues laiton, lanterne carrée R4 ; deux niveaux de détail (proche ≤ 26 m depuis la revue T7, ~450 triangles ; lointain ~50),
  // réaffectés quand le joueur s'est déplacé de plus de 4 m. Famille B (candélabre à trois lanternes) aux angles de la grille des Tuileries et devant
  // l'hôtel de la Marine, fusionnée avec les lanternes à console des arcades nord. Ceux du jardin, derrière la grille ouest, sont du décor sans collision.
  const isB = ([x, y]: [number, number]) => (x > 100 && Math.abs(y) < 18) || (y > 167 && x > 15 && x < 70);
  const postXY = [...EDGE_LAMPS.filter(p => !isB(p)).map(([x, y]) => [x, y, groundAt(x, y)]), ...SCENERY_LAMPS.map(([x, y]) => [x, y, 0])];
  const posts = postXY.map(([x, y, z]) => T(x, z, -y, x * 0.37 + y));
  lodSet(lampA(), lampAFar(), posts, 26);
  const candXY = EDGE_LAMPS.filter(isB), cands: THREE.Matrix4[] = [];
  const ornGeo: THREE.BufferGeometry[] = [];
  for (const [x, y] of candXY) { const z = groundAt(x, y), a = Math.abs(y) < 18 ? Math.PI / 2 : 0;   // bras parallèles à la grille ou à la façade
    cands.push(T(x, z, -y, a)); }
  lodSet(candelabra(), candelabraFar(), cands, 26);
  // Lanternes à console en fer forgé sous les arcades des deux palais nord, une pile sur deux
  { const fz = -OSM_REF.north.facadeY + 0.43, pal = (OSM_REF.north.eastPalace[0] + OSM_REF.north.eastPalace[1]) / 2;
    for (const sx of [-1, 1]) for (let i = 1; i < 17; i += 2) { const x = sx * pal - 48 + i * (96 / 17);
      ornGeo.push(consoleLantern().translate(x, 0, fz)); } }
  // Scène du concert (T24, client/src/concert.ts) : fusionnée ici, aucun appel de dessin en plus ; ses projecteurs rejoignent les lueurs
  const stage = stageGeo(); ornGeo.push(stage.geo);
  add(mergeGeometries(ornGeo)!, vcMetal);

  // --- Mobilier renversable (T16 D-3) : potelets blancs, feux tricolores, bornes noires, bornes hautes ---
  // Un maillage instancié par famille ; chaque objet est posé sur le sol réel (dallage surélevé compris).
  const props = makeProps(), gy = props.map(q => groundAt(q.x, q.y));
  const hash = (i: number) => { const v = Math.sin(i * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
  // Profils tournés sans couvercle (le dessous ne se voit jamais) : peu de triangles, il y en a plus de 250 sur la place.
  const postGeo = colored([[lathe([[0.125, 0], [0.122, 0.1]], 7), 0x9d978b], [lathe([[0.122, 0.1], [0.085, 0.62], [0.06, 0.665], [0, 0.67]], 7), 0xe4e1d8]]);
  // Borne noire de Paris : pied évasé, fût de fonte, bande blanche réfléchissante, tête en calotte
  const borneGeo = colored([[lathe([[0.125, 0], [0.105, 0.07], [0.085, 0.12], [0.08, 0.71]], 6), 0x1b1c1c],
    [lathe([[0.092, 0.71], [0.092, 0.77]], 6), 0xf1f0ea], [lathe([[0.092, 0.77], [0.085, 0.86], [0, 0.905]], 6), 0x222323]]);
  // Feu tricolore : fût gris « N », tête 3 feux à visières, répétiteur bas, caisson piéton au dos, boîtier bouton
  const sigGeo = colored([[cyl(0.06, 0.075, 3.2, 7, 0, 1.6, 0), 0x55595b], [cyl(0.09, 0.09, 0.12, 7, 0, 0.06, 0), 0x3a3d3f],
    [box(0.24, 0.8, 0.26, 0, 3.4, 0), 0x1c1f22], [box(0.05, 0.16, 0.16, 0.14, 3.66, 0), 0x5a1512], [box(0.05, 0.16, 0.16, 0.14, 3.4, 0), 0x5c4a12], [box(0.05, 0.16, 0.16, 0.14, 3.14, 0), 0x38e07a],
    [box(0.1, 0.03, 0.2, 0.19, 3.75, 0), 0x16181a], [box(0.1, 0.03, 0.2, 0.19, 3.49, 0), 0x16181a], [box(0.1, 0.03, 0.2, 0.19, 3.23, 0), 0x16181a],
    [box(0.12, 0.38, 0.13, 0.08, 1.95, 0.0), 0x1c1f22], [box(0.03, 0.08, 0.08, 0.15, 2.07, 0), 0x6a1a14], [box(0.03, 0.08, 0.08, 0.15, 1.95, 0), 0x6a5814], [box(0.03, 0.08, 0.08, 0.15, 1.83, 0), 0x2fbf68],
    [box(0.14, 0.44, 0.26, -0.11, 2.6, 0), 0x1c1f22], [box(0.02, 0.15, 0.15, -0.185, 2.71, 0), 0x6e1c16], [box(0.02, 0.15, 0.15, -0.185, 2.5, 0), 0x1f6a3c],
    [box(0.1, 0.16, 0.08, -0.09, 1.1, 0), 0x8b8f91], [box(0.02, 0.05, 0.05, -0.145, 1.12, 0), 0xd8d4c4]]);
  const bhGeo = colored([[cyl(0.13, 0.15, 0.92, 9, 0, 0.46, 0), 0xe8e6e0], [cyl(0.135, 0.135, 0.12, 9, 0, 0.78, 0), 0xd86a1e], [cyl(0.15, 0.16, 0.06, 9, 0, 0.03, 0), 0x8e897f], [ball(0.13, 0, 0.92, 0, 1, 0.4, 1), 0xdcdad3]]);
  const propGeo = [postGeo, sigGeo, borneGeo, bhGeo, vaubanGeo()], propMat = [vcSmooth, vcFlat, vcSmooth, vcSmooth, vcFlat];
  const slot = props.map(() => 0), meshes: THREE.InstancedMesh[] = [], SANS_TACHE = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let k = 0; k < propGeo.length; k++) {
    const ids = props.map((q, i) => q.kind === k ? i : -1).filter(i => i >= 0);
    ids.forEach((i, j) => { slot[i] = j; });
    meshes[k] = inst(propGeo[k], propMat[k], ids.map(i => { const q = props[i];
      // quelques bornes penchées (choc ancien), légèrement
      if (k === 2 && hash(i) < 0.1) { const a = hash(i + 7) * 6.28, t = 0.04 + hash(i + 3) * 0.06; return new THREE.Matrix4().compose(new THREE.Vector3(q.x, gy[i], -q.y), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(Math.cos(a), 0, Math.sin(a)), t), new THREE.Vector3(1, 1, 1)); }
      return T(q.x, gy[i], -q.y, q.h); }));
  }
  // T45 : tache d'ombre portée des potelets et des bornes. Trop nombreux pour l'ombre dynamique (T36) et renversables, donc pas
  // cuits dans le sol : une tache par objet debout, dans un seul maillage instancié (un draw call), effacée quand il tombe.
  const nTaches = props.filter(p => PROP_H[p.kind]).length, propTache = props.map(() => -1), ombres = taches(nTaches + 2); ombres.im.name = 'ombres-mobilier'; scene.add(ombres.im);
  // … et, dans le même maillage, le contact au pied des deux palais du nord (leur façade est hors de la texture du sol) : une bande
  // estompée centrée sur le plan de façade, dont la moitié extérieure assombrit le trottoir sur 1,5 m.
  [OSM_REF.north.westPalace, OSM_REF.north.eastPalace].forEach(([x0, x1], j) => { ombres.tuile.array[nTaches + j] = TACHE.BANDE;
    ombres.im.setMatrixAt(nTaches + j, new THREE.Matrix4().makeScale(x1 - x0 + 2, 1, 3).setPosition((x0 + x1) / 2, 0, -OSM_REF.north.facadeY)); });
  // La tache ne couvre que le tronçon au soleil de son axe (lu dans l'ombre cuite, `groundTextures`) ; aucun : instance vide.
  { const cap = Math.atan2(SH.dy, SH.dx), zero = new THREE.Matrix4().makeScale(0, 0, 0); let k = 0;
    props.forEach((p, i) => { if (!PROP_H[p.kind]) return; const tr = gt.portees[i]; propTache[i] = k;
      if (!tr) { ombres.im.setMatrixAt(k++, zero); return; }
      const o = (tr[0] + tr[1]) / 2; ombres.im.setMatrixAt(k++, new THREE.Matrix4().makeRotationY(cap).scale(new THREE.Vector3(tr[1] - tr[0], 1, p.r * 2.6)).setPosition(p.x + SH.dx * o, gy[i], -p.y - SH.dy * o)); });
    ombres.im.userData.tronquees = props.flatMap((p, i) => { const tr = gt.portees[i], t1 = (PROP_H[p.kind] ?? 0) * SH.k;
      return PROP_H[p.kind] && (!tr || tr[0] > -2 * p.r || tr[1] < t1) ? [[i, tr ? tr[0] : 0, tr ? tr[1] : 0]] : []; }); }   // pour test/contact.mjs
  // T36 : feux et barrières Vauban portent une ombre dynamique près du joueur (elle suit l'objet renversé, ce qu'une ombre cuite ne
  // ferait pas) ; pas les potelets ni les bornes, nombreux et fins : toutes leurs instances repasseraient dans la carte d'ombre.
  meshes[1].castShadow = meshes[4].castShadow = true;
  meshes[4].receiveShadow = true;   // barrières Vauban : l'ombre du joueur passe dessus (T16 D-6)
  const falling: number[] = [], fq = new THREE.Quaternion(), fq2 = new THREE.Quaternion(), fAxis = new THREE.Vector3(), fPos = new THREE.Vector3(), fOne = new THREE.Vector3(1, 1, 1), fUp = new THREE.Vector3(0, 1, 0);

  // --- Halos : soleil (sprite additif) et lanternes (un seul nuage de points) ---
  const glowTex = canvasTex(64, 64, g => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,240,210,0.55)'); gr.addColorStop(1, 'rgba(255,220,170,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); });
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xfff0dc, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  halo.position.copy(sunDir).multiplyScalar(820); halo.scale.set(330, 330, 1); scene.add(halo);
  // Lueurs : en plein jour (T36) les candélabres, lanternes et colonnes rostrales sont éteints ; seuls les projecteurs de la
  // scène du concert gardent leur halo
  const lg = new THREE.BufferGeometry();
  lg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(stage.glows.flat()), 3)); lg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(stage.tints.flat()), 3));
  scene.add(new THREE.Points(lg, new THREE.PointsMaterial({ map: glowTex, color: 0xffcf8a, vertexColors: true, size: 3.0, sizeAttenuation: true, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false })));

  // --- Mobilier urbain fixe (T16 D-3, positions réelles) : un seul maillage fusionné à couleurs de sommets ---
  // Bouches de métro (génériques, sans plaque ni logo), colonnes Morris (affiches unies), abri et poteaux de bus (panneaux
  // vierges), corbeilles, arceaux vélos, caméras sur mât. Les pelouses suivent.
  const fParts: THREE.BufferGeometry[] = [];
  const place = (parts: Part[], x: number, y: number, h = 0) => { const g = colored(parts); g.applyMatrix4(T(x, groundAt(x, y), -y, h)); fParts.push(g); };
  for (const f of METRO) {
    const L = Math.max(f.hw, f.hh), Wd = Math.min(f.hw, f.hh), parts: Part[] = [], N = 10;
    // marches : bandes de plus en plus sombres vers le bas (la trémie se lit comme un trou dans le dallage)
    for (let k = 0; k < N; k++) { const u = k / (N - 1), c = new THREE.Color(0x7a756c).lerp(new THREE.Color(0x121110), Math.pow(u, 0.7));
      parts.push([box(2 * L / N, 0.012, 2 * Wd - 0.3, -L + (k + 0.5) * 2 * L / N, 0.006, 0), c.getHex()]);
      parts.push([box(0.05, 0.014, 2 * Wd - 0.3, -L + k * 2 * L / N + 0.03, 0.008, 0), new THREE.Color(0x9a948a).lerp(new THREE.Color(0x1a1918), u).getHex()]); }
    for (const z of [-1, 1]) {
      parts.push([box(2 * L, 0.3, 0.18, 0, 0.15, z * (Wd - 0.09)), 0xb5aea0]);
      parts.push([box(2 * L, 0.04, 0.05, 0, 1.15, z * (Wd - 0.09)), 0x151617], [box(2 * L, 0.03, 0.04, 0, 0.7, z * (Wd - 0.09)), 0x151617]);
      for (let k = 0; k <= 8; k++) parts.push([box(0.035, 0.85, 0.035, -L + k * 2 * L / 8, 0.72, z * (Wd - 0.09)), 0x151617]);
    }
    parts.push([box(0.18, 0.3, 2 * Wd, L - 0.09, 0.15, 0), 0xb5aea0], [box(0.05, 0.04, 2 * Wd, L - 0.09, 1.15, 0), 0x151617]);
    // mât de signalisation générique : fût vert sombre, panneau vierge
    parts.push([cyl(0.05, 0.06, 2.8, 7, -L + 0.2, 1.4, Wd + 0.15), 0x24342c], [box(0.06, 0.5, 0.5, -L + 0.2, 2.75, Wd + 0.15), 0xe9e6dc]);
    place(parts, f.x, f.y, f.h);
  }
  const posters = [0xb8a27a, 0x6d7f8c, 0xc9c2b0, 0x8c5a4a, 0xd8cfa8, 0x4f6a5a, 0xa8a4a0, 0x7a6a8a, 0xc0b49a, 0x5a6670];
  for (const f of MORRIS_COLS) {
    const parts: Part[] = [[cyl(0.7, 0.72, 0.35, 16, 0, 0.175, 0), 0x22392c], [cyl(0.66, 0.66, 0.08, 16, 0, 0.39, 0), 0x2c4a39]];
    for (let k = 0; k < posters.length; k++) parts.push([new THREE.CylinderGeometry(0.64, 0.64, 2.15, 2, 1, true, k * 2 * Math.PI / posters.length, 2 * Math.PI / posters.length - 0.03).translate(0, 1.5, 0), posters[((k + Math.round(f.x)) % posters.length + posters.length) % posters.length]]);
    parts.push([cyl(0.635, 0.635, 2.15, 16, 0, 1.5, 0), 0x22392c], [cyl(0.74, 0.7, 0.14, 16, 0, 2.64, 0), 0x2c4a39], [lathe([[0.72, 2.7], [0.6, 2.95], [0.36, 3.25], [0.1, 3.45], [0.06, 3.6], [0, 3.62]], 16), 0x22392c], [ball(0.09, 0, 3.66, 0), 0x2c4a39]);
    place(parts, f.x, f.y);
  }
  for (const f of SHELTERS) place([[box(4.7, 0.08, 1.6, 0, 2.45, 0), 0x3a3e41], [box(4.5, 0.12, 0.08, 0, 2.38, 0.76), 0x2c2f31],
    ...[-2.25, 2.25].flatMap((x): Part[] => [[box(0.07, 2.4, 0.07, x, 1.2, -0.72), 0x2c2f31], [box(0.07, 2.4, 0.07, x, 1.2, 0.72), 0x2c2f31]]),
    [box(4.4, 2.0, 0.02, 0, 1.25, -0.72), 0xa9b6b9], [box(0.05, 1.9, 1.3, 2.25, 1.25, 0), 0xf0eee6], [box(0.03, 1.9, 1.3, -2.25, 1.25, 0), 0xa9b6b9],
    [box(2.2, 0.05, 0.36, 0, 0.5, -0.5), 0x5d6366], [box(0.05, 0.5, 0.05, -0.8, 0.25, -0.5), 0x2c2f31], [box(0.05, 0.5, 0.05, 0.8, 0.25, -0.5), 0x2c2f31]], f.x, f.y, f.h);
  for (const f of BUS_POLE_LIST) place([[cyl(0.04, 0.045, 2.7, 7, 0, 1.35, 0), 0x6b6f71], [cyl(0.28, 0.28, 0.03, 14).rotateX(Math.PI / 2).translate(0, 2.45, 0), 0xdadcd7], [cyl(0.2, 0.2, 0.034, 14).rotateX(Math.PI / 2).translate(0, 2.45, 0), 0x41627a],
    [box(0.3, 0.45, 0.05, 0, 1.55, 0.06), 0x3a4a56]], f.x, f.y, 0.4);
  for (const f of BINS) place([[cyl(0.035, 0.035, 1.0, 6, 0, 0.5, -0.2), 0x5c6164], [new THREE.CylinderGeometry(0.21, 0.21, 0.05, 12, 1, true).translate(0, 0.93, 0), 0x6b7073],
    [cyl(0.19, 0.16, 0.55, 10, 0, 0.62, 0), 0x9fae9d]], f.x, f.y);
  for (const f of RACKS) { const parts: Part[] = [];
    for (let k = 0; k < 5; k++) { const x = -1.6 + k * 0.8; parts.push([box(0.045, 0.75, 0.045, x, 0.375, -0.3), 0x4a4f52], [box(0.045, 0.75, 0.045, x, 0.375, 0.3), 0x4a4f52], [box(0.045, 0.045, 0.645, x, 0.77, 0), 0x4a4f52]); }
    place(parts, f.x, f.y); }
  for (const [x, y] of [...CAMERAS.map(f => [f.x, f.y]), ...CAMERAS_DECOR]) place([[cyl(0.05, 0.065, 4.2, 7, 0, 2.1, 0), 0x55595b], [box(0.5, 0.05, 0.05, 0.25, 4.15, 0), 0x55595b],
    [ball(0.11, 0.48, 4.05, 0, 1, 0.8, 1), 0xe6e6e2], [cyl(0.08, 0.08, 0.06, 8, 0.48, 4.16, 0), 0xdadad5]], x, y, 0.8);
  if (fParts.length) add(mergeGeometries(fParts)!, vcFlat);
  for (const m of tempMeshes()) scene.add(m);   // couches temporaires (T16 D-6) : moitiés nord et sud, deux draw calls au plus
  const arms = gateArms(); scene.add(arms.mesh);   // lisses des barrières levantes de la rue Royale (T33a) : un draw call
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(new THREE.PlaneGeometry(150, 170).rotateX(-Math.PI / 2), lam(0x6f7d52), sx * (WORLD.halfW + 84), -0.02, sz * 106);

  // --- Palais nord : soubassement à arcades, colonnade, pavillons à fronton, balustrade, comble ---
  const zF = -OSM_REF.north.facadeY, PAL = (OSM_REF.north.eastPalace[0] + OSM_REF.north.eastPalace[1]) / 2, RUE = EDGE.royaleHalf;   // plan de façade, axe des palais, demi-largeur de la rue Royale
  const colGeo = colored([[cyl(0.62, 0.72, 11.2, 14, 0, 6.2, 0), 0xe1dbcc], [box(1.75, 0.6, 1.75, 0, 0.3, 0), 0xd1caba], [box(1.7, 0.7, 1.7, 0, 12.15, 0), 0xd9d2c3], [cyl(0.8, 0.62, 0.4, 14, 0, 11.6, 0), 0xd1caba]]);
  // T48 : faces lointaines (une par palais) et proches (les deux palais dans un seul draw call par matériau) des arcades et de la loggia
  const arcM = hdInscrire(lam(0xffffff, { map: rep(tex.arcade, 17) }), 'mur'); arcM.onBeforeCompile = sh => hdMurShader(sh, false); arcM.customProgramCacheKey = () => 'arcades';
  const vitM = glazed(tex.loggia, orm.loggia, 13), arcLoin: THREE.Mesh[] = [], logLoin: THREE.Mesh[] = [];
  const cols: THREE.Matrix4[] = [], pedGeo = new THREE.CylinderGeometry(9.2, 9.2, 1.2, 3).rotateX(Math.PI / 2).rotateZ(Math.PI / 2).scale(1, 0.36, 1);
  for (const sx of [-1, 1]) {
    const cx = sx * PAL;
    arcLoin.push(add(texBox(96, 7, 20), arcM, cx, 3.5, zF - 10));
    // étage noble en retrait : seule la face avant se voit (côtés dans les pavillons d'about, dessus sous le toit) ; un plan au lieu d'une
    // boîte évite de rastériser ses autres faces avec le matériau vitré, plus cher (T7, compense le relief des fenêtres)
    logLoin.push(add(new THREE.PlaneGeometry(70, 12.6), vitM, cx, 13.3, zF - 6));
    add(colored([[box(97, 1.9, 21.6, 0, 20.5, 0), 0xddd6c7], [box(97.6, 0.5, 22.4, 0, 21.6, 0), 0xc7c0b0], [box(96, 0.35, 20.6, 0, 7.15, 0), 0xc2baa9],
      [corniche(97.6, 21.0).translate(0, 0, 10.8), 0xddd6c7]]), vcFlatP, cx, 0, zF - 10);   // T48 : corniche moulurée sur la frise
    add(new THREE.BoxGeometry(90, 4, 14), slate, cx, 23.6, zF - 11);
    for (const ex of [-41, 41]) {
      add(new THREE.BoxGeometry(14, 12.6, 20.4), glazed(tex.wall, orm.loggia, 3), cx + ex, 13.3, zF - 10);
      add(pedGeo, stone, cx + ex, 23.2, zF + 0.1);
      for (let k = -1.5; k <= 1.5; k++) cols.push(T(cx + ex + k * 3.6, 7.2, zF + 1.1));
    }
    for (let x = -30.25; x <= 30.25; x += 5.5) cols.push(T(cx + x, 7.2, zF - 1.0));
  }
  inst(colGeo, vcSmoothP, cols);
  // Encadrements de fenêtres, frontons et archivoltes (T7) : un maillage pour les deux palais, montré seulement quand le joueur est à
  // moins de 45 m du plan de façade ; au-delà, la façade plate d'avant (le relief ne s'y lit plus). 1 draw call de près, 0 de loin.
  // T48 : de près, la boîte des arcades sans sa face avant (ni dessous), remplacée par la face percée et les fonds des arcades ;
  // le mur de la loggia percé et ses vitres en retrait. Un maillage pour les deux palais chacun.
  const bx = texBox(96, 7, 20).translate(0, 3.5, -10), ix = bx.index!.array; bx.setIndex([...ix.slice(0, 18), ...ix.slice(30)]);
  const arcGeo = mergeGeometries([bx.toNonIndexed(), arcadesMur()])!, ps = [-1, 1].map(sx => sx * PAL);
  const arcPres = add(mergeGeometries(ps.map(cx => arcGeo.clone().translate(cx, 0, zF)))!, arcM);
  const logPres = add(mergeGeometries(ps.map(cx => loggiaMur().translate(cx, 0, zF)))!, vitM); logPres.name = 't48-loggia';
  // T48 : pierre du relief proche dans le même maillage, rangée par distance de bascule décroissante et coupée par `drawRange` (sans
  // draw call de plus) : encadrements T7, embrasures et fonds des arcades, balcons des pavillons (45 m) | tableaux et chambranles des
  // fenêtres percées (30 m, avec le mur percé de la loggia). Hystérésis de 2,5 m sur chaque bascule : un pas d'avant en arrière ne fait
  // rien clignoter.
  const logCols = Array.from({ length: 12 }, (_, i) => -30.25 + i * 5.5), rel = ps.map(cx => { const r = reliefPierre(logCols, 34, [-41, 41]);
    for (const g of [r.arcades, r.fenetres, r.balustres]) g.translate(cx, 0, zF); return r; });
  const parts = [[...ps.map(cx => colored(windowFrames()).translate(cx, 0, zF - 10)), ...rel.map(r => r.arcades)], rel.map(r => r.fenetres)];
  const nA = parts[0].reduce((n, g) => n + g.attributes.position.count, 0), HYST = 2.5; let in45 = false, in30 = false;
  const frames = add(mergeGeometries(parts.flat())!, vcFlatP);
  frames.renderOrder = -1;   // dessinés avant la loggia vitrée : le test de profondeur lui épargne les pixels qu'ils couvrent
  frames.name = 't48-relief';
  // Balustrades à part : elles montent du sol de la loggia en 3 m de marche (de 25 à 22 m du plan de façade : hauteur × montée dans le
  // vertex shader) au lieu de surgir d'un coup ; à 30 m elles coûtaient 6,6 % d'image sur la vue marine-biais. +1 draw call de près.
  const montee = { value: 0 }, balM = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  balM.onBeforeCompile = sh => { sh.uniforms.uMontee = montee; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uMontee;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\n\ttransformed.y = 7.33 + ( transformed.y - 7.33 ) * uMontee;'); };
  balM.customProgramCacheKey = () => 't48-montee';
  // (sans le calcaire photo T52 : sur des balustres de 12 cm il ne se lit pas à la caméra du jeu et coûtait une lecture par pixel)
  const balMesh = add(mergeGeometries(rel.map(r => r.balustres))!, aoSol(balM));
  balMesh.name = 't48-balustres'; balMesh.renderOrder = -1; balMesh.userData.montee = montee;
  lods.push((_px, py) => { const d = OSM_REF.north.facadeY - py;
    in45 = d < 45 + (in45 ? HYST : 0); in30 = d < 30 + (in30 ? HYST : 0);
    frames.visible = arcPres.visible = in45; for (const m of arcLoin) m.visible = !in45;
    logPres.visible = in30; for (const m of logLoin) m.visible = !in30;
    frames.geometry.setDrawRange(0, in30 ? Infinity : nA);
    montee.value = Math.min(1, Math.max(0, (25 - d) / 3)); balMesh.visible = montee.value > 0; });
  // Relief : piles entre les arcades, modillons sous la corniche, lucarnes et cheminées sur le comble, balustres au faîte
  const piers: THREE.Matrix4[] = [], mods: THREE.Matrix4[] = [], dorm: THREE.Matrix4[] = [], chim: THREE.Matrix4[] = [];
  for (const sx of [-1, 1]) {
    const cx = sx * PAL;
    for (let i = 0; i <= 17; i++) piers.push(T(cx - 48 + i * (96 / 17), 0, zF + 0.18));
    for (let x = -48; x <= 48; x += 1.2) mods.push(T(cx + x, 19.35, zF + 0.95));
    for (let x = -36; x <= 36; x += 8) dorm.push(T(cx + x, 22.2, zF - 3.6));
    for (let x = -40; x <= 40; x += 16) chim.push(T(cx + x, 25.6, zF - 12));
  }
  inst(colored([[box(0.9, 6.9, 0.5, 0, 3.45, 0), 0xd1caba], [box(1.15, 0.35, 0.62, 0, 5.2, 0), 0xddd6c7], [box(1.1, 0.5, 0.6, 0, 0.25, 0), 0xb9b1a1]]), vcFlatP, piers);
  inst(box(0.42, 0.34, 0.6), lam(0xd1caba), mods);
  inst(colored([[box(1.9, 2.0, 1.6, 0, 1.0, 0), 0xd7d0c1], [box(1.1, 1.3, 0.1, 0, 1.0, 0.8), 0x2c3848], [box(2.2, 0.3, 1.9, 0, 2.1, 0), 0x596074]]), vcFlatP, dorm);
  inst(colored([[box(2.6, 3.2, 1.2, 0, 1.6, 0), 0xc3bcad], [box(2.8, 0.25, 1.4, 0, 3.3, 0), 0xaea798], [cyl(0.22, 0.25, 0.7, 6, -0.8, 3.75, 0), 0xa8563e], [cyl(0.22, 0.25, 0.7, 6, 0, 3.75, 0), 0xa8563e], [cyl(0.22, 0.25, 0.7, 6, 0.8, 3.75, 0), 0xa8563e]]), vcFlatP, chim);
  const balTex = canvasTex(64, 64, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#ddd6c7'; g.fillRect(0, 0, w, 9); g.fillRect(0, h - 10, w, 10);
    for (let i = 0; i < 4; i++) { const x = i * 16 + 8; g.beginPath(); g.moveTo(x - 2.5, 9); g.quadraticCurveTo(x - 7, 30, x - 3, 44); g.lineTo(x - 2.5, 54); g.lineTo(x + 2.5, 54); g.lineTo(x + 3, 44); g.quadraticCurveTo(x + 7, 30, x + 2.5, 9); g.fill(); } });
  balTex.wrapS = THREE.RepeatWrapping; balTex.repeat.x = 60;
  const balMat = new THREE.MeshLambertMaterial({ map: balTex, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide });
  for (const sx of [-1, 1]) add(new THREE.PlaneGeometry(97, 1.25), balMat, sx * PAL, 22.45, zF + 1.05);
  // Rue au nord, bordée d'immeubles (toits, temple à colonnes au bout et rues voisines : lointain.ts)
  for (const sx of [-1, 1]) add(texBox(280, 24, 30).rotateY(Math.PI / 2), aoSol(glazed(tex.street, orm.street, 44)), sx * (RUE + 15), 12, zF - 20 - 140);
  add(new THREE.PlaneGeometry(RUE * 2, 300 + WORLD.halfH + zF).rotateX(-Math.PI / 2), lam(0x8d8882), 0, 0.02, (zF - 300 - WORLD.halfH) / 2);

  // --- Sud : quai, pont, fleuve, palais à colonnade sur l'autre rive ---
  const BANK = -OSM_REF.south.bankY, FAR = -OSM_REF.south.farBankY, BW = EDGE.bridgeHalf;   // berge, rive opposée, demi-largeur du pont
  const river = riverMaterial(skyTex, sunDir, BANK, FAR);
  const riverMesh = add(new THREE.PlaneGeometry(1400, FAR - BANK + 14).rotateX(-Math.PI / 2), river, 0, SEINE_Y, (BANK + FAR) / 2); riverMesh.name = 't38-seine';
  const BL = FAR - WORLD.halfH + 4;
  add(colored([[box(BW * 2, 4, BL, 0, -1.9, 0), 0xd3c198], [box(0.8, 1.1, BL, BW - 0.4, 0.55, 0), 0xe0cea6], [box(0.8, 1.1, BL, -BW + 0.4, 0.55, 0), 0xe0cea6]]), vcFlatP, 0, 0, WORLD.halfH + BL / 2);
  for (const sx of [-1, 1]) add(colored([[box(340, 5, BANK - WORLD.halfH + 1, 0, -2.5, 0), 0xc9b68e], [box(340, 1.1, 0.8, 0, 0.55, (BANK - WORLD.halfH) / 2), 0xe0cea6]]), vcFlatP, sx * (BW + 170), 0, (BANK + WORLD.halfH) / 2);

  // --- Ouest et est : chevaux cabrés sur piédestaux ; chaussée de l'avenue (son décor et l'arc au bout : lointain.ts) ---
  const horse = colored([[box(3.4, 5.4, 5.6, 0, 2.7, 0), 0xdccaa2], [box(3.8, 0.5, 6, 0, 5.6, 0), 0xcbb890],
    [ball(1, 0, 0, 0, 0.8, 0.9, 1.9).rotateX(-0.6).translate(0, 7.9, 0), 0xf0e6d2], [cyl(0.34, 0.5, 2, 7).rotateX(0.5).translate(0, 9.4, 1.7), 0xf0e6d2], [box(0.5, 0.6, 1.2).rotateX(0.5).translate(0, 10.4, 2.5), 0xf0e6d2],
    [cyl(0.16, 0.2, 2.2, 5, 0.4, 6.9, -1.2), 0xf0e6d2], [cyl(0.16, 0.2, 2.2, 5, -0.4, 6.9, -1.2), 0xf0e6d2], [cyl(0.16, 0.18, 1.8, 5).rotateX(1.1).translate(0.4, 8.4, 2.2), 0xf0e6d2], [cyl(0.38, 0.45, 2.1, 7, 1.3, 6.9, 0.6), 0xf0e6d2], [ball(0.33, 1.3, 8.2, 0.6), 0xf0e6d2]]);
  inst(horse, vcSmoothP, OSM_HORSES.flatMap(([x, y]) => [T(x - 1.2, 0, -y, Math.PI / 2), T(-x + 1.2, 0, -y, -Math.PI / 2)]));
  add(new THREE.PlaneGeometry(600, EDGE.avenueHalf * 2).rotateX(-Math.PI / 2), lam(0x8d8882), -WORLD.halfW - 300, 0.02, 0);

  // --- Grilles du jardin, à l'est et à l'ouest ---
  const fence = canvasTex(64, 128, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#1f2a26'; for (let i = 0; i < 4; i++) g.fillRect(i * 16 + 6, 10, 3, h); g.fillRect(0, 22, w, 4); g.fillRect(0, h - 12, w, 5); g.fillStyle = '#d2a93f'; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(i * 16 + 3, 12); g.lineTo(i * 16 + 7.5, 0); g.lineTo(i * 16 + 12, 12); g.fill(); } });
  fence.wrapS = THREE.RepeatWrapping; fence.repeat.x = 70;
  const fenceMat = new THREE.MeshBasicMaterial({ map: fence, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide });
  const sideL = WORLD.halfH - EDGE.gateHalf, sideZ = (WORLD.halfH + EDGE.gateHalf) / 2;
  fence.repeat.x = Math.round(sideL / 1.06);
  for (const sz of [-1, 1]) add(new THREE.PlaneGeometry(sideL, 3.4), fenceMat, -WORLD.halfW - 0.5, 1.7, sz * sideZ, Math.PI / 2);
  // mur de soutènement des Tuileries : coulures grises sous le chaperon, pied verdi (T16 D-5)
  add(setSoot(colored([-1, 1].flatMap((sz): [THREE.BufferGeometry, number][] => [[box(1.6, 4.4, sideL, 0.8, 2.2, sz * sideZ), 0xd6c59e], [box(1.9, 0.35, sideL, 0.8, 4.5, sz * sideZ), 0xc4b088], [box(0.5, 1.0, sideL, 0.6, 5.15, sz * sideZ), 0xe0cea6], [box(2.4, 5.8, 2.4, 0.9, 2.9, sz * (EDGE.gateHalf + 1.2)), 0xdccaa2]])), 0.3, 2), grimeMaterial({ vertexColors: true, flatShading: true }, [4.32], 0.5, 'mur'), WORLD.halfW + 0.3, 0, 0).name = 'd5-mur';

  // --- Arbres en alignements, en feuilles (T36, été) : tronc et charpentières instanciés (un seul niveau : la couronne cache le
  // reste), couronnes opaques en deux niveaux de détail (≤ 36 m : 5 lobes bosselés, 400 triangles ; au-delà : un ellipsoïde bosselé
  // de 48), réaffectés quand le joueur s'est déplacé de plus de 4 m, comme les réverbères. Tout est opaque : aucun remplissage
  // en alpha (les ramilles de décembre en coûtaient). Trois draw calls, comme avant.
  { const trees = TREES.map(t => new THREE.Matrix4().compose(new THREE.Vector3(t.x, 0, -t.y), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), t.rot), new THREE.Vector3(t.sx, t.sc, t.sz)));
    const wood = new THREE.InstancedMesh(treeWood(), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), trees.length), bc = new THREE.Color();
    trees.forEach((m, i) => { wood.setMatrixAt(i, m); wood.setColorAt(i, bc.setScalar(TREES[i].bark)); });
    wood.frustumCulled = false; wood.name = 't36-bois'; scene.add(wood);
    // T49 — le vent : couronnes (les deux niveaux partagent le matériau, donc le mouvement) et charpentières qui les portent ;
    // sous 4,6 m le tronc ne bouge pas. Tout est dans le vertex shader, une seule horloge pour la place.
    ventFeuillage(wood.material as THREE.Material, 't49-bois', 4.6, 8, 0.42, 0);
    const leafMat = new THREE.MeshLambertMaterial({ map: crownTexture(), vertexColors: true }); ventFeuillage(leafMat, 't49-couronnes', 4.6, 8, 0.42, 0.07, 0.12, 1, 0.04);
    const cn = new THREE.InstancedMesh(leafCrown(), leafMat, trees.length), cf = new THREE.InstancedMesh(leafCrown(true), leafMat, trees.length);
    cn.frustumCulled = cf.frustumCulled = false; cn.name = 't36-couronnes'; cf.name = 't36-couronnes-loin'; scene.add(cn, cf);
    const at = { x: 1e9, y: 1e9 };
    const f = (px: number, py: number) => { if (Math.hypot(px - at.x, py - at.y) < 4) return; at.x = px; at.y = py; let n = 0, k = 0;
      trees.forEach((m, i) => { const t = TREES[i]; bc.setRGB(t.tint[0], t.tint[1], t.tint[2]); if (Math.hypot(t.x - px, t.y - py) < CROWN_NEAR) { cn.setMatrixAt(n, m); cn.setColorAt(n++, bc); } else { cf.setMatrixAt(k, m); cf.setColorAt(k++, bc); } });
      cn.count = n; cf.count = k; for (const w of [cn, cf]) { w.instanceMatrix.needsUpdate = true; if (w.instanceColor) w.instanceColor.needsUpdate = true; } };
    // T34 : couleur par instance créée d'emblée sur les deux niveaux (sinon le premier arbre proche crée un tampon et change de programme en plein jeu)
    cn.setColorAt(0, bc); cf.setColorAt(0, bc);
    f(0, 0); lods.push(f); }

  // --- Herbes folles en relief (T16 D-5, gardées en été) : de près, la texture de sol (11 cm par texel) ne montre qu'une tache ;
  // des touffes aux mêmes endroits que celles peintes au pied des murs, balustrades, guérites et bassins. Un maillage instancié
  // de deux quads croisés ; seules celles à moins de 16 m du joueur sont dessinées (réaffectées tous les 4 m de déplacement).
  { const rl = rng(61), lm: THREE.Matrix4[] = [], lc: number[] = [], q = new THREE.Quaternion(), e = new THREE.Euler(), sv = new THREE.Vector3(), sc = new THREE.Vector3();
    for (const [x, y] of gt.tufts) { const w = 0.22 + rl() * 0.22, h = 0.14 + rl() * 0.24;
      lm.push(new THREE.Matrix4().compose(sv.set(x, groundAt(x, y), -y), q.setFromEuler(e.set(0, rl() * 6.3, 0)), sc.set(w, h, w))); lc.push(0.8 + rl() * 0.4); }
    const lgeo = mergeGeometries([0, Math.PI / 2].map(ry => new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0).rotateY(ry)))!;
    const leafMesh = new THREE.InstancedMesh(lgeo, new THREE.MeshLambertMaterial({ map: tuftTexture(), alphaTest: 0.5, side: THREE.DoubleSide }), lm.length);
    leafMesh.frustumCulled = false; leafMesh.name = 'd5-herbes'; scene.add(leafMesh);
    ventFeuillage(leafMesh.material as THREE.Material, 't49-herbes', 0, 1, 0.045, 0.012, 0, 2.2);   // T49 : la pointe des brins plie au vent
    const lxy = lm.map(m => [m.elements[12], -m.elements[14]]), at = { x: 1e9, y: 1e9 }, lcol = new THREE.Color();
    const f = (px: number, py: number) => { if (Math.hypot(px - at.x, py - at.y) < 4) return; at.x = px; at.y = py; let n = 0;
      for (let i = 0; i < lm.length; i++) if (Math.abs(lxy[i][0] - px) < 16 && Math.abs(lxy[i][1] - py) < 16) { leafMesh.setMatrixAt(n, lm[i]); leafMesh.setColorAt(n++, lcol.setScalar(lc[i])); }
      leafMesh.count = n; leafMesh.instanceMatrix.needsUpdate = true; if (leafMesh.instanceColor) leafMesh.instanceColor.needsUpdate = true; };
    leafMesh.setColorAt(0, lcol);   // T34 : tampon de couleur créé avant la première touffe proche
    f(0, 0); lods.push(f); }

  // --- Tags abstraits (T16 D-5) : bas des guérites noircies et mur des Tuileries ; un seul maillage, aucun texte lisible ---
  const tagParts: THREE.BufferGeometry[] = [], tv = new THREE.Vector3(), tn = new THREE.Vector3();
  for (const [k, side, u, cell] of [[1, 1, 0.8, 0], [4, 1, -1.2, 2], [6, -1, 1.1, 1], [7, 1, -0.6, 3], [5, -1, 0.4, 0]] as const) {
    const m = pavM[k]; tv.set(u, 1.25, side * 3.37).applyMatrix4(m); tn.set(0, 0, side).transformDirection(m);
    tagParts.push(tagQuad(tv, tn, 1.5, cell));
  }
  for (const [y, h, cell, w] of [[-70, 1.3, 1, 2.2], [-118, 1.0, 2, 1.8], [52, 1.4, 3, 2.4], [131, 1.1, 0, 1.9], [-27, 1.2, 2, 1.6]] as const)
    tagParts.push(tagQuad(new THREE.Vector3(WORLD.halfW + 0.3, h, -y), new THREE.Vector3(-1, 0, 0), w, cell));
  const tt = trenchTag(); if (tt) tagParts.push(tagQuad(tt[0], tt[1], 1.1, 2));   // tag rouge sur la glissière de la tranchée (T16 D-6)
  add(mergeGeometries(tagParts)!, new THREE.MeshLambertMaterial({ map: tagTexture(), alphaTest: 0.5, polygonOffset: true, polygonOffsetFactor: -2 }));

  // --- Drapeaux tricolores (T16 D-5) : grand drapeau sur mât au toit de l'Hôtel de la Marine (palais est), deux petits sur le
  // Crillon (palais ouest). Un maillage, mâts compris ; houle dans le vertex shader.
  const fl = flags([[PAL, 25.55, zF - 6, 8, 3.6], [-PAL - 7, 22.4, zF + 0.9, 3.2, 1.7], [-PAL + 7, 22.4, zF + 0.9, 3.2, 1.7]]);
  fl.mesh.name = 'd5-drapeaux'; scene.add(fl.mesh);

  // --- Lointain (T40) : la ville au-delà de la place, en plans successifs voilés par la distance (voir lointain.ts) ---
  buildLointain(scene, SH, HAZE, OSM_REF.south.bankY, OSM_REF.south.farBankY);

  const off = new THREE.Vector3();
  // figures sculptées : une par tâche (quelques dizaines de ms chacune), puis les niveaux proches qui les assemblent
  const jobs: (() => unknown)[] = [SCULPT.triton, SCULPT.nereid, SCULPT.statue, ...later];
  let fini!: () => void; const ready = new Promise<void>(r => { fini = r; });
  // une construction qui échoue est notée et n'arrête pas les suivantes : `ready` est toujours résolue (T34)
  const fais = (j: () => unknown) => { try { j(); } catch (e) { console.error(e); } };
  const run = () => { const j = jobs.shift(); if (j) { fais(j); setTimeout(run, 16); } else fini(); };
  setTimeout(run, 0);

  return {
    scene, ready,
    hater() { for (let j = jobs.shift(); j; j = jobs.shift()) fais(j); fini(); },
    // Ombre dynamique coupée sans toucher à la lumière (T34) : changer `castShadow` ferait recompiler tous les programmes éclairés
    // en plein jeu (+35 mesurés). La carte d'ombre n'est plus redessinée et son effet est mis à zéro : aucun programme ne change.
    setShadows(on) { OMBRE_CENTRE.on = on; renderer.shadowMap.autoUpdate = on; renderer.shadowMap.needsUpdate = on; sun.shadow.intensity = on ? 1 : 0; },
    props,
    // Renverse un potelet ou un feu dans la direction du choc (dx, dy)
    // Une barrière (objet long) bascule par-dessus son pied, de travers au choc : direction ramenée sur sa normale.
    knockProp(i, dx, dy, now) { const q = props[i]; if (q.down) return;
      if (q.l > 0) { const nx = -Math.sin(q.h), ny = Math.cos(q.h), sd = dx * nx + dy * ny >= 0 ? 1 : -1; dx = nx * sd; dy = ny * sd; }
      const d = Math.hypot(dx, dy) || 1; q.down = true; q.dx = dx / d; q.dy = dy / d; q.t0 = now; falling.push(i);
      if (propTache[i] >= 0) { ombres.im.setMatrixAt(propTache[i], SANS_TACHE); ombres.im.instanceMatrix.needsUpdate = true; } },
    update(t, px, py) {
      arms.update();
      // L'ombre dynamique ne couvre que les environs du joueur ; elle est recalée sur la grille de texels pour ne pas scintiller
      const texel = 48 / 1024, cx = Math.round(px / texel) * texel, cz = Math.round(-py / texel) * texel;
      OMBRE_CENTRE.x = px; OMBRE_CENTRE.y = py;
      sun.target.position.set(cx, 0, cz); off.copy(sunDir).multiplyScalar(80); sun.position.set(cx + off.x, off.y, cz + off.z); sun.target.updateMatrixWorld();
      for (let k = falling.length - 1; k >= 0; k--) {
        const i = falling[k], q = props[i], a = Math.min(1, (t * 1000 - q.t0) / 380), ang = (1 - (1 - a) * (1 - a)) * 1.5;
        fAxis.set(-q.dy, 0, -q.dx).normalize(); fq.setFromAxisAngle(fAxis, ang); fq2.setFromAxisAngle(fUp, q.h); fq.multiply(fq2);
        fPos.set(q.x + q.dx * a * 0.5, gy[i] + 0.06 * a, -(q.y + q.dy * a * 0.5)); dm.compose(fPos, fq, fOne);
        const im = meshes[q.kind]; im.setMatrixAt(slot[i], dm); im.instanceMatrix.needsUpdate = true;
        if (a >= 1) falling.splice(k, 1);
      }
      fl.update(t); VENT.value = t; waves.offset.set(t * 0.05, t * 0.035); fall.offset.y = (t * 0.9) % 1;
      river.uniforms.uT.value = t % 1000;   // période de 1000 s : les quatre défilements (0,016 ; 0,006 ; 0,023 ; 0,031 par seconde) y font un nombre entier de tours, sans saut
      for (const f of lods) f(px, py);
      // Embruns : gouttes sur des paraboles, recyclées en boucle ; brume qui monte et s'étale au pied de la nappe basse
      let n = 0; const sp = (x: number, y: number, z: number) => { sprayPos[n++] = x; sprayPos[n++] = y; sprayPos[n++] = z; };
      for (const f of fountains) {
        for (let k = 0; k < PER; k++) { const u = (t * 0.55 + k / PER) % 1; sp(f.x + (k % 2 ? 0.25 : -0.25) * u, 7.95 + 5.2 * u * (1 - u) - u * 1.2, -f.y + (k % 3 - 1) * 0.25 * u); }
        for (let k = 0; k < MIST; k++) { const u = (t * 0.3 + k * 0.618) % 1, a = k * 2.4 + t * 0.05, rad = (4.75 + 0.5 * Math.sin(k * 7.1)) * FS + u * 0.5;
          sp(f.x + Math.cos(a) * rad, 0.9 + u * 0.9, -f.y + Math.sin(a) * rad); }
      }
      mouths.forEach(([x, y, z, ux, uz], j) => { for (let k = 0; k < PER; k++) { const u = (t * 0.7 + k / PER + j * 0.17) % 1, r = 1.1 * u;
        sp(x + ux * r, y + 1.2 * u * (1 - u) - (y - 0.82) * u * u, z + uz * r); } });
      sprayGeo.attributes.position.needsUpdate = true;
    },
  };
}

// ---------- Personnages ----------

export interface WalkerVisual { root: THREE.Group; body: THREE.Group; legL: THREE.Object3D; legR: THREE.Object3D; armL: THREE.Object3D; armR: THREE.Object3D }

// Tache d'ombre : ellipse pleine à bord assez franc (T36 : soleil net), de la teinte des ombres peintes
let _blob: THREE.CanvasTexture | null = null;
function blobTex(): THREE.CanvasTexture {
  return _blob ??= canvasTex(64, 64, g => { const gr = g.createRadialGradient(32, 32, 20, 32, 32, 31); gr.addColorStop(0, `rgba(${OMBRE_RGB},1)`); gr.addColorStop(1, `rgba(${OMBRE_RGB},0)`); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); });
}
function blobShadow(w: number, d: number, a = 0.5): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: blobTex(), transparent: true, depthWrite: false, opacity: a }));
  m.rotation.x = -Math.PI / 2; return m;
}

interface WalkerGeo { body: THREE.BufferGeometry; leg: THREE.BufferGeometry; arm: THREE.BufferGeometry }
function walkerGeo(shirt: number, pants = 0x2f3a52, hair = 0x3a2a22): WalkerGeo {
  const skin = 0xe2b08a, shoe = 0x1f1f26;
  const cap = (r: number, len: number) => new THREE.CapsuleGeometry(r, len, LO ? 1 : 3, LO ? 5 : 8);
  const limb = (len: number, rad: number, c: number, end: number, foot: boolean) => colored([[cap(rad, len - rad * 2).translate(0, -len / 2, 0), c],
    foot ? [ball(0.1, 0.06, -len - 0.02, 0, 1.5, 0.6, 0.9), end] : [ball(rad * 0.95, 0, -len - 0.02, 0), end]]);
  return {
    body: colored([[cap(0.2, 0.34).scale(0.8, 1, 1.15).translate(0, 1.24, 0), shirt], [ball(0.19, 0, 0.97, 0, 0.85, 0.7, 1.1), pants],
      [ball(0.155, 0.01, 1.72, 0, 0.95, 1.08, 0.92), skin], [ball(0.165, -0.02, 1.76, 0, 0.98, 0.95, 0.97), hair], [cyl(0.06, 0.07, 0.1, 6, 0, 1.56, 0), skin]]),
    leg: limb(0.84, 0.085, pants, shoe, true), arm: limb(0.56, 0.06, shirt, skin, false),
  };
}
const LEG = { y: 0.95, z: 0.1 }, ARM = { y: 1.5, z: 0.27 };

// Personnage aux volumes arrondis (avant = +x), animé par code. 6 draw calls.
export function buildWalker(shirt: number): WalkerVisual {
  const root = new THREE.Group(), body = new THREE.Group(), geo = walkerGeo(shirt);
  const mesh = (g: THREE.BufferGeometry, y = 0, z = 0) => { const m = new THREE.Mesh(g, vcSmooth); m.castShadow = true; m.position.set(0, y, z); body.add(m); return m; };
  mesh(geo.body);
  const legL = mesh(geo.leg, LEG.y, LEG.z), legR = mesh(geo.leg, LEG.y, -LEG.z), armL = mesh(geo.arm, ARM.y, ARM.z), armR = mesh(geo.arm, ARM.y, -ARM.z);
  const blob = blobShadow(1.1, 1.0, 0.45); blob.position.y = 0.03; root.add(blob);
  root.add(body);
  return { root, body, legL, legR, armL, armR };
}

// Foule : tous les promeneurs en 6 draw calls. La couleur d'instance ne teinte que les sommets blancs (le haut).
export interface Crowd { set(i: number, x: number, y: number, h: number, phase: number, amp: number, lift?: number, tilt?: number): void; commit(): void; limit(n: number): void }
export function buildCrowd(scene: THREE.Scene, n: number): Crowd {
  LO = true; const geo = walkerGeo(0xffffff); LO = false;
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  mat.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <color_vertex>', `
	vColor = vec4( 1.0 );
	vColor.rgb = color.rgb;
#ifdef USE_INSTANCING_COLOR
	if ( color.r > 0.97 && color.g > 0.97 && color.b > 0.97 ) vColor.rgb = instanceColor.rgb;
#endif`);
  };
  const mk = (g: THREE.BufferGeometry) => { const m = new THREE.InstancedMesh(g, mat, n); m.frustumCulled = false; m.castShadow = true; scene.add(m); return m; };
  const body = mk(geo.body), legL = mk(geo.leg), legR = mk(geo.leg), armL = mk(geo.arm), armR = mk(geo.arm);
  const shadow = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.1, 1.0).rotateX(-Math.PI / 2).translate(0, 0.03, 0), new THREE.MeshBasicMaterial({ map: blobTex(), transparent: true, depthWrite: false, opacity: 0.45 }), n);
  shadow.frustumCulled = false; scene.add(shadow);
  const shirts = [0xd9d4c8, 0x2b3a55, 0x8c2f2a, 0x3e5c46, 0xc9a24a, 0x6a6f7a, 0x1f2126, 0xa8c0d6, 0xd28a6a, 0x54406a], c = new THREE.Color();
  for (let i = 0; i < n; i++) { c.setHex(shirts[i % shirts.length]); for (const m of [body, legL, legR, armL, armR]) m.setColorAt(i, c); }
  const m4 = new THREE.Matrix4(), qh = new THREE.Quaternion(), qs = new THREE.Quaternion(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), zAxis = new THREE.Vector3(0, 0, 1), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  const sizes = Float32Array.from({ length: n }, (_, i) => 0.9 + ((i * 53) % 19) / 100), sv = new THREE.Vector3();   // tailles de 0,90 à 1,08
  const root = new THREE.Vector3(), qt = new THREE.Quaternion(), off = new THREE.Vector3();
  // Membre : décalage (oy, oz) exprimé dans le repère du corps (qui peut être basculé), balancement autour de l'axe transversal
  const limb = (m: THREE.InstancedMesh, i: number, oy: number, oz: number, swing: number, k: number) => {
    off.set(0, oy * k, oz * k).applyQuaternion(qh); p.copy(root).add(off); qs.setFromAxisAngle(zAxis, swing); q.copy(qh).multiply(qs); m4.compose(p, q, sv.set(k, k, k)); m.setMatrixAt(i, m4);
  };
  return {
    set(i, x, y, h, phase, amp, lift = 0, tilt = 0) {
      const k = sizes[i], sw = Math.sin(phase) * amp * 0.75, bob = Math.abs(Math.cos(phase)) * 0.05 * amp;
      // qh = cap, puis bascule vers l'arrière autour de l'axe transversal quand le promeneur est renversé
      qh.setFromAxisAngle(up, h); if (tilt > 0) { qt.setFromAxisAngle(zAxis, tilt); qh.multiply(qt); }
      root.set(x, lift + bob * k + (tilt > 0 ? 0.16 * Math.sin(tilt) : 0), -y);
      m4.compose(root, qh, sv.set(k, k, k)); body.setMatrixAt(i, m4);
      qs.setFromAxisAngle(up, h); p.set(x, 0, -y); m4.compose(p, qs, one); shadow.setMatrixAt(i, m4);
      const flail = tilt > 0 ? 0.5 : 0;
      limb(legL, i, LEG.y, LEG.z, sw + flail * 0.3, k); limb(legR, i, LEG.y, -LEG.z, -sw - flail * 0.2, k);
      limb(armL, i, ARM.y, ARM.z, -sw * 0.8 - flail * 2.4, k); limb(armR, i, ARM.y, -ARM.z, sw * 0.8 - flail * 2.0, k);
    },
    commit() { for (const m of [body, legL, legR, armL, armR, shadow]) m.instanceMatrix.needsUpdate = true; },
    limit(k) { for (const m of [body, legL, legR, armL, armR, shadow]) m.count = Math.min(n, k); },
  };
}

// ---------- Pièces, marqueurs ----------

// Pièces d'or : disques qui tournent, 1 draw call.
export interface Coins { show(i: number, on: boolean): void; update(t: number): void }
export function buildCoins(scene: THREE.Scene, pts: readonly [number, number][]): Coins {
  const geo = mergeGeometries([new THREE.CylinderGeometry(0.62, 0.62, 0.12, 20).rotateX(Math.PI / 2), new THREE.TorusGeometry(0.62, 0.07, 6, 20)])!;
  // Pièces de jeu : plus jaunes, plus lisses et lumineuses que les dorures, avec un éclat qui scintille (revue D-4, corrigé en D-5)
  const im = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: 0xffd640, metalness: 1, roughness: 0.1, emissive: 0xb07a00, emissiveIntensity: 0.85 }), pts.length);
  im.frustumCulled = false; scene.add(im);
  // Éclat : cœur doux et quatre branches effilées qui s'éteignent avant le bord de l'image (revue de D-5 : les branches peintes
  // en rectangles pleins se lisaient comme une barre blanche verticale)
  const glintTex = canvasTex(64, 64, g => { const img = g.createImageData(64, 64);
    for (let j = 0; j < 64; j++) for (let i = 0; i < 64; i++) { const x = (i - 31.5) / 32, y = (j - 31.5) / 32, rr = Math.hypot(x, y), fade = Math.max(0, 1 - rr) ** 2;
      const v = Math.min(1, Math.exp(-rr * rr * 60) + 0.55 * (Math.exp(-Math.abs(y) * 40) * Math.exp(-Math.abs(x) * 3.5) + Math.exp(-Math.abs(x) * 40) * Math.exp(-Math.abs(y) * 3.5)) * fade), k = (j * 64 + i) * 4;
      img.data[k] = 255; img.data[k + 1] = 246; img.data[k + 2] = 210; img.data[k + 3] = Math.round(v * 255); }
    g.putImageData(img, 0, 0); });
  const gPos = new Float32Array(pts.length * 3), gCol = new Float32Array(pts.length * 3), gg = new THREE.BufferGeometry();
  gg.setAttribute('position', new THREE.BufferAttribute(gPos, 3)); gg.setAttribute('color', new THREE.BufferAttribute(gCol, 3));
  const glints = new THREE.Points(gg, new THREE.PointsMaterial({ map: glintTex, size: 0.7, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  glints.frustumCulled = false; scene.add(glints);
  const gs = pts.map(([x, y]) => groundAt(x, y));   // au-dessus du sol réel (dallage surélevé)
  const on = pts.map(() => true), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), sc = new THREE.Vector3();
  return {
    show(i, v) { on[i] = v; },
    update(t) { pts.forEach(([x, y], i) => { q.setFromAxisAngle(up, t * 2.4 + i); p.set(x, gs[i] + 1.25 + Math.sin(t * 2 + i) * 0.15, -y); const k = on[i] ? 1 : 0.0001; m4.compose(p, q, sc.set(k, k, k)); im.setMatrixAt(i, m4);
      const a = (t * 2.4 + i) % Math.PI, gl = on[i] ? Math.pow(Math.max(0, Math.cos(a * 2)), 12) * 0.9 + 0.1 : 0; gPos.set([x + 0.35, p.y + 0.3, -y], i * 3); gCol.set([gl, gl, gl], i * 3); });
      gg.attributes.position.needsUpdate = true; gg.attributes.color.needsUpdate = true; im.instanceMatrix.needsUpdate = true; },
  };
}

// Marqueur du « chat » : petite couronne flottante au-dessus du joueur.
export function buildTagMarker(): THREE.Sprite {
  const tex = canvasTex(64, 64, g => { g.fillStyle = '#ffd23f'; g.strokeStyle = '#7a4d00'; g.lineWidth = 3; g.beginPath(); g.moveTo(8, 50); g.lineTo(8, 20); g.lineTo(21, 34); g.lineTo(32, 12); g.lineTo(43, 34); g.lineTo(56, 20); g.lineTo(56, 50); g.closePath(); g.fill(); g.stroke(); });
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false })); sp.scale.set(0.9, 0.9, 1); sp.visible = false; return sp;
}

// ---------- Étiquettes et cœurs ----------

export function buildLabel(text: string): THREE.Sprite {
  const tex = canvasTex(256, 64, g => {
    g.font = '600 30px -apple-system, "Segoe UI", Roboto, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const w = Math.min(244, g.measureText(text).width + 28);
    g.fillStyle = 'rgba(42,34,51,0.72)'; roundRect(g, 128 - w / 2, 10, w, 44, 14); g.fill();
    g.fillStyle = '#fff'; g.fillText(text, 128, 33, 228);
  });
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  sp.scale.set(2.0, 0.5, 1); return sp;
}

let _heart: THREE.CanvasTexture | null = null;
export function buildHeart(): THREE.Sprite {
  _heart ??= canvasTex(64, 64, g => {
    g.fillStyle = '#ff4f7b'; g.beginPath(); g.moveTo(32, 56); g.bezierCurveTo(4, 36, 4, 12, 20, 10); g.bezierCurveTo(27, 9, 31, 14, 32, 19); g.bezierCurveTo(33, 14, 37, 9, 44, 10); g.bezierCurveTo(60, 12, 60, 36, 32, 56); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.55)'; g.beginPath(); g.ellipse(22, 20, 5, 3.5, -0.6, 0, 7); g.fill();
  });
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: _heart, transparent: true, depthWrite: false, fog: false }));
  sp.visible = false; return sp;
}
