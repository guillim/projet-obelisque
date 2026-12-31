// T1250 : le sol des trottoirs d'une rue, repris de celui de la place (`decor/calepinage.ts`) : un cours de petits pavés gris en rangs droits
// derrière la bordure, le fil d'eau à son pied, et l'usure des dalles. Peint au montage du lieu dans des copies de ses trois feuilles de sol
// (`sol`, `sol-c`, `sol-m`), avant leur envoi : ni paquet refait, ni texture, ni appel, ni ligne de shader. Les bordures sont lues dans leurs
// maillages (`aK`) : une rue de plus est une ligne de `PAVEES`. Rien ne change de forme, ni hauteur, ni solide.
import * as THREE from 'three';
import type { PaquetZone } from './paquet';

/** Par lieu, la partie traitée : deux coins opposés [x, y, x, y], en mètres du jeu, d'abord celui des plus petits u et v ; ses côtés suivent ceux de la feuille de sol, donc la rue. */
export const PAVEES: Record<string, readonly [number, number, number, number]> = { haussmann: [43, 1049.8, 183, 1051.2] };
/** Le cours de pavés, en mètres derrière l'arête (le dessus de la bordure couvre les 22 premiers centimètres), et la fin de son joint contre les dalles. */
const DEBUT = 0.1, FIN = 1.35, JOINT = 1.75;

