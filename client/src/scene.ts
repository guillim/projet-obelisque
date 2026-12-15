// Décor provisoire de la place (M1) : volumes stylisés, peu de draw calls, aucune ombre dynamique.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ISLAND, START_LINE, STATICS, WORLD } from '@shared/world';

const C = {
  stone: 0xe6d5b0, stoneDark: 0xc9b58d, asphalt: '#8a93a0', granite: 0xcf9f86, gold: 0xf0bf4a,
  bronze: 0x5c9480, slate: 0x5a6072, water: 0x6fb3c9, tree: 0x7fae62, treeDark: 0x659a58, haze: 0xf3cfa4,
};
// Direction des ombres au sol (soleil bas à l'ouest-sud-ouest) et allongement.
const SH = { dx: 0.92, dy: 0.39, k: 2.3 };

function rng(seed: number) { return () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296); }

function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}

function groundTexture(maxSize: number): THREE.CanvasTexture {
  const W = Math.min(2048, maxSize), H = Math.round(W * WORLD.halfH / WORLD.halfW);
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d')!;
  const s = W / (WORLD.halfW * 2);
  const X = (x: number) => (x + WORLD.halfW) * s, Y = (y: number) => (WORLD.halfH - y) * s;

  g.fillStyle = '#e3d2ad'; g.fillRect(0, 0, W, H);                       // trottoirs / dallage
  g.fillStyle = C.asphalt; roundRect(g, X(-166), Y(91), 332 * s, 182 * s, 26 * s); g.fill();   // chaussée
  // Grain léger de l'asphalte
  const r = rng(7);
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.045)';
    g.fillRect(r() * W, r() * H, 2 + r() * 5, 2 + r() * 5);
  }
  // Voies en pointillés autour du terre-plein
  g.setLineDash([5 * s, 7 * s]); g.lineWidth = 0.35 * s; g.strokeStyle = 'rgba(255,255,255,0.5)';
  for (const off of [14, 28, 42]) {
    const h2 = Math.min(ISLAND.hh + off, 88);
    roundRect(g, X(-ISLAND.hw - off), Y(h2), (ISLAND.hw + off) * 2 * s, h2 * 2 * s, (ISLAND.radius + off * 0.6) * s);
    g.stroke();
  }
  g.setLineDash([]);
  // Terre-plein central
  g.fillStyle = '#ead9b6'; roundRect(g, X(-ISLAND.hw), Y(ISLAND.hh), ISLAND.hw * 2 * s, ISLAND.hh * 2 * s, ISLAND.radius * s); g.fill();
  g.lineWidth = 0.8 * s; g.strokeStyle = '#bfa87c'; g.stroke();
  g.lineWidth = 0.25 * s; g.strokeStyle = 'rgba(160,135,95,0.5)';
  for (let y = -70; y <= 70; y += 10) { g.beginPath(); g.moveTo(X(-ISLAND.hw + 4), Y(y)); g.lineTo(X(ISLAND.hw - 4), Y(y)); g.stroke(); }
  // Ligne de départ à damier
  const n = 14, cw = (START_LINE.x1 - START_LINE.x0) / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) {
    g.fillStyle = (i + j) % 2 ? '#f6f1e6' : '#2a2233';
    g.fillRect(X(START_LINE.x0 + i * cw), Y(1.6 - j * 1.6), cw * s + 1, 1.6 * s + 1);
  }
  // Ombres longues de fin d'après-midi
  g.fillStyle = 'rgba(46,34,74,0.34)';
  const shadowQuad = (x: number, y: number, half: number, h: number, tip = half) => {
    const px = -SH.dy, py = SH.dx, L = h * SH.k;
    g.beginPath();
    g.moveTo(X(x + px * half), Y(y + py * half)); g.lineTo(X(x - px * half), Y(y - py * half));
    g.lineTo(X(x + SH.dx * L - px * tip), Y(y + SH.dy * L - py * tip)); g.lineTo(X(x + SH.dx * L + px * tip), Y(y + SH.dy * L + py * tip));
    g.closePath(); g.fill();
  };
  for (const sh of STATICS) {
    if (sh.tag === 'obelisk') { shadowQuad(sh.x, sh.y, 4.2, 4); shadowQuad(sh.x, sh.y, 1.4, 27, 0.2); }
    else if (sh.tag === 'fountain') { shadowQuad(sh.x, sh.y, 9.5, 1.2); shadowQuad(sh.x, sh.y, 2.2, 6, 1.2); }
    else if (sh.tag === 'pavilion') shadowQuad(sh.x, sh.y, 3.6, 8.5, 2.2);
    else if (sh.tag === 'lamp') shadowQuad(sh.x, sh.y, 0.35, 9, 0.25);
  }
  // Voile de lumière chaude
  const grad = g.createLinearGradient(0, 0, W, 0);
  grad.addColorStop(0, 'rgba(255,196,120,0.16)'); grad.addColorStop(1, 'rgba(120,110,170,0.10)');
  g.fillStyle = grad; g.fillRect(0, 0, W, H);

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  return tex;
}

