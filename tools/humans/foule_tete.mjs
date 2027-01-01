// Cheveux des corps de foule d'après les têtes sculptées (T1232), après foule.py, depuis client/ : node ../tools/humans/foule_tete.mjs
// De près, les passants portent une tête sculptée aux cheveux refaits (tools/humans/tete) ; au loin, leur corps de foule gardait la coiffe de
// l'ancien modèle : brun-rouge pour tous, et réduite à un éclat de triangle aux deux niveaux simplifiés. Cette coiffe est remplacée, à budget
// de triangles tenu (COUPE), par une coque : `s` secteurs et `r` rangs autour du crâne, posés sur l'enveloppe des cheveux sculptés, du
// sommet à la racine. Les triangles de crâne qu'elle cache sont retirés. À lancer une seule fois, sur le fichier que foule.py vient d'écrire (il refuse
// un fichier déjà coiffé). Réécrit client/src/crowd-data.ts.
import fs from 'node:fs';
import zlib from 'node:zlib';
import { createRequire } from 'node:module';
const { buildSync } = createRequire(process.cwd() + '/')('esbuild');
const lire = async f => import('data:text/javascript;base64,' + Buffer.from(buildSync({ entryPoints: [f], bundle: true, format: 'esm', write: false }).outputFiles[0].contents).toString('base64'));
const { unpackBlob, inflateRaw } = await lire('src/blob.ts'), { lireTete } = await lire('src/personnages/tete-fichier.ts'), { CROWD_LOD, CROWD_BIN } = await lire('src/crowd-data.ts');
if (CROWD_LOD.modeles[0].coque) throw new Error('crowd-data.ts a déjà ses coques : relancer d\'abord foule.py');
const f = fs.readFileSync('public/tex/v4-gens-tete.txt', 'latin1'), deb = f.indexOf(':');
const T = lireTete(inflateRaw(Uint8Array.from(Buffer.from(f.slice(deb + 1), 'base64')), parseInt(f.slice(0, deb))).buffer);
const TETE = 5, CHEV = 3, RAD = Math.PI / 180, DESCENTE = 0.07, RECOUVRE = 0.012;
/** Par niveau : secteurs et rangs sous le sommet (triangles : s × (2 r − 1)). */
const COUPE = [{ s: 10, r: 3 }, { s: 6, r: 2 }, { s: 5, r: 2 }];
/** Chignon : un rang de plus, serré autour de la boule au-dessus du crâne, dont le rayon (m) est donné. */
const CHIGNON = { f1: 0.03 };
/** Teinte moyenne des cheveux (sRGB) de chaque passant, relevée sur sa tête sculptée au relais de 28 à 32 m. */
const TEINTES = JSON.parse(process.env.TEINTES ?? '{"h1":[136,99,75],"f1":[140,106,75],"h3":[45,38,32],"f2":[87,76,67],"h4":[92,84,78],"h5":[73,66,61],"f3":[48,40,31]}');
/** Gain et appoint (linéaires) d'une teinte de cheveux sur cette coque : les brins ont un reflet que la coque n'a pas ; pour que la personne teintée ait la couleur de sa tête sculptée (foule.ts). */
const COQUE = JSON.parse(process.env.COQUE ?? '{"h1":[0.66,0.062],"f1":[0.61,0.037],"h3":[1,0],"f2":[0.69,0.025],"h4":[0.5,0.055],"h5":[0.62,0.027],"f3":[0.37,0.011]}');
/** Clarté par rang, du sommet à la racine : les pointes et le dessous sont dans l'ombre. */
const CLARTE = [1.06, 1.02, 0.9, 0.84];

