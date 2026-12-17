// Voitures : géométrie générée par code (aucun fichier externe), fusionnée et instanciée.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { blobTex } from './scene';

type G = CanvasRenderingContext2D;
function canvasTex(w: number, h: number, draw: (g: G, w: number, h: number) => void): THREE.CanvasTexture {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  draw(cv.getContext('2d')!, w, h);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}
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
const vcSmooth = new THREE.MeshLambertMaterial({ vertexColors: true });
function blobShadow(w: number, d: number, a = 0.5): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: blobTex(), transparent: true, depthWrite: false, opacity: a }));
  m.rotation.x = -Math.PI / 2; return m;
}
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

