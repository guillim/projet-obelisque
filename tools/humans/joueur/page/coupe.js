// Poils nés sur l'appareil (T1450) à partir des petites cartes de coupes.py : densité sur la peau, poil guide par sommet, et quelques réglages par sorte. Aucun import : sert aussi à compter dans Node.
const uni = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; a[0] /= l; a[1] /= l; a[2] /= l; return a; };
/** Tirage reproductible entre 0 et 1, et son voisin en cloche. */
const tirage = g => () => { g = g + 0x6D2B79F5 | 0; let t = Math.imul(g ^ g >>> 15, 1 | g); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
/** Cils livrés : racine, trois points depuis elle, normale, épaisseur, hasard. */
function cils(po) { const n = po.cilsR.length / 3, o = new Float32Array(n * 21); for (let i = 0; i < n; i++) for (let c = 0, q = i * 21; c < 3; c++) { const r = po.cilsR[3 * i + c]; o[q + c] = r; for (let j = 0; j < 3; j++) o[q + 3 * j + 3 + c] = r + po.cilsP[9 * i + 3 * j + c]; o[q + 12 + c] = po.cilsN[3 * i + c]; if (!c) { o[q + 15] = po.cilsG[2 * i] * .01; o[q + 18] = po.cilsG[2 * i + 1]; o[q + 19] = .8; } } return o; }
/** Rend 21 nombres par poil, l'entrelacé que lit la nuance des brins. k : sorte ; po : fichier <nom>-poils ; d : tête (normales calculées) ; cm : commun. */
export function pousse(k, po, d, cm) {
 if (k === 'cils') return cils(po);
 const R = po.j.brins[k], ca = k.replace('2', ''), I = cm.ind, U = cm.uv, P = d.pos, N = d.nor, GI = po[ca + 'I'], GP = po[ca + 'P'], D = [po[ca + 'D0'], po[ca + 'D1']], vis = cm.j.visage, rang = new Int32Array(P.length / 3).fill(-1), h = tirage([...k].reduce((a, c) => a * 31 + c.charCodeAt(0) | 0, 7)), cloche = () => (h() + h() + h() + h() - 2) * 1.73, haute = R.max ?? 1e9, basse = R.min ?? 0;
 for (let i = 0, s = 0; i < GI.length; i++) rang[s += GI[i]] = i;
 const long_ = g => Math.hypot(GP[g], GP[g + 1], GP[g + 2]) + Math.hypot(GP[g + 3] - GP[g], GP[g + 4] - GP[g + 1], GP[g + 5] - GP[g + 2]) + Math.hypot(GP[g + 6] - GP[g + 3], GP[g + 7] - GP[g + 4], GP[g + 8] - GP[g + 5]);
 const lu = new Float32Array(GI.length).map((_, i) => long_(9 * i)), o = [], X = new Float32Array(9), m = [0, 0, 0], j1 = [0, 0, 0];
 for (let f = 0; f < I.length; f += 3) {
  const s = [I[f], I[f + 1], I[f + 2]], g = s.map(x => rang[x]); if (g[0] < 0 || g[1] < 0 || g[2] < 0) continue;
  const dd = D[f < vis ? 0 : 1]; if (!dd) continue; const S = Math.sqrt(dd.length), e1 = [0, 1, 2].map(c => P[3 * s[1] + c] - P[3 * s[0] + c]), e2 = [0, 1, 2].map(c => P[3 * s[2] + c] - P[3 * s[0] + c]), aire = .5 * Math.hypot(e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]);
  for (let n = Math.floor(aire * R.par + h()); n > 0; n--) {
   let w1 = h(), w2 = h(); if (w1 + w2 > 1) { w1 = 1 - w1; w2 = 1 - w2; } const w = [1 - w1 - w2, w1, w2], u = U[2 * s[0]] * w[0] + U[2 * s[1]] * w[1] + U[2 * s[2]] * w[2], v = U[2 * s[0] + 1] * w[0] + U[2 * s[1] + 1] * w[1] + U[2 * s[2] + 1] * w[2];
   const de = dd[Math.min(S - 1, Math.max(0, (1 - v) * S | 0)) * S + Math.min(S - 1, Math.max(0, u * S | 0))]; if (h() >= de) continue;
   // longueur tirée ; au bord de la coupe les poils sont plus courts
   const L0 = lu[g[0]] * w[0] + lu[g[1]] * w[1] + lu[g[2]] * w[2]; if (L0 < basse || L0 >= haute) continue; const L = Math.min(L0, R.court ?? 1e9) * (R.lg[0] + (R.lg[1] - R.lg[0]) * h()) * (.35 + .65 * de);
   // le guide le plus proche l'emporte quand ses voisins partent ailleurs (raie, épi)
   const b = w[0] > w[1] ? w[0] > w[2] ? 0 : 2 : w[1] > w[2] ? 1 : 2, B = 9 * g[b]; let t = 0; X.fill(0); for (let i = 0; i < 3; i++) { const G = 9 * g[i], co = i === b ? 1 : Math.max(0, (GP[G + 6] * GP[B + 6] + GP[G + 7] * GP[B + 7] + GP[G + 8] * GP[B + 8]) / (Math.hypot(GP[G + 6], GP[G + 7], GP[G + 8]) * Math.hypot(GP[B + 6], GP[B + 7], GP[B + 8]) + 1e-6)), q = w[i] * co * co; t += q; for (let c = 0; c < 9; c++) X[c] += GP[G + c] * q; }
   const e = L / Math.max(t * L0, 1e-3), hv = R.lift * h() ** 2; for (let c = 0; c < 3; c++) { m[c] = N[3 * s[0] + c] * w[0] + N[3 * s[1] + c] * w[1] + N[3 * s[2] + c] * w[2]; j1[c] = cloche() * R.jit * L; } uni(m);
   const q = o.length, r = [0, 1, 2].map(c => P[3 * s[0] + c] * w[0] + P[3 * s[1] + c] * w[1] + P[3 * s[2] + c] * w[2]); for (let c = 0; c < 3; c++) o[q + c] = r[c] - m[c] * .02;
   for (let i = 0; i < 3; i++) for (let c = 0; c < 3; c++) o[q + 3 + 3 * i + c] = r[c] + X[3 * i + c] * e + j1[c] * [.12, .6, 1][i] + m[c] * hv * [.35, .9, .8][i];
   // jamais sous la peau
   const fond = (o[q + 9] - r[0]) * m[0] + (o[q + 10] - r[1]) * m[1] + (o[q + 11] - r[2]) * m[2]; if (L < 1 && fond < .02) for (let c = 0; c < 3; c++) o[q + 9 + c] += m[c] * (.02 - fond);
   o[q + 12] = m[0]; o[q + 13] = m[1]; o[q + 14] = m[2]; o[q + 15] = R.epais[0] + (R.epais[1] - R.epais[0]) * h(); o[q + 16] = R.frise[0] && Math.min(L * .09, R.frise[0]) * (.7 + .6 * h()); o[q + 17] = L * R.frise[1] * (.82 + .36 * h()); o[q + 18] = h();
   o[q + 19] = d.cuit[3 * s[0]] * w[0] + d.cuit[3 * s[1]] * w[1] + d.cuit[3 * s[2]] * w[2]; o[q + 20] = ca === 'cheveux' ? d.coupe[s[0]] * w[0] + d.coupe[s[1]] * w[1] + d.coupe[s[2]] * w[2] : 0;
  }
 }
 const F = new Float32Array(o), n = F.length / 21; if (R.meche[0] && n) meche(F, n, R, h); return F;
}
/** Mèches : chaque poil est tiré vers le chef le plus proche, de plus en plus de la racine à la pointe ; une boucle partage le tour de son chef. */
function meche(F, n, R, h) {
 const c = .8, cases = new Map(), cle = (x, y, z) => (Math.floor(x / c) + 40) * 10000 + (Math.floor(y / c) + 40) * 100 + Math.floor(z / c) + 40; let nb = 0;
 for (let i = 0; i < n; i++) if (h() * R.meche[0] < 1) { const q = 21 * i, k = cle(F[q], F[q + 1], F[q + 2]); cases.has(k) ? cases.get(k).push([q, nb]) : cases.set(k, [[q, nb]]); nb++; }
 const S = F.slice(), chefs = new Set([...cases.values()].flat().map(x => x[0]));
 for (let i = 0; i < n; i++) {
  const q = 21 * i; if (chefs.has(q) && !R.frise[0]) continue; let d0 = 1e9, b = -1, rg = 0;
  for (let x = -1; x < 2; x++) for (let y = -1; y < 2; y++) for (let z = -1; z < 2; z++) for (const [p, r] of cases.get(cle(F[q] + x * c, F[q + 1] + y * c, F[q + 2] + z * c)) || []) { const d = (S[p] - F[q]) ** 2 + (S[p + 1] - F[q + 1]) ** 2 + (S[p + 2] - F[q + 2]) ** 2; if (d < d0) { d0 = d; b = p; rg = r; } }
  // pas de chef de l'autre côté d'une raie
  if (b < 0) continue; const a = [0, 1, 2].map(k => S[q + 9 + k] - S[q + k]), e = [0, 1, 2].map(k => S[b + 9 + k] - S[b + k]); if (a[0] * e[0] + a[1] * e[1] + a[2] * e[2] < 0 && !R.frise[0]) continue;
  const s = R.meche[1] + (R.meche[2] - R.meche[1]) * h(); for (let j = 1; j < 4; j++) { const t = s * (j / 3) ** 1.4; for (let k = 0; k < 3; k++) F[q + 3 * j + k] += (S[b + 3 * j + k] - S[q + 3 * j + k]) * t; }
  if (R.frise[0]) { F[q + 16] = S[b + 16] * (.8 + .4 * h()); F[q + 17] = S[b + 17] * (.95 + .1 * h()); F[q + 18] = (rg * .379 % 1) * .157 + .15708 * (1 + Math.floor(h() * 6)); }
 }
}
