// Voitures : deux modèles originaux construits par code (profilés le long de la longueur, bords arrondis, normales lissées),
// de la classe et des proportions d'un SUV électrique compact et d'une citadine française des années 2000, sans badge ni nom
// et sans copier une carrosserie réelle. Toutes les voitures (joueurs et circulation) passent par les mêmes maillages instanciés :
// par modèle, de près, 4 appels (peinture teintée par instance, reste en couleurs par sommet, vitres, roues) ; de loin, 2 appels.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export interface CarVisual { root: THREE.Group; chassis: THREE.Object3D; frontWheels: THREE.Object3D[]; wheels: THREE.Object3D[]; wheelR: number; axle: number; track: number }

type Keys = [number, number][];
interface Spec {
  name: string; x0: number; x1: number; axle: number; wheelR: number; wheelW: number; track: number; wheelbase: number;
  archGap: number; flare: number;
  floor: Keys; wLow: Keys; belt: Keys; wBelt: Keys; roof: Keys; wRoof: Keys;
  windshield: [number, number]; rearGlass: [number, number]; sideGlass: [number, number][];
  seams: number[]; cladding: boolean; mirrorX: number; dashX: number; cabin: [number, number];
  panels: Panel[];
  extras: (push: (g: THREE.BufferGeometry, c: number, rough: number, metal: number, glow?: number) => void) => void;
  lamps: { fx: number; fy: number; fz: number; rx: number; ry: number; rz: number };
}
// Panneau plaqué sur la carrosserie (phare, feu, calandre, plaque) : bande qui suit la section horizontale de la caisse,
// du flanc (à partir de `xs`, s'il est donné) jusqu'à la face d'extrémité `end` (+1 avant, −1 arrière), puis le long de cette
// face de `zo` (ou du bord) jusqu'à `zc` ; entre les hauteurs y0 et y1 ; `mirror` : répété de l'autre côté. `bezel` : liseré sombre autour.
interface StripDef { end: 1 | -1; xs?: number; zo?: number; zc: number; y0: number; y1: number; mirror?: boolean }
interface Panel { d: StripDef; c: number; rough: number; metal: number; glow?: number; bezel?: boolean; far?: boolean }

// Interpolation cubique monotone (pas de dépassement) entre points clés le long de la longueur.
function curve1D(keys: Keys): (x: number) => number {
  const n = keys.length, xs = keys.map(k => k[0]), ys = keys.map(k => k[1]), d: number[] = [], m: number[] = new Array(n).fill(0);
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
  for (let i = 0; i < n - 1; i++) if (d[i] === 0) m[i] = m[i + 1] = 0; else { const a = m[i] / d[i], b = m[i + 1] / d[i], s = a * a + b * b; if (s > 9) { const t = 3 / Math.sqrt(s); m[i] = t * a * d[i]; m[i + 1] = t * b * d[i]; } }
  return x => {
    if (x <= xs[0]) return ys[0]; if (x >= xs[n - 1]) return ys[n - 1];
    let i = 0; while (x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i], t = (x - xs[i]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m[i + 1];
  };
}

// ---------- Géométrie : attributs communs ----------
// `pbr` par sommet : (rugosité, métal, lueur) lus par le matériau du « reste » ; la couleur par sommet sert aussi d'émission.
function tagged(g0: THREE.BufferGeometry, color: number, rough: number, metal: number, glow = 0): THREE.BufferGeometry {
  const g = g0.index ? g0.toNonIndexed() : g0; g.deleteAttribute('uv');
  const c = new THREE.Color(color), n = g.attributes.position.count, col = new Float32Array(n * 3), pbr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; pbr[i * 3] = rough; pbr[i * 3 + 1] = metal; pbr[i * 3 + 2] = glow; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('pbr', new THREE.BufferAttribute(pbr, 3)); return g;
}
// Pièce de peinture : uv constants dans une zone blanche de la texture de carrosserie.
function painted(g0: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = g0.index ? g0.toNonIndexed() : g0, n = g.attributes.position.count, uv = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) { uv[i * 2] = 0.5; uv[i * 2 + 1] = 0.5; }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g;
}
// Symétrie gauche/droite : la copie miroir est remise dans le bon sens d'enroulement (sinon ses faces sont vues de l'intérieur).
function mirrorZ(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const m = (g.index ? g.toNonIndexed() : g.clone()).scale(1, 1, -1), a = m.attributes.position, nrm = m.attributes.normal, uv = m.attributes.uv;
  const swap = (att: THREE.BufferAttribute | THREE.InterleavedBufferAttribute | undefined, i: number, j: number) => { if (!att) return; const n = att.itemSize; for (let k = 0; k < n; k++) { const t = att.getComponent(i, k); att.setComponent(i, k, att.getComponent(j, k)); att.setComponent(j, k, t); } };
  for (let i = 0; i < a.count; i += 3) { swap(a as THREE.BufferAttribute, i + 1, i + 2); swap(nrm as THREE.BufferAttribute, i + 1, i + 2); swap(uv as THREE.BufferAttribute, i + 1, i + 2); }
  return m;
}
const withMirror = (g: THREE.BufferGeometry) => mergeGeometries([g.index ? g.toNonIndexed() : g.clone(), mirrorZ(g)])!;
const box = (w: number, h: number, d: number, x = 0, y = 0, z = 0, yaw = 0) => new THREE.BoxGeometry(w, h, d).rotateY(yaw).translate(x, y, z);
const cyl = (r: number, h: number, seg: number) => new THREE.CylinderGeometry(r, r, h, seg);