const bin = unpackBlob(CROWD_BIN, CROWD_LOD.segs, CROWD_LOD.taille), centile = (a, q) => a.sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(q * a.length))];
const dirDe = (az, el) => [Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az)], ecart = (a, b) => Math.abs(((a - b) % (2 * Math.PI) + 3 * Math.PI) % (2 * Math.PI) - Math.PI);
/** Points de cheveux d'un visage : brins et coque, en azimut (0 : devant), élévation et rayon autour du crâne. */
function cheveux(v, C) {
  const q16 = new Uint16Array(T.forme.buffer), i16 = new Int16Array(T.brin.buffer), out = [];
  const pose = (x, y, z) => { const d = [x - C[0], y - C[1], z - C[2]], r = Math.hypot(...d); out.push({ az: Math.atan2(d[2], d[0]), el: Math.asin(d[1] / r), r }); };
  for (let i = 0; i < T.points; i++) { const s = v * T.points + i; if (T.brin[s * 4 + 2] >>> 24 === 0) pose(...[0, 1, 2].map(x => i16[s * 8 + x] * 2 / 32767)); }
  for (let i = 0; i < T.n; i++) if (T.part[i] === 3) { const s = (v * T.n + i) * 8; pose(...[0, 1, 2].map(x => T.p0[x] + q16[s + x] * T.ps[x])); }
  return out;
}
/** Distance de C au dernier triangle traversé dans la direction d (0 : aucun). */
function sortie(C, d, tris) {
  let m = 0;
  for (const [a, b, c] of tris) {
    const e1 = b.map((x, i) => x - a[i]), e2 = c.map((x, i) => x - a[i]), h = [d[1] * e2[2] - d[2] * e2[1], d[2] * e2[0] - d[0] * e2[2], d[0] * e2[1] - d[1] * e2[0]], k = e1[0] * h[0] + e1[1] * h[1] + e1[2] * h[2]; if (Math.abs(k) < 1e-12) continue;
    const s = C.map((x, i) => x - a[i]), u = (s[0] * h[0] + s[1] * h[1] + s[2] * h[2]) / k; if (u < 0 || u > 1) continue;
    const q = [s[1] * e1[2] - s[2] * e1[1], s[2] * e1[0] - s[0] * e1[2], s[0] * e1[1] - s[1] * e1[0]], w = (d[0] * q[0] + d[1] * q[1] + d[2] * q[2]) / k; if (w < 0 || u + w > 1) continue;
    m = Math.max(m, (e2[0] * q[0] + e2[1] * q[1] + e2[2] * q[2]) / k);
  }
  return m;
}

/** Triangles qui ferment les petits trous du front laissés par la coiffe retirée : tour de bord refermé en éventail, avec les sommets de peau. */
function trous(tris, pos) {
  const cle = i => pos(i).map(x => Math.round(x * 1000)).join(), cote = new Set(tris.flatMap(x => [0, 1, 2].map(q => cle(x[q]) + '>' + cle(x[(q + 1) % 3])))), suite = new Map(), out = [];
  for (const x of tris) for (let q = 0; q < 3; q++) { const a = cle(x[q]), b = cle(x[(q + 1) % 3]); if (a !== b && !cote.has(b + '>' + a)) suite.set(b, [x[q], a, x[(q + 1) % 3]]); }
  while (suite.size) {
    const deb = suite.keys().next().value, tour = []; let c = deb;
    while (suite.has(c)) { const [i, n, s] = suite.get(c); suite.delete(c); tour.push(s); c = n; }
    const front = tour.every(i => { const d = pos(i); return d[0] > 0.04 && d[1] > -0.05; });
    if (c === deb && front && tour.length < 14) for (let q = 1; q + 1 < tour.length; q++) out.push([tour[0], tour[q], tour[q + 1]]);
  }
  return out;
}

