// Densité (T39) : ce qui remplit la place sans coûter d'image.
//  - paintBreakup : plaques, reprises d'enrobé, tranchées rebouchées, traces de pneus, taches et fissures peintes dans la
//    texture du sol existante (aucun appel de dessin, aucun texel de plus) ;
//  - buildStreetLife : kiosques à journaux et trottinettes fusionnés en un seul maillage (un appel de dessin), et des volées de
//    pigeons en un seul maillage instancié (un appel de dessin) qui s'envolent quand on approche.
// Tout est généré ici : aucune marque, aucun titre de journal (des aplats de couleur).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { groundAt, inWorld, KIOSKS, lanePoint, LANES, PARKED, SCOOTERS, STATICS, surfaceAt, WORLD } from '@shared/world';

type G = CanvasRenderingContext2D;
function rng(seed: number) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

/** Peint l'usure de la chaussée et des dallages par-dessus la couleur du sol (toile W × H de scene.ts, nord en haut). */
export function paintBreakup(g: G, W: number, H: number): void {
  const s = W / (WORLD.halfW * 2), sy = H / (WORLD.halfH * 2), X = (x: number) => (x + WORLD.halfW) * s, Y = (y: number) => (WORLD.halfH - y) * sy;
  const r = rng(3907), p = { x: 0, y: 0, h: 0 }, q = { x: 0, y: 0, h: 0 };
  const px = Math.max(1, s * 0.11);                                             // trait le plus fin (un texel environ)
  // un point de chaussée près d'une file : à l'abscisse s d'une file, décalé de d sur le côté
  const onLane = (d: number) => { const l = LANES[Math.floor(r() * LANES.length)]; lanePoint(l, r() * l.L, p); p.x += Math.sin(p.h) * d; p.y -= Math.cos(p.h) * d; return l; };
  const anyAt = (want: (sf: string) => boolean): boolean => { for (let k = 0; k < 40; k++) { p.x = (r() * 2 - 1) * (WORLD.halfW - 2); p.y = (r() * 2 - 1) * (WORLD.halfH - 2); p.h = Math.floor(r() * 2) * Math.PI / 2 + (r() - 0.5) * 0.1; if (want(surfaceAt(p.x, p.y))) return true; } return false; };
  const box = (x: number, y: number, h: number, l: number, w: number, fill: string, edge?: string) => {
    g.save(); g.translate(X(x), Y(y)); g.rotate(-h); g.fillStyle = fill; g.fillRect(-l / 2 * s, -w / 2 * s, l * s, w * s);
    if (edge) { g.strokeStyle = edge; g.lineWidth = px; g.strokeRect(-l / 2 * s, -w / 2 * s, l * s, w * s); } g.restore();
  };
  const blot = (x: number, y: number, rad: number, a: number, light = false, stretch = 1, h = 0) => {
    g.save(); g.translate(X(x), Y(y)); g.rotate(-h); g.scale(stretch, 1); const gr = g.createRadialGradient(0, 0, 0, 0, 0, rad * s), c = light ? '222,214,198' : '16,15,14';
    gr.addColorStop(0, `rgba(${c},${a})`); gr.addColorStop(0.55, `rgba(${c},${a * 0.55})`); gr.addColorStop(1, `rgba(${c},0)`); g.fillStyle = gr; g.fillRect(-rad * s, -rad * s, 2 * rad * s, 2 * rad * s); g.restore();
  };
  // 1. Grandes auréoles sur les dallages et la demi-place (ruissellement, passages) : cassent les grands aplats
  for (let i = 0; i < 420; i++) if (anyAt(sf => sf !== 'road')) blot(p.x, p.y, 1.2 + r() * 3.2, 0.08 + r() * 0.1, r() < 0.4, 1 + r() * 1.6, r() * Math.PI);
  for (let i = 0; i < 120; i++) if (anyAt(sf => sf === 'road')) blot(p.x, p.y, 1.5 + r() * 4, 0.08 + r() * 0.09, r() < 0.5, 1 + r() * 2, r() * Math.PI);
  // 2. Reprises d'enrobé (rectangles plus sombres ou plus clairs, joint de bitume) et tranchées rebouchées en travers des voies
  for (let i = 0; i < 130; i++) { onLane((r() - 0.5) * 9); if (surfaceAt(p.x, p.y) !== 'road') continue; const old = r() < 0.45;
    box(p.x, p.y, p.h + (r() < 0.2 ? Math.PI / 2 : 0), 1.4 + r() * 3.6, 0.9 + r() * 1.9, old ? `rgba(206,198,184,${0.1 + r() * 0.1})` : `rgba(14,14,16,${0.16 + r() * 0.16})`, 'rgba(10,10,10,0.3)'); }
  for (let i = 0; i < 26; i++) { onLane(0); if (surfaceAt(p.x, p.y) !== 'road') continue; box(p.x, p.y, p.h + Math.PI / 2 + (r() - 0.5) * 0.3, 6 + r() * 9, 0.55 + r() * 0.4, `rgba(14,14,16,${0.12 + r() * 0.1})`, 'rgba(8,8,8,0.28)'); }
  for (let i = 0; i < 110; i++) if (anyAt(sf => sf === 'plaza' || sf === 'walk')) box(p.x, p.y, p.h, 1 + r() * 3.5, 0.8 + r() * 2, r() < 0.5 ? `rgba(214,206,190,${0.1 + r() * 0.08})` : `rgba(20,19,18,${0.1 + r() * 0.1})`, 'rgba(12,12,12,0.2)');
  // 3. Fissures : lignes brisées d'un texel
  g.lineCap = 'round'; g.lineJoin = 'round';
  for (let i = 0; i < 260; i++) { if (!anyAt(() => true)) continue; let x = p.x, y = p.y, a = r() * 2 * Math.PI; g.beginPath(); g.moveTo(X(x), Y(y));
    for (let k = 0, n = 4 + Math.floor(r() * 9); k < n; k++) { a += (r() - 0.5) * 1.1; x += Math.cos(a) * (0.4 + r() * 0.9); y += Math.sin(a) * (0.4 + r() * 0.9); g.lineTo(X(x), Y(y)); }
    g.strokeStyle = `rgba(10,10,10,${0.3 + r() * 0.2})`; g.lineWidth = px; g.stroke(); }
  // 4. Traces de pneus : deux bandes parallèles le long d'une file (freinages), et quelques arcs de dérapage sur la chaussée
  for (let i = 0; i < 90; i++) {
    const l = onLane(0), s0 = r() * l.L, len = 5 + r() * 13, a = 0.16 + r() * 0.2, drift = (r() - 0.5) * 0.9, w0 = (r() - 0.5) * 1.2;
    for (const side of [-0.76, 0.76]) { g.beginPath();
      for (let k = 0; k <= 8; k++) { const u = k / 8; lanePoint(l, (s0 + u * len) % l.L, q); const d = side + w0 + drift * u * u; const x = q.x + Math.sin(q.h) * d, y = q.y - Math.cos(q.h) * d; if (k) g.lineTo(X(x), Y(y)); else g.moveTo(X(x), Y(y)); }
      g.strokeStyle = `rgba(12,11,11,${a})`; g.lineWidth = Math.max(px, 0.2 * s); g.stroke(); }
  }
  for (let i = 0; i < 14; i++) { if (!anyAt(sf => sf === 'road')) continue; const rad = 3.5 + r() * 4, a0 = r() * 2 * Math.PI, da = 1.2 + r() * 2.4;
    // l'arc entier reste sur la chaussée (sur la toile, y vers le bas : angle a ↔ point (cos a, −sin a) du monde)
    if (![0, 0.25, 0.5, 0.75, 1].every(u => surfaceAt(p.x + Math.cos(a0 + da * u) * (rad + 1.5), p.y - Math.sin(a0 + da * u) * (rad + 1.5)) === 'road')) continue;
    for (const dr of [0, 1.5]) { g.beginPath(); g.arc(X(p.x), Y(p.y), (rad + dr) * s, a0, a0 + da); g.strokeStyle = `rgba(12,11,11,${0.14 + r() * 0.1})`; g.lineWidth = Math.max(px, 0.22 * s); g.stroke(); } }
  // 5. Taches d'huile : au milieu des files (entre les roues) et sous les voitures garées
  for (let i = 0; i < 260; i++) { onLane((r() - 0.5) * 0.5); if (surfaceAt(p.x, p.y) === 'road') blot(p.x, p.y, 0.25 + r() * 0.55, 0.2 + r() * 0.25, false, 1 + r() * 1.5, p.h); }
  for (const c of PARKED) { for (let k = 0; k < 3; k++) blot(c.x + Math.cos(c.h) * (1.1 + (r() - 0.5) * 0.8) + (r() - 0.5) * 0.5, c.y + Math.sin(c.h) * (1.1 + (r() - 0.5) * 0.8) + (r() - 0.5) * 0.5, 0.2 + r() * 0.4, 0.3 + r() * 0.25);
    blot(c.x, c.y, 1.5, 0.34, false, 1.7, c.h); }                                // assise sombre sous la caisse
  // 6. Plaques d'égout (rondes, cadre de béton) et avaloirs au pied des bordures
  const plate = (x: number, y: number) => { box(x, y, 0, 1.0, 1.0, 'rgba(196,190,178,0.22)', 'rgba(20,20,20,0.25)');
    g.beginPath(); g.arc(X(x), Y(y), 0.36 * s, 0, 7); g.fillStyle = 'rgba(46,43,40,0.9)'; g.fill(); g.strokeStyle = 'rgba(12,12,12,0.9)'; g.lineWidth = px; g.stroke();
    g.beginPath(); g.arc(X(x), Y(y), 0.22 * s, 0, 7); g.strokeStyle = 'rgba(96,92,86,0.8)'; g.stroke(); };
  for (let i = 0; i < 70; i++) { onLane((r() - 0.5) * 5); if (surfaceAt(p.x, p.y) === 'road') plate(p.x, p.y); }
  for (let i = 0; i < 90; i++) if (anyAt(sf => sf === 'plaza' || sf === 'walk' || sf === 'island')) plate(p.x, p.y);
  for (let i = 0, n = 0; i < 900 && n < 60; i++) { if (!anyAt(sf => sf === 'road')) continue;
    for (const [dx, dy] of [[0.7, 0], [-0.7, 0], [0, 0.7], [0, -0.7]]) { const sf = surfaceAt(p.x + dx, p.y + dy); if (sf !== 'road' && sf !== 'plaza') { box(p.x, p.y, dx ? Math.PI / 2 : 0, 0.75, 0.45, 'rgba(30,28,27,0.88)', 'rgba(120,116,108,0.6)'); n++; break; } } }
  // 7. Mouchetis clair et sombre des dallages (chewing-gums, éclats) et ombre de contact du mobilier ajouté
  for (let i = 0; i < 3200; i++) { if (!anyAt(sf => sf !== 'road')) continue; g.fillStyle = r() < 0.6 ? `rgba(18,17,16,${0.25 + r() * 0.25})` : `rgba(228,222,210,${0.2 + r() * 0.2})`; g.fillRect(X(p.x), Y(p.y), px * (1 + r()), px * (1 + r())); }
  for (const [x, y] of KIOSKS) blot(x, y, 2.6, 0.5);
  for (const [x, y] of SCOOTERS) blot(x, y, 0.7, 0.35);
}