// ---------- Carrosserie profilée ----------
// Section droite (moitié z ≥ 0) : courbe basse du dessous à la ceinture (10 points), vitre latérale (4), pavillon (4).
// Aux stations d'un passage de roue, les trois premiers points de la courbe basse deviennent la paroi intérieure de l'arche
// (découpe réelle dans la caisse) et les suivants rééchantillonnent la tôle du bord de l'arche à la ceinture.
const LOW_N = 10, SIDE_N = 4, ROOF_N = 4, HALF_N = LOW_N + SIDE_N + ROOF_N;
interface RingPt { z: number; y: number; v: number }
interface Arch { yA: number; zIn: number }
function halfRing(floor: number, wLow: number, belt: number, wBelt: number, roof: number, wRoof: number, dense: boolean, arch?: Arch): RingPt[] {
  const pts: RingPt[] = [], V = (i: number) => i / (HALF_N - 1);
  const low = new THREE.SplineCurve([new THREE.Vector2(0, floor), new THREE.Vector2(wLow - 0.22, floor), new THREE.Vector2(wLow, floor + 0.07), new THREE.Vector2(wBelt, belt - 0.2), new THREE.Vector2(wBelt - 0.025, belt)]);
  const sh = Math.min(0.09, (roof - belt) * 0.6);   // épaule : plus basse que le toit, jamais sous la ceinture (capot, hayon)
  const side = new THREE.QuadraticBezierCurve(new THREE.Vector2(wBelt - 0.025, belt), new THREE.Vector2(wBelt - 0.03, belt + (roof - belt) * 0.5), new THREE.Vector2(wRoof + 0.05, roof - sh));
  const top = new THREE.QuadraticBezierCurve(new THREE.Vector2(wRoof + 0.05, roof - sh), new THREE.Vector2(wRoof - 0.03, roof), new THREE.Vector2(0, roof));
  const lowN = dense ? LOW_N : 5, sideN = dense ? SIDE_N : 2, roofN = dense ? ROOF_N : 3;
  if (arch) {   // découpe (modèle de près comme de loin : la roue ne doit jamais traverser la tôle)
    const sp = low.getPoints(48), j = sp.findIndex(q => q.y >= arch.yA), q0 = sp[Math.max(1, j) - 1], q1 = sp[Math.max(1, j)], t = (arch.yA - q0.y) / Math.max(1e-6, q1.y - q0.y), zA = q0.x + (q1.x - q0.x) * t;
    pts.push({ z: 0, y: floor, v: V(0) }, { z: arch.zIn, y: floor, v: V(1) }, { z: arch.zIn, y: Math.max(floor, arch.yA - 0.03), v: V(2) }, { z: zA, y: arch.yA, v: V(3) });
    const rest = [new THREE.Vector2(zA, arch.yA), ...sp.slice(Math.max(1, j))], path = new THREE.Path(rest), nr = lowN - 4;   // tôle restante : du bord de l'arche à la ceinture
    for (let i = 1; i <= nr; i++) { const p = path.getPoint(i / nr); pts.push({ z: p.x, y: p.y, v: V(3 + i * (LOW_N - 4) / nr) }); }
  } else for (let i = 0; i < lowN; i++) { const p = low.getPoint(i / (lowN - 1)); pts.push({ z: p.x, y: p.y, v: V(i * (LOW_N - 1) / (lowN - 1)) }); }
  for (let i = 0; i < sideN; i++) { const p = side.getPoint(i / (sideN - 1)); pts.push({ z: p.x, y: p.y, v: V(LOW_N - 1 + i * (SIDE_N - 1) / (sideN - 1)) }); }   // doublon à la ceinture : arête nette
  for (let i = 1; i < roofN; i++) { const p = top.getPoint(i / (roofN - 1)); pts.push({ z: p.x, y: p.y, v: V(LOW_N + SIDE_N - 2 + i * (ROOF_N - 1) / (roofN - 1)) }); }
  return pts;
}
type Part = 'low' | 'side' | 'roof';
function segPart(k: number, dense: boolean): Part { const lowN = dense ? LOW_N : 5, sideN = dense ? SIDE_N : 2; return k < lowN - 1 ? 'low' : k < lowN - 1 + sideN - 1 ? 'side' : 'roof'; }

