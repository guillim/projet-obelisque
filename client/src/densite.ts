// Densité (T39) : ce qui remplit la place sans coûter d'image.
//  - paintBreakup : plaques, reprises d'enrobé, tranchées rebouchées, traces de pneus, taches et fissures peintes dans la
//    texture du sol existante (aucun appel de dessin, aucun texel de plus) ;
//  - buildStreetLife : trottinettes fusionnées en un seul maillage (un appel de dessin), et des volées de
//    pigeons en un seul maillage instancié (un appel de dessin) qui s'envolent quand on approche.
// Tout est généré ici : aucune marque.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { groundAt, inWorld, lanePoint, LANES, PARKED, SCOOTERS, STATICS, surfaceAt, WORLD } from '@shared/world';

type G = CanvasRenderingContext2D;
function rng(seed: number) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

/** Peint l'usure de la chaussée et des dallages par-dessus la couleur du sol (toile W × H de scene.ts, nord en haut). */
export function paintBreakup(g: G, W: number, H: number): void {
  const s = W / (WORLD.halfW * 2), sy = H / (WORLD.halfH * 2), X = (x: number) => (x + WORLD.halfW) * s, Y = (y: number) => (WORLD.halfH - y) * sy;
  const r = rng(3907), p = { x: 0, y: 0, h: 0 }, q = { x: 0, y: 0, h: 0 };
  const px = Math.max(1, s * 0.11);                                             // un texel environ
  // trait le plus fin : un texel et demi, peu contrasté. Un trait d'un texel, sombre et en biais, se lisait en escalier de près
  // (revue du 20 déc.) : agrandi par le filtrage, il n'a plus que des paliers.
  const fin = px * 1.6;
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
  // (dallages piétons : peu nombreuses, peu étirées et légères, sinon elles se lisent comme des traînées floues ; T42 reprendra le granit)
  for (let i = 0; i < 260; i++) if (anyAt(sf => sf !== 'road')) blot(p.x, p.y, 1.2 + r() * 2.8, 0.04 + r() * 0.05, r() < 0.4, 1 + r() * 0.5, r() * Math.PI);
  for (let i = 0; i < 120; i++) if (anyAt(sf => sf === 'road')) blot(p.x, p.y, 1.5 + r() * 4, 0.08 + r() * 0.09, r() < 0.5, 1 + r() * 2, r() * Math.PI);
  // 2. Reprises d'enrobé (rectangles plus sombres ou plus clairs, joint de bitume) et tranchées rebouchées en travers des voies
  for (let i = 0; i < 130; i++) { onLane((r() - 0.5) * 9); if (surfaceAt(p.x, p.y) !== 'road') continue; const old = r() < 0.45;
    box(p.x, p.y, p.h + (r() < 0.2 ? Math.PI / 2 : 0), 1.4 + r() * 3.6, 0.9 + r() * 1.9, old ? `rgba(206,198,184,${0.1 + r() * 0.1})` : `rgba(14,14,16,${0.16 + r() * 0.16})`, 'rgba(10,10,10,0.3)'); }
  for (let i = 0; i < 26; i++) { onLane(0); if (surfaceAt(p.x, p.y) !== 'road') continue; box(p.x, p.y, p.h + Math.PI / 2 + (r() - 0.5) * 0.3, 6 + r() * 9, 0.55 + r() * 0.4, `rgba(14,14,16,${0.12 + r() * 0.1})`, 'rgba(8,8,8,0.28)'); }
  // dalles remplacées : dans l'axe de la texture exactement (un bord à peine tourné fait un escalier), sans liseré
  for (let i = 0; i < 110; i++) if (anyAt(sf => sf === 'plaza' || sf === 'walk')) box(p.x, p.y, Math.round(p.h / (Math.PI / 2)) * Math.PI / 2, 1 + r() * 3.5, 0.8 + r() * 2, r() < 0.5 ? `rgba(214,206,190,${0.06 + r() * 0.06})` : `rgba(20,19,18,${0.06 + r() * 0.07})`);
  // 3. Fissures : lignes brisées fines, plus discrètes sur les dallages piétons que sur l'enrobé
  g.lineCap = 'round'; g.lineJoin = 'round';
  for (let i = 0; i < 260; i++) { if (!anyAt(() => true)) continue; const road = surfaceAt(p.x, p.y) === 'road'; let x = p.x, y = p.y, a = r() * 2 * Math.PI; g.beginPath(); g.moveTo(X(x), Y(y));
    for (let k = 0, n = 4 + Math.floor(r() * 9); k < n; k++) { a += (r() - 0.5) * 1.1; x += Math.cos(a) * (0.4 + r() * 0.9); y += Math.sin(a) * (0.4 + r() * 0.9); g.lineTo(X(x), Y(y)); }
    g.strokeStyle = `rgba(10,10,10,${road ? 0.2 + r() * 0.12 : 0.1 + r() * 0.08})`; g.lineWidth = fin; g.stroke(); }
  // 4. Traces de pneus : deux bandes parallèles le long d'une file (freinages), sur la chaussée seulement (un point hors chaussée
  //    coupe le trait). Plus d'arcs de dérapage : contrôlés en cinq points, ils débordaient sur les dallages piétons (revue du 20 déc.).
  for (let i = 0; i < 90; i++) {
    const l = onLane(0), s0 = r() * l.L, len = 5 + r() * 13, a = 0.16 + r() * 0.2, drift = (r() - 0.5) * 0.9, w0 = (r() - 0.5) * 1.2;
    for (const side of [-0.76, 0.76]) { g.beginPath();
      for (let k = 0, pen = false; k <= 8; k++) { const u = k / 8; lanePoint(l, (s0 + u * len) % l.L, q); const d = side + w0 + drift * u * u; const x = q.x + Math.sin(q.h) * d, y = q.y - Math.cos(q.h) * d;
        if (surfaceAt(x, y) !== 'road') { pen = false; continue; } if (pen) g.lineTo(X(x), Y(y)); else g.moveTo(X(x), Y(y)); pen = true; }
      g.strokeStyle = `rgba(12,11,11,${a})`; g.lineWidth = Math.max(px, 0.2 * s); g.stroke(); }
  }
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
  for (const [x, y] of SCOOTERS) blot(x, y, 0.7, 0.35);
}