// ---------- Kiosques, trottinettes, pigeons ----------

const paint = (geo: THREE.BufferGeometry, hex: number): THREE.BufferGeometry => {
  const g = geo.index ? geo.toNonIndexed() : geo, n = g.getAttribute('position').count, c = new THREE.Color(hex), a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g;
};
const GREEN = 0x1c3a2b, GREEN_D = 0x142a20, GREEN_L = 0x2c5540;
const COVERS = [0xc8402f, 0xe8c547, 0x2f6fb0, 0xe9e4d8, 0x3f8f5a, 0xd9742f, 0x7a3f8f, 0x202428, 0xd8588a, 0x4fb3c0];

/** Kiosque à journaux : fût octogonal vert, présentoirs de couvertures colorées (aplats), auvent, dôme et épi. Origine au sol. */
function kioskGeo(seed: number): THREE.BufferGeometry {
  const r = rng(seed), parts: THREE.BufferGeometry[] = [];
  parts.push(paint(new THREE.CylinderGeometry(1.1, 1.14, 0.22, 8).translate(0, 0.11, 0), GREEN_D));
  parts.push(paint(new THREE.CylinderGeometry(1.02, 1.02, 2.2, 8).translate(0, 1.32, 0), GREEN));
  parts.push(paint(new THREE.CylinderGeometry(1.2, 1.06, 0.14, 8).translate(0, 2.47, 0), GREEN_L));
  parts.push(paint(new THREE.CylinderGeometry(1.62, 1.28, 0.16, 8).translate(0, 2.6, 0), GREEN));           // auvent
  parts.push(paint(new THREE.SphereGeometry(1.16, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.62, 1).translate(0, 2.68, 0), 0x3a4b46));   // dôme de zinc
  parts.push(paint(new THREE.ConeGeometry(0.16, 0.5, 6).translate(0, 3.6, 0), GREEN_D));
  parts.push(paint(new THREE.SphereGeometry(0.1, 6, 4).translate(0, 3.9, 0), 0xb08d3c));
  // présentoirs : sur cinq des huit pans, quatre rangées de couvertures ; un pan vitré clair (le guichet)
  const ap = 1.02 * Math.cos(Math.PI / 8) + 0.012, side = 2 * 1.02 * Math.sin(Math.PI / 8);
  for (let f = 0; f < 8; f++) {
    if (f === 3 || f === 6 || f === 7) continue;
    const a = (f + 0.5) * Math.PI / 4 + Math.PI / 8, m = new THREE.Matrix4().makeRotationY(a);
    if (f === 0) { parts.push(paint(new THREE.PlaneGeometry(side * 0.8, 0.95).translate(0, 1.75, ap).applyMatrix4(m), 0xf2e6c4)); parts.push(paint(new THREE.BoxGeometry(side * 0.92, 0.06, 0.22).translate(0, 1.24, ap + 0.08).applyMatrix4(m), GREEN_L)); continue; }
    for (let row = 0; row < 4; row++) for (let col = 0; col < 3; col++)
      parts.push(paint(new THREE.PlaneGeometry(side * 0.26, 0.34).translate((col - 1) * side * 0.3, 0.72 + row * 0.42, ap + row * 0.004).applyMatrix4(m), COVERS[Math.floor(r() * COVERS.length)]));
  }
  return mergeGeometries(parts)!;
}
/** Trottinette en libre-service, sur sa béquille : plateau, colonne, guidon, deux roues. Avant vers +x, origine au sol. */
function scooterGeo(tint: number): THREE.BufferGeometry {
  const parts = [
    paint(new THREE.BoxGeometry(0.62, 0.045, 0.15).translate(-0.02, 0.13, 0), 0x2a2c30),
    paint(new THREE.CylinderGeometry(0.022, 0.026, 0.98, 6).rotateZ(-0.2).translate(0.38, 0.6, 0), tint),
    paint(new THREE.BoxGeometry(0.12, 0.3, 0.07).rotateZ(-0.2).translate(0.345, 0.42, 0), tint),
    paint(new THREE.CylinderGeometry(0.016, 0.016, 0.44, 5).rotateX(Math.PI / 2).translate(0.475, 1.08, 0), 0x1b1c1e),
    paint(new THREE.CylinderGeometry(0.105, 0.105, 0.045, 10).rotateX(Math.PI / 2).translate(0.33, 0.105, 0), 0x121314),
    paint(new THREE.CylinderGeometry(0.105, 0.105, 0.045, 10).rotateX(Math.PI / 2).translate(-0.33, 0.105, 0), 0x121314),
    paint(new THREE.BoxGeometry(0.2, 0.05, 0.13).translate(-0.3, 0.2, 0), tint),
  ];
  return mergeGeometries(parts)!.applyMatrix4(new THREE.Matrix4().makeRotationX(0.13));   // penchée sur sa béquille
}
/** Pigeon posé, ailes repliées (une vingtaine de triangles) ; en vol, l'instance est élargie : les ailes s'ouvrent. Avant vers +x. */
function pigeonGeo(): THREE.BufferGeometry {
  const tri = (pts: number[], hex: number) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([...pts, ...pts.slice(6, 9), ...pts.slice(3, 6), ...pts.slice(0, 3)]), 3)); g.computeVertexNormals(); return paint(g, hex); };
  const strip = (g: THREE.BufferGeometry) => { g.deleteAttribute('uv'); return g; };
  return mergeGeometries([
    paint(strip(new THREE.OctahedronGeometry(1, 1)).scale(0.15, 0.08, 0.07).rotateZ(0.25).translate(0, 0.13, 0), 0x767c86),
    paint(strip(new THREE.OctahedronGeometry(1, 0)).scale(0.05, 0.05, 0.042).translate(0.14, 0.22, 0), 0x4a5560),
    tri([0.18, 0.22, 0, 0.225, 0.2, 0, 0.18, 0.2, 0.012], 0xc9a24a),                                   // bec
    tri([-0.1, 0.12, 0.03, -0.1, 0.12, -0.03, -0.27, 0.09, 0], 0x3e434a),                              // queue
    tri([0.07, 0.15, 0.06, -0.16, 0.13, 0.085, -0.05, 0.15, 0.125], 0x9aa1ab), tri([0.07, 0.15, -0.06, -0.05, 0.15, -0.125, -0.16, 0.13, -0.085], 0x9aa1ab),   // ailes
    tri([0.0, 0.01, 0.025, 0.0, 0.07, 0.025, 0.012, 0.01, 0.03], 0xb0584a), tri([0.0, 0.01, -0.025, 0.012, 0.01, -0.03, 0.0, 0.07, -0.025], 0xb0584a),          // pattes
  ])!;
}

