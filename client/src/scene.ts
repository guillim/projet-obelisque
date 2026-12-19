// Décor de la place : tout est généré par code (géométrie et textures), aucun fichier externe.
// Artifices de fluidité : ombres du décor peintes dans le sol, une seule petite ombre dynamique qui suit le joueur,
// texture de détail répétée pour la netteté de près, objets répétés instanciés, lointains en silhouettes plates.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CHANTIERS, HERAS_LINES, STONE_BLOCKS, TRENCH } from '@shared/world';
import { BALUSTRADES, BINS, SLAB_H, BLOCKS, BUS_POLE_LIST, CAMERAS, CAMERAS_DECOR, EDGE, EDGE_LAMPS, groundAt, ISLETS, METRO, MORRIS_COLS, RACKS, SCENERY_LAMPS, SHELTERS, LANES, makeProps, PLAZA, START_LINE, STATICS, surfaceAt, WORLD, type Lane, type Prop } from '@shared/world';
import { OSM_FOUNTAINS, OSM_HORSES, OSM_ISLAND, OSM_REF, OSM_TREES } from '@shared/map-data';
import { kerbGeometry, paintMarks, raisedTops } from './marks';
import { gateArms, tempMeshes, trenchHole, trenchTag, vaubanGeo } from './temporaire';
import { paintBreakup } from './densite';
import { balusterPanels, balusterTexture, bareTreeWood, cityRing, flags, grimeMaterial, leafTexture, setSoot, skylineGeo, skylineTexture, tagQuad, tagTexture, twigCards, twigMaterial, twigTexture } from './saison';
import { stageGeo } from './concert';
import { obeliskTexture, stoneShader } from './pierre';
import { GROUND_GLSL, groundPlanes, planeTexture, YCC_GLSL } from './ycc';
import { basinGeo, CANDELABRA_GLOWS, candelabra, candelabraFar, CONSOLE_GLOW, consoleLantern, curtainGeo, curtainTexture, fountainMetal, LAMP_A_GLOW, lampA, lampAFar, obeliskMetal, pavilionStatue, pedestalBox, SCULPT, pedestalTextures, ROSTRAL_GLOW, rostralColumn, rostralFar, vcMetal, waterGeo } from './ornements';

const HAZE = 0xd2d6da;   // brume claire d'hiver (T16 D-5, éclaircie à la revue), raccord avec l'horizon du ciel
// Direction des ombres au sol (soleil bas à l'ouest-sud-ouest) et allongement.
const SH = { dx: 0.92, dy: 0.39, k: 2.3 };

function rng(seed: number) { return () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296); }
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
const DETAIL_TILE = 2.4;                       // m couverts par une répétition de la texture de détail
const MASK_DIV = 3;                            // le masque est 3 fois moins défini que la grande texture (≈ 0,33 m par pixel)
// Zones d'asphalte sombre sur la chaussée (relevés photo 2026, voir docs/details-concorde.md §3)
const ASPHALT_SO: [number, number][] = [[-107, -9], [-36, -9], [-36, -58], [-44, -76], [-66, -98], [-107, -98]];
const ASPHALT_MARINE: [number, number, number, number] = [-20, 60, 141, 149.5];
const FOUNTAIN_RINGS = OSM_FOUNTAINS.map(([x, y, r]) => [x, y, r + 0.1] as const);
const BIKE_LANES: [number, number, number, number][] = [[-55, 35, -23.2, -21.6], [-15, 16, 24.2, 25.8], [-90, -55, 18.6, 25.4]];

