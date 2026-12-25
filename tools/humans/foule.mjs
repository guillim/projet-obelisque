// Corps des foules (T78), appelé par foule.py depuis client/ (meshoptimizer y est installé) : node ../tools/humans/foule.mjs <entrée.json>
// Par modèle du paquet des personnes proches retenu pour la foule : sommets soudés par position, trois niveaux simplifiés
// (premiers rangs par régions : tête, pieds, mains, reste, coutures bloquées, comme depuis T39 ; milieu et fond d'un seul bloc),
// puis une classe par triangle (reste, haut, bas, cheveux, peau), une couleur par sommet et, depuis T96, les UV de l'atlas du modèle
// (un sommet de plus par couture de texture), relevés sur les triangles d'origine
// les plus proches : aucune texture, la teinte par personne se fait dans le nuanceur de sommets. Un sommet à la frontière de deux
// classes est dédoublé (bord de manche, ourlet et encolure nets). Écrit client/src/crowd-data.ts (bloc compact de tools/blob.py).
// Budgets (triangles) en variables d'environnement : RESTE 300, TETE 210, PIEDS 150, MAINS 96, MECHES "14,6,0", MILIEU 300, FOND 110.
import fs from 'node:fs';
import zlib from 'node:zlib';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
const { MeshoptSimplifier, MeshoptEncoder } = await import(pathToFileURL(createRequire(process.cwd() + '/').resolve('meshoptimizer')).href);
await MeshoptSimplifier.ready; await MeshoptEncoder.ready;
const E = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')), env = (k, d) => +(process.env[k] ?? d);
const BONES = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'head', 'clavicle_l', 'upperarm_l', 'lowerarm_l', 'hand_l', 'clavicle_r', 'upperarm_r', 'lowerarm_r', 'hand_r', 'thigh_l', 'calf_l', 'foot_l', 'ball_l', 'thigh_r', 'calf_r', 'foot_r', 'ball_r'];
const src = fs.readFileSync(new URL('../../client/src/humans-data.ts', import.meta.url), 'utf8'), META_BONES = JSON.parse(src.match(/export const META = (\{.*?\});\n/s)[1]).bones;
if (META_BONES.join() !== BONES.join()) throw new Error('foule : os inattendus ' + META_BONES.join());
const HEAD = BONES.indexOf('head'), FEET = ['foot_l', 'ball_l', 'foot_r', 'ball_r'].map(n => BONES.indexOf(n)), HANDS = ['hand_l', 'hand_r'].map(n => BONES.indexOf(n));
const BUDGET = [env('RESTE', 300), env('TETE', 210), env('PIEDS', 150), env('MAINS', 96)], MECHES = (process.env.MECHES ?? '14,6,0').split(',').map(Number), BLOC = [0, env('MILIEU', 300), env('FOND', 110)];
// T303 : niveau lointain des corps qui ne tiennent pas en 110 triangles : [triangles, dont mèches, triangles de plus aux deux autres niveaux]. h4 : un bras se fondait dans le buste, en
// cape ; f3 : chevilles nues refermées en pointe (pieds détachés) et masse de cheveux perdue ; h5 : bras et mollets nus de même.
const FONDS = JSON.parse(process.env.FONDS ?? '{"h4":[150,0],"h5":[140,0],"f3":[190,24,40]}');
const de = (s, T) => { const b = Buffer.from(s, 'base64'); return new T(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
const srgb = x => Math.round(255 * Math.min(1, Math.max(0, x <= 0.0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - 0.055)));

// point le plus proche d'un triangle (Ericson), distance au carré
function d2tri(p, a, b, c) {
  const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], ac = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], ap = [p[0] - a[0], p[1] - a[1], p[2] - a[2]];
  const dot = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2], fin = (u, v) => { const q = [a[0] + ab[0] * u + ac[0] * v - p[0], a[1] + ab[1] * u + ac[1] * v - p[1], a[2] + ab[2] * u + ac[2] * v - p[2]]; return dot(q, q); };
  const d1 = dot(ab, ap), d2 = dot(ac, ap); if (d1 <= 0 && d2 <= 0) return fin(0, 0);
  const bp = [p[0] - b[0], p[1] - b[1], p[2] - b[2]], d3 = dot(ab, bp), d4 = dot(ac, bp); if (d3 >= 0 && d4 <= d3) return fin(1, 0);
  const vc = d1 * d4 - d3 * d2; if (vc <= 0 && d1 >= 0 && d3 <= 0) return fin(d1 / (d1 - d3), 0);
  const cp = [p[0] - c[0], p[1] - c[1], p[2] - c[2]], d5 = dot(ab, cp), d6 = dot(ac, cp); if (d6 >= 0 && d5 <= d6) return fin(0, 1);
  const vb = d5 * d2 - d1 * d6; if (vb <= 0 && d2 >= 0 && d6 <= 0) return fin(0, d2 / (d2 - d6));
  const va = d3 * d6 - d5 * d4; if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const w = (d4 - d3) / (d4 - d3 + d5 - d6); return fin(1 - w, w); }
  const dn = 1 / (va + vb + vc); return fin(vb * dn, vc * dn);
}
// normale du plan de la paume, même calcul que client/src/personnages/rendu.ts (paume) sur les sommets du paquet
function paume(pos, bi, bw, os, c) {
  let k = 0, mx = 0, my = 0, mz = 0; const pts = [];
  for (let i = 0; i < pos.length / 3; i++) {
    let w = 0; for (let j = 0; j < 4; j++) if (bi[i * 4 + j] === os) w += bw[i * 4 + j];
    if (w > 0.5 && Math.hypot(pos[i * 3] - c[0], pos[i * 3 + 1] - c[1], pos[i * 3 + 2] - c[2]) < 0.075) { pts.push(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); mx += pos[i * 3]; my += pos[i * 3 + 1]; mz += pos[i * 3 + 2]; k++; }
  }
  if (k < 8) throw new Error('foule : main introuvable');
  mx /= k; my /= k; mz /= k; let xx = 0, yy = 0, zz = 0, xy = 0, xz = 0, yz = 0;
  for (let i = 0; i < pts.length; i += 3) { const x = pts[i] - mx, y = pts[i + 1] - my, z = pts[i + 2] - mz; xx += x * x; yy += y * y; zz += z * z; xy += x * y; xz += x * z; yz += y * z; }
  const tr = xx + yy + zz; let v = [0.61, 0.53, 0.59];
  for (let it = 0; it < 200; it++) { const n = [(tr - xx) * v[0] - xy * v[1] - xz * v[2], -xy * v[0] + (tr - yy) * v[1] - yz * v[2], -xz * v[0] - yz * v[1] + (tr - zz) * v[2]], l = Math.hypot(...n); v = n.map(x => x / l); }
  return v.map(x => +x.toFixed(5));
}

