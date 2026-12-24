// Matériel du monde de Noël (dessins originaux, sans marque), en maillages instanciés : patins, skis de fond, bâtons, carabine de biathlon,
// bonnets, scooter des neiges, et la gangue de glace des voitures prises. Rien n'est créé avant le premier passage.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ball, box, colored, rng, vcFlat, vcSmooth, type Part } from './decor/outils';
import { nu } from './neige';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const tube = (pts: THREE.Vector3[], r: number, s = 7, n = 0) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n || pts.length * 4, r, s);
const barre = (a: THREE.Vector3, b: THREE.Vector3, r: number, s = 8, r2 = r) => { const l = a.distanceTo(b); return new THREE.CylinderGeometry(r2, r, l, s).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize())).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); };
/** Volume moulé : sections [x, bas, haut, demi-largeur, arrondi] de l'arrière vers l'avant, raccordées. */
function coque(S: [number, number, number, number, number][], N = 14): THREE.BufferGeometry {
  const pos: number[] = [], idx: number[] = [];
  S.forEach(([x, b, h, w, e]) => { for (let k = 0; k < N; k++) { const a = k / N * 6.28319, c = Math.cos(a), s = Math.sin(a), q = 2 / e; pos.push(x, (b + h) / 2 + (h - b) / 2 * Math.sign(s) * Math.abs(s) ** q, w * Math.sign(c) * Math.abs(c) ** q); } });
  for (let i = 0; i < S.length - 1; i++) for (let k = 0; k < N; k++) { const a = i * N + k, b = i * N + (k + 1) % N; idx.push(a, b, a + N, b, b + N, a + N); }
  for (const [i, sg] of [[0, 1], [S.length - 1, -1]]) { const c = pos.length / 3, [x, b, h] = S[i]; pos.push(x, (b + h) / 2, 0); for (let k = 0; k < N; k++) { const a = i * N + k, d = i * N + (k + 1) % N; if (sg > 0) idx.push(c, d, a); else idx.push(c, a, d); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const teint = (g: THREE.BufferGeometry, f: (x: number, y: number, z: number, nx: number, ny: number, nz: number) => number) => {   // couleur par facette, d'après sa place
  const q = g.toNonIndexed(), p = q.attributes.position, n = q.attributes.normal, c = new Float32Array(p.count * 3), C = new THREE.Color(); q.deleteAttribute('uv');
  for (let i = 0; i < p.count; i += 3) { const m = (a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, k: 'getX' | 'getY' | 'getZ') => (a[k](i) + a[k](i + 1) + a[k](i + 2)) / 3; C.setHex(f(m(p, 'getX'), m(p, 'getY'), m(p, 'getZ'), m(n, 'getX'), m(n, 'getY'), m(n, 'getZ'))); for (let k = 0; k < 3; k++) c.set([C.r, C.g, C.b], (i + k) * 3); }
  q.setAttribute('color', new THREE.BufferAttribute(c, 3)); return q;
};

/** Patin : chaussure montante, lacets, platine et lame à pointes. Origine au sol sous la cheville, avant vers +x ; la lame descend de 9 cm sous la semelle. */
function patin(): THREE.BufferGeometry {
  const b = 0xe9edf3, n = 0x1a1d24, a = 0xc4ccd6, p: Part[] = [];
  p.push([coque([[-0.085, 0.0, 0.2, 0.04, 2.4], [-0.07, -0.005, 0.22, 0.052, 2.6], [-0.01, -0.005, 0.225, 0.054, 2.6], [0.045, -0.005, 0.185, 0.052, 2.6], [0.09, -0.005, 0.105, 0.05, 2.6], [0.15, -0.005, 0.085, 0.049, 2.6], [0.195, 0, 0.065, 0.036, 2.4], [0.212, 0.012, 0.045, 0.014, 2]]), b]);
  p.push([new THREE.TorusGeometry(0.052, 0.012, 6, 16).rotateX(Math.PI / 2).scale(1.12, 1, 1).translate(-0.03, 0.222, 0), n], [box(0.29, 0.012, 0.09, 0.06, -0.008, 0), n]);
  for (let k = 0; k < 5; k++) p.push([barre(V(0.088 - k * 0.012, 0.105 + k * 0.022, -0.028), V(0.088 - k * 0.012, 0.105 + k * 0.022, 0.028), 0.004, 4), n]);
  for (const x of [-0.05, 0.12]) p.push([box(0.075, 0.045, 0.012, x, -0.036, 0), a]);
  const s = new THREE.Shape(); s.moveTo(-0.115, -0.066); s.lineTo(-0.105, -0.09); s.quadraticCurveTo(0.05, -0.094, 0.18, -0.09); s.quadraticCurveTo(0.225, -0.082, 0.222, -0.045); s.lineTo(0.2, -0.045); s.lineTo(0.19, -0.056); s.lineTo(-0.1, -0.056); s.closePath(); p.push([new THREE.ExtrudeGeometry(s, { depth: 0.005, bevelEnabled: false }).translate(0, 0, -0.0025), 0xdfe6ee]); const g = colored(p).scale(1.08, 1.12, 1.32).translate(0.05, 0, 0), q = g.attributes.position; for (let i = 0; i < q.count; i++) { const h = q.getY(i) - 0.07; if (h > 0) { q.setY(i, 0.07 + h * 0.72); q.setX(i, q.getX(i) + h * 0.42); } } return g;   // tige inclinée comme le tibia d'un genou plié
}
/** Ski de fond : 1,95 m, spatule relevée, fixation ; origine au sol sous la pointe du pied. */
function ski(): THREE.BufferGeometry {
  const S: [number, number, number, number, number][] = []; for (let i = 0; i <= 26; i++) { const t = i / 26, x = -0.95 + 2.0 * t, up = t > 0.86 ? 0.17 * ((t - 0.86) / 0.14) ** 2 : t < 0.05 ? 0.02 * (1 - t / 0.05) : 0, e = 0.006 + 0.016 * Math.exp(-(((x) / 0.33) ** 2)), w = 0.023 * (t > 0.95 ? 1 - 0.75 * ((t - 0.95) / 0.05) ** 2 : t < 0.03 ? 0.6 + 13 * t : 1); S.push([x, 0.004 + up, 0.008 + up + e, w, 4]); }
  const g = teint(coque(S, 10), (x, _y, _z, _a, ny) => ny < -0.4 ? 0x20252e : x > 0.62 ? 0xe2342c : x > 0.5 || (x < -0.42 && x > -0.56) ? 0xf6f8fb : x < -0.56 ? 0xe2342c : 0x173a78);
  return mergeGeometries([g, colored([[box(0.16, 0.02, 0.05, 0.1, 0.037, 0), 0x15181e], [box(0.05, 0.03, 0.052, 0.15, 0.045, 0), 0xe9edf3], [coque([[-0.28, 0.05, 0.16, 0.036, 2.4], [-0.24, 0.045, 0.19, 0.045, 2.6], [-0.16, 0.045, 0.18, 0.047, 2.6], [-0.09, 0.045, 0.13, 0.046, 2.6], [0, 0.045, 0.1, 0.044, 2.6], [0.045, 0.05, 0.075, 0.026, 2.2]]).scale(1, 1, 1.2).translate(0.17, 0, 0), 0x20242c], [box(0.2, 0.012, 0.114, 0.04, 0.075, 0), 0xe2342c]])])!;
}
/** Bâton : poignée à l'origine, pointe vers −y, 1,42 m. */
const baton = () => colored([[barre(V(0, 0.06, 0), V(0, -1.38, 0), 0.0085, 7, 0.006), 0x1b1f27], [barre(V(0, 0.07, 0), V(0, -0.09, 0), 0.016, 9), 0x0f1115], [ball(0.019, 0, 0.075, 0), 0xe2342c], [barre(V(0, -0.12, 0), V(0, -0.34, 0), 0.0098, 7), 0xe2342c], [new THREE.CylinderGeometry(0.012, 0.036, 0.018, 12).translate(0, -1.34, 0), 0xe9edf3], [new THREE.ConeGeometry(0.006, 0.05, 6).rotateX(Math.PI).translate(0, -1.4, 0), 0xc4ccd6]]);
/** Carabine de biathlon : canon vers +x, crosse squelette en noyer, visée à œilleton, chargeurs, harnais. Origine à la poignée. */
function carabine(): THREE.BufferGeometry {
  const noir = 0x14171c, bois = 0x9a5a2a, acier = 0x8e98a5, p: Part[] = [], s = new THREE.Shape();
  s.moveTo(0.34, 0.012); s.lineTo(0.34, -0.03); s.lineTo(0.06, -0.05); s.quadraticCurveTo(0.03, -0.14, -0.015, -0.15); s.lineTo(-0.05, -0.14); s.quadraticCurveTo(-0.03, -0.06, -0.09, -0.055); s.lineTo(-0.3, -0.12); s.lineTo(-0.34, -0.12); s.lineTo(-0.34, 0.03); s.lineTo(-0.12, 0.035); s.lineTo(-0.05, 0.012); s.closePath();
  const t = new THREE.Path(); t.moveTo(-0.13, -0.035); t.lineTo(-0.29, -0.085); t.lineTo(-0.29, -0.005); t.lineTo(-0.14, -0.005); t.closePath(); s.holes.push(t);
  p.push([new THREE.ExtrudeGeometry(s, { depth: 0.034, bevelEnabled: true, bevelSize: 0.005, bevelThickness: 0.005, bevelSegments: 1 }).translate(0, 0, -0.017), bois], [box(0.02, 0.16, 0.045, -0.352, -0.045, 0), noir]);
  p.push([barre(V(0.02, 0.035, 0), V(0.3, 0.035, 0), 0.018, 10), noir], [barre(V(0.28, 0.035, 0), V(0.86, 0.035, 0), 0.0115, 10, 0.0095), noir], [barre(V(0.8, 0.035, 0), V(0.86, 0.035, 0), 0.014, 10), acier], [barre(V(0.83, 0.05, 0), V(0.83, 0.078, 0), 0.004, 5), noir], [new THREE.TorusGeometry(0.014, 0.004, 6, 14).rotateY(Math.PI / 2).translate(0.83, 0.09, 0), noir]);
  p.push([barre(V(-0.05, 0.09, 0), V(-0.005, 0.09, 0), 0.02, 12), noir], [box(0.03, 0.04, 0.02, -0.02, 0.066, 0), noir], [box(0.06, 0.06, 0.016, 0.1, -0.06, 0), noir], [barre(V(0.05, 0.04, 0.02), V(0.03, 0.025, 0.055), 0.005, 6), acier], [ball(0.011, 0.03, 0.025, 0.058), noir]);
  for (let k = 0; k < 4; k++) p.push([box(0.04, 0.05, 0.013, 0.16 + k * 0.045, -0.04, 0.02), k % 2 ? acier : noir]);
  for (const z of [-0.06, 0.06]) p.push([tube([V(0.22, -0.05, z * 0.4), V(0.12, -0.13, z), V(-0.12, -0.17, z * 1.1), V(-0.28, -0.1, z * 0.5)], 0.007, 4, 10), 0x2453a0]); return colored(p);
}
/** Bonnet de laine à pompon ; origine au sommet du crâne. Le corps blanc prend la teinte de l'instance. */
const bonnet = () => { const p: Part[] = [[new THREE.SphereGeometry(0.117, 12, 6, 0, 6.2832, 0, 1.72).scale(1.12, 1.16, 1).translate(-0.012, -0.108, 0), 0xffffff], [new THREE.TorusGeometry(0.114, 0.021, 5, 12).rotateX(Math.PI / 2).scale(1.12, 1.35, 1).translate(-0.012, -0.112, 0), 0xb9b9b9]]; for (let k = 0; k < 5; k++) { const a = k * 2.4; p.push([new THREE.IcosahedronGeometry(0.03, 0).translate(-0.012 + 0.018 * Math.cos(a), 0.045 + 0.016 * Math.sin(k * 1.7), 0.018 * Math.sin(a)), 0xf4f4f4]); } return colored(p); };

/** Écharpe nouée, un pan devant, un pan au vent ; origine à la base du cou. Teinte de l'instance. */
const echarpe = () => colored([[new THREE.TorusGeometry(0.078, 0.036, 6, 12).rotateX(Math.PI / 2).rotateZ(-0.22).scale(1.05, 1.15, 1.1), 0xffffff], [coque([[0, -0.3, 0.03, 0.045, 3], [0.03, -0.31, 0.03, 0.045, 3]], 8).rotateZ(0.1).translate(0.1, -0.03, 0.045), 0xffffff], [coque([[0, -0.34, -0.29, 0.046, 3], [0.031, -0.35, -0.3, 0.046, 3]], 8).rotateZ(0.1).translate(0.1, -0.03, 0.045), 0xe8e8e8], [coque([[-0.33, -0.05, -0.025, 0.05, 3], [-0.17, -0.01, 0.025, 0.045, 3], [0, -0.02, 0.012, 0.03, 3]], 8).rotateZ(0.5).translate(-0.07, 0, -0.03), 0xf2f2f2]]);

/** Scooter des neiges : chenille crantée, tunnel, capot nervuré à deux feux, pare-brise, selle, guidon, deux skis à amortisseurs. Avant vers +x, sol à 0. */
function scooter(): THREE.BufferGeometry {
  const N = 0x14161b, GR = 0x2b3038, A = 0xb9c2cc, R = 0xc8202a, W = 0xf1f4f8, J = 0xf0a428, p: Part[] = [], q: THREE.BufferGeometry[] = [];
  // chenille : bande fermée et crampons, galets
  const boucle = (u: number): [number, number, number] => { const L = 1.42, r = 0.165, per = 2 * L + 2 * Math.PI * r; let d = u * per; if (d < L) return [-0.98 + d, 0.02, 0]; d -= L; if (d < Math.PI * r) { const a = d / r; return [0.44 + r * Math.sin(a), 0.02 + r - r * Math.cos(a), a]; } d -= Math.PI * r; if (d < L) return [0.44 - d, 0.02 + 2 * r, Math.PI]; d -= L; const a = d / r; return [-0.98 - r * Math.sin(a), 0.02 + r + r * Math.cos(a), Math.PI + a]; };
  for (let k = 0; k < 46; k++) { const [x, y, a] = boucle(k / 46); p.push([box(0.095, 0.022, 0.4).rotateZ(a).translate(x, y, 0), k % 2 ? N : 0x1b1e24]); if (k % 2 === 0) for (const z of [-0.13, 0, 0.13]) p.push([box(0.022, 0.05, 0.1, 0, -0.026, 0).rotateZ(a).translate(x, y, z), 0x23272f]); }
  for (const x of [-0.98, -0.62, -0.26, 0.1, 0.44]) for (const z of [-0.12, 0.12]) p.push([new THREE.CylinderGeometry(x === -0.98 || x === 0.44 ? 0.135 : 0.085, x === -0.98 || x === 0.44 ? 0.135 : 0.085, 0.03, 16).rotateX(Math.PI / 2).translate(x, x === -0.98 || x === 0.44 ? 0.185 : 0.13, z), A]);
  for (const z of [-0.225, 0.225]) p.push([box(1.5, 0.03, 0.03, -0.25, 0.2, z), A]);
  // tunnel, marchepieds, garde-neige, pare-chocs arrière
  p.push([coque([[-1.28, 0.4, 0.52, 0.23, 5], [-0.6, 0.39, 0.55, 0.24, 5], [0.5, 0.39, 0.58, 0.24, 5]], 16), GR]); for (const z of [-1, 1]) { p.push([box(1.15, 0.025, 0.2, -0.1, 0.27, z * 0.33), N], [box(1.15, 0.05, 0.02, -0.1, 0.285, z * 0.43), A]); for (let k = 0; k < 9; k++) p.push([box(0.03, 0.014, 0.17, -0.6 + k * 0.125, 0.288, z * 0.33), A]); }
  p.push([box(0.02, 0.3, 0.42, -1.3, 0.3, 0).rotateZ(0), N], [tube([V(-1.05, 0.5, -0.26), V(-1.42, 0.56, -0.2), V(-1.46, 0.57, 0), V(-1.42, 0.56, 0.2), V(-1.05, 0.5, 0.26)], 0.016, 7, 20), A], [box(0.03, 0.06, 0.28, -1.29, 0.58, 0), 0xd01818]);
  // selle : assise creusée et dosseret
  q.push(teint(coque([[-1.22, 0.56, 0.72, 0.13, 3], [-1.12, 0.54, 0.84, 0.18, 3.4], [-0.95, 0.54, 0.8, 0.19, 3.4], [-0.6, 0.54, 0.74, 0.18, 3.4], [-0.2, 0.55, 0.76, 0.15, 3.2], [0.05, 0.56, 0.84, 0.13, 3], [0.14, 0.58, 0.82, 0.1, 2.6]], 16), (x, y, z) => Math.abs(z) > 0.13 && y < 0.7 ? R : Math.abs(x + 0.86) < 0.03 ? R : N));
  // capot : nez plongeant, flancs, prise d'air, bandes
  q.push(teint(coque([[0.0, 0.33, 0.86, 0.2, 3], [0.16, 0.3, 0.97, 0.31, 3], [0.38, 0.28, 0.98, 0.36, 2.8], [0.62, 0.27, 0.9, 0.36, 2.7], [0.86, 0.27, 0.78, 0.32, 2.6], [1.06, 0.29, 0.66, 0.25, 2.4], [1.2, 0.33, 0.55, 0.16, 2.2], [1.27, 0.38, 0.49, 0.07, 2]], 26), (x, y, z) => y < 0.38 ? N : Math.abs(z) < 0.045 && y > 0.6 ? W : Math.abs(y - (0.5 + 0.18 * x)) < 0.035 ? W : Math.abs(y - (0.42 + 0.18 * x)) < 0.02 ? J : R));
  for (const z of [-1, 1]) { p.push([new THREE.SphereGeometry(0.075, 14, 10).scale(0.7, 0.62, 1.25).translate(1.09, 0.585, z * 0.14), 0xfff6dc], [new THREE.TorusGeometry(0.078, 0.012, 6, 18).scale(1.25, 0.62, 1).rotateY(Math.PI / 2).translate(1.11, 0.585, z * 0.14), N]); for (let k = 0; k < 4; k++) p.push([box(0.12, 0.016, 0.012, 0.42 + k * 0.02, 0.6 + k * 0.045, z * 0.355), N]); }
  p.push([box(0.02, 0.09, 0.2, 1.235, 0.43, 0), N]);
  // pare-brise fumé, cerclé
  const v = coque([[0.3, 0.95, 0.97, 0.26, 3], [0.22, 0.97, 1.14, 0.25, 3], [0.12, 1.02, 1.27, 0.2, 2.6], [0.06, 1.12, 1.33, 0.12, 2.2], [0.03, 1.2, 1.34, 0.05, 2]], 16); q.push(teint(v, (_x, y) => y > 1.3 ? N : 0x2f4254));
  // colonne, guidon, poignées, garde-mains, compteur
  p.push([barre(V(0.2, 0.8, 0), V(0.02, 1.06, 0), 0.028, 8), N], [tube([V(-0.1, 1.09, -0.37), V(-0.02, 1.1, -0.2), V(0.02, 1.07, 0), V(-0.02, 1.1, 0.2), V(-0.1, 1.09, 0.37)], 0.013, 7, 18), A], [box(0.07, 0.06, 0.15, 0.06, 1.1, 0), N]);
  for (const z of [-1, 1]) p.push([barre(V(-0.075, 1.093, z * 0.27), V(-0.105, 1.09, z * 0.39), 0.02, 9), N], [tube([V(-0.1, 1.09, z * 0.4), V(0.0, 1.11, z * 0.41), V(0.06, 1.11, z * 0.3), V(0.03, 1.1, z * 0.2)], 0.022, 5, 10), R]);
  // skis : lames à spatule, pivots, triangles, amortisseurs à ressort
  for (const z of [-1, 1]) { const S: [number, number, number, number, number][] = []; for (let i = 0; i <= 14; i++) { const t = i / 14, u = t > 0.72 ? 0.24 * ((t - 0.72) / 0.28) ** 2 : 0; S.push([0.42 + 1.05 * t, 0.012 + u, 0.045 + u, 0.075 * (t > 0.88 ? 1 - 0.6 * ((t - 0.88) / 0.12) : 1), 4]); }
    q.push(teint(coque(S, 10).translate(0, 0, z * 0.5), (x, _y, _z, _nx, ny) => ny < -0.5 ? N : x > 1.25 ? R : W)); p.push([tube([V(1.44, 0.25, z * 0.5), V(1.4, 0.3, z * 0.5), V(1.24, 0.2, z * 0.5), V(1.12, 0.07, z * 0.5)], 0.012, 6, 14), R]);
    p.push([barre(V(0.86, 0.05, z * 0.5), V(0.84, 0.32, z * 0.48), 0.032, 9), GR], [barre(V(0.84, 0.2, z * 0.48), V(0.55, 0.32, z * 0.26), 0.017, 7), R], [barre(V(0.84, 0.2, z * 0.48), V(0.98, 0.32, z * 0.24), 0.017, 7), R], [barre(V(0.84, 0.3, z * 0.48), V(0.72, 0.5, z * 0.28), 0.016, 7), R], [barre(V(0.83, 0.24, z * 0.45), V(0.72, 0.62, z * 0.27), 0.017, 8), A]);
    for (let k = 0; k < 6; k++) { const t = 0.2 + k * 0.11; p.push([new THREE.TorusGeometry(0.036, 0.009, 4, 8).rotateX(Math.PI / 2).rotateX(z * 0.42).translate(0.83 - 0.11 * t, 0.24 + 0.38 * t, z * (0.45 - 0.18 * t)), J]); } }
  return mergeGeometries([colored(p), ...q])!;
}
/** Glace et neige qui tiennent une voiture : bourrelet autour des roues, blocs, stalactites aux bas de caisse. */
function gangue(): THREE.BufferGeometry {
  const r = rng(12), l: Part[] = [], G = 0xa9d2ea, W = 0xeaf1f8; for (let k = 0; k < 26; k++) { const a = k / 26 * 6.283, x = 2.05 * Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.45, z = 0.95 * Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** 0.5, R = 0.2 + r() * 0.17; l.push([new THREE.SphereGeometry(R, 5, 3).scale(1.35, 0.8 + r() * 0.7, 1.1).translate(x, 0.02, z), k % 4 ? W : G]); }
  for (const x of [-1.35, 1.35]) for (const z of [-0.82, 0.82]) for (let k = 0; k < 3; k++) l.push([new THREE.IcosahedronGeometry(0.2 + r() * 0.12, 0).scale(1.2, 1, 0.8).rotateY(r() * 3).translate(x + (r() - 0.5) * 0.55, 0.13 + r() * 0.12, z * 1.05), G]);
  for (const z of [-1, 1]) for (let k = 0; k < 12; k++) { const h = 0.08 + r() * 0.16; l.push([new THREE.ConeGeometry(0.02, h, 5).rotateX(Math.PI).translate(-0.8 + k * 0.145, 0.33 - h / 2, z * 0.9), 0xc5e6f6]); } return colored(l);
}

/** Drapeau de porte : piquet, fanion tendu, base dans la neige ; blanc, il prend la teinte de l'instance. */
const drapeau = () => colored([[barre(V(0, -0.05, 0), V(0, 1.75, 0), 0.028, 6), 0xffffff], [box(0.02, 0.62, 0.5, 0, 1.4, 0.27), 0xffffff], [box(0.024, 0.1, 0.5, 0, 1.4, 0.27), 0xd8d8d8], [new THREE.ConeGeometry(0.2, 0.2, 8).translate(0, 0.08, 0), 0xf4f4f4]]);
/** Chevron posé au sol, pointe vers +x : le chemin à suivre. */
const chevron = () => { const s = new THREE.Shape(); s.moveTo(0.42, 0); s.lineTo(-0.1, 0.72); s.lineTo(-0.46, 0.72); s.lineTo(0.02, 0); s.lineTo(-0.46, -0.72); s.lineTo(-0.1, -0.72); s.closePath(); return colored([[new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2).scale(1.9, 1, 1.15), 0xffffff]]); };

export type Outil = 'drapeau' | 'chevron' | 'echarpe' | 'patin' | 'ski' | 'baton' | 'carabine' | 'bonnet' | 'scooter' | 'gangue';
export interface Equipement { objets: THREE.InstancedMesh[]; debut(): void; poser(o: Outil, m: THREE.Matrix4, teinte?: number): void; fin(): void; compte(o: Outil): number;
  /** Le scooter porte une ombre de près seulement : plus loin, elle coûterait autant que lui sans se lire. */
  ombre(on: boolean): void }
/** Pièces teintées une à une : facettes, car c'est la seule variante teintée déjà compilée (aucun programme nouveau). */
const TEINT = new Set<Outil>(['bonnet', 'echarpe', 'drapeau', 'chevron']);
const PIECES: [Outil, () => THREE.BufferGeometry, number][] = [['patin', patin, 100], ['ski', ski, 24], ['baton', baton, 24], ['carabine', carabine, 1], ['bonnet', bonnet, 50], ['echarpe', echarpe, 50], ['drapeau', drapeau, 30], ['chevron', chevron, 14], ['scooter', scooter, 1], ['gangue', gangue, 14]];
const geoSphere = (im: THREE.InstancedMesh) => { im.geometry.computeBoundingSphere(); im.boundingSphere = new THREE.Sphere(); };
/** Construit le matériel, une pièce par morceau. */
export function* construireEquipement(vernis: THREE.Material): Generator<void, Equipement> {
  const brillant = nu(vernis), tricot = nu(vcFlat), m = {} as Record<Outil, THREE.InstancedMesh>, C = new THREE.Color();
  for (const [nom, geo, n] of PIECES) { const im = new THREE.InstancedMesh(geo(), nom === 'gangue' ? vcSmooth : TEINT.has(nom) ? tricot : brillant, n); im.name = 'noel-' + nom; im.count = 0; im.frustumCulled = nom === 'scooter' || nom === 'carabine'; if (im.frustumCulled) { geoSphere(im); } im.castShadow = nom === 'scooter'; if (TEINT.has(nom)) im.setColorAt(0, C.set(0xffffff)); m[nom] = im; yield; }
  const tous = Object.values(m);
  return { objets: tous, debut() { for (let i = 0; i < tous.length; i++) tous[i].count = 0; }, compte: o => m[o].count, ombre(on) { m.scooter.castShadow = on; },
    poser(o, x, teinte = 0xffffff) { const im = m[o]; if (im.count >= im.instanceMatrix.count) return; if (im.instanceColor) { C.setHex(teinte); if (o === 'chevron') C.multiplyScalar(2.6); im.setColorAt(im.count, C); } im.setMatrixAt(im.count++, x); if (im.frustumCulled) im.boundingSphere!.copy(im.geometry.boundingSphere!).applyMatrix4(x); },   // un seul exemplaire : hors champ, il ne coûte rien
    fin() { for (let i = 0; i < tous.length; i++) { const o = tous[i]; if (!o.count) continue; o.instanceMatrix.needsUpdate = true; if (o.instanceColor) o.instanceColor.needsUpdate = true; } } };
}
