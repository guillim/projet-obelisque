// Petit tas de solides du train et des montures (la foire a le sien, foire-moule.ts) : un seul tas de triangles à couleurs de sommets par maillage (aucune texture). Repère du rendu : (x, h, −y).
import * as THREE from 'three';

export type V = readonly [number, number, number];
const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a: V, b: V, k = 1): V => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const croix = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: V): V => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
/** Du repère du jeu à celui du rendu. */
export const R = (x: number, y: number, z: number): V => [x, z, -y];

export class Tas {
  p: number[] = []; c: number[] = []; n: number[] = []; private col = new THREE.Color();
  tri(a: V, b: V, c: V, hex: number): void {
    const n = unit(croix(sub(b, a), sub(c, a)));
    this.col.setHex(hex); for (const q of [a, b, c]) { this.p.push(q[0], q[1], q[2]); this.c.push(this.col.r, this.col.g, this.col.b); this.n.push(n[0], n[1], n[2]); }
  }
  /** Face dont la normale regarde du côté `vers`. */
  quad(a: V, b: V, c: V, d: V, hex: number, vers?: V): void {
    const n = croix(sub(b, a), sub(c, a)); if (vers && n[0] * vers[0] + n[1] * vers[1] + n[2] * vers[2] < 0) { this.tri(a, c, b, hex); this.tri(a, d, c, hex); } else { this.tri(a, b, c, hex); this.tri(a, c, d, hex); }
  }
  /** Boîte de centre c et de demi-axes u, v, w. */
  boite(c: V, u: V, v: V, w: V, hex: number, dessous = true): void {
    const P = (i: number, j: number, k: number): V => add(add(add(c, u, i), v, j), w, k);
    for (const s of [-1, 1]) {
      this.quad(P(s, -1, -1), P(s, 1, -1), P(s, 1, 1), P(s, -1, 1), hex, add([0, 0, 0], u, s));
      if (s > 0 || dessous) this.quad(P(-1, s, -1), P(1, s, -1), P(1, s, 1), P(-1, s, 1), hex, add([0, 0, 0], v, s));
      this.quad(P(-1, -1, s), P(1, -1, s), P(1, 1, s), P(-1, 1, s), hex, add([0, 0, 0], w, s));
    }
  }
  /** Boîte droite : centre du jeu (x, y), de z0 à z1, côtés lx, ly. */
  bloc(x: number, y: number, z0: number, z1: number, lx: number, ly: number, hex: number): void { this.boite(R(x, y, (z0 + z1) / 2), [lx / 2, 0, 0], [0, (z1 - z0) / 2, 0], [0, 0, ly / 2], hex); }
  tube(a: V, b: V, r: number, hex: number, seg = 6, r2 = r): void {
    const f = unit(sub(b, a)), u = unit(croix(f, Math.abs(f[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), v = croix(f, u);
    const at = (o: V, k: number, q: number): V => { const t = k / seg * Math.PI * 2; return add(add(o, u, Math.cos(t) * q), v, Math.sin(t) * q); };
    for (let k = 0; k < seg; k++) this.quad(at(a, k, r), at(a, k + 1, r), at(b, k + 1, r2), at(b, k, r2), hex, add(add([0, 0, 0], u, Math.cos((k + 0.5) / seg * Math.PI * 2)), v, Math.sin((k + 0.5) / seg * Math.PI * 2)));
  }
  boule(c: V, rx: number, ry: number, rz: number, hex: number, m = 8, n = 6): void {
    const P = (i: number, j: number): V => { const a = i / m * Math.PI * 2, b = j / n * Math.PI; return [c[0] + rx * Math.sin(b) * Math.cos(a), c[1] + ry * Math.cos(b), c[2] + rz * Math.sin(b) * Math.sin(a)]; };
    for (let j = 0; j < n; j++) for (let i = 0; i < m; i++) { const a = P(i, j), b = P(i + 1, j), d = P(i + 1, j + 1), e = P(i, j + 1), o = sub(P(i + 0.5, j + 0.5), c);
      if (j === 0) this.quad(a, d, e, e, hex, o); else if (j === n - 1) this.quad(a, b, d, d, hex, o); else this.quad(a, b, d, e, hex, o); }
  }
  geo(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.computeBoundingBox(); g.computeBoundingSphere(); return g;
  }
}
