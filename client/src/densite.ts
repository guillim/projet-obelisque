// Densité (T39) : ce qui remplit la place sans coûter d'image.
//  - paintBreakup : plaques, reprises d'enrobé, tranchées rebouchées, traces de pneus, taches et fissures peintes dans la
//    texture du sol existante (aucun appel de dessin, aucun texel de plus) ;
//  - buildStreetLife : trottinettes fusionnées en un seul maillage (un appel de dessin), et des volées de
//    pigeons en un seul maillage instancié (un appel de dessin) qui s'envolent quand on approche.
// Tout est généré ici : aucune marque.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BALLOON_SPOTS, BINS, BUS_POLE_LIST, EDGE_LAMPS, lanePoint, laneS, LANES, MORRIS_COLS, PARKED, SHELTERS, surfaceAt as solVrai, surfaceSansSorties as surfaceAt, WORLD } from '@shared/world';
import { FLIGHT, type Flock, makeFlocks, type Mover, stepFlocks, type Near } from '@shared/pigeons';
export { fleeBonus } from '@shared/pigeons';
import { CROSSINGS, surPassage } from './marks';
import { hypot } from '@shared/maths';

type G = CanvasRenderingContext2D;
function rng(seed: number) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

/** (B191, T115) Là où l'on s'arrête : pied des réverbères, corbeilles, abribus et poteaux d'arrêt, colonnes, poteaux à ballons,
 *  et les quatre coins de chaque passage piéton (le bord du trottoir où l'on attend). */
export const ARRETS: readonly [number, number][] = [...EDGE_LAMPS, ...BALLOON_SPOTS, ...[...BINS, ...SHELTERS, ...BUS_POLE_LIST, ...MORRIS_COLS].map((f): [number, number] => [f.x, f.y]),
  ...CROSSINGS.flatMap(p => p.map(([x, y]): [number, number] => [x, y]))];
export const MOUCHETIS = { epars: 1700, groupes: 4200, rayon: 2.2 };
/** Mouchetis des dallages (chewing-gums, petites taches, éclats) : [x, y, sombre, alpha, largeur, hauteur en texels]. Une moitié
 *  éparse comme avant (3 200 tirages égaux avant T115), l'autre rassemblée autour des `ARRETS`, plus serrée au pied (distance
 *  tirée au carré) et plus souvent sombre ; jamais sur la chaussée. Pur, testé (`densite.test.ts`). */
export function tirerMouchetis(): [number, number, boolean, number, number, number][] {
  const r = rng(3911), out: [number, number, boolean, number, number, number][] = [];
  for (let i = 0; i < MOUCHETIS.epars; i++) for (let k = 0; k < 40; k++) { const x = (r() * 2 - 1) * (WORLD.halfW - 2), y = (r() * 2 - 1) * (WORLD.halfH - 2);
    if (surfaceAt(x, y) === 'road') continue; const sombre = r() < 0.6; out.push([x, y, sombre, sombre ? 0.25 + r() * 0.25 : 0.2 + r() * 0.2, 0.6 + r() * 0.6, 0.6 + r() * 0.6]); break; }
  for (let i = 0; i < MOUCHETIS.groupes; i++) { const [ax, ay] = ARRETS[Math.floor(r() * ARRETS.length)], d = 0.3 + r() ** 2 * (MOUCHETIS.rayon - 0.3), an = r() * 2 * Math.PI;
    const x = ax + Math.cos(an) * d, y = ay + Math.sin(an) * d, sombre = r() < 0.8, a = sombre ? 0.22 + r() * 0.3 : 0.18 + r() * 0.2, w = 0.6 + r() * 0.5, h = 0.6 + r() * 0.5;
    if (Math.abs(x) < WORLD.halfW - 0.5 && Math.abs(y) < WORLD.halfH - 0.5 && surfaceAt(x, y) !== 'road') out.push([x, y, sombre, a, w, h]); }
  return out.filter(([x, y]) => solVrai(x, y) !== 'road');   // T501 : tirés comme avant, sauf ceux tombés sur les sorties est
}

