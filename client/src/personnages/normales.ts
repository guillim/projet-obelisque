// Normales d'un niveau allégé (T434). Un niveau lointain reprend des sommets du modèle entier et, jusque-là, leurs normales : celles d'un
// visage de 1 100 triangles. Le sommet gardé au coin de la bouche porte la normale du pli des lèvres ; dans le modèle entier elle
// n'éclaire que quelques millimètres, dans le niveau allégé un triangle qui va du nez au menton : une barbe brune sur deux femmes, des
// joues coupées en facettes. Chaque niveau reçoit donc les normales de sa propre surface, calculées une fois à l'arrivée du modèle :
// rien à télécharger, le nuanceur n'y change rien.

/** Deux sommets au même point n'ont qu'une normale s'ils avaient presque la même dans le modèle (couture de texture) ; sinon l'arête
 *  reste vive (ourlet, col, deux faces d'un tissu, lèvres). Cosinus de l'écart toléré. */
const MEME = 0.5;
/** Tiers bas de l'atlas : la tête. */
const TETE_V = 0.6667;

/** T432 : les triangles du corps proche, rangés pour que deux plages contiguës donnent ses deux dessins : corps, tête, puis corps du niveau
 *  suivant. La tête reste entière : allégée, un visage change de traits à 4 m (bouche tordue, nez épais), quelles que soient ses normales. */
export function teteEntiere(uv: Float32Array, plein: ArrayLike<number>, leger: ArrayLike<number>): { ix: number[]; suite: [number, number][] } {
  const part = (l: ArrayLike<number>, tete: boolean) => { const t: number[] = []; for (let k = 0; k < l.length; k += 3) if ([0, 1, 2].every(q => uv[l[k + q] * 2 + 1] > TETE_V) === tete) t.push(l[k], l[k + 1], l[k + 2]); return t; };
  const corps = part(plein, false), ix = [...corps, ...part(plein, true), ...part(leger, false)];
  return { ix, suite: [[0, plein.length], [corps.length, ix.length - corps.length]] };
}

/** Normales des sommets que cite `ix`, les autres gardent la leur. Moyenne des faces pesées par leur aire : au coin des lèvres et des
 *  narines, les éclats de triangle ne comptent pas (pesés par leur angle, ils y laissaient des points noirs). Sur la tête, une moyenne
 *  de plus avec les voisins : la peau n'a pas d'arête, et un visage de 100 à 200 triangles en montrait. */
export function normalesDuNiveau(pos: Float32Array, nrm: Float32Array, uv: Float32Array, ix: ArrayLike<number>): Float32Array {
  const n = ix.length, nt = n / 3, out = nrm.slice(), F = new Float32Array(n), aire = new Float32Array(nt); let sens = 0;
  for (let t = 0; t < nt; t++) {
    const j = t * 3, a = ix[j] * 3, b = ix[j + 1] * 3, c = ix[j + 2] * 3, ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
    F[j] = uy * vz - uz * vy; F[j + 1] = uz * vx - ux * vz; F[j + 2] = ux * vy - uy * vx; aire[t] = Math.sqrt(F[j] ** 2 + F[j + 1] ** 2 + F[j + 2] ** 2);
    for (let k = 0; k < 3; k++) for (let q = 0; q < 3; q++) sens += F[j + q] * nrm[ix[j + k] * 3 + q];
  }
  // groupes : les sommets d'un même point qui partagent leur normale
  const groupe = new Int32Array(pos.length / 3).fill(-1), points = new Map<string, number[]>(), chef: number[] = [];
  for (let j = 0; j < n; j++) {
    const v = ix[j], o = v * 3; if (groupe[v] >= 0) continue;
    const cle = `${pos[o]},${pos[o + 1]},${pos[o + 2]}`; let l = points.get(cle); if (!l) points.set(cle, l = []);
    let g = l.find(h => { const w = chef[h] * 3; return nrm[o] * nrm[w] + nrm[o + 1] * nrm[w + 1] + nrm[o + 2] * nrm[w + 2] > MEME; });
    if (g === undefined) { g = chef.length; chef.push(v); l.push(g); } groupe[v] = g;
  }
  const unir = (a: Float32Array) => { for (let o = 0; o < a.length; o += 3) { const l = Math.sqrt(a[o] ** 2 + a[o + 1] ** 2 + a[o + 2] ** 2) || 1; a[o] /= l; a[o + 1] /= l; a[o + 2] /= l; } return a; };
  const G = new Float32Array(chef.length * 3), s = sens < 0 ? -1 : 1;
  for (let j = 0; j < n; j++) { const g = groupe[ix[j]] * 3, t = j - j % 3; for (let q = 0; q < 3; q++) G[g + q] += s * F[t + q]; }
  unir(G);
  const H = new Float32Array(G.length);
  for (let t = 0; t < nt; t++) for (let k = 0; k < 3; k++) { const g = groupe[ix[t * 3 + k]] * 3; for (let m = 0; m < 3; m++) { const w = groupe[ix[t * 3 + m]] * 3; for (let q = 0; q < 3; q++) H[g + q] += aire[t] * G[w + q]; } }
  unir(H);
  for (let v = 0; v < groupe.length; v++) if (groupe[v] >= 0) { const g = groupe[v] * 3, N = uv[v * 2 + 1] > TETE_V ? H : G; if (N[g] || N[g + 1] || N[g + 2]) for (let q = 0; q < 3; q++) out[v * 3 + q] = N[g + q]; }
  return out;
}