type Surf = (x: number, y: number) => number;
interface Loft { paint: THREE.BufferGeometry; glass: THREE.BufferGeometry; arch: THREE.BufferGeometry | null; lips: THREE.Vector3[][]; surf: Surf; archR: number; dxA: number }
function loft(s: Spec, dense: boolean): Loft {
  const f = { floor: curve1D(s.floor), wLow: curve1D(s.wLow), belt: curve1D(s.belt), wBelt: curve1D(s.wBelt), roof: curve1D(s.roof), wRoof: curve1D(s.wRoof) };
  const archR = s.wheelR + s.archGap, dxA = Math.sqrt(archR * archR - (s.wheelR - f.floor(s.axle)) ** 2), zIn = s.track - s.wheelW / 2 - 0.03, EPS = 0.002;
  // Bombé d'aile autour de chaque passage de roue (la tôle basse s'élargit de `flare` au droit de l'essieu)
  const flare = (x: number) => { let k = 0; for (const ax of [s.axle, -s.axle]) k = Math.max(k, 1 - ((x - ax) / (dxA + 0.22)) ** 2); return s.flare * Math.max(0, k); };
  // Stations : toutes les abscisses clés (bords de vitres, montants, bords des arches doublés pour une paroi verticale) plus un remplissage régulier
  const keyX = new Set<number>([s.x0, s.x1, ...s.windshield, ...s.rearGlass, ...s.sideGlass.flat()]);
  for (const ax of [s.axle, -s.axle]) for (const d of [-dxA - EPS, -dxA + EPS, dxA - EPS, dxA + EPS]) keyX.add(+(ax + d).toFixed(4));
  const step = dense ? 0.2 : 0.45; for (let x = s.x0 + step; x < s.x1 - step / 2; x += step) keyX.add(+x.toFixed(3));
  const xs = [...keyX].sort((a, b) => a - b);
  const archAt = (x: number): Arch | undefined => { for (const ax of [s.axle, -s.axle]) { const dx = x - ax; if (Math.abs(dx) < dxA) return { yA: s.wheelR + Math.sqrt(archR * archR - dx * dx), zIn }; } return undefined; };
  const half = (x: number, arch = archAt(x)) => { const belt = f.belt(x), wBelt = f.wBelt(x); return halfRing(f.floor(x), Math.min(f.wLow(x) + flare(x), wBelt - 0.02), belt, wBelt, Math.max(f.roof(x), belt + 0.012), Math.min(f.wRoof(x), wBelt - 0.05), dense, arch); };
  // z du flanc (côté +z) à la hauteur y, sous la ceinture ; au-dessus, la largeur à la ceinture
  const surf: Surf = (x, y) => { const r = half(Math.max(s.x0, Math.min(s.x1, x)), undefined); let best = 0;
    for (let k = 0; k < LOW_N - 1; k++) { const a = r[k], b = r[k + 1]; if (y >= Math.min(a.y, b.y) - 1e-6 && y <= Math.max(a.y, b.y) + 1e-6) { const t = Math.abs(b.y - a.y) < 1e-6 ? 1 : (y - a.y) / (b.y - a.y); best = Math.max(best, a.z + (b.z - a.z) * t); } }
    return best || r[LOW_N - 1].z; };
  const rings = xs.map(x => half(x)), isArch = xs.map(x => !!archAt(x)), hn = rings[0].length, ringN = hn * 2 - 2;
  const pos: number[] = [], uv: number[] = [], ring = (i: number, k: number) => i * ringN + k;
  xs.forEach((x, i) => { const r = rings[i], u = (x - s.x0) / (s.x1 - s.x0);
    for (let k = 0; k < ringN; k++) { const p = k < hn ? r[k] : r[ringN - k], z = k < hn ? p.z : -p.z; pos.push(x, p.y, z); uv.push(u, p.v); } });
  const inRange = (a: number, b: number, r: [number, number]) => a >= r[0] - 1e-6 && b <= r[1] + 1e-6;
  const isGlass = (a: number, b: number, part: Part) => part === 'side' ? s.sideGlass.some(r => inRange(a, b, r)) : part === 'roof' ? inRange(a, b, s.windshield) || inRange(a, b, s.rearGlass) : false;
  const ip: number[] = [], ig: number[] = [], ia: number[] = [];
  for (let i = 0; i < xs.length - 1; i++) for (let k = 0; k < ringN; k++) {
    const k1 = (k + 1) % ringN, kk = k < hn - 1 ? k : ringN - 1 - k, part = segPart(kk, dense);
    const a = ring(i, k), b = ring(i, k1), c = ring(i + 1, k1), d = ring(i + 1, k);
    const out = kk < 3 && (isArch[i] || isArch[i + 1]) ? ia : isGlass(xs[i], xs[i + 1], part) ? ig : ip;
    out.push(a, d, c, a, c, b);
  }
  const base = new THREE.BufferGeometry();
  base.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); base.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  base.setIndex([...ip, ...ig, ...ia]); base.computeVertexNormals();
  const sub = (idx: number[]) => { const g = base.clone(); g.setIndex(idx); return g.toNonIndexed(); };
  // Faces d'extrémité (calandre, hayon bas) : éventail plat vers le centre de la section
  const caps: THREE.BufferGeometry[] = [];
  for (const i of [0, xs.length - 1]) {
    const r = rings[i], x = xs[i], cy = (r[0].y + r[hn - 1].y) / 2, cp: number[] = [], cu: number[] = [], u = i ? 1 : 0;
    for (let k = 0; k < ringN; k++) { const k1 = (k + 1) % ringN, p = k < hn ? r[k] : r[ringN - k], q = k1 < hn ? r[k1] : r[ringN - k1], z = k < hn ? p.z : -p.z, z1 = k1 < hn ? q.z : -q.z;
      if (i) { cp.push(x, cy, 0, x, q.y, z1, x, p.y, z); cu.push(u, 0.5, u, q.v, u, p.v); } else { cp.push(x, cy, 0, x, p.y, z, x, q.y, z1); cu.push(u, 0.5, u, p.v, u, q.v); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(cp, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(cu, 2)); g.computeVertexNormals(); caps.push(g);
  }
  // Bord de chaque arche (pour la lèvre d'aile) : le point de tôle au sommet de la découpe, station par station, des deux côtés
  const lips: THREE.Vector3[][] = [];
  if (dense) for (const ax of [s.axle, -s.axle]) for (const side of [1, -1]) {
    const pts: THREE.Vector3[] = [];
    xs.forEach((x, i) => { if (isArch[i] && Math.abs(x - ax) < dxA + EPS) pts.push(new THREE.Vector3(x, rings[i][3].y, rings[i][3].z * side)); });
    lips.push(pts);
  }
  return { paint: mergeGeometries([sub(ip), ...caps])!, glass: sub(ig), arch: ia.length ? sub(ia) : null, lips, surf, archR, dxA };
}

// Bande plaquée sur la caisse (voir `StripDef`) : 3 rangées en hauteur, décalée de `off` vers l'extérieur le long de la normale de la
// section ; `margin` élargit la bande (liseré). Le coin est arrondi par la moyenne des tangentes du flanc et de la face.
function strip(s: Spec, surf: Surf, d: StripDef, off: number, margin = 0): THREE.BufferGeometry {
  const xEnd = d.end > 0 ? s.x1 : s.x0, rows = 3, y0 = d.y0 - margin, y1 = d.y1 + margin, grid: number[][] = [];
  for (let r = 0; r < rows; r++) {
    const y = y0 + (y1 - y0) * r / (rows - 1), zEdge = surf(xEnd, y), path: [number, number][] = [];
    if (d.xs !== undefined) { const xs = d.xs - d.end * margin, n = 6; for (let i = 0; i < n; i++) { const x = xs + (xEnd - xs) * i / n; path.push([x, surf(x, y)]); } path.push([xEnd, zEdge]); }
    else path.push([xEnd, Math.min((d.zo ?? zEdge) + margin, zEdge - 0.01)]);
    path.push([xEnd, d.zc - margin]);
    const row: number[] = [];
    for (let i = 0; i < path.length; i++) {
      const [x, z] = path[i], [xa, za] = path[Math.max(0, i - 1)], [xb, zb] = path[Math.min(path.length - 1, i + 1)];
      let tx = xb - xa, tz = zb - za; const L = Math.hypot(tx, tz) || 1; tx /= L; tz /= L;
      row.push(x - d.end * tz * off, y, z + d.end * tx * off);
    }
    grid.push(row);
  }
  const cols = grid[0].length / 3, pos: number[] = [], P = (r: number, i: number) => grid[r].slice(i * 3, i * 3 + 3);
  for (let r = 0; r < rows - 1; r++) for (let i = 0; i < cols - 1; i++) { const a = P(r, i), b = P(r, i + 1), c = P(r + 1, i + 1), e = P(r + 1, i); pos.push(...a, ...b, ...c, ...a, ...c, ...e); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
  // Sens d'enroulement : la normale doit pointer vers l'extérieur (vers +x à l'avant, −x à l'arrière, +z sur le flanc)
  const n = g.attributes.normal, outward = d.xs !== undefined ? n.getZ(0) : n.getX(0) * d.end;
  if (outward < 0) { const a = g.attributes.position as THREE.BufferAttribute; for (let i = 0; i < a.count; i += 3) { const x = a.getX(i + 1), y = a.getY(i + 1), z = a.getZ(i + 1); a.setXYZ(i + 1, a.getX(i + 2), a.getY(i + 2), a.getZ(i + 2)); a.setXYZ(i + 2, x, y, z); } g.computeVertexNormals(); }
  return d.mirror === false ? g : withMirror(g);
}

// ---------- Roues ----------
// Axe de la roue = z ; face du côté +z (la jante). Près : pneu profilé, jante à 5 branches, moyeu, fond sombre.
function wheelGeo(R: number, W: number, dense: boolean): THREE.BufferGeometry {
  const seg = dense ? 14 : 8, rim = R - 0.1, parts: THREE.BufferGeometry[] = [];
  const prof = dense ? [[rim, -W / 2 + 0.01], [rim + 0.03, -W / 2], [R - 0.03, -W / 2 + 0.01], [R, -W / 2 + 0.05], [R, W / 2 - 0.05], [R - 0.03, W / 2 - 0.01], [rim + 0.03, W / 2], [rim, W / 2 - 0.01]] : [[rim, -W / 2], [R, -W / 2 + 0.03], [R, W / 2 - 0.03], [rim, W / 2]];
  const tyre = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), seg).rotateX(Math.PI / 2);
  parts.push(tagged(tyre, 0x1a1a1d, 0.92, 0));
  // Fond sombre derrière les branches, disque intérieur (face cachée)
  parts.push(tagged(new THREE.CircleGeometry(rim + 0.005, seg).translate(0, 0, W / 2 - 0.07), 0x0f0f12, 0.8, 0.2));
  parts.push(tagged(new THREE.CircleGeometry(rim + 0.005, seg).rotateY(Math.PI).translate(0, 0, -W / 2 + 0.02), 0x121215, 0.8, 0.2));
  if (dense) {
    parts.push(tagged(new THREE.RingGeometry(rim - 0.025, rim + 0.005, seg).translate(0, 0, W / 2 - 0.015), 0xc6c9ce, 0.3, 0.9));   // rebord de jante
    for (let i = 0; i < 5; i++) parts.push(tagged(box(0.055, rim - 0.04, 0.04, 0, (rim - 0.04) / 2 + 0.02, W / 2 - 0.03).rotateZ(i * Math.PI * 2 / 5), 0xc6c9ce, 0.3, 0.9));
    parts.push(tagged(cyl(0.065, 0.05, 10).rotateX(Math.PI / 2).translate(0, 0, W / 2 - 0.03), 0xb4b7bc, 0.35, 0.9));
  } else parts.push(tagged(new THREE.CircleGeometry(rim - 0.03, seg).translate(0, 0, W / 2 - 0.01), 0x5c5f64, 0.45, 0.7));   // jante lue de loin : gris moyen (branches claires sur fond sombre)
  return mergeGeometries(parts)!;
}