/** Peint l'usure de la chaussée et des dallages par-dessus la couleur du sol (toile W × H de scene.ts, nord en haut). */
export function paintBreakup(g: G, W: number, H: number): void {
  const s = W / (WORLD.halfW * 2), sy = H / (WORLD.halfH * 2), X = (x: number) => (x + WORLD.halfW) * s, Y = (y: number) => (WORLD.halfH - y) * sy;
  const r = rng(3907), p = { x: 0, y: 0, h: 0 }, q = { x: 0, y: 0, h: 0 };
  const px = Math.max(1, s * 0.11);                                             // un texel environ
  // trait le plus fin : un texel et demi, peu contrasté. Un trait d'un texel, sombre et en biais, se lisait en escalier de près
  // (revue du 20 déc.) : agrandi par le filtrage, il n'a plus que des paliers.
  const fin = px * 1.6;
  // un point de chaussée près d'une file : à l'abscisse s d'une file, décalé de d sur le côté
  const onLane = (d: number) => { const l = LANES[Math.floor(r() * LANES.length)]; lanePoint(l, laneS(l, r()), p); p.x += Math.sin(p.h) * d; p.y -= Math.cos(p.h) * d; return l; };
  const anyAt = (want: (sf: string) => boolean): boolean => { for (let k = 0; k < 40; k++) { p.x = (r() * 2 - 1) * (WORLD.halfW - 2); p.y = (r() * 2 - 1) * (WORLD.halfH - 2); p.h = Math.floor(r() * 2) * Math.PI / 2 + (r() - 0.5) * 0.1; if (want(surfaceAt(p.x, p.y))) return true; } return false; };
  const box = (x: number, y: number, h: number, l: number, w: number, fill: string, edge?: string) => {
    g.save(); g.translate(X(x), Y(y)); g.rotate(-h); g.fillStyle = fill; g.fillRect(-l / 2 * s, -w / 2 * s, l * s, w * s);
    if (edge) { g.strokeStyle = edge; g.lineWidth = px * 0.7; g.strokeRect(-l / 2 * s, -w / 2 * s, l * s, w * s); } g.restore();
  };
  const blot = (x: number, y: number, rad: number, a: number, light = false, stretch = 1, h = 0) => {
    g.save(); g.translate(X(x), Y(y)); g.rotate(-h); g.scale(stretch, 1); const gr = g.createRadialGradient(0, 0, 0, 0, 0, rad * s), c = light ? '222,214,198' : '16,15,14';
    gr.addColorStop(0, `rgba(${c},${a})`); gr.addColorStop(0.55, `rgba(${c},${a * 0.55})`); gr.addColorStop(1, `rgba(${c},0)`); g.fillStyle = gr; g.fillRect(-rad * s, -rad * s, 2 * rad * s, 2 * rad * s); g.restore();
  };
  // 1. Grandes auréoles sur les dallages et la demi-place (ruissellement, passages) : cassent les grands aplats
  // (dallages piétons : peu nombreuses, peu étirées et légères, sinon elles se lisent comme des traînées floues ; T42 reprendra le granit)
  // T81 : trois fois moins nombreuses et deux fois plus légères (elles se lisaient en camouflage ou en flaques)
  for (let i = 0; i < 80; i++) if (anyAt(sf => sf !== 'road')) blot(p.x, p.y, 1.2 + r() * 2.8, 0.02 + r() * 0.025, r() < 0.4, 1 + r() * 0.5, r() * Math.PI);
  for (let i = 0; i < 50; i++) if (anyAt(sf => sf === 'road')) blot(p.x, p.y, 1.5 + r() * 4, 0.03 + r() * 0.04, r() < 0.5, 1 + r() * 2, r() * Math.PI);
  // 2. Reprises d'enrobé (rectangles plus sombres ou plus clairs, joint de bitume) et tranchées rebouchées en travers des voies
  // T81 étape 2 : moitié moins, gris d'enrobé au lieu de noir, joint de bitume d'un demi-texel (un trait fin et gris, plus un
  // cerne noir), tranchées droites et plus étroites ; aucune ne recouvre les bandes d'un passage piéton
  const libre = (x: number, y: number, h: number, l: number, w: number) => { const c = Math.cos(h) * l / 2, d = Math.sin(h) * l / 2;
    return !surPassage(x, y, w / 2 + 0.6) && !surPassage(x + c, y + d, w / 2 + 0.6) && !surPassage(x - c, y - d, w / 2 + 0.6) && !surPassage(x + c / 2, y + d / 2, w / 2 + 0.6) && !surPassage(x - c / 2, y - d / 2, w / 2 + 0.6); };
  const JOINT = 'rgba(44,44,48,0.2)';
  for (let i = 0; i < 70; i++) { onLane((r() - 0.5) * 9); if (surfaceAt(p.x, p.y) !== 'road') continue; const old = r() < 0.45, h = p.h + (r() < 0.2 ? Math.PI / 2 : 0), l = 1.4 + r() * 3.6, w = 0.9 + r() * 1.9;
    if (libre(p.x, p.y, h, l, w)) box(p.x, p.y, h, l, w, old ? `rgba(206,198,184,${0.08 + r() * 0.08})` : `rgba(50,50,54,${0.14 + r() * 0.14})`, JOINT); }
  for (let i = 0; i < 12; i++) { onLane(0); if (surfaceAt(p.x, p.y) !== 'road') continue; const l = 6 + r() * 9, w = 0.4 + r() * 0.3;
    if (libre(p.x, p.y, p.h + Math.PI / 2, l, w)) box(p.x, p.y, p.h + Math.PI / 2, l, w, `rgba(50,50,54,${0.12 + r() * 0.1})`, JOINT); }
  // dalles remplacées : dans l'axe de la texture exactement (un bord à peine tourné fait un escalier), sans liseré
  for (let i = 0; i < 110; i++) if (anyAt(sf => sf === 'plaza' || sf === 'walk')) box(p.x, p.y, Math.round(p.h / (Math.PI / 2)) * Math.PI / 2, 1 + r() * 3.5, 0.8 + r() * 2, r() < 0.5 ? `rgba(214,206,190,${0.06 + r() * 0.06})` : `rgba(20,19,18,${0.06 + r() * 0.07})`);
  // 3. Fissures : lignes brisées fines, plus discrètes sur les dallages piétons que sur l'enrobé
  // (T323 : sur les dallages, trois segments au plus et un trait de 7 cm : longues de 10 m et larges de 18 cm, elles serpentaient en ombres molles)
  g.lineCap = 'round'; g.lineJoin = 'round';
  for (let i = 0; i < 260; i++) { if (!anyAt(() => true) || surPassage(p.x, p.y, 2.5)) continue; const road = surfaceAt(p.x, p.y) === 'road'; let x = p.x, y = p.y, a = r() * 2 * Math.PI; g.beginPath(); g.moveTo(X(x), Y(y));
    for (let k = 0, n = 4 + Math.floor(r() * 9); k < n; k++) { a += (r() - 0.5) * 1.1; x += Math.cos(a) * (0.4 + r() * 0.9); y += Math.sin(a) * (0.4 + r() * 0.9); if (road || k < 3) g.lineTo(X(x), Y(y)); }
    g.strokeStyle = road ? `rgba(40,40,44,${0.14 + r() * 0.1})` : `rgba(10,10,10,${0.1 + r() * 0.08})`; g.lineWidth = road ? fin : px * 0.6; g.stroke(); }
  // 4. Traces de pneus : deux bandes parallèles le long d'une file (freinages), sur la chaussée seulement (un point hors chaussée
  //    coupe le trait). Plus d'arcs de dérapage : contrôlés en cinq points, ils débordaient sur les dallages piétons (revue du 20 déc.).
  // T81 : 26 au lieu de 90, deux fois plus pâles (des traînées noires partout)
  for (let i = 0; i < 26; i++) {
    const l = onLane(0), s0 = laneS(l, r()), len = 5 + r() * 13, a = 0.06 + r() * 0.1, drift = (r() - 0.5) * 0.9, w0 = (r() - 0.5) * 1.2;
    for (const side of [-0.76, 0.76]) { g.beginPath();
      for (let k = 0, pen = false; k <= 8; k++) { const u = k / 8; lanePoint(l, (s0 + u * len) % l.L, q); const d = side + w0 + drift * u * u; const x = q.x + Math.sin(q.h) * d, y = q.y - Math.cos(q.h) * d;
        if (surfaceAt(x, y) !== 'road') { pen = false; continue; } if (pen) g.lineTo(X(x), Y(y)); else g.moveTo(X(x), Y(y)); pen = true; }
      g.strokeStyle = `rgba(12,11,11,${a})`; g.lineWidth = Math.max(px, 0.2 * s); g.stroke(); }
  }
  // 5. Taches d'huile : au milieu des files (entre les roues) et sous les voitures garées
  for (let i = 0; i < 140; i++) { onLane((r() - 0.5) * 0.5); if (surfaceAt(p.x, p.y) === 'road') blot(p.x, p.y, 0.1 + r() * 0.3, 0.16 + r() * 0.2, false, 1 + r() * 1.5, p.h); }
  for (const c of PARKED) for (let k = 0; k < 3; k++) blot(c.x + Math.cos(c.h) * (1.1 + (r() - 0.5) * 0.8) + (r() - 0.5) * 0.5, c.y + Math.sin(c.h) * (1.1 + (r() - 0.5) * 0.8) + (r() - 0.5) * 0.5, 0.2 + r() * 0.4, 0.3 + r() * 0.25);   // sans assise sombre : la voiture peut partir (T300)
  // 6. Avaloirs au pied des bordures (les plaques de fonte sont dessinées par le shader des bordures depuis T81 étape 2 : marks.ts)
  for (let i = 0, n = 0; i < 900 && n < 60; i++) { if (!anyAt(sf => sf === 'road')) continue;
    for (const [dx, dy] of [[0.7, 0], [-0.7, 0], [0, 0.7], [0, -0.7]]) { const sf = surfaceAt(p.x + dx, p.y + dy); if (sf !== 'road' && sf !== 'plaza') { box(p.x, p.y, dx ? Math.PI / 2 : 0, 0.75, 0.45, 'rgba(30,28,27,0.88)', 'rgba(120,116,108,0.6)'); n++; break; } } }
  // 7. Mouchetis clair et sombre des dallages (chewing-gums, éclats)
  // (B191 : la moitié rassemblée là où l'on s'arrête, `tirerMouchetis`)
  for (const [x, y, sombre, a, w, h] of tirerMouchetis()) { g.fillStyle = sombre ? `rgba(18,17,16,${a})` : `rgba(228,222,210,${a})`; g.fillRect(X(x), Y(y), px * w, px * h); }
}