// T96 : point d'un triangle le plus proche de p (Ericson) : [distance au carré, poids des trois sommets]
function ptTri(p, a, b, c) {
  const sub = (u, v) => [u[0] - v[0], u[1] - v[1], u[2] - v[2]], dot = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
  const ab = sub(b, a), ac = sub(c, a), ap = sub(p, a), bp = sub(p, b), cp = sub(p, c);
  const d1 = dot(ab, ap), d2 = dot(ac, ap), d3 = dot(ab, bp), d4 = dot(ac, bp), d5 = dot(ab, cp), d6 = dot(ac, cp), va = d3 * d6 - d5 * d4, vb = d5 * d2 - d1 * d6, vc = d1 * d4 - d3 * d2;
  let u, v, w;
  if (d1 <= 0 && d2 <= 0) [u, v, w] = [1, 0, 0];
  else if (d3 >= 0 && d4 <= d3) [u, v, w] = [0, 1, 0];
  else if (vc <= 0 && d1 >= 0 && d3 <= 0) { v = d1 / (d1 - d3); u = 1 - v; w = 0; }
  else if (d6 >= 0 && d5 <= d6) [u, v, w] = [0, 0, 1];
  else if (vb <= 0 && d2 >= 0 && d6 <= 0) { w = d2 / (d2 - d6); u = 1 - w; v = 0; }
  else if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { w = (d4 - d3) / (d4 - d3 + d5 - d6); v = 1 - w; u = 0; }
  else { const den = 1 / (va + vb + vc); v = vb * den; w = vc * den; u = 1 - v - w; }
  if (!Number.isFinite(u + v + w)) return [1e9, 1, 0, 0];
  const q = [0, 1, 2].map(k => a[k] * u + b[k] * v + c[k] * w - p[k]);
  return [dot(q, q), u, v, w];
}

