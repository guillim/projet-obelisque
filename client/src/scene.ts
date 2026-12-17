// Décor de la place : tout est généré par code (géométrie et textures), aucun fichier externe.
// Artifices de fluidité : ombres du décor peintes dans le sol, une seule petite ombre dynamique qui suit le joueur,
// texture de détail répétée pour la netteté de près, objets répétés instanciés, lointains en silhouettes plates.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BALUSTRADES, BENCHES, BLOCKS, BUS, CLOSURES, CLOSURE_BOXES, EDGE, EDGE_LAMPS, ISLETS, KIOSKS, SCENERY_LAMPS, LANES, laneSamples, makeProps, PLAZA, START_LINE, STATICS, VAN, WORLD, type Prop } from '@shared/world';
import { OSM_HORSES, OSM_ISLAND, OSM_REF, OSM_TREES } from '@shared/map-data';
import { setCarFocus } from './cars';

const HAZE = 0xf1d3ac;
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
  const r = rng(seed);
  for (let i = 0; i < n; i++) { g.fillStyle = r() > 0.5 ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a * 1.2})`; g.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 3); }
}
function roundRect(g: G, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}

// ---------- Textures ----------

// Trottoirs du pourtour (x0, x1, y0, y1), ouverts devant la rue Royale, le pont, la grille des Tuileries et l'avenue
const WALKS: [number, number, number, number][] = [
  [-WORLD.halfW, -EDGE.royaleHalf, EDGE.north, WORLD.halfH], [EDGE.royaleHalf, WORLD.halfW, EDGE.north, WORLD.halfH],
  [-WORLD.halfW, -EDGE.bridgeHalf, -WORLD.halfH, EDGE.south], [EDGE.bridgeHalf, WORLD.halfW, -WORLD.halfH, EDGE.south],
  [EDGE.east, WORLD.halfW, EDGE.gateHalf, WORLD.halfH], [EDGE.east, WORLD.halfW, -WORLD.halfH, -EDGE.gateHalf],
  [-WORLD.halfW, EDGE.west, EDGE.avenueHalf, WORLD.halfH], [-WORLD.halfW, EDGE.west, -WORLD.halfH, -EDGE.avenueHalf],
];
function groundTexture(maxSize: number): THREE.CanvasTexture {
  // La place est plus longue (nord-sud) que large : le grand côté de la texture suit l'axe y.
  const H = Math.min(3072, maxSize), W = Math.round(H * WORLD.halfW / WORLD.halfH / 4) * 4;
  return canvasTex(W, H, g => {
    const s = W / (WORLD.halfW * 2);
    const X = (x: number) => (x + WORLD.halfW) * s, Y = (y: number) => (WORLD.halfH - y) * s;
    const poly = (pts: readonly [number, number][]) => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y))); g.closePath(); };
    const lane = (i: number, d = 0) => { const pts = laneSamples(LANES[i], 1, d); g.beginPath(); pts.forEach(([x, y], k) => k ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y))); g.closePath(); };
    g.fillStyle = '#928d88'; g.fillRect(0, 0, W, H);                                              // chaussée pavée partout
    g.save(); g.beginPath(); for (const [x0, x1, y0, y1] of WALKS) g.rect(X(x0), Y(y1), (x1 - x0) * s, (y1 - y0) * s);
    g.fillStyle = '#d9c8a4'; g.fill(); g.lineWidth = 0.5 * s; g.strokeStyle = '#b9ab8c'; g.stroke(); g.restore();
    // Esplanade piétonne de l'est (2024) : dalles de granit clair, sans aucun marquage routier. Les joints des dalles ne sont plus
    // peints ici (ils se battaient avec ceux de la tuile de détail, qui seule dessine les dalles) : restent les bandes sombres.
    g.fillStyle = '#ccc6b7'; poly(PLAZA); g.fill(); g.save(); g.clip();
    g.fillStyle = 'rgba(120,112,100,0.16)'; for (let y = -140; y <= 128; y += 16) g.fillRect(0, Y(y + 0.6), W, 1.2 * s);   // bandes de granit sombre
    g.strokeStyle = 'rgba(70,60,50,0.18)'; g.lineWidth = 2.4 * s; poly(PLAZA); g.stroke();                                   // salissure le long des bordures
    g.restore();
    g.lineWidth = 0.6 * s; g.strokeStyle = '#b5ab96'; poly(PLAZA); g.stroke();
    // Usure : bandes plus sombres là où passent les roues ; files en pointillés, de part et d'autre de chaque voie automatique
    g.lineWidth = 2.2 * s; g.strokeStyle = 'rgba(30,28,34,0.10)';
    for (let i = 0; i < LANES.length; i++) for (const d of [-0.8, 0.8]) { lane(i, d); g.stroke(); }
    g.setLineDash([3 * s, 5 * s]); g.lineWidth = 0.22 * s; g.strokeStyle = 'rgba(245,240,225,0.7)';
    for (let i = 0; i < LANES.length; i++) for (const d of [-2.75, 2.75]) { lane(i, d); g.stroke(); }
    g.setLineDash([]);
    // Passages piétons : axe ouest (vers les Champs-Élysées) en travers de la chaussée ouest (files x ≈ −24,5 à −45) et de la
    // voie du pourtour ouest (x ≈ −99), accès de la rue Royale et du pont
    g.fillStyle = 'rgba(245,240,225,0.8)';
    for (const [cx, hw] of [[-35, 15], [-99, 7]]) for (let i = -hw; i <= hw; i += 1.6) g.fillRect(X(cx + i) - 0.35 * s, Y(0) - 2.5 * s, 0.7 * s, 5 * s);
    for (const sy of [-1, 1]) for (let i = -11; i <= 11; i++) g.fillRect(X(i * 1.6) - 0.35 * s, Y(sy * 121) - 2.5 * s, 0.7 * s, 5 * s);
    // Fermetures (T18) : ligne d'arrêt blanche devant chaque obstacle, zone zébrée jaune devant le chantier de la rue Royale
    g.fillStyle = 'rgba(245,240,225,0.85)';
    g.fillRect(X(-EDGE.royaleHalf), Y(CLOSURES.north.from) - 0.4 * s, EDGE.royaleHalf * 2 * s, 0.4 * s);
    g.fillRect(X(-EDGE.bridgeHalf), Y(CLOSURES.south.from), EDGE.bridgeHalf * 2 * s, 0.4 * s);
    g.fillRect(X(CLOSURES.east.from) - 0.4 * s, Y(EDGE.gateHalf), 0.4 * s, EDGE.gateHalf * 2 * s);
    g.fillRect(X(CLOSURES.west.from), Y(EDGE.avenueHalf), 0.4 * s, EDGE.avenueHalf * 2 * s);
    // Zébra jaune devant la ligne d'arrêt du chantier (côté place, donc visible de la caméra de conduite) : hachures à 45° sur 6 m
    g.save(); g.beginPath(); g.rect(X(-EDGE.royaleHalf + 0.3), Y(CLOSURES.north.from - 0.6), (EDGE.royaleHalf * 2 - 0.6) * s, 6 * s); g.clip();
    g.fillStyle = 'rgba(232,180,40,0.6)';
    for (let x = -EDGE.royaleHalf - 6; x < EDGE.royaleHalf + 1; x += 1.6) { g.beginPath(); g.moveTo(X(x), Y(CLOSURES.north.from - 0.6)); g.lineTo(X(x + 0.5), Y(CLOSURES.north.from - 0.6)); g.lineTo(X(x + 6.5), Y(CLOSURES.north.from - 6.6)); g.lineTo(X(x + 6), Y(CLOSURES.north.from - 6.6)); g.fill(); }
    g.restore();
    // Refuges et terre-pleins secondaires (contours réels), même dallage que les trottoirs
    for (const b of ISLETS) {
      g.fillStyle = '#d9c8a4'; poly(b); g.fill();
      g.lineWidth = 0.5 * s; g.strokeStyle = '#b9ab8c'; poly(b); g.stroke();
    }
    // Anciens fossés : huit aires dallées aux angles (contours réels)
    for (const b of BLOCKS) {
      g.fillStyle = '#dfcea9'; poly(b); g.fill();
      g.lineWidth = 0.7 * s; g.strokeStyle = '#b39d74'; poly(b); g.stroke();
    }
    // Terre-plein central dallé (contour réel)
    g.fillStyle = '#e4d3ae'; poly(OSM_ISLAND); g.fill();
    g.save(); g.clip();
    g.strokeStyle = 'rgba(150,120,80,0.5)'; g.lineWidth = 0.6 * s;                                // motif autour de l'obélisque
    g.beginPath(); g.arc(X(0), Y(0), 9 * s, 0, 7); g.stroke(); g.beginPath(); g.arc(X(0), Y(0), 13.5 * s, 0, 7); g.stroke();
    g.restore();
    g.lineWidth = 0.9 * s; g.strokeStyle = '#b39d74'; poly(OSM_ISLAND); g.stroke();
    // Ligne de départ à damier
    const n = 14, cw = (START_LINE.x1 - START_LINE.x0) / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) {
      g.fillStyle = (i + j) % 2 ? '#f6f1e6' : '#2a2233';
      g.fillRect(X(START_LINE.x0 + i * cw), Y(1.6 - j * 1.6), cw * s + 1, 1.6 * s + 1);
    }
    speckle(g, W, H, 16000, 0.03, 7);
    // Taches de salissure et d'humidité, larges et douces, sur toutes les surfaces
    { const r = rng(19); for (let i = 0; i < 420; i++) { const x = r() * W, y = r() * H, rad = (6 + r() * 40) * s, gr = g.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, r() > 0.35 ? 'rgba(70,60,52,0.10)' : 'rgba(255,250,235,0.08)'); gr.addColorStop(1, 'rgba(70,60,52,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); } }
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
      else if (sh.tag === 'kiosk') { quad(sh.x, sh.y, 1.3, 3.4, 1); blob(sh.x, sh.y, 1.7); }
      else if (sh.kind === 'box' && (sh.tag === 'bus' || sh.tag === 'van')) { c.fillRect(X(sh.x - sh.hw), Y(sh.y + sh.hh), sh.hw * 2 * s, sh.hh * 2 * s); quad(sh.x, sh.y, sh.hh, sh.tag === 'bus' ? 3.3 : 2.3, sh.hh); }
    }
    g.globalAlpha = 0.36; g.imageSmoothingEnabled = true; g.drawImage(sc, 0, 0, W, H); g.globalAlpha = 1;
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
    // Lumière rasante : chaud côté soleil, froid à l'opposé
    const grad = g.createLinearGradient(0, H, W, 0);
    grad.addColorStop(0, 'rgba(255,190,110,0.20)'); grad.addColorStop(1, 'rgba(110,105,170,0.12)');
    g.fillStyle = grad; g.fillRect(0, 0, W, H);
  });
}

// Pavés en éventail (« queue de paon »), le calepinage des chaussées parisiennes : rangs d'éventails décalés d'un demi-pas,
// chaque rang recouvrant le précédent, pavés d'environ 12 cm posés en arcs concentriques. Tuile de 2,1 m (2 éventails par
// rang), répétable ; `each` reçoit chaque pavé (centre de l'éventail, rayons intérieur/extérieur, angles) dans les pixels de la tuile.
function fanSetts(w: number, seed: number, each: (cx: number, cy: number, r0: number, r1: number, a0: number, a1: number, rnd: number, jitter: number) => void): void {
  const W = w / 2, HF = w / 4, S = w / 18.3, R = W * 0.63, r = rng(seed);
  for (let j = -1; j <= 5; j++) for (let i = -1; i <= 3; i++) {
    const cx = i * W + (j % 2 ? W / 2 : 0), cy = j * HF, rings = Math.ceil(R / S);
    each(cx, cy, 0, S * 0.55, 0, Math.PI * 2, r(), r());
    for (let k = 1; k <= rings; k++) {
      const r0 = k * S - S * 0.45, r1 = k * S + S * 0.5, n = Math.max(6, Math.round(Math.PI * (r0 + r1) / S)), a = r() * 0.4;
      for (let m = 0; m < n; m++) { const j0 = (r() - 0.5) * 0.25, j1 = (r() - 0.5) * 0.25; each(cx, cy, r0, r1, a + (m + j0) * Math.PI * 2 / n, a + (m + 1 + j1) * Math.PI * 2 / n, r(), r()); }
    }
  }
}
function sector(g: G, cx: number, cy: number, r0: number, r1: number, a0: number, a1: number, gap: number): void {
  const da = r0 > 0 ? gap / r0 : 0; r0 = Math.max(0, r0 + gap / 2); r1 -= gap / 2;
  g.beginPath(); g.arc(cx, cy, r1, a0 + da * 0.7, a1 - da * 0.7); if (r0 > 0) g.arc(cx, cy, r0, a1 - da, a0 + da, true); else g.lineTo(cx, cy); g.closePath();
}
// Moyenne proche de 50 % de gris (multiplié par 2 dans le shader, donc neutre de loin) ; tons très variés d'un pavé à l'autre,
// quelques pavés plus sombres ou plus chauds, joints d'environ 1 cm.
function settTexture(): THREE.CanvasTexture {
  const t = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#3c3c3e'; g.fillRect(0, 0, w, h);
    fanSetts(w, 3, (cx, cy, r0, r1, a0, a1, rnd, jit) => {
      const v = 122 + Math.floor(rnd * 22) - (jit > 0.92 ? 16 : 0), warm = jit < 0.2 ? 5 : 0, cool = jit > 0.75 && jit <= 0.92 ? 4 : 0;   // tons proches : les arcs restent lisibles
      g.fillStyle = `rgb(${v + warm},${v + warm / 2},${v - warm + cool})`; sector(g, cx, cy, r0, r1, a0, a1, 3.5); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.10)'; sector(g, cx, cy, r1 - (r1 - r0) * 0.4, r1, a0, a1, 4.5); g.fill();                 // face vers l'extérieur plus claire
      g.fillStyle = 'rgba(0,0,0,0.10)'; sector(g, cx, cy, r0, r0 + (r1 - r0) * 0.3, a0, a1, 4.5); g.fill();                          // face vers le centre plus sombre
    });
    speckle(g, w, h, 3000, 0.05, 11);
  }, false);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}

// Dalles de granit de l'esplanade et des trottoirs : tuile échantillonnée à l'échelle 1/2 (4,24 m), 4 × 6 dalles à joints
// décalés, soit des dalles d'environ 1,06 × 0,71 m ; tons visiblement différents d'une dalle à l'autre (± 8 %), veines, chanfrein.
function slabTexture(): THREE.CanvasTexture {
  const t = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#5e5c5a'; g.fillRect(0, 0, w, h);
    const r = rng(17), rows = 6, ch = h / rows, cols = 4, cw = w / cols;
    for (let j = 0; j < rows; j++) for (let i = -1; i <= cols; i++) {
      const x = i * cw + (j % 2) * cw / 2, y = j * ch, v = 112 + Math.floor(r() * 30), tint = r();
      g.fillStyle = `rgb(${v + (tint > 0.65 ? 7 : 0)},${v + (tint > 0.65 ? 3 : 0)},${v - (tint < 0.3 ? 6 : 0) + (tint > 0.9 ? 4 : 0)})`; g.fillRect(x + 2, y + 2, cw - 4, ch - 4);
      g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(x + 2, y + 2, cw - 4, 2); g.fillRect(x + 2, y + 2, 2, ch - 4);         // chanfrein éclairé
      g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(x + 2, y + ch - 4, cw - 4, 2); g.fillRect(x + cw - 4, y + 2, 2, ch - 4);
      for (let k = 0; k < 5; k++) { const bx = x + 6 + r() * (cw - 12), by = y + 6 + r() * (ch - 12);                               // veines et éclats
        g.strokeStyle = r() > 0.5 ? 'rgba(255,255,255,0.09)' : 'rgba(0,0,0,0.10)'; g.lineWidth = 1 + r() * 1.5;
        g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + (r() - 0.5) * 50, by + (r() - 0.5) * 20); g.stroke(); }
    }
    speckle(g, w, h, 9000, 0.045, 13);
  }, false);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}

// Carte de normales dérivée d'une image de hauteurs peinte (gris = hauteur). Petites tuiles répétées : le relief des joints de près.
function heightToNormal(size: number, strength: number, draw: (g: G, w: number, h: number) => void): THREE.CanvasTexture {
  const hc = document.createElement('canvas'); hc.width = hc.height = size;
  const hg = hc.getContext('2d')!; draw(hg, size, size);
  const hd = hg.getImageData(0, 0, size, size).data, H = (x: number, y: number) => hd[(((y + size) % size) * size + ((x + size) % size)) * 4];
  const t = canvasTex(size, size, g => {
    const img = g.createImageData(size, size);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const dx = (H(x + 1, y) - H(x - 1, y)) * strength, dy = (H(x, y + 1) - H(x, y - 1)) * strength, l = Math.hypot(dx, dy, 1), i = (y * size + x) * 4;
      img.data[i] = 128 - dx / l * 127; img.data[i + 1] = 128 + dy / l * 127; img.data[i + 2] = 128 + 127 / l; img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
  }, false);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
function settNormals(): THREE.CanvasTexture {
  return heightToNormal(256, 0.009, (g, w, h) => {
    g.fillStyle = '#404040'; g.fillRect(0, 0, w, h);
    fanSetts(w, 3, (cx, cy, r0, r1, a0, a1, rnd) => {                                                        // même calepinage que la couleur
      const v = 196 + Math.floor(rnd * 30);
      g.fillStyle = '#9a9a9a'; sector(g, cx, cy, r0, r1, a0, a1, 1.5); g.fill();                              // flanc
      g.fillStyle = `rgb(${v},${v},${v})`; sector(g, cx, cy, r0 + (r1 - r0) * 0.22, r1 - (r1 - r0) * 0.22, a0, a1, 4.5); g.fill();   // dessus bombé
    });
  });
}
function slabNormals(): THREE.CanvasTexture {
  return heightToNormal(256, 0.007, (g, w, h) => {
    g.fillStyle = '#f0f0f0'; g.fillRect(0, 0, w, h);
    const rows = 6, ch = h / rows, cols = 4, cw = w / cols, r = rng(23);
    for (let j = 0; j < rows; j++) for (let i = -1; i <= cols; i++) {
      const x = i * cw + (j % 2) * cw / 2, y = j * ch, v = 236 + Math.floor(r() * 10);                        // dalles à hauteurs légèrement inégales
      g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x + 1, y + 1, cw - 2, ch - 2);
      g.fillStyle = '#b4b4b4'; g.fillRect(x, y, cw, 1); g.fillRect(x, y, 1, ch);                                // joints creux
    }
  });
}

// Nature du sol pour le shader : rouge = dallage piéton (dalles) contre chaussée (pavés) ; vert = taches d'usure et d'humidité ;
// bleu = variation lente de ton (0,5 au neutre), qui casse la répétition des tuiles de détail à l'échelle de 5 à 40 m.
function maskTexture(): THREE.CanvasTexture {
  const H = 1024, W = Math.round(H * WORLD.halfW / WORLD.halfH / 4) * 4;
  const t = canvasTex(W, H, g => {
    const s = W / (WORLD.halfW * 2), X = (x: number) => (x + WORLD.halfW) * s, Y = (y: number) => (WORLD.halfH - y) * s;
    const poly = (pts: readonly [number, number][]) => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y))); g.closePath(); g.fill(); };
    const r = rng(31);
    g.fillStyle = '#000080'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 260; i++) { const x = r() * W, y = r() * H, rad = 12 + r() * 110, gr = g.createRadialGradient(x, y, 0, x, y, rad), up = r() > 0.5;   // bleu : taches claires et sombres
      gr.addColorStop(0, up ? `rgba(0,0,220,${0.25 + r() * 0.5})` : `rgba(0,0,40,${0.25 + r() * 0.5})`); gr.addColorStop(1, up ? 'rgba(0,0,220,0)' : 'rgba(0,0,40,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
    for (let i = 0; i < 70; i++) { const x = r() * W, y = r() * H, a = r() * 6.3, L = 40 + r() * 160; g.strokeStyle = r() > 0.5 ? 'rgba(0,0,200,0.18)' : 'rgba(0,0,60,0.18)'; g.lineWidth = 3 + r() * 12;   // traînées
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L); g.stroke(); }
    g.globalCompositeOperation = 'lighter';                                                                  // rouge et vert ajoutés sans toucher au bleu
    g.fillStyle = '#ff0000';
    for (const [x0, x1, y0, y1] of WALKS) g.fillRect(X(x0), Y(y1), (x1 - x0) * s, (y1 - y0) * s);
    for (const b of [PLAZA, ...ISLETS, ...BLOCKS, OSM_ISLAND]) poly(b);
    for (let i = 0; i < 90; i++) { const x = r() * W, y = r() * H, rad = 15 + r() * 60, gr = g.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, `rgba(0,255,0,${0.08 + r() * 0.22})`); gr.addColorStop(1, 'rgba(0,255,0,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
  }, false);
  t.anisotropy = 2; return t;
}

// Pelouse : herbe en touffes, deux verts, répétée.
function grassTexture(): THREE.CanvasTexture {
  const t = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#6f8f47'; g.fillRect(0, 0, w, h);
    const r = rng(29);
    for (let i = 0; i < 2600; i++) { const x = r() * w, y = r() * h, v = r(); g.strokeStyle = v > 0.6 ? 'rgba(170,196,96,0.55)' : v > 0.3 ? 'rgba(78,108,46,0.6)' : 'rgba(120,150,70,0.5)'; g.lineWidth = 1 + r();
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 5, y - 3 - r() * 6); g.stroke(); }
    for (let i = 0; i < 40; i++) { const x = r() * w, y = r() * h, rad = 10 + r() * 30, gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(150,140,70,0.22)'); gr.addColorStop(1, 'rgba(150,140,70,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}

// Eau du bassin : fond clair près de la margelle, profond au centre, teinte sourde ; quelques caustiques très douces.
function waterTexture(): THREE.CanvasTexture {
  return canvasTex(256, 256, (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w / 2); gr.addColorStop(0, '#3c6672'); gr.addColorStop(0.55, '#55808a'); gr.addColorStop(0.9, '#86a9a8'); gr.addColorStop(1, '#a5bfb8');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    const r = rng(37);
    for (let i = 0; i < 36; i++) { const x = r() * w, y = r() * h, rad = 12 + r() * 30, c = g.createRadialGradient(x, y, 0, x, y, rad); c.addColorStop(0, 'rgba(225,240,240,0.06)'); c.addColorStop(1, 'rgba(225,240,240,0)'); g.fillStyle = c; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
  });
}

function skyTexture(): THREE.CanvasTexture {
  return canvasTex(1024, 512, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#2f63b3'); gr.addColorStop(0.28, '#5d8fd0'); gr.addColorStop(0.42, '#a9c2de'); gr.addColorStop(0.475, '#f0d2b0'); gr.addColorStop(0.5, '#f7c98e'); gr.addColorStop(0.54, '#f1d3ac'); gr.addColorStop(1, '#f1d3ac');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    // Soleil bas à l'ouest-sud-ouest (aligné sur les ombres)
    const su = 0.064 * w, sv = h * (0.5 - 23 / 180);
    for (const dx of [0, w]) {
      const glow = g.createRadialGradient(su + dx, sv, 0, su + dx, sv, 300);
      glow.addColorStop(0, 'rgba(255,246,220,1)'); glow.addColorStop(0.035, 'rgba(255,236,190,0.95)'); glow.addColorStop(0.16, 'rgba(255,205,140,0.45)'); glow.addColorStop(1, 'rgba(255,190,120,0)');
      g.fillStyle = glow; g.fillRect(0, 0, w, h);
    }
    // Nuages effilés, éclairés par dessous
    const r = rng(5);
    for (let i = 0; i < 46; i++) {
      const x = r() * w, y = h * (0.2 + r() * 0.25), len = 60 + r() * 190, th = 5 + r() * 13, a = 0.45 + r() * 0.4, tint = 222 + Math.floor(r() * 20);
      for (const dx of [-w, 0, w]) {
        const c = g.createRadialGradient(x + dx, y, 0, x + dx, y, len);
        c.addColorStop(0, `rgba(255,${tint},205,${a})`); c.addColorStop(1, 'rgba(255,220,200,0)');
        g.save(); g.translate(x + dx, y); g.scale(1, th / len); g.translate(-x - dx, -y); g.fillStyle = c; g.fillRect(x + dx - len, y - len, len * 2, len * 2); g.restore();
      }
    }
  });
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
    // Bossages : arête haute et gauche éclairées, arête basse et droite dans l'ombre
    for (let j = 0; j < 8; j++) for (let i = -1; i < 3; i++) { const x = (i + (j % 2) * 0.5) * w / 2.5, bw = w / 2.5, y = j * 40;
      g.fillStyle = 'rgba(255,245,220,0.35)'; g.fillRect(x + 2, y + 2, bw - 4, 3); g.fillRect(x + 2, y + 2, 3, 36);
      g.fillStyle = 'rgba(60,40,20,0.30)'; g.fillRect(x + 2, y + 35, bw - 4, 3); g.fillRect(x + bw - 5, y + 2, 3, 36); }
    const ax = w / 2, aw = 70, top = 96;
    const ins = g.createLinearGradient(0, top - aw, 0, h); ins.addColorStop(0, '#17131c'); ins.addColorStop(1, '#3a3038');
    g.fillStyle = ins; g.beginPath(); g.moveTo(ax - aw, h); g.lineTo(ax - aw, top + aw * 0.2); g.arc(ax, top + aw * 0.2, aw, Math.PI, 0); g.lineTo(ax + aw, h); g.closePath(); g.fill();
    g.strokeStyle = '#ead9b4'; g.lineWidth = 7; g.stroke();
    // Claveaux : joints rayonnants autour de l'arc, clef plus claire
    g.strokeStyle = 'rgba(90,70,40,0.5)'; g.lineWidth = 2;
    for (let a = 0; a <= Math.PI; a += Math.PI / 9) { const cy = top + aw * 0.2; g.beginPath(); g.moveTo(ax + Math.cos(a) * (aw + 2), cy - Math.sin(a) * (aw + 2)); g.lineTo(ax + Math.cos(a) * (aw + 20), cy - Math.sin(a) * (aw + 20)); g.stroke(); }
    g.fillStyle = 'rgba(255,245,220,0.16)'; g.fillRect(0, top - aw - 2, w, 6);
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
      g.fillStyle = 'rgba(20,15,25,0.45)'; g.fillRect(w / 2 - ww / 2, y, ww, 6); g.fillRect(w / 2 + ww / 2 - 6, y, 6, hh);       // tableau en retrait
      g.fillStyle = 'rgba(60,45,30,0.4)'; g.fillRect(w / 2 - ww / 2 - 12, y + hh + 5, ww + 24, 4);                               // ombre sous l'appui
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

function obeliskTexture(): THREE.CanvasTexture {
  return canvasTex(512, 1024, (g, w, h) => {
    g.fillStyle = '#c99578'; g.fillRect(0, 0, w, h);
    const r = rng(21);
    for (let i = 0; i < 14000; i++) { const v = r(); g.fillStyle = v > 0.6 ? 'rgba(255,225,205,0.10)' : v > 0.3 ? 'rgba(90,40,30,0.10)' : 'rgba(40,30,30,0.08)'; g.fillRect(r() * w, r() * h, 2 + r() * 3, 2 + r() * 3); }
    // Colonnes de signes gravés (formes abstraites, sans prétention épigraphique)
    g.strokeStyle = 'rgba(70,35,25,0.55)'; g.fillStyle = 'rgba(70,35,25,0.5)'; g.lineWidth = 2.2;
    for (let face = 0; face < 4; face++) for (let col = 0; col < 3; col++) {
      const cx = face * 128 + 30 + col * 34;
      g.beginPath(); g.moveTo(cx - 15, 40); g.lineTo(cx - 15, h - 20); g.stroke();
      for (let y = 50; y < h - 30; y += 22) {
        const k = Math.floor(r() * 7); g.beginPath();
        if (k === 0) g.arc(cx, y, 6, 0, 7); else if (k === 1) { g.moveTo(cx - 8, y); g.lineTo(cx + 8, y); g.moveTo(cx - 8, y + 5); g.lineTo(cx + 8, y + 5); }
        else if (k === 2) { g.moveTo(cx - 7, y + 7); g.lineTo(cx, y - 7); g.lineTo(cx + 7, y + 7); }
        else if (k === 3) { g.moveTo(cx - 8, y - 4); g.quadraticCurveTo(cx, y + 10, cx + 8, y - 4); g.moveTo(cx + 8, y - 4); g.lineTo(cx + 4, y - 9); }
        else if (k === 4) g.rect(cx - 6, y - 6, 12, 12); else if (k === 5) { g.moveTo(cx, y - 8); g.lineTo(cx, y + 8); g.moveTo(cx - 6, y - 2); g.lineTo(cx + 6, y - 2); }
        else { g.ellipse(cx, y, 8, 4, 0, 0, 7); }
        if (k === 0 && r() > 0.5) g.fill(); else g.stroke();
      }
    }
    const ao = g.createLinearGradient(0, h - 120, 0, h); ao.addColorStop(0, 'rgba(40,20,30,0)'); ao.addColorStop(1, 'rgba(40,20,30,0.3)'); g.fillStyle = ao; g.fillRect(0, h - 120, w, 120);
  });
}

// Normales de vaguelettes, basse fréquence (ondulations de 1,5 à 3 m sur le bassin), amplitude faible ; deux lectures à
// des échelles et vitesses différentes dans le shader de l'eau.
function waveNormals(): THREE.CanvasTexture {
  const N = 128, t = canvasTex(N, N, (g, w, h) => {
    const img = g.createImageData(w, h), H = (x: number, y: number) => Math.sin(x * 0.098 + y * 0.049) + 0.7 * Math.sin(x * 0.147 - y * 0.196 + 1.3) + 0.5 * Math.sin(-x * 0.049 + y * 0.245 + 2.1) + 0.25 * Math.sin(x * 0.294 + y * 0.343);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const dx = (H(x + 1, y) - H(x - 1, y)) * 0.9, dy = (H(x, y + 1) - H(x, y - 1)) * 0.9, l = Math.hypot(dx, dy, 1), i = (y * w + x) * 4;
      img.data[i] = 128 - dx / l * 127; img.data[i + 1] = 128 + dy / l * 127; img.data[i + 2] = 128 + 127 / l; img.data[i + 3] = 255;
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
// Bordures de granit (30 cm × 13 cm) le long d'un contour fermé ou d'un segment, en coordonnées de simulation.
function kerbSegments(ring: readonly [number, number][], closed = true): [number, number, number, number][] {
  const out: [number, number, number, number][] = [];
  for (let i = 0; i < ring.length - (closed ? 0 : 1); i++) { const [x0, y0] = ring[i], [x1, y1] = ring[(i + 1) % ring.length]; out.push([x0, y0, x1, y1]); }
  return out;
}
function kerbGeo(segs: [number, number, number, number][], color = 0xaaa497): THREE.BufferGeometry {
  return colored(segs.map(([x0, y0, x1, y1]): Part => {
    const L = Math.hypot(x1 - x0, y1 - y0) + 0.3, a = Math.atan2(y1 - y0, x1 - x0);
    return [new THREE.BoxGeometry(L, 0.13, 0.3).rotateY(a).translate((x0 + x1) / 2, 0.065, -(y0 + y1) / 2), color];
  }));
}
const vcFlat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
const vcSmooth = new THREE.MeshLambertMaterial({ vertexColors: true });

export interface World { scene: THREE.Scene; props: Prop[]; knockProp(i: number, dx: number, dy: number, now: number): void; update(t: number, px: number, py: number): void; setShadows(on: boolean): void; setGroundDetail(rich: boolean): void }

export function buildScene(renderer: THREE.WebGLRenderer): World {
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(HAZE, 120, 640);
  const skyTex = skyTexture();
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(900, 24, 16), new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false, depthWrite: false })));
  // Reflets : le ciel sert de carte d'environnement aux carrosseries, aux vitres et à l'eau
  const envSrc = skyTex.clone(); envSrc.mapping = THREE.EquirectangularReflectionMapping; envSrc.needsUpdate = true;
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromEquirectangular(envSrc).texture; pm.dispose();
  scene.environmentIntensity = 0.9;

  scene.add(new THREE.HemisphereLight(0xdfe6ff, 0x8a7460, 1.05));
  const sun = new THREE.DirectionalLight(0xffd3a0, 2.5);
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
  const gold = new THREE.MeshStandardMaterial({ color: 0xf2c14e, metalness: 1, roughness: 0.28, emissive: 0x5a3c08 });
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0, ry = 0) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; m.matrixAutoUpdate = false; m.updateMatrix(); scene.add(m); return m;
  };
  const inst = (geo: THREE.BufferGeometry, mat: THREE.Material, ms: THREE.Matrix4[]) => { const im = new THREE.InstancedMesh(geo, mat, ms.length); ms.forEach((m, i) => im.setMatrixAt(i, m)); scene.add(im); return im; };
  const T = (x: number, y: number, z: number, ry = 0, s = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(s, s, s));

  // --- Sol : grande texture (couleurs, marquages, ombres peintes) × pavés répétés pour la netteté de près ---
  const DET = `vec2( ${(WORLD.halfW * 0.944).toFixed(1)}, ${(WORLD.halfH * 0.944).toFixed(1)} )`, settsN = settNormals();
  settsN.repeat.set(WORLD.halfW * 0.944, WORLD.halfH * 0.944);
  const groundMat = new THREE.MeshStandardMaterial({ map: groundTexture(renderer.capabilities.maxTextureSize), roughness: 0.62, metalness: 0, envMapIntensity: 0.55, normalMap: settsN, normalScale: new THREE.Vector2(0.45, 0.45) });
  const setts = settTexture(), slabs = slabTexture(), slabsN = slabNormals(), mask = maskTexture();
  // Le masque choisit, par texel du sol, pavés (chaussée) ou dalles (dallage piéton) : couleur de détail et relief des joints ;
  // son bleu module lentement le ton (casse la répétition des tuiles), ses taches vertes font varier la rugosité (zones humides).
  // Repli de fluidité (`groundRich` = 0) : plus aucune lecture des cartes de normales (3 lectures par pixel au lieu de 6).
  const groundRich = { value: 1 };
  groundMat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { detailMap: { value: setts }, detailMap2: { value: slabs }, normalMap2: { value: slabsN }, maskMap: { value: mask }, groundRich });
    sh.fragmentShader = sh.fragmentShader.replace('uniform vec3 diffuse;', 'uniform vec3 diffuse;\nuniform sampler2D detailMap;\nuniform sampler2D detailMap2;\nuniform sampler2D normalMap2;\nuniform sampler2D maskMap;\nuniform float groundRich;')
      .replace('#include <map_fragment>', `#include <map_fragment>\n\tvec3 maskTex = texture2D( maskMap, vMapUv ).rgb;\n\tfloat slab = maskTex.r;\n\tvec2 dUv = vMapUv * ${DET};\n\tvec3 detailTex = mix( texture2D( detailMap, dUv ).rgb, texture2D( detailMap2, dUv * 0.5 ).rgb, slab ) * ( 0.84 + maskTex.b * 0.32 );\n\tdiffuseColor.rgb *= detailTex * 2.0;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n\troughnessFactor = clamp( roughnessFactor * ( 0.55 + detailTex.g * 1.1 ) * ( 1.0 - maskTex.g * 0.45 ), 0.15, 1.0 );')
      .replace('#include <normal_fragment_maps>', 'if ( groundRich > 0.5 ) {\n' + THREE.ShaderChunk.normal_fragment_maps.replace('texture2D( normalMap, vNormalMapUv )', 'mix( texture2D( normalMap, vNormalMapUv ), texture2D( normalMap2, vNormalMapUv * 0.5 ), slab )') + '\n}');
  };
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(WORLD.halfW * 2, WORLD.halfH * 2), groundMat);
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  const far = new THREE.Mesh(new THREE.PlaneGeometry(2600, 2600), lam(0xcdbd9a)); far.rotation.x = -Math.PI / 2; far.position.y = -0.06; scene.add(far);
  // Bordures en relief autour de tous les dallages : esplanade (sauf ses côtés confondus avec les trottoirs est et sud), terre-plein,
  // refuges, anciens fossés et trottoirs du pourtour (côtés intérieurs). Un seul maillage.
  const kerbs: [number, number, number, number][] = [
    ...kerbSegments(PLAZA).filter(([x0, y0, x1, y1]) => !(x0 === EDGE.east && x1 === EDGE.east) && !(y0 === EDGE.south && y1 === EDGE.south)),
    ...kerbSegments(OSM_ISLAND), ...ISLETS.flatMap(b => kerbSegments(b)), ...BLOCKS.flatMap(b => kerbSegments(b)),
  ];
  for (const [x0, x1, y0, y1] of WALKS) {
    if (x0 > -WORLD.halfW + 0.1) kerbs.push([x0, y0, x0, y1]); if (x1 < WORLD.halfW - 0.1) kerbs.push([x1, y0, x1, y1]);
    if (y0 > -WORLD.halfH + 0.1) kerbs.push([x0, y0, x1, y0]); if (y1 < WORLD.halfH - 0.1) kerbs.push([x0, y1, x1, y1]);
  }
  add(kerbGeo(kerbs), vcFlat);

  // --- Obélisque ---
  add(colored([[box(9.2, 0.5, 9.2, 0, 0.25, 0), 0xb9a680], [box(8, 0.5, 8, 0, 0.75, 0), 0xcbb890], [box(4.6, 0.5, 4.6, 0, 5.45, 0), 0xb98a70]]), vcFlat);
  add(new THREE.BoxGeometry(4.1, 4.2, 4.1), lam(0xc4937a), 0, 3.1, 0);
  add(new THREE.CylinderGeometry(1.08, 1.78, 22, 4, 1, true), lam(0xffffff, { map: obeliskTexture() }), 0, 16.7, 0, Math.PI / 4);
  add(new THREE.ConeGeometry(1.1, 2.3, 4), gold, 0, 28.85, 0, Math.PI / 4);
  // Grille basse autour du piédestal
  const rails: THREE.Matrix4[] = []; for (let i = -6; i <= 6; i++) for (const s of [-1, 1]) { rails.push(T(i * 0.75, 0.55, s * 4.5), T(s * 4.5, 0.55, i * 0.75)); }
  inst(cyl(0.05, 0.05, 1.1, 5), lam(0x2a3a33), rails);

  // --- Fontaines : bassin, vasques en bronze, eau réfléchissante, jets animés ---
  const bronze = new THREE.MeshStandardMaterial({ color: 0x35584b, metalness: 0.7, roughness: 0.5 });
  const waves = waveNormals(); waves.repeat.set(3, 3);
  const water = new THREE.MeshStandardMaterial({ map: waterTexture(), color: 0xc8d6d2, metalness: 0.1, roughness: 0.2, transparent: true, opacity: 0.86, normalMap: waves, normalScale: new THREE.Vector2(0.22, 0.22), envMapIntensity: 0.7 });
  // Deux nappes d'ondulations qui glissent en sens contraires (la seconde à l'échelle 0,6), au lieu d'un motif fixe répété
  const waterOff = { value: new THREE.Vector4(0, 0, 0, 0) };
  water.onBeforeCompile = sh => {
    sh.uniforms.waterOff = waterOff;
    sh.fragmentShader = sh.fragmentShader.replace('uniform vec3 diffuse;', 'uniform vec3 diffuse;\nuniform vec4 waterOff;')
      .replace('texture2D( normalMap, vNormalMapUv )', 'mix( texture2D( normalMap, vNormalMapUv + waterOff.xy ), texture2D( normalMap, vNormalMapUv.yx * 0.6 + waterOff.zw ), 0.5 )');
  };
  const fountains = STATICS.filter(s => s.tag === 'fountain');
  const FS = (fountains[0] as { r: number }).r / 9.9, fs = (pts: [number, number][]) => pts.map(([r, y]) => [r * FS, y] as [number, number]);   // diamètre réel du bassin
  const basin = lathe(fs([[0, 0], [9.9, 0], [9.9, 0.25], [9.6, 0.4], [9.6, 0.95], [9.2, 1.05], [8.9, 0.95], [8.9, 0.5], [0, 0.5]]), 40);
  const stem = lathe(fs([[2.1, 0.5], [1.9, 0.9], [1.2, 1.2], [0.9, 2.6], [1.3, 3.4], [4.1, 3.9], [4.2, 4.15], [3.6, 4.2], [1.0, 4.0], [0.7, 4.6], [0.55, 5.9], [1.0, 6.3], [2.1, 6.6], [2.15, 6.8], [1.6, 6.85], [0.5, 6.7], [0.35, 7.6], [0.5, 7.9], [0, 8.0]]), 20);
  // Figures assises : socle, jambes repliées, buste penché vers l'extérieur, tête, bras, attribut doré
  const sph = (r: number, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1) => new THREE.SphereGeometry(r, 8, 6).scale(sx, sy, sz).translate(x, y, z);
  const figGeo = colored([[box(1.0, 0.25, 0.9, 0, 0.12, 0), 0x2f4f44], [sph(0.42, 0.1, 0.5, 0, 1.25, 0.7, 1.1), 0x3d6455], [sph(0.3, 0.1, 0.98, 0, 0.9, 1.25, 0.8), 0x3d6455],
    [sph(0.17, 0.22, 1.5, 0), 0x3d6455], [cyl(0.07, 0.09, 0.62, 5).rotateZ(-1.1).translate(0.42, 1.0, 0.22), 0x3d6455], [cyl(0.07, 0.09, 0.62, 5).rotateZ(-0.5).translate(0.25, 0.95, -0.28), 0x3d6455],
    [cyl(0.03, 0.14, 0.55, 6).rotateZ(-0.9).translate(0.62, 0.75, 0.3), 0xd9b24a], [cyl(0.12, 0.2, 0.3, 6, 0.55, 0.3, 0.3), 0xd9b24a]]);
  const figs: THREE.Matrix4[] = [], waterParts: THREE.BufferGeometry[] = [];
  for (const f of fountains) {
    add(basin, stone, f.x, 0, -f.y); add(stem, bronze, f.x, 0, -f.y);
    waterParts.push(new THREE.CircleGeometry(8.9 * FS, 40).rotateX(-Math.PI / 2).translate(f.x, 0.82, -f.y), new THREE.CircleGeometry(3.5 * FS, 20).rotateX(-Math.PI / 2).translate(f.x, 4.16, -f.y));
    for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; figs.push(T(f.x + Math.cos(a) * 2.9 * FS, 1.05, -f.y + Math.sin(a) * 2.9 * FS, -a)); }
  }
  inst(figGeo, vcSmooth, figs);
  add(mergeGeometries(waterParts)!, water);   // les quatre nappes d'eau en un seul appel
  const JETS = 9, PER = 7, drops = new THREE.InstancedMesh(new THREE.SphereGeometry(0.13, 5, 4), new THREE.MeshBasicMaterial({ color: 0xeaf6ff, transparent: true, opacity: 0.75, depthWrite: false }), fountains.length * JETS * PER);
  drops.frustumCulled = false; scene.add(drops);
  const dm = new THREE.Matrix4();

  // --- Pavillons d'angle et statues assises (silhouettes stylisées) ---
  const pav = colored([[box(7.4, 0.6, 7.4, 0, 0.3, 0), 0xc9b68e], [box(6.6, 4.6, 6.6, 0, 2.9, 0), 0xe0cea6], [box(5.2, 3.2, 0.1, 0, 2.9, 3.31), 0xc7b48c], [box(5.2, 3.2, 0.1, 0, 2.9, -3.31), 0xc7b48c],
    [box(0.1, 3.2, 5.2, 3.31, 2.9, 0), 0xc7b48c], [box(0.1, 3.2, 5.2, -3.31, 2.9, 0), 0xc7b48c], [box(7.6, 0.5, 7.6, 0, 5.45, 0), 0xd3c198], [box(4.4, 0.8, 4.4, 0, 6.1, 0), 0xe0cea6]]);
  const statue = colored([[box(1.5, 1.0, 1.7, 0, 7.0, 0), 0xefe5d0], [ball(0.62, 0.25, 7.55, 0, 1.3, 0.6, 1.25), 0xefe5d0], [cyl(0.5, 0.68, 1.5, 8, -0.2, 8.25, 0), 0xefe5d0],
    [ball(0.36, -0.15, 9.3, 0), 0xefe5d0], [cyl(0.34, 0.3, 0.3, 8, -0.15, 9.72, 0), 0xe6d9bc], [cyl(0.12, 0.14, 1.2, 5, 0.25, 8.2, 0.7), 0xefe5d0], [cyl(0.12, 0.14, 1.2, 5, 0.25, 8.2, -0.7), 0xefe5d0]]);
  const pavM = STATICS.filter(s => s.tag === 'pavilion').map(p => T(p.x, 0, -p.y, Math.atan2(-p.y, -p.x)));
  inst(pav, vcFlat, pavM); inst(statue, vcSmooth, pavM);

  // --- Balustrades de pierre le long des anciens fossés (un seul maillage fusionné) ---
  add(colored(BALUSTRADES.flatMap(([x, y, hw, hh]): [THREE.BufferGeometry, number][] => [[box(hw * 2 + 0.3, 0.3, hh * 2 + 0.3, x, 0.15, -y), 0xc9b68e], [box(hw * 2, 0.62, hh * 2, x, 0.61, -y), 0xe0cea6], [box(hw * 2 + 0.3, 0.16, hh * 2 + 0.3, x, 1.0, -y), 0xd3c198]])), vcFlat);

  // --- Colonnes rostrales (réverbères) : fût en bronze tourné, lanterne dorée ---
  const lamps = STATICS.filter(s => s.tag === 'lamp').map(l => T(l.x, 0, -l.y));
  const prow = (y: number, ry: number) => [new THREE.BoxGeometry(0.9, 0.22, 0.34).translate(0.62, 0, 0).rotateY(ry).translate(0, y, 0), 0xcfa63f] as Part;
  inst(colored([[lathe([[0.95, 0], [0.95, 0.22], [0.8, 0.3], [0.8, 0.5], [0.52, 0.7], [0.44, 1.5], [0.5, 1.65], [0.34, 1.8], [0.3, 6.5], [0.4, 6.7], [0.34, 6.9], [0.44, 7.1], [0.2, 7.3], [0, 7.3]], 12), 0x3c5a4c],
    ...[2.9, 4.3, 5.7].flatMap(y => [prow(y, 0), prow(y, Math.PI / 2), prow(y, Math.PI), prow(y, -Math.PI / 2)]),
    [cyl(0.36, 0.36, 0.08, 8, 0, 3.0, 0), 0xcfa63f], [cyl(0.36, 0.36, 0.08, 8, 0, 5.8, 0), 0xcfa63f], [cyl(0.42, 0.34, 0.14, 8, 0, 8.52, 0), 0x3c5a4c], [new THREE.ConeGeometry(0.14, 0.34, 6).translate(0, 8.75, 0), 0xcfa63f]]), vcSmooth, lamps);
  inst(lathe([[0.2, 7.3], [0.44, 7.55], [0.52, 7.95], [0.4, 8.35], [0.18, 8.5], [0, 8.5]], 10), lam(0xfff0c2, { emissive: 0xd9a23a, emissiveIntensity: 0.9 }), lamps);

  // --- Candélabres du pourtour et des trottoirs (positions réelles) : un maillage léger, lanterne claire, halo dans le nuage de points ---
  // Ceux du jardin, derrière la grille ouest, sont du décor sans collision.
  const posts = [...EDGE_LAMPS, ...SCENERY_LAMPS].map(([x, y]) => T(x, 0, -y));
  const openCyl = (rt: number, rb: number, h: number, seg: number, y: number) => new THREE.CylinderGeometry(rt, rb, h, seg, 1, true).translate(0, y, 0);
  inst(colored([[lathe([[0.3, 0], [0.26, 0.14], [0.24, 0.66], [0.1, 0.9]], 6), 0x2e4a3e], [openCyl(0.065, 0.1, 3.9, 5, 3.0), 0x2e4a3e],
    [openCyl(0.14, 0.09, 0.16, 5, 3.3), 0x2e4a3e], [openCyl(0.2, 0.09, 0.1, 4, 4.96), 0x2e4a3e], [cyl(0.21, 0.15, 0.62, 4, 0, 5.3, 0), 0xfff3cf],
    [new THREE.ConeGeometry(0.31, 0.3, 4).translate(0, 5.75, 0), 0x2e4a3e], [new THREE.ConeGeometry(0.05, 0.16, 4).translate(0, 5.96, 0), 0x2e4a3e]]), vcFlat, posts);

  // --- Mobilier renversable : potelets autour du terre-plein, feux tricolores aux passages piétons ---
  const props = makeProps(), nBol = props.filter(q => q.kind === 0).length;
  const bolMesh = inst(colored([[lathe([[0.11, 0], [0.11, 0.08], [0.08, 0.12], [0.07, 0.8], [0.1, 0.86], [0.08, 0.92], [0.1, 1.0], [0.07, 1.1], [0, 1.14]], 7), 0x2e3d36]]), vcSmooth, props.filter(q => q.kind === 0).map(q => T(q.x, 0, -q.y)));
  const nSig = props.filter(q => q.kind === 1).length;
  const sigMesh = inst(colored([[cyl(0.07, 0.09, 3.2, 6, 0, 1.6, 0), 0x2e3d36], [box(0.26, 0.8, 0.26, 0, 3.4, 0), 0x1c1f22], [box(0.05, 0.16, 0.16, 0.14, 3.66, 0), 0x5a1512], [box(0.05, 0.16, 0.16, 0.14, 3.4, 0), 0x5c4a12], [box(0.05, 0.16, 0.16, 0.14, 3.14, 0), 0x38e07a]]), vcFlat, props.filter(q => q.kind === 1).map(q => T(q.x, 0, -q.y, q.h)));
  // Cônes de chantier (T18) : socle noir, cône orange, bande blanche rétroréfléchissante
  const coneMesh = inst(colored([[box(0.4, 0.04, 0.4, 0, 0.02, 0), 0x1c1c1c], [cyl(0.03, 0.16, 0.72, 8, 0, 0.4, 0), 0xe8641c], [cyl(0.085, 0.11, 0.14, 8, 0, 0.5, 0), 0xf4f1ea]]), vcFlat, props.filter(q => q.kind === 2).map(q => T(q.x, 0, -q.y)));
  const falling: number[] = [], fq = new THREE.Quaternion(), fq2 = new THREE.Quaternion(), fAxis = new THREE.Vector3(), fPos = new THREE.Vector3(), fOne = new THREE.Vector3(1, 1, 1), fUp = new THREE.Vector3(0, 1, 0);

  // --- Halos : soleil (sprite additif) et lanternes (un seul nuage de points) ---
  const glowTex = canvasTex(64, 64, g => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,240,210,0.55)'); gr.addColorStop(1, 'rgba(255,220,170,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); });
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffd9a0, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  halo.position.copy(sunDir).multiplyScalar(820); halo.scale.set(330, 330, 1); scene.add(halo);
  const lg = new THREE.BufferGeometry(), lpos = new Float32Array((lamps.length + posts.length) * 3), v3 = new THREE.Vector3();
  [...lamps, ...posts].forEach((m, i) => { v3.setFromMatrixPosition(m); lpos[i * 3] = v3.x; lpos[i * 3 + 1] = i < lamps.length ? 8.0 : 5.3; lpos[i * 3 + 2] = v3.z; });
  lg.setAttribute('position', new THREE.BufferAttribute(lpos, 3));
  scene.add(new THREE.Points(lg, new THREE.PointsMaterial({ map: glowTex, color: 0xffcf8a, size: 3.4, sizeAttenuation: true, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false })));

  // --- Mobilier des trottoirs : bancs et kiosques ; pelouses sous les arbres ---
  const benches = BENCHES.map(([x, y, h]) => T(x, 0, -y, h));
  const WOOD = 0x4d6a4a, IRON = 0x1f2a26;
  inst(colored([...[-0.17, -0.02, 0.13].map((z): Part => [box(1.9, 0.04, 0.12, 0, 0.45, z), WOOD]), ...[0.6, 0.78].map((y): Part => [box(1.9, 0.12, 0.04, 0, y, -0.26 - (y - 0.6) * 0.3), WOOD]),
    ...[-0.86, 0.86].flatMap((x): Part[] => [[box(0.06, 0.45, 0.4, x, 0.22, 0), IRON], [box(0.06, 0.5, 0.06, x, 0.65, -0.24), IRON], [box(0.06, 0.05, 0.44, x, 0.47, 0), IRON], [box(0.14, 0.04, 0.5, x, 0.02, 0), IRON]])]), vcFlat, benches);
  // Affiches : fond pastel, une forme abstraite (disque ou bande) et un bandeau clair ; ni texte ni marque
  const poster = (a: number, c: number, c2: number, disc: boolean): Part[] => [[new THREE.BoxGeometry(0.8, 1.6, 0.05).translate(0, 1.55, 1.27).rotateY(a), c],
    [(disc ? new THREE.CylinderGeometry(0.24, 0.24, 0.02, 10).rotateX(Math.PI / 2).translate(0.05, 1.75, 1.3) : new THREE.BoxGeometry(0.55, 0.3, 0.02).rotateZ(-0.35).translate(0, 1.7, 1.3)).rotateY(a), c2],
    [new THREE.BoxGeometry(0.62, 0.1, 0.02).translate(0, 1.0, 1.3).rotateY(a), 0xf1e9d6]];
  inst(colored([[cyl(1.3, 1.34, 0.2, 12, 0, 0.1, 0), 0x1f3a2e], [cyl(1.25, 1.25, 2.7, 12, 0, 1.55, 0), 0x2f5a46], [cyl(1.42, 1.3, 0.32, 12, 0, 3.0, 0), 0x244536], [cyl(1.5, 1.42, 0.12, 12, 0, 3.22, 0), 0x3b6b52],
    [lathe([[1.4, 3.28], [1.3, 3.5], [1.0, 3.8], [0.6, 4.0], [0.25, 4.1], [0, 4.12]], 12), 0x2f5a46], ...[0, 1, 2, 3, 4, 5].map((k): Part => [new THREE.BoxGeometry(0.08, 0.1, 1.35).translate(0, 3.6, 0.68).rotateX(-0.45).translate(0, 0.15, 0).rotateY(k * Math.PI / 3), 0x244536]),
    [cyl(0.1, 0.18, 0.2, 6, 0, 4.2, 0), 0xcfa63f], [new THREE.ConeGeometry(0.12, 0.5, 6).translate(0, 4.5, 0), 0xcfa63f],
    ...poster(0, 0xd99a86, 0xa85a4c, true), ...poster(2.1, 0x96b3d4, 0x4f6f9a, false), ...poster(-2.1, 0xa9c293, 0x5e7f52, true), ...[0, 2.1, -2.1].map((a): Part => [new THREE.BoxGeometry(0.9, 1.7, 0.03).translate(0, 1.55, 1.255).rotateY(a), 0x1f3a2e])]), vcFlat,
    KIOSKS.map(([x, y, h]) => T(x, 0, -y, h)));
  const grass = grassTexture(); grass.repeat.set(50, 57);
  const grassMat = lam(0xffffff, { map: grass });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(new THREE.PlaneGeometry(150, 170).rotateX(-Math.PI / 2), grassMat, sx * (WORLD.halfW + 84), -0.02, sz * 106);

  // --- Palais nord : soubassement à arcades, colonnade, pavillons à fronton, balustrade, comble ---
  const zF = -OSM_REF.north.facadeY, PAL = (OSM_REF.north.eastPalace[0] + OSM_REF.north.eastPalace[1]) / 2, RUE = EDGE.royaleHalf;   // plan de façade, axe des palais, demi-largeur de la rue Royale
  const colGeo = colored([[cyl(0.62, 0.72, 11.2, 14, 0, 6.2, 0), 0xeadbb6], [box(1.75, 0.6, 1.75, 0, 0.3, 0), 0xdccaa2], [box(1.7, 0.7, 1.7, 0, 12.15, 0), 0xe2d2ab], [cyl(0.8, 0.62, 0.4, 14, 0, 11.6, 0), 0xdccaa2]]);
  const cols: THREE.Matrix4[] = [], pedGeo = new THREE.CylinderGeometry(9.2, 9.2, 1.2, 3).rotateX(Math.PI / 2).rotateZ(Math.PI / 2).scale(1, 0.36, 1);
  for (const sx of [-1, 1]) {
    const cx = sx * PAL;
    add(texBox(96, 7, 20), lam(0xffffff, { map: rep(tex.arcade, 17) }), cx, 3.5, zF - 10);
    add(texBox(70, 12.6, 14), glazed(tex.loggia, orm.loggia, 13), cx, 13.3, zF - 13);
    add(colored([[box(97, 1.9, 21.6, 0, 20.5, 0), 0xe6d6b0], [box(97.6, 0.5, 22.4, 0, 21.6, 0), 0xd2c098], [box(96, 0.35, 20.6, 0, 7.15, 0), 0xcdb98f]]), vcFlat, cx, 0, zF - 10);
    add(new THREE.BoxGeometry(90, 4, 14), slate, cx, 23.6, zF - 11);
    for (const ex of [-41, 41]) {
      add(new THREE.BoxGeometry(14, 12.6, 20.4), glazed(tex.wall, orm.loggia, 3), cx + ex, 13.3, zF - 10);
      add(pedGeo, stone, cx + ex, 23.2, zF + 0.1);
      for (let k = -1.5; k <= 1.5; k++) cols.push(T(cx + ex + k * 3.6, 7.2, zF + 1.1));
    }
    for (let x = -30.25; x <= 30.25; x += 5.5) cols.push(T(cx + x, 7.2, zF - 1.0));
  }
  inst(colGeo, vcSmooth, cols);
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
  const keys: THREE.Matrix4[] = [], sills: THREE.Matrix4[] = [];
  for (const sx of [-1, 1]) {
    const cx = sx * PAL;
    for (let i = 0; i < 17; i++) keys.push(T(cx - 48 + (i + 0.5) * (96 / 17), 4.75, zF + 0.1));
    for (let i = 0; i < 13; i++) sills.push(T(cx - 35 + (i + 0.5) * (70 / 13), 8.28, zF - 5.78));
    for (const ex of [-41, 41]) for (let i = 0; i < 3; i++) sills.push(T(cx + ex - 14 / 3 + (i + 0.5) * (14 / 3), 8.28, zF + 0.3));
  }
  inst(colored([[box(0.46, 0.9, 0.3, 0, 0, 0), 0xe8d9b6], [box(0.3, 0.3, 0.34, 0, 0.5, 0), 0xe8d9b6]]), vcFlat, keys);
  // Appuis des hautes fenêtres : étroits (la largeur du tableau), posés sous l'ouverture, ligne d'ombre dessous
  inst(colored([[box(2.0, 0.12, 0.3, 0, -0.06, 0), 0xd9c79f], [box(1.9, 0.16, 0.12, 0, -0.2, -0.09), 0x8a775a]]), vcFlat, sills);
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
    g.fillStyle = 'rgba(122,104,110,0.85)';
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
  add(colored([-1, 1].flatMap((sz): [THREE.BufferGeometry, number][] => [[box(1.6, 4.4, sideL, 0.8, 2.2, sz * sideZ), 0xd6c59e], [box(1.9, 0.35, sideL, 0.8, 4.5, sz * sideZ), 0xc4b088], [box(0.5, 1.0, sideL, 0.6, 5.15, sz * sideZ), 0xe0cea6], [box(2.4, 5.8, 2.4, 0.9, 2.9, sz * (EDGE.gateHalf + 1.2)), 0xdccaa2]])), vcFlat, WORLD.halfW + 0.3, 0, 0);

  // --- Fermetures des quatre ouvertures (T18) : positions de shared/world.ts (CLOSURES, CLOSURE_BOXES) ---
  // Barrières de chantier rayées rouge et blanc (2 m, pieds et lisse), instanciées le long de chaque boîte « works »
  const RED = 0xc8352a, WHITE = 0xf3efe6, GREY = 0x8e9398, DARK = 0x24272a;
  const panel = colored([...[0, 1, 2, 3, 4].map((k): Part => [box(0.4, 0.5, 0.05, -0.8 + k * 0.4, 0.75, 0), k % 2 ? WHITE : RED]), [box(2.0, 0.05, 0.05, 0, 1.02, 0), GREY], [box(2.0, 0.05, 0.05, 0, 0.48, 0), GREY],
    ...[-0.9, 0.9].flatMap((x): Part[] => [[box(0.05, 1.05, 0.05, x, 0.52, 0), GREY], [box(0.4, 0.06, 0.4, x, 0.03, 0), 0x6f6a66]])]);
  const panels: THREE.Matrix4[] = [];
  for (const [x, y, hw, hh] of CLOSURE_BOXES.filter(b => b[4] === 'works')) {
    const ns = hh > hw, L = ns ? hh * 2 : hw * 2, n = Math.max(1, Math.round(L / 2.05));
    for (let k = 0; k < n; k++) { const u = -L / 2 + (k + 0.5) * L / n; panels.push(ns ? T(x, 0, -(y + u), Math.PI / 2) : T(x + u, 0, -y)); }
  }
  inst(panel, vcFlat, panels);
  // Rue Royale : chantier derrière les barrières. Tranchée en travers de la chaussée (sol excavé texturé, lèvres d'enrobé cassé,
  // déblais en bourrelet, grillage orange sur piquets devant), tas de sable, tas de gravier, pile de buses en béton, baraque de
  // chantier (porte, fenêtre, toit débordant, plots), dalle d'acier en travers de la tranchée. Tout cela dépasse des barrières
  // (1,05 m) pour se lire depuis la caméra de conduite, qui ne voit le sol qu'à partir d'une trentaine de mètres derrière elles.
  { const z0 = -(CLOSURES.north.line + 1.6), W = EDGE.royaleHalf * 2 - 2.5;
    const dig = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#4a3f36'; g.fillRect(0, 0, w, h); const r = rng(77);
      for (let i = 0; i < 900; i++) { const v = 40 + Math.floor(r() * 70); g.fillStyle = `rgba(${v + 20},${v + 8},${v - 4},${0.5 + r() * 0.5})`; const s = 1 + r() * 4; g.fillRect(r() * w, r() * h, s, s * (0.6 + r() * 0.8)); }
      for (let i = 0; i < 70; i++) { const v = 95 + Math.floor(r() * 60); g.fillStyle = `rgb(${v},${v - 4},${v - 10})`; g.beginPath(); g.ellipse(r() * w, r() * h, 2 + r() * 4, 1.5 + r() * 3, r() * 3, 0, 7); g.fill(); } });
    dig.wrapS = dig.wrapT = THREE.RepeatWrapping; dig.repeat.set(W / 4, 1.2);
    add(new THREE.PlaneGeometry(W, 4.4).rotateX(-Math.PI / 2), lam(0xffffff, { map: dig }), 0, 0.035, z0 - 2.2);
    const spoil = (L: number, x: number, z: number, ry = 0): Part[] => [[box(L, 0.3, 0.9, 0, 0.15, 0).rotateY(ry).translate(x, 0, z), 0x5c4e42], [box(L - 0.4, 0.22, 0.5, 0, 0.4, 0).rotateY(ry).translate(x, 0, z), 0x6a5a4c]];
    add(colored([
      ...[0, -4.4].flatMap((dz): Part[] => [[box(W + 0.5, 0.12, 0.35, 0, 0.06, z0 + dz), 0x76726d], [box(W + 0.5, 0.06, 0.5, 0, 0.14, z0 + dz + (dz ? -0.2 : 0.2)), 0x8d8882]]),
      ...spoil(W * 0.42, -W * 0.27, z0 - 5.4), ...spoil(W * 0.3, W * 0.3, z0 - 5.6), ...spoil(3, W / 2 - 1, z0 - 2.2, Math.PI / 2),
      [box(2.4, 0.08, 5.0, -2.5, 0.08, z0 - 2.2), 0x5f6468], [box(2.4, 0.03, 5.0, -2.5, 0.135, z0 - 2.2), 0x6d7276],
      [new THREE.IcosahedronGeometry(1, 2).scale(2.4, 1.25, 2.0).translate(W * 0.28, 0, z0 - 7.8), 0xd9c38f], [new THREE.IcosahedronGeometry(1, 1).scale(1.6, 0.95, 1.5).translate(-W * 0.3, 0, z0 - 8.2), 0x9c9184],
      ...[[-0.55, 0.5], [0.55, 0.5], [0, 1.42]].map(([dx, dy]): Part => [new THREE.CylinderGeometry(0.5, 0.5, 2.4, 14, 1, true).rotateZ(Math.PI / 2).translate(dx, dy, 0).rotateY(0.25).translate(W * 0.1, 0, z0 - 7.4), 0xb8b4ac]),
      ...[[-0.55, 0.5], [0.55, 0.5], [0, 1.42]].map(([dx, dy]): Part => [new THREE.TorusGeometry(0.46, 0.06, 5, 14).rotateY(Math.PI / 2).translate(dx + 1.2, dy, 0).rotateY(0.25).translate(W * 0.1, 0, z0 - 7.4), 0x8e8a82]),
    ]), vcFlat);
    // Baraque de chantier sur plots : porte avec poignée et marche, fenêtre à cadre clair, toit débordant, panneau jaune (vide)
    const cabin: Part[] = [[box(6.0, 2.55, 2.6, 0, 1.5, 0), 0xe9e6de], [box(6.2, 0.14, 2.9, 0, 2.84, 0.05), 0x50555a], [box(6.0, 0.22, 2.6, 0, 0.33, 0), 0x3f4347],
      ...[-2.6, 0, 2.6].flatMap((dx): Part[] => [[box(0.5, 0.24, 0.5, dx, 0.12, 1.0), 0x4a4d50], [box(0.5, 0.24, 0.5, dx, 0.12, -1.0), 0x4a4d50]]),
      [box(0.92, 2.0, 0.08, 1.9, 1.22, 1.32), 0x3a4552], [box(0.1, 0.06, 0.06, 2.22, 1.2, 1.38), GREY], [box(1.3, 0.25, 0.9, 1.9, 0.12, 1.75), 0x7d7a74],
      [box(1.6, 1.1, 0.04, -1.2, 1.65, 1.3), 0xcfd2d6], [box(1.5, 1.0, 0.08, -1.2, 1.65, 1.32), 0x30363c], [box(0.06, 1.0, 0.1, -1.2, 1.65, 1.33), 0xcfd2d6], [box(1.5, 0.06, 0.1, -1.2, 1.65, 1.33), 0xcfd2d6],
      [box(0.7, 0.5, 0.06, 0.0, 2.25, 1.32), 0xd8d070]];
    add(colored(cabin.map(([g, c]): Part => [g.translate(-W * 0.22, 0.26, z0 - 11.5), c])), vcFlat);
    // Grillage orange de chantier sur piquets le long de la lèvre côté place, 1,1 m, par-dessus les barrières
    const mesh = canvasTex(32, 32, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#ee6b22'; for (let i = 0; i < 4; i++) { g.fillRect(i * 8, 0, 2, h); g.fillRect(0, i * 8, w, 2); } });
    mesh.wrapS = THREE.RepeatWrapping; mesh.repeat.x = W / 0.5;
    add(new THREE.PlaneGeometry(W, 1.1), new THREE.MeshBasicMaterial({ map: mesh, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide }), 0, 0.65, z0 + 0.45);
    const stakes: THREE.Matrix4[] = []; for (let x = -W / 2; x <= W / 2 + 0.01; x += W / Math.round(W / 2.2)) stakes.push(T(x, 0, z0 + 0.45));
    inst(colored([[box(0.06, 1.3, 0.06, 0, 0.65, 0), 0x5a4a3a]]), vcFlat, stakes);
  }
  // Pont : potelets de granit chaînés tous les 2,1 m ; barrière basculante au centre (poteau pivot avec contrepoids, poteau de
  // réception à fourche, embases), panneau rond à bande blanche sur mât derrière elle
  { const [bx, by, bhw] = CLOSURE_BOXES.find(b => b[4] === 'chain')!, n = Math.round(bhw * 2 / 2.1), step = bhw * 2 / n, posts: THREE.Matrix4[] = [];
    for (let k = 0; k <= n; k++) posts.push(T(bx - bhw + k * step, 0, -by));
    inst(colored([[cyl(0.17, 0.2, 0.95, 8, 0, 0.47, 0), 0xcfc4ad], [new THREE.SphereGeometry(0.19, 8, 6).translate(0, 0.98, 0), 0xcfc4ad]]), vcSmooth, posts);
    const chains = colored(posts.slice(0, -1).map((_, k): Part => [cyl(0.03, 0.03, step - 0.3, 5).rotateZ(Math.PI / 2).translate(bx - bhw + (k + 0.5) * step, 0.72, -by), 0x3a3d40]));
    add(chains, vcSmooth);
    add(colored([
      [box(0.7, 0.06, 0.7, -3.3, 0.03, 0), 0x5a5d60], [box(0.28, 1.35, 0.28, -3.3, 0.7, 0), 0x4b4f53], [box(0.08, 0.2, 0.36, -3.3, 1.0, 0), 0x6a6e72],
      [box(0.7, 0.06, 0.7, 3.3, 0.03, 0), 0x5a5d60], [box(0.22, 1.0, 0.22, 3.3, 0.52, 0), 0x4b4f53], [box(0.22, 0.3, 0.06, 3.3, 1.12, -0.09), 0x4b4f53], [box(0.22, 0.3, 0.06, 3.3, 1.12, 0.09), 0x4b4f53],
      [box(1.1, 0.42, 0.3, -4.0, 0.95, 0), 0x2f3236], [box(0.3, 0.16, 0.14, -3.45, 0.95, 0), GREY],
      ...[0, 1, 2, 3, 4, 5, 6, 7].map((k): Part => [box(0.8, 0.14, 0.12, -2.8 + k * 0.8, 0.95, 0), k % 2 ? WHITE : RED]),
      [cyl(0.035, 0.045, 2.3, 6, 4.4, 1.15, -1.0), 0x5a5d60], [cyl(0.36, 0.36, 0.03, 16).rotateX(Math.PI / 2).translate(4.4, 2.5, -1.0), RED], [box(0.44, 0.12, 0.04, 4.4, 2.5, -1.0), WHITE],
    ]), vcFlat, bx, 0, -(by + 0.3));
  }
  // Tuileries : grille fermée (deux vantaux), même motif que la grille du jardin, piliers de pierre
  { const [gx, gy, , ghh] = CLOSURE_BOXES.find(b => b[4] === 'gate')!, gate = fence.clone(); gate.repeat.x = Math.round(ghh * 2 / 1.06); gate.needsUpdate = true;
    add(new THREE.PlaneGeometry(ghh * 2, 3.4), new THREE.MeshBasicMaterial({ map: gate, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide }), gx, 1.7, -gy, Math.PI / 2);
    add(colored([[box(0.12, 3.4, 0.12, 0, 1.7, 0), 0x1f2a26], [box(0.12, 0.12, ghh * 2, 0, 3.46, 0), 0x1f2a26], [box(0.12, 0.12, ghh * 2, 0, 0.18, 0), 0x1f2a26]]), vcFlat, gx, 0, -gy);
  }
  // Avenue : autocar urbain (12 m) et camionnette (5,2 m) garés en travers, sans marque ni texte. Géométrie statique fusionnée,
  // couleurs par sommet : caisse, jupe sombre, passages de roue, vitres latérales à montants, portes, pare-brise et lunette dans
  // leur cadre, phares, feux, clignotants, pare-chocs, rétroviseurs, roues à flasque. Construits face +x, tournés en travers (π/2).
  const wheel = (R: number, w: number, x: number, z: number): Part[] => [[cyl(R, R, w, 16).rotateX(Math.PI / 2).translate(x, R, z), 0x1c1c1c], [cyl(R * 0.6, R * 0.6, w + 0.04, 12).rotateX(Math.PI / 2).translate(x, R, z), 0x9da1a4], [cyl(R * 0.2, R * 0.2, w + 0.08, 8).rotateX(Math.PI / 2).translate(x, R, z), 0x55595c]];
  const arch = (R: number, x: number, z: number): Part => [box(R * 2.5, R * 1.3, 0.06, x, R * 1.1, z), 0x2e3134];
  const mirror = (x: number, z: number, y: number, s: number): Part[] => [[box(0.08, 0.08, 0.42, x, y, z + s * 0.2), DARK], [box(0.12, 0.42, 0.2, x, y, z + s * 0.45), DARK], [box(0.03, 0.34, 0.14, x + 0.05, y, z + s * 0.45), 0x8fa0ad]];
  const vLights = (L: number, W: number, y: number, h: number): Part[] => [-1, 1].flatMap((sz): Part[] => [[box(0.05, h, 0.5, L / 2 + 0.01, y, sz * (W / 2 - 0.35)), 0xf2efdc], [box(0.05, h * 0.45, 0.18, L / 2 + 0.01, y, sz * (W / 2 - 0.72)), 0xe59a2c],
    [box(0.05, h, 0.3, -L / 2 - 0.01, y, sz * (W / 2 - 0.25)), RED], [box(0.05, h * 0.5, 0.18, -L / 2 - 0.01, y, sz * (W / 2 - 0.53)), 0xe59a2c]]);
  // Autocar : plancher à 0,55 m, ceinture à 1,45 m, vitres jusqu'à 2,75 m, toit blanc à 3,3 m ; deux portes côté place (+z), roues ∅ 1,1 m.
  { const L = BUS.hh * 2, W = BUS.hw * 2, H = 3.3, BODY = 0x2f6f8e, R = 0.55, ax = [3.6, -2.4];
    const parts: Part[] = [[box(L, 0.9, W, 0, 1.0, 0), BODY], [box(L, 0.1, W + 0.02, 0, 1.45, 0), 0xd6dbdf], [box(L, 1.4, W - 0.14, 0, 2.15, 0), 0x1a2028], [box(L, 0.4, W, 0, H - 0.25, 0), BODY], [box(L - 0.2, 0.12, W - 0.2, 0, H + 0.01, 0), 0xf1f3f4], [box(L - 2.5, 0.16, W - 0.9, 0, H + 0.12, 0), 0xdfe2e5],
      [box(L + 0.06, 0.3, W + 0.06, 0, 0.4, 0), DARK], [box(0.1, 0.42, W + 0.1, L / 2 - 0.02, 0.38, 0), 0x3a3e42], [box(0.1, 0.42, W + 0.1, -L / 2 + 0.02, 0.38, 0), 0x3a3e42],
      // pare-brise et lunette dans leur cadre, bandeau de destination (vide), montants latéraux et portes
      [box(0.06, 1.5, W - 0.3, L / 2, 2.1, 0), 0x12171c], [box(0.06, 0.45, W - 0.5, L / 2 + 0.01, 2.98, 0), 0x0f1316], [box(0.05, 1.3, W - 0.4, -L / 2, 2.15, 0), 0x12171c],
      ...[-1, 1].flatMap((sz): Part[] => [...[-4.2, -2.6, -1.0, 0.6, 2.2, 3.8].map((x): Part => [box(0.1, 1.5, 0.06, x, 2.15, sz * (W / 2 - 0.04)), BODY]), [box(L - 0.3, 0.06, 0.06, 0, 2.9, sz * (W / 2 - 0.04)), 0x3a3e42]]),
      ...[4.1, -0.2].flatMap((x): Part[] => [[box(1.3, 2.3, 0.05, x, 1.7, W / 2 + 0.01), 0x1a2028], [box(0.05, 2.3, 0.07, x, 1.7, W / 2 + 0.01), 0xd6dbdf], [box(1.3, 0.05, 0.07, x, 0.57, W / 2 + 0.01), 0xd6dbdf], [box(1.3, 0.05, 0.07, x, 2.85, W / 2 + 0.01), 0xd6dbdf]]),
      ...ax.flatMap(x => [-1, 1].flatMap((sz): Part[] => [arch(R, x, sz * (W / 2 + 0.005)), ...wheel(R, 0.32, x, sz * (W / 2 - 0.12))])),
      ...vLights(L, W, 0.95, 0.32), ...[-1, 1].flatMap(sz => mirror(L / 2 - 0.25, sz * (W / 2 - 0.05), 2.3, sz))];
    add(colored(parts), vcFlat, BUS.x, 0, -BUS.y, Math.PI / 2);
  }
  // Camionnette : capot court, pare-brise incliné, portes avant vitrées, fourgon tôlé, portes arrière, roues ∅ 0,7 m.
  { const L = VAN.hh * 2, W = VAN.hw * 2, H = 2.3, BODY = 0xe6e8e4, R = 0.35, ax = [1.55, -1.5], cab = L / 2 - 1.6;
    const parts: Part[] = [[box(L - 1.1, H - 0.5, W, -0.55, 0.5 + (H - 0.5) / 2, 0), BODY], [box(1.2, 0.95, W - 0.05, L / 2 - 0.6, 0.95, 0), BODY], [box(1.0, 0.05, W - 0.4, L / 2 - 0.5, 1.43, 0), 0xd4d6d2],
      [new THREE.BoxGeometry(0.06, 1.05, W - 0.3).rotateZ(-0.36).translate(cab + 0.5, 1.9, 0), 0x12171c], [new THREE.BoxGeometry(0.1, 1.15, W - 0.2).rotateZ(-0.36).translate(cab + 0.49, 1.9, 0), 0x3a3e42],
      [box(L - 1.2, 0.03, W + 0.02, -0.6, 1.5, 0), 0xcfd2cf], [box(L - 1.3, 0.1, W - 0.3, -0.65, H + 0.0, 0), 0xf1f3f4], [box(L + 0.04, 0.22, W + 0.04, 0, 0.42, 0), 0x3a3e42],
      [box(0.08, 0.36, W + 0.06, L / 2, 0.42, 0), DARK], [box(0.08, 0.36, W + 0.06, -L / 2, 0.42, 0), DARK], [box(0.3, 0.12, W - 0.3, L / 2 - 0.1, 1.0, 0), 0x2e3134],
      ...[-1, 1].flatMap((sz): Part[] => [[box(1.05, 0.65, 0.05, cab - 0.4, 1.78, sz * (W / 2)), 0x1a2028], [box(0.08, 0.95, 0.07, cab - 1.0, 1.1, sz * (W / 2)), 0xbfc2be], [box(0.08, 1.4, 0.07, cab + 0.15, 1.55, sz * (W / 2)), 0xbfc2be]]),
      [box(0.05, 1.3, 0.08, -L / 2 - 0.01, 1.45, 0), 0xbfc2be], [box(0.05, 0.7, W - 0.5, -L / 2 - 0.01, 1.75, 0), 0x1a2028],
      ...ax.flatMap(x => [-1, 1].flatMap((sz): Part[] => [arch(R, x, sz * (W / 2 + 0.005)), ...wheel(R, 0.22, x, sz * (W / 2 - 0.1))])),
      ...vLights(L, W, 0.85, 0.3), ...[-1, 1].flatMap(sz => mirror(cab + 0.1, sz * (W / 2 - 0.05), 1.65, sz))];
    add(colored(parts), vcFlat, VAN.x, 0, -VAN.y, Math.PI / 2);
  }

  // --- Arbres en alignements (instanciés, teintes variées, dessous assombri) ---
  const crownGeo = (() => {
    const g = mergeGeometries([new THREE.IcosahedronGeometry(3.4, 1).scale(1.05, 0.9, 1).translate(0, 7.6, 0), new THREE.IcosahedronGeometry(2.5, 0).translate(1.8, 6.3, -0.6)])!;
    const p = g.attributes.position, arr = new Float32Array(p.count * 3), r = rng(8);
    for (let i = 0; i < p.count; i++) { const k = THREE.MathUtils.clamp((p.getY(i) - 3.5) / 7, 0.25, 1) * (0.8 + r() * 0.35); arr[i * 3] = k; arr[i * 3 + 1] = k; arr[i * 3 + 2] = k; }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3)); return g;
  })();
  const r = rng(42), trees: THREE.Matrix4[] = [], tcol: number[] = [];
  const outside = (x: number, y: number) => Math.max(Math.abs(x) - WORLD.halfW, Math.abs(y) - WORLD.halfH);
  const real = OSM_TREES.filter(([x, y]) => outside(x, y) > 1.5 && -y < BANK - 2 && !(y > -zF - 2 && Math.abs(x) < WORLD.halfW + 4)).sort((p, q) => outside(p[0], p[1]) - outside(q[0], q[1])).slice(0, 380);
  for (const [x, y] of real) { trees.push(T(x, 0, -y, r() * 6, 0.85 + r() * 0.4)); tcol.push([0x6f9c4f, 0x86ab58, 0x5d8a48, 0x9aae5a][Math.floor(r() * 4)]); }
  const crowns = inst(crownGeo, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), trees);
  const cc = new THREE.Color(); tcol.forEach((c, i) => crowns.setColorAt(i, cc.setHex(c)));
  inst(colored([[new THREE.CylinderGeometry(0.26, 0.42, 5.2, 6, 1, true).translate(0, 2.6, 0), 0x5a4838], [new THREE.CylinderGeometry(0.1, 0.2, 2.6, 4, 1, true).rotateZ(0.7).translate(1.0, 5.6, 0.3), 0x5a4838], [new THREE.CylinderGeometry(0.1, 0.2, 2.6, 4, 1, true).rotateZ(-0.8).rotateY(1.2).translate(-0.6, 5.7, -0.7), 0x5a4838]]), vcFlat, trees);
  // Feuillage : trois cartes croisées à découpe alpha par arbre, teintées comme leur couronne, pour casser la silhouette polygonale
  const leafTex = canvasTex(128, 128, (g, w, h) => { g.clearRect(0, 0, w, h); const r = rng(44);
    for (let i = 0; i < 170; i++) { const x = w / 2 + (r() - 0.5) * w * 0.92, y = h / 2 + (r() - 0.5) * h * 0.92; if (Math.hypot(x - w / 2, y - h / 2) > w * 0.47) continue;
      const v = 150 + Math.floor(r() * 80); g.fillStyle = `rgba(${v - 40},${v},${v - 90},${0.75 + r() * 0.25})`; g.beginPath(); g.ellipse(x, y, 4 + r() * 6, 3 + r() * 4, r() * 3, 0, 7); g.fill(); } });
  const leafGeo = mergeGeometries([0, 1, 2].map(k => new THREE.PlaneGeometry(7.2, 6.4).rotateY(k * Math.PI / 3).translate(0, 7.2, 0)))!;
  const leaves = inst(leafGeo, new THREE.MeshLambertMaterial({ map: leafTex, alphaTest: 0.5, side: THREE.DoubleSide }), trees);
  tcol.forEach((c, i) => leaves.setColorAt(i, cc.setHex(c).multiplyScalar(1.1)));

  const off = new THREE.Vector3();
  return {
    scene,
    setShadows(on) { sun.castShadow = on; },
    setGroundDetail(rich) { groundRich.value = rich ? 1 : 0; },
    props,
    // Renverse un potelet ou un feu dans la direction du choc (dx, dy)
    knockProp(i, dx, dy, now) { const q = props[i]; if (q.down) return; const d = Math.hypot(dx, dy) || 1; q.down = true; q.dx = dx / d; q.dy = dy / d; q.t0 = now; falling.push(i); },
    update(t, px, py) {
      setCarFocus(px, py);
      // L'ombre dynamique ne couvre que les environs du joueur ; elle est recalée sur la grille de texels pour ne pas scintiller
      const texel = 48 / 1024, cx = Math.round(px / texel) * texel, cz = Math.round(-py / texel) * texel;
      sun.target.position.set(cx, 0, cz); off.copy(sunDir).multiplyScalar(80); sun.position.set(cx + off.x, off.y, cz + off.z); sun.target.updateMatrixWorld();
      for (let k = falling.length - 1; k >= 0; k--) {
        const i = falling[k], q = props[i], a = Math.min(1, (t * 1000 - q.t0) / 380), ang = (1 - (1 - a) * (1 - a)) * 1.5;
        fAxis.set(-q.dy, 0, -q.dx).normalize(); fq.setFromAxisAngle(fAxis, ang); fq2.setFromAxisAngle(fUp, q.h); fq.multiply(fq2);
        fPos.set(q.x + q.dx * a * 0.5, 0.06 * a, -(q.y + q.dy * a * 0.5)); dm.compose(fPos, fq, fOne);
        const mesh = q.kind === 0 ? bolMesh : q.kind === 1 ? sigMesh : coneMesh;
        mesh.setMatrixAt(q.kind === 0 ? i : q.kind === 1 ? i - nBol : i - nBol - nSig, dm); mesh.instanceMatrix.needsUpdate = true;
        if (a >= 1) falling.splice(k, 1);
      }
      waterOff.value.set(t * 0.012, t * 0.009, -t * 0.007, t * 0.011); riverWaves.offset.set(t * 0.02, t * 0.05);
      // Jets d'eau : gouttes sur des paraboles, recyclées en boucle
      let n = 0;
      for (const f of fountains) for (let j = 0; j < JETS; j++) for (let k = 0; k < PER; k++) {
        const u = (t * 0.55 + k / PER + j * 0.13) % 1;
        if (j === 0) dm.makeTranslation(f.x + (k % 2 ? 0.25 : -0.25) * u, 7.9 + 5.2 * u * (1 - u) - u * 3.6, -f.y + (k % 3 - 1) * 0.25 * u);
        else { const a = j * Math.PI / 4, rad = (2.2 + u * 5.2) * FS; dm.makeTranslation(f.x + Math.cos(a) * rad, 4.2 + 3.5 * u * (1 - u) - u * 3.3, -f.y + Math.sin(a) * rad); }
        drops.setMatrixAt(n++, dm);
      }
      drops.instanceMatrix.needsUpdate = true;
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

// ---------- Voitures ----------
// Les deux modèles et la flotte instanciée vivent dans `cars.ts` ; `world.update` lui donne la position du joueur pour le niveau de détail.
export { buildCar, buildTraffic, buildCarLights, type CarVisual, type Traffic, type CarLights } from './cars';

// Pièces d'or : disques qui tournent, 1 draw call.
export interface Coins { show(i: number, on: boolean): void; update(t: number): void }
export function buildCoins(scene: THREE.Scene, pts: readonly [number, number][]): Coins {
  const geo = mergeGeometries([new THREE.CylinderGeometry(0.62, 0.62, 0.12, 20).rotateX(Math.PI / 2), new THREE.TorusGeometry(0.62, 0.07, 6, 20)])!;
  const im = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: 0xf5c542, metalness: 1, roughness: 0.22, emissive: 0x7a5200, emissiveIntensity: 0.6 }), pts.length);
  im.frustumCulled = false; scene.add(im);
  const on = pts.map(() => true), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), sc = new THREE.Vector3();
  return {
    show(i, v) { on[i] = v; },
    update(t) { pts.forEach(([x, y], i) => { q.setFromAxisAngle(up, t * 2.4 + i); p.set(x, 1.25 + Math.sin(t * 2 + i) * 0.15, -y); const k = on[i] ? 1 : 0.0001; m4.compose(p, q, sc.set(k, k, k)); im.setMatrixAt(i, m4); }); im.instanceMatrix.needsUpdate = true; },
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