function skyTexture(): THREE.CanvasTexture {
  const cv = document.createElement('canvas'); cv.width = 4; cv.height = 256;
  const g = cv.getContext('2d')!;
  const gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, '#6f93c4'); gr.addColorStop(0.45, '#c9c3cf'); gr.addColorStop(0.62, '#f6cf9b'); gr.addColorStop(1, '#f3cfa4');
  g.fillStyle = gr; g.fillRect(0, 0, 4, 256);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function buildScene(renderer: THREE.WebGLRenderer): THREE.Scene {
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(C.haze, 140, 620);

  const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 16, 12),
    new THREE.MeshBasicMaterial({ map: skyTexture(), side: THREE.BackSide, fog: false, depthWrite: false }));
  scene.add(sky);

  scene.add(new THREE.HemisphereLight(0xffe6c4, 0x6d6f8c, 1.15));
  const sun = new THREE.DirectionalLight(0xffcf96, 2.1);
  sun.position.set(-SH.dx * 100, 46, SH.dy * 100);
  scene.add(sun);

  const lam = (color: number, extra: THREE.MeshLambertMaterialParameters = {}) => new THREE.MeshLambertMaterial({ color, ...extra });
  const stone = lam(C.stone), stoneDark = lam(C.stoneDark), bronze = lam(C.bronze), slate = lam(C.slate);
  const gold = lam(C.gold, { emissive: 0x7a5510 });
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, ry = 0) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; m.matrixAutoUpdate = false; m.updateMatrix(); scene.add(m); return m;
  };

  // Sol
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(WORLD.halfW * 2, WORLD.halfH * 2),
    new THREE.MeshLambertMaterial({ map: groundTexture(renderer.capabilities.maxTextureSize) }));
  ground.rotation.x = -Math.PI / 2; scene.add(ground);
  const far = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400), lam(0xd8c8a4));
  far.rotation.x = -Math.PI / 2; far.position.y = -0.08; scene.add(far);

  // Obélisque
  add(new THREE.BoxGeometry(8.4, 1.2, 8.4), stoneDark, 0, 0.6, 0);
  add(new THREE.BoxGeometry(4.2, 4.6, 4.2), stone, 0, 3.5, 0);
  add(new THREE.CylinderGeometry(1.05, 1.75, 21.5, 4), lam(C.granite, { flatShading: true }), 0, 16.55, 0, Math.PI / 4);
  add(new THREE.ConeGeometry(1.08, 2.2, 4), gold, 0, 28.4, 0, Math.PI / 4);

  // Fontaines
  for (const f of STATICS.filter(s => s.tag === 'fountain')) {
    const z = -f.y;
    add(new THREE.CylinderGeometry(9.5, 9.8, 0.9, 28), stone, f.x, 0.45, z);
    add(new THREE.CylinderGeometry(8.7, 8.7, 0.1, 28), lam(C.water, { emissive: 0x1d4a5c }), f.x, 0.93, z);
    add(new THREE.CylinderGeometry(1.0, 1.5, 3.6, 10), bronze, f.x, 2.4, z);
    add(new THREE.CylinderGeometry(3.6, 1.2, 0.7, 14), bronze, f.x, 4.4, z);
    add(new THREE.CylinderGeometry(0.5, 0.8, 2.2, 8), bronze, f.x, 5.8, z);
    add(new THREE.CylinderGeometry(1.7, 0.5, 0.45, 12), gold, f.x, 7.0, z);
  }

  // Pavillons et statues (silhouettes stylisées)
  for (const p of STATICS.filter(s => s.tag === 'pavilion')) {
    const z = -p.y;
    add(new THREE.BoxGeometry(7, 5.2, 7), stone, p.x, 2.6, z);
    add(new THREE.BoxGeometry(7.8, 0.5, 7.8), stoneDark, p.x, 5.4, z);
    add(new THREE.CylinderGeometry(0.9, 1.5, 2.6, 7), lam(0xf1e6cf, { flatShading: true }), p.x, 6.9, z);
    add(new THREE.SphereGeometry(0.62, 8, 6), lam(0xf1e6cf, { flatShading: true }), p.x, 8.6, z);
  }

  // Colonnes rostrales (instanciées)
  const lamps = STATICS.filter(s => s.tag === 'lamp');
  const shaft = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.28, 0.42, 8.5, 7), bronze, lamps.length);
  const globe = new THREE.InstancedMesh(new THREE.SphereGeometry(0.55, 8, 6), lam(0xfff1c9, { emissive: 0xc98f2a }), lamps.length);
  const m4 = new THREE.Matrix4();
  lamps.forEach((l, i) => { m4.makeTranslation(l.x, 4.25, -l.y); shaft.setMatrixAt(i, m4); m4.makeTranslation(l.x, 8.9, -l.y); globe.setMatrixAt(i, m4); });
  scene.add(shaft, globe);

  // Palais nord (façades à colonnade, provisoires) de part et d'autre de la rue Royale
  const zN = -(WORLD.halfH + 16);
  const cols: THREE.Matrix4[] = [];
  for (const sx of [-1, 1]) {
    const cx = sx * 78;
    add(new THREE.BoxGeometry(100, 7, 22), stoneDark, cx, 3.5, zN);
    add(new THREE.BoxGeometry(100, 13, 18), stone, cx, 13.5, zN - 2);
    add(new THREE.BoxGeometry(102, 1.6, 23), stone, cx, 20.8, zN);
    add(new THREE.BoxGeometry(96, 3.2, 16), slate, cx, 23.2, zN - 2);
    for (const ex of [-42, 42]) add(new THREE.BoxGeometry(14, 16, 23.5), stone, cx + ex, 14, zN);
    for (let x = -33; x <= 33; x += 5.5) cols.push(new THREE.Matrix4().makeTranslation(cx + x, 13.5, zN + 9.6));
  }
  const colMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.75, 0.85, 13, 8), lam(0xf0e2c2), cols.length);
  cols.forEach((m, i) => colMesh.setMatrixAt(i, m)); scene.add(colMesh);
  // Lointains : silhouettes dans la brume
  const hazeMat = lam(0xd9c3a6);
  add(new THREE.BoxGeometry(44, 26, 90), hazeMat, 0, 13, -400);           // au nord, au bout de la rue
  add(new THREE.BoxGeometry(110, 22, 40), hazeMat, 0, 11, 330);           // au sud, de l'autre côté du fleuve
  // Fleuve et quai
  add(new THREE.BoxGeometry(520, 0.1, 110), lam(0x7fa6b8, { emissive: 0x1c3644 }), 0, -0.02, WORLD.halfH + 80);
  add(new THREE.BoxGeometry(400, 1.1, 1.2), stone, 0, 0.55, WORLD.halfH + 1);
  add(new THREE.BoxGeometry(400, 1.1, 1.2), stone, 0, 0.55, -WORLD.halfH - 1);

  // Arbres à l'ouest et à l'est (instanciés)
  const r = rng(42); const trees: [number, number, number][] = [];
  for (const sx of [-1, 1]) for (let i = 0; i < 90; i++) {
    const x = sx * (WORLD.halfW + 8 + r() * 120), z = (r() - 0.5) * 260;
    if (Math.abs(z) < 16) continue;                                        // percée de l'axe est-ouest
    trees.push([x, z, 0.8 + r() * 0.6]);
  }
  const crown = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(5.2, 0), lam(C.tree, { flatShading: true }), trees.length);
  const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.4, 0.5, 5, 5), lam(0x6a5140), trees.length);
  const q = new THREE.Quaternion(), sc = new THREE.Vector3(), po = new THREE.Vector3(), col = new THREE.Color();
  trees.forEach(([x, z, k], i) => {
    q.setFromEuler(new THREE.Euler(0, x * 1.7, 0)); sc.set(k, k * 1.15, k); po.set(x, 3 + 5.5 * k, z);
    m4.compose(po, q, sc); crown.setMatrixAt(i, m4);
    col.setHex(i % 3 ? C.tree : C.treeDark); crown.setColorAt(i, col);
    m4.makeTranslation(x, 2.5, z); trunk.setMatrixAt(i, m4);
  });
  scene.add(crown, trunk);
  for (const sx of [-1, 1]) add(new THREE.BoxGeometry(1.2, 1.1, WORLD.halfH * 2), stone, sx * (WORLD.halfW + 1), 0.55, 0);

  return scene;
}


