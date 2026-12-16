// Décor de la place : tout est généré par code (géométrie et textures), aucun fichier externe.
// Artifices de fluidité : ombres du décor peintes dans le sol, une seule petite ombre dynamique qui suit le joueur,
// texture de détail répétée pour la netteté de près, objets répétés instanciés, lointains en silhouettes plates.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BALUSTRADES, BENCHES, BLOCKS, EDGE, EDGE_LAMPS, ISLETS, KIOSKS, SCENERY_LAMPS, inPlaza, laneDist, LANES, makeProps, PLAZA, START_LINE, STATICS, surfaceAt, WORLD, type Lane, type Prop } from '@shared/world';
import { OSM_HORSES, OSM_ISLAND, OSM_REF, OSM_TREES } from '@shared/map-data';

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

function groundTexture(maxSize: number): THREE.CanvasTexture {
  // La place est plus longue (nord-sud) que large : le grand côté de la texture suit l'axe y.
  const H = Math.min(3072, maxSize), W = Math.round(H * WORLD.halfW / WORLD.halfH / 4) * 4;
  return canvasTex(W, H, g0 => {
    let g = g0; const s = W / (WORLD.halfW * 2);
    const X = (x: number) => (x + WORLD.halfW) * s, Y = (y: number) => (WORLD.halfH - y) * s;
    const poly = (pts: readonly [number, number][]) => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y))); g.closePath(); };
    // Trace une ligne parallèle à l'axe d'une voie, décalée de d mètres vers la gauche du sens de marche ; `keep` permet de
    // l'interrompre : la ligne est alors tracée en tronçons, et les tronçons de moins de 12 m (bouts isolés) sont abandonnés.
    const lane = (l: Lane, d: number, keep?: (x: number, y: number, i: number) => boolean) => {
      g.beginPath(); let run: number[] = [];
      const flush = () => { if (run.length >= (keep ? 24 : 4)) for (let q = 0; q < run.length; q += 2) q ? g.lineTo(run[q], run[q + 1]) : g.moveTo(run[q], run[q + 1]); run = []; };
      for (let k = 0; k <= l.n; k += 2) {
        const i = k % l.n, x = l.x[i] - Math.sin(l.h[i]) * d, y = l.y[i] + Math.cos(l.h[i]) * d;
        if (keep && !keep(x, y, i)) flush(); else run.push(X(x), Y(y));
      }
      flush();
    };
    // Aires dallées (trottoirs, refuges, anciens fossés, terre-plein) : elles sont surélevées. La bordure de granit est peinte avec
    // son ombre portée côté opposé au soleil et son chant éclairé côté soleil, puis le dallage. Le dessus de la bordure est tracé net
    // par le shader du sol, à la limite entre pavés et dalles du canal alpha (une bande peinte ici serait floue de près).
    const slabs: (() => void)[] = [];
    const slab = (path: () => void, fill: string, step: number, alpha: number) => {
      slabs.push(path);
      g.save(); g.lineJoin = 'round';
      g.translate(SH.dx * 0.5 * s, -SH.dy * 0.5 * s); g.lineWidth = 1.5 * s; g.strokeStyle = 'rgba(40,30,60,0.10)'; path(); g.stroke();
      g.translate(-SH.dx * 0.25 * s, SH.dy * 0.25 * s); g.lineWidth = 0.6 * s; g.strokeStyle = 'rgba(36,26,60,0.34)'; path(); g.stroke();
      g.translate(-SH.dx * 0.42 * s, SH.dy * 0.42 * s); g.lineWidth = 0.34 * s; g.strokeStyle = 'rgba(255,236,200,0.5)'; path(); g.stroke();
      g.restore();
      g.fillStyle = fill; path(); g.fill(); g.save(); g.clip(); joints(step, alpha);
      g.lineWidth = 2.4 * s; g.strokeStyle = 'rgba(96,78,60,0.10)'; path(); g.stroke();                  // salissure au pied de la bordure
      g.restore();
    };
    const joints = (step: number, alpha: number) => { g.lineWidth = 1; g.strokeStyle = `rgba(130,108,76,${alpha})`;
      for (let x = -WORLD.halfW; x <= WORLD.halfW; x += step) { g.beginPath(); g.moveTo(X(x), 0); g.lineTo(X(x), H); g.stroke(); }
      for (let y = -WORLD.halfH; y <= WORLD.halfH; y += step) { g.beginPath(); g.moveTo(0, Y(y)); g.lineTo(W, Y(y)); g.stroke(); } };
    g.fillStyle = '#928d88'; g.fillRect(0, 0, W, H);                                              // chaussée pavée partout
    // Demi-place piétonne de l'est : toujours pavée (c'est le revêtement relevé), mais sans la patine sombre de la circulation,
    // et dallée en grands carreaux clairs posés en biais, bordée d'un bandeau de pierre là où elle touche la chaussée
    g.fillStyle = '#b9ae9b'; poly(PLAZA); g.fill();
    g.save(); g.clip(); g.lineWidth = Math.max(1, 0.14 * s);
    for (let k = -420; k <= 420; k += 6) for (const [dx, col] of [[1, 'rgba(120,100,74,0.30)'], [-1, 'rgba(255,248,232,0.22)']] as [number, string][]) {
      g.strokeStyle = col; g.beginPath(); g.moveTo(X(k - 400 * dx), Y(-400)); g.lineTo(X(k + 400 * dx), Y(400)); g.stroke(); }
    g.restore();
    g.lineWidth = 0.9 * s; g.strokeStyle = '#d8ccb2'; g.lineJoin = 'round'; poly(PLAZA); g.stroke();
    // Trottoirs du pourtour, ouverts devant la rue Royale, le pont, la grille des Tuileries et l'avenue
    const walks: [number, number, number, number][] = [
      [-WORLD.halfW, -EDGE.royaleHalf, EDGE.north, WORLD.halfH], [EDGE.royaleHalf, WORLD.halfW, EDGE.north, WORLD.halfH],
      [-WORLD.halfW, -EDGE.bridgeHalf, -WORLD.halfH, EDGE.south], [EDGE.bridgeHalf, WORLD.halfW, -WORLD.halfH, EDGE.south],
      [EDGE.east, WORLD.halfW, EDGE.gateHalf, WORLD.halfH], [EDGE.east, WORLD.halfW, -WORLD.halfH, -EDGE.gateHalf],
      [-WORLD.halfW, EDGE.west, EDGE.avenueHalf, WORLD.halfH], [-WORLD.halfW, EDGE.west, -WORLD.halfH, -EDGE.avenueHalf],
    ];
    const walkPath = () => { g.beginPath(); for (const [x0, x1, y0, y1] of walks) g.rect(X(x0), Y(y1), (x1 - x0) * s, (y1 - y0) * s); };
    slab(walkPath, '#d6c6a4', 3, 0.25);
    // Chaussées ouvertes aux voitures. Usure : bandes plus sombres là où passent les roues ; lignes de files en pointillés de
    // part et d'autre de chaque voie, interrompues dans les virages serrés, près des bordures et là où l'autre voie les trace déjà.
    g.lineWidth = 2.2 * s; g.strokeStyle = 'rgba(30,28,34,0.10)';
    for (const l of LANES) for (const d of [-0.8, 0.8]) { lane(l, d); g.stroke(); }
    g.setLineDash([3 * s, 5 * s]); g.lineWidth = 0.22 * s; g.strokeStyle = 'rgba(245,240,225,0.7)';
    const onRoad = (x: number, y: number) => surfaceAt(x, y) === 'road' && !inPlaza(x, y);
    LANES.forEach((l, li) => { for (const d of [-3, 3]) {
      lane(l, d, (x, y, i) => l.vmax[i] > 7.5 && onRoad(x + 1.5, y) && onRoad(x - 1.5, y) && onRoad(x, y + 1.5) && onRoad(x, y - 1.5)
        && LANES.every((o, oi) => oi === li ? true : oi < li ? laneDist(o, x, y) > 4.6 : laneDist(o, x, y) > 2));
      g.stroke();
    } });
    g.setLineDash([]);
    // Passages piétons : dans l'ouverture ouest de l'axe (Champs-Élysées) et en travers de la chaussée au nord du terre-plein.
    // Pas de passage au sud (le demi-tour de la boucle intérieure s'y fait) ; aucun marquage sur la demi-place piétonne.
    g.fillStyle = 'rgba(245,240,225,0.8)';
    for (let i = -7; i <= 7; i++) g.fillRect(X(-73) - 2.5 * s, Y(i * 1.6) - 0.35 * s, 5 * s, 0.7 * s);
    for (let i = -11; i <= 11; i++) if (!inPlaza(i * 1.6 + 1.5, 121)) g.fillRect(X(i * 1.6) - 0.35 * s, Y(121) - 2.5 * s, 0.7 * s, 5 * s);
    // Refuges et terre-pleins secondaires (contours réels), même dallage que les trottoirs
    for (const b of ISLETS) slab(() => poly(b), '#d6c6a4', 3, 0.25);
    // Anciens fossés : huit aires dallées aux angles (contours réels)
    for (const b of BLOCKS) slab(() => poly(b), '#dbcba8', 2.5, 0.28);
    // Terre-plein central dallé (contour réel)
    slab(() => poly(OSM_ISLAND), '#e0d0ac', 2, 0.35);
    g.save(); poly(OSM_ISLAND); g.clip();
    g.strokeStyle = 'rgba(150,120,80,0.5)'; g.lineWidth = 0.6 * s;                                // motif autour de l'obélisque
    g.beginPath(); g.arc(X(0), Y(0), 9 * s, 0, 7); g.stroke(); g.beginPath(); g.arc(X(0), Y(0), 13.5 * s, 0, 7); g.stroke();
    g.restore();
    // Regards de fonte et reprises de pavage sur la chaussée ; grandes taches claires et sombres partout (le sol n'est jamais uniforme)
    { const r = rng(77);
      for (let i = 0; i < 26; i++) { const x = (r() * 2 - 1) * WORLD.halfW, y = (r() * 2 - 1) * WORLD.halfH, w = 3 + r() * 8, h = 2 + r() * 5;
        if (surfaceAt(x, y) !== 'road' || surfaceAt(x + w, y + h) !== 'road') continue;
        g.fillStyle = r() > 0.5 ? 'rgba(60,56,60,0.10)' : 'rgba(225,215,200,0.10)'; g.fillRect(X(x), Y(y + h), w * s, h * s); }
      for (let i = 0; i < 90; i++) { const x = (r() * 2 - 1) * WORLD.halfW, y = (r() * 2 - 1) * WORLD.halfH;
        if (surfaceAt(x, y) !== 'road' || surfaceAt(x + 1, y + 1) !== 'road' || surfaceAt(x - 1, y - 1) !== 'road') continue;
        g.fillStyle = 'rgba(84,80,80,0.8)'; g.beginPath(); g.arc(X(x), Y(y), 0.36 * s, 0, 7); g.fill();
        g.strokeStyle = 'rgba(120,112,104,0.9)'; g.lineWidth = Math.max(1, 0.07 * s); g.stroke(); }
      // deux échelles : nappes de 2 à 10 m, et taches de 0,5 à 2,7 m qui cassent la répétition du motif de pavés (3,2 m)
      for (let i = 0; i < 1500; i++) { const big = i < 180, x = r() * W, y = r() * H, rad = (big ? 2 + r() * 8 : 0.5 + r() * 2.2) * s, a = big ? 0.055 + r() * 0.07 : 0.035 + r() * 0.055, gr = g.createRadialGradient(x, y, 0, x, y, rad);
        const c = r() > 0.55 ? '58,50,58' : '250,238,214'; gr.addColorStop(0, `rgba(${c},${a})`); gr.addColorStop(1, `rgba(${c},0)`);
        g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); } }
    // Ligne de départ à damier
    const n = 14, cw = (START_LINE.x1 - START_LINE.x0) / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) {
      g.fillStyle = (i + j) % 2 ? '#f6f1e6' : '#2a2233';
      g.fillRect(X(START_LINE.x0 + i * cw), Y(1.6 - j * 1.6), cw * s + 1, 1.6 * s + 1);
    }
    speckle(g, W, H, 16000, 0.03, 7);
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
    // Canal alpha = nature du sol, lu par le shader : 1 = pavés (relief de pavés), 0,5 = dalles sciées (grain fin, sans relief)
    const mk = document.createElement('canvas'); mk.width = W / 4; mk.height = H / 4;
    const real = g; g = mk.getContext('2d')!; g.scale(0.25, 0.25); g.fillStyle = '#000'; for (const path of slabs) { path(); g.fill(); } g = real;
    g.globalCompositeOperation = 'destination-out'; g.globalAlpha = 0.5; g.drawImage(mk, 0, 0, W, H); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    mk.width = mk.height = 0;
  });
}