type Groundmaps = { map: THREE.DataTexture; chroma: THREE.DataTexture; mask: THREE.DataTexture; drifts: [number, number, number, number, number, number][]; tufts: [number, number][] };   // congères : x0, y0, x1, y1, largeur, nombre ; touffes d'herbe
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
      // contour arrondi (flaques) : 14 points, courbes par les milieux
      sblob(x: number, y: number, r: number, seed: number) { const rr = rng(seed), P: [number, number][] = [];
        for (let k = 0; k < 14; k++) { const a = k / 14 * Math.PI * 2, q = r * (0.72 + rr() * 0.4); P.push([X(x + Math.cos(a) * q), Y(y + Math.sin(a) * q)]); }
        const m = (i: number) => [(P[i % 14][0] + P[(i + 1) % 14][0]) / 2, (P[i % 14][1] + P[(i + 1) % 14][1]) / 2];
        c.beginPath(); c.moveTo(m(0)[0], m(0)[1]); for (let k = 1; k <= 14; k++) { const [mx, my] = m(k); c.quadraticCurveTo(P[k % 14][0], P[k % 14][1], mx, my); } c.closePath(); },
    }; };
  const M = ctx(gm, MW, MH), Pp = ctx(gp, MW, MH), drifts: Groundmaps['drifts'] = [], tufts: Groundmaps['tufts'] = [];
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
  // chrominance restante et humidité à demi-résolution ; 2,5 octets par texel au lieu de 4. La toile (23 Mo) est rendue aussitôt.
  const gcv = document.createElement('canvas'); gcv.width = W; gcv.height = H;
  const gctx = gcv.getContext('2d')!;
  (g => {
    const C = ctx(g, W, H), { s, X, Y } = C, poly = C.poly.bind(C);
    // Marbrures basse fréquence : taches douces claires et sombres, pour qu'aucune zone ne soit unie de loin
    const mottle = (n: number, rmin: number, rmax: number, a: number, seed: number, warm = false) => { const r = rng(seed);
      for (let i = 0; i < n; i++) { const x = r() * W, y = r() * H, rad = (rmin + r() * (rmax - rmin)) * s, dark = r() < 0.55, gr = g.createRadialGradient(x, y, 0, x, y, rad);
        const col = dark ? (warm ? '60,48,36' : '30,30,34') : (warm ? '255,240,210' : '235,235,240');
        gr.addColorStop(0, `rgba(${col},${a * (0.4 + r() * 0.6)})`); gr.addColorStop(1, `rgba(${col},0)`); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); } };
    // Chaussée : pavés de granit gris-beige en éventail
    g.fillStyle = '#8c877f'; g.fillRect(0, 0, W, H);
    mottle(260, 3, 14, 0.10, 21);
    // Zone « pavés en mauvais état » du sud-ouest : plus sombre, plus sale
    g.save(); C.rect(-WORLD.halfW, -21, -WORLD.halfH, -80); g.clip(); mottle(70, 2, 7, 0.16, 22, true); g.restore();
    // Asphalte sombre (quart sud-ouest, bande devant la Marine, pont), rustines plus claires ou plus fraîches
    g.fillStyle = '#5a5855'; poly(ASPHALT_SO); g.fill(); C.rect(...ASPHALT_MARINE); g.fill(); C.rect(-EDGE.bridgeHalf, EDGE.bridgeHalf, -WORLD.halfH, EDGE.south); g.fill();
    g.save(); poly(ASPHALT_SO); g.clip(); mottle(40, 2, 8, 0.12, 23);
    const ra = rng(24); for (let i = 0; i < 9; i++) { g.fillStyle = 'rgba(46,46,50,0.22)'; C.blob(-100 + ra() * 60, -90 + ra() * 80, 1 + ra() * 2.5, 400 + i); g.fill(); }   // reprises sombres, sans bord droit
    g.restore();
    const rp = rng(25);
    for (const [x, y, l, w, a] of patches) { const v = 62 + Math.floor(rp() * 40); g.fillStyle = `rgb(${v},${v},${v + 2})`; C.obox(x, y, l, w, a); g.fill();
      g.lineWidth = 0.08 * s; g.strokeStyle = 'rgba(25,25,28,0.5)'; g.stroke(); }
    // Pavés affaissés ou manquants rebouchés : petites taches sombres, et leur auréole d'eau croupie
    for (const [i, [x, y, r]] of sunk.entries()) { g.fillStyle = 'rgba(40,38,40,0.22)'; C.blob(x, y, r * 2.2, 100 + i); g.fill(); g.fillStyle = 'rgba(48,46,48,0.85)'; C.blob(x, y, r, 200 + i); g.fill(); }
    // Plaques d'égout rondes alignées sur l'asphalte et quelques-unes dans les pavés
    const hole = (x: number, y: number, r: number) => { g.fillStyle = '#3e3d3f'; g.beginPath(); g.arc(X(x), Y(y), r * s, 0, 7); g.fill(); g.lineWidth = 0.07 * s; g.strokeStyle = '#6c6a68'; g.stroke(); };
    for (let y = -88; y < -12; y += 17) hole(-73.5, y, 0.4);
    for (const [x, y] of [[-60, 60], [-38, 118], [-66, 138], [-12, 152], [30, 156], [-90, 85], [-20, -130], [-72, -122]]) hole(x, y, 0.38);
    // Pistes cyclables récentes en béton clair
    g.fillStyle = '#a5a29c'; for (const [x0, x1, y0, y1] of BIKE_LANES) { C.rect(x0, x1, y0, y1); g.fill(); }
    // Usure le long des trajets de la circulation : traces de roues lustrées (plus sombres) et film gras entre les roues
    g.lineJoin = 'round';
    const along = (l: Lane, side: number) => { g.beginPath(); for (let i = 0; i <= l.n; i++) { const k = i % l.n, x = l.x[k] - Math.sin(l.h[k]) * side, y = l.y[k] + Math.cos(l.h[k]) * side; if (i) g.lineTo(X(x), Y(y)); else g.moveTo(X(x), Y(y)); } g.stroke(); };
    g.lineWidth = 1.1 * s; g.strokeStyle = 'rgba(32,26,20,0.10)'; for (const l of LANES) along(l, 0);
    g.lineWidth = 0.5 * s; g.strokeStyle = 'rgba(30,30,36,0.08)'; for (const l of LANES) { along(l, -0.8); along(l, 0.8); }
    // Trottoirs du pourtour, ouverts devant la rue Royale, le pont, la grille des Tuileries et l'avenue : dalles de granit
    g.fillStyle = '#bcb4a6'; for (const w of walks) { C.rect(...w); g.fill(); }
    g.save(); g.beginPath(); for (const [x0, x1, y0, y1] of walks) g.rect(X(x0), Y(y1), (x1 - x0) * s, (y1 - y0) * s); g.clip(); mottle(160, 2, 8, 0.18, 26, true); g.restore();
    // Promenade sud et entrée des Tuileries : gravier compacté beige, flaques sombres et feuilles
    g.fillStyle = '#b4a383';
    const grav: [number, number, number, number][] = [[-WORLD.halfW, -EDGE.bridgeHalf, -WORLD.halfH, EDGE.south - 4.5], [EDGE.bridgeHalf, WORLD.halfW, -WORLD.halfH, EDGE.south - 4.5], [EDGE.east, WORLD.halfW, -EDGE.gateHalf, EDGE.gateHalf]];
    for (const r of grav) { C.rect(...r); g.fill(); }
    g.save(); g.beginPath(); for (const [x0, x1, y0, y1] of grav) g.rect(X(x0), Y(y1), (x1 - x0) * s, (y1 - y0) * s); g.clip();
    mottle(90, 1.5, 6, 0.16, 27, true);
    const rl = rng(28); for (let i = 0; i < 26; i++) { g.fillStyle = 'rgba(70,62,52,0.30)'; C.blob(-106 + rl() * 212, -171 + rl() * 24, 0.5 + rl() * 1.4, 300 + i); g.fill(); }
    for (let i = 0; i < 1600; i++) { const v = rl(); g.fillStyle = v < 0.5 ? 'rgba(150,92,40,0.35)' : v < 0.8 ? 'rgba(120,98,52,0.3)' : 'rgba(90,60,34,0.3)';
      g.fillRect(X(-106 + rl() * 212), Y(-148 - rl() * 24), 0.12 * s + 1, 0.09 * s + 1); }
    g.restore();
    // Bordurette de granit à fleur entre gravier et dallage : arête nette (revue D-1)
    g.lineWidth = 0.26 * s; g.strokeStyle = '#7f7a71'; for (const [x0, x1, y0, y1] of grav) g.strokeRect(X(x0), Y(y1), (x1 - x0) * s, (y1 - y0) * s);
    // Demi-place est piétonne : revêtement lisse gris clair, traces de pneus pâles des véhicules de service, craie
    g.fillStyle = '#b6b0a6'; poly(PLAZA); g.fill();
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
    for (const b of ISLETS) slabs(b, '#bfb7a8', '#958d80', 0.5);
    for (const b of BLOCKS) slabs(b, '#c3bba9', '#958b78', 0.7);
    slabs(OSM_ISLAND, '#c8bfad', '#968b77', 0.9);
    // Pavés en rangs droits autour des fontaines : plus clairs, pierres de teintes variées (le dessin vient du détail)
    for (const [x, y, r] of FOUNTAIN_RINGS) { g.save(); g.beginPath(); g.arc(X(x), Y(y), (r + 4.8) * s, 0, 7); g.arc(X(x), Y(y), r * s, 0, 7, true); g.clip();
      g.fillStyle = '#cdc6b8'; g.fillRect(X(x - r - 5), Y(y + r + 5), (r + 5) * 2 * s, (r + 5) * 2 * s); const rr = rng(35 + Math.round(y));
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
    // Ombres du décor : dessinées en basse résolution puis agrandies, ce qui adoucit leurs bords gratuitement
    const q = 4, sc = document.createElement('canvas'); sc.width = W / q; sc.height = H / q;
    const c = sc.getContext('2d')!; c.scale(1 / q, 1 / q); c.fillStyle = '#241a3c';
    const quad = (x: number, y: number, half: number, h: number, tip = half) => {
      const px = -SH.dy, py = SH.dx, L = h * SH.k;
      c.beginPath(); c.moveTo(X(x + px * half), Y(y + py * half)); c.lineTo(X(x - px * half), Y(y - py * half));
      c.lineTo(X(x + SH.dx * L - px * tip), Y(y + SH.dy * L - py * tip)); c.lineTo(X(x + SH.dx * L + px * tip), Y(y + SH.dy * L + py * tip)); c.closePath(); c.fill();
    };
    const blob = (x: number, y: number, r: number) => { c.beginPath(); c.arc(X(x), Y(y), r * s, 0, 7); c.fill(); };
    for (const sh of STATICS) {
      if (sh.tag === 'obelisk') { quad(sh.x, sh.y, 4.6, 5.5); quad(sh.x, sh.y, 1.5, 28.5, 0.15); blob(sh.x, sh.y, 6.5); }
      else if (sh.kind === 'circle' && sh.tag === 'fountain') { const k = sh.r / 9.5; quad(sh.x, sh.y, sh.r, 1.3); quad(sh.x, sh.y, 3.4 * k, 5, 3 * k); quad(sh.x, sh.y, 1.6 * k, 8, 1.2 * k); blob(sh.x, sh.y, sh.r + 0.8); }
      else if (sh.tag === 'pavilion') { quad(sh.x, sh.y, 4.6, 6.4); quad(sh.x, sh.y, 1.2, 10, 0.8); blob(sh.x, sh.y, 5.6); }
      else if (sh.tag === 'lamp') { quad(sh.x, sh.y, 0.42, 9.5, 0.3); blob(sh.x, sh.y, 1); }
      else if (sh.kind === 'box' && sh.tag === 'balustrade') { const L = 1.05 * SH.k; c.beginPath(); c.moveTo(X(sh.x - sh.hw), Y(sh.y - sh.hh)); c.lineTo(X(sh.x + sh.hw), Y(sh.y + sh.hh)); c.lineTo(X(sh.x + sh.hw + SH.dx * L), Y(sh.y + sh.hh + SH.dy * L)); c.lineTo(X(sh.x - sh.hw + SH.dx * L), Y(sh.y - sh.hh + SH.dy * L)); c.closePath(); c.fill(); }
      else if (sh.tag === 'morris') { quad(sh.x, sh.y, 0.68, 3.5, 0.3); blob(sh.x, sh.y, 0.95); }
      else if (sh.kind === 'box' && sh.tag === 'shelter') { quad(sh.x, sh.y, Math.max(sh.hw, sh.hh), 2.5, Math.max(sh.hw, sh.hh)); }
    }
    g.globalAlpha = 0.4; g.imageSmoothingEnabled = true; g.drawImage(sc, 0, 0, W, H); g.globalAlpha = 1;   // ombres un peu adoucies par le ciel d'hiver (D-5)
    // (revue de D-5 : le retour à 1 était tombé dans le commentaire ; feuilles, herbes et flaques étaient peintes à 27 %)
    // Ombres des candélabres : un fût de 14 cm donne une ombre fine. Tracées ici en pleine résolution : dans la couche
    // basse résolution ci-dessus, elles bavaient en larges bandes sombres en travers du dallage.
    g.strokeStyle = g.fillStyle = 'rgba(36,26,60,0.2)'; g.lineCap = 'round'; g.lineWidth = Math.max(1.5, 0.16 * s);
    for (const [x, y] of [...EDGE_LAMPS, ...SCENERY_LAMPS]) {
      const L = 5.0 * SH.k, tx = x + SH.dx * L, ty = y + SH.dy * L;
      g.beginPath(); g.moveTo(X(x), Y(y)); g.lineTo(X(tx), Y(ty)); g.stroke();
      g.beginPath(); g.arc(X(tx + SH.dx * 0.5), Y(ty + SH.dy * 0.5), 0.3 * s, 0, 7); g.fill();
      g.beginPath(); g.arc(X(x), Y(y), 0.32 * s, 0, 7); g.fill();
    }
    g.lineCap = 'butt';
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
      g.fillStyle = 'rgba(36,26,60,0.1)';
      for (const [ax, ay, bx, by] of [[x0, y0, x1, y0], [x1, y0, x1, y1], [x0, y1, x1, y1], [x0, y0, x0, y1]]) { const L = 2 * SH.k;
        C.poly([[ax, ay], [bx, by], [bx + SH.dx * L, by + SH.dy * L], [ax + SH.dx * L, ay + SH.dy * L]]); g.fill(); }
    }
    g.fillStyle = 'rgba(36,26,60,0.1)';
    for (const [ax, ay, bx, by] of HERAS_LINES) { const L = 2 * SH.k; C.poly([[ax, ay], [bx, by], [bx + SH.dx * L, by + SH.dy * L], [ax + SH.dx * L, ay + SH.dy * L]]); g.fill(); }
    if (TRENCH) { g.fillStyle = 'rgba(36,26,60,0.22)'; const L = 0.8 * SH.k;
      for (const [ax, ay, bx, by] of [[TRENCH.x0 - 0.6, TRENCH.y1 + 0.6, TRENCH.x1 + 0.6, TRENCH.y1 + 0.6], [TRENCH.x1 + 0.6, TRENCH.y0 - 0.6, TRENCH.x1 + 0.6, TRENCH.y1 + 0.6]])
        { C.poly([[ax, ay], [bx, by], [bx + SH.dx * L, by + SH.dy * L], [ax + SH.dx * L, ay + SH.dy * L]]); g.fill(); } }
    for (const [x, y] of STONE_BLOCKS) { g.fillStyle = 'rgba(36,26,60,0.3)'; const L = 0.6 * SH.k; C.obox(x + SH.dx * L / 2, y + SH.dy * L / 2, 0.6 + L, 0.6, Math.atan2(SH.dy, SH.dx)); g.fill(); }
    // --- Saison et usure (T16 D-5) : feuilles mortes en congères, herbes aux pieds des murs, flaques ---
    const rw = rng(51), leafStyles = ['139,90,43', '160,112,47', '110,74,42', '176,138,62', '90,62,38', '122,96,58'].flatMap(c => [0.6, 0.85].map(a => `rgba(${c},${a})`));
    // Feuilles : un voile brun doux puis des feuilles d'un ou deux texels, denses au centre de la bande
    const leaves = (x0: number, y0: number, x1: number, y1: number, wd: number, n: number) => {
      drifts.push([x0, y0, x1, y1, wd, n]);
      const L = Math.hypot(x1 - x0, y1 - y0) || 1, ux = (x1 - x0) / L, uy = (y1 - y0) / L;
      // congère : amas qui se recouvrent, serrés contre l'obstacle, bord irrégulier (revue de D-5 : doit se lire, pas une teinte)
      for (let i = 0; i < Math.max(2, L / 0.6); i++) { const t = rw(), o = (rw() - 0.5) * wd * 0.7, cx = x0 + ux * L * t - uy * o, cy = y0 + uy * L * t + ux * o, r = wd * (0.45 + rw() * 0.6);
        const col = ['118,76,36', '142,94,42', '98,64,34', '160,116,54'][Math.floor(rw() * 4)], gr = g.createRadialGradient(X(cx), Y(cy), 0, X(cx), Y(cy), r * s);
        gr.addColorStop(0, `rgba(${col},0.85)`); gr.addColorStop(0.55, `rgba(${col},0.55)`); gr.addColorStop(1, `rgba(${col},0)`); g.fillStyle = gr; g.fillRect(X(cx) - r * s, Y(cy) - r * s, 2 * r * s, 2 * r * s); }
      const lw = Math.max(1, 0.1 * s);
      for (let i = 0; i < n; i++) { const t = rw(), o = (rw() + rw() + rw() - 1.5) * wd * 0.8, x = x0 + ux * L * t - uy * o, y = y0 + uy * L * t + ux * o;
        g.fillStyle = leafStyles[Math.floor(rw() * leafStyles.length)]; g.fillRect(X(x), Y(y), lw + (rw() < 0.4 ? 1 : 0), lw); } };
    // Herbes folles : touffes vert olive de quelques texels, irrégulières
    const weeds = (x0: number, y0: number, x1: number, y1: number, n: number) => {
      for (let i = 0; i < n; i++) { const t = rw(), x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t; tufts.push([x, y]);
        for (let k = 0; k < 3 + rw() * 4; k++) { g.fillStyle = ['rgba(79,94,46,0.85)', 'rgba(107,111,52,0.8)', 'rgba(61,74,38,0.85)', 'rgba(122,116,68,0.7)'][Math.floor(rw() * 4)];
          g.fillRect(X(x + (rw() - 0.5) * 0.25), Y(y + (rw() - 0.5) * 0.12), Math.max(1, 0.07 * s), Math.max(1, 0.07 * s)); } } };
    // Le vent d'ouest-sud-ouest pousse les feuilles contre la face sud-ouest des obstacles
    for (const [x, y, hw, hh] of BALUSTRADES) {
      const ns = hh > hw, e = ns ? hw + 0.32 : hh + 0.32;
      if (ns) { leaves(x - e - 0.2, y - hh, x - e - 0.2, y + hh, 0.85, hh * 170); leaves(x + e + 0.05, y - hh, x + e + 0.05, y + hh, 0.55, hh * 100); weeds(x - e + 0.1, y - hh, x - e + 0.1, y + hh, hh * 1.2); weeds(x + e - 0.1, y - hh, x + e - 0.1, y + hh, hh * 0.8); }
      else { leaves(x - hw, y - e - 0.2, x + hw, y - e - 0.2, 0.85, hw * 170); leaves(x - hw, y + e + 0.05, x + hw, y + e + 0.05, 0.55, hw * 100); weeds(x - hw, y - e + 0.1, x + hw, y - e + 0.1, hw * 1.2); weeds(x - hw, y + e - 0.1, x + hw, y + e - 0.1, hw * 0.8); }
    }
    for (const sh of STATICS) if (sh.tag === 'pavilion') { const e = 3.85;
      leaves(sh.x - e, sh.y - e, sh.x - e, sh.y + e, 0.55, 700); leaves(sh.x - e, sh.y - e, sh.x + e, sh.y - e, 0.55, 700);
      for (const [a, b, c, d] of [[-e, -e, -e, e], [-e, -e, e, -e], [e, -e, e, e], [-e, e, e, e]]) weeds(sh.x + a, sh.y + b, sh.x + c, sh.y + d, 9); }
    for (const [x, y, r] of OSM_FOUNTAINS) for (let k = 0; k < 40; k++) { const a = rw() * 7; weeds(x + Math.cos(a) * (r + 0.18), y + Math.sin(a) * (r + 0.18), x + Math.cos(a + 0.03) * (r + 0.18), y + Math.sin(a + 0.03) * (r + 0.18), 1); }
    weeds(WORLD.halfW - 0.12, -WORLD.halfH, WORLD.halfW - 0.12, -EDGE.gateHalf, 120); weeds(WORLD.halfW - 0.12, EDGE.gateHalf, WORLD.halfW - 0.12, WORLD.halfH, 120);
    leaves(WORLD.halfW - 0.4, -WORLD.halfH, WORLD.halfW - 0.4, -EDGE.gateHalf, 0.4, 900); leaves(WORLD.halfW - 0.4, EDGE.gateHalf, WORLD.halfW - 0.4, WORLD.halfH, 0.4, 900);
    // Trottoir ouest, sous les arbres des jardins des Champs-Élysées : tapis de feuilles, plus dense vers les arbres
    for (const [y0, y1] of [[EDGE.avenueHalf, WORLD.halfH], [-WORLD.halfH, -EDGE.avenueHalf]]) { leaves(-WORLD.halfW + 0.6, y0, -WORLD.halfW + 0.6, y1, 1.2, 5200); leaves(-WORLD.halfW + 2.6, y0, -WORLD.halfW + 2.6, y1, 1.0, 1600); }
    leaves(EDGE.east + 1, -EDGE.gateHalf, EDGE.east + 1, EDGE.gateHalf, 1.4, 1500);                   // entrée des Tuileries
    for (const [i, [x, y]] of EDGE_LAMPS.entries()) if (i % 3 === 0) leaves(x - 0.5, y - 0.6, x + 0.2, y - 0.6, 0.35, 90);
    // Caniveaux : feuilles poussées le long des bordures des refuges et du terre-plein, côté chaussée
    for (const b of [...ISLETS, ...BLOCKS, OSM_ISLAND]) { const cx = b.reduce((a, p) => a + p[0], 0) / b.length, cy = b.reduce((a, p) => a + p[1], 0) / b.length;
      for (let i = 0; i < b.length; i++) { if (rw() > 0.45) continue; const [ax, ay] = b[i], [bx, by] = b[(i + 1) % b.length], mx = (ax + bx) / 2 - cx, my = (ay + by) / 2 - cy, m = Math.hypot(mx, my) || 1;
        leaves(ax + mx / m * 0.35, ay + my / m * 0.35, bx + mx / m * 0.35, by + my / m * 0.35, 0.25, Math.hypot(bx - ax, by - ay) * 18); } }
    // Flaques aux points bas : contre les bordures, dans les pavés affaissés, sur la demi-place, le gravier et devant les murs
    const puddles: [number, number, number, number][] = [[-16.6, -44, 1.6, 1], [-16.4, -38.5, 0.9, 2], [5.5, -40, 1.1, 3], [-3, -37.5, 1.4, 4], [12, 58, 1.4, 5], [-88.4, 36, 1.2, 6], [-84.5, 40, 0.8, 7]];
    for (let t = 0; puddles.length < 30 && t < 4000; t++) {
      const x = -104 + rw() * 208, y = -150 + rw() * 315, k = surfaceAt(x, y), onPlaza = inPolyXY(PLAZA, x, y);
      const nearKerb = [...ISLETS, ...BLOCKS, OSM_ISLAND].some(b => b.some(([px, py]) => Math.hypot(px - x, py - y) < 4));
      if ((k === 'road' && nearKerb && rw() < 0.5) || (onPlaza && rw() < 0.08) || (y < EDGE.south - 5 && rw() < 0.15)) puddles.push([x, y, 0.5 + rw() * 1.6, 700 + t]);
    }
    for (const [x, y, r] of sunk.slice(0, 6)) puddles.push([x, y, r * 2, 900 + Math.round(x * 7)]);
    // (revue de D-5 : les flaques ne se voyaient pas) pierre mouillée assombrie autour, bord net plus sombre, eau sombre
    const halo = (x: number, y: number, r: number, a: number) => { const gr = g.createRadialGradient(X(x), Y(y), r * 0.4 * s, X(x), Y(y), r * s);
      gr.addColorStop(0, `rgba(0,0,0,${a})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(X(x) - r * s, Y(y) - r * s, 2 * r * s, 2 * r * s); };
    for (const [x, y, r, sd] of puddles) {
      halo(x, y, r * 2.3, 0.34);                                                                     // pierre mouillée autour
      g.fillStyle = 'rgba(30,30,32,0.45)'; C.sblob(x, y, r * 1.1, sd); g.fill();                      // bord mouillé, plus sombre
      g.fillStyle = 'rgba(26,28,32,0.8)'; C.sblob(x, y, r, sd); g.fill();                             // eau : fond sombre, le reflet fait le reste
    }
    // Lumière rasante : chaud côté soleil, froid à l'opposé
    const grad = g.createLinearGradient(0, H, W, 0);
    grad.addColorStop(0, 'rgba(255,214,170,0.07)'); grad.addColorStop(1, 'rgba(110,118,150,0.10)');   // lumière froide d'hiver (D-5)
    g.fillStyle = grad; g.fillRect(0, 0, W, H);
    // Humidité dans l'alpha (T16 D-5) : 1 = sec, plus bas = mouillé ; lu par le shader du sol (rugosité basse, détail aplati)
    g.globalCompositeOperation = 'destination-out';
    for (const [x, y, r, sd] of puddles) { halo(x, y, r * 2.3, 0.2); g.fillStyle = 'rgba(0,0,0,0.62)'; C.sblob(x, y, r, sd); g.fill(); }
    g.globalCompositeOperation = 'source-over';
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
  const map = planeTexture(pl.full, W, H, THREE.RGFormat), chroma = planeTexture(pl.half, W / 2, H / 2, THREE.RGFormat, 1);   // basse fréquence : sans filtrage anisotrope
  return { map, chroma, mask, drifts, tufts };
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
  // Ciel d'hiver lumineux (revue de D-5 : plus de gris uniforme) : bleu pâle délavé au zénith, bancs de stratocumulus aux sommets
  // blancs et aux ventres gris, avec des trouées de bleu ; voile clair autour du soleil bas de l'ouest-sud-ouest (aligné sur les
  // ombres) ; horizon laiteux clair qui rejoint la brume.
  return canvasTex(1024, 512, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#5d7fa8'); gr.addColorStop(0.2, '#7896b9'); gr.addColorStop(0.38, '#a2b6cb'); gr.addColorStop(0.46, '#c6d1db'); gr.addColorStop(0.5, '#dde0e1'); gr.addColorStop(1, '#d6d9da');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    const su = 0.064 * w, sv = h * (0.5 - 23 / 180);
    // Bancs de nuages : groupes de lobes aplatis ; chaque lobe = ventre gris décalé vers le bas, puis sommet blanc par-dessus.
    // Les groupes laissent des trouées ; plus bas sur le ciel, les lobes s'aplatissent et se serrent (perspective).
    const r = rng(5), lobe = (x: number, y: number, len: number, th: number, col: string, a: number) => {
      for (const dx of [-w, 0, w]) { const X = x + dx; if (X + len < 0 || X - len > w) continue;
        const c = g.createRadialGradient(X, y, 0, X, y, len); c.addColorStop(0, `rgba(${col},${a})`); c.addColorStop(0.55, `rgba(${col},${a * 0.6})`); c.addColorStop(1, `rgba(${col},0)`);
        g.save(); g.translate(X, y); g.scale(1, th / len); g.translate(-X, -y); g.fillStyle = c; g.fillRect(X - len, y - len, len * 2, len * 2); g.restore(); } };
    for (let k = 0; k < 30; k++) {
      const cx = r() * w, cy = h * (0.03 + Math.pow(r(), 0.75) * 0.43), p = cy / (h * 0.47), size = (1 - p * 0.65) * (50 + r() * 70), n = 5 + Math.floor(r() * 6);
      const pts = Array.from({ length: n }, () => [cx + (r() - 0.5) * size * 2.0, cy + (r() - 0.5) * size * 0.5 * (1 - p * 0.6), size * (0.35 + r() * 0.45)] as const);
      const fa = 1 - Math.min(1, Math.max(0, (p - 0.7) / 0.25));   // près de l'horizon, les lobes très aplatis feraient des traits : on les efface
      if (fa <= 0) continue;
      for (const [x, y, l] of pts) lobe(x, y + l * 0.22 * (1 - p * 0.5), l * 1.1, l * (0.42 - p * 0.22), '120,128,142', (0.32 + r() * 0.18) * fa);   // ventres gris
      for (const [x, y, l] of pts) lobe(x, y - l * 0.05, l, l * (0.38 - p * 0.2), '246,247,248', (0.55 + r() * 0.3) * fa);                        // sommets blancs
    }
    // Voile lumineux autour du soleil (pas de disque net) et bords des nuages éclairés de ce côté
    for (const dx of [0, w]) {
      const glow = g.createRadialGradient(su + dx, sv, 0, su + dx, sv, 260);
      glow.addColorStop(0, 'rgba(255,250,236,0.95)'); glow.addColorStop(0.07, 'rgba(255,246,226,0.6)'); glow.addColorStop(0.35, 'rgba(250,240,222,0.22)'); glow.addColorStop(1, 'rgba(240,234,224,0)');
      g.fillStyle = glow; g.fillRect(0, 0, w, h);
    }
    // Voile laiteux sur l'horizon, raccord avec la brume
    const hz = g.createLinearGradient(0, h * 0.42, 0, h * 0.5); hz.addColorStop(0, 'rgba(214,218,221,0)'); hz.addColorStop(1, 'rgba(214,218,221,0.95)');
    g.fillStyle = hz; g.fillRect(0, h * 0.42, w, h * 0.08);
  });
}

// Carte d'environnement (revue D-4, corrigée en D-5) : le ciel couvert seul, presque uniforme, rendait l'or et le bronze plats.
// On y ajoute ce qu'un métal poli reflète vraiment sur la place : une bande de ciel clair, l'horizon de façades crème à fenêtres
// sombres et toits d'ardoise, des arbres nus, puis le sol sombre. Image d'équirectangle, filtrée une fois par PMREM au chargement.
function envTexture(sky: THREE.CanvasTexture): THREE.CanvasTexture {
  const t = canvasTex(512, 256, (g, w, h) => {
    g.drawImage(sky.image as HTMLCanvasElement, 0, 0, w, h);
    const br = g.createLinearGradient(0, h * 0.18, 0, h * 0.42); br.addColorStop(0, 'rgba(255,255,255,0)'); br.addColorStop(0.7, 'rgba(250,250,248,0.55)'); br.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = br; g.fillRect(0, h * 0.18, w, h * 0.24);
    const r = rng(71), hz = h * 0.5;
    for (let x = 0; x < w;) {                                                  // façades et arbres sur l'horizon
      const bw = 12 + r() * 40, bh = h * (0.03 + r() * 0.07), tree = r() < 0.3;
      if (tree) { g.fillStyle = '#5b5750'; g.beginPath(); g.ellipse(x + bw / 2, hz - bh * 0.6, bw / 2, bh * 0.7, 0, 0, 7); g.fill(); }
      else { g.fillStyle = r() < 0.5 ? '#b9ae98' : '#a59c8a'; g.fillRect(x, hz - bh, bw, bh); g.fillStyle = '#4c5260'; g.fillRect(x, hz - bh - 3, bw, 3);
        g.fillStyle = '#3a3c42'; for (let yy = hz - bh + 3; yy < hz - 3; yy += 5) for (let xx = x + 2; xx < x + bw - 2; xx += 4) g.fillRect(xx, yy, 2, 2.5); }
      x += bw + r() * 6;
    }
    const gr = g.createLinearGradient(0, hz, 0, h); gr.addColorStop(0, '#6d685f'); gr.addColorStop(0.15, '#4a4640'); gr.addColorStop(1, '#2a2826');
    g.fillStyle = gr; g.fillRect(0, hz, w, h - hz);
  });
  t.mapping = THREE.EquirectangularReflectionMapping; return t;
}

const STONE = '#dcc9a0';
function stoneBase(g: G, w: number, h: number, color = STONE, seed = 2): void { g.fillStyle = color; g.fillRect(0, 0, w, h); speckle(g, w, h, w * h / 60, 0.035, seed); }

// Une travée du soubassement : bossages et arcade en plein cintre.
function arcadeTexture(): THREE.CanvasTexture {
  const t = canvasTex(256, 320, (g, w, h) => {
    stoneBase(g, w, h, '#d2be94');
    g.strokeStyle = 'rgba(90,70,40,0.45)'; g.lineWidth = 3;
    for (let y = 0; y <= h; y += 40) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    for (let j = 0; j < 8; j++) for (let i = 0; i < 3; i++) { const x = (i + (j % 2) * 0.5) * w / 2.5; g.beginPath(); g.moveTo(x, j * 40); g.lineTo(x, j * 40 + 40); g.stroke(); }
    const ax = w / 2, aw = 70, top = 96;
    const ins = g.createLinearGradient(0, top - aw, 0, h); ins.addColorStop(0, '#17131c'); ins.addColorStop(1, '#3a3038');
    g.fillStyle = ins; g.beginPath(); g.moveTo(ax - aw, h); g.lineTo(ax - aw, top + aw * 0.2); g.arc(ax, top + aw * 0.2, aw, Math.PI, 0); g.lineTo(ax + aw, h); g.closePath(); g.fill();
    g.strokeStyle = '#ead9b4'; g.lineWidth = 7; g.stroke();
    g.fillStyle = 'rgba(255,225,160,0.16)'; g.fillRect(ax - aw + 12, h - 150, aw * 2 - 24, 150);       // lueur intérieure
    const ao = g.createLinearGradient(0, h - 50, 0, h); ao.addColorStop(0, 'rgba(40,25,40,0)'); ao.addColorStop(1, 'rgba(40,25,40,0.35)');
    g.fillStyle = ao; g.fillRect(0, h - 50, w, 50);
  });
  t.wrapS = THREE.RepeatWrapping; return t;
}

// Une travée de l'étage noble : mur (sombre s'il est en retrait derrière la colonnade), haute fenêtre et mezzanine.
function loggiaTexture(dark: boolean): THREE.CanvasTexture {
  const t = canvasTex(256, 512, (g, w, h) => {
    stoneBase(g, w, h, dark ? '#a8946f' : '#d6c298', 4);
    const win = (y: number, hh: number, ww: number, arch: boolean) => {
      g.fillStyle = '#e6d6b0'; g.fillRect(w / 2 - ww / 2 - 9, y - 9, ww + 18, hh + 14);
      const gl = g.createLinearGradient(0, y, 0, y + hh); gl.addColorStop(0, '#2b3a4d'); gl.addColorStop(0.6, '#465a6c'); gl.addColorStop(1, '#27303c');
      g.fillStyle = gl; g.fillRect(w / 2 - ww / 2, y, ww, hh);
      if (arch) { g.fillStyle = '#e6d6b0'; g.beginPath(); g.moveTo(w / 2 - ww / 2 - 16, y - 9); g.lineTo(w / 2, y - 34); g.lineTo(w / 2 + ww / 2 + 16, y - 9); g.closePath(); g.fill(); }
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
    stoneBase(g, w, h, '#d8c7a2', 9);
    g.fillStyle = '#6a6e80'; g.fillRect(0, 0, w, 70);                                               // comble en zinc
    for (let j = 0; j < 5; j++) for (let i = 0; i < 2; i++) {
      const x = 36 + i * 128, y = 96 + j * 82, hh = j === 4 ? 64 : 58;
      g.fillStyle = j === 4 ? '#2a2630' : '#33414f'; g.fillRect(x, y, 56, hh);
      g.fillStyle = 'rgba(255,230,170,0.15)'; g.fillRect(x, y, 24, hh);
      g.strokeStyle = '#efe2c2'; g.lineWidth = 4; g.strokeRect(x - 3, y - 3, 62, hh + 6);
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

// Silhouettes lointaines, déjà voilées par la brume (matériaux non éclairés, sans brouillard).
function silhouette(w: number, h: number, draw: (g: G, w: number, h: number) => void, pw: number, ph: number): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), new THREE.MeshBasicMaterial({ map: canvasTex(w, h, draw), transparent: true, fog: false, depthWrite: false }));
  m.renderOrder = -1; return m;
}
function temple(g: G, w: number, h: number, cols: number, tone: string, shade: string): void {
  const cw = w / (cols + 0.4), top = h * 0.36;
  g.fillStyle = shade; g.fillRect(cw * 0.3, top, w - cw * 0.6, h * 0.52);
  g.fillStyle = tone;
  for (let i = 0; i < cols; i++) g.fillRect(cw * (0.35 + i) + cw * 0.14, top, cw * 0.42, h * 0.52);
  g.fillRect(cw * 0.1, top - h * 0.07, w - cw * 0.2, h * 0.075);
  g.beginPath(); g.moveTo(cw * 0.05, top - h * 0.07); g.lineTo(w / 2, h * 0.04); g.lineTo(w - cw * 0.05, top - h * 0.07); g.closePath(); g.fill();
  g.fillRect(0, h * 0.88, w, h * 0.12);
  g.fillStyle = 'rgba(120,90,60,0.25)'; for (let k = 0; k < 4; k++) g.fillRect(0, h * (0.89 + k * 0.03), w, 2);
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
const vcFlat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
const vcSmooth = new THREE.MeshLambertMaterial({ vertexColors: true });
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
  const P: Part[] = [], F = 0xe8d8b2, Z = 4;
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
    P.push([new THREE.TorusGeometry(1.62, 0.1, 3, 5, Math.PI).scale(1, 1, 0.8).translate(x, 4.59, 10.04), 0xe8d8b2], [box(0.36, 0.5, 0.2, x, 6.3, 10.08), 0xe8d8b2]);
  }
  return P;
}

export interface World { scene: THREE.Scene; props: Prop[]; knockProp(i: number, dx: number, dy: number, now: number): void; update(t: number, px: number, py: number): void; setShadows(on: boolean): void;
  /** T34 : résolue quand les constructions différées (figures sculptées, niveaux proches) sont finies ; hater() les finit tout de suite. */
  ready: Promise<void>; hater(): void }

export function buildScene(renderer: THREE.WebGLRenderer): World {
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(HAZE, 140, 760);
  const skyTex = skyTexture();
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(900, 24, 16), new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false, depthWrite: false })));
  // Reflets : le ciel sert de carte d'environnement aux carrosseries, aux vitres et à l'eau
  const envSrc = envTexture(skyTex);
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromEquirectangular(envSrc).texture; pm.dispose();   // la source reste : les flaques y lisent un reflet net (revue de D-5)
  scene.environmentIntensity = 0.9;

  // Lumière d'hiver (T16 D-5, revue) : soleil bas blanc légèrement chaud, assez fort pour des ombres franches entre les nuages,
  // ciel bleuté présent ; direction des ombres inchangée
  scene.add(new THREE.HemisphereLight(0xe2e8f0, 0x7d766c, 1.05));
  const sun = new THREE.DirectionalLight(0xfff0dc, 2.4);
  const sunDir = new THREE.Vector3(-SH.dx * SH.k, 1, SH.dy * SH.k).normalize();
  sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
  const sc = sun.shadow.camera; sc.left = sc.bottom = -24; sc.right = sc.top = 24; sc.near = 1; sc.far = 160; sc.updateProjectionMatrix();
  sun.shadow.bias = -0.0015; sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);

  const tex = { arcade: arcadeTexture(), loggia: loggiaTexture(true), wall: loggiaTexture(false), street: streetTexture() };
  const orm = { loggia: glassMask(256, 512, LOGGIA_GLASS), street: glassMask(256, 512, STREET_GLASS) };
  const glazed = (map: THREE.CanvasTexture, mask: THREE.CanvasTexture, n: number) => { const m = mask.clone(); m.repeat.x = n; m.needsUpdate = true;
    const t = map.clone(); t.repeat.x = n; t.needsUpdate = true; return new THREE.MeshStandardMaterial({ map: t, roughnessMap: m, metalnessMap: m, roughness: 1, metalness: 1, envMapIntensity: 1.4 }); };
  const rep = (t: THREE.CanvasTexture, n: number) => { const c = t.clone(); c.repeat.x = n; c.needsUpdate = true; return c; };
  const lam = (color: number, o: THREE.MeshLambertMaterialParameters = {}) => new THREE.MeshLambertMaterial({ color, ...o });
  const stone = lam(0xe2d0a8), slate = lam(0x596074);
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
    sh.uniforms.detailMap = { value: detail }; sh.uniforms.groundC = { value: gt.chroma }; sh.uniforms.matMask = { value: gt.mask }; sh.uniforms.envEq = { value: envSrc };
    sh.fragmentShader = sh.fragmentShader.replace('uniform vec3 diffuse;', 'uniform vec3 diffuse;\nuniform sampler2D groundC;' + YCC_GLSL + GROUND_GLSL + '\nuniform sampler2D detailMap;\nuniform sampler2D matMask;\nuniform sampler2D envEq;')
      .replace('#include <map_fragment>', `
	// (T11) carte : luminance et chrominance jaune–bleu ; groundC (demi-résolution) : chrominance vert–magenta et humidité (ycc.ts)
	vec2 gF = texture2D( map, vMapUv ).rg, gH = texture2D( groundC, vMapUv ).rg;
	diffuseColor *= vec4( groundLin( gF.r, gF.g, gH.r ), gH.g );
	// Flaques (T16 D-5) : l'alpha de la texture de sol porte l'humidité (1 = sec)
	float wet = clamp( ( 1.0 - diffuseColor.a ) * 2.2, 0.0, 1.0 ); diffuseColor.a = 1.0;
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
	dt = mix( dt, 0.5, wet * 0.9 );                                            // l'eau aplanit le relief et le grain
	diffuseColor.rgb *= dt * 2.0;`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
	roughnessFactor = clamp( dot( wm, vec4( 0.8, 0.66, 0.9, 0.97 ) ) * ( 0.62 + dt * 0.76 ) * ( 1.0 - pol * 0.42 ), 0.18, 1.0 );
	roughnessFactor = mix( roughnessFactor, 0.06, wet );`)
      .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
	// Flaques : reflet net de l'image d'environnement (ciel nuageux, façades à fenêtres sombres, arbres nus) au lieu du reflet
	// filtré du PMREM, qui ne montrait qu'un gris moyen ; une lecture de plus, sur les pixels mouillés seulement.
	if ( wet > 0.02 ) {
		vec3 rv = inverseTransformDirection( reflect( - geometryViewDir, geometryNormal ), viewMatrix ); rv.y = abs( rv.y );
		radiance = mix( radiance, textureLod( envEq, equirectUv( rv ), 1.0 ).rgb * 1.6, wet );
	}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
	{ vec2 dh = vec2( dFdx( dt ), dFdy( dt ) ) * 0.9;
	  vec3 sx = normalize( dFdx( - vViewPosition ) ), sy = normalize( dFdy( - vViewPosition ) ), r1 = cross( sy, normal ), r2 = cross( normal, sx );
	  float fd = dot( sx, r1 ) * faceDirection;
	  normal = normalize( abs( fd ) * normal - sign( fd ) * ( dh.x * r1 + dh.y * r2 ) ); }`);
  };
  // Dessus des dallages surélevés (T16 D-2) fusionnés dans le maillage du sol : même matériau, aucun draw call de plus
  // Tranchée du tunnel sud (T16 D-6) : le sol et le disque lointain sont percés au-dessus, la tranchée est dessinée dessous.
  const holes = trenchHole();
  const ground = new THREE.Mesh(mergeGeometries([...raisedTops(holes), holes.length ? holedRect(WORLD.halfW, WORLD.halfH, holes) : new THREE.PlaneGeometry(WORLD.halfW * 2, WORLD.halfH * 2)])!, groundMat);   // dessus d'abord : le plan caché derrière est rejeté par le test de profondeur
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  add(kerbGeometry(), vcFlat);   // bordures de granit : un seul maillage pour toute la place
  const farShape = new THREE.Shape(); farShape.absarc(0, 0, 580, 0, Math.PI * 2, false);
  for (const h of holes) farShape.holes.push(new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y))));
  const far = new THREE.Mesh(holes.length ? new THREE.ShapeGeometry(farShape, 12) : new THREE.CircleGeometry(580, 48), lam(0xb3b0a6)); far.rotation.x = -Math.PI / 2; far.position.y = -0.06; scene.add(far);   // disque : l'horizon de la ville (anneau à 560 m) se pose sur son bord

  // --- Obélisque ---
  // Marches et plateforme de granit pâle, corniche grise, bande claire des appareils d'éclairage au pied du fût (T16 D-4)
  // (revue T7 : pierre de taille, appareil et teinte par bloc, dans le même draw call)
  vcStone.onBeforeCompile = sh => stoneShader(sh, '1.0'); vcStone.customProgramCacheKey = () => 'vcStone';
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
  // T16 D-4 + T7 : figures de bronze brun-vert et dorures (un maillage par fontaine), mur à pilastres et pommes de pin, margelle mouillée,
  // eau sombre à double houle, nappes qui tombent des vasques et écume (un maillage pour les deux fontaines), embruns en points.
  const waves = waveNormals(); waves.repeat.set(3, 3);
  const water = new THREE.MeshStandardMaterial({ color: 0x2c5658, metalness: 0.05, roughness: 0.05, transparent: true, opacity: 0.9, normalMap: waves, normalScale: new THREE.Vector2(0.18, 0.18), envMapIntensity: 1.5 });
  // seconde lecture de la carte de houle, tournée et à une autre échelle : la répétition disparaît et l'eau semble bouger dans deux sens
  water.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;',
    'vec3 mapN = ( texture2D( normalMap, vNormalMapUv ).xyz + texture2D( normalMap, mat2( 0.8, -0.6, 0.6, 0.8 ) * vNormalMapUv * 1.7 + 0.31 ).xyz ) - 2.0; mapN.z = max( mapN.z, 0.4 );'); };
  const fountains = STATICS.filter(s => s.tag === 'fountain');
  const FS = (fountains[0] as { r: number }).r / 9.9;   // diamètre réel du bassin
  // mur du bassin : pierre de taille en cylindre autour de l'axe (blocs de 1 m d'arc, assises de 50 cm), même draw call (revue T7)
  basinMat.onBeforeCompile = sh => stoneShader(sh, '1.0', 'cyl', Math.round(9.9 * FS * Math.PI * 2));
  basinMat.customProgramCacheKey = () => 'basin';
  const basin = basinGeo(FS), fMetal = fountainMetal(FS), fWater = waterGeo(FS), mouths: number[][] = [], curtains: THREE.BufferGeometry[] = [];
  for (const f of fountains) {
    add(basin, basinMat, f.x, 0, -f.y); add(fWater, water, f.x, 0, -f.y);
    for (const m of fMetal.mouths) { const l = Math.hypot(m.x, m.z); mouths.push([m.x + f.x, m.y, m.z - f.y, m.x / l, m.z / l]); }
    curtains.push(curtainGeo(FS).translate(f.x, 0, -f.y));
  }
  // figures sculptées de près (≤ 20 m du centre du bassin, ~10 m du bord), figures simples au-delà : toujours deux draw calls pour les deux fontaines (T7)
  lodSet(fMetal.near, fMetal.far, fountains.map(f => T(f.x, 0, -f.y, 0)), 20);
  const fall = curtainTexture();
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
  const W8 = 0xeeece6, DK = 0x4a4a48, LZ = 0x9a9890, MED = 0xd8c8a2, LAU = 0x8f8a6a;
  const pavParts: [THREE.BufferGeometry, number][] = [[box(7.4, 0.6, 7.4, 0, 0.3, 0), 0xc9b68e], [box(6.6, 4.6, 6.6, 0, 2.9, 0), 0xe0cea6], [box(5.2, 3.2, 0.1, 0, 2.9, 3.31), 0xc7b48c], [box(5.2, 3.2, 0.1, 0, 2.9, -3.31), 0xc7b48c],
    [box(0.1, 3.2, 5.2, 3.31, 2.9, 0), 0xc7b48c], [box(0.1, 3.2, 5.2, -3.31, 2.9, 0), 0xc7b48c], [box(7.6, 0.5, 7.6, 0, 5.45, 0), 0xd3c198], [box(4.4, 0.8, 4.4, 0, 6.1, 0), 0xe0cea6],
    // porte côté place : chambranle, battants blancs à panneaux losangés, imposte
    [box(0.08, 2.75, 1.75, 3.37, 1.97, 0), 0xb8a580], [box(0.06, 2.45, 1.4, 3.42, 1.83, 0), W8], [box(0.04, 0.5, 1.3, 3.44, 2.95, 0), DK],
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
  const pavMat = grimeMaterial({ vertexColors: true, flatShading: true }, [5.18, 5.68], 0.75, 'pav');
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
  add(mergeGeometries(balStone)!, grimeMaterial({ vertexColors: true, flatShading: true }, [0.92 + SLAB_H, 0.82 + SLAB_H], 0.3, 'bal')).name = 'd5-balpierre';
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
  const candXY = EDGE_LAMPS.filter(isB), glowXYZ: [number, number, number][] = [], glowCol: number[] = [], cands: THREE.Matrix4[] = [];
  const ornGeo: THREE.BufferGeometry[] = [];
  for (const [x, y] of candXY) { const z = groundAt(x, y), a = Math.abs(y) < 18 ? Math.PI / 2 : 0;   // bras parallèles à la grille ou à la façade
    cands.push(T(x, z, -y, a));
    for (const [dx, h] of CANDELABRA_GLOWS) glowXYZ.push([x + dx * Math.cos(a), z + h, -y - dx * Math.sin(a)]); }
  lodSet(candelabra(), candelabraFar(), cands, 26);
  // Lanternes à console en fer forgé sous les arcades des deux palais nord, une pile sur deux
  { const fz = -OSM_REF.north.facadeY + 0.43, pal = (OSM_REF.north.eastPalace[0] + OSM_REF.north.eastPalace[1]) / 2;
    for (const sx of [-1, 1]) for (let i = 1; i < 17; i += 2) { const x = sx * pal - 48 + i * (96 / 17);
      ornGeo.push(consoleLantern().translate(x, 0, fz)); glowXYZ.push([x, CONSOLE_GLOW[1], fz + CONSOLE_GLOW[0]]); } }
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
  const slot = props.map(() => 0), meshes: THREE.InstancedMesh[] = [];
  for (let k = 0; k < propGeo.length; k++) {
    const ids = props.map((q, i) => q.kind === k ? i : -1).filter(i => i >= 0);
    ids.forEach((i, j) => { slot[i] = j; });
    meshes[k] = inst(propGeo[k], propMat[k], ids.map(i => { const q = props[i];
      // quelques bornes penchées (choc ancien), légèrement
      if (k === 2 && hash(i) < 0.1) { const a = hash(i + 7) * 6.28, t = 0.04 + hash(i + 3) * 0.06; return new THREE.Matrix4().compose(new THREE.Vector3(q.x, gy[i], -q.y), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(Math.cos(a), 0, Math.sin(a)), t), new THREE.Vector3(1, 1, 1)); }
      return T(q.x, gy[i], -q.y, q.h); }));
  }
  meshes[4].receiveShadow = true;   // barrières Vauban : l'ombre du joueur passe dessus (T16 D-6)
  const falling: number[] = [], fq = new THREE.Quaternion(), fq2 = new THREE.Quaternion(), fAxis = new THREE.Vector3(), fPos = new THREE.Vector3(), fOne = new THREE.Vector3(1, 1, 1), fUp = new THREE.Vector3(0, 1, 0);

  // --- Halos : soleil (sprite additif) et lanternes (un seul nuage de points) ---
  const glowTex = canvasTex(64, 64, g => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,240,210,0.55)'); gr.addColorStop(1, 'rgba(255,220,170,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); });
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xfff0dc, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  halo.position.copy(sunDir).multiplyScalar(820); halo.scale.set(330, 330, 1); scene.add(halo);
  // Iodures 2800 K partout ; quelques vieux sodium 2000 K, plus orangés, côté Champs-Élysées (décor ouest)
  const v3 = new THREE.Vector3();
  lamps.forEach(m => { v3.setFromMatrixPosition(m); glowXYZ.push([v3.x, v3.y + ROSTRAL_GLOW, v3.z]); });
  posts.forEach(m => { v3.setFromMatrixPosition(m); glowXYZ.push([v3.x, v3.y + LAMP_A_GLOW, v3.z]); });
  for (const [x, , z] of glowXYZ) glowCol.push(x < -WORLD.halfW - 0.5 && Math.round(z) % 3 !== 0 ? 1 : 0);
  const lg = new THREE.BufferGeometry(), lc = new Float32Array(glowXYZ.length * 3); let lcAll = lc;
  glowCol.forEach((k, i) => lc.set(k ? [1, 0.68, 0.36] : [1, 1, 1], i * 3));
  { const n0 = glowXYZ.length; stage.glows.forEach(p => { glowXYZ.push(p); glowCol.push(0); }); const l2 = new Float32Array(glowXYZ.length * 3); l2.set(lc); stage.tints.forEach((t, k) => l2.set(t, (n0 + k) * 3)); lcAll = l2; }
  lg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(glowXYZ.flat()), 3)); lg.setAttribute('color', new THREE.BufferAttribute(lcAll, 3));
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
  const colGeo = colored([[cyl(0.62, 0.72, 11.2, 14, 0, 6.2, 0), 0xeadbb6], [box(1.75, 0.6, 1.75, 0, 0.3, 0), 0xdccaa2], [box(1.7, 0.7, 1.7, 0, 12.15, 0), 0xe2d2ab], [cyl(0.8, 0.62, 0.4, 14, 0, 11.6, 0), 0xdccaa2]]);
  const cols: THREE.Matrix4[] = [], pedGeo = new THREE.CylinderGeometry(9.2, 9.2, 1.2, 3).rotateX(Math.PI / 2).rotateZ(Math.PI / 2).scale(1, 0.36, 1);
  for (const sx of [-1, 1]) {
    const cx = sx * PAL;
    add(texBox(96, 7, 20), lam(0xffffff, { map: rep(tex.arcade, 17) }), cx, 3.5, zF - 10);
    // étage noble en retrait : seule la face avant se voit (côtés dans les pavillons d'about, dessus sous le toit) ; un plan au lieu d'une
    // boîte évite de rastériser ses autres faces avec le matériau vitré, plus cher (T7, compense le relief des fenêtres)
    add(new THREE.PlaneGeometry(70, 12.6), glazed(tex.loggia, orm.loggia, 13), cx, 13.3, zF - 6);
    add(colored([[box(97, 1.9, 21.6, 0, 20.5, 0), 0xe6d6b0], [box(97.6, 0.5, 22.4, 0, 21.6, 0), 0xd2c098], [box(96, 0.35, 20.6, 0, 7.15, 0), 0xcdb98f], ]), vcFlat, cx, 0, zF - 10);
    add(new THREE.BoxGeometry(90, 4, 14), slate, cx, 23.6, zF - 11);
    for (const ex of [-41, 41]) {
      add(new THREE.BoxGeometry(14, 12.6, 20.4), glazed(tex.wall, orm.loggia, 3), cx + ex, 13.3, zF - 10);
      add(pedGeo, stone, cx + ex, 23.2, zF + 0.1);
      for (let k = -1.5; k <= 1.5; k++) cols.push(T(cx + ex + k * 3.6, 7.2, zF + 1.1));
    }
    for (let x = -30.25; x <= 30.25; x += 5.5) cols.push(T(cx + x, 7.2, zF - 1.0));
  }
  inst(colGeo, vcSmooth, cols);
  // Encadrements de fenêtres, frontons et archivoltes (T7) : un maillage pour les deux palais, montré seulement quand le joueur est à
  // moins de 45 m du plan de façade ; au-delà, la façade plate d'avant (le relief ne s'y lit plus). 1 draw call de près, 0 de loin.
  const frames = add(mergeGeometries([-1, 1].map(sx => colored(windowFrames()).translate(sx * PAL, 0, zF - 10)))!, vcFlat);
  frames.renderOrder = -1;   // dessinés avant la loggia vitrée : le test de profondeur lui épargne les pixels qu'ils couvrent
  lods.push((_px, py) => { frames.visible = py > OSM_REF.north.facadeY - 45; });
  // Relief : piles entre les arcades, modillons sous la corniche, lucarnes et cheminées sur le comble, balustres au faîte
  const piers: THREE.Matrix4[] = [], mods: THREE.Matrix4[] = [], dorm: THREE.Matrix4[] = [], chim: THREE.Matrix4[] = [];
  for (const sx of [-1, 1]) {
    const cx = sx * PAL;
    for (let i = 0; i <= 17; i++) piers.push(T(cx - 48 + i * (96 / 17), 0, zF + 0.18));
    for (let x = -48; x <= 48; x += 1.2) mods.push(T(cx + x, 19.35, zF + 0.95));
    for (let x = -36; x <= 36; x += 8) dorm.push(T(cx + x, 22.2, zF - 3.6));
    for (let x = -40; x <= 40; x += 16) chim.push(T(cx + x, 25.6, zF - 12));
  }
  inst(colored([[box(0.9, 6.9, 0.5, 0, 3.45, 0), 0xdccaa2], [box(1.15, 0.35, 0.62, 0, 5.2, 0), 0xe6d6b0], [box(1.1, 0.5, 0.6, 0, 0.25, 0), 0xc4b088]]), vcFlat, piers);
  inst(box(0.42, 0.34, 0.6), lam(0xdccaa2), mods);
  inst(colored([[box(1.9, 2.0, 1.6, 0, 1.0, 0), 0xe0d0aa], [box(1.1, 1.3, 0.1, 0, 1.0, 0.8), 0x2c3848], [box(2.2, 0.3, 1.9, 0, 2.1, 0), 0x596074]]), vcFlat, dorm);
  inst(colored([[box(2.6, 3.2, 1.2, 0, 1.6, 0), 0xcdbb96], [box(2.8, 0.25, 1.4, 0, 3.3, 0), 0xb9a680], [cyl(0.22, 0.25, 0.7, 6, -0.8, 3.75, 0), 0xa8563e], [cyl(0.22, 0.25, 0.7, 6, 0, 3.75, 0), 0xa8563e], [cyl(0.22, 0.25, 0.7, 6, 0.8, 3.75, 0), 0xa8563e]]), vcFlat, chim);
  const balTex = canvasTex(64, 64, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#e6d6b0'; g.fillRect(0, 0, w, 9); g.fillRect(0, h - 10, w, 10);
    for (let i = 0; i < 4; i++) { const x = i * 16 + 8; g.beginPath(); g.moveTo(x - 2.5, 9); g.quadraticCurveTo(x - 7, 30, x - 3, 44); g.lineTo(x - 2.5, 54); g.lineTo(x + 2.5, 54); g.lineTo(x + 3, 44); g.quadraticCurveTo(x + 7, 30, x + 2.5, 9); g.fill(); } });
  balTex.wrapS = THREE.RepeatWrapping; balTex.repeat.x = 60;
  const balMat = new THREE.MeshLambertMaterial({ map: balTex, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide });
  for (const sx of [-1, 1]) add(new THREE.PlaneGeometry(97, 1.25), balMat, sx * PAL, 22.45, zF + 1.05);
  // Rue au nord, bordée d'immeubles, fermée par un temple à colonnes dans la brume
  for (const sx of [-1, 1]) add(texBox(280, 24, 30).rotateY(Math.PI / 2), glazed(tex.street, orm.street, 44), sx * (RUE + 15), 12, zF - 20 - 140);
  add(new THREE.PlaneGeometry(RUE * 2, 300 + WORLD.halfH + zF).rotateX(-Math.PI / 2), lam(0x8d8882), 0, 0.02, (zF - 300 - WORLD.halfH) / 2);
  const mad = silhouette(512, 384, (g, w, h) => temple(g, w, h, 8, '#e3cfae', '#b79f84'), 46, 34); mad.position.set(0, 17, zF - 312); scene.add(mad);

  // --- Sud : quai, pont, fleuve, palais à colonnade sur l'autre rive ---
  const riverWaves = waves.clone(); riverWaves.repeat.set(60, 8); riverWaves.needsUpdate = true;
  const river = new THREE.MeshStandardMaterial({ color: 0x4f7886, metalness: 0.4, roughness: 0.12, normalMap: riverWaves, normalScale: new THREE.Vector2(0.5, 0.5) });
  const BANK = -OSM_REF.south.bankY, FAR = -OSM_REF.south.farBankY, BW = EDGE.bridgeHalf;   // berge, rive opposée, demi-largeur du pont
  add(new THREE.PlaneGeometry(1400, FAR - BANK + 14).rotateX(-Math.PI / 2), river, 0, -3.5, (BANK + FAR) / 2);
  const BL = FAR - WORLD.halfH + 4;
  add(colored([[box(BW * 2, 4, BL, 0, -1.9, 0), 0xd3c198], [box(0.8, 1.1, BL, BW - 0.4, 0.55, 0), 0xe0cea6], [box(0.8, 1.1, BL, -BW + 0.4, 0.55, 0), 0xe0cea6]]), vcFlat, 0, 0, WORLD.halfH + BL / 2);
  for (const sx of [-1, 1]) add(colored([[box(340, 5, BANK - WORLD.halfH + 1, 0, -2.5, 0), 0xc9b68e], [box(340, 1.1, 0.8, 0, 0.55, (BANK - WORLD.halfH) / 2), 0xe0cea6]]), vcFlat, sx * (BW + 170), 0, (BANK + WORLD.halfH) / 2);
  const asm = silhouette(768, 256, (g, w, h) => { g.fillStyle = '#c8b49a'; g.fillRect(0, h * 0.4, w, h * 0.6); g.save(); g.translate(w * 0.28, 0); temple(g, w * 0.44, h, 12, '#e2cfb0', '#b49d86'); g.restore(); }, 150, 50);
  asm.position.set(0, 22, FAR + 48); asm.rotation.y = Math.PI; scene.add(asm);

  // --- Ouest et est : chevaux cabrés sur piédestaux ; avenue qui monte vers un arc lointain ; tour métallique à contre-jour ---
  const horse = colored([[box(3.4, 5.4, 5.6, 0, 2.7, 0), 0xdccaa2], [box(3.8, 0.5, 6, 0, 5.6, 0), 0xcbb890],
    [ball(1, 0, 0, 0, 0.8, 0.9, 1.9).rotateX(-0.6).translate(0, 7.9, 0), 0xf0e6d2], [cyl(0.34, 0.5, 2, 7).rotateX(0.5).translate(0, 9.4, 1.7), 0xf0e6d2], [box(0.5, 0.6, 1.2).rotateX(0.5).translate(0, 10.4, 2.5), 0xf0e6d2],
    [cyl(0.16, 0.2, 2.2, 5, 0.4, 6.9, -1.2), 0xf0e6d2], [cyl(0.16, 0.2, 2.2, 5, -0.4, 6.9, -1.2), 0xf0e6d2], [cyl(0.16, 0.18, 1.8, 5).rotateX(1.1).translate(0.4, 8.4, 2.2), 0xf0e6d2], [cyl(0.38, 0.45, 2.1, 7, 1.3, 6.9, 0.6), 0xf0e6d2], [ball(0.33, 1.3, 8.2, 0.6), 0xf0e6d2]]);
  inst(horse, vcSmooth, OSM_HORSES.flatMap(([x, y]) => [T(x - 1.2, 0, -y, Math.PI / 2), T(-x + 1.2, 0, -y, -Math.PI / 2)]));
  add(new THREE.PlaneGeometry(600, EDGE.avenueHalf * 2).rotateX(-Math.PI / 2), lam(0x8d8882), -WORLD.halfW - 300, 0.02, 0);
  const arc = silhouette(128, 128, (g, w, h) => { g.fillStyle = '#d9c2a6'; g.fillRect(w * 0.1, h * 0.12, w * 0.8, h * 0.88); g.fillStyle = '#f1d3ac'; g.beginPath(); g.moveTo(w * 0.34, h); g.lineTo(w * 0.34, h * 0.55); g.arc(w / 2, h * 0.55, w * 0.16, Math.PI, 0); g.lineTo(w * 0.66, h); g.fill(); }, 15, 16);
  arc.position.set(-720, 12, 0); arc.rotation.y = Math.PI / 2; scene.add(arc);
  const tower = silhouette(256, 512, (g, w, h) => {
    g.fillStyle = 'rgba(96,92,86,0.88)';   // fer brun-gris voilé (revue D-5 : n'est plus rose)
    g.beginPath(); g.moveTo(w * 0.04, h); g.quadraticCurveTo(w * 0.4, h * 0.62, w * 0.47, h * 0.03); g.lineTo(w * 0.53, h * 0.03); g.quadraticCurveTo(w * 0.6, h * 0.62, w * 0.96, h);
    g.lineTo(w * 0.74, h); g.quadraticCurveTo(w * 0.5, h * 0.72, w * 0.26, h); g.closePath(); g.fill();
    g.fillRect(w * 0.2, h * 0.8, w * 0.6, h * 0.022); g.fillRect(w * 0.33, h * 0.62, w * 0.34, h * 0.018); g.fillRect(w * 0.44, h * 0.2, w * 0.12, h * 0.014); g.fillRect(w * 0.492, 0, w * 0.016, h * 0.04);
    g.globalCompositeOperation = 'destination-out'; g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 1.5;
    for (let y = h * 0.1; y < h; y += 9) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y + 9); g.moveTo(0, y + 9); g.lineTo(w, y); g.stroke(); }
  }, 62, 116);
  tower.position.set(-610, 54, 230); tower.lookAt(0, 54, 0); scene.add(tower);

  // --- Grilles du jardin, à l'est et à l'ouest ---
  const fence = canvasTex(64, 128, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#1f2a26'; for (let i = 0; i < 4; i++) g.fillRect(i * 16 + 6, 10, 3, h); g.fillRect(0, 22, w, 4); g.fillRect(0, h - 12, w, 5); g.fillStyle = '#d2a93f'; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(i * 16 + 3, 12); g.lineTo(i * 16 + 7.5, 0); g.lineTo(i * 16 + 12, 12); g.fill(); } });
  fence.wrapS = THREE.RepeatWrapping; fence.repeat.x = 70;
  const fenceMat = new THREE.MeshBasicMaterial({ map: fence, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide });
  const sideL = WORLD.halfH - EDGE.gateHalf, sideZ = (WORLD.halfH + EDGE.gateHalf) / 2;
  fence.repeat.x = Math.round(sideL / 1.06);
  for (const sz of [-1, 1]) add(new THREE.PlaneGeometry(sideL, 3.4), fenceMat, -WORLD.halfW - 0.5, 1.7, sz * sideZ, Math.PI / 2);
  // mur de soutènement des Tuileries : coulures grises sous le chaperon, pied verdi (T16 D-5)
  add(setSoot(colored([-1, 1].flatMap((sz): [THREE.BufferGeometry, number][] => [[box(1.6, 4.4, sideL, 0.8, 2.2, sz * sideZ), 0xd6c59e], [box(1.9, 0.35, sideL, 0.8, 4.5, sz * sideZ), 0xc4b088], [box(0.5, 1.0, sideL, 0.6, 5.15, sz * sideZ), 0xe0cea6], [box(2.4, 5.8, 2.4, 0.9, 2.9, sz * (EDGE.gateHalf + 1.2)), 0xdccaa2]])), 0.3, 2), grimeMaterial({ vertexColors: true, flatShading: true }, [4.32], 0.5, 'mur'), WORLD.halfW + 0.3, 0, 0).name = 'd5-mur';

  // --- Arbres en alignements, nus en décembre (T16 D-5) : bois instancié (tronc, charpentières, branches) + ramilles sur cartes
  // croisées à alpha testé ; hauteurs inégales (jeunes remplaçants), écorces variées. Deux draw calls, comme les couronnes d'avant.
  const r = rng(42), trees: THREE.Matrix4[] = [], bark: number[] = [];
  const outside = (x: number, y: number) => Math.max(Math.abs(x) - WORLD.halfW, Math.abs(y) - WORLD.halfH);
  const real = OSM_TREES.filter(([x, y]) => outside(x, y) > 1.5 && -y < BANK - 2 && !(y > -zF - 2 && Math.abs(x) < WORLD.halfW + 4)).sort((p, q) => outside(p[0], p[1]) - outside(q[0], q[1])).slice(0, 380);
  for (const [x, y] of real) { const young = r() < 0.15, sc = young ? 0.55 + r() * 0.15 : 0.8 + r() * 0.5;
    trees.push(new THREE.Matrix4().compose(new THREE.Vector3(x, 0, -y), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), r() * 6.3), new THREE.Vector3(sc * (0.9 + r() * 0.2), sc, sc * (0.9 + r() * 0.2))));
    bark.push(0.82 + r() * 0.3); }
  // Bois en deux niveaux de détail (≤ 50 m : charpentières coudées ; au-delà : 3 charpentières droites), réaffectés quand le joueur
  // s'est déplacé de plus de 4 m, comme les réverbères. Revue de coût de D-5 : 52k → ~12k triangles pour les 380 arbres.
  { const woodMat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    const wn = new THREE.InstancedMesh(bareTreeWood(), woodMat, trees.length), wf = new THREE.InstancedMesh(bareTreeWood(true), woodMat, trees.length);
    wn.frustumCulled = wf.frustumCulled = false; wn.name = 'd5-bois'; wf.name = 'd5-boisloin'; scene.add(wn, wf);
    const txy = trees.map(m => [m.elements[12], -m.elements[14]]), at = { x: 1e9, y: 1e9 }, bc = new THREE.Color();
    const f = (px: number, py: number) => { if (Math.hypot(px - at.x, py - at.y) < 4) return; at.x = px; at.y = py; let n = 0, k = 0;
      trees.forEach((m, i) => { bc.setScalar(bark[i]); if (Math.hypot(txy[i][0] - px, txy[i][1] - py) < 50) { wn.setMatrixAt(n, m); wn.setColorAt(n++, bc); } else { wf.setMatrixAt(k, m); wf.setColorAt(k++, bc); } });
      wn.count = n; wf.count = k; for (const w of [wn, wf]) { w.instanceMatrix.needsUpdate = true; if (w.instanceColor) w.instanceColor.needsUpdate = true; } };
    // T34 : couleur par instance créée d'emblée sur les deux niveaux (sinon le premier arbre proche crée un tampon et change de programme en plein jeu)
    wn.setColorAt(0, bc); wf.setColorAt(0, bc);
    f(0, 0); lods.push(f); }
  // Ramilles sur les 170 arbres les plus proches de la place seulement (les arbres sont triés par distance au bord) : derrière
  // les premiers rangs, les cartes à alpha s'empilaient pour rien et leur remplissage coûtait cher (mesure de D-5).
  inst(twigCards(), twigMaterial(twigTexture()), trees.slice(0, 170)).name = 'd5-ramilles';

  // --- Feuilles mortes et herbes folles en relief (T16 D-5) : de près, la texture de sol (11 cm par texel) ne montre qu'une tache ;
  // des feuilles à plat dans les mêmes congères que celles peintes au sol, et des touffes d'herbe (revue : les herbes ne se
  // voyaient pas) aux mêmes endroits que celles peintes au pied des murs, balustrades, guérites et bassins. Un seul maillage
  // instancié : la géométrie porte un quad à plat (feuille) et deux quads croisés debout (touffe) ; une feuille écrase les quads
  // debout (échelle verticale ~0), une touffe enterre le quad à plat (posé à -0,5 dans le repère de l'objet).
  { const rl = rng(61), lm: THREE.Matrix4[] = [], lc: number[] = [], q = new THREE.Quaternion(), e = new THREE.Euler(), sv = new THREE.Vector3(), sc = new THREE.Vector3();
    for (const [x0, y0, x1, y1, wd, n] of gt.drifts) { const L = Math.hypot(x1 - x0, y1 - y0) || 1, ux = (x1 - x0) / L, uy = (y1 - y0) / L;
      for (let i = 0; i < n / 4; i++) { const t = rl(), o = (rl() + rl() + rl() - 1.5) * wd * 0.6, x = x0 + ux * L * t - uy * o, y = y0 + uy * L * t + ux * o, k = 0.12 + rl() * 0.08;
        e.set((rl() - 0.5) * 0.5, rl() * 6.3, (rl() - 0.5) * 0.3, 'YXZ');
        lm.push(new THREE.Matrix4().compose(sv.set(x, groundAt(x, y) + 0.012 + rl() * 0.015, -y), q.setFromEuler(e), sc.set(k, 0.001, k))); lc.push(0.75 + rl() * 0.5); } }
    for (const [x, y] of gt.tufts) { const w = 0.22 + rl() * 0.22, h = 0.14 + rl() * 0.24;
      lm.push(new THREE.Matrix4().compose(sv.set(x, groundAt(x, y), -y), q.setFromEuler(e.set(0, rl() * 6.3, 0)), sc.set(w, h, w))); lc.push(0.8 + rl() * 0.4); }
    const quad = (rot: (g: THREE.PlaneGeometry) => THREE.BufferGeometry, u0: number) => { const p = new THREE.PlaneGeometry(1, 1), uv = p.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setX(i, u0 + uv.getX(i) * 0.5); return rot(p); };
    const lgeo = mergeGeometries([quad(p => p.rotateX(-Math.PI / 2).translate(0, -0.5, 0), 0), quad(p => p.translate(0, 0.5, 0), 0.5), quad(p => p.translate(0, 0.5, 0).rotateY(Math.PI / 2), 0.5)])!;
    // Seules celles à moins de 16 m du joueur sont dessinées (réaffectées quand il s'est déplacé de plus de 4 m) : de loin, la
    // congère peinte au sol suffit (revue de coût : 26 → 16 m).
    const leafMesh = new THREE.InstancedMesh(lgeo, new THREE.MeshLambertMaterial({ map: leafTexture(), alphaTest: 0.5, side: THREE.DoubleSide }), lm.length);
    leafMesh.frustumCulled = false; leafMesh.name = 'd5-feuilles'; scene.add(leafMesh);
    const lxy = lm.map(m => [m.elements[12], -m.elements[14]]), at = { x: 1e9, y: 1e9 }, lcol = new THREE.Color();
    const f = (px: number, py: number) => { if (Math.hypot(px - at.x, py - at.y) < 4) return; at.x = px; at.y = py; let n = 0;
      for (let i = 0; i < lm.length; i++) if (Math.abs(lxy[i][0] - px) < 16 && Math.abs(lxy[i][1] - py) < 16) { leafMesh.setMatrixAt(n, lm[i]); leafMesh.setColorAt(n++, lcol.setScalar(lc[i])); }
      leafMesh.count = n; leafMesh.instanceMatrix.needsUpdate = true; if (leafMesh.instanceColor) leafMesh.instanceColor.needsUpdate = true; };
    leafMesh.setColorAt(0, lcol);   // T34 : idem, avant la première ramille proche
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

  // --- Lointains (T16 D-5) : grande roue de Noël des Tuileries (14 nov. 2026 – 3 janv. 2027) et grues à tour ---
  // ROUE_NOEL à false pour la retirer après la saison. Brume du lointain peinte dans l'atlas (le matériau n'a pas de brouillard).
  const ROUE_NOEL = true;
  const sky: [number, number, number, number, number, boolean][] = [[330, 60, 60, 60, 1, false], [-150, -300, 64, 64, 1, true]];
  if (ROUE_NOEL) sky.push([250, -120, 74, 74, 0, false]);
  // Horizon de la ville (revue de D-5 : plus de vide gris au bord de la carte) : anneau de 560 m de rayon, sur le bord du disque
  // du sol lointain ; mêmes atlas et draw call que la roue et les grues. Couleurs déjà voilées, sans brouillard.
  const skyline = new THREE.Mesh(mergeGeometries([skylineGeo(sky), cityRing(560, 75)])!, new THREE.MeshBasicMaterial({ map: skylineTexture(HAZE), transparent: true, alphaTest: 0.05, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  skyline.renderOrder = -2; skyline.matrixAutoUpdate = false; scene.add(skyline);   // avant les silhouettes des monuments (-1), qui passent devant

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
    setShadows(on) { renderer.shadowMap.autoUpdate = on; renderer.shadowMap.needsUpdate = on; sun.shadow.intensity = on ? 1 : 0; },
    props,
    // Renverse un potelet ou un feu dans la direction du choc (dx, dy)
    // Une barrière (objet long) bascule par-dessus son pied, de travers au choc : direction ramenée sur sa normale.
    knockProp(i, dx, dy, now) { const q = props[i]; if (q.down) return;
      if (q.l > 0) { const nx = -Math.sin(q.h), ny = Math.cos(q.h), sd = dx * nx + dy * ny >= 0 ? 1 : -1; dx = nx * sd; dy = ny * sd; }
      const d = Math.hypot(dx, dy) || 1; q.down = true; q.dx = dx / d; q.dy = dy / d; q.t0 = now; falling.push(i); },
    update(t, px, py) {
      arms.update();
      // L'ombre dynamique ne couvre que les environs du joueur ; elle est recalée sur la grille de texels pour ne pas scintiller
      const texel = 48 / 1024, cx = Math.round(px / texel) * texel, cz = Math.round(-py / texel) * texel;
      sun.target.position.set(cx, 0, cz); off.copy(sunDir).multiplyScalar(80); sun.position.set(cx + off.x, off.y, cz + off.z); sun.target.updateMatrixWorld();
      for (let k = falling.length - 1; k >= 0; k--) {
        const i = falling[k], q = props[i], a = Math.min(1, (t * 1000 - q.t0) / 380), ang = (1 - (1 - a) * (1 - a)) * 1.5;
        fAxis.set(-q.dy, 0, -q.dx).normalize(); fq.setFromAxisAngle(fAxis, ang); fq2.setFromAxisAngle(fUp, q.h); fq.multiply(fq2);
        fPos.set(q.x + q.dx * a * 0.5, gy[i] + 0.06 * a, -(q.y + q.dy * a * 0.5)); dm.compose(fPos, fq, fOne);
        const im = meshes[q.kind]; im.setMatrixAt(slot[i], dm); im.instanceMatrix.needsUpdate = true;
        if (a >= 1) falling.splice(k, 1);
      }
      fl.update(t); waves.offset.set(t * 0.05, t * 0.035); riverWaves.offset.set(t * 0.02, t * 0.05); fall.offset.y = (t * 0.9) % 1;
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

let _blob: THREE.CanvasTexture | null = null;
export function blobTex(): THREE.CanvasTexture {
  return _blob ??= canvasTex(64, 64, g => { const gr = g.createRadialGradient(32, 32, 4, 32, 32, 32); gr.addColorStop(0, 'rgba(25,15,40,0.8)'); gr.addColorStop(1, 'rgba(25,15,40,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); });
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