function blobShadow(w: number, d: number): THREE.Mesh {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const g = cv.getContext('2d')!; const gr = g.createRadialGradient(32, 32, 6, 32, 32, 32);
  gr.addColorStop(0, 'rgba(30,20,50,0.55)'); gr.addColorStop(1, 'rgba(30,20,50,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; return m;
}

// Fusionne des boîtes colorées en un seul maillage (couleurs par sommet) : un seul draw call.
type BoxSpec = [w: number, h: number, d: number, x: number, y: number, z: number, color: number];
function mergedBoxes(specs: BoxSpec[]): THREE.BufferGeometry {
  const col = new THREE.Color();
  const geos = specs.map(([w, h, d, x, y, z, c]) => {
    const g = new THREE.BoxGeometry(w, h, d).toNonIndexed(); g.translate(x, y, z);
    col.setHex(c); const n = g.attributes.position.count, arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { arr[i * 3] = col.r; arr[i * 3 + 1] = col.g; arr[i * 3 + 2] = col.b; }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3)); return g;
  });
  return mergeGeometries(geos)!;
}
const vcMat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });

export interface WalkerVisual { root: THREE.Group; body: THREE.Group; legL: THREE.Object3D; legR: THREE.Object3D; armL: THREE.Object3D; armR: THREE.Object3D }