// ---------- Trottinettes, pigeons ----------

const paint = (geo: THREE.BufferGeometry, hex: number): THREE.BufferGeometry => {
  const g = geo.index ? geo.toNonIndexed() : geo, n = g.getAttribute('position').count, c = new THREE.Color(hex), a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g;
};
/** Trottinette en libre-service, sur sa béquille : plateau, colonne, guidon, deux roues. Avant vers +x, origine au sol. */
function scooterGeo(tint: number): THREE.BufferGeometry {
  const parts = [
    paint(new THREE.BoxGeometry(0.62, 0.045, 0.15).translate(-0.02, 0.13, 0), 0x2a2c30),
    paint(new THREE.CylinderGeometry(0.022, 0.026, 0.98, 6).rotateZ(-0.2).translate(0.38, 0.6, 0), tint),
    paint(new THREE.BoxGeometry(0.12, 0.3, 0.07).rotateZ(-0.2).translate(0.345, 0.42, 0), tint),
    paint(new THREE.CylinderGeometry(0.016, 0.016, 0.44, 5).rotateX(Math.PI / 2).translate(0.475, 1.08, 0), 0x1b1c1e),
    paint(new THREE.CylinderGeometry(0.105, 0.105, 0.045, 7).rotateX(Math.PI / 2).translate(0.33, 0.105, 0), 0x121314),
    paint(new THREE.CylinderGeometry(0.105, 0.105, 0.045, 7).rotateX(Math.PI / 2).translate(-0.33, 0.105, 0), 0x121314),
    paint(new THREE.BoxGeometry(0.2, 0.05, 0.13).translate(-0.3, 0.2, 0), tint),
  ];
  return mergeGeometries(parts)!.applyMatrix4(new THREE.Matrix4().makeRotationX(0.13));   // penchée sur sa béquille
}
/** Pigeon posé, ailes repliées (24 triangles) ; en vol, l'instance est élargie : les ailes s'ouvrent. Avant vers +x. */
function pigeonGeo(): THREE.BufferGeometry {
  const tri = (pts: number[], hex: number) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([...pts, ...pts.slice(6, 9), ...pts.slice(3, 6), ...pts.slice(0, 3)]), 3)); g.computeVertexNormals(); return paint(g, hex); };
  const strip = (g: THREE.BufferGeometry) => { g.deleteAttribute('uv'); return g; };
  return mergeGeometries([
    paint(strip(new THREE.OctahedronGeometry(1, 0)).scale(0.16, 0.085, 0.075).rotateZ(0.25).translate(0, 0.13, 0), 0x767c86),
    paint(strip(new THREE.OctahedronGeometry(1, 0)).scale(0.05, 0.05, 0.042).translate(0.14, 0.22, 0), 0x4a5560),
    tri([0.18, 0.22, 0, 0.225, 0.2, 0, 0.18, 0.2, 0.012], 0xc9a24a),                                   // bec
    tri([-0.1, 0.12, 0.03, -0.1, 0.12, -0.03, -0.27, 0.09, 0], 0x3e434a),                              // queue
    tri([0.07, 0.15, 0.06, -0.16, 0.13, 0.085, -0.05, 0.15, 0.125], 0x9aa1ab), tri([0.07, 0.15, -0.06, -0.05, 0.15, -0.125, -0.16, 0.13, -0.085], 0x9aa1ab),   // ailes
  ])!;
}