// ---------- Les deux modèles ----------
// Modèle 0 : SUV électrique compact (4,62 m, empattement 2,82 m, pavillon fuyant, pas d'échappement).
const SUV: Spec = {
  name: 'suv', x0: -2.31, x1: 2.31, axle: 1.41, wheelR: 0.36, wheelW: 0.24, track: 0.80, wheelbase: 2.82, archGap: 0.085, flare: 0.02,
  floor: [[-2.31, 0.38], [-2.1, 0.25], [-1.8, 0.19], [1.8, 0.19], [2.1, 0.25], [2.31, 0.36]],
  wLow: [[-2.31, 0.62], [-2.0, 0.80], [-1.6, 0.86], [1.6, 0.86], [2.0, 0.80], [2.31, 0.62]],
  belt: [[-2.31, 0.97], [-2.0, 1.04], [-1.2, 1.03], [0.9, 0.98], [1.2, 0.95], [1.8, 0.89], [2.15, 0.82], [2.31, 0.76]],
  wBelt: [[-2.31, 0.72], [-2.05, 0.87], [-1.6, 0.94], [1.4, 0.94], [1.9, 0.90], [2.2, 0.82], [2.31, 0.70]],
  roof: [[-2.31, 0.98], [-2.2, 1.12], [-1.95, 1.33], [-1.5, 1.50], [-0.9, 1.59], [-0.3, 1.60], [0.1, 1.56], [0.5, 1.36], [0.95, 1.03], [1.1, 0.99], [2.31, 0.77]],
  wRoof: [[-2.31, 0.66], [-2.1, 0.70], [-1.6, 0.70], [-0.5, 0.66], [0.1, 0.68], [0.6, 0.80], [0.95, 0.88], [2.31, 0.66]],
  windshield: [0.1, 0.95], rearGlass: [-2.2, -1.5], sideGlass: [[-1.95, -1.58], [-1.48, -0.42], [-0.32, 0.55]],
  seams: [0.78, -0.36, -1.52], cladding: true, mirrorX: 0.72, dashX: 0.78, cabin: [-1.95, 0.95],
  lamps: { fx: 2.34, fy: 0.70, fz: 0.58, rx: -2.32, ry: 0.93, rz: 0.56 },
  panels: [
    { d: { end: 1, xs: 1.96, zc: 0.40, y0: 0.665, y1: 0.73 }, c: 0xdfe6ee, rough: 0.08, metal: 0.6, glow: 0.35, bezel: true, far: true },   // phares effilés sur l'épaule du capot
    { d: { end: -1, xs: -2.02, zc: 0.44, y0: 0.90, y1: 0.96 }, c: 0xc81c12, rough: 0.12, metal: 0.3, glow: 0.45, bezel: true, far: true },  // feux arrière
    { d: { end: -1, zo: 0.44, zc: -0.44, y0: 0.915, y1: 0.945, mirror: false }, c: 0x6a1412, rough: 0.3, metal: 0.2, glow: 0.3 },          // bandeau lumineux entre les feux
    { d: { end: 1, zo: 0.62, zc: 0.40, y0: 0.46, y1: 0.54 }, c: 0x1c1d20, rough: 0.7, metal: 0 },                                           // antibrouillards
    { d: { end: 1, zo: 0.36, zc: -0.36, y0: 0.40, y1: 0.52, mirror: false }, c: 0x1c1d20, rough: 0.7, metal: 0 },                           // prise d'air basse
    { d: { end: 1, zo: 0.26, zc: -0.26, y0: 0.55, y1: 0.66, mirror: false }, c: 0xf2f2ee, rough: 0.5, metal: 0 },                           // plaques (vierges)
    { d: { end: -1, zo: 0.26, zc: -0.26, y0: 0.76, y1: 0.87, mirror: false }, c: 0xf2f2ee, rough: 0.5, metal: 0 },
  ],
  extras: () => {},
};
// Modèle 1 : citadine française des années 2000 (3,98 m, empattement 2,56 m, ceinture haute, grands feux arrière verticaux).
const CITY: Spec = {
  name: 'citadine', x0: -1.99, x1: 1.99, axle: 1.28, wheelR: 0.31, wheelW: 0.19, track: 0.72, wheelbase: 2.56, archGap: 0.065, flare: 0.035,
  floor: [[-1.99, 0.34], [-1.8, 0.22], [-1.5, 0.16], [1.5, 0.16], [1.8, 0.22], [1.99, 0.32]],
  wLow: [[-1.99, 0.62], [-1.75, 0.75], [-1.3, 0.78], [1.2, 0.78], [1.65, 0.73], [1.99, 0.58]],
  belt: [[-1.99, 0.99], [-1.7, 1.02], [-1.0, 0.99], [0.0, 0.94], [0.6, 0.89], [1.1, 0.84], [1.6, 0.79], [1.99, 0.72]],
  wBelt: [[-1.99, 0.70], [-1.8, 0.82], [-1.4, 0.86], [1.0, 0.86], [1.5, 0.82], [1.85, 0.74], [1.99, 0.64]],
  roof: [[-1.99, 0.99], [-1.93, 1.18], [-1.84, 1.34], [-1.65, 1.45], [-1.2, 1.50], [-0.55, 1.50], [0.0, 1.43], [0.35, 1.24], [0.62, 1.00], [0.78, 0.92], [1.2, 0.88], [1.6, 0.84], [1.9, 0.78], [1.99, 0.72]],
  wRoof: [[-1.99, 0.60], [-1.85, 0.64], [-1.3, 0.64], [-0.4, 0.62], [0.1, 0.70], [0.6, 0.79], [0.8, 0.80], [1.5, 0.76], [1.99, 0.58]],
  windshield: [0.0, 0.62], rearGlass: [-1.90, -1.62], sideGlass: [[-1.55, -1.0], [-0.9, 0.3]],
  seams: [0.5, -0.95, -1.55], cladding: false, mirrorX: 0.45, dashX: 0.5, cabin: [-1.8, 0.65],
  lamps: { fx: 2.0, fy: 0.65, fz: 0.52, rx: -2.0, ry: 0.83, rz: 0.58 },
  panels: [
    { d: { end: 1, xs: 1.68, zc: 0.38, y0: 0.60, y1: 0.70 }, c: 0xdfe6ee, rough: 0.08, metal: 0.6, glow: 0.35, bezel: true, far: true },    // phares effilés vers les ailes
    { d: { end: -1, xs: -1.87, zc: 0.50, y0: 0.70, y1: 0.96 }, c: 0xc81c12, rough: 0.12, metal: 0.3, glow: 0.45, bezel: true, far: true },  // grands feux verticaux aux coins
    { d: { end: 1, zo: 0.34, zc: -0.34, y0: 0.615, y1: 0.665, mirror: false }, c: 0x16171a, rough: 0.6, metal: 0.1 },                       // calandre haute
    { d: { end: 1, zo: 0.44, zc: -0.44, y0: 0.37, y1: 0.49, mirror: false }, c: 0x1c1d20, rough: 0.7, metal: 0 },                           // prise d'air basse
    { d: { end: 1, zo: 0.26, zc: -0.26, y0: 0.505, y1: 0.60, mirror: false }, c: 0xf2f2ee, rough: 0.5, metal: 0 },                          // plaques (vierges)
    { d: { end: -1, zo: 0.26, zc: -0.26, y0: 0.72, y1: 0.83, mirror: false }, c: 0xf2f2ee, rough: 0.5, metal: 0 },
  ],
  extras: push => {
    push(box(0.03, 0.03, 0.26, -1.80, 1.26, 0), 0xff2a1a, 0.3, 0, 0.6);              // troisième feu stop, derrière la lunette
    push(cyl(0.03, 0.12, 8).rotateZ(Math.PI / 2).translate(-1.97, 0.24, 0.42), 0x4a4b4f, 0.5, 0.8);   // échappement
  },
};
export const SPECS = [SUV, CITY];