// Bruit de valeur périodique (cells × cells mailles sur N × N pixels), dans [0, 1].
function tileNoise(N: number, cells: number, seed: number, cy = cells): Float32Array {
  const r = rng(seed), lat = Float32Array.from({ length: cells * cy }, () => r()), out = new Float32Array(N * N), k = cells / N, ky = cy / N;
  for (let y = 0; y < N; y++) { const fy = y * ky, y0 = Math.floor(fy), ty = fy - y0, sy = ty * ty * (3 - 2 * ty), ya = (y0 % cy) * cells, yb = ((y0 + 1) % cy) * cells;
    for (let x = 0; x < N; x++) { const fx = x * k, x0 = Math.floor(fx), tx = fx - x0, sx = tx * tx * (3 - 2 * tx), xa = x0 % cells, xb = (x0 + 1) % cells;
      out[y * N + x] = (lat[ya + xa] * (1 - sx) + lat[ya + xb] * sx) * (1 - sy) + (lat[yb + xa] * (1 - sx) + lat[yb + xb] * sx) * sy; } }
  return out;
}
function dataTex(data: Uint8Array, N: number, aniso = 8): THREE.DataTexture {
  const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true; return t;
}

// Détail du sol, répété tous les SETT_TILE mètres. Rouge : teinte des pavés (0,5 = neutre, multipliée par 2 dans le shader) ; vert et bleu :
// pente du relief des pavés (normale) ; alpha : grain fin des dalles sciées. Une seule lecture de texture par pixel pour les quatre.
const SETT_TILE = 3.2;
const NEAR_TREES = 110, TREE_CARDS = 10;   // arbres à 3 lobes, et nombre de cartes de feuillage par arbre ; les autres n'ont qu'un lobe et 4 cartes
function settTexture(): THREE.DataTexture {
  const N = 512, cols = 20, rows = 28, cw = N / cols, ch = N / rows, r = rng(3);       // pavés de 16 × 11,4 cm
  const H = new Float32Array(N * N), out = new Uint8Array(N * N * 4), lump = tileNoise(N, 64, 5), mid = tileNoise(N, 16, 6);
  const tone = new Float32Array(cols * rows), top = new Float32Array(cols * rows), tx = new Float32Array(cols * rows), ty = new Float32Array(cols * rows), off = new Float32Array(rows);
  for (let j = 0; j < rows; j++) { off[j] = ((j % 2) * 0.5 + (r() - 0.5) * 0.24) * cw;
    for (let i = 0; i < cols; i++) { const k = j * cols + i, v = r(); tone[k] = 0.5 + (r() - 0.5) * 0.12 + (v - 0.5) * 0.05; top[k] = 0.8 + r() * 0.2; tx[k] = (r() - 0.5) * 0.16; ty[k] = (r() - 0.5) * 0.16; } }
  for (let y = 0; y < N; y++) { const j = Math.floor(y / ch), v = ((y - j * ch) / ch * 2 - 1) * 1.14;
    for (let x = 0; x < N; x++) {
      const fx = (x - off[j] + N) % N, i = Math.floor(fx / cw) % cols, u = ((fx - i * cw) / cw * 2 - 1) * 1.1, k = j * cols + i, p = y * N + x;
      const q = Math.sqrt(Math.sqrt(u * u * u * u + v * v * v * v)), e = Math.min(1, Math.max(0, (1 - q) / 0.3)), dome = e * e * (3 - 2 * e), n = r();
      H[p] = q < 1 ? dome * (top[k] + tx[k] * u + ty[k] * v) + (lump[p] - 0.5) * 0.14 * dome : (lump[p] - 0.5) * 0.08;
      const a = q < 1 ? (tone[k] + (mid[p] - 0.5) * 0.08 + (n - 0.5) * 0.07) * (0.86 + 0.14 * dome) : 0.27 + n * 0.08;
      out[p * 4] = Math.max(0, Math.min(255, a * 255));
      out[p * 4 + 3] = (0.5 + (n - 0.5) * 0.11 + (lump[p] - 0.5) * 0.09 + (mid[p] - 0.5) * 0.1) * 255;
    } }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const p = y * N + x, dx = H[y * N + (x + 1) % N] - H[y * N + (x + N - 1) % N], dy = H[((y + 1) % N) * N + x] - H[((y + N - 1) % N) * N + x];
    out[p * 4 + 1] = Math.max(0, Math.min(255, 128 - dx * 130)); out[p * 4 + 2] = Math.max(0, Math.min(255, 128 - dy * 130)); }
  return dataTex(out, N, 4);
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

// Une travée du soubassement (512 × 640, dessinée en unités de 256 × 320) : bossages en relief peint (arête claire en haut, joint sombre),
// claveaux rayonnants et clé autour de l'arcade, imposte, plinthe. Le vide de l'arcade est un vrai trou dans la géométrie.
function arcadeTexture(): THREE.CanvasTexture {
  const t = canvasTex(512, 640, g => {
    g.scale(2, 2); const w = 256, h = 320, ax = w / 2, aw = 70, cy = 110;
    stoneBase(g, w, h, '#d2be94'); speckle(g, w, h, 1400, 0.03, 4);
    const r = rng(41);
    for (let j = 0; j < 16; j++) for (let i = -1; i < 4; i++) { const x = (i + (j % 2) * 0.5) * 80, y = j * 20; g.fillStyle = `rgba(${r() > 0.5 ? '255,244,214' : '96,74,44'},${0.03 + r() * 0.06})`; g.fillRect(x, y, 80, 20);
      g.fillStyle = 'rgba(74,54,30,0.5)'; g.fillRect(x, y, 80, 1.6); g.fillRect(x, y, 1.6, 20); g.fillStyle = 'rgba(255,246,222,0.42)'; g.fillRect(x + 1.6, y + 1.6, 78, 1.4); g.fillRect(x + 1.6, y + 1.6, 1.4, 18); }
    // Claveaux
    g.save(); g.beginPath(); g.arc(ax, cy, aw + 30, Math.PI, 0); g.arc(ax, cy, aw, 0, Math.PI, true); g.closePath(); g.fillStyle = '#d9c8a0'; g.fill(); g.clip();
    for (let k = 0; k <= 12; k++) { const a = Math.PI + k * Math.PI / 12; g.strokeStyle = 'rgba(74,54,30,0.5)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(ax + Math.cos(a) * aw, cy + Math.sin(a) * aw); g.lineTo(ax + Math.cos(a) * (aw + 32), cy + Math.sin(a) * (aw + 32)); g.stroke();
      g.strokeStyle = 'rgba(255,246,222,0.4)'; g.beginPath(); g.moveTo(ax + Math.cos(a + 0.02) * aw, cy + Math.sin(a + 0.02) * aw); g.lineTo(ax + Math.cos(a + 0.02) * (aw + 32), cy + Math.sin(a + 0.02) * (aw + 32)); g.stroke(); }
    g.restore();
    g.strokeStyle = 'rgba(74,54,30,0.55)'; g.lineWidth = 1.6; g.beginPath(); g.arc(ax, cy, aw + 30, Math.PI, 0); g.stroke();
    g.fillStyle = '#e4d4ae'; g.beginPath(); g.moveTo(ax - 9, cy - aw + 2); g.lineTo(ax - 14, cy - aw - 38); g.lineTo(ax + 14, cy - aw - 38); g.lineTo(ax + 9, cy - aw + 2); g.closePath(); g.fill(); g.stroke();
    // Piédroits, imposte, plinthe, ombre sous le bandeau
    g.fillStyle = '#dccba4'; g.fillRect(ax - aw - 9, cy, 9, h - cy); g.fillRect(ax + aw, cy, 9, h - cy);
    g.fillStyle = '#e6d6b0'; g.fillRect(0, cy - 5, ax - aw, 8); g.fillRect(ax + aw, cy - 5, w, 8); g.fillStyle = 'rgba(60,42,26,0.4)'; g.fillRect(0, cy + 3, ax - aw, 3); g.fillRect(ax + aw, cy + 3, w, 3);
    g.fillStyle = '#17131c'; g.beginPath(); g.moveTo(ax - aw, h); g.lineTo(ax - aw, cy); g.arc(ax, cy, aw, Math.PI, 0); g.lineTo(ax + aw, h); g.closePath(); g.fill();
    g.fillStyle = 'rgba(120,100,76,0.45)'; g.fillRect(0, h - 22, w, 22); g.fillStyle = 'rgba(255,246,222,0.4)'; g.fillRect(0, h - 22, w, 1.5);
    const ao = g.createLinearGradient(0, h - 60, 0, h); ao.addColorStop(0, 'rgba(40,25,40,0)'); ao.addColorStop(1, 'rgba(40,25,40,0.34)'); g.fillStyle = ao; g.fillRect(0, h - 60, w, 60);
    const top = g.createLinearGradient(0, 0, 0, 26); top.addColorStop(0, 'rgba(30,20,40,0.42)'); top.addColorStop(1, 'rgba(30,20,40,0)'); g.fillStyle = top; g.fillRect(0, 0, w, 26);
  });
  t.wrapS = THREE.RepeatWrapping; return t;
}
// Fond de la galerie, derrière les arcades : mur dans l'ombre, porte-fenêtre à petits carreaux éclairée de l'intérieur.
function galleryTexture(): THREE.CanvasTexture {
  const t = canvasTex(256, 320, (g, w, h) => {
    stoneBase(g, w, h, '#8d7f69', 6);
    g.strokeStyle = 'rgba(40,30,24,0.35)'; g.lineWidth = 2; for (let y = 0; y <= h; y += 40) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    g.fillStyle = '#a3957c'; g.fillRect(70, 92, 116, h); g.fillStyle = '#2a2220'; g.fillRect(80, 102, 96, h);
    const gl = g.createLinearGradient(0, 102, 0, 250); gl.addColorStop(0, 'rgba(255,196,110,0.75)'); gl.addColorStop(1, 'rgba(255,170,90,0.3)'); g.fillStyle = gl; g.fillRect(86, 108, 84, 150);
    g.strokeStyle = '#2a2220'; g.lineWidth = 3; g.beginPath(); g.moveTo(128, 102); g.lineTo(128, h); for (let y = 145; y < 260; y += 38) { g.moveTo(84, y); g.lineTo(172, y); } g.stroke();
    const sh = g.createLinearGradient(0, 0, 0, h); sh.addColorStop(0, 'rgba(14,8,20,0.62)'); sh.addColorStop(0.5, 'rgba(14,8,20,0.3)'); sh.addColorStop(1, 'rgba(14,8,20,0.12)'); g.fillStyle = sh; g.fillRect(0, 0, w, h);
  });
  t.wrapS = THREE.RepeatWrapping; return t;
}

