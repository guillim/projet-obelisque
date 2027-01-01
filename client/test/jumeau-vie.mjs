// T1372b : jumeau du tirage de `VIE_GLSL`. Le texte du nuanceur lui-même, de la coordonnée d'atlas au décor, tourné en JS : une constante changée là-bas change ici.
import { ATLAS, VIE_GLSL } from '../src/decor/vie-fenetres';

const vec = (...a) => { const v = a.flatMap(x => (typeof x === 'number' ? [x] : ['x', 'y', 'z', 'w'].filter(c => c in x).map(c => x[c]))); return Object.fromEntries(v.map((x, i) => ['xyzw'[i], x])); };
/** (coordonnée de texture, graine) → numéro de la fenêtre, place dans la croisée (-1 à 1 ; 0 à 1), décor. */
export const jumeau = glsl => {
  const a = glsl.indexOf('float vieU ='), b = glsl.indexOf('// bords, plis'); if (a < 0 || b < a) throw new Error('bloc du décor introuvable');
  const js = glsl.slice(a, b).replace(/\b(?:float|uint|vec[234]) (vie\w+ =)/g, 'let $1').replace(/(vie\w+) \*= (\d+)u;/g, '$1 = Math.imul( $1, $2 ) >>> 0;').replace(/(vie\w+) \^= \1 >> (\d+)u;/g, '$1 = ( $1 ^ ( $1 >>> $2 ) ) >>> 0;')
    .replace(/>> (\d+)u/g, '>>> $1').replace(/\b(\d+)u\b/g, '$1');
  const f = new Function('vMapUv', 'vFenB', 'vec2', 'vec3', 'vec4', 'floor', 'fract', 'abs', 'uint', 'float', `${js}\nreturn { no: vieNo, h: vieH, g: vieG, x: vieX, y: vieY, etage: vieR, pans: vieO, store: vieS, lames: vieL, bas: vieBr, c: vieC };`);
  const lampe = Number(glsl.match(/if \( vieH\.x > [\d.]+ && vieG > ([\d.]+) \)/)[1]);
  return (u, v, graine) => { const d = f({ x: u, y: v }, { x: graine }, vec, vec, vec, Math.floor, x => x - Math.floor(x), Math.abs, x => Math.trunc(x) >>> 0, Number);
    const genre = d.lames ? 'lames' : d.store < 1.5 ? 'store' : d.bas > 0 ? 'voilage' : d.pans > 1.5 ? 'avant' : d.h.x > 0.5 ? 'rideaux' : 'voilage';
    return { ...d, genre, lampe: genre !== 'avant' && d.g > lampe }; };
};
/** Les croisées des murs semés d'un paquet, une par endroit du monde : { p, garde (bas vu dans la bande d'un garde-corps), d : décor }. `conflits` : deux passages en désaccord ; `bas` : les mêmes, lues en bas de croisée. `mixtes` : triangles à fenêtre dont les trois sommets n'ont pas la même graine. */
export function croisees(p, lieux, DESSINS, glsl = VIE_GLSL) {
  const tirer = jumeau(glsl), A = ATLAS, l = [], conflits = [], vues = new Map();
  const rangs = [...Array(A.etages).keys()].map(k => [A.rdc + k * A.etage + 1.4, DESSINS]).concat([[A.lucarnes[0] + 1.2, [[0, 6, 23 / 6]]], [A.balcon + 0.6, DESSINS]]), bas = [], mixtes = [];
  // le bas des croisées : une pièce basse posée devant la vitre n'atteint pas le rang du dessus
  for (let k = 0; k < A.etages; k++) rangs.push([A.rdc + k * A.etage + 0.7, DESSINS, true]);
  for (const m of p.mailles) if (lieux.test(m.nom)) for (let t = 0; t < m.idx.length; t += 3) {
    const I = [0, 1, 2].map(k => m.idx[t + k]), s = m.att.aFen.a[4 * I[0] + 2], u = I.map(i => m.att.uv.a[2 * i] * A.l), v = I.map(i => m.att.uv.a[2 * i + 1] * A.h);
    const det = (u[1] - u[0]) * (v[2] - v[0]) - (u[2] - u[0]) * (v[1] - v[0]); if (Math.abs(det) < 1e-6) continue;
    for (const [V, d, pied] of rangs) if (V > Math.min(...v) && V < Math.max(...v)) for (const [x, n, b] of d) for (let T = Math.floor(Math.min(...u) / A.l); T <= Math.floor(Math.max(...u) / A.l); T++) for (let c = 0; c < n; c++) {
      const U = T * A.l + x + (c + 0.5) * b, q = ((U - u[0]) * (v[2] - v[0]) - (u[2] - u[0]) * (V - v[0])) / det, r = ((u[1] - u[0]) * (V - v[0]) - (U - u[0]) * (v[1] - v[0])) / det; if (q < -1e-4 || r < -1e-4 || q + r > 1.0001) continue;
      const P = [0, 1, 2].map(k => { const f = i => m.att.position.a[3 * i + k]; return f(I[0]) + q * (f(I[1]) - f(I[0])) + r * (f(I[2]) - f(I[0])); }), garde = V > A.balcon;
      const w = { p: P, garde, graine: s, d: s ? tirer(U / A.l, V / A.h, s) : null }, h = `${garde} ${P.map(Math.round)}`;
      if (I.some(i => m.att.aFen.a[4 * i + 2] !== s)) mixtes.push(`${m.nom} ${t / 3}`);
      if (pied) { bas.push(w); continue; }
      let o; for (let k = 0; k < 27 && !o; k++) o = vues.get(`${garde} ${P.map((x, j) => Math.round(x) + Math.floor(k / 3 ** j) % 3 - 1)}`)?.find(f => Math.hypot(...f.p.map((x, j) => x - P[j])) < 0.3);
      if (!o) { (vues.get(h) ?? vues.set(h, []).get(h)).push(w); l.push(w); } else if (o.graine !== s || o.d?.no !== w.d?.no) conflits.push([o, w]);
    }
  }
  return { l, conflits, bas, mixtes };
}