export interface StreetLife {
  /** t : horloge (s) ; cam : caméra de l'image ; foc : le joueur (à pied ou en voiture) ; cars : voitures automatiques (elles font aussi fuir). */
  update(t: number, cam: THREE.Camera, foc: { x: number; y: number; vx?: number; vy?: number }, cars: readonly { st: { x: number; y: number } }[]): void;
  /** Tests : état des volées ([x, y] du point où elles sont posées, en vol ou non) et nombre de pigeons. */
  flocks(): { x: number; y: number; flying: boolean }[]; birds: number;
}
const FLOCKS = 9, FLEE_R = 4.2, FLIGHT = 3.2;
export function buildStreetLife(scene: THREE.Scene): StreetLife {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0.08 });
  const parts: THREE.BufferGeometry[] = [], T = new THREE.Matrix4();
  KIOSKS.forEach(([x, y], i) => parts.push(kioskGeo(77 + i * 13).applyMatrix4(T.makeRotationY(i * 0.7).setPosition(x, groundAt(x, y), -y))));
  const TINTS = [0x35b89a, 0xe8732c, 0x9fce3a];
  SCOOTERS.forEach(([x, y, h], i) => parts.push(scooterGeo(TINTS[Math.floor(i / 4) % 3]).applyMatrix4(T.makeRotationY(h).setPosition(x, groundAt(x, y), -y))));
  if (parts.length) { const m = new THREE.Mesh(mergeGeometries(parts)!, mat); m.castShadow = true; m.matrixAutoUpdate = false; scene.add(m); }

  // Volées de pigeons : deux points d'appui par volée (hors chaussée, à 5 m des files au moins par construction des dallages
  // retenus, loin de tout objet fixe) ; dérangée, la volée s'envole vers l'autre.
  const r = rng(4107), free = (x: number, y: number) => inWorld(x, y, 6) && [[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3]].every(([dx, dy]) => { const sf = surfaceAt(x + dx, y + dy); return sf === 'plaza' || sf === 'island' || sf === 'block'; })
    && STATICS.every(s => Math.hypot(s.x - x, s.y - y) > (s.kind === 'circle' ? s.r : Math.hypot(s.hw, s.hh)) + 3.2);
  interface Flock { a: [number, number]; b: [number, number]; at: 0 | 1; t0: number; i0: number; n: number; live: boolean; ga: number; gb: number }
  const flocks: Flock[] = [], off: number[] = [];
  for (let tries = 0; tries < 4000 && flocks.length < FLOCKS; tries++) {
    const x = (r() * 2 - 1) * WORLD.halfW, y = (r() * 2 - 1) * WORLD.halfH, a = r() * 2 * Math.PI, d = 13 + r() * 10, bx = x + Math.cos(a) * d, by = y + Math.sin(a) * d;
    if (!free(x, y) || !free(bx, by) || flocks.some(f => Math.hypot(f.a[0] - x, f.a[1] - y) < 26 || Math.hypot(f.b[0] - x, f.b[1] - y) < 14 || Math.hypot(f.a[0] - bx, f.a[1] - by) < 14)) continue;
    const n = 11 + Math.floor(r() * 6); flocks.push({ a: [x, y], b: [bx, by], at: 0, t0: -100, i0: off.length / 4, n, live: true, ga: groundAt(x, y), gb: groundAt(bx, by) });   // dallage plat à 3 m à la ronde : une hauteur par point d'appui
    for (let k = 0; k < n; k++) { const rr = 0.4 + Math.sqrt(r()) * 2.3, aa = r() * 2 * Math.PI; off.push(Math.cos(aa) * rr, Math.sin(aa) * rr, r() * 2 * Math.PI, r()); }
  }
  const N = off.length / 4, im = new THREE.InstancedMesh(pigeonGeo(), new THREE.MeshLambertMaterial({ vertexColors: true }), Math.max(1, N));
  im.count = N; im.frustumCulled = false; im.castShadow = false; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(im);
  const M = new THREE.Matrix4(), E = new THREE.Euler(0, 0, 0, 'YZX'), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3();
  const place = (f: Flock, t: number) => {
    const fly = t - f.t0, from = f.at ? f.a : f.b, to = f.at ? f.b : f.a, gTo = f.at ? f.gb : f.ga, gFrom = f.at ? f.ga : f.gb;   // posée sur « to » ; en vol, elle vient de « from »
    for (let k = 0; k < f.n; k++) {
      const i = f.i0 + k, ox = off[i * 4], oy = off[i * 4 + 1], hd = off[i * 4 + 2], u = off[i * 4 + 3], dur = FLIGHT * (0.8 + 0.3 * u), e = Math.min(1, Math.max(0, (fly - u * 0.45) / dur));
      if (e >= 1 || fly < 0) {
        // au sol : quelques pas en rond et des coups de bec
        const w = t * 0.35 + u * 40, x = to[0] + ox + Math.sin(w) * 0.25, y = to[1] + oy + Math.cos(w * 0.8) * 0.25, peck = Math.max(0, Math.sin(t * 2.3 + u * 50)) ** 6;
        E.set(0, hd + Math.sin(w * 0.6) * 1.2, -0.75 * peck); P.set(x, gTo, -y); S.set(1, 1, 1);
      } else {
        const k2 = e * e * (3 - 2 * e), sx = from[0] + ox, sy = from[1] + oy, x = sx + (to[0] + ox - sx) * k2 + Math.sin(e * Math.PI) * Math.cos(hd) * 2.2, y = sy + (to[1] + oy - sy) * k2 + Math.sin(e * Math.PI) * Math.sin(hd) * 2.2;
        E.set(Math.sin(t * 24 + u * 30) * 0.55, Math.atan2(to[1] - from[1], to[0] - from[0]), 0.25 - 0.5 * e); P.set(x, gFrom + (gTo - gFrom) * k2 + 0.1 + Math.sin(e * Math.PI) * (3.4 + 2.2 * u), -y); S.set(1, 1, 2.7);
      }
      M.compose(P, Q.setFromEuler(E), S); im.setMatrixAt(i, M);
    }
  };
  for (const f of flocks) place(f, 0);
  im.instanceMatrix.needsUpdate = true;
  return {
    birds: N,
    flocks: () => flocks.map(f => { const q = f.at ? f.b : f.a; return { x: q[0], y: q[1], flying: f.live }; }),
    update(t, cam, foc, cars) {
      const cx = cam.position.x, cy = -cam.position.z, v = Math.hypot(foc.vx ?? 0, foc.vy ?? 0); let dirty = false;
      for (const f of flocks) {
        const q = f.at ? f.b : f.a, flying = t - f.t0 < FLIGHT * 1.1 + 0.5;
        if (!flying) {
          let scare = Math.hypot(foc.x - q[0], foc.y - q[1]) < FLEE_R + 0.45 * v;
          if (!scare) for (const c of cars) if (Math.abs(c.st.x - q[0]) < 5.5 && Math.abs(c.st.y - q[1]) < 5.5) { scare = true; break; }
          if (scare) { f.at = f.at ? 0 : 1; f.t0 = t; }
        }
        f.live = t - f.t0 < FLIGHT * 1.1 + 0.5;
        const p2 = f.at ? f.b : f.a;
        if (f.live || Math.hypot(p2[0] - cx, p2[1] - cy) < 45) { place(f, t); dirty = true; }
      }
      if (dirty) im.instanceMatrix.needsUpdate = true;
    },
  };
}
