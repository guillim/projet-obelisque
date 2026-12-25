// Looping (shared/looping.ts) : deux boucles d'acier à la suite, le plat qui les relie, leurs rails, leurs béquilles, les flèches peintes des deux approches et
// les panneaux de vitesse minimale. Un seul maillage à couleurs de sommets, matériau commun du mobilier : un appel de dessin.
import { fenetrer } from './fenetre';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { centre, LOOP, LOOP_PANNEAUX, LOOP_PIEDS, LOOP_V, piste, voie } from '@shared/looping';
import { box, colored, cyl, vcFlat, type Part } from './outils';
import { porteur } from '../porteurs';
import type { Decor } from './contexte';

const ACIER = 0x3c434d, DESSOUS = 0x2a2f37, ROUGE = 0xc8321f, BLANC = 0xe9e7df, JAUNE = 0xf0b92a, BLEU = 0x1c58a8;
const N = 72, EP = 0.16;                                       // tronçons de la boucle, épaisseur du tablier

/** Quadrilatères à couleur, orientés vers le côté donné. */
class Quads {
  p: number[] = []; c: number[] = []; private col = new THREE.Color();
  add(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3, hex: number, vers: THREE.Vector3): void {
    const n = b.clone().sub(a).cross(c.clone().sub(a)), l = n.dot(vers) < 0 ? [a, c, b, a, d, c] : [a, b, c, a, c, d];
    this.col.setHex(hex); for (const q of l) { this.p.push(q.x, q.y, q.z); this.c.push(this.col.r, this.col.g, this.col.b); }
  }
  geo(): THREE.BufferGeometry { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.computeVertexNormals(); return g; }
}
const tube = (a: THREE.Vector3, b: THREE.Vector3, r: number, seg = 8): THREE.BufferGeometry => {
  const d = b.clone().sub(a), g = new THREE.CylinderGeometry(r, r, d.length(), seg);
  return g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
};
// Chiffres à sept barres, pour le panneau (aucune texture)
const BARRES: Record<string, string> = { '0': 'abcdef', '1': 'bc', '2': 'abged', '3': 'abgcd', '4': 'fgbc', '5': 'afgcd', '6': 'afgedc', '7': 'abc', '8': 'abcdefg', '9': 'abcdfg' };
function chiffre(k: string, z: number, y: number, x: number): Part[] {
  const w = 0.2, h = 0.17, e = 0.055, pos: Record<string, [number, number, number, number]> = { a: [0, 2 * h, w, e], g: [0, h, w, e], d: [0, 0, w, e], f: [-w / 2, 1.5 * h, e, h], b: [w / 2, 1.5 * h, e, h], e: [-w / 2, 0.5 * h, e, h], c: [w / 2, 0.5 * h, e, h] };
  return [...BARRES[k]].map((s): Part => { const [u, v, l, m] = pos[s]; return [box(0.02, m + (l > m ? 0 : e), l + (l > m ? e : 0), x, y + v, z + u), BLANC]; });
}