export interface StreetLife {
  /** t : horloge (s) ; cam : caméra de l'image ; foc : le joueur (à pied ou en voiture) ; cars : voitures automatiques (elles font aussi fuir) ;
   *  near(x, y, r) : quelqu'un d'autre que le joueur (promeneur, personne d'ambiance, autre joueur) se tient-il à moins de r m du point ?
   *  avec vite, le rayon de chacun grandit de fleeBonus(sa vitesse) ; drive : le joueur est au volant (foc est sa voiture). */
  update(t: number, cam: THREE.Camera, foc: Mover, cars: readonly { st: Mover }[], near?: (x: number, y: number, r: number, vite?: boolean) => boolean, drive?: boolean): void;
  /** Appelé à chaque envol d'une volée, avec sa distance au joueur (m) : le bruit d'ailes. */
  onTakeoff: ((dist: number) => void) | null;
  /** Tests : état des volées ([x, y] du point où elles sont posées ou vont se poser, en vol ou non, [ox, oy] leur autre point d'appui) et nombre de pigeons. */
  flocks(): { x: number; y: number; flying: boolean; ox: number; oy: number }[]; birds: number;
}
// FLEE_R : la volée fuit le joueur à cette distance de son centre (plus loin s'il court) ; FLEE_P : elle fuit aussi un promeneur, une
// personne d'ambiance ou un autre joueur (les pigeons sont posés jusqu'à 2,7 m du centre : à 0,8 m du bord de la volée) ; CALME : elle
// ne se pose jamais à moins de 2 m de quelqu'un (2,7 + 2 m du centre).
// Qui court fait fuir de plus loin (propriétaire, 20 déc.) : fleeBonus. Une voiture fait fuir la volée qu'elle atteindrait dans la
// seconde (CAR_R du centre, CAR_T s d'avance) : 6 m à l'arrêt, 18 m devant elle à 12 m/s, rien si elle passe au large sur sa file.
const FLOCKS = 6, FLEE_R = 4.2, FLEE_P = 3.5, CALME = 4.7, FLIGHT = 3.2, CAR_R = 6, CAR_T = 1;
interface Mover { x: number; y: number; vx?: number; vy?: number }
/** Marge de fuite (m) devant quelqu'un qui va à v m/s : rien au pas (jusqu'à 1,8 m/s), +1,5 m par m/s au-delà, +6 m au plus (5,8 m/s). */
export function fleeBonus(v: number): number { return Math.min(6, Math.max(0, (v - 1.8) * 1.5)); }
/** Distance (m) du point (x, y) au trajet de la voiture c dans les CAR_T secondes qui viennent. */
function carDist(c: Mover, x: number, y: number): number {
  const ux = (c.vx ?? 0) * CAR_T, uy = (c.vy ?? 0) * CAR_T, l2 = ux * ux + uy * uy, k = l2 > 1e-6 ? Math.min(1, Math.max(0, ((x - c.x) * ux + (y - c.y) * uy) / l2)) : 0;
  return Math.hypot(c.x + ux * k - x, c.y + uy * k - y);
}
export function buildStreetLife(scene: THREE.Scene): StreetLife {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0.08 });
  const T = new THREE.Matrix4();
  const TINTS = [0x35b89a, 0xe8732c, 0x9fce3a];
  // un maillage par rangée (trottinettes à moins de 6 m les unes des autres) : fusionnées en un seul, les deux rangées, aux deux bouts
  // de la place, étaient dessinées dans presque toutes les vues (sphère englobante immense)
  const rows: { x: number; y: number; parts: THREE.BufferGeometry[] }[] = [];
  SCOOTERS.forEach(([x, y, h], i) => { let row = rows.find(q => Math.hypot(q.x - x, q.y - y) < 6); if (!row) rows.push(row = { x, y, parts: [] });
    row.parts.push(scooterGeo(TINTS[Math.floor(i / 4) % 3]).applyMatrix4(T.makeRotationY(h).setPosition(x, groundAt(x, y), -y))); });
  for (const row of rows) { const m = new THREE.Mesh(mergeGeometries(row.parts)!, mat); m.castShadow = false;   /* ombre de contact peinte au sol : pas de passe d'ombre de plus */ m.matrixAutoUpdate = false; scene.add(m); }

  // Volées de pigeons : deux points d'appui par volée (hors chaussée, à 5 m des files au moins par construction des dallages
  // retenus, loin de tout objet fixe) ; dérangée, la volée s'envole vers l'autre.
  const r = rng(4107), free = (x: number, y: number) => inWorld(x, y, 6) && [[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3]].every(([dx, dy]) => { const sf = surfaceAt(x + dx, y + dy); return sf === 'plaza' || sf === 'island' || sf === 'block'; })
    && STATICS.every(s => Math.hypot(s.x - x, s.y - y) > (s.kind === 'circle' ? s.r : Math.hypot(s.hw, s.hh)) + 3.2);
  interface Flock { a: [number, number]; b: [number, number]; at: 0 | 1; t0: number; i0: number; n: number; live: boolean; ga: number; gb: number; vu: boolean }
  const flocks: Flock[] = [], off: number[] = [];
  for (let tries = 0; tries < 4000 && flocks.length < FLOCKS; tries++) {
    const x = (r() * 2 - 1) * WORLD.halfW, y = (r() * 2 - 1) * WORLD.halfH, a = r() * 2 * Math.PI, d = 13 + r() * 10, bx = x + Math.cos(a) * d, by = y + Math.sin(a) * d;
    if (!free(x, y) || !free(bx, by) || flocks.some(f => Math.hypot(f.a[0] - x, f.a[1] - y) < 26 || Math.hypot(f.b[0] - x, f.b[1] - y) < 14 || Math.hypot(f.a[0] - bx, f.a[1] - by) < 14)) continue;
    const n = 11 + Math.floor(r() * 6); flocks.push({ a: [x, y], b: [bx, by], at: 0, t0: -100, i0: off.length / 4, n, live: true, ga: groundAt(x, y), gb: groundAt(bx, by), vu: false });   // dallage plat à 3 m à la ronde : une hauteur par point d'appui
    for (let k = 0; k < n; k++) { const rr = 0.4 + Math.sqrt(r()) * 2.3, aa = r() * 2 * Math.PI; off.push(Math.cos(aa) * rr, Math.sin(aa) * rr, r() * 2 * Math.PI, r()); }
  }
  const N = off.length / 4, im = new THREE.InstancedMesh(pigeonGeo(), new THREE.MeshLambertMaterial({ vertexColors: true }), Math.max(1, N));
  im.count = N; im.frustumCulled = false; im.castShadow = false; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(im);
  const M = new THREE.Matrix4(), E = new THREE.Euler(0, 0, 0, 'YZX'), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3();
  // base : première instance de la volée dans le maillage pour cette image (seules les volées visibles sont dessinées)
  const place = (f: Flock, t: number, base: number) => {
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
      M.compose(P, Q.setFromEuler(E), S); im.setMatrixAt(base + k, M);
    }
  };
  { let b0 = 0; for (const f of flocks) { place(f, 0, b0); b0 += f.n; } }
  im.instanceMatrix.needsUpdate = true;
  const frustum = new THREE.Frustum(), PV = new THREE.Matrix4(), ball = new THREE.Sphere(new THREE.Vector3(), 9);
  const vie: StreetLife = {
    birds: N, onTakeoff: null,
    flocks: () => flocks.map(f => { const q = f.at ? f.b : f.a, o = f.at ? f.a : f.b; return { x: q[0], y: q[1], flying: f.live, ox: o[0], oy: o[1] }; }),
    update(t, cam, foc, cars, near, drive = false) {
      // Où se poser : l'autre point d'appui, sinon un point à 7 m autour de lui, sinon à 9 m autour du point quitté ; jamais près de
      // quelqu'un (CALME), du joueur, d'une autre volée, d'un objet fixe ou d'une chaussée. Aucun : null.
      const rMoi = drive ? CAR_R : FLEE_R + fleeBonus(Math.hypot(foc.vx ?? 0, foc.vy ?? 0));   // portée de fuite devant le joueur
      const landing = (f: Flock): [number, number] | null => {
        const cur = f.at ? f.b : f.a, other = f.at ? f.a : f.b;
        for (let k = 0; k < 17; k++) {
          const c = k < 9 ? other : cur, d = k === 0 ? 0 : k < 9 ? 7 : 9, a = k * Math.PI / 4 + 0.4, x = c[0] + Math.cos(a) * d, y = c[1] + Math.sin(a) * d;
          if ((k && !free(x, y)) || (near && near(x, y, CALME, true)) || (drive ? carDist(foc, x, y) : Math.hypot(foc.x - x, foc.y - y)) < rMoi + 2) continue;
          if (flocks.some(o => o !== f && (Math.hypot(o.a[0] - x, o.a[1] - y) < 10 || Math.hypot(o.b[0] - x, o.b[1] - y) < 10))) continue;
          return [x, y];
        }
        return null;
      };
      const moveTo = (f: Flock, d: [number, number], fly: boolean) => {
        if (fly) { const q = f.at ? f.b : f.a; f.at = f.at ? 0 : 1; f.t0 = t; vie.onTakeoff?.(Math.hypot(foc.x - q[0], foc.y - q[1])); }
        if (f.at) { f.b = d; f.gb = groundAt(d[0], d[1]); } else { f.a = d; f.ga = groundAt(d[0], d[1]); }
      };
      const cx = cam.position.x, cy = -cam.position.z; let used = 0;
      frustum.setFromProjectionMatrix(PV.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
      for (const f of flocks) {
        const q = f.at ? f.b : f.a, flying = t - f.t0 < FLIGHT * 1.1 + 0.5;
        if (!flying) {
          let scare = (drive ? carDist(foc, q[0], q[1]) : Math.hypot(foc.x - q[0], foc.y - q[1])) < rMoi;
          if (!scare) for (const c of cars) if (Math.abs(c.st.x - q[0]) < 24 && carDist(c.st, q[0], q[1]) < CAR_R) { scare = true; break; }
          if (!f.vu) {
            // première image : une volée créée à côté de quelqu'un qui se tient là change de place, sans vol
            f.vu = true; if (near && near(q[0], q[1], CALME)) { const d = landing(f); if (d) moveTo(f, d, false); }
          } else if (scare || (near && near(q[0], q[1], FLEE_P, true))) {
            // dérangée par le joueur ou une voiture, elle part toujours ; par un passant, seulement si elle a où se poser
            const d = landing(f); if (d) moveTo(f, d, true); else if (scare) moveTo(f, f.at ? f.a : f.b, true);
          }
        }
        f.live = t - f.t0 < FLIGHT * 1.1 + 0.5;
        // dessinée à moins de 50 m et dans le champ (en vol : sphère autour du trajet) ; au-delà, un pigeon fait moins de trois pixels
        const p2 = f.at ? f.b : f.a, p1 = f.at ? f.a : f.b; ball.center.set(f.live ? (p1[0] + p2[0]) / 2 : p2[0], 2, f.live ? -(p1[1] + p2[1]) / 2 : -p2[1]); ball.radius = f.live ? 18 : 5;
        if (Math.hypot(p2[0] - cx, p2[1] - cy) < 50 && frustum.intersectsSphere(ball)) { place(f, t, used); used += f.n; }
      }
      im.count = used; im.visible = used > 0; if (used) { im.instanceMatrix.clearUpdateRanges(); im.instanceMatrix.addUpdateRange(0, used * 16); im.instanceMatrix.needsUpdate = true; }
    },
  };
  return vie;
}