interface ModelGeo { paint: THREE.BufferGeometry; rest: THREE.BufferGeometry; glass: THREE.BufferGeometry; wheel: THREE.BufferGeometry; farPaint: THREE.BufferGeometry; farRest: THREE.BufferGeometry }
function buildModel(s: Spec): ModelGeo {
  const near = loft(s, true), far = loft(s, false), wBeltMax = Math.max(...s.wBelt.map(k => k[1])), surf = near.surf, beltAt = curve1D(s.belt);
  const rest: THREE.BufferGeometry[] = [], paint: THREE.BufferGeometry[] = [near.paint], farPaint: THREE.BufferGeometry[] = [far.paint];
  // Vitres lointaines : même teinte que le verre de près (sombre, bleutée, réfléchissante) pour que le passage au modèle lointain ne se voie pas
  const farRest: THREE.BufferGeometry[] = [tagged(far.glass, 0x1a2630, 0.08, 0.85)];
  const push = (g: THREE.BufferGeometry, c: number, rough: number, metal: number, glow = 0) => rest.push(tagged(g, c, rough, metal, glow));
  const both = (g: THREE.BufferGeometry, c: number, rough: number, metal: number, glow = 0) => { rest.push(tagged(g.clone(), c, rough, metal, glow)); farRest.push(tagged(g, c, rough, metal, glow)); };
  // Passages de roue : paroi intérieure sombre (découpe du profilé) et lèvre d'aile le long du bord (plastique sombre sur le SUV, peinte sur la citadine)
  if (near.arch) rest.push(tagged(near.arch, 0x0b0b0d, 0.95, 0));
  for (const lip of near.lips) {
    const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(lip), 10, 0.02, 4, false);
    if (s.cladding) push(tube, 0x26272a, 0.75, 0); else paint.push(painted(tube));
  }
  if (far.arch) farRest.push(tagged(far.arch, 0x0b0b0d, 0.95, 0));   // le modèle lointain garde la découpe (sans lèvre)
  // Rétroviseurs : coque peinte attachée à la porte au pied du montant, face arrière en verre sombre ; de loin, une petite boîte peinte
  const mx = s.mirrorX, my = beltAt(mx) + 0.06, mz = surf(mx, my - 0.03) - 0.01;
  const shell = mergeGeometries([box(0.11, 0.085, 0.17, mx - 0.01, my + 0.04, mz + 0.14), box(0.07, 0.04, 0.08, mx, my, mz + 0.04)])!;
  paint.push(painted(withMirror(shell))); farPaint.push(painted(withMirror(box(0.11, 0.09, 0.18, mx, my + 0.04, mz + 0.13))));
  push(withMirror(box(0.012, 0.07, 0.14, mx - 0.067, my + 0.04, mz + 0.145)), 0x0d1014, 0.05, 0.9);
  for (const sx of s.seams.slice(1)) { const hy = beltAt(sx) - 0.22; push(withMirror(box(0.14, 0.03, 0.03, sx - 0.1, hy, surf(sx - 0.1, hy) - 0.003)), 0x202124, 0.5, 0.3); }
  // Phares, feux, calandres, plaques : bandes plaquées sur la caisse (liseré sombre à 2 mm, lentille à 5 mm) ; essuie-glaces
  for (const pn of s.panels) {
    const g = strip(s, surf, pn.d, 0.005), out = pn.far ? both : push;
    if (pn.bezel) out(strip(s, surf, pn.d, 0.002, 0.014), 0x111214, 0.6, 0.2);
    out(g, pn.c, pn.rough, pn.metal, pn.glow ?? 0);
  }
  push(withMirror(box(0.03, 0.02, 0.6, s.dashX + 0.2, beltAt(s.dashX) + 0.04, 0.42)), 0x1a1a1c, 0.8, 0);
  // Habitacle : cuve sombre, planche de bord, sièges et appuie-tête, banquette, volant à gauche (z négatif)
  const [cx0, cx1] = s.cabin, beltC = beltAt(0), roofC = curve1D(s.roof)(-0.4);
  push(box(cx1 - cx0, beltC - 0.08 - 0.28, wBeltMax * 2 - 0.26, (cx0 + cx1) / 2, (beltC - 0.08 + 0.28) / 2, 0), 0x17181b, 0.9, 0);
  push(box(0.5, 0.12, wBeltMax * 2 - 0.3, s.dashX - 0.2, beltC - 0.02, 0), 0x1e1f23, 0.85, 0);
  const seatH = Math.min(0.46, roofC - beltC - 0.3), seatY = beltC - 0.06;
  for (const z of [0.38, -0.38]) { push(box(0.14, seatH, 0.5, -0.05, seatY + seatH / 2, z), 0x1f2126, 0.9, 0); push(box(0.1, 0.13, 0.24, -0.12, seatY + seatH + 0.08, z), 0x1b1d21, 0.9, 0); }
  push(box(0.14, seatH * 0.85, wBeltMax * 2 - 0.5, cx0 + 0.45, seatY + seatH * 0.42, 0), 0x1f2126, 0.9, 0);
  push(new THREE.TorusGeometry(0.18, 0.02, 6, 14).rotateY(Math.PI / 2).rotateZ(-0.45).translate(s.dashX - 0.42, beltC + 0.1, -0.38), 0x202125, 0.6, 0.1);
  s.extras(push);
  // Roues de loin : fixes, fondues dans le reste
  const fw = wheelGeo(s.wheelR, s.wheelW, false);
  for (const ax of [s.axle, -s.axle]) for (const z of [s.track, -s.track]) farRest.push(fw.clone().rotateY(z < 0 ? Math.PI : 0).translate(ax, s.wheelR, z));
  return { paint: mergeGeometries(paint)!, rest: mergeGeometries(rest)!, glass: near.glass, wheel: wheelGeo(s.wheelR, s.wheelW, true), farPaint: mergeGeometries(farPaint)!, farRest: mergeGeometries(farRest)! };
}

