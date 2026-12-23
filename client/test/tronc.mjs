// Tronc mesuré de chaque modèle, commun à `etreinte.mjs` et `t5.mjs` (T76) : une seule géométrie pour les deux contrôles. Deux sections
// elliptiques (taille, omoplates) lues du maillage au repos (people.gabarit), portées par les os posés. Vérifié contre les triangles
// habillés (PROGRESS, T76).

/** À lancer dans la page. `window.__tronc(Y, v)` : distance (m, négative dedans) d'un point `v` (repère du corps de Y) à la surface du tronc
 *  de Y = { G : gabarit.g, R : repos par os, pos : positions posées des os à plat }, sa place devant (+) ou derrière (−) l'axe, sa hauteur
 *  de repos ; null hors du tronc. `window.__dessous(e, a, b)` : le bras `e` (0 gauche, 1 droit) de `a` passe-t-il sous celui de `b` ? Règle
 *  de la pose, d'après les épaules au repos : à 7 cm près, bras droit dessous ; au-delà, le plus petit passe les deux dessous. */
export function installer() {
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const len = a => Math.hypot(a[0], a[1], a[2]), nrm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const lerp = (a, b, t) => a + (b - a) * t;
  window.__dessous = (e, a, b) => { const d = (a.R[7][1] + a.R[11][1] - b.R[7][1] - b.R[11][1]) / 2; return d < -0.07 || (d <= 0.07 && e === 1); };
  window.__tronc = (Y, v) => {
    const os = b => [Y.pos[b * 3], Y.pos[b * 3 + 1], Y.pos[b * 3 + 2]], [h0, xc0, a0, w0, h1, xc1, a1, w1, yT] = Y.G; let best = null;
    for (let k = 0; k < 4; k++) { const A = os(k), Bv = os(k + 1), ab = sub(Bv, A), t = Math.max(0, Math.min(1, dot(sub(v, A), ab) / dot(ab, ab))), c = add(A, ab, t), d = len(sub(v, c)); if (!best || d < best.d) best = { d, k, t, c, u: nrm(ab) }; }
    const { k, t, c, u } = best, h = lerp(Y.R[k][1], Y.R[k + 1][1], t), along = dot(sub(v, c), u);
    if (h + along < h0 - 0.06 || h + along > yT) return null;
    let z = sub(os(7), os(11)); if (Y.R[7][2] < Y.R[11][2]) z = sub([0, 0, 0], z); z = nrm(add(z, u, -dot(z, u))); const f = cross(u, z);
    const X = dot(sub(v, c), f) + lerp(Y.R[k][0], Y.R[k + 1][0], t), Z = dot(sub(v, c), z), s = Math.max(0, Math.min(1.2, (h + along - h0) / (h1 - h0)));
    const xc = lerp(xc0, xc1, s), a = lerp(a0, a1, s), wd = lerp(w0, w1, s), e = Math.sqrt(((X - xc) / a) ** 2 + (Z / wd) ** 2), r = Math.hypot(X - xc, Z);
    return { d: e > 1e-6 ? r * (1 - 1 / e) : -Math.min(a, wd), x: X - xc, h: h + along };
  };
}
