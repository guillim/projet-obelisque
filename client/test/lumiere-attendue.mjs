// Ce que la matière éclairée du jeu donnerait dans une salle, calculé à part de `zones/pres-lumiere.ts` (t767, t743) : formules fermées, aucune
// fonction du jeu. Sous un ciel uni, l'éclairement ne demande pas d'intégrale ; la part renvoyée par une matière mate est sommée directement sur les
// directions de la lumière, là où le jeu tire des facettes.
/** Ce qu'une façade blanche de normale `n` reçoit, par canal : hémisphère (pondéré par la hauteur), ciel des reflets uni `reflets`, soleil. */
export const recu = (n, L, reflets) => [0, 1, 2].map(c => {
  const haut = (1 + n[1]) / 2, face = Math.max(0, n[0] * L.vers[0] + n[1] * L.vers[1] + n[2] * L.vers[2]);
  return (L.ciel[c] * haut + L.sol[c] * (1 - haut) + L.soleil[c] * face) / Math.PI + L.env * reflets[c];
});
/** La clarté d'un sommet mat vu dans la direction `vue` : ce qu'il reçoit du ciel et du sol perd tout ce que la matière renvoie (`part`) ; le soleil direct ne perd que la part de Fresnel au demi-angle
 *  entre la vue et le soleil (F0 0,04), comme la matière physique de Three.js (B1712). */
export function clarte(n, L, reflets, part, vue) {
  const h = [0, 1, 2].map(k => vue[k] + L.vers[k]), vh = Math.max(0, vue.reduce((s, v, k) => s + v * h[k], 0) / (Math.hypot(...h) || 1)), fresnel = 0.04 + 0.96 * (1 - vh) ** 5;
  const ombre = recu(n, { ...L, soleil: [0, 0, 0] }, reflets);
  return recu(n, L, reflets).map((e, c) => ombre[c] * (1 - part) + (e - ombre[c]) * (1 - fresnel));
}
/** Part de la lumière qu'une matière non métallique renvoie sans la diffuser, à la rugosité `r`, vue sous le cosinus `nv` : la loi de reflet
 *  physique (GGX, Smith, Schlick, F0 0,04) sommée sur toutes les directions d'où vient la lumière. Vue par l'envers (B1087), la matière compte
 *  comme rasante. Vue rasante d'un vernis, presque tout vient d'un pinceau autour du miroir (l = v, f = π) : 96 × 96 directions régulières le
 *  manquaient (0,30 au lieu de 0,41 à la rugosité 0,3). Les directions se resserrent donc sur lui, au cube, chacune comptée pour ce qu'elle couvre. */
export function renvoi(r, nv) {
  const v = Math.max(0.03, nv), cle = Math.round(r * 255) + ',' + Math.round(v * 1000); if (vus.has(cle)) return vus.get(cle);
  const a2 = r ** 4, vx = Math.sqrt(1 - v * v), N = 48, serre = [...Array(N)].map((_, i) => { const t = (i + 0.5) / N; return [1 - t ** 3, 3 * t * t / N]; }); let s = 0;
  for (const [l, pl] of serre.flatMap(([q, p]) => [[v * q, v * p], [1 - (1 - v) * q, (1 - v) * p]])) for (const [q, pf] of serre) {
    const f = Math.PI * q, lx = Math.sqrt(1 - l * l), vl = v * l + vx * lx * Math.cos(f), h = Math.sqrt(2 + 2 * vl), nh = (v + l) / h, vh = (1 + vl) / h;   // `h` : longueur de vue + lumière
    const D = a2 / (Math.PI * (nh * nh * (a2 - 1) + 1) ** 2), V = 0.5 / (l * Math.sqrt(a2 + (1 - a2) * v * v) + v * Math.sqrt(a2 + (1 - a2) * l * l)), F = 0.04 + 0.96 * (1 - vh) ** 5;
    s += D * V * F * l * pl * Math.PI * pf;
  }
  s *= 2; vus.set(cle, s); return s;
}
const vus = new Map();
/** Le texel (vert : rugosité, bleu : métal, sur 255) d'un masque `K` sous la coordonnée (u, v). */
export const texel = (K, u, v) => { const e = 4 * (Math.min(K.h - 1, Math.max(0, Math.floor(v * K.h))) * K.l + Math.min(K.l - 1, Math.max(0, Math.floor(u * K.l)))); return { rug: K.data[e + 1], met: K.data[e + 2] }; };
/** Compare chaque sommet mat de `b` retenu par `oui` à sa clarté attendue. Rend le nombre de sommets lus, le pire écart relatif du gain et les
 *  bornes du voile : ce que renvoie le sommet le plus terne et le plus luisant. `oeil` : trois mètres devant le pied `p`, à 1,7 m. */
export function comparer(b, K, p, L, reflets, oui, gain) {
  const P = b.att.position.a, N = b.att.normal.a, uv = b.att.uv.a, oeil = [p.x + 3 * p.nx, 1.7, -p.y - 3 * p.ny]; let lus = 0, pire = 0, bas = 1, haut = 0;
  for (let i = 0; i < P.length / 3; i++) {
    const { rug, met } = texel(K, uv[2 * i], uv[2 * i + 1]); if (met || !oui(i)) continue; lus++;
    const n = [N[3 * i], N[3 * i + 1], N[3 * i + 2]], d = [0, 1, 2].map(k => oeil[k] - P[3 * i + k]), vue = d.map(v => v / Math.hypot(...d)), nv = Math.max(0, vue.reduce((s, v, k) => s + v * n[k], 0)), part = renvoi(rug / 255, nv);
    bas = Math.min(bas, part); haut = Math.max(haut, part); clarte(n, L, reflets, part, vue).forEach((e, c) => { pire = Math.max(pire, Math.abs(gain(i, c) / e - 1)); });
  }
  return { lus, pire, voile: [0, 1, 2].map(c => [L.env * reflets[c] * bas, L.env * reflets[c] * haut]) };
}