// Texture de carrosserie : blanc (teinté par instance), lignes de portes et de capot, assombrissement du bas de caisse, bandeau de ceinture.
function bodyTexture(s: Spec): THREE.CanvasTexture {
  const W = 1024, Hh = 256, cv = document.createElement('canvas'); cv.width = W; cv.height = Hh;
  const g = cv.getContext('2d')!, U = (x: number) => (x - s.x0) / (s.x1 - s.x0) * W, Vy = (v: number) => (1 - v) * Hh, vBelt = (LOW_N - 1) / (HALF_N - 1);
  g.fillStyle = '#fbfbfb'; g.fillRect(0, 0, W, Hh);
  const gr = g.createLinearGradient(0, Vy(0), 0, Vy(0.16)); gr.addColorStop(0, s.cladding ? 'rgba(20,20,22,0.8)' : 'rgba(0,0,0,0.5)'); gr.addColorStop(s.cladding ? 0.55 : 0.3, s.cladding ? 'rgba(20,20,22,0.8)' : 'rgba(0,0,0,0.2)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, Vy(0.16), W, Vy(0) - Vy(0.16));
  g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = 2;
  for (const sx of s.seams) { g.beginPath(); g.moveTo(U(sx), Vy(0.08)); g.lineTo(U(sx), Vy(vBelt)); g.stroke(); }
  g.beginPath(); g.moveTo(U(s.windshield[1]), Vy(vBelt)); g.lineTo(U(s.windshield[1]), Hh * 0.02); g.stroke();   // capot
  g.beginPath(); g.moveTo(U(s.rearGlass[0]), Vy(vBelt)); g.lineTo(U(s.rearGlass[0]), Hh * 0.02); g.stroke();     // hayon
  g.fillStyle = 'rgba(0,0,0,0.6)'; g.fillRect(U(s.cabin[0]), Vy(vBelt) - 2, U(s.cabin[1]) - U(s.cabin[0]), 3);  // bandeau de ceinture
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

// ---------- Matériaux ----------
const restMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, envMapIntensity: 1.2 });
restMat.onBeforeCompile = sh => {
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 pbr;\nvarying vec3 vPbr;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPbr = pbr;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vPbr;')
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = vPbr.x;')
    .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = vPbr.y;')
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vPbr.z;');
};
const glassMat = new THREE.MeshStandardMaterial({ color: 0x22313d, transparent: true, opacity: 0.7, roughness: 0.03, metalness: 0.75, envMapIntensity: 2.0, depthWrite: false });

