// Petit atelier de formes des acteurs (T1434) : profils extrudés à arêtes adoucies, pièces tournées, tubes ; tout finit dans un seul maillage
// (teinte, matière et numéro de pièce par sommet). `fin` faux : arêtes vives et moins de côtés, pour les versions éloignées.
import * as THREE from 'three';

/** Matière : rugosité, métal, plis, taches (0 à 1). */
export interface Fini { rug: number; metal: number; plis?: number; taches?: number }
export type V3 = readonly [number, number, number];
const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();

const etendue = (l: readonly (readonly number[])[], k: number): number => { let a = Infinity, b = -Infinity; for (const p of l) { a = Math.min(a, p[k]); b = Math.max(b, p[k]); } return b - a; };
export class Mailleur {
  p: number[] = []; n: number[] = []; u: number[] = []; c: number[] = []; m: number[] = []; b: number[] = []; i: number[] = [];
  private r = 128; private v = 128; private bl = 128; private f: Fini = { rug: 0.6, metal: 0 }; private sombre = 1; private numero = 0;
  /** Répétitions de la texture par mètre. */
  grain = 3;
  /** Étirement du grain le long de z (fil du bois). */
  fil = 1;
  private M = new THREE.Matrix4(); private MN = new THREE.Matrix3(); private pile: THREE.Matrix4[] = [];
  /** Corps éloigné : moins de côtés, aucun chanfrein. */
  leger = false;
  /** Pièces plus courtes que ce seuil (m) laissées de côté : armes au sol. */
  seuil = 0;
  /** Matières dures : le chanfrein porte l'usure (T1462) au lieu d'une teinte éclaircie. */
  dur = false;
  constructor(public fin = true) {}
  /** Teinte `#rrggbb` et matière des formes qui suivent. */
  encre(hex: string, f: Fini, ao = 1): this { const k = parseInt(hex.slice(1), 16); this.r = k >> 16; this.v = k >> 8 & 255; this.bl = k & 255; this.f = f; this.sombre = ao; this.fil = 1; return this; }
  get sommets(): number { return this.p.length / 3; }
  /** Position du sommet `k`. */
  lire(k: number, out: THREE.Vector3): THREE.Vector3 { return out.set(this.p[k * 3], this.p[k * 3 + 1], this.p[k * 3 + 2]); }
  ao(k: number): this { this.sombre = k; return this; }
  piece(k: number): this { this.numero = k; return this; }
  /** Repère des formes dessinées par `f` : déplacement puis angles (rad, ordre YXZ). */
  dans(p: V3, r: V3, f: () => void, e: number | V3 = 1): this {
    const s = typeof e === 'number' ? new THREE.Vector3(e, e, e) : new THREE.Vector3(...e);
    return this.repere(new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(r[0], r[1], r[2], 'YXZ')), s), f);
  }
  repere(m: THREE.Matrix4, f: () => void): this {
    this.pile.push(this.M.clone()); this.M.multiply(m); this.MN.getNormalMatrix(this.M); f(); this.M.copy(this.pile.pop()!); this.MN.getNormalMatrix(this.M); return this;
  }
  som(x: number, y: number, z: number, nx: number, ny: number, nz: number, u?: number, v?: number, ao = 1): number {
    const ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz);
    if (u === undefined) { u = ax >= ay && ax >= az ? z : ay >= az ? z : x; v = ax >= ay && ax >= az ? y : ay >= az ? x : y; if (ax >= ay && ax >= az || ay >= az) u *= this.fil; }
    A.set(x, y, z).applyMatrix4(this.M); B.set(nx, ny, nz).applyMatrix3(this.MN).normalize();
    this.p.push(A.x, A.y, A.z); this.n.push(B.x, B.y, B.z); this.u.push(u * this.grain + this.numero * 0.37, v! * this.grain);
    this.c.push(this.r, this.v, this.bl, Math.round(255 * Math.min(1, this.sombre * ao))); this.m.push(this.f.rug * 255, this.f.metal * 255, (this.f.plis ?? 0) * 255, (this.f.taches ?? 0) * 255); this.b.push(this.numero);
    return this.p.length / 3 - 1;
  }
  tri(a: number, b: number, c: number): void { if (this.M.determinant() < 0) this.i.push(a, c, b); else this.i.push(a, b, c); }
  quad(a: number, b: number, c: number, d: number): void { this.tri(a, b, c); this.tri(a, c, d); }

  /** Profil dans le plan (z, y), sens direct vu de +x ou non, extrudé de x0 à x1, chants adoucis de `b`, angles coupés de `coin`. */
  profil(pts: readonly (readonly [number, number])[], x0: number, x1: number, b = 0, coin = 0): this {
    if (this.seuil && Math.max(x1 - x0, etendue(pts, 0), etendue(pts, 1)) < this.seuil) return this;
    let q = pts.map(a => [a[0], a[1]] as [number, number]);
    if (!this.fin) { b = 0; if (q.length < 9) coin = 0; }
    if (coin > 0) q = q.flatMap((a, k) => { const pr = q[(k + q.length - 1) % q.length], su = q[(k + 1) % q.length], cut = (o: [number, number]) => { const l = Math.hypot(o[0] - a[0], o[1] - a[1]), t = Math.min(0.45, coin / (l || 1)); return [a[0] + (o[0] - a[0]) * t, a[1] + (o[1] - a[1]) * t] as [number, number]; }; return [cut(pr), cut(su)]; });
    let aire = 0; for (let k = 0; k < q.length; k++) { const a = q[k], c = q[(k + 1) % q.length]; aire += a[0] * c[1] - c[0] * a[1]; }
    // (z, y) direct : normale du côté −x ; on range pour que la face +x soit indirecte
    if (aire > 0) q.reverse();
    const N = q.length, nor = q.map((a, k) => { const c = q[(k + 1) % N], dz = c[0] - a[0], dy = c[1] - a[1], l = Math.hypot(dz, dy) || 1; return [-dy / l, dz / l] as [number, number]; });
    const rentre = q.map((a, k) => { const u = nor[(k + N - 1) % N], w = nor[k], s = 1 + u[0] * w[0] + u[1] * w[1], e = Math.min(b / Math.max(0.35, s), b * 1.6); return [a[0] - (u[0] + w[0]) * e, a[1] - (u[1] + w[1]) * e] as [number, number]; });
    const faces = THREE.ShapeUtils.triangulateShape(rentre.map(a => new THREE.Vector2(a[0], a[1])), []);
    for (const [x, s] of [[x1, 1], [x0, -1]] as const) {
      const d = rentre.map(a => this.som(x, a[1], a[0], s, 0, 0));
      for (const t of faces) { const [a, e, f] = t, z = (rentre[e][0] - rentre[a][0]) * (rentre[f][1] - rentre[a][1]) - (rentre[f][0] - rentre[a][0]) * (rentre[e][1] - rentre[a][1]); if ((z < 0) === (s > 0)) this.tri(d[a], d[e], d[f]); else this.tri(d[a], d[f], d[e]); }
    }
    const xa = x0 + b, xb = x1 - b;
    for (let k = 0; k < N; k++) {
      const a = q[k], c = q[(k + 1) % N], [nz, ny] = nor[k], ra = rentre[k], rc = rentre[(k + 1) % N];
      const pv = nor[(k + N - 1) % N], sv = nor[(k + 1) % N], dou = (o: [number, number]) => o[0] * nz + o[1] * ny > 0.72 ? [nz + o[0], ny + o[1]] : [nz, ny], na = dou(pv), nc = dou(sv);
      const s0 = this.som(xa, a[1], a[0], 0, na[1], na[0]), s1 = this.som(xb, a[1], a[0], 0, na[1], na[0]), s2 = this.som(xb, c[1], c[0], 0, nc[1], nc[0]), s3 = this.som(xa, c[1], c[0], 0, nc[1], nc[0]);
      this.quad(s0, s3, s2, s1);
      if (b > 0) {
        // arête usée : le chanfrein s'éclaircit vers son bord
        const o: [number, number, number] = [this.r, this.v, this.bl], f0 = this.f, us = (c: number) => Math.min(255, c * 1.32 + 16); if (this.dur) this.f = { ...f0, plis: 1 }; else { this.r = us(o[0]); this.v = us(o[1]); this.bl = us(o[2]); }
        const g0 = this.som(x1, ra[1], ra[0], 0.96, na[1] * 0.28, na[0] * 0.28), g1 = this.som(x1, rc[1], rc[0], 0.96, nc[1] * 0.28, nc[0] * 0.28); this.quad(s1, s2, g1, g0);
        const h0 = this.som(x0, ra[1], ra[0], -0.96, na[1] * 0.28, na[0] * 0.28), h1 = this.som(x0, rc[1], rc[0], -0.96, nc[1] * 0.28, nc[0] * 0.28); this.quad(s3, s0, h0, h1); [this.r, this.v, this.bl] = o; this.f = f0;
      }
    }
    return this;
  }
  /** Pavé centré (x, y, z), tailles (x, y, z), chants adoucis. */
  pave(x: number, y: number, z: number, sx: number, sy: number, sz: number, b = Math.min(sx, sy, sz) * 0.14, coin = b): this {
    if (this.leger) b = coin = 0; const a = sz / 2, h = sy / 2; return this.profil([[z - a, y - h], [z + a, y - h], [z + a, y + h], [z - a, y + h]], x - sx / 2, x + sx / 2, b, coin);
  }
  /** Pièce tournée autour de l'axe z passant par (x, y) : points (z, rayon) ; un angle vif reste vif. */
  tour(pts: readonly (readonly [number, number])[], cotes = 16, x = 0, y = 0, plat = 1): this {
    if (this.seuil && Math.max(etendue(pts, 0), etendue(pts, 1)) < this.seuil) return this;
    if (this.leger) cotes = Math.max(6, Math.round(cotes * 0.55));
    const N = this.fin ? cotes : Math.max(5, Math.round(cotes * 0.42)), nr = pts.slice(1).map((c, k) => { const a = pts[k], dz = c[0] - a[0], dr = c[1] - a[1], l = Math.hypot(dz, dr) || 1; return [-dr / l, dz / l]; });
    for (let k = 0; k < nr.length; k++) {
      const a = pts[k], c = pts[k + 1], sg = 1; let na = nr[k], nc = nr[k];
      if (k && nr[k - 1][0] * nr[k][0] + nr[k - 1][1] * nr[k][1] > 0.8) na = [nr[k][0] + nr[k - 1][0], nr[k][1] + nr[k - 1][1]];
      if (k + 1 < nr.length && nr[k + 1][0] * nr[k][0] + nr[k + 1][1] * nr[k][1] > 0.8) nc = [nr[k][0] + nr[k + 1][0], nr[k][1] + nr[k + 1][1]];
      let p0 = -1, p1 = -1;
      for (let j = 0; j <= N; j++) {
        const t = j / N * Math.PI * 2, co = Math.cos(t), si = Math.sin(t), u = j / N * 0.12;
        const q0 = this.som(x + co * a[1], y + si * a[1] * plat, a[0], co * na[1], si * na[1] / plat, na[0], a[0] * this.fil, u), q1 = this.som(x + co * c[1], y + si * c[1] * plat, c[0], co * nc[1], si * nc[1] / plat, nc[0], c[0] * this.fil, u);
        // z croissant, rayon vers l'extérieur
        if (j) { if (a[1] > 1e-6) this.tri(p0, q0, sg ? q1 : p1); if (c[1] > 1e-6) this.tri(p0, q1, p1); }
        p0 = q0; p1 = q1;
      }
    }
    return this;
  }
  /** Tube le long d'une ligne, rayon par point (r, ou [large, haut] avec `cote` pour axe large), bouts arrondis. */
  tube(pts: readonly V3[], ray: readonly (number | readonly [number, number])[], cotes = 8, cote: V3 = [1, 0, 0], bouts = true): this {
    if (this.seuil && Math.max(etendue(pts, 0), etendue(pts, 1), etendue(pts, 2)) < this.seuil) return this;
    if (this.leger) cotes = Math.max(4, Math.round(cotes * 0.6));
    const N = this.fin ? cotes : Math.max(4, Math.round(cotes * 0.6)), K = pts.length; let prec: number[] = [], long = 0;
    const P = pts.map(a => new THREE.Vector3(...a)), t = new THREE.Vector3(), U = new THREE.Vector3(...cote), W = new THREE.Vector3(), anneaux: { c: THREE.Vector3; t: THREE.Vector3; r: [number, number]; n: number }[] = [];
    for (let k = 0; k < K; k++) {
      t.copy(P[Math.min(K - 1, k + 1)]).sub(P[Math.max(0, k - 1)]).normalize(); const r0 = ray[k], r: [number, number] = typeof r0 === 'number' ? [r0, r0] : [r0[0], r0[1]];
      if (bouts && k === 0) { const m = Math.min(...r); anneaux.push({ c: P[0].clone().addScaledVector(t, -m * 0.7), t: t.clone(), r: [r[0] * 0.5, r[1] * 0.5], n: -0.8 }); }
      anneaux.push({ c: P[k].clone(), t: t.clone(), r, n: 0 });
      if (bouts && k === K - 1) { const m = Math.min(...r); anneaux.push({ c: P[k].clone().addScaledVector(t, m * 0.7), t: t.clone(), r: [r[0] * 0.5, r[1] * 0.5], n: 0.8 }); }
    }
    anneaux.forEach((a, k) => {
      U.addScaledVector(a.t, -U.dot(a.t)).normalize(); W.crossVectors(a.t, U); if (k) long += a.c.distanceTo(anneaux[k - 1].c);
      const cour: number[] = [], na = Math.sqrt(1 - a.n * a.n);
      for (let j = 0; j <= N; j++) {
        const q = j / N * Math.PI * 2, co = Math.cos(q), si = Math.sin(q); C.copy(a.c).addScaledVector(U, co * a.r[0]).addScaledVector(W, si * a.r[1]);
        const nx = U.x * co / a.r[0] + W.x * si / a.r[1], ny = U.y * co / a.r[0] + W.y * si / a.r[1], nz = U.z * co / a.r[0] + W.z * si / a.r[1], l = Math.hypot(nx, ny, nz) || 1;
        cour.push(this.som(C.x, C.y, C.z, nx / l * na + a.t.x * a.n, ny / l * na + a.t.y * a.n, nz / l * na + a.t.z * a.n, long, j / N * Math.PI * (a.r[0] + a.r[1])));
      }
      if (prec.length) for (let j = 0; j < N; j++) this.quad(prec[j], prec[j + 1], cour[j + 1], cour[j]);
      if (k === 0 && bouts) for (let j = 1; j < N - 1; j++) this.tri(cour[0], cour[j + 1], cour[j]);
      if (k === anneaux.length - 1 && bouts) for (let j = 1; j < N - 1; j++) this.tri(cour[0], cour[j], cour[j + 1]);
      prec = cour;
    });
    return this;
  }
  private dent(x: number, y: number, z: number, h: number): void {
    const f = this.f, a = 0.0027, c = 0.0021, t = y + 0.0045, b = h - 0.0016, P = (px: number, py: number, pz: number, n: V3) => this.som(px, py, pz, n[0], n[1], n[2]), q = (w: readonly [V3, V3, V3, V3], n: V3) => this.quad(P(...w[0], n), P(...w[1], n), P(...w[2], n), P(...w[3], n));
    q([[x - b, t, z + c], [x + b, t, z + c], [x + b, t, z - c], [x - b, t, z - c]], [0, 1, 0]); q([[x - h, y, z + a], [x + h, y, z + a], [x + b, t, z + c], [x - b, t, z + c]], [0, 0.15, 1]); q([[x + h, y, z - a], [x - h, y, z - a], [x - b, t, z - c], [x + b, t, z - c]], [0, 0.15, -1]);
    if (this.dur) this.f = { ...f, plis: 1 }; q([[x + h, y, z + a], [x + h, y, z - a], [x + b, t, z - c], [x + b, t, z + c]], [0.9, 0.4, 0]); q([[x - h, y, z - a], [x - h, y, z + a], [x - b, t, z + c], [x - b, t, z - c]], [-0.9, 0.4, 0]); this.f = f;
  }
  /** Rail cranté sur une face du dessus, de z0 à z1 (z0 < z1), largeur l, hauteur y. */
  rail(z0: number, z1: number, y: number, l = 0.021, x = 0): this {
    this.pave(x, y - 0.0022, (z0 + z1) / 2, l * 0.78, 0.0045, z1 - z0, 0.0006);
    if (!this.fin) return this.pave(x, y + 0.002, (z0 + z1) / 2, l, 0.005, z1 - z0);
    // une dent : dessus, flancs et joues biseautées, sans dessous (10 triangles)
    for (let z = z0 + 0.004; z < z1 - 0.002; z += 0.01) this.dent(x, y, z, l / 2);
    return this;
  }
  /** Axe, rivet ou vis, tête sur les deux flancs. */
  axe(z: number, y: number, r: number, x: number): this {
    if (!this.fin) return this;
    for (const s of [1, -1]) this.dans([x * s, y, z], [0, Math.PI / 2 * s, 0], () => this.tour([[-0.001, r], [0.0006, r], [0.0011, r * 0.72], [0.0003, r * 0.6], [0.0003, 0]], 10));
    return this;
  }
  get triangles(): number { return this.i.length / 3; }
  geometrie(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry(), nb = this.p.length / 3, n8 = new Int8Array(nb * 4); for (let k = 0; k < nb; k++) for (let q = 0; q < 3; q++) n8[k * 4 + q] = Math.round(this.n[k * 3 + q] * 127);
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.p), 3)); g.setAttribute('normal', new THREE.BufferAttribute(n8, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(this.u), 2));
    g.setAttribute('aTeinte', new THREE.BufferAttribute(new Uint8Array(this.c), 4, true)); g.setAttribute('aMat', new THREE.BufferAttribute(new Uint8Array(this.m), 4, true)); g.setAttribute('aPiece', new THREE.BufferAttribute(new Uint8Array(this.b), 1));
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(this.i), 1)); return g;
  }
}