// Personnage stylisé en volumes simples (avant = +x), animé par code : aucun fichier externe. 6 draw calls.
export function buildWalker(shirt: number): WalkerVisual {
  const root = new THREE.Group(), body = new THREE.Group();
  const skin = 0xe9b98f, pants = 0x34405a, shoe = 0x23232b, hair = 0x3a2a22;
  body.add(new THREE.Mesh(mergedBoxes([[0.3, 0.62, 0.5, 0, 1.22, 0, shirt], [0.26, 0.28, 0.28, 0.01, 1.71, 0, skin], [0.29, 0.1, 0.3, -0.01, 1.87, 0, hair]]), vcMat));
  const limb = (z: number, y: number, len: number, w: number, c: number, end: number) => {
    const m = new THREE.Mesh(mergedBoxes([[w, len, w, 0, -len / 2, 0, c], [w + 0.06, 0.1, w, 0.03, -len - 0.04, 0, end]]), vcMat);
    m.position.set(0, y, z); body.add(m); return m;
  };
  const legL = limb(0.13, 0.92, 0.8, 0.2, pants, shoe), legR = limb(-0.13, 0.92, 0.8, 0.2, pants, shoe);
  const armL = limb(0.33, 1.5, 0.55, 0.14, shirt, skin), armR = limb(-0.33, 1.5, 0.55, 0.14, shirt, skin);
  const blob = blobShadow(1.5, 1.3); blob.position.y = 0.03; root.add(blob);
  root.add(body);
  return { root, body, legL, legR, armL, armR };
}

export interface CarVisual { root: THREE.Group; chassis: THREE.Object3D; frontWheels: THREE.Object3D[]; wheels: THREE.Object3D[] }

const wheelGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.28, 12); wheelGeo.rotateX(Math.PI / 2);
const rearGeo = mergeGeometries([wheelGeo.clone().translate(0, 0, 0.86), wheelGeo.clone().translate(0, 0, -0.86)])!;
const wheelMat = new THREE.MeshLambertMaterial({ color: 0x1d1d22 });

// Voiture générique en volumes simples (avant = +x). 5 draw calls.
export function buildCar(color: number): CarVisual {
  const root = new THREE.Group();
  const chassis = new THREE.Mesh(mergedBoxes([
    [4.2, 0.62, 1.82, 0, 0.62, 0, color], [1.0, 0.2, 1.7, 1.5, 0.98, 0, color],
    [2.15, 0.62, 1.6, -0.25, 1.22, 0, 0x26303d], [2.0, 0.08, 1.5, -0.25, 1.56, 0, color],
    [0.08, 0.2, 1.5, 2.11, 0.68, 0, 0xfff3c4], [0.08, 0.2, 1.5, -2.11, 0.7, 0, 0xd9483b],
  ]), vcMat);
  const wheels: THREE.Object3D[] = [], frontWheels: THREE.Object3D[] = [];
  for (const z of [0.86, -0.86]) {
    const pivot = new THREE.Group(); pivot.position.set(1.3, 0.36, z);
    const w = new THREE.Mesh(wheelGeo, wheelMat); pivot.add(w); root.add(pivot); wheels.push(w); frontWheels.push(pivot);
  }
  const rear = new THREE.Mesh(rearGeo, wheelMat); rear.position.set(-1.3, 0.36, 0); root.add(rear); wheels.push(rear);
  const blob = blobShadow(6.4, 3.4); blob.position.set(0.5, 0.03, -0.2); root.add(blob);
  root.add(chassis);
  return { root, chassis, frontWheels, wheels };
}

// Étiquette de pseudo au-dessus d'un joueur.
export function buildLabel(text: string): THREE.Sprite {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64;
  const g = cv.getContext('2d')!;
  g.font = '600 30px -apple-system, "Segoe UI", Roboto, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const w = Math.min(244, g.measureText(text).width + 28);
  g.fillStyle = 'rgba(42,34,51,0.72)'; g.beginPath(); g.roundRect(128 - w / 2, 10, w, 44, 14); g.fill();
  g.fillStyle = '#fff'; g.fillText(text, 128, 33, 228);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  sp.scale.set(3.6, 0.9, 1); return sp;
}