export function looping(d: Decor): void {
  const q = new Quads(), pt = { x: 0, y: 0, z: 0 }, W = LOOP.w / 2;
  // bords du tablier à l'angle f : gauche, droite, dessus et dessous
  const coupe = (n: number, f: number) => { piste(1, n, f, pt); const up = new THREE.Vector3(0, Math.cos(f), Math.sin(f)), o = new THREE.Vector3(pt.x, pt.z, -pt.y);   // up : vers le centre de la boucle (y du jeu = −z)
    const at = (u: number, h: number) => o.clone().addScaledVector(up, h).add(new THREE.Vector3(u, 0, 0)); return { up, at }; };
  const X = new THREE.Vector3(1, 0, 0);
  for (let n = 0; n < 2; n++) for (let i = 0; i < N; i++) {
    const a = coupe(n, i / N * Math.PI * 2), b = coupe(n, (i + 1) / N * Math.PI * 2), haut = a.up, bas = a.up.clone().negate(), g = X.clone().negate();
    // dessus : acier, axe pointillé jaune ; dessous nervuré ; rails rouges et blancs
    q.add(a.at(-W, 0), b.at(-W, 0), b.at(W, 0), a.at(W, 0), i % 6 ? ACIER : 0x353b44, haut);
    if (i % 3 === 0) q.add(a.at(-0.07, 0.012), b.at(-0.07, 0.012), b.at(0.07, 0.012), a.at(0.07, 0.012), JAUNE, haut);
    q.add(a.at(-W, -EP), b.at(-W, -EP), b.at(W, -EP), a.at(W, -EP), DESSOUS, bas);
    const c = Math.floor(i / 3) % 2 ? BLANC : ROUGE;
    for (const s of [-1, 1]) { const e = s * W, r = s * (W + 0.12), v = s > 0 ? X : g, w = s > 0 ? g : X;
      q.add(a.at(r, -EP - 0.06), b.at(r, -EP - 0.06), b.at(r, 0.24), a.at(r, 0.24), c, v); q.add(a.at(e, 0), b.at(e, 0), b.at(e, 0.24), a.at(e, 0.24), c, w); q.add(a.at(e, 0.24), b.at(e, 0.24), b.at(r, 0.24), a.at(r, 0.24), c, haut); q.add(a.at(e, -EP - 0.06), b.at(e, -EP - 0.06), b.at(r, -EP - 0.06), a.at(r, -EP - 0.06), c, bas); }
    if (i % 3 === 0 && i > 2 && i < N - 2) { const n = a.at(-W, -EP), m = a.at(W, -EP), k = a.at(-W, -EP - 0.13), l = a.at(W, -EP - 0.13); q.add(n, m, l, k, ACIER, new THREE.Vector3(0, -a.up.z, a.up.y)); q.add(n, m, l, k, ACIER, new THREE.Vector3(0, a.up.z, -a.up.y)); }
  }
  // flèches des deux approches, au ras du sol, de plus en plus serrées, et amorce de la rampe
  const sol = (x: number, y: number) => new THREE.Vector3(x, 0.022, -y), haut = new THREE.Vector3(0, 1, 0);
  for (const s of [1, -1]) {
    const x = voie(0), c0 = centre(s, 0);
    for (let k = 0; k < 6; k++) { const y = c0 - s * (3 + k * 3.6), t = 0.55, col = k % 2 ? BLANC : JAUNE;
      for (const c of [-1, 1]) q.add(sol(x, y), sol(x, y - s * t), sol(x + c * 1.1, y - s * (1.1 + t)), sol(x + c * 1.1, y - s * 1.1), col, haut); }
    for (const c of [-1, 1]) q.add(sol(x + c * W, c0), sol(x + c * (W - 0.1), c0), sol(x + c * (W - 0.1), c0 - s * 23), sol(x + c * W, c0 - s * 23), BLANC, haut);
  }
  // le plat entre les deux boucles : tôle au sol, axe pointillé, bandes rouges et blanches au ras du sol (on peut le traverser)
  { const x = voie(1), y0 = centre(1, 0), y1 = centre(1, 1), n = 26;
    for (let i = 0; i < n; i++) { const a = y0 + (y1 - y0) * i / n, b = y0 + (y1 - y0) * (i + 1) / n;
      q.add(sol(x - W, a), sol(x - W, b), sol(x + W, b), sol(x + W, a), i % 4 ? ACIER : 0x353b44, haut);
      const h = (u: number, y: number) => sol(x + u, y).setY(0.03);
      if (i % 2) q.add(h(-0.07, a), h(-0.07, b), h(0.07, b), h(0.07, a), JAUNE, haut);
      for (const c of [-1, 1]) q.add(h(c * W, a), h(c * W, b), h(c * (W + 0.2), b), h(c * (W + 0.2), a), i % 2 ? BLANC : ROUGE, haut); } }
  // béquilles : par boucle, deux grands A de part et d'autre, tirants vers les flancs et le sommet de la boucle
  const parts: Part[] = [], flanc = (b: number, f: number, s: number, h = -EP): THREE.Vector3 => coupe(b, f).at(s * (W + 0.1), h);
  LOOP_PIEDS.forEach(([x, y], k) => {
    const s = Math.sign(x - LOOP.x), b = k >> 2, n = Math.sign(y - centre(1, b)), pied = new THREE.Vector3(x, 0.1, -y), f = (deg: number) => (n > 0 ? deg : 360 - deg) * Math.PI / 180;
    // du côté où passe la piste à cet angle : la béquille s'attache sur son bord extérieur
    const m = flanc(b, f(90), s), h = flanc(b, f(140), s);
    parts.push([tube(pied, m, 0.13), ACIER], [tube(m, h, 0.1), ACIER], [tube(pied, flanc(b, f(48), s), 0.08), ACIER], [cyl(0.34, 0.4, 0.2, 10, x, 0.1, -y), 0x8d8a82]);
  });
  // panneaux ronds bleus : vitesse minimale à l'entrée, face aux arrivants
  const kmh = String(Math.ceil(LOOP_V * 3.6));
  for (const [x, y, s] of LOOP_PANNEAUX) {
    const l: Part[] = [[cyl(0.045, 0.045, 2.3, 8, 0, 1.15, 0), 0x8f949b], [new THREE.CylinderGeometry(0.52, 0.52, 0.05, 24).rotateZ(Math.PI / 2).translate(0, 2.4, 0), BLANC], [new THREE.CylinderGeometry(0.47, 0.47, 0.06, 24).rotateZ(Math.PI / 2).translate(0, 2.4, 0), BLEU]];
    [...kmh].forEach((c, k) => l.push(...chiffre(c, (k - (kmh.length - 1) / 2) * 0.36, 2.23, -0.04)));
    // face (−x du panneau) tournée vers celui qui arrive en roulant dans le sens s
    const m = new THREE.Matrix4().makeRotationY(s * Math.PI / 2).setPosition(x, 0, -y);
    for (const [g, c] of l) parts.push([g.applyMatrix4(m), c]);
  }
  const g = mergeGeometries([colored(parts), q.geo()])!, m = d.add(g, vcFlat); m.name = 'looping'; m.receiveShadow = true; fenetrer(m);
  // T390 : dans la carte d'ombre seulement quand une de ses parties peut y jeter quelque chose (sa sphère, de 40 m, y entrait presque
  // toujours) : un repère tous les 4 m de piste, haut comme les boucles ou comme les panneaux (`t390.test.ts` : tous ses sommets y sont)
  porteur(m, Array.from({ length: 23 }, (_, i) => { const y = i * 4 - 44; return [LOOP.x, LOOP.y + y, Math.abs(Math.abs(y) - LOOP.e / 2) < 12 ? 18 : 4]; }));
}