/** Au-delà de cette distance (m) d'une bordure, on ne la mesure plus. */
const LOIN = 2.5;
const { abs, max, min, sin } = Math, borner = (v: number): number => min(1, max(0, v));
/** Tirage entre 0 et 1 d'une case, en entiers : le même sur tous les téléphones. */
const tirer = (a: number, b: number): number => (Math.imul(a * 7919 ^ b * 104729, 668265263) >>> 22) / 1023;
/** Peint les trottoirs du lieu, en une étape du chantier. Le masque du paquet n'est pas touché : le mobilier y lit où poser ses grilles d'arbres. */
export function paver(p: PaquetZone): void {
  const boite = PAVEES[p.nom], plan = p.mailles.find(m => m.nom === p.nom + '-sol');
  // un décor ne ferme jamais une rue : sans ses trois feuilles ou sans son sol (paquets réduits des essais), le lieu s'ouvre tel quel
  if (!boite || !plan?.idx.length || ['sol', 'sol-c', 'sol-m'].some(n => !p.tex.find(t => t.nom === n)?.data?.length)) return;
  // trois feuilles copiées : clarté et ombre, chrominance, matières ; les deux dernières ont deux fois moins de texels de côté
  const T = ['sol', 'sol-c', 'sol-m'].map(n => p.tex.find(t => t.nom === n)!), avant = T[2].data, [Y, C, M] = T.map(t => t.data = t.data.slice()), { l: W, h: H } = T[0];
  const V = (x: number, y: number) => new THREE.Vector2(x, y).applyMatrix3(F), F = new THREE.Matrix3(), D = new Float32Array(W * H).fill(-LOIN), droit: number[] = [];
  // `F` : du mètre au texel, sur la plus grande face à plat du sol ; `pas` : le côté d'un texel
  let mieux = 0;
  const { att, idx } = plan, P = att.position.a, U = att.uv.a;
  for (let k = 0; k < idx.length; k += 3) {
    const t = [...idx.subarray(k, k + 3)], m = new THREE.Matrix3().fromArray(t.flatMap(i => [P[i * 3], -P[i * 3 + 2], 1])), d = abs(m.determinant());
    if (d > mieux) { mieux = d; F.fromArray(t.flatMap(i => [U[i * 2] * W, U[i * 2 + 1] * H, 1])).multiply(m.invert()); }
  }
  const pas = abs(F.determinant()) ** -0.5, A = V(boite[0], boite[1]), B = V(boite[2], boite[3]);
  // distance à la bordure la plus proche, positive sur la chaussée ; `droit` : elle suit un axe de la feuille
  for (const { att, idx } of p.mailles) if (att.aK) for (let k = 0; k < idx.length; k += 3) {
    const P = att.position.a, N = att.normal.a, de = (i: number, r: number) => V(P[i * 3] - N[i * 3] * r, N[i * 3 + 2] * r - P[i * 3 + 2]), [i, j] = [...idx.subarray(k, k + 3)].filter(i => att.aK.a[i * 2 + 1] < 0.5);
    // une face qui n'a pas ses deux pieds ici n'a pas de `j` : tout ce qui suit est NaN et n'écrit rien
    // `q` : 1,6 m derrière la bordure, où un refuge étroit n'a pas de trottoir ; les faces de moins de 3 texels (1,3 m) sont surtout ses bouts, qui en auraient un
    const a = de(i, 0), e = de(j, 0).sub(a), q = de(i, 1.6).sub(a), L = e.dot(e), r = L ** 0.5 + 6;
    if (L > 9 && avant[((a.y + e.y / 2 + q.y >> 1) * W / 2 + (a.x + e.x / 2 + q.x >> 1)) * 4 + 1] > 190) for (let v = max(a.y - r, A.y) & -2; v < min(a.y + r, B.y); v++) for (let u = max(a.x - r, A.x) & -2; u < min(a.x + r, B.x); u++) {
      const x = u + 0.5 - a.x, y = v + 0.5 - a.y, s = borner((x * e.x + y * e.y) / L), d = Math.hypot(x - s * e.x, y - s * e.y) * pas, o = v * W + u;
      if (d < abs(D[o])) { D[o] = x * q.x + y * q.y < 0 ? d : -d; droit[o] = +(abs(e.x * e.y) < 0.1 * L); }
    }
  }
  // la part d'un texel au-delà de `s` : les bords tombent entre les texels
  const part = (d: number, s: number) => borner((d - s) / pas + 0.5);
  for (let j = A.y & -2; j < B.y; j += 2) for (let i = A.x & -2; i < B.x; i += 2) {
    let paves = 0, route = 0; const c = j * W / 2 + i, m = c * 2, x = i / 5, y = j / 5;
    // nappes de quelques mètres, sans bord ni répétition visible : deux ondes, chacune tordue par l'autre axe
    const large = 0.5 + sin(x + 2 * sin(y)) * sin(y + 2 * sin(x / 2)) / 2;
    for (let n = 0; n < 4; n++) {
      const u = i + (n & 1), v = j + (n >> 1), k = v * W + u, d = D[k]; let f = 0;
      // le fil d'eau : crasse au pied de la bordure, poussière au-delà
      if (d > 0) { const o = part(d, 0.3); f = (o - part(d, 0.8)) * large / 4 - (1 - o) * (0.5 - large / 4); route++; }
      else if (d > -LOIN || avant[m + 1] > 190) {
        // les pavés, leur joint, puis les dalles : nappes, et un gris par petit groupe, quelques-uns nettement plus sombres
        const loin = part(-d, JOINT), bout = part(-d, FIN), o = part(-d, DEBUT) - bout, g = tirer(u / 7.2 | 0, v / 6.7 | 0);
        f = o * (tirer(u, v) / 8 - 0.22) + (loin - bout) / 9 + loin * (large / 5 - g ** 3 / 7 - 0.05); paves += o;
      }
      Y[k * 2] = min(255, Y[k * 2] * (1 + f));
    }
    const t = droit[j * W + i], o = t ? 0 : paves;
    for (const k of [c, c + 1]) C[k] += (128 - C[k]) * paves / 8;
    // le masque en parts de surface (`paves` et `route` vont de 0 à 4) : la bordure y passe entre les texels. Pavés à 60 % de leur contraste (38 sur 63, 153
    // sur 255 ; à plein, ils bougeaient trop à l'image) : rangs droits calculés, ou éventails là où la bordure tourne (les rangs, calés sur la feuille,
    // y passeraient de travers) ; plus loin, l'enrobé comble des joints
    if (paves || route) { M.set([38 * o, 63 * (4 - route - o), 63 * route + 25 * o], m); if (paves) M[m + 3] = 153 * t * borner(paves / 2.6); }
    else if (M[m + 1]) M[m + 2] = 190 * borner(large * 2 - 0.8);
  }
}