const P16 = [], I16 = [], B8 = [], W8 = [], C8 = [], K8 = [], U16 = [], modeles = [];
for (const m of E) {
  const uv0 = de(m.uv, Float32Array), tex0 = de(m.tex, Uint8Array);
  const pos = de(m.pos, Float32Array), bi = de(m.bi, Uint8Array), bw = de(m.bw, Float32Array), tri0 = de(m.tri, Uint32Array), cls0 = de(m.cls, Int8Array), carte0 = de(m.carte, Uint8Array), rgb0 = de(m.rgb, Float32Array);
  // soudure par position (le paquet dédouble les sommets aux coutures de texture)
  const cle = new Map(), wid = new Uint32Array(pos.length / 3), wp = [], prem = [];
  for (let i = 0; i < wid.length; i++) { const q = `${Math.round(pos[i * 3] * 1e3)},${Math.round(pos[i * 3 + 1] * 1e3)},${Math.round(pos[i * 3 + 2] * 1e3)}`; let w = cle.get(q); if (w === undefined) { w = prem.length; cle.set(q, w); prem.push(i); wp.push(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); } wid[i] = w; }
  const nW = prem.length, wpos = Float32Array.from(wp), at = (v, o = wpos) => [o[v * 3], o[v * 3 + 1], o[v * 3 + 2]];
  // deux os par sommet (le matériau de la foule n'en lit que deux), poids du premier sur 8 bits
  const os = new Uint8Array(nW * 2), poids = new Uint8Array(nW), dom = new Uint8Array(nW);
  for (let w = 0; w < nW; w++) { const i = prem[w], o = [0, 1, 2, 3].sort((a, b) => bw[i * 4 + b] - bw[i * 4 + a]), a = bw[i * 4 + o[0]], b = bw[i * 4 + o[1]];
    os[w * 2] = bi[i * 4 + o[0]]; os[w * 2 + 1] = b > 0 ? bi[i * 4 + o[1]] : bi[i * 4 + o[0]]; poids[w] = Math.round(255 * a / (a + b)); dom[w] = os[w * 2]; }
  // triangles d'origine : centre, aire, classe, couleur ; mèches découpées à part
  const T = [], cartes = []; let centreTete = [0, 0, 0], nT = 0;
  for (let j = 0; j < tri0.length / 3; j++) {
    if (cls0[j] < 0) continue;
    const v = [wid[tri0[j * 3]], wid[tri0[j * 3 + 1]], wid[tri0[j * 3 + 2]]]; if (v[0] === v[1] || v[1] === v[2] || v[0] === v[2]) continue;
    const a = at(v[0]), b = at(v[1]), c = at(v[2]), n = [(b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])];
    const t = { v, g: [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3], aire: Math.hypot(...n) / 2, n, k: cls0[j], o: [tri0[j * 3], tri0[j * 3 + 1], tri0[j * 3 + 2]], tex: tex0[j], isl: -1, rgb: [rgb0[j * 3], rgb0[j * 3 + 1], rgb0[j * 3 + 2]] };
    (carte0[j] ? cartes : T).push(t);
    if (!carte0[j] && v.every(x => dom[x] === HEAD)) { for (let k = 0; k < 3; k++) centreTete[k] += t.g[k]; nT++; }
  }
  centreTete = centreTete.map(x => x / nT);
  // T96, coordonnées de texture : le paquet dédouble ses sommets aux coutures, donc une « île » de l'atlas est un ensemble de
  // triangles reliés par leurs sommets d'origine. Chaque triangle simplifié est rangé dans une île (celle que partagent ses trois
  // sommets, à défaut celle des triangles d'origine qu'il remplace) et y prend ses UV ; un sommet qui n'est pas dans cette île (le
  // triangle enjambe une couture) prend les UV du point de l'île le plus proche de lui : la texture s'étire un peu, sans jamais
  // traverser l'atlas. Mèches découpées et coque de cheveux : sans texture (UV 65535), couleur du sommet comme avant.
  const parent = Uint32Array.from({ length: pos.length / 3 }, (_, i) => i), racine = i => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; };
  for (const t of T) if (t.tex) { const a = racine(t.o[0]); parent[racine(t.o[1])] = a; parent[racine(t.o[2])] = a; }
  const cand = new Map(), iles = new Map(), SANS = [65535, 65535], q12 = x => Math.min(4095, Math.max(0, Math.round(x * 4095))); let etires = 0;
  for (const t of T) if (t.tex) { t.isl = racine(t.o[0]); let l = iles.get(t.isl); if (!l) iles.set(t.isl, l = []); l.push(t);
    t.v.forEach((w, q) => { let c = cand.get(w); if (!c) cand.set(w, c = new Map()); c.set(t.isl, t.o[q]); }); }
  // T96 : densité de texture du modèle (longueur en UV par mètre, 95e centile des arêtes d'origine ; v compte 1,5 fois, l'atlas
  // est plus haut que large). Un triangle ramené au bord d'une île dont une arête dépasse 2,5 fois cette densité part trop loin
  // dans l'atlas (quelques-uns par maillage) : il reste sans texture, en couleur par sommet.
  const uvLong = (a, b) => Math.hypot((a[0] - b[0]) / 4095, (a[1] - b[1]) / 4095 * 1.5), dens = [];
  for (const t of T) if (t.tex) for (let q = 0; q < 3; q++) { const i = t.o[q], j = t.o[(q + 1) % 3], l = Math.hypot(pos[i * 3] - pos[j * 3], pos[i * 3 + 1] - pos[j * 3 + 1], pos[i * 3 + 2] - pos[j * 3 + 2]);
    if (l > 1e-4) dens.push(Math.hypot(uv0[i * 2] - uv0[j * 2], (uv0[i * 2 + 1] - uv0[j * 2 + 1]) * 1.5) / l); }
  dens.sort((a, b) => a - b); const densHaut = dens[Math.floor(dens.length * 0.95)]; let ecartes = 0;
  // T96 : couverture de l'atlas par île (grille 512 × 768, lue avec un pixel de marge). Les trois coins d'un triangle simplifié
  // peuvent tenir dans la même île alors que le triangle, droit dans l'atlas, passe au-dessus d'une échancrure de cette île
  // (emmanchure, entrejambe) : il lirait le fond de l'atlas. C'était la bande sombre vue sur le flanc d'un homme au bras levé
  // (premier essai). Un triangle dont moins de 85 % des points intérieurs tombent sur son île reste sans texture.
  const GW = 512, GH = 768, grille = new Int32Array(GW * GH).fill(-1); let trous = 0;
  for (const t of T) if (t.tex) { const P = t.o.map(i => [uv0[i * 2] * GW, uv0[i * 2 + 1] * GH]), xs = P.map(p => p[0]), ys = P.map(p => p[1]);
    const d = (P[1][1] - P[2][1]) * (P[0][0] - P[2][0]) + (P[2][0] - P[1][0]) * (P[0][1] - P[2][1]); if (Math.abs(d) < 1e-9) continue;
    for (let y = Math.max(0, Math.floor(Math.min(...ys))); y <= Math.min(GH - 1, Math.ceil(Math.max(...ys))); y++) for (let x = Math.max(0, Math.floor(Math.min(...xs))); x <= Math.min(GW - 1, Math.ceil(Math.max(...xs))); x++) {
      const a = ((P[1][1] - P[2][1]) * (x + 0.5 - P[2][0]) + (P[2][0] - P[1][0]) * (y + 0.5 - P[2][1])) / d, b = ((P[2][1] - P[0][1]) * (x + 0.5 - P[2][0]) + (P[0][0] - P[2][0]) * (y + 0.5 - P[2][1])) / d;
      if (a >= -0.02 && b >= -0.02 && a + b <= 1.02) grille[y * GW + x] = t.isl; } }
  const dansIle = (u, v, isl) => { const x = Math.floor(u * GW), y = Math.floor(v * GH);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < GW && yy < GH && grille[yy * GW + xx] === isl) return true; }
    return false; };
  const couvert = (uv, isl) => { let n = 0, k = 0;
    for (let i = 0; i < 6; i++) for (let j = 0; j < 6 - i; j++) { const a = (i + 1 / 3) / 6, b = (j + 1 / 3) / 6, c = 1 - a - b; k++; if (dansIle((a * uv[0][0] + b * uv[1][0] + c * uv[2][0]) / 4095, (a * uv[0][1] + b * uv[1][1] + c * uv[2][1]) / 4095, isl)) n++; }
    return n / k; };
  // Les triangles de classe cheveux restent en couleur par sommet, comme avant T96 : le paquet peint le cuir chevelu en peau sous les
  // mèches du personnage complet, et ses cheveux peints sont plus clairs que les mèches. Texturés, ils faisaient une plaque claire
  // sur la nuque (revue du 23 déc. ; même réduite aux triangles sortant du masque des cheveux, la tête restait tachée à 5 m).
  let chauves = 0;
  const uvDe = (vs, ar, g, k) => { if (k === 3) { chauves++; return undefined; } const r = uvBrut(vs, ar, g); if (!r) return undefined; if (couvert(r.uv, r.isl) < 0.85) { trous++; return undefined; } if (r.exact) return r.uv;
    for (let q = 0; q < 3; q++) { const a = at(vs[q]), b = at(vs[(q + 1) % 3]); if (uvLong(r.uv[q], r.uv[(q + 1) % 3]) > 2.5 * densHaut * Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) + 0.005) { ecartes++; return undefined; } }
    return r.uv; };
  const uvBrut = (vs, ar, g) => {
    let avec = 0, isl = -1, best = -1; for (const [k, a] of ar) if (k >= 0) avec += a;
    if ((ar.get(-1) ?? 0) > avec) return undefined;
    if (!ar.size) { let bd = 1e9, o1 = null; for (const o of T) { const d = Math.hypot(o.g[0] - g[0], o.g[1] - g[1], o.g[2] - g[2]); if (d < bd) { bd = d; o1 = o; } } if (!o1.tex) return undefined; ar = new Map([[o1.isl, 1]]); }
    for (const k of (cand.get(vs[0]) ?? new Map()).keys()) if (cand.get(vs[1])?.has(k) && cand.get(vs[2])?.has(k)) { const a = ar.get(k) ?? 0; if (a > best) { best = a; isl = k; } }
    if (isl < 0) for (const [k, a] of ar) if (k >= 0 && a > best) { best = a; isl = k; }
    let exact = true;
    return { isl, uv: vs.map(w => { const i = cand.get(w)?.get(isl); if (i !== undefined) return [q12(uv0[i * 2]), q12(uv0[i * 2 + 1])];
      let bd = 1e9, o1 = null, q1 = null; const p = at(w); etires++; exact = false;
      for (const o of iles.get(isl)) { const q = ptTri(p, at(o.v[0]), at(o.v[1]), at(o.v[2])); if (q[0] < bd) { bd = q[0]; o1 = o; q1 = q; } }
      return [0, 1].map(c => q12(q1[1] * uv0[o1.o[0] * 2 + c] + q1[2] * uv0[o1.o[1] * 2 + c] + q1[3] * uv0[o1.o[2] * 2 + c])); }), get exact() { return exact; } };
  };
  // Haut du tronc (B166) : une pièce du modèle qui n'est dans aucun masque (triangle sombre sur la poitrine de f2, t-shirt sous la
  // veste de h3) ou la peau d'un décolleté carré se lisaient, sans texture, comme une tache ou un torse nu : tout triangle dont les
  // trois sommets tiennent au haut du tronc ou aux clavicules prend la classe du haut et sa couleur moyenne (le cou reste de la peau)
  { const TRONC = ['spine_02', 'spine_03', 'clavicle_l', 'clavicle_r'].map(n => BONES.indexOf(n)), m = [0, 0, 0, 0]; let nb = 0;
    for (const t of T) if (t.k === 1) { m[3] += t.aire; for (let q = 0; q < 3; q++) m[q] += t.aire * t.rgb[q]; }
    for (const t of T) if ((t.k === 0 || t.k === 4) && t.v.every(v => TRONC.includes(dom[v]))) { t.k = 1; t.rgb = [m[0] / m[3], m[1] / m[3], m[2] / m[3]]; nb++; }
    console.log('  haut du tronc :', nb, 'triangles reclassés'); }
  const PEAU_K = 4;
  const nues = T.reduce((s, t) => s + (t.k === PEAU_K && t.g[1] > 0.25 && t.g[1] < 0.35 ? t.aire : 0), 0) > 0.02, ourlet = T.reduce((y, t) => t.k === 2 ? Math.min(y, t.g[1]) : y, 9);
  // la cuisse cachée sous le bas est retirée : simplifiée, elle perçait la jupe et lui donnait sa couleur de peau
  const CUISSES = ['pelvis', 'thigh_l', 'thigh_r'].map(n => BONES.indexOf(n)), BRAS = ['lowerarm_l', 'lowerarm_r', 'hand_l', 'hand_r'].map(n => BONES.indexOf(n)), cachee = t => nues && t.k === PEAU_K && t.g[1] > ourlet + 0.045 && t.v.every(w => CUISSES.includes(dom[w])), Tvus = T.filter(t => !cachee(t));
  const teinteBas = [0, 1, 2].map(q => T.reduce((s, t) => s + (t.k === 2 ? t.aire * t.rgb[q] : 0), 0) / T.reduce((s, t) => s + (t.k === 2 ? t.aire : 0), 0));
  // attributs de la simplification : part de chaque classe autour du sommet (les arêtes qui longent une frontière sont gardées)
  const att = new Float32Array(nW * 5);
  for (const t of T) for (const v of t.v) att[v * 5 + t.k] += t.aire;
  for (let w = 0; w < nW; w++) { let s = 0; for (let k = 0; k < 5; k++) s += att[w * 5 + k]; if (s > 0) for (let k = 0; k < 5; k++) att[w * 5 + k] /= s; }
  const AW = Array(5).fill(env('CLASSE', 0.35)), corps = Uint32Array.from(Tvus.flatMap(t => t.v)), mech = Uint32Array.from(cartes.flatMap(t => t.v));
  const region = w => dom[w] === HEAD ? 1 : FEET.includes(dom[w]) ? 2 : HANDS.includes(dom[w]) ? 3 : 0;
  const parReg = [[], [], [], []], vus = new Uint8Array(nW);
  for (const t of Tvus) { const r = t.v.map(region), q = r[0] === r[1] || r[0] === r[2] ? r[0] : r[1] === r[2] ? r[1] : 0; parReg[q].push(...t.v); for (const v of t.v) vus[v] |= 1 << q; }
  const bloque = Uint8Array.from(vus, x => x & (x - 1) ? 1 : 0);
  // La simplification travaille dans un espace étiré sous le genou (× ETIRE au pied et à la cheville, retour à 1 au-dessus du genou) :
  // l'erreur y compte davantage, donc mollets, chevilles et chaussures gardent plus de triangles, pris au tronc (sans cela, au
  // niveau du milieu, les jambes finissaient en cônes pointus). Les sommets gardés restent ceux d'origine.
  const ETIRE = env('ETIRE', 2.6), gy = y => y < 0.12 ? ETIRE : y < 0.5 ? ETIRE - (y - 0.12) / 0.38 * (ETIRE - 1.6) : y < 0.66 ? 1.6 - (y - 0.5) / 0.16 * 0.6 : 1;
  const Y = y => { let s = 0; const n = 64; for (let q = 0; q < n; q++) s += gy(y * (q + 0.5) / n); return s * y / n; };
  const spos = Float32Array.from(wpos, (x, q) => q % 3 === 1 ? Y(x) : x * gy(wpos[q - q % 3 + 1]));
  const simple = (ix, n, verrou, err, drap) => MeshoptSimplifier.simplifyWithAttributes(ix, spos, 3, att, 5, AW, verrou, n * 3, err, drap)[0];
  // T303, cou gardé : à 110 triangles le cou de f3 se refermait en un point (section de 2 × 1 cm contre 11 × 14 : une tête posée sur
  // une pointe, et un anneau de cou de 1 cm dans la silhouette lointaine qui en est tirée). La section du cou (boîte de la coupe
  // horizontale, à la hauteur où la peau est la plus étroite entre 0,80 et 0,90 de la taille) est mesurée après chaque
  // simplification d'un seul bloc ; tombée sous COU_MIN de celle d'origine, le niveau est refait avec six sommets de peau du
  // tour du cou verrouillés. Les niveaux dont le cou tient ne changent pas d'un octet.
  const COU_MIN = env('COU_MIN', 0.35);
  const coupe = (ix, y, peau) => { let x0 = 9, x1 = -9, z0 = 9, z1 = -9; for (let j = 0; j < ix.length; j += 3) { if (peau && !peau[j / 3]) continue; for (let e = 0; e < 3; e++) { const a = at(ix[j + e]), b = at(ix[j + (e + 1) % 3]), da = a[1] - y, db = b[1] - y; if (da * db >= 0) continue; const u = da / (da - db), x = a[0] + (b[0] - a[0]) * u, z = a[2] + (b[2] - a[2]) * u; x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); } }
    return x1 < x0 ? null : { aire: (x1 - x0) * (z1 - z0), cx: (x0 + x1) / 2, cz: (z0 + z1) / 2 }; };
  const estPeau = Tvus.map(t => t.k === PEAU_K), haut = T.reduce((h, t) => Math.max(h, t.g[1]), 0);
  let yCou = 0.85 * haut, etroit = 9; for (let y = 0.8 * haut; y <= 0.9 * haut; y += 0.01) { const c = coupe(corps, y, estPeau); if (c && c.aire < etroit) { etroit = c.aire; yCou = y; } }
  const cou = ix => Math.min(...[-0.02, -0.01, 0, 0.01, 0.02].map(d => coupe(ix, yCou + d)?.aire ?? 0));
  const tourDuCou = () => { const c = coupe(corps, yCou, estPeau), v = new Uint8Array(nW), autour = new Set(); Tvus.forEach((t, j) => { if (estPeau[j]) for (const w of t.v) if (Math.abs(wpos[w * 3 + 1] - yCou) < 0.012) autour.add(w); });
    for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; let best = -1, bd = -9; for (const w of autour) { const d = (wpos[w * 3] - c.cx) * Math.cos(a) + (wpos[w * 3 + 2] - c.cz) * Math.sin(a); if (d > bd) { bd = d; best = w; } } if (best >= 0) v[best] = 1; }
    return v; };
  // T303, jambes nues (peau à mi-mollet) : sommets verrouillés à l'ourlet, de chaque côté du bas, et au niveau lointain trois à chaque cheville ; sans eux la cheville se refermait en pointe et la jupe de f3 en deux dents
  const autourDe = (y, k, cote, n, v) => { const l = []; T.forEach(t => { if (t.k === k) for (const w of t.v) if (Math.abs(wpos[w * 3 + 1] - y) < 0.015 && Math.sign(wpos[w * 3 + 2]) === cote) l.push(w); }); if (!l.length) return;
    const cx = l.reduce((s, w) => s + wpos[w * 3], 0) / l.length, cz = l.reduce((s, w) => s + wpos[w * 3 + 2], 0) / l.length;
    for (let q = 0; q < n; q++) { const a = q * 2 * Math.PI / n + (n === 4 ? Math.PI / 4 : 0); let best = -1, bd = -9; for (const w of l) { const d = (wpos[w * 3] - cx) * Math.cos(a) + (wpos[w * 3 + 2] - cz) * Math.sin(a) * cote; if (d > bd) { bd = d; best = w; } } v[best] = 1; } };
  // trois sommets verrouillés à chaque poignet : l'avant-bras de h4 finissait en fil d'un centimètre (pas sur un corps aux jambes nues :
  // les triangles que cela demande étaient pris à une cheville)
  const poignets = v => { for (const c of ['l', 'r']) { const o = m.joints[BONES.indexOf('hand_' + c)], e = m.joints[BONES.indexOf('lowerarm_' + c)], L = Math.hypot(o[0] - e[0], o[1] - e[1], o[2] - e[2]), ax = [0, 1, 2].map(q => (o[q] - e[q]) / L), l = [];
      for (let w = 0; w < nW; w++) { const d = [0, 1, 2].map(q => wpos[w * 3 + q] - o[q]), h = d[0] * ax[0] + d[1] * ax[1] + d[2] * ax[2]; if (Math.abs(h + 0.02) < 0.02 && Math.hypot(...d) < 0.08) l.push([w, d[0], d[1] * ax[2] - d[2] * ax[1]]); }
      for (let q = 0; q < 3; q++) { const a = q * 2 * Math.PI / 3; let best = -1, bd = -9; for (const [w, x, y] of l) { const d = x * Math.cos(a) + y * Math.sin(a); if (d > bd) { bd = d; best = w; } } if (best >= 0) v[best] = 1; } } };
  const jambes = t => { const v = new Uint8Array(nW); if (t === 2 && FONDS[m.nom] && !nues) poignets(v); if (nues) for (const c of [-1, 1]) { if (t === 2) autourDe(0.12, PEAU_K, c, 3, v); autourDe(ourlet + 0.01, 2, c, t === 2 ? 4 : 8, v); } return v; };
  // mèches de f3, la même à ses trois niveaux : l'enveloppe convexe de quelques points extrêmes des cartes (dessus et arrière de la tête, le visage reste
  // libre, comme la coque de h3 dans foule.py) ; des cartes simplifiées si loin ne laissent que des éclats
  const coque = n => { const l = [...new Set(mech)].filter(w => wpos[w * 3 + 1] > centreTete[1] + 0.045 || wpos[w * 3] < centreTete[0] - 0.02), pts = [];
    const nd = n / 2 + 2; for (let q = 0; q < nd; q++) { const y = 1 - 2 * (q + 0.5) / nd, r = Math.sqrt(1 - y * y), a = q * 2.399963; let best = -1, bd = -9; for (const w of l) { const d = wpos[w * 3] * r * Math.cos(a) + wpos[w * 3 + 1] * y + wpos[w * 3 + 2] * r * Math.sin(a); if (d > bd) { bd = d; best = w; } } if (!pts.includes(best)) pts.push(best); }
    const out = []; for (const a of pts) for (const b of pts) for (const c of pts) { if (a >= b || a >= c || b === c) continue; const A = at(a), B = at(b), C = at(c), N = [(B[1] - A[1]) * (C[2] - A[2]) - (B[2] - A[2]) * (C[1] - A[1]), (B[2] - A[2]) * (C[0] - A[0]) - (B[0] - A[0]) * (C[2] - A[2]), (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0])];
      if (pts.every(p => p === a || p === b || p === c || N[0] * (wpos[p * 3] - A[0]) + N[1] * (wpos[p * 3 + 1] - A[1]) + N[2] * (wpos[p * 3 + 2] - A[2]) < 0)) out.push(a, b, c); }
    return out; };
  const niveaux = [0, 1, 2].map(t => {
    const F = FONDS[m.nom], bloc = t === 2 && F ? F[0] : BLOC[t] + (F?.[2] ?? 0), nm = !cartes.length ? 0 : F && (F[1] || t === 2) ? F[1] : MECHES[t];
    const bord = jambes(t);
    let body = t === 0 ? Uint32Array.from([0, 1, 2, 3].flatMap(r => Array.from(simple(Uint32Array.from(parReg[r]), BUDGET[r] + (r ? 0 : F?.[2] ?? 0) - (r === 1 ? nm : 0), bloque.map((x, w) => x | bord[w]), 0.2, r ? ['LockBorder'] : []))))
      : simple(corps, bloc - nm, bord, 1, ['Prune']);
    if (t && cou(body) < COU_MIN * cou(corps)) { const avant = cou(body); const v = tourDuCou(); bord.forEach((x, w) => { if (x) v[w] = 1; }); body = simple(corps, bloc - nm, v, 1, ['Prune']); console.log(`  niveau ${t} : cou gardé à ${yCou.toFixed(2)} m, section ${(1e4 * avant).toFixed(0)} → ${(1e4 * cou(body)).toFixed(0)} cm² (origine ${(1e4 * cou(corps)).toFixed(0)})`); }
    // mèches : simplification grossière, puis chaque triangle tourné vers l'extérieur de la tête (le matériau ne dessine qu'une face)
    const hair = nm && F?.[1] ? coque(nm) : nm ? Array.from(MeshoptSimplifier.simplifySloppy(mech, wpos, 3, null, nm * 3, 0.2)[0]) : [];
    for (let j = 0; j < hair.length; j += 3) { const a = at(hair[j]), b = at(hair[j + 1]), c = at(hair[j + 2]), n = [(b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])];
      if (n[0] * (a[0] - centreTete[0]) + n[1] * (a[1] - centreTete[1]) + n[2] * (a[2] - centreTete[2]) < 0) { const x = hair[j + 1]; hair[j + 1] = hair[j + 2]; hair[j + 2] = x; } }
    // classe et couleur de chaque triangle simplifié : celles des triangles d'origine dont il est le plus proche
    const nb = body.length / 3, ile = Array.from({ length: nb }, () => new Map()), acc = Array.from({ length: nb }, () => new Float64Array(5 * 4)), tp = Array.from({ length: nb }, (_, j) => [at(body[j * 3]), at(body[j * 3 + 1]), at(body[j * 3 + 2])]);
    const tg = tp.map(q => [(q[0][0] + q[1][0] + q[2][0]) / 3, (q[0][1] + q[1][1] + q[2][1]) / 3, (q[0][2] + q[1][2] + q[2][2]) / 3]), tr = tp.map((q, j) => Math.max(...q.map(p => Math.hypot(p[0] - tg[j][0], p[1] - tg[j][1], p[2] - tg[j][2]))));
    for (const o of Tvus) { let best = -1, bd = 1e9;
      for (let j = 0; j < nb; j++) { const dg = Math.hypot(o.g[0] - tg[j][0], o.g[1] - tg[j][1], o.g[2] - tg[j][2]) - tr[j]; if (dg > 0 && dg * dg >= bd) continue; const d = d2tri(o.g, ...tp[j]); if (d < bd) { bd = d; best = j; } }
      { const q = ile[best], c = o.tex ? o.isl : -1; q.set(c, (q.get(c) ?? 0) + o.aire); } const a = acc[best], k = o.k * 4; a[k] += o.aire; a[k + 1] += o.aire * o.rgb[0]; a[k + 2] += o.aire * o.rgb[1]; a[k + 3] += o.aire * o.rgb[2]; }
    const tris = [];
    for (let j = 0; j < nb; j++) { const a = acc[j]; let k = 0; for (let q = 1; q < 5; q++) if (a[q * 4] > a[k * 4]) k = q;
      if (!(a[k * 4] > 0)) { let bd = 1e9; for (const o of T) { const d = Math.hypot(o.g[0] - tg[j][0], o.g[1] - tg[j][1], o.g[2] - tg[j][2]); if (d < bd) { bd = d; k = o.k; a[k * 4] = 1; a.set(o.rgb, k * 4 + 1); } } }
      // le dessous de la jupe, relié au haut des cuisses, est du bas lui aussi
      if (nues && (k === PEAU_K || k === 0) && [0, 1, 2].every(q => { const w = body[j * 3 + q], y = wpos[w * 3 + 1]; return y > ourlet - 0.02 && y < ourlet + 0.35 && !BRAS.includes(dom[w]); })) { k = 2; a[8] = 1; a.set(teinteBas, 9); }
      tris.push({ v: [body[j * 3], body[j * 3 + 1], body[j * 3 + 2]], k, uv: uvDe([body[j * 3], body[j * 3 + 1], body[j * 3 + 2]], ile[j], tg[j], k), rgb: [a[k * 4 + 1] / a[k * 4], a[k * 4 + 2] / a[k * 4], a[k * 4 + 3] / a[k * 4]], aire: 1 }); }
    if (hair.length) { let s = 0; const c = [0, 0, 0]; for (const o of cartes) { s += o.aire; for (let q = 0; q < 3; q++) c[q] += o.aire * o.rgb[q]; }
      for (let j = 0; j < hair.length; j += 3) tris.push({ v: [hair[j], hair[j + 1], hair[j + 2]], k: 3, rgb: c.map(x => x / s), aire: 1 }); }
    // sommets émis : un par (sommet soudé, classe) ; couleur moyenne des triangles de cette classe autour de lui
    // Sommets émis : un par position, d'une seule classe. Le nuanceur lit la couleur d'un triangle mixte sur son dernier sommet
    // (variable « flat » de WebGL2) : chaque triangle doit donc avoir un sommet de sa classe, posé en dernier. Les classes rares
    // choisissent d'abord ; un sommet n'est dédoublé que si les trois sont déjà pris par d'autres classes. Frontières nettes
    // (bord de manche, ourlet, chaussure) à tous les niveaux, presque sans sommet en plus.
    const inc = new Map(); for (const x of tris) for (const v of x.v) { const a = inc.get(v) ?? [0, 0, 0, 0, 0]; a[x.k]++; inc.set(v, a); }
    const pop = [0, 1, 2, 3, 4].map(k => tris.filter(x => x.k === k).length), ordre = tris.map((_, j) => j).sort((a, b) => pop[tris[a].k] - pop[tris[b].k]);
    const classe = new Map(), prov = new Array(tris.length); let doubles = 0;
    for (const j of ordre) { const x = tris[j], plus = (a, b) => inc.get(b)[x.k] - inc.get(a)[x.k];
      let s = x.v.find(v => classe.get(v) === x.k);
      if (s === undefined) { const libres = x.v.filter(v => !classe.has(v)).sort(plus); if (libres.length) { s = libres[0]; classe.set(s, x.k); } }
      prov[j] = s ?? x.v.slice().sort(plus)[0]; }
    for (const [v, a] of inc) if (!classe.has(v)) classe.set(v, a.indexOf(Math.max(...a)));
    const num = new Map(), sv = [], sk = [], sc = [], ix = [], triK = [];
    const su = [], parVK = new Map(); let coutures = 0;
    const emet = (v, k, u) => { const q = `${v * 8 + k},${u[0]},${u[1]}`; let n = num.get(q); if (n === undefined) { n = sv.length; num.set(q, n); sv.push(v); sk.push(k); su.push(u); sc.push([0, 0, 0, 0]); const l = parVK.get(v * 8 + k); if (l) { l.push(n); coutures++; } else { parVK.set(v * 8 + k, [n]); if (classe.get(v) !== k) doubles++; } } return n; };
    tris.forEach((x, j) => { const r = x.v.indexOf(prov[j]), o = [x.v[(r + 1) % 3], x.v[(r + 2) % 3]];
      const U = x.uv ?? [SANS, SANS, SANS]; ix.push(emet(o[0], classe.get(o[0]), U[(r + 1) % 3]), emet(o[1], classe.get(o[1]), U[(r + 2) % 3]), emet(prov[j], x.k, U[r])); triK.push(x.k); });
    for (const x of tris) for (const v of x.v) for (const n of parVK.get(v * 8 + x.k) ?? []) { const c = sc[n]; c[0] += x.rgb[0]; c[1] += x.rgb[1]; c[2] += x.rgb[2]; c[3]++; }
    if (sc.some(c => !c[3]) || ix.some((n, q) => q % 3 === 2 && sk[n] !== triK[(q - 2) / 3])) throw new Error('foule : sommet sans couleur ou triangle sans sommet de sa classe');
    const I = Uint32Array.from(ix), [remap] = MeshoptEncoder.reorderMesh(I, true, false), nv = sv.length, ord = new Uint32Array(nv);
    remap.forEach((n, o) => { if (n !== 0xffffffff) ord[n] = o; });
    const p = new Int16Array(nv * 3), b = new Uint8Array(nv * 2), w = new Uint8Array(nv), c = new Uint8Array(nv * 3), k = new Uint8Array(nv), uq = new Uint16Array(nv * 2);
    // reorderMesh change l'ordre des triangles : on retrouve la classe de chacun par ses trois sommets, et on remet en dernier un sommet de cette classe
    const parTri = new Map(); for (let q = 0; q < ix.length; q += 3) parTri.set([remap[ix[q]], remap[ix[q + 1]], remap[ix[q + 2]]].sort((x, y) => x - y).join(), triK[q / 3]);
    for (let q = 0; q < I.length; q += 3) { const kt = parTri.get([I[q], I[q + 1], I[q + 2]].sort((x, y) => x - y).join()); if (kt === undefined) throw new Error('foule : triangle perdu');
      for (let r = 0; r < 3 && sk[ord[I[q + 2]]] !== kt; r++) { const x = I[q]; I[q] = I[q + 1]; I[q + 1] = I[q + 2]; I[q + 2] = x; }
      if (sk[ord[I[q + 2]]] !== kt) throw new Error('foule : dernier sommet'); }
    for (let n = 0; n < nv; n++) { const o = ord[n], v = sv[o];
      for (let q = 0; q < 3; q++) { p[n * 3 + q] = Math.round(wpos[v * 3 + q] * 1e3); c[n * 3 + q] = Math.min(252, Math.round(srgb(sc[o][q] / sc[o][3]) / 4) * 4); }
      b[n * 2] = os[v * 2]; b[n * 2 + 1] = os[v * 2 + 1]; w[n] = Math.round(poids[v] / 17) * 17; k[n] = sk[o]; uq[n * 2] = su[o][0]; uq[n * 2 + 1] = su[o][1]; }
    P16.push(p); I16.push(Uint16Array.from(I)); B8.push(b); W8.push(w); C8.push(c); K8.push(k); U16.push(uq);
    return { nv, ni: I.length, doubles, coutures, parClasse: [0, 1, 2, 3, 4].map(q => tris.filter(t => t.k === q).length) };
  });
  // couleur moyenne du haut d'origine (sRGB) : haut de la personne tirée de la foule quand le paquet manque
  const h = [0, 0, 0, 0]; for (const t of T) if (t.k === 1) { h[3] += t.aire; for (let q = 0; q < 3; q++) h[q] += t.aire * t.rgb[q]; }
  const J = m.joints, hex = s => s === null ? -1 : parseInt(s, 16);
  modeles.push({ nom: m.nom, rang: m.rang, repli: m.repli, joints: J.map(j => j.map(x => +x.toFixed(5))), paumes: [BONES.indexOf('hand_l'), BONES.indexOf('hand_r')].map(b => paume(pos, bi, bw, b, J[b])),
    lum: m.lum.map(x => +x.toFixed(5)), haut: srgb(h[0] / h[3]) << 16 | srgb(h[1] / h[3]) << 8 | srgb(h[2] / h[3]), variantes: m.variantes.map(([c, g]) => [hex(c), g]), niveaux: niveaux.map(({ nv, ni }) => ({ nv, ni })) });
  console.log(m.nom, 'coins ramenés au bord d’une île', etires, 'triangles écartés (arête trop longue dans l’atlas)', ecartes, 'au-dessus d’une échancrure', trous, 'de classe cheveux (couleur par sommet)', chauves, 'sommets soudés', nW, 'triangles', T.length, '+ mèches', cartes.length, '→', niveaux.map(n => `${n.ni / 3} tri / ${n.nv} som (${n.doubles} dédoublés, ${n.coutures} de couture) [${n.parClasse}]`).join(' ; '));
}
// Bloc compact (tools/blob.py, décodé par client/src/blob.ts) : segments [début, nombre, bits, composantes, delta, référence]
const segs = [], donnees = []; let taille = 0;
const pose = (a, bits, k, delta) => { if (bits === 16 && taille % 2) taille++; const o = taille; segs.push([o, a.length, bits, k, delta, -1]); donnees.push(a); taille += a.byteLength; return o; };
modeles.forEach((m, s) => m.niveaux.forEach((n, t) => { const q = s * 3 + t; n.p = pose(P16[q], 16, 3, 1); n.i = pose(I16[q], 16, 1, 1); }));
modeles.forEach((m, s) => m.niveaux.forEach((n, t) => { const q = s * 3 + t; n.b = pose(B8[q], 8, 2, 0); n.w = pose(W8[q], 8, 1, 0); n.c = pose(C8[q], 8, 3, 1); n.k = pose(K8[q], 8, 1, 0); }));
// T96 : UV de l'atlas du modèle sur 12 bits (65535 : triangle sans texture)
modeles.forEach((m, s) => m.niveaux.forEach((n, t) => { n.u = pose(U16[s * 3 + t], 16, 2, 1); }));
const brut = new Uint8Array(taille);
segs.forEach(([o, n, bits, k, delta], q) => { const a = donnees[q], m = n / k, mask = bits === 16 ? 0xffff : 0xff, moitie = bits === 16 ? 0x8000 : 0x80;
  for (let c = 0; c < k; c++) { let prec = 0; for (let i = 0; i < m; i++) { const v = a[c + i * k] & mask; let d = delta ? (v - prec) & mask : v; prec = v; if (d >= moitie) d -= mask + 1;
    const zz = ((d << 1) ^ (d >> 31)) & mask, j = o + c * m + i; brut[j] = zz & 255; if (bits === 16) brut[j + n] = zz >> 8; } } });
const b64 = zlib.deflateRawSync(Buffer.from(brut), { level: 9 }).toString('base64');
fs.writeFileSync(new URL('../../client/src/crowd-data.ts', import.meta.url), [
  '// Fichier généré par tools/humans/foule.py et foule.mjs — ne pas modifier à la main.',
  '// Corps des foules (T78) : silhouettes des modèles du paquet des personnes proches (Microsoft Rocketbox, licence MIT), trois niveaux, couleur et classe par sommet.',
  `export const CROWD_LOD = ${JSON.stringify({ modeles, segs, taille })};`,
  `export const CROWD_BIN = '${b64}';`, ''].join('\n'));
console.log('octets bruts', taille, 'base64', b64.length, 'fichier', fs.statSync(new URL('../../client/src/crowd-data.ts', import.meta.url)).size);