// Une travée de l'étage noble : mur (sombre s'il est en retrait derrière la colonnade), haute fenêtre et mezzanine.
function loggiaTexture(dark: boolean, k = 2): THREE.CanvasTexture {
  const t = canvasTex(256 * k, 512 * k, g => {
    g.scale(k, k); const w = 256, h = 512;
    stoneBase(g, w, h, dark ? '#a8946f' : '#d6c298', 4);
    g.fillStyle = 'rgba(70,50,30,0.22)'; for (let y = 34; y < 470; y += 31) g.fillRect(0, y, w, 1.2);                    // assises
    g.fillStyle = 'rgba(255,246,222,0.2)'; for (let y = 34; y < 470; y += 31) g.fillRect(0, y + 1.2, w, 1);
    const win = (y: number, hh: number, ww: number, arch: boolean) => {
      g.fillStyle = 'rgba(40,26,20,0.3)'; g.fillRect(w / 2 - ww / 2 - 7, y - 5, ww + 20, hh + 16);                        // ombre portée du chambranle
      g.fillStyle = '#e6d6b0'; g.fillRect(w / 2 - ww / 2 - 9, y - 9, ww + 18, hh + 14);
      g.fillStyle = '#f2e6c6'; g.fillRect(w / 2 - ww / 2 - 9, y - 9, ww + 18, 2); g.fillRect(w / 2 - ww / 2 - 9, y - 9, 2, hh + 14);
      g.fillStyle = '#eadbb6'; g.fillRect(w / 2 - ww / 2 - 14, y + hh + 5, ww + 28, 6); g.fillStyle = 'rgba(50,34,22,0.4)'; g.fillRect(w / 2 - ww / 2 - 14, y + hh + 11, ww + 28, 3);
      const gl = g.createLinearGradient(0, y, 0, y + hh); gl.addColorStop(0, '#2b3a4d'); gl.addColorStop(0.6, '#465a6c'); gl.addColorStop(1, '#27303c');
      g.fillStyle = gl; g.fillRect(w / 2 - ww / 2, y, ww, hh);
      if (arch) { g.fillStyle = '#e6d6b0'; g.beginPath(); g.moveTo(w / 2 - ww / 2 - 16, y - 9); g.lineTo(w / 2, y - 34); g.lineTo(w / 2 + ww / 2 + 16, y - 9); g.closePath(); g.fill(); }
      g.strokeStyle = 'rgba(235,225,200,0.8)'; g.lineWidth = 3; g.beginPath(); g.moveTo(w / 2, y); g.lineTo(w / 2, y + hh);
      for (let k = 1; k < 4; k++) { g.moveTo(w / 2 - ww / 2, y + hh * k / 4); g.lineTo(w / 2 + ww / 2, y + hh * k / 4); } g.stroke();
      g.fillStyle = 'rgba(255,236,190,0.18)'; g.fillRect(w / 2 - ww / 2, y, ww * 0.45, hh);
      const rv = g.createLinearGradient(0, y, 0, y + 16); rv.addColorStop(0, 'rgba(10,8,16,0.6)'); rv.addColorStop(1, 'rgba(10,8,16,0)'); g.fillStyle = rv; g.fillRect(w / 2 - ww / 2, y, ww, 16);   // embrasure
      if (arch) { g.fillStyle = 'rgba(50,34,22,0.4)'; g.fillRect(w / 2 - ww / 2 - 16, y - 9, ww + 32, 2.5); }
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

// Ondes de l'eau : somme de sinus à nombres d'onde entiers, donc raccord parfait d'une répétition à l'autre.
function waveNormals(): THREE.CanvasTexture {
  const N = 256, K = Math.PI * 2 / N, W: [number, number, number, number][] = [[2, 1, 1, 0], [-1, 3, 0.7, 1.3], [3, -2, 0.55, 2.1], [5, 3, 0.35, 0.4], [-4, 6, 0.3, 4.2], [8, -5, 0.2, 3.3], [-9, -7, 0.16, 5.1], [13, 4, 0.1, 0.9]];
  const t = canvasTex(N, N, (g, w, h) => {
    const img = g.createImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let dx = 0, dy = 0; for (const [a, b, amp, ph] of W) { const c = Math.cos((a * x + b * y) * K + ph) * amp; dx += c * a; dy += c * b; }
      const i = (y * w + x) * 4; img.data[i] = 128 + dx * 14; img.data[i + 1] = 128 + dy * 14; img.data[i + 2] = 255; img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
  }, false);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

// Filets d'eau : traînées blanches verticales sur fond transparent, raccordées dans les deux sens ; la texture défile le long des jets.
function streakTexture(): THREE.CanvasTexture {
  const t = canvasTex(64, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h); const r = rng(31);
    for (let i = 0; i < 64; i++) { const x = r() * w, y = r() * h, ww = 1 + r() * 2.6, len = 50 + r() * 170, a = 0.2 + r() * 0.5;
      for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) { const gr = g.createLinearGradient(0, y + oy, 0, y + oy + len);
        gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.25, `rgba(255,255,255,${a})`); gr.addColorStop(0.7, `rgba(240,250,255,${a * 0.8})`); gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gr; g.fillRect(x + ox, y + oy, ww, len); } }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

// Matière des objets du décor, répétée tous les 2,4 m en coordonnées du monde. Rouge : grain et taches ; vert : joints d'appareil
// (assises de 40 cm, joints verticaux décalés, teinte par bloc) ; bleu : coulures verticales.
let _stone: THREE.DataTexture | null = null;
function stoneTexture(): THREE.DataTexture {
  if (_stone) return _stone;
  const N = 256, r = rng(17), out = new Uint8Array(N * N * 4), fine = tileNoise(N, 64, 12), mid = tileNoise(N, 16, 13), big = tileNoise(N, 4, 14), run = tileNoise(N, 64, 15, 3);
  const course = N / 6, half = N / 2, blockTone = Float32Array.from({ length: 12 }, () => 0.95 + r() * 0.1);
  for (let y = 0; y < N; y++) { const j = Math.floor(y / course), dy = Math.min(y - j * course, (j + 1) * course - y), ox = (j % 2) * half / 2;
    for (let x = 0; x < N; x++) { const p = y * N + x, fx = (x + ox) % N, i = Math.floor(fx / half), dxj = Math.min(fx - i * half, (i + 1) * half - fx), d = Math.min(dy, dxj);
      out[p * 4] = Math.max(0, Math.min(255, (0.5 + (r() - 0.5) * 0.14 + (fine[p] - 0.5) * 0.2 + (mid[p] - 0.5) * 0.26 + (big[p] - 0.5) * 0.24) * 255));
      out[p * 4 + 1] = (1 - 0.26 * Math.exp(-d * d / 0.8)) * blockTone[j * 2 + i] * 0.8 * 255;
      out[p * 4 + 2] = Math.max(0, Math.min(255, (0.5 + (run[p] - 0.5) * 0.9 + (fine[p] - 0.5) * 0.2) * 255)); out[p * 4 + 3] = 255; } }
  return _stone = dataTex(out, N, 1);
}
// Ajoute à un matériau à couleurs de sommets la matière ci-dessus (projetée selon la normale du sommet, sans coordonnées de texture ni dérivées), des joints
// d'appareil si `joint` vaut 1, et un pied assombri : les objets ne sont plus des aplats et paraissent posés sur le sol.
function weather<M extends THREE.Material>(mat: M, joint: number, grain = 1, facets = false): M {
  mat.userData.weather = true; mat.userData.facets = facets;
  mat.onBeforeCompile = sh => {
    sh.uniforms.stoneMap = { value: stoneTexture() }; sh.uniforms.uStone = { value: new THREE.Vector2(joint, grain) };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWPos;\nvarying vec3 vWN;')
      .replace('#include <project_vertex>', `#include <project_vertex>
	vec4 wp4 = vec4( transformed, 1.0 );
#ifdef USE_INSTANCING
	wp4 = instanceMatrix * wp4;
#endif
	vWPos = ( modelMatrix * wp4 ).xyz;
	mat3 wm3 = mat3( modelMatrix );
#ifdef USE_INSTANCING
	wm3 = wm3 * mat3( instanceMatrix );
#endif
	vWN = wm3 * objectNormal;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWPos;\nvarying vec3 vWN;\nuniform sampler2D stoneMap;\nuniform vec2 uStone;')
      .replace('#include <color_fragment>', `#include <color_fragment>
	vec3 wn = abs( vWN );
	float wall = step( wn.y, 1.33 * max( wn.x, wn.z ) );
	vec2 suv = wall < 0.5 ? vWPos.xz : ( wn.x > wn.z ? vWPos.zy : vWPos.xy );
	vec4 st = texture2D( stoneMap, suv * 0.4167 );
	diffuseColor.rgb *= ( 1.0 + ( st.r - 0.5 ) * 0.9 * uStone.y ) * mix( 1.0, st.g * 1.25, uStone.x * wall ) * ( 1.0 + ( st.b - 0.5 ) * 0.4 * wall * uStone.y );
	diffuseColor.rgb *= mix( 0.66, 1.0, smoothstep( 0.0, 0.8, vWPos.y ) );`);
  };
  return mat;
}

// Feuillage. Moitié haute de l'image : une touffe de feuilles sur fond transparent (cartes) ; moitié basse : masse de feuilles opaque,
// raccordée horizontalement (cœur de la couronne). Tons proches du blanc : la teinte vient de la couleur d'instance.
function leaves(g: G, n: number, at: (r: () => number) => [number, number], w: number, seed: number, size = 1): void {
  const r = rng(seed);
  for (let i = 0; i < n; i++) { const [x, y] = at(r), v = r(), l = 135 + Math.floor(v * 120), a = r() * 3.14, rx = (5 + r() * 5) * size, ry = (2.5 + r() * 2.5) * size;
    g.fillStyle = `rgb(${Math.floor(l * 0.93)},${l},${Math.floor(l * 0.78)})`;
    for (const ox of x < 12 ? [0, w] : x > w - 12 ? [0, -w] : [0]) { g.beginPath(); g.ellipse(x + ox, y, rx, ry, a, 0, 7); g.fill(); } }
}
function foliageTexture(): THREE.CanvasTexture {
  const t = canvasTex(512, 512, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.save(); g.beginPath(); g.rect(0, h / 2 + 8, w, h / 2 - 8); g.clip(); g.fillStyle = '#74895f'; g.fillRect(0, h / 2, w, h / 2);
    leaves(g, 3800, r => [r() * w, h / 2 + r() * h / 2], w, 51, 0.58); g.restore();
    g.save(); g.beginPath(); g.rect(4, 4, w - 8, h / 2 - 12); g.clip();
    const blob = (cx: number, cy: number, rad: number, n: number, seed: number) => leaves(g, n, r => { const a = r() * 6.283, d = Math.sqrt(r()) * rad; return [cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.8]; }, 9999, seed, 1.25);
    const r = rng(52); blob(w / 2, h / 4, 78, 420, 53);
    for (let i = 0; i < 9; i++) { const a = i * 0.7 + r(), d = 70 + r() * 28; blob(w / 2 + Math.cos(a) * d * 1.9, h / 4 + Math.sin(a) * d * 0.8, 26 + r() * 20, 90, 60 + i); }
    g.restore();
  });
  t.anisotropy = 2; return t;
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
// Forme organique lisse (sculptures) : anneaux le long d'une courbe passant par les points [x, y, z, rayon, élargissement latéral],
// normales lissées, bouts fermés. `side` donne l'axe latéral (perpendiculaire au plan de la courbe).
type SP = [number, number, number, number, number?];
function sweep(pts: SP[], seg = 6, side: [number, number, number] = [0, 0, 1], steps = 2): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], p[2]))), N = (pts.length - 1) * steps, pos: number[] = [], idx: number[] = [];
  const P = new THREE.Vector3(), Tg = new THREE.Vector3(), U = new THREE.Vector3(), V = new THREE.Vector3(), S = new THREE.Vector3(...side);
  for (let i = 0; i <= N; i++) { const t = i / N, f = i / steps, a = Math.min(pts.length - 2, Math.floor(f)), k = f - a, p = pts[a], q = pts[a + 1], r = p[3] + (q[3] - p[3]) * k, fl = (p[4] ?? 1) + ((q[4] ?? 1) - (p[4] ?? 1)) * k;
    curve.getPoint(t, P); curve.getTangent(t, Tg); U.copy(S).addScaledVector(Tg, -S.dot(Tg)).normalize(); V.crossVectors(Tg, U);
    if (i === 0) pos.push(P.x - Tg.x * r * 0.6, P.y - Tg.y * r * 0.6, P.z - Tg.z * r * 0.6);
    for (let j = 0; j < seg; j++) { const an = j / seg * Math.PI * 2, cu = Math.cos(an) * r * fl, cv = Math.sin(an) * r; pos.push(P.x + U.x * cu + V.x * cv, P.y + U.y * cu + V.y * cv, P.z + U.z * cu + V.z * cv); }
    if (i === N) pos.push(P.x + Tg.x * r * 0.6, P.y + Tg.y * r * 0.6, P.z + Tg.z * r * 0.6); }
  const end = 1 + (N + 1) * seg;
  for (let j = 0; j < seg; j++) { const j1 = (j + 1) % seg; idx.push(0, 1 + j1, 1 + j, end, 1 + N * seg + j, 1 + N * seg + j1);
    for (let i = 0; i < N; i++) { const a = 1 + i * seg + j, b = 1 + i * seg + j1, c = a + seg, d = b + seg; idx.push(a, b, d, a, d, c); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// Figure assise (avant = +x), 1,66 m, sur un siège ; sert aux fontaines (bronze) et, agrandie, aux statues des pavillons (marbre)
function seated(c: number, seat: number): Part[] {
  const Z: [number, number, number] = [0, 0, 1];
  return [[cyl(0.46, 0.56, 0.36, 7, 0, 0.18, 0), seat],
    [sweep([[0.02, 0.38, 0, 0.2, 1.45], [-0.04, 0.66, 0, 0.17, 1.35], [-0.05, 0.98, 0, 0.19, 1.55], [-0.01, 1.2, 0, 0.15, 1.7], [0.02, 1.33, 0, 0.07, 1]], 7, Z), c],
    [sweep([[0.03, 1.4, 0, 0.1, 0.9], [0.05, 1.52, 0, 0.135, 0.92], [0.04, 1.66, 0, 0.09, 0.95]], 6, Z), c],
    ...[-1, 1].flatMap((sg): Part[] => [
      [sweep([[0.02, 0.5, sg * 0.15, 0.15], [0.36, 0.56, sg * 0.19, 0.14], [0.64, 0.56, sg * 0.2, 0.105], [0.7, 0.3, sg * 0.19, 0.085], [0.72, 0.1, sg * 0.18, 0.06], [0.86, 0.05, sg * 0.18, 0.05]], 5, Z), c],
      [sweep([[-0.01, 1.17, sg * 0.27, 0.085], [0.04, 0.88, sg * 0.36, 0.07], [0.3, 0.78, sg * 0.3, 0.06], [0.5, 0.8, sg * 0.2, 0.05]], 4, Z), c]])];
}
const ball = (r: number, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) => new THREE.SphereGeometry(r, LO ? 6 : 10, LO ? 4 : 8).scale(sx, sy, sz).translate(x, y, z);
const lathe = (pts: [number, number][], seg = 16) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
function texBox(w: number, h: number, d: number): THREE.BoxGeometry {
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv;
  for (let i = 0; i < 8; i++) uv.setX(i, uv.getX(i) * d / w);
  return g;
}
const vcFlat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
const vcSmooth = new THREE.MeshLambertMaterial({ vertexColors: true });

export interface World { scene: THREE.Scene; props: Prop[]; knockProp(i: number, dx: number, dy: number, now: number): void; update(t: number, px: number, py: number): void; setShadows(on: boolean): void }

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

  const tex = { arcade: arcadeTexture(), gallery: galleryTexture(), loggia: loggiaTexture(true), wall: loggiaTexture(false, 1), street: streetTexture() };
  for (const t of [tex.arcade, tex.loggia]) t.anisotropy = 2;   // deux fois plus définies qu'avant : moins de filtrage oblique suffit
  const orm = { loggia: glassMask(256, 512, LOGGIA_GLASS), street: glassMask(256, 512, STREET_GLASS) };
  const glazed = (map: THREE.CanvasTexture, mask: THREE.CanvasTexture, n: number, off = 0) => { const m = mask.clone(); m.repeat.x = n; m.offset.x = off; m.needsUpdate = true;
    const t = map.clone(); t.repeat.x = n; t.offset.x = off; t.needsUpdate = true; return new THREE.MeshStandardMaterial({ map: t, roughnessMap: m, metalnessMap: m, roughness: 1, metalness: 1, envMapIntensity: 1.4 }); };
  const rep = (t: THREE.CanvasTexture, n: number) => { const c = t.clone(); c.repeat.x = n; c.needsUpdate = true; return c; };
  const lam = (color: number, o: THREE.MeshLambertMaterialParameters = {}) => new THREE.MeshLambertMaterial({ color, ...o });
  const slate = lam(0x596074);
  // Décor à couleurs de sommets : pierre appareillée (facettes ou lisse), marbre sans joints, fonte peinte (mêmes programmes que la pierre : moins de shaders à compiler au chargement)
  // Un seul programme de shader pour toutes ces matières (moins de compilation au chargement) : les versions « à facettes » portent
  // leurs facettes dans les normales de la géométrie, et les objets isolés passent eux aussi par un maillage instancié.
  const stoneFlat = weather(new THREE.MeshLambertMaterial({ vertexColors: true }), 1, 1, true), stoneSmooth = weather(new THREE.MeshLambertMaterial({ vertexColors: true }), 1);
  const marble = weather(new THREE.MeshLambertMaterial({ vertexColors: true }), 0, 0.7);
  const ironFlat = weather(new THREE.MeshLambertMaterial({ vertexColors: true }), 0, 0.5, true), iron = weather(new THREE.MeshLambertMaterial({ vertexColors: true }), 0, 0.5);
  const bands = (parts: [[number, number][], number][], seg: number): Part[] => parts.map(([pts, c]) => [lathe(pts, seg), c]);
  const gold = new THREE.MeshStandardMaterial({ color: 0xf2c14e, metalness: 1, roughness: 0.28, emissive: 0x5a3c08 });
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0, ry = 0): THREE.Mesh => {
    if (mat.userData.weather) return inst(geo, mat, [T(x, y, z, ry)]);
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; m.matrixAutoUpdate = false; m.updateMatrix(); scene.add(m); return m;
  };
  const inst = (geo: THREE.BufferGeometry, mat: THREE.Material, ms: THREE.Matrix4[]) => { if (mat.userData.facets) { geo = geo.index ? geo.toNonIndexed() : geo; geo.computeVertexNormals(); }
    const im = new THREE.InstancedMesh(geo, mat, ms.length); ms.forEach((m, i) => im.setMatrixAt(i, m)); scene.add(im); return im; };
  const T = (x: number, y: number, z: number, ry = 0, s = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(s, s, s));

  // --- Sol : grande texture (couleurs, marquages, ombres peintes) × pavés répétés pour la netteté de près ---
  const groundMat = new THREE.MeshStandardMaterial({ map: groundTexture(renderer.capabilities.maxTextureSize), roughness: 0.62, metalness: 0, envMapIntensity: 0.55 });
  const setts = settTexture();
  groundMat.onBeforeCompile = sh => {
    sh.uniforms.detailMap = { value: setts };
    sh.fragmentShader = sh.fragmentShader.replace('uniform vec3 diffuse;', 'uniform vec3 diffuse;\nuniform sampler2D detailMap;')
      .replace('#include <map_fragment>', `#include <map_fragment>
	vec4 det = texture2D( detailMap, vMapUv * vec2( ${(WORLD.halfW * 2 / SETT_TILE).toFixed(3)}, ${(WORLD.halfH * 2 / SETT_TILE).toFixed(3)} ) );
	float ga = sampledDiffuseColor.a, ge = max( 0.02, fwidth( ga ) );
	float sett = smoothstep( 0.9 - ge, 0.9 + ge, ga );
	float kerb = smoothstep( 0.6 - ge, 0.6 + ge, ga ) * ( 1.0 - sett );
	// Le motif répété s'efface avec la distance (de 6 à 30 m) : de loin, seules les variations de la grande texture restent
	diffuseColor.rgb *= 1.0 + ( mix( det.a, det.r, sett ) * 2.0 - 1.0 ) * ( 1.0 - 0.6 * smoothstep( 6.0, 30.0, length( vViewPosition ) ) );
	// Bordure de granit : bande nette à la limite pavés / dalles, qui garde les ombres peintes ; caniveau sombre côté chaussée
	float gl = dot( diffuseColor.rgb, vec3( 0.3, 0.6, 0.1 ) ) / mix( 0.58, 0.29, clamp( ga * 2.0 - 1.0, 0.0, 1.0 ) );
	diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.55, 0.53, 0.49 ) * clamp( gl, 0.35, 1.05 ), kerb );
	diffuseColor.rgb *= 1.0 - 0.3 * ( sett - smoothstep( 0.955, 0.985, ga ) ) * step( ga, 0.99 );`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n\troughnessFactor = mix( 0.78, clamp( 1.12 - det.r * 1.15, 0.3, 1.0 ), sett );')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n\tvec2 dn = ( det.gb - 0.5 ) * ( 0.85 * sett );\n\tnormal = normalize( normal + ( viewMatrix * vec4( dn.x, 0.0, - dn.y, 0.0 ) ).xyz );');
  };
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(WORLD.halfW * 2, WORLD.halfH * 2), groundMat);
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  const far = new THREE.Mesh(new THREE.PlaneGeometry(2600, 2600), lam(0xcdbd9a)); far.rotation.x = -Math.PI / 2; far.position.y = -0.06; scene.add(far);

  // --- Obélisque : emmarchement, piédestal de granit mouluré aux schémas dorés, grille basse ---
  const GRANITE = 0xb98a70;
  add(colored([[box(9.2, 0.5, 9.2, 0, 0.25, 0), 0xb9a680], [box(8, 0.5, 8, 0, 0.75, 0), 0xcbb890], [box(4.9, 0.3, 4.9, 0, 1.15, 0), GRANITE], [box(4.6, 0.25, 4.6, 0, 1.42, 0), 0xc49880],
    [box(4.4, 0.2, 4.4, 0, 5.22, 0), 0xc49880], [box(4.9, 0.28, 4.9, 0, 5.46, 0), GRANITE], [box(4.5, 0.16, 4.5, 0, 5.68, 0), 0xc49880],
    ...[-1, 1].flatMap((sg): Part[] => [[box(9.06, 0.05, 0.05, 0, 1.02, sg * 4.5), 0x24332c], [box(0.05, 0.05, 9.06, sg * 4.5, 1.02, 0), 0x24332c], [box(9.06, 0.05, 0.05, 0, 0.2, sg * 4.5), 0x24332c], [box(0.05, 0.05, 9.06, sg * 4.5, 0.2, 0), 0x24332c]])]), stoneFlat);
  const dieTex = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#c0917a'; g.fillRect(0, 0, w, h); const r = rng(23);
    for (let i = 0; i < 9000; i++) { const v = r(); g.fillStyle = v > 0.6 ? 'rgba(255,225,205,0.10)' : v > 0.3 ? 'rgba(90,40,30,0.10)' : 'rgba(40,30,30,0.09)'; g.fillRect(r() * w, r() * h, 2 + r() * 3, 2 + r() * 3); }
    // Schémas gravés et dorés (machines de levage stylisées, formes abstraites) et lignes d'inscription figurées par des tirets
    g.strokeStyle = 'rgba(226,182,84,0.85)'; g.lineWidth = 2.2; g.strokeRect(34, 34, w - 68, h - 68);
    g.beginPath(); g.moveTo(90, 330); g.lineTo(420, 330); g.moveTo(140, 330); g.lineTo(250, 120); g.lineTo(360, 330); g.moveTo(250, 120); g.lineTo(250, 330); g.moveTo(180, 254); g.lineTo(320, 254);
    g.moveTo(250, 120); g.lineTo(410, 300); g.moveTo(250, 120); g.lineTo(96, 300); g.stroke();
    for (const x of [110, 395]) { g.beginPath(); g.arc(x, 312, 15, 0, 7); g.stroke(); }
    g.lineWidth = 3; g.setLineDash([14, 7, 5, 7]); for (let y = 372; y < 460; y += 22) { g.beginPath(); g.moveTo(80 + (y % 3) * 8, y); g.lineTo(w - 80 - (y % 5) * 6, y); g.stroke(); }
    g.setLineDash([]); const ao = g.createLinearGradient(0, 0, 0, 60); ao.addColorStop(0, 'rgba(40,20,30,0.35)'); ao.addColorStop(1, 'rgba(40,20,30,0)'); g.fillStyle = ao; g.fillRect(0, 0, w, 60);
  });
  add(new THREE.BoxGeometry(4.1, 3.6, 4.1), lam(0xffffff, { map: dieTex }), 0, 3.32, 0);
  add(new THREE.CylinderGeometry(1.08, 1.78, 22, 4, 1, true), lam(0xffffff, { map: obeliskTexture() }), 0, 16.7, 0, Math.PI / 4);
  add(new THREE.ConeGeometry(1.1, 2.3, 4), gold, 0, 28.85, 0, Math.PI / 4);
  const rails: THREE.Matrix4[] = []; for (let i = -6; i <= 6; i++) for (const s of [-1, 1]) { rails.push(T(i * 0.75, 0.55, s * 4.5), T(s * 4.5, 0.55, i * 0.75)); }
  inst(colored([[cyl(0.03, 0.03, 1.0, 5), 0x24332c], [new THREE.ConeGeometry(0.05, 0.16, 4).translate(0, 0.58, 0), 0xcfa63f]]), ironFlat, rails);

  // --- Fontaines : bassin de pierre, vasques de bronze à filets dorés, figures assises, eau réfléchissante, jets en rubans ---
  const BRONZE = 0x2c4a40, GILT = 0xd2a544;
  const bronze = weather(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.6, roughness: 0.42 }), 0, 1.3);
  const waves = waveNormals(); waves.repeat.set(2.5, 2.5);
  const water = new THREE.MeshStandardMaterial({ color: 0x3f7f8f, metalness: 0.25, roughness: 0.07, transparent: true, opacity: 0.9, normalMap: waves, normalScale: new THREE.Vector2(0.22, 0.22) });
  const fountains = STATICS.filter(s => s.tag === 'fountain');
  const FS = (fountains[0] as { r: number }).r / 9.9, fs = (pts: [number, number][]) => pts.map(([r, y]) => [r * FS, y] as [number, number]);   // diamètre réel du bassin
  const basin = colored(bands([[fs([[0, 0], [9.9, 0], [9.9, 0.2], [9.72, 0.3], [9.66, 0.84], [9.8, 0.94], [9.8, 1.04], [9.66, 1.12], [9.15, 1.12], [9.0, 1.02], [8.9, 0.9], [8.9, 0.5]]), 0xe2d0a8], [fs([[8.9, 0.5], [0, 0.5]]), 0x9aa79a]], 40));
  const spouts: Part[] = []; LO = true;
  for (let i = 0; i < 8; i++) { const a = (i + 0.5) * Math.PI / 4, m = (g: THREE.BufferGeometry) => g.rotateY(-a);
    // dauphin de bronze : queue dressée en éventail, corps cambré, gueule d'où part le jet
    spouts.push([m(cyl(0.3, 0.38, 0.3, 6, 6.7 * FS, 0.62, 0)), 0x25403a],
      [m(sweep([[7.02 * FS, 1.5, 0, 0.05, 1.2], [6.98 * FS, 1.26, 0, 0.08, 1.1], [6.86 * FS, 0.98, 0, 0.15, 0.9], [6.6 * FS, 0.94, 0, 0.21, 0.85], [6.36 * FS, 1.2, 0, 0.2, 0.9], [6.22 * FS, 1.44, 0, 0.12, 0.95], [6.12 * FS, 1.56, 0, 0.055, 1]], 6)), 0x3d6455],
      [m(sweep([[7.02 * FS, 1.44, 0, 0.05, 1.5], [7.1 * FS, 1.74, 0, 0.05, 6.5], [7.13 * FS, 1.86, 0, 0.02, 9]], 4, [0, 0, 1], 1)), 0x3d6455]); }
  LO = false;
  const stem = colored([...bands([
    [fs([[3.7, 0.5], [3.7, 0.86], [3.5, 0.98], [2.3, 1.02], [2.1, 1.2], [1.3, 1.34], [1.02, 1.6], [0.9, 2.5], [0.98, 2.95], [1.3, 3.3], [2.3, 3.46], [3.4, 3.68], [4.05, 3.9]]), BRONZE],
    [fs([[4.05, 3.9], [4.22, 4.0], [4.22, 4.14], [4.05, 4.2], [3.7, 4.2]]), GILT], [fs([[3.7, 4.2], [3.5, 4.05], [1.1, 3.98], [0.86, 4.2], [0.7, 4.6], [0.56, 5.7], [0.62, 5.98], [1.0, 6.28], [2.02, 6.56]]), BRONZE],
    [fs([[2.02, 6.56], [2.16, 6.64], [2.16, 6.78], [2.0, 6.84], [1.7, 6.84]]), GILT], [fs([[1.7, 6.84], [1.5, 6.72], [0.5, 6.7], [0.36, 7.1], [0.34, 7.55]]), BRONZE], [fs([[0.34, 7.55], [0.5, 7.72], [0.42, 7.9], [0.16, 8.0], [0, 8.0]]), GILT]], 28), ...spouts]);
  // Figure assise (avant = +x), bronze sombre, tenant un poisson doré
  LO = true;
  const figGeo = colored([...seated(BRONZE, 0x25403a),
    [sweep([[0.44, 0.78, -0.32, 0.03, 1.2], [0.5, 0.82, -0.14, 0.09, 1.4], [0.54, 0.84, 0.06, 0.1, 1.4], [0.56, 0.86, 0.24, 0.04, 1.6], [0.58, 0.9, 0.36, 0.02, 5]], 6, [0, 1, 0]), GILT]]);
  LO = false;
  const figs: THREE.Matrix4[] = [];
  const jetParts: THREE.BufferGeometry[] = [];
  const ribbon = (at: (u: number, v: THREE.Vector3) => void, n: number, w0: number, w1: number, side: THREE.Vector3 | null, len: number) => {
    const pos: number[] = [], uv: number[] = [], a = new THREE.Vector3(), b = new THREE.Vector3(), sd = new THREE.Vector3(), row: number[][] = [];
    for (let i = 0; i <= n; i++) { const u = i / n, w = (w0 + (w1 - w0) * u) / 2; at(u, a); at(Math.min(1, u + 0.01), b); b.sub(a);
      if (side) sd.copy(side); else sd.set(-b.z, 0, b.x).normalize();
      row.push([a.x - sd.x * w, a.y - sd.y * w, a.z - sd.z * w, 0, -u * len, a.x + sd.x * w, a.y + sd.y * w, a.z + sd.z * w, 1, -u * len]); }
    for (let i = 0; i < n; i++) { const p = row[i], q = row[i + 1];
      for (const [o, k] of [[p, 0], [p, 5], [q, 0], [q, 0], [p, 5], [q, 5]] as [number[], number][]) { pos.push(o[k], o[k + 1], o[k + 2]); uv.push(o[k + 3], o[k + 4]); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return g;
  };
  const curtain = (r0: number, y0: number, r1: number, y1: number, turns: number) => { const g = new THREE.CylinderGeometry(r0 * FS, r1 * FS, y0 - y1, 28, 1, true).translate(0, (y0 + y1) / 2, 0).toNonIndexed(); g.deleteAttribute('normal');
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * turns, uv.getY(i) * (y0 - y1) / 2.2); return g; };
  for (const f of fountains) {
    add(basin, stoneSmooth, f.x, 0, -f.y); add(stem, bronze, f.x, 0, -f.y);
    add(new THREE.CircleGeometry(8.9 * FS, 40).rotateX(-Math.PI / 2), water, f.x, 0.82, -f.y);
    add(new THREE.CircleGeometry(3.6 * FS, 24).rotateX(-Math.PI / 2), water, f.x, 4.12, -f.y);
    for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; figs.push(T(f.x + Math.cos(a) * 2.75 * FS, 0.98, -f.y + Math.sin(a) * 2.75 * FS, -a)); }
    // Jets : huit paraboles des dauphins du bassin vers la grande vasque, nappes qui tombent des deux vasques, panache au sommet
    const here = (g: THREE.BufferGeometry) => jetParts.push(g.translate(f.x, 0, -f.y));
    for (let i = 0; i < 8; i++) { const a = (i + 0.5) * Math.PI / 4, ca = Math.cos(a), sa = Math.sin(a);
      const arc = (u: number, v: THREE.Vector3) => { const rad = (6.25 - 3.5 * u) * FS; v.set(ca * rad, 1.45 + 13.1 * u - 10.4 * u * u, sa * rad); };
      here(ribbon(arc, 10, 0.1, 0.3, null, 3)); here(ribbon(arc, 10, 0.1, 0.3, new THREE.Vector3(0, 1, 0), 3)); }
    here(curtain(4.2, 4.08, 4.5, 0.84, 16)); here(curtain(2.14, 6.74, 2.5, 4.14, 10)); here(curtain(0.12, 8.7, 1.25, 6.86, 4));
  }
  inst(figGeo, bronze, figs);
  const streaks = streakTexture();
  const jets = new THREE.Mesh(mergeGeometries(jetParts)!, new THREE.MeshBasicMaterial({ map: streaks, color: 0xf4fbff, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide }));
  jets.renderOrder = 2; scene.add(jets);
  const dm = new THREE.Matrix4();

  // --- Pavillons d'angle (guérites) : socle, pilastres d'angle, tables en creux, corniche, attique ; statues assises en marbre ---
  const pavParts: Part[] = [[box(7.5, 0.45, 7.5, 0, 0.225, 0), 0xc4b088], [box(7.0, 0.85, 7.0, 0, 0.87, 0), 0xd3c198], [box(6.5, 3.75, 6.5, 0, 3.17, 0), 0xdccaa2],
    [box(6.9, 0.22, 6.9, 0, 5.05, 0), 0xd3c198], [box(7.6, 0.3, 7.6, 0, 5.31, 0), 0xe6d6b0], [box(7.2, 0.18, 7.2, 0, 5.55, 0), 0xd3c198], [box(5.0, 0.86, 5.0, 0, 6.07, 0), 0xdccaa2], [box(5.3, 0.14, 5.3, 0, 6.5, 0), 0xe6d6b0]];
  for (let k = 0; k < 4; k++) { const m = (g: THREE.BufferGeometry) => g.rotateY(k * Math.PI / 2);
    pavParts.push([m(box(0.85, 3.75, 0.14, 2.83, 3.17, 3.3)), 0xe6d6b0], [m(box(0.85, 3.75, 0.14, -2.83, 3.17, 3.3)), 0xe6d6b0], [m(box(4.3, 2.9, 0.1, 0, 3.2, 3.24)), 0xc9b68e], [m(box(4.3, 0.16, 0.2, 0, 4.73, 3.3)), 0xe6d6b0], [m(box(4.3, 0.16, 0.2, 0, 1.67, 3.3)), 0xe6d6b0],
      [m(box(3.5, 2.1, 0.08, 0, 3.2, 3.3)), 0xd6c59e]); }
  LO = true;
  const M = 0xd9cfba, statue = colored([[box(1.7, 0.5, 2.0, 0, 6.82, 0), 0xe6d9bc], ...seated(M, 0xe6d9bc).map(([g, c]): Part => [g.scale(1.75, 1.75, 1.75).translate(0, 7.05, 0), c]),
    [cyl(0.04, 0.04, 2.6, 5, 0.9, 8.6, -0.5), 0xe6d9bc]]);
  LO = false;
  const pavM = STATICS.filter(s => s.tag === 'pavilion').map(p => T(p.x, 0, -p.y, Math.atan2(-p.y, -p.x)));
  inst(colored(pavParts), stoneFlat, pavM); inst(statue, marble, pavM);

  // --- Balustrades de pierre le long des anciens fossés : socle, dés, main courante (un maillage) et balustres ajourés (un maillage) ---
  const balTex = canvasTex(128, 128, (g, w, h) => { g.clearRect(0, 0, w, h);
    for (let i = 0; i < 4; i++) { const x = i * 32 + 16, gr = g.createLinearGradient(x - 11, 0, x + 11, 0); gr.addColorStop(0, '#f3e6c4'); gr.addColorStop(0.55, '#d9c8a0'); gr.addColorStop(1, '#a8956e'); g.fillStyle = gr;
      g.beginPath(); g.moveTo(x - 7, 0); g.lineTo(x - 7, 10); g.lineTo(x - 4, 14); g.quadraticCurveTo(x - 6, 30, x - 11, 62); g.quadraticCurveTo(x - 12, 88, x - 5, 104); g.lineTo(x - 4, 112); g.lineTo(x - 8, 116); g.lineTo(x - 8, h);
      g.lineTo(x + 8, h); g.lineTo(x + 8, 116); g.lineTo(x + 4, 112); g.lineTo(x + 5, 104); g.quadraticCurveTo(x + 12, 88, x + 11, 62); g.quadraticCurveTo(x + 6, 30, x + 4, 14); g.lineTo(x + 7, 10); g.lineTo(x + 7, 0); g.fill(); } });
  balTex.wrapS = THREE.RepeatWrapping;
  const balMat = new THREE.MeshLambertMaterial({ map: balTex, alphaTest: 0.5, side: THREE.DoubleSide });
  const balPlanes: THREE.BufferGeometry[] = [], balStone: Part[] = [];
  for (const [x, y, hw, hh] of BALUSTRADES) { const along = hw > hh, L = Math.max(hw, hh) * 2, n = Math.max(1, Math.round(L / 3.6));
    const bx = (len: number, h: number, th: number, off: number, yy: number) => along ? box(len, h, th, x + off, yy, -y) : box(th, h, len, x, yy, -y + off);
    balStone.push([bx(L + 0.3, 0.3, 0.62, 0, 0.15), 0xc9b68e], [bx(L + 0.1, 0.12, 0.5, 0, 0.36), 0xd9c8a0], [bx(L + 0.3, 0.16, 0.58, 0, 1.02), 0xe0cea6], [bx(L + 0.36, 0.06, 0.66, 0, 1.12), 0xd3c198]);
    for (let i = 0; i <= n; i++) balStone.push([bx(0.5, 0.56, 0.5, -L / 2 + L * i / n, 0.68), 0xdccaa2]);
    for (const d of [-0.1, 0.1]) { const pl = new THREE.PlaneGeometry(L, 0.54), uv = pl.attributes.uv; for (let i = 0; i < 4; i++) uv.setX(i, uv.getX(i) * Math.round(L / 0.72));
      if (along) pl.translate(x, 0.69, -y + d); else pl.rotateY(Math.PI / 2).translate(x + d, 0.69, -y); balPlanes.push(pl); } }
  add(colored(balStone), stoneFlat); add(mergeGeometries(balPlanes)!, balMat);

  // --- Colonnes rostrales : piédestal, fût de bronze, trois rangs de proues dorées, lanterne ---
  const lamps = STATICS.filter(s => s.tag === 'lamp').map(l => T(l.x, 0, -l.y));
  const IRON = 0x263d33, prow = (y: number, a: number): Part[] => [-1, 1].flatMap((sg): Part[] => [[cyl(0.03, 0.17, 0.8, 5).rotateZ(-sg * Math.PI / 2).translate(sg * 0.62, y, 0).rotateY(a), GILT], [box(0.5, 0.3, 0.12, sg * 0.42, y - 0.06, 0).rotateY(a), 0xb88f38]]);
  inst(colored([[box(1.5, 0.3, 1.5, 0, 0.15, 0), 0x1f3229], [box(1.2, 1.3, 1.2, 0, 0.95, 0), IRON], [box(1.36, 0.14, 1.36, 0, 1.67, 0), 0x1f3229],
    ...[0, 1, 2, 3].map((k): Part => [box(0.44, 0.5, 0.05, 0, 0.95, 0.6).rotateY(k * Math.PI / 2), 0x6f5a28]),
    ...bands([[[[0.6, 1.74], [0.5, 1.9], [0.43, 2.1], [0.42, 2.4], [0.34, 2.55], [0.3, 6.5]], IRON], [[[0.3, 6.5], [0.4, 6.62], [0.4, 6.72], [0.3, 6.8]], GILT], [[[0.3, 6.8], [0.46, 6.98], [0.3, 7.14], [0.2, 7.4]], IRON]], 12),
    ...prow(3.0, 0), ...prow(4.2, Math.PI / 2), ...prow(5.4, 0),
    [cyl(0.54, 0.5, 0.08, 8, 0, 8.52, 0), IRON], [new THREE.ConeGeometry(0.5, 0.42, 8).translate(0, 8.77, 0), IRON], [ball(0.09, 0, 9.03, 0), GILT]]), iron, lamps);
  inst(lathe([[0.16, 7.4], [0.42, 7.7], [0.5, 8.2], [0.3, 8.5], [0, 8.5]], 8), lam(0xfff0c2, { emissive: 0xd9a23a, emissiveIntensity: 0.9 }), lamps);

  // --- Candélabres du pourtour et des trottoirs (positions réelles) : pied et fût tournés à 5 pans, bagues dorées, lanterne à quatre faces ---
  // Ceux du jardin, derrière la grille ouest, sont du décor sans collision. Il y en a 200 : le maillage fait 127 triangles.
  const posts = [...EDGE_LAMPS, ...SCENERY_LAMPS].map(([x, y]) => T(x, 0, -y));
  inst(colored([...bands([[[[0.27, 0], [0.27, 0.14], [0.2, 0.24], [0.19, 0.8], [0.13, 0.98]], IRON], [[[0.13, 0.98], [0.14, 1.08]], 0xa8883a], [[[0.14, 1.08], [0.08, 1.3], [0.06, 4.56]], IRON], [[[0.06, 4.56], [0.11, 4.66]], 0xa8883a], [[[0.11, 4.66], [0.07, 4.76], [0.2, 4.92]], IRON]], 5),
    [new THREE.CylinderGeometry(0.22, 0.13, 0.62, 4, 1, true).translate(0, 5.24, 0).rotateY(Math.PI / 4), 0xfff3cf], [new THREE.ConeGeometry(0.33, 0.3, 4).translate(0, 5.7, 0).rotateY(Math.PI / 4), IRON], [new THREE.ConeGeometry(0.04, 0.2, 3).translate(0, 5.93, 0), 0xa8883a]]), iron, posts);

  // --- Mobilier renversable : potelets autour du terre-plein, feux tricolores aux passages piétons ---
  const props = makeProps(), nBol = props.filter(q => q.kind === 0).length;
  // Potelets (terre-plein et raccords de la demi-place) : pommeau à 36 triangles, il y en a 145
  const bolMesh = inst(colored([[cyl(0.07, 0.09, 0.95, 6, 0, 0.475, 0), 0x2e3d36], [new THREE.SphereGeometry(0.1, 6, 4).translate(0, 1.0, 0), 0x2e3d36]]), iron, props.filter(q => q.kind === 0).map(q => T(q.x, 0, -q.y)));
  const sigMesh = inst(colored([[cyl(0.07, 0.09, 3.2, 6, 0, 1.6, 0), 0x2e3d36], [box(0.26, 0.8, 0.26, 0, 3.4, 0), 0x1c1f22], [box(0.05, 0.16, 0.16, 0.14, 3.66, 0), 0x5a1512], [box(0.05, 0.16, 0.16, 0.14, 3.4, 0), 0x5c4a12], [box(0.05, 0.16, 0.16, 0.14, 3.14, 0), 0x38e07a]]), ironFlat, props.filter(q => q.kind === 1).map(q => T(q.x, 0, -q.y, q.h)));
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
  // Banc public : lattes de bois peint sur deux pieds de fonte. Kiosque à journaux : fût à huit pans, frise, auvent, dôme à épi doré ;
  // affiches abstraites (aplats de couleur, aucun texte, aucune enseigne) et un guichet sombre avec son comptoir.
  const benches = BENCHES.map(([x, y, h]) => T(x, 0, -y, h)), WOOD = 0x3f6048, WOOD2 = 0x355340, LEG = 0x1c2622;
  inst(colored([...[-0.17, 0, 0.17].map((z, i): Part => [box(1.86, 0.035, 0.14, 0, 0.45, z + 0.02), i % 2 ? WOOD2 : WOOD]), ...[0.58, 0.74, 0.9].map((yy, i): Part => [box(1.86, 0.13, 0.03, 0, yy, -0.25 - (yy - 0.5) * 0.18), i % 2 ? WOOD : WOOD2]),
    ...[-0.8, 0.8].flatMap((x): Part[] => [[box(0.05, 0.44, 0.06, x, 0.22, 0.2), LEG], [box(0.05, 0.98, 0.06, x, 0.49, -0.26).rotateX(0), LEG], [box(0.05, 0.05, 0.5, x, 0.41, -0.02), LEG], [box(0.05, 0.04, 0.44, x, 0.66, 0.0), LEG], [box(0.05, 0.24, 0.05, x, 0.54, 0.2), LEG]])]), ironFlat, benches);
  const K = 0x244a3a, K2 = 0x1b3a2d, oct = (rt: number, rb: number, h: number, y: number) => cyl(rt, rb, h, 8, 0, y, 0).rotateY(Math.PI / 8), face = (g: THREE.BufferGeometry, k: number) => g.rotateY(k * Math.PI / 4);
  const kio: Part[] = [[oct(1.34, 1.36, 0.22, 0.11), K2], [oct(1.24, 1.24, 2.5, 1.47), K], [oct(1.32, 1.32, 0.34, 2.89), K2], [oct(1.78, 1.36, 0.1, 2.7), K], [oct(1.42, 1.5, 0.12, 3.12), K2],
    ...bands([[[[1.42, 3.18], [1.3, 3.36], [1.0, 3.62], [0.55, 3.84], [0.26, 3.94], [0.2, 4.12]], 0x2c5846], [[[0.2, 4.12], [0.26, 4.2], [0.1, 4.3], [0.06, 4.5], [0, 4.52]], GILT]], 8).map(([g, c]): Part => [g.rotateY(Math.PI / 8), c])];
  const A = 1.155, posters: [number, number, number, number][] = [[0xe9dfc6, 0xb5443a, 0x2f4f7a, 0], [0xdfe6ea, 0xd9a23a, 0x3c6b55, 3], [0xf0e2c0, 0x3a4a6a, 0xc7623a, 5], [0xe6e0d4, 0x6a8a4a, 0x8a3a5a, 6]];
  for (const [bg, c1, c2, k] of posters) kio.push([face(box(0.82, 1.3, 0.04, 0, 1.6, A), k), 0x16271f], [face(box(0.72, 1.2, 0.04, 0, 1.6, A + 0.012), k), bg], [face(box(0.5, 0.42, 0.04, -0.06, 1.86, A + 0.024), k), c1], [face(box(0.3, 0.5, 0.04, 0.14, 1.36, A + 0.024), k), c2], [face(box(0.56, 0.05, 0.04, 0, 1.12, A + 0.024), k), 0x3a3a3a]);
  for (const k of [1, 2, 7]) kio.push([face(box(0.84, 1.0, 0.04, 0, 1.95, A), k), 0x0e1512], [face(box(0.92, 0.07, 0.3, 0, 1.42, A + 0.1), k), K2], [face(box(0.86, 0.9, 0.04, 0, 0.9, A), k), K2],
    ...[0xb5443a, 0xe9dfc6, 0x2f4f7a, 0xd9a23a].map((c, i): Part => [face(box(0.17, 0.24, 0.03, -0.3 + i * 0.2, 1.58, A + 0.14).rotateX(0), k), c]));
  for (let k = 0; k < 8; k++) kio.push([face(box(0.05, 2.5, 0.05, 0.515, 1.47, 1.2), k), K2]);
  inst(colored(kio), ironFlat, KIOSKS.map(([x, y, h]) => T(x, 0, -y, h)));
  const grass = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#7d9654'; g.fillRect(0, 0, w, h); const r = rng(61);
    for (let i = 0; i < 60; i++) { const x = r() * w, y = r() * h, rad = 20 + r() * 50, gr = g.createRadialGradient(x, y, 0, x, y, rad), c = r() > 0.5 ? '70,96,50' : '150,168,96';
      gr.addColorStop(0, `rgba(${c},0.3)`); gr.addColorStop(1, `rgba(${c},0)`); g.fillStyle = gr; for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) g.fillRect(x + ox - rad, y + oy - rad, rad * 2, rad * 2); }
    for (let i = 0; i < 5000; i++) { g.fillStyle = r() > 0.5 ? 'rgba(170,190,110,0.25)' : 'rgba(50,76,40,0.25)'; g.fillRect(r() * w, r() * h, 1, 2 + r() * 3); } });
  grass.wrapS = grass.wrapT = THREE.RepeatWrapping; grass.repeat.set(18, 20);
  const lawn = lam(0xffffff, { map: grass });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(new THREE.PlaneGeometry(150, 170).rotateX(-Math.PI / 2), lawn, sx * (WORLD.halfW + 84), -0.02, sz * 106);

  // --- Palais nord : soubassement à arcades, colonnade, pavillons à fronton, balustrade, comble ---
  const zF = -OSM_REF.north.facadeY, PAL = (OSM_REF.north.eastPalace[0] + OSM_REF.north.eastPalace[1]) / 2, RUE = EDGE.royaleHalf;   // plan de façade, axe des palais, demi-largeur de la rue Royale
  const colGeo = colored([[cyl(0.62, 0.72, 11.2, 14, 0, 6.2, 0), 0xeadbb6], [box(1.75, 0.6, 1.75, 0, 0.3, 0), 0xdccaa2], [box(1.7, 0.7, 1.7, 0, 12.15, 0), 0xe2d2ab], [cyl(0.8, 0.62, 0.4, 14, 0, 11.6, 0), 0xdccaa2]]);
  // Soubassement : un écran de pierre d'un mètre percé de vraies arcades, devant une galerie sombre de 2,2 m (17 travées de 5,5 m par palais, à l'aplomb des entrecolonnements et des fenêtres de l'étage)
  const BAY = 5.5, bays: THREE.Matrix4[] = [], galleryMat = lam(0xffffff, { map: rep(tex.gallery, 17) }), wallMat = glazed(tex.wall, orm.loggia, 42 / 11, 13 / 22);
  const bayGeo = (() => { const sh = new THREE.Shape(), hw = BAY / 2, R = 70 / 256 * BAY, cy = 7 * (1 - 110 / 320);
    sh.moveTo(-hw, 0); sh.lineTo(-R, 0); sh.lineTo(-R, cy); sh.absarc(0, cy, R, Math.PI, 0, true); sh.lineTo(R, 0); sh.lineTo(hw, 0); sh.lineTo(hw, 7); sh.lineTo(-hw, 7); sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: 1, bevelEnabled: false, curveSegments: 10 }), p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / BAY + 0.5, p.getY(i) / 7);
    const col = new THREE.Color(0xb9a888), arr = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) col.toArray(arr, i * 3); g.setAttribute('color', new THREE.BufferAttribute(arr, 3)); return g; })();
  const cols: THREE.Matrix4[] = [], pedGeo = colored([[new THREE.CylinderGeometry(9.2, 9.2, 1.2, 3).rotateX(Math.PI / 2).rotateZ(Math.PI / 2).scale(1, 0.36, 1), 0xe2d0a8]]);
  for (const sx of [-1, 1]) {
    const cx = sx * PAL;
    add(texBox(93.5, 7, 16.8), galleryMat, cx, 3.5, zF - 11.6);
    for (let i = 0; i < 17; i++) bays.push(T(cx + (i - 8) * BAY, 0, zF - 1));
    add(texBox(71.5, 12.6, 14), glazed(tex.loggia, orm.loggia, 13), cx, 13.3, zF - 13);
    add(colored([[box(97, 1.9, 21.6, 0, 20.5, 0), 0xe6d6b0], [box(97.6, 0.5, 22.4, 0, 21.6, 0), 0xd2c098], [box(96, 0.35, 20.6, 0, 7.15, 0), 0xcdb98f], [box(97, 0.14, 0.34, 0, 23.1, 11.05), 0xe6d6b0], [box(1.25, 7, 3.4, -47.375, 3.5, 8.3), 0xd2be94], [box(1.25, 7, 3.4, 47.375, 3.5, 8.3), 0xd2be94]]), vcFlat, cx, 0, zF - 10);
    add(new THREE.BoxGeometry(90, 4, 14), slate, cx, 23.6, zF - 11);
    for (const ex of [-41.25, 41.25]) {   // pavillons d'angle : quatre colonnes, celles des bouts à l'aplomb des piles
      add(new THREE.BoxGeometry(14, 12.6, 20.4), wallMat, cx + ex, 13.3, zF - 10);
      add(pedGeo, vcSmooth, cx + ex, 23.2, zF + 0.1);
      for (let k = -1.5; k <= 1.5; k++) cols.push(T(cx + ex + k * 11 / 3, 7.2, zF + 1.1));
    }
    for (let x = -30.25; x <= 30.25; x += 5.5) cols.push(T(cx + x, 7.2, zF - 1.0));
  }
  inst(colGeo, vcSmooth, cols);   // parties hautes des palais : couleurs de sommets simples (la matière projetée coûterait sur de grandes surfaces vues de loin)
  { const m = new THREE.InstancedMesh(bayGeo, [lam(0xffffff, { map: tex.arcade }), stoneFlat], bays.length); bays.forEach((b, i) => m.setMatrixAt(i, b)); scene.add(m); }
  // Relief : piles entre les arcades, modillons sous la corniche, lucarnes et cheminées sur le comble, balustres au faîte
  const piers: THREE.Matrix4[] = [], mods: THREE.Matrix4[] = [], dorm: THREE.Matrix4[] = [], chim: THREE.Matrix4[] = [];
  for (const sx of [-1, 1]) {
    const cx = sx * PAL;
    for (let i = 0; i <= 17; i++) piers.push(T(cx + (i - 8.5) * BAY, 0, zF + 0.18));
    for (let x = -48; x <= 48; x += 1.2) mods.push(T(cx + x, 19.35, zF + 0.95));
    for (let x = -36; x <= 36; x += 8) dorm.push(T(cx + x, 22.2, zF - 3.6));
    for (let x = -40; x <= 40; x += 16) chim.push(T(cx + x, 25.6, zF - 12));
  }
  inst(colored([[box(0.9, 6.9, 0.5, 0, 3.45, 0), 0xd2be94], [box(1.15, 0.3, 0.62, 0, 4.6, 0), 0xe0cfa8], [box(1.1, 0.5, 0.6, 0, 0.25, 0), 0xb9a680]]), stoneFlat, piers);
  inst(box(0.42, 0.34, 0.6), lam(0xdccaa2), mods);
  inst(colored([[box(1.9, 2.0, 1.6, 0, 1.0, 0), 0xe0d0aa], [box(1.1, 1.3, 0.1, 0, 1.0, 0.8), 0x2c3848], [box(2.2, 0.3, 1.9, 0, 2.1, 0), 0x596074]]), vcFlat, dorm);
  inst(colored([[box(2.6, 3.2, 1.2, 0, 1.6, 0), 0xcdbb96], [box(2.8, 0.25, 1.4, 0, 3.3, 0), 0xb9a680], [cyl(0.22, 0.25, 0.7, 6, -0.8, 3.75, 0), 0xa8563e], [cyl(0.22, 0.25, 0.7, 6, 0, 3.75, 0), 0xa8563e], [cyl(0.22, 0.25, 0.7, 6, 0.8, 3.75, 0), 0xa8563e]]), vcFlat, chim);
  const roofBal = balTex.clone(); roofBal.repeat.x = 96; roofBal.needsUpdate = true;
  const roofBalMat = new THREE.MeshLambertMaterial({ map: roofBal, alphaTest: 0.5, side: THREE.DoubleSide });
  for (const sx of [-1, 1]) add(new THREE.PlaneGeometry(97, 1.3), roofBalMat, sx * PAL, 22.45, zF + 1.05);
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
  add(colored([[box(BW * 2, 4, BL, 0, -1.9, 0), 0xd3c198], [box(0.8, 1.1, BL, BW - 0.4, 0.55, 0), 0xe0cea6], [box(0.8, 1.1, BL, -BW + 0.4, 0.55, 0), 0xe0cea6]]), stoneFlat, 0, 0, WORLD.halfH + BL / 2);
  for (const sx of [-1, 1]) add(colored([[box(340, 5, BANK - WORLD.halfH + 1, 0, -2.5, 0), 0xc9b68e], [box(340, 1.1, 0.8, 0, 0.55, (BANK - WORLD.halfH) / 2), 0xe0cea6]]), stoneFlat, sx * (BW + 170), 0, (BANK + WORLD.halfH) / 2);
  const asm = silhouette(768, 256, (g, w, h) => { g.fillStyle = '#c8b49a'; g.fillRect(0, h * 0.4, w, h * 0.6); g.save(); g.translate(w * 0.28, 0); temple(g, w * 0.44, h, 12, '#e2cfb0', '#b49d86'); g.restore(); }, 150, 50);
  asm.position.set(0, 22, FAR + 48); asm.rotation.y = Math.PI; scene.add(asm);

  // --- Ouest et est : chevaux cabrés sur piédestaux ; avenue qui monte vers un arc lointain ; tour métallique à contre-jour ---
  LO = true;
  // Cheval cabré (avant = +z) retenu par un palefrenier, d'un seul marbre : corps, encolure et tête d'une traite, membres fléchis, rocher d'appui
  const HM = 0xd9cfba, X1: [number, number, number] = [1, 0, 0];
  const horse = colored([[box(3.9, 0.5, 6.1, 0, 0.25, 0), 0xc4b088], [box(3.6, 0.4, 5.8, 0, 0.7, 0), 0xd3c198], [box(3.3, 4.2, 5.5, 0, 3.0, 0), 0xdccaa2], [box(3.6, 0.25, 5.8, 0, 5.22, 0), 0xd3c198], [box(3.9, 0.3, 6.1, 0, 5.5, 0), 0xe0cea6], [box(3.5, 0.2, 5.7, 0, 5.75, 0), 0xd3c198],
    [ball(1, 0, 0, 0, 1.3, 0.35, 2.2).translate(0, 5.9, 0), 0xe6d9bc],
    [sweep([[0, 5.85, -0.35, 0.9, 1.1], [0, 6.6, -0.3, 0.6, 1], [0, 7.35, -0.3, 0.35, 1]], 7, X1), 0xcfc3aa],
    [sweep([[0, 6.95, -1.3, 0.42, 0.95], [0, 7.4, -0.95, 0.64, 0.95], [0, 8.0, -0.3, 0.66, 0.92], [0, 8.65, 0.4, 0.68, 0.9], [0, 9.3, 0.85, 0.48, 0.7], [0, 9.95, 1.15, 0.34, 0.6], [0, 10.45, 1.5, 0.27, 0.62], [0, 10.4, 1.95, 0.21, 0.6], [0, 10.0, 2.3, 0.14, 0.65]], 10, X1), HM],
    [sweep([[0, 9.2, 0.38, 0.16, 0.3], [0, 9.95, 0.78, 0.2, 0.3], [0, 10.62, 1.22, 0.16, 0.3], [0, 10.62, 1.6, 0.08, 0.3]], 5, X1), 0xe6d9bc],
    [sweep([[0, 7.25, -1.5, 0.12], [0, 7.05, -2.0, 0.17], [0, 6.4, -2.2, 0.13], [0, 5.98, -2.1, 0.05]], 6, X1), 0xe6d9bc],
    ...[-1, 1].flatMap((sg): Part[] => [
      [sweep([[sg * 0.36, 7.35, -0.95, 0.34], [sg * 0.42, 6.95, -0.5, 0.24], [sg * 0.42, 6.5, -0.95, 0.13], [sg * 0.42, 6.08, -0.85, 0.09], [sg * 0.42, 5.92, -0.72, 0.12]], 6, X1), HM],
      [sweep([[sg * 0.34, 8.75, 0.55, 0.26], [sg * 0.38, 9.05 + sg * 0.12, 1.35, 0.14], [sg * 0.38, 8.55 + sg * 0.12, 1.7, 0.09], [sg * 0.38, 8.25 + sg * 0.12, 1.55, 0.11]], 6, X1), HM],
      [new THREE.ConeGeometry(0.07, 0.24, 4).translate(sg * 0.11, 10.72, 1.5), HM],
      [sweep([[1.25 + sg * 0.15, 7.6, 0.85, 0.17], [1.25 + sg * 0.17, 6.75, 0.95 + sg * 0.15, 0.13], [1.25 + sg * 0.17, 6.0, 0.85 + sg * 0.2, 0.085], [1.25 + sg * 0.17, 5.9, 1.05 + sg * 0.2, 0.07]], 6, X1), HM]]),
    [sweep([[1.25, 7.5, 0.85, 0.2, 1.4], [1.22, 7.95, 0.9, 0.19, 1.3], [1.18, 8.4, 0.98, 0.22, 1.5], [1.15, 8.65, 1.02, 0.16, 1.6], [1.14, 8.8, 1.04, 0.08, 1]], 8, X1), HM],
    [sweep([[1.13, 8.86, 1.05, 0.1], [1.12, 9.0, 1.08, 0.14], [1.1, 9.16, 1.1, 0.09]], 7, X1), HM],
    [sweep([[0.95, 8.68, 1.05, 0.09], [0.7, 9.1, 1.35, 0.075], [0.42, 9.6, 1.75, 0.06]], 5), HM],
    [sweep([[1.45, 8.66, 1.0, 0.09], [1.6, 8.2, 0.8, 0.075], [1.55, 7.8, 0.95, 0.06]], 5, X1), HM]]);
  LO = false;
  inst(horse, marble, OSM_HORSES.flatMap(([x, y]) => [T(x - 1.2, 0, -y, Math.PI / 2), T(-x + 1.2, 0, -y, -Math.PI / 2)]));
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
  add(colored([-1, 1].flatMap((sz): [THREE.BufferGeometry, number][] => [[box(1.6, 4.4, sideL, 0.8, 2.2, sz * sideZ), 0xd6c59e], [box(1.9, 0.35, sideL, 0.8, 4.5, sz * sideZ), 0xc4b088], [box(0.5, 1.0, sideL, 0.6, 5.15, sz * sideZ), 0xe0cea6], [box(2.4, 5.8, 2.4, 0.9, 2.9, sz * (EDGE.gateHalf + 1.2)), 0xdccaa2]])), stoneFlat, WORLD.halfW + 0.3, 0, 0);

  // --- Arbres. Tous ont une couronne opaque à normales arrondies qui porte la texture de feuilles (même matériau, mêmes teintes, même
  // tronc). Les 110 plus proches de la place : 3 lobes et, dans un maillage à part, 10 petites cartes de feuillage découpées qui cassent
  // la silhouette. Derrière eux : un lobe et 4 cartes seulement (la découpe coûte cher en remplissage). Les rangs à plus de 26 m de la
  // place, masqués par les précédents, ne sont pas dessinés.
  const rt = rng(8), C = new THREE.Vector3(0, 6.6, 0), v = new THREE.Vector3(), n = new THREE.Vector3(), c = new THREE.Vector3(), tg = new THREE.Vector3();
  const finish = (parts: THREE.BufferGeometry[], shade: number[]) => { const g = mergeGeometries(parts)!, p = g.attributes.position, nor = g.attributes.normal, arr = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).sub(C); v.y += 1.6; v.normalize(); nor.setXYZ(i, v.x, v.y, v.z);
      const k = shade[i] * THREE.MathUtils.clamp((p.getY(i) - 2.4) / 6.5, 0.5, 1); arr[i * 3] = arr[i * 3 + 1] = arr[i * 3 + 2] = k; }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3)); return g; };
  type Lobe = [number, number, number, number, number];
  const lobeGeo = (lobes: Lobe[], lump: number, bump: number) => { const parts: THREE.BufferGeometry[] = [], shade: number[] = [];
    for (const [x, y, z, rad, det] of lobes) { const g = new THREE.IcosahedronGeometry(rad, det), p = g.attributes.position, uv = g.attributes.uv;
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = 1 + Math.sin(v.x * 12.9 + v.y * 78.2 + v.z * 37.7) * lump * 0.5 + Math.sin(v.x * 1.1 + x) * Math.sin(v.z * 1.3 + 1 + z) * Math.cos(v.y * 0.9) * bump; p.setXYZ(i, v.x * k + x, v.y * k * 0.92 + y, v.z * k + z); }
      // Une seule projection pour toute la couronne (pas de couture d'un triangle à l'autre) : biais horizontal et hauteur
      for (let i = 0; i < p.count; i++) { uv.setXY(i, (p.getX(i) * 0.8 + p.getZ(i) * 0.6) / 13, 0.04 + 0.42 * THREE.MathUtils.clamp((p.getY(i) - 3.2) / 8, 0, 1)); shade.push(1); }
      parts.push(g); }
    return finish(parts, shade); };
  const LOBES: Lobe[] = [[0.3, 7.6, -0.2, 3.1, 1], [1.7, 6.3, 1.5, 2.6, 1], [-1.9, 6.5, -0.9, 2.7, 1]];
  const cardGeo = (L: Lobe[], count: number) => { const parts: THREE.BufferGeometry[] = [], shade: number[] = [];
    const card = (c: THREE.Vector3, n: THREE.Vector3, size: number, k: number) => { const g = new THREE.PlaneGeometry(size * 1.5, size * 0.9), uv = g.attributes.uv; for (let i = 0; i < 4; i++) uv.setY(i, 0.52 + uv.getY(i) * 0.47);
      g.lookAt(n); g.applyMatrix4(new THREE.Matrix4().makeRotationAxis(n, (rt() - 0.5) * 0.8)); g.translate(c.x, c.y, c.z); parts.push(g.toNonIndexed()); for (let i = 0; i < 6; i++) shade.push(k); };
    // Cartes réparties sur les lobes (spirale). Sur les flancs elles sont à plat sur la surface, face au promeneur ; au sommet elles
    // sont dressées (sinon on les verrait par la tranche depuis le sol).
    for (let i = 0; i < count; i++) { const [x, y, z, rad] = L[i % L.length], q = Math.floor(i / L.length), hy = 0.8 - q / (count / L.length) * 0.9 + (rt() - 0.5) * 0.2, a = q * 2.4 + i * 1.3 + rt(), rr = Math.sqrt(Math.max(0.05, 1 - hy * hy));
      n.set(Math.cos(a) * rr, hy, Math.sin(a) * rr).normalize(); c.set(x, y, z).addScaledVector(n, rad * 1.02);
      if (hy > 0.5) { tg.set(n.z, 0, -n.x).normalize(); card(c, tg, 2.0 + rt() * 0.5, 1.0 + rt() * 0.2); } else card(c, n.clone(), 2.1 + rt() * 0.6, 0.95 + rt() * 0.2); }
    return finish(parts, shade); };
  const r = rng(42), outside = (x: number, y: number) => Math.max(Math.abs(x) - WORLD.halfW, Math.abs(y) - WORLD.halfH);
  const real = OSM_TREES.filter(([x, y]) => outside(x, y) > 1.5 && -y < BANK - 2 && !(y > -zF - 2 && Math.abs(x) < WORLD.halfW + 4)).sort((p, q) => outside(p[0], p[1]) - outside(q[0], q[1])).slice(0, 380);
  const TONES = [0x76a254, 0x8cae5c, 0x66914c, 0x9cae5e], nearT: THREE.Matrix4[] = [], farT: THREE.Matrix4[] = [], nearC: number[] = [], farC: number[] = [];
  for (const [x, y] of real) { const m = T(x, 0, -y, r() * 6, 0.85 + r() * 0.4), c = TONES[Math.floor(r() * 4)], d = outside(x, y);
    if (nearT.length < NEAR_TREES && d < 16) { nearT.push(m); nearC.push(c); } else if (d < 26) { farT.push(m); farC.push(c); } }
  const cc = new THREE.Color(), leafTex = foliageTexture(); leafTex.wrapS = THREE.RepeatWrapping;
  const leafMat = new THREE.MeshLambertMaterial({ vertexColors: true, map: leafTex, emissive: 0x141e0c });
  const tint = (m: THREE.InstancedMesh, cols: number[]) => cols.forEach((c, i) => m.setColorAt(i, cc.setHex(c)));
  const FAR_LOBE: Lobe[] = [[0, 7.1, 0, 3.6, 1]], cardMat = new THREE.MeshLambertMaterial({ vertexColors: true, map: leafTex, alphaTest: 0.42, side: THREE.DoubleSide, emissive: 0x141e0c });
  tint(inst(lobeGeo(LOBES, 0.12, 0.19), leafMat, nearT), nearC); tint(inst(lobeGeo(FAR_LOBE, 0.12, 0.08), leafMat, farT), farC);
  tint(inst(cardGeo(LOBES, TREE_CARDS), cardMat, nearT), nearC); tint(inst(cardGeo(FAR_LOBE, 4), cardMat, farT), farC);
  inst(colored([[new THREE.CylinderGeometry(0.2, 0.36, 5.6, 5, 1, true).translate(0, 2.8, 0), 0x5a4a3c]]), weather(new THREE.MeshLambertMaterial({ vertexColors: true }), 0, 1.6), [...nearT, ...farT]);

  const off = new THREE.Vector3();
  return {
    scene,
    setShadows(on) { sun.castShadow = on; },
    props,
    // Renverse un potelet ou un feu dans la direction du choc (dx, dy)
    knockProp(i, dx, dy, now) { const q = props[i]; if (q.down) return; const d = Math.hypot(dx, dy) || 1; q.down = true; q.dx = dx / d; q.dy = dy / d; q.t0 = now; falling.push(i); },
    update(t, px, py) {
      // L'ombre dynamique ne couvre que les environs du joueur ; elle est recalée sur la grille de texels pour ne pas scintiller
      const texel = 48 / 1024, cx = Math.round(px / texel) * texel, cz = Math.round(-py / texel) * texel;
      sun.target.position.set(cx, 0, cz); off.copy(sunDir).multiplyScalar(80); sun.position.set(cx + off.x, off.y, cz + off.z); sun.target.updateMatrixWorld();
      for (let k = falling.length - 1; k >= 0; k--) {
        const i = falling[k], q = props[i], a = Math.min(1, (t * 1000 - q.t0) / 380), ang = (1 - (1 - a) * (1 - a)) * 1.5;
        fAxis.set(-q.dy, 0, -q.dx).normalize(); fq.setFromAxisAngle(fAxis, ang); fq2.setFromAxisAngle(fUp, q.h); fq.multiply(fq2);
        fPos.set(q.x + q.dx * a * 0.5, 0.06 * a, -(q.y + q.dy * a * 0.5)); dm.compose(fPos, fq, fOne);
        if (q.kind === 0) { bolMesh.setMatrixAt(i, dm); bolMesh.instanceMatrix.needsUpdate = true; } else { sigMesh.setMatrixAt(i - nBol, dm); sigMesh.instanceMatrix.needsUpdate = true; }
        if (a >= 1) falling.splice(k, 1);
      }
      waves.offset.set(t * 0.03, t * 0.021); riverWaves.offset.set(t * 0.02, t * 0.05);
      streaks.offset.y = t * 0.8;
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

export interface CarVisual { root: THREE.Group; chassis: THREE.Object3D; frontWheels: THREE.Object3D[]; wheels: THREE.Object3D[] }

const wheelGeo = colored([[cyl(0.35, 0.35, 0.24, 16).rotateX(Math.PI / 2), 0x18181c], [cyl(0.21, 0.21, 0.26, 10).rotateX(Math.PI / 2), 0xb9bcc4], [cyl(0.07, 0.07, 0.28, 6).rotateX(Math.PI / 2), 0x55585f]]);
const rearGeo = mergeGeometries([wheelGeo.clone().translate(0, 0, 0.84), wheelGeo.clone().translate(0, 0, -0.84)])!;
// Profil latéral lissé : chaque sommet est arrondi par une courbe passant par les milieux des segments voisins.
function profile(pts: [number, number][], width: number, bevel: number, smooth = true): THREE.BufferGeometry {
  const s = new THREE.Shape(), n = pts.length, mid = (i: number) => [(pts[i][0] + pts[(i + 1) % n][0]) / 2, (pts[i][1] + pts[(i + 1) % n][1]) / 2];
  if (smooth) { const m0 = mid(0); s.moveTo(m0[0], m0[1]); for (let i = 1; i <= n; i++) { const c = pts[i % n], m = mid(i % n); if (c[1] < 0.35) { s.lineTo(c[0], c[1]); s.lineTo(m[0], m[1]); } else s.quadraticCurveTo(c[0], c[1], m[0], m[1]); } }
  else { pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath(); }
  return new THREE.ExtrudeGeometry(s, { depth: width - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 3 }).translate(0, 0, -(width - bevel * 2) / 2);
}

interface CarGeo { paint: THREE.BufferGeometry; rest: THREE.BufferGeometry; L: number }
const carGeoCache = new Map<number, CarGeo>();
// kind 0 : berline, 1 : citadine, 2 : taxi (lumineux de toit sans marque).
function carGeo(kind: number): CarGeo {
  let c = carGeoCache.get(kind); if (c) return c;
  const L = kind === 1 ? 0.88 : 1, top = kind === 1 ? 1.5 : 1.42;
  const body = profile([[-2.08 * L, 0.3], [2.02 * L, 0.3], [2.12 * L, 0.46], [2.1 * L, 0.7], [1.95 * L, 0.82], [1.5 * L, 0.9], [0.86 * L, 0.97], [-1.42 * L, 1.0], [-1.85 * L, kind === 1 ? 0.99 : 0.95], [-2.06 * L, kind === 1 ? 0.95 : 0.88], [-2.13 * L, 0.6]], 1.78, 0.16);
  const cabPts: [number, number][] = kind === 1 ? [[0.9 * L, 0.95], [0.4 * L, top - 0.04], [0.2 * L, top], [-1.5 * L, top], [-1.7 * L, top - 0.06], [-1.95 * L, 0.97]] : [[0.9, 0.95], [0.36, top - 0.04], [0.16, top], [-0.85, top], [-1.02, top - 0.05], [-1.5, 0.98]];
  const cabin = profile(cabPts, 1.5, 0.12, false);
  const rx0 = cabPts[2][0], rx1 = cabPts[3][0], bx = (rx0 + rx1) / 2;
  const bare = (g: THREE.BufferGeometry) => { const n = g.index ? g.toNonIndexed() : g; n.deleteAttribute('uv'); return n; };
  // Peinture : caisse, pavillon, montants, rétroviseurs
  const paint = mergeGeometries([body, box(rx0 - rx1 + 0.12, 0.05, 1.5, bx, top + 0.035, 0), box(0.09, top - 0.96, 1.6, bx + 0.05, (top + 0.98) / 2, 0),
    box(0.16, 0.1, 0.14, 0.72 * L, 1.05, 0.95), box(0.16, 0.1, 0.14, 0.72 * L, 1.05, -0.95)].map(bare))!;
  const parts: Part[] = [[cabin, 0x0e141b], [box(0.1, 0.16, 0.42, 2.1 * L, 0.66, 0.6), 0xfff6d8], [box(0.1, 0.16, 0.42, 2.1 * L, 0.66, -0.6), 0xfff6d8], [box(0.08, 0.2, 0.7, 2.13 * L, 0.5, 0), 0x16181c],
    [box(0.1, 0.14, 0.4, -2.12 * L, 0.74, 0.62), 0xc7281e], [box(0.1, 0.14, 0.4, -2.12 * L, 0.74, -0.62), 0xc7281e], [box(0.06, 0.12, 0.44, -2.15 * L, 0.5, 0), 0xf2f2ee],
    [box(4.3 * L, 0.14, 1.84, 0, 0.3, 0), 0x1b1c20], [box(4.36 * L, 0.1, 1.5, 0, 0.42, 0), 0x2a2b30]];
  // Passages de roue sombres
  for (const wx of [1.3 * L, -1.3 * L]) for (const z of [0.86, -0.86]) parts.push([cyl(0.43, 0.43, 0.1, 12).rotateX(Math.PI / 2).translate(wx, 0.4, z), 0x0c0c0e]);
  if (kind === 2) parts.push([box(0.42, 0.14, 0.24, bx, top + 0.14, 0), 0xffe9a0]);
  c = { paint, rest: colored(parts), L }; carGeoCache.set(kind, c); return c;
}
const restMat = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.75, roughness: 0.16 });

// Voiture générique inventée (avant = +x) : carrosserie profilée et peinture réfléchissante. 6 draw calls.
export function buildCar(color: number, kind = 0): CarVisual {
  const root = new THREE.Group(), chassis = new THREE.Group(), geo = carGeo(kind), L = geo.L;
  const body = new THREE.Mesh(geo.paint, new THREE.MeshStandardMaterial({ color, metalness: 0.6, roughness: 0.26 }));
  const rest = new THREE.Mesh(geo.rest, restMat);
  body.castShadow = true; chassis.add(body, rest);
  const wheels: THREE.Object3D[] = [], frontWheels: THREE.Object3D[] = [], wx = 1.3 * L;
  for (const z of [0.84, -0.84]) {
    const pivot = new THREE.Group(); pivot.position.set(wx, 0.35, z);
    const w = new THREE.Mesh(wheelGeo, vcSmooth); pivot.add(w); root.add(pivot); wheels.push(w); frontWheels.push(pivot);
  }
  const rear = new THREE.Mesh(rearGeo, vcSmooth); rear.position.set(-wx, 0.35, 0); root.add(rear); wheels.push(rear);
  const blob = blobShadow(5.2 * L, 2.5, 0.55); blob.position.set(0, 0.03, 0); root.add(blob);
  root.add(chassis);
  return { root, chassis, frontWheels, wheels };
}

// Circulation : toutes les voitures automatiques en 3 draw calls (caisses teintées par instance, reste, roues).
export interface Traffic { set(i: number, x: number, y: number, h: number): void; commit(): void }
export function buildTraffic(scene: THREE.Scene, n: number): Traffic {
  const geo = carGeo(0), wheelsAll = mergeGeometries([wheelGeo.clone().translate(1.3, 0.35, 0.84), wheelGeo.clone().translate(1.3, 0.35, -0.84), rearGeo.clone().translate(-1.3, 0.35, 0)])!;
  const a = new THREE.InstancedMesh(geo.paint, new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.6, roughness: 0.28 }), n);
  const b = new THREE.InstancedMesh(geo.rest, restMat, n), w = new THREE.InstancedMesh(wheelsAll, vcSmooth, n);
  const shadow = new THREE.InstancedMesh(new THREE.PlaneGeometry(5.2, 2.5).rotateX(-Math.PI / 2).translate(0, 0.03, 0), new THREE.MeshBasicMaterial({ map: blobTex(), transparent: true, depthWrite: false, opacity: 0.55 }), n);
  const cols = [0xe8e6e1, 0x23262b, 0x8d9299, 0x2c4a7a, 0x7a1f24, 0xd8d2c2, 0x3d4a42, 0x9a6b3a, 0x5b6068, 0xc8ccd2], c = new THREE.Color();
  for (let i = 0; i < n; i++) a.setColorAt(i, c.setHex(cols[i % cols.length]));
  a.castShadow = true;
  for (const m of [a, b, w, shadow]) { m.frustumCulled = false; scene.add(m); }
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  return {
    set(i, x, y, h) { q.setFromAxisAngle(up, h); p.set(x, 0, -y); m4.compose(p, q, one); a.setMatrixAt(i, m4); b.setMatrixAt(i, m4); w.setMatrixAt(i, m4); shadow.setMatrixAt(i, m4); },
    commit() { for (const m of [a, b, w, shadow]) m.instanceMatrix.needsUpdate = true; },
  };
}

// Phares et feux arrière de toutes les voitures : halos additifs, 1 draw call.
export interface CarLights { set(i: number, x: number, y: number, h: number): void; commit(): void }
export function buildCarLights(scene: THREE.Scene, n: number): CarLights {
  const tex = canvasTex(32, 32, g => { const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.3, 'rgba(255,255,255,0.4)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 32, 32); });
  const geo = new THREE.BufferGeometry(), pos = new Float32Array(n * 12), col = new Float32Array(n * 12);
  for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { const o = (i * 4 + k) * 3, head = k < 2; col[o] = 1; col[o + 1] = head ? 0.9 : 0.12; col[o + 2] = head ? 0.7 : 0.08; }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ map: tex, size: 1.15, sizeAttenuation: true, vertexColors: true, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false }));
  pts.frustumCulled = false; scene.add(pts);
  return {
    set(i, x, y, h) {
      const cx = Math.cos(h), cy = Math.sin(h);
      for (let k = 0; k < 4; k++) { const f = k < 2 ? 2.14 : -2.16, side = k % 2 ? 0.6 : -0.6, o = (i * 4 + k) * 3; pos[o] = x + cx * f - cy * side; pos[o + 1] = k < 2 ? 0.67 : 0.75; pos[o + 2] = -(y + cy * f + cx * side); }
    },
    commit() { geo.attributes.position.needsUpdate = true; },
  };
}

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