const modeles = CROWD_LOD.modeles.map(m => ({ ...m, coque: COQUE[m.nom], niveaux: m.niveaux.map((n, t) => {
  const p = new Int16Array(bin, n.p, n.nv * 3), ix = new Uint16Array(bin, n.i, n.ni), b = new Uint8Array(bin, n.b, n.nv * 2), w = new Uint8Array(bin, n.w, n.nv), c = new Uint8Array(bin, n.c, n.nv * 3), k = new Uint8Array(bin, n.k, n.nv), u = new Uint16Array(bin, n.u, n.nv * 2);
  const v = T.visages.findIndex(x => x.corps === m.nom), C = T.visages[v].centre, H = cheveux(v, C), { s, r } = COUPE[t], at = i => [p[i * 3] / 1000, p[i * 3 + 1] / 1000, p[i * 3 + 2] / 1000];
  const tris = []; for (let j = 0; j < n.ni; j += 3) tris.push([ix[j], ix[j + 1], ix[j + 2]]);
  const reste = tris.filter(x => k[x[2]] !== CHEV); reste.push(...trous(reste, i => at(i).map((x, a) => x - C[a])));
  const peau = reste.map(x => x.map(at)).filter(x => x.every(y => y[1] > C[1] - 0.25)), demi = Math.PI / s, S = [];
  // la largeur moyenne d'un polygone à s côtés rend celle du tour qu'il remplace
  const ample = Math.PI / (s * Math.sin(Math.PI / s));
  const pts = H.map(h => ({ az: h.az, d: dirDe(h.az, h.el), r: h.r, y: h.r * Math.sin(h.el), h: h.r * Math.cos(h.el) }));
  // enveloppe des cheveux : en rayon au-dessus du centre du crâne, en distance à l'axe vertical au-dessous
  const rayon = (d, cone) => { const a = pts.filter(h => d[0] * h.d[0] + d[1] * h.d[1] + d[2] * h.d[2] > Math.cos(cone)).map(h => h.r); return a.length > 5 ? centile(a, 0.88) : 0; };
  const tour = (az, y) => { const a = pts.filter(h => Math.abs(h.y - y) < 0.02 && ecart(h.az, az) < demi * 0.8).map(h => h.h); return a.length > 5 ? centile(a, 0.88) : 0; };
  const peauA = (az, y) => sortie([C[0], C[1] + y, C[2]], [Math.cos(az), 0, Math.sin(az)], peau);
  for (let j = 0; j < s; j++) {
    const az = (2 * j + 1) * demi, signe = Math.sin(az) < 0 ? -1 : 1, racine = (c, l) => centile(pts.filter(h => ecart(h.az, c) < l).map(h => h.y), 0.06);
    // peu de secteurs : le front, entre deux d'entre eux, prend la racine du front, pas celle des tempes, qui couvrirait les yeux
    const bas = t && Math.cos(az) > 0.5 ? racine(signe * 16 * RAD, 10 * RAD) : racine(az, demi * 0.6); let fin = bas;
    // la racine descend sous les trous de la peau qui la touchent ou la suivent de près ; un trou sans fin, à l'oreille, la laisse où elle est
    const pire = bas - (t < 2 && Math.cos(az) > 0.5 ? 0.45 : 1) * DESCENTE; for (const da of [-0.95, -0.5, 0, 0.5, 0.95]) for (let y = pire; y < fin; y += 0.004) if (!peauA(az + da * demi, y + RECOUVRE)) { if (y > pire + 0.001) fin = y; break; }
    S.push({ az, bas: fin });
  }
  /** Point de la coque à la part x du chemin du sommet à la racine. */
  const pointA = (az, bas, x) => {
    const R = 0.1, l = (bas < 0 ? Math.PI / 2 * R - bas : (Math.PI / 2 - Math.asin(Math.min(1, bas / R))) * R) * x, el = Math.PI / 2 - l / R;
    if (el > 0) { const d = dirDe(az, el), p = sortie(C, d, peau), q = Math.max(rayon(d, Math.max(0.2, demi * 0.6)) * ample, p + 0.004); return C.map((c, i) => c + d[i] * q); }
    const y = el * R, q = Math.max(tour(az, y) * ample, peauA(az, y) + 0.004, 0.03); return [C[0] + q * Math.cos(az), C[1] + y, C[2] + q * Math.sin(az)];
  };
  const som = [[...[0, 1, 2].map(x => C[x] + (x === 1 ? Math.max(rayon([0, 1, 0], 0.35), sortie(C, [0, 1, 0], peau) + 0.004) : 0)), 0]], boule = CHIGNON[m.nom] ?? 0, rangs = boule ? r + 1 : r;
  if (boule) {
    // la boule : les points de cheveux les plus loin du crâne, au-dessus de lui
    const hauts = H.filter(h => h.el > 35 * RAD), loin = centile(hauts.map(h => h.r), 0.93), B = [0, 0, 0]; let nb = 0;
    for (const h of hauts) if (h.r > loin) { dirDe(h.az, h.el).forEach((x, i) => B[i] += C[i] + x * h.r); nb++; }
    B.forEach((x, i) => B[i] = x / nb); B[1] -= boule * 0.4; som[0] = [B[0], B[1] + boule, B[2], 0]; for (const { az } of S) som.push([B[0] + boule * 1.25 * Math.cos(az), B[1] + boule * 0.3, B[2] + boule * 1.25 * Math.sin(az), 1]);
  }
  for (let q = 1; q <= r; q++) for (const { az, bas } of S) {
    // sous un chignon, le premier rang est déjà sur le crâne
    som.push([...pointA(az, bas, boule ? (q + 0.5) / (r + 0.5) : q / r), boule ? q + 1 : q]);
  }
  const coque = []; for (let j = 0; j < s; j++) { const j1 = (j + 1) % s; coque.push([0, 1 + j1, 1 + j]); for (let q = 0; q + 1 < rangs; q++) { const a = 1 + q * s + j, a1 = 1 + q * s + j1; coque.push([a, a1, a + s], [a1, a1 + s, a + s]); } }
  // triangles de crâne sous la coque : tous leurs coins bien au-dessus de la racine
  const sous = i => { const q = at(i).map((x, a) => x - C[a]), az = (Math.atan2(q[2], q[0]) + 2 * Math.PI) % (2 * Math.PI), a = az / (2 * demi) - 0.5, j = (Math.floor(a) + s) % s, x = a - Math.floor(a), bas = S[j].bas * (1 - x) + S[(j + 1) % s].bas * x; return q[1] > bas + 0.035; };
  const garde = reste.filter(x => !(at(x[0])[1] > C[1] && x.every(sous)));
  // ce que ni la peau ni la coque ne ferment encore, jusqu'à la hauteur des yeux devant et à la nuque derrière, reprend ses triangles de l'ancienne coiffe, à la teinte de la coque
  const vu = x => x.map(at), ferme = garde.map(vu).concat(coque.map(x => x.map(i => som[i].slice(0, 3)))), anciens = tris.filter(x => k[x[2]] === CHEV).map(vu); let repris = 0;
  for (let y = 0.07; y > -0.13; y -= 0.01) for (let az = 0; az < 360; az += 5) {
    const d = dirDe(az * RAD, 0), c2 = [C[0], C[1] + y, C[2]]; if ((d[0] > 0.2 && y < -0.02) || sortie(c2, d, ferme)) continue;
    const loin = anciens.map(x => [x, sortie(c2, d, [x])]).filter(x => x[1]).sort((a, b) => b[1] - a[1])[0];
    if (loin) { ferme.push(loin[0]); coque.push(loin[0].map(q => som.push([...q, rangs]) - 1)); repris++; }
  }
  const rang = new Map(), I = [];
  for (const x of garde) for (const i of x) { if (!rang.has(i)) rang.set(i, rang.size); I.push(rang.get(i)); }
  const nk = rang.size, nv = nk + som.length, o = { p: new Int16Array(nv * 3), b: new Uint8Array(nv * 2), w: new Uint8Array(nv), c: new Uint8Array(nv * 3), k: new Uint8Array(nv), u: new Uint16Array(nv * 2) };
  for (const [i, a] of rang) { for (let q = 0; q < 3; q++) { o.p[a * 3 + q] = p[i * 3 + q]; o.c[a * 3 + q] = c[i * 3 + q]; } for (let q = 0; q < 2; q++) { o.b[a * 2 + q] = b[i * 2 + q]; o.u[a * 2 + q] = u[i * 2 + q]; } o.w[a] = w[i]; o.k[a] = k[i]; }
  som.forEach((x, i) => { const a = nk + i; for (let q = 0; q < 3; q++) { o.p[a * 3 + q] = Math.round(x[q] * 1000); o.c[a * 3 + q] = Math.round(TEINTES[m.nom][q] * CLARTE[Math.round(x[3] * 3 / rangs)]); } o.b.fill(TETE, a * 2, a * 2 + 2); o.w[a] = 255; o.k[a] = CHEV; o.u.fill(65535, a * 2, a * 2 + 2); });
  for (const x of coque) for (const i of x) I.push(nk + i);
  console.log(m.nom, 'niveau', t, 'triangles', n.ni / 3, '→', I.length / 3, '(cheveux', tris.length - reste.length, '→', coque.length, ', crâne caché', reste.length - garde.length, ', trous fermés', reste.length - tris.length + anciens.length, ', triangles repris', repris, ') racine (cm)', S.map(x => Math.round(x.bas * 100)).join(' '));
  return { nv, ni: I.length, brut: { ...o, i: Uint16Array.from(I) } };
}) }));
// même bloc compact que foule.mjs
const segs = [], donnees = []; let taille = 0;
const pose = (a, bits, k, delta) => { if (bits === 16 && taille % 2) taille++; const o = taille; segs.push([o, a.length, bits, k, delta, -1]); donnees.push(a); taille += a.byteLength; return o; };
for (const m of modeles) for (const n of m.niveaux) { n.p = pose(n.brut.p, 16, 3, 1); n.i = pose(n.brut.i, 16, 1, 1); }
for (const m of modeles) for (const n of m.niveaux) { n.b = pose(n.brut.b, 8, 2, 0); n.w = pose(n.brut.w, 8, 1, 0); n.c = pose(n.brut.c, 8, 3, 1); n.k = pose(n.brut.k, 8, 1, 0); }
for (const m of modeles) for (const n of m.niveaux) { n.u = pose(n.brut.u, 16, 2, 1); delete n.brut; }
const brut = new Uint8Array(taille);
segs.forEach(([o, n, bits, k, delta], q) => { const a = donnees[q], m = n / k, mask = bits === 16 ? 0xffff : 0xff, moitie = bits === 16 ? 0x8000 : 0x80;
  for (let c = 0; c < k; c++) { let prec = 0; for (let i = 0; i < m; i++) { const v = a[c + i * k] & mask; let d = delta ? (v - prec) & mask : v; prec = v; if (d >= moitie) d -= mask + 1;
    const zz = ((d << 1) ^ (d >> 31)) & mask, j = o + c * m + i; brut[j] = zz & 255; if (bits === 16) brut[j + n] = zz >> 8; } } });
const b64 = zlib.deflateRawSync(Buffer.from(brut), { level: 9 }).toString('base64'), avant = fs.statSync('src/crowd-data.ts').size, tete = fs.readFileSync('src/crowd-data.ts', 'utf8').split('\n').filter(l => l.startsWith('//') && !l.includes('foule_tete'));
fs.writeFileSync('src/crowd-data.ts', [...tete, '// Cheveux : coques posées sur ceux des têtes sculptées, tools/humans/foule_tete.mjs (T1232).', `export const CROWD_LOD = ${JSON.stringify({ modeles, segs, taille })};`, `export const CROWD_BIN = '${b64}';`, ''].join('\n'));
console.log('fichier', avant, '→', fs.statSync('src/crowd-data.ts').size);