// ---------- Trottinettes, pigeons ----------

const paint = (geo: THREE.BufferGeometry, hex: number): THREE.BufferGeometry => {
  const g = geo.index ? geo.toNonIndexed() : geo, n = g.getAttribute('position').count, c = new THREE.Color(hex), a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g;
};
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
  update(t: number, cam: THREE.Camera, foc: Mover, cars: readonly { st: Mover }[], near?: Near, drive?: boolean): void;
  /** Appelé à chaque envol d'une volée, avec sa distance au joueur (m) : le bruit d'ailes. */
  onTakeoff: ((dist: number) => void) | null;
  /** Tests : état des volées ([x, y] du point où elles sont posées ou vont se poser, en vol ou non, [ox, oy] leur autre point d'appui) et nombre de pigeons. */
  flocks(): { x: number; y: number; flying: boolean; ox: number; oy: number }[]; birds: number;
  /** Les volées elles-mêmes, pour les personnages (jeu/caracteres-pas.ts). */
  readonly vols: readonly Flock[];
}
export function buildStreetLife(scene: THREE.Scene): StreetLife {
  // Volées de pigeons (simulation dans shared/pigeons.ts) : un seul maillage instancié
  const { flocks, off } = makeFlocks();
  const N = off.length / 4, im = new THREE.InstancedMesh(pigeonGeo(), new THREE.MeshLambertMaterial({ vertexColors: true }), Math.max(1, N));
  im.count = N; im.frustumCulled = false; im.castShadow = false; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(im);
  const M = new THREE.Matrix4(), E = new THREE.Euler(0, 0, 0, 'YZX'), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3();
  // Volée qui suit quelqu'un (T872b, `Flock.suit`) : chaque oiseau court après sa place à lui, trottine de près, volette au ras du sol quand
  // il est distancé, regarde où il va ; `sui` : x, y, cap, part d'ailes ouvertes de chacun. Elle repart d'où ils sont.
  const sui = new Float32Array(N * 4), suivie = new Uint8Array(flocks.length), quand = new Float32Array(flocks.length); let moiX = 0, moiY = 0;
  const trotte = (f: Flock, t: number, base: number) => {
    const q = f.at ? f.b : f.a, z = f.at ? f.gb : f.ga, n = flocks.indexOf(f), dt = Math.min(0.1, Math.max(0, t - quand[n])), neuf = !suivie[n]; suivie[n] = 1; quand[n] = t;
    for (let k = 0; k < f.n; k++) {
      const i = f.i0 + k, o = i * 4, u = off[o + 3], w = t * 0.35 + u * 40; let x = q[0] + off[o] + Math.sin(w) * 0.25, y = q[1] + off[o + 1] + Math.cos(w * 0.8) * 0.25;
      if (neuf) { sui[o] = x; sui[o + 1] = y; sui[o + 2] = off[o + 2] + Math.sin(w * 0.6) * 1.2; sui[o + 3] = 0; }
      // ils se pressent autour de vous, jamais dans vos jambes
      x = q[0] + (x - q[0]) * 0.75; y = q[1] + (y - q[1]) * 0.75; const mx = x - moiX, my = y - moiY, md = hypot(mx, my); if (md < 0.75) { const e = 0.75 / (md || 1); x = moiX + mx * e; y = moiY + my * e; }
      const dx = x - sui[o], dy = y - sui[o + 1], d = hypot(dx, dy), v = d < 0.12 ? 0 : Math.min(7.5, d * (1.6 + u)), a = v > 0 ? Math.atan2(dy, dx) : Math.atan2(moiY - sui[o + 1], moiX - sui[o]), de = a - sui[o + 2];
      if (v > 0) { sui[o] += dx / d * Math.min(d, v * dt); sui[o + 1] += dy / d * Math.min(d, v * dt); }
      const px = sui[o] - moiX, py = sui[o + 1] - moiY, pd = hypot(px, py); if (pd < 0.65) { const e = 0.65 / (pd || 1); sui[o] = moiX + px * e; sui[o + 1] = moiY + py * e; }
      sui[o + 2] += Math.atan2(Math.sin(de), Math.cos(de)) * Math.min(1, 9 * dt); sui[o + 3] += ((v > 1.5 ? 1 : 0) - sui[o + 3]) * Math.min(1, 7 * dt);
      const vol = sui[o + 3], peck = v > 0 ? 0 : Math.max(0, Math.sin(t * 4 + u * 50)) ** 4, pas = v > 0 ? Math.abs(Math.sin(t * 16 + u * 30)) * 0.015 : 0;
      E.set(Math.sin(t * 26 + u * 30) * 0.55 * vol, sui[o + 2], 0.18 * vol - 0.75 * peck * (1 - vol)); P.set(sui[o], z + pas + vol * (0.22 + 0.5 * u + 0.12 * Math.sin(t * 5 + u * 20)), -sui[o + 1]); S.set(1, 1, 1 + 1.7 * vol);
      M.compose(P, Q.setFromEuler(E), S); im.setMatrixAt(base + k, M);
    }
  };
  // base : première instance de la volée dans le maillage pour cette image (seules les volées visibles sont dessinées)
  const place = (f: Flock, t: number, base: number) => {
    const fly = t - f.t0, from = f.at ? f.a : f.b, to = f.at ? f.b : f.a, gTo = f.at ? f.gb : f.ga, gFrom = f.at ? f.ga : f.gb, n = flocks.indexOf(f);   // posée sur « to » ; en vol, elle vient de « from »
    if (f.suit > 0 && fly > FLIGHT * 1.1 + 0.5) { trotte(f, t, base); return; }
    for (let k = 0; k < f.n; k++) {
      const i = f.i0 + k, ox = off[i * 4], oy = off[i * 4 + 1], hd = off[i * 4 + 2], u = off[i * 4 + 3], dur = FLIGHT * (0.8 + 0.3 * u), e = Math.min(1, Math.max(0, (fly - u * 0.45) / dur));
      if (e >= 1 || fly < 0) {
        // au sol : quelques pas en rond et des coups de bec
        const w = t * 0.35 + u * 40, x = to[0] + ox + Math.sin(w) * 0.25, y = to[1] + oy + Math.cos(w * 0.8) * 0.25, peck = Math.max(0, Math.sin(t * 2.3 + u * 50)) ** 6;
        E.set(0, hd + Math.sin(w * 0.6) * 1.2, -0.75 * peck); P.set(x, gTo, -y); S.set(1, 1, 1);
      } else {
        const k2 = e * e * (3 - 2 * e), sx = suivie[n] ? sui[i * 4] : from[0] + ox, sy = suivie[n] ? sui[i * 4 + 1] : from[1] + oy, x = sx + (to[0] + ox - sx) * k2 + Math.sin(e * Math.PI) * Math.cos(hd) * 2.2, y = sy + (to[1] + oy - sy) * k2 + Math.sin(e * Math.PI) * Math.sin(hd) * 2.2;
        E.set(Math.sin(t * 24 + u * 30) * 0.55, Math.atan2(to[1] - from[1], to[0] - from[0]), 0.25 - 0.5 * e); P.set(x, gFrom + (gTo - gFrom) * k2 + 0.1 + Math.sin(e * Math.PI) * (3.4 + 2.2 * u), -y); S.set(1, 1, 2.7);
      }
      M.compose(P, Q.setFromEuler(E), S); im.setMatrixAt(base + k, M);
    }
  };
  { let b0 = 0; for (const f of flocks) { place(f, 0, b0); b0 += f.n; } }
  im.instanceMatrix.needsUpdate = true;
  const frustum = new THREE.Frustum(), PV = new THREE.Matrix4(), ball = new THREE.Sphere(new THREE.Vector3(), 9);
  const vie: StreetLife = {
    birds: N, onTakeoff: null, vols: flocks,
    flocks: () => flocks.map(f => { const q = f.at ? f.b : f.a, o = f.at ? f.a : f.b; return { x: q[0], y: q[1], flying: f.live, ox: o[0], oy: o[1] }; }),
    update(t, cam, foc, cars, near, drive = false) {
      stepFlocks(flocks, t, foc, cars, near, drive, vie.onTakeoff); moiX = foc.x; moiY = foc.y;
      const cx = cam.position.x, cy = -cam.position.z; let used = 0;
      frustum.setFromProjectionMatrix(PV.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
      for (let n = 0; n < flocks.length; n++) {
        const f = flocks[n]; if (!f.live && f.suit <= 0) suivie[n] = 0;
        // dessinée à moins de 50 m et dans le champ (en vol : sphère autour du trajet) ; au-delà, un pigeon fait moins de trois pixels
        const p2 = f.at ? f.b : f.a, p1 = f.at ? f.a : f.b; ball.center.set(f.live ? (p1[0] + p2[0]) / 2 : p2[0], 2, f.live ? -(p1[1] + p2[1]) / 2 : -p2[1]); ball.radius = f.live ? 18 : 5;
        if (hypot(p2[0] - cx, p2[1] - cy) < 50 && frustum.intersectsSphere(ball)) { place(f, t, used); used += f.n; }
      }
      im.count = used; im.visible = used > 0; if (used) { im.instanceMatrix.clearUpdateRanges(); im.instanceMatrix.addUpdateRange(0, used * 16); im.instanceMatrix.needsUpdate = true; }
    },
  };
  return vie;
}