// ---------- Flotte instanciée ----------
const NEAR_D = 45;   // m : au-delà, modèle lointain (T11 : 55 → 45 m pour tenir le budget de 320k triangles sur `v2-ile` avec 18 voitures et la foule)
interface Slot { kind: number; color: number; v?: CarVisual; x: number; y: number; h: number; spin: number; steer: number; init: boolean }
const players: Slot[] = [];
let focus = { x: 0, y: 0 };
export function setCarFocus(x: number, y: number): void { focus.x = x; focus.y = y; }
export function carKind(i: number, nPlayers: number): number { return i < nPlayers ? players[i]?.kind ?? 0 : (i - nPlayers) % 2; }

// Voiture d'un joueur : des repères vides que `main.ts` positionne (racine, châssis, pivots avant, roues) ; le dessin est fait par la flotte.
export function buildCar(color: number, kind = 0): CarVisual {
  const root = new THREE.Group(), chassis = new THREE.Group(), frontWheels = [new THREE.Group(), new THREE.Group()], wheels = [new THREE.Group(), new THREE.Group(), new THREE.Group()];
  const spec = SPECS[kind % 2], v = { root, chassis, frontWheels, wheels, wheelR: spec.wheelR, axle: spec.axle, track: spec.track };
  players.push({ kind: kind % 2, color, v, x: 0, y: 0, h: 0, spin: 0, steer: 0, init: false });
  return v;
}

export interface Traffic { set(i: number, x: number, y: number, h: number): void; commit(): void }
// Toutes les voitures (joueurs enregistrés par `buildCar`, puis `n` voitures automatiques) : 13 appels de dessin au total.
export function buildTraffic(scene: THREE.Scene, n: number): Traffic {
  const AI_COLS = [0xe8e6e1, 0x23262b, 0x8d9299, 0x2c4a7a, 0x7a1f24, 0xd8d2c2, 0x3d4a42, 0x9a6b3a, 0x5b6068, 0xc8ccd2, 0xb4b9c2, 0x1d3a2b];
  const slots: Slot[] = [...players, ...Array.from({ length: n }, (_, i): Slot => ({ kind: i % 2, color: AI_COLS[i % AI_COLS.length], x: 0, y: 0, h: 0, spin: 0, steer: 0, init: false }))];
  const N = slots.length, c = new THREE.Color();
  const sets = SPECS.map(s => {
    const g = buildModel(s), paintMat = new THREE.MeshStandardMaterial({ map: bodyTexture(s), metalness: 0.55, roughness: 0.3, envMapIntensity: 1.3 });
    const paint = new THREE.InstancedMesh(g.paint, paintMat, N), rest = new THREE.InstancedMesh(g.rest, restMat, N), glass = new THREE.InstancedMesh(g.glass, glassMat, N), wheel = new THREE.InstancedMesh(g.wheel, restMat, N * 4);
    const farPaint = new THREE.InstancedMesh(g.farPaint, paintMat, N), farRest = new THREE.InstancedMesh(g.farRest, restMat, N);
    paint.castShadow = true; glass.renderOrder = 2;
    for (const m of [paint, rest, glass, wheel, farPaint, farRest]) { m.frustumCulled = false; m.count = 0; scene.add(m); }
    return { s, paint, rest, glass, wheel, farPaint, farRest };
  });
  const shadowTex = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d')!, gr = g.createRadialGradient(32, 32, 4, 32, 32, 32); gr.addColorStop(0, 'rgba(25,15,40,0.8)'); gr.addColorStop(1, 'rgba(25,15,40,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(cv); })();
  const shadow = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0.03, 0), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.55 }), N);
  shadow.frustumCulled = false; scene.add(shadow);
  const M = new THREE.Matrix4(), Mw = new THREE.Matrix4(), Mc = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), sc = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
  return {
    // Voiture automatique i : position et cap ; la rotation des roues et le braquage se déduisent du déplacement.
    set(i, x, y, h) {
      const s = slots[players.length + i], spec = SPECS[s.kind];
      if (s.init) { const d = Math.hypot(x - s.x, y - s.y); if (d < 4) { s.spin -= d / spec.wheelR; const st = d > 0.01 ? Math.atan2(wrap(h - s.h) * spec.wheelbase, d) : s.steer; s.steer += (Math.max(-0.5, Math.min(0.5, st)) - s.steer) * 0.3; } }
      s.x = x; s.y = y; s.h = h; s.init = true;
    },
    commit() {
      for (const set of sets) { set.paint.count = set.rest.count = set.glass.count = set.farPaint.count = set.farRest.count = 0; set.wheel.count = 0; }
      slots.forEach((s, i) => {
        const set = sets[s.kind], spec = set.s;
        let roll = 0, pitch = 0, steer = s.steer, spin = s.spin;
        if (s.v) { const r = s.v.root; s.x = r.position.x; s.y = -r.position.z; s.h = r.rotation.y; roll = s.v.chassis.rotation.x; pitch = s.v.chassis.rotation.z; steer = s.v.frontWheels[0].rotation.y; spin = s.v.wheels[0].rotation.z; }
        p.set(s.x, 0, -s.y); q.setFromAxisAngle(up, s.h); M.compose(p, q, sc.set(1, 1, 1));
        const far = Math.hypot(s.x - focus.x, s.y - focus.y) > NEAR_D;
        c.setHex(s.color);
        sc.set(spec.x1 - spec.x0 + 0.6, 1, spec.track * 2 + 1.1); Mc.compose(p, q, sc); shadow.setMatrixAt(i, Mc);
        // Caisse : roulis et tangage du châssis (joueurs)
        Mc.makeRotationFromEuler(e.set(roll, 0, pitch)); Mc.premultiply(M);
        if (far) { const k = set.farPaint.count++; set.farRest.count++; set.farPaint.setMatrixAt(k, Mc); set.farPaint.setColorAt(k, c); set.farRest.setMatrixAt(k, Mc); return; }
        const k = set.paint.count++; set.rest.count++; set.glass.count++;
        set.paint.setMatrixAt(k, Mc); set.paint.setColorAt(k, c); set.rest.setMatrixAt(k, Mc); set.glass.setMatrixAt(k, Mc);
        for (const ax of [spec.axle, -spec.axle]) for (const z of [spec.track, -spec.track]) {
          const left = z < 0; e.set(0, (ax > 0 ? steer : 0) + (left ? Math.PI : 0), left ? -spin : spin, 'YXZ'); q.setFromEuler(e);
          Mw.compose(p.set(ax, spec.wheelR, z), q, sc.set(1, 1, 1)); Mw.premultiply(M); set.wheel.setMatrixAt(set.wheel.count++, Mw);
        }
      });
      for (const set of sets) for (const m of [set.paint, set.rest, set.glass, set.wheel, set.farPaint, set.farRest]) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
      shadow.instanceMatrix.needsUpdate = true;
    },
  };
}

// Phares et feux arrière de toutes les voitures : halos additifs, 1 draw call. Positions selon le modèle de chaque voiture.
// De jour, simple reflet de lentille (petit, discret) ; la géométrie est prête pour un futur mode nuit (taille et opacité à relever).
export interface CarLights { set(i: number, x: number, y: number, h: number): void; commit(): void }
export function buildCarLights(scene: THREE.Scene, n: number): CarLights {
  const cv = document.createElement('canvas'); cv.width = cv.height = 32;
  const g = cv.getContext('2d')!, gr = g.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.3, 'rgba(255,255,255,0.4)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const geo = new THREE.BufferGeometry(), pos = new Float32Array(n * 12), col = new Float32Array(n * 12);
  for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { const o = (i * 4 + k) * 3, head = k < 2; col[o] = 1; col[o + 1] = head ? 0.9 : 0.12; col[o + 2] = head ? 0.7 : 0.08; }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ map: tex, size: 0.4, sizeAttenuation: true, vertexColors: true, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false }));
  pts.frustumCulled = false; scene.add(pts);
  const nP = players.length;
  return {
    set(i, x, y, h) {
      const cx = Math.cos(h), cy = Math.sin(h), L = SPECS[carKind(i, nP)].lamps;
      for (let k = 0; k < 4; k++) { const head = k < 2, f = head ? L.fx : L.rx, side = (k % 2 ? 1 : -1) * (head ? L.fz : L.rz), o = (i * 4 + k) * 3; pos[o] = x + cx * f - cy * side; pos[o + 1] = head ? L.fy : L.ry; pos[o + 2] = -(y + cy * f + cx * side); }
    },
    commit() { geo.attributes.position.needsUpdate = true; },
  };
}
