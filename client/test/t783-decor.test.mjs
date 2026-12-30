// T783, étape 4 : arbres, mobilier et bateaux de `bourbon`. Couronnes au-dessus des têtes, passage libre à la porte ouest, bancs au devant libre, péniches sur l'eau.
import { beforeAll, expect, it } from 'vitest';
import { charger } from './lieu/index.mjs';

const OUEST = [-264.7, -451.3], SORTIE = [-0.88478, -0.46601];
let p, solides, feuilles, arbres;
const suite = (P, n) => Array.from({ length: P.length / n }, (_, i) => [...P.slice(i * n, i * n + n)]);
const sortie = (x, y) => { const dx = x - OUEST[0], dy = y - OUEST[1]; return [dx * SORTIE[0] + dy * SORTIE[1], dx * SORTIE[1] - dy * SORTIE[0]]; };

beforeAll(async () => {
  p = (await charger('bourbon', true, process.env.T783_PAQUET && { fichier: process.env.T783_PAQUET, version: Number(process.env.T783_VERSION) })).paquet;
  solides = p.sim.solides; arbres = suite(p.inst.find(i => i.nom === 'platanes').poses, 5).map(([x, , z, , e]) => [x, -z, e]);
  feuilles = suite(p.mailles.find(m => m.nom === 'bourbon-platanes').att.position.a, 3).map(([x, h, z]) => [x, -z, h]);
});

it('les arbres du relevé, deux fois plus qu’avant, à des tailles différentes', () => {
  expect(arbres.length).toBeGreaterThan(80); const e = arbres.map(a => a[2]); expect(Math.max(...e) / Math.min(...e)).toBeGreaterThan(1.6);
});

it('chaque tronc porte sa couronne, dont le bas laisse passer la caméra ; plus haut devant la porte ouest', () => {
  for (const [x, y, e] of arbres) {
    const f = feuilles.filter(q => q[2] > 2 && Math.hypot(q[0] - x, q[1] - y) < 5.5 * e), bas = Math.min(...f.map(q => q[2])), porte = Math.hypot(x - OUEST[0], y - OUEST[1]) < 40;
    expect(f.length, `${x} ; ${y}`).toBeGreaterThan(12); expect(bas, `${x} ; ${y}`).toBeGreaterThan(porte ? 6.9 : 4.2);
  }
});

it('rien ne ferme le passage de la porte ouest, et des bacs le bordent des deux côtés', () => {
  const pres = solides.filter(s => /arbre|jardiniere|banc|borne|reverbere|corbeille/.test(s.tag) && s.hw < 2 && s.hh < 2).map(s => [s, ...sortie(s.x, s.y)]).filter(([, d]) => d < -1.5 && d > -28);
  expect(pres.length).toBeGreaterThan(8);
  for (const [s, , t] of pres) expect(Math.abs(t), `${s.tag} ${s.x} ; ${s.y}`).toBeGreaterThan(6.9);
  const bacs = pres.filter(([s]) => s.tag === 'zone-jardiniere' && s.hh > 1 && s.hh < 1.3); expect(bacs.some(b => b[2] > 0)).toBe(true); expect(bacs.some(b => b[2] < 0)).toBe(true);
});

it('bancs vers le fleuve : personne n’est assis dans un tronc ni dans un poteau', () => {
  const bancs = p.vie.mobilier.filter(m => m[0] === 'banc'); expect(bancs.length).toBeGreaterThan(9);
  for (const [, x, y, h] of bancs) for (const k of [0.8, 1.5]) for (const t of [-0.5, 0, 0.5]) {
    const a = x + Math.cos(h) * k - Math.sin(h) * t, b = y + Math.sin(h) * k + Math.cos(h) * t;
    for (const s of solides) { const c = s.ca ?? 1, q = s.sa ?? 0, u = (a - s.x) * c + (b - s.y) * q, v = -(a - s.x) * q + (b - s.y) * c; expect(Math.abs(u) < s.hw + 0.25 && Math.abs(v) < s.hh + 0.25, `banc ${x} ; ${y} contre ${s.tag}`).toBe(false); }
  }
});

it('réverbères des deux côtés du quai, effacés devant la caméra, deux niveaux', () => {
  const i = p.inst.find(q => q.nom === 'i-reverbere'); expect(i.mat).toBe('vcFlat-efface'); expect(i.niveaux[0]).toEqual(['reverbere-loin', 40]); expect(i.poses.length / 5).toBeGreaterThan(18);
});

it('trois péniches au ras de l’eau, au nord du quai, leur timonerie plus haute que la chaussée', () => {
  const m = p.mailles.filter(q => /mobilier/.test(q.nom)).flatMap(q => suite(q.att.position.a, 3)).map(([x, h, z]) => [x, -z, h]);
  for (const x of [-113, -158, -213]) { const b = m.filter(q => Math.abs(q[0] - x) < 16 && q[2] < -1.8 && q[2] > -3); expect(b.length, `coque ${x}`).toBeGreaterThan(8); const haut = Math.max(...m.filter(q => Math.abs(q[0] - x) < 19 && q[1] > Math.min(...b.map(v => v[1])) + 2.2 && b.some(v => Math.hypot(v[0] - q[0], v[1] - q[1]) < 3)).map(q => q[2])); expect(haut).toBeGreaterThan(1.4); }
});

const triangles = m => { const P = suite(m.att.position.a, 3); return suite(m.idx.a ?? m.idx, 3).map(t => t.map(i => P[i])); };

// B1199, puis T789 : l'immeuble inventé du bout ouest n'existe plus. Ce que chaque lieu montre de l'autre porte fermée doit couvrir le même
// ciel que l'autre lieu ouvert : ni mur en trop, ni jour au travers. Feuillages et copies à part (leur image est ajourée).
// Ce que chacun montre de l'autre ; les ifs du jardin de l'hôtel, des copies là-bas, sont dans les volumes de la vue : on les pose.
const LOIN = { bourbon: { esplanade: /^loin-esplanade-/ }, esplanade: { bourbon: /^repli-/, invalides: /^loin-invalides-/ }, invalides: { esplanade: /^repli-/ } };
const ifs = q => {
  const i = q.inst.find(v => v.nom === 'ifs'); if (!i) return [];
  const m = q.mailles.find(v => v.nom === 'if-loin'), P = suite(m.att.position.a, 3), a = [];
  for (const [x, h, z, r, e] of suite(i.poses, 5)) { const c = Math.cos(r) * e, s = Math.sin(r) * e; for (const [u, v, w] of P) a.push(u * c + w * s + x, v * e + h, -u * s + w * c + z); }
  const I = [...(m.idx.a ?? m.idx)], n = P.length; return [{ nom: 'ifs', att: { position: { a } }, idx: Array.from({ length: a.length / 3 / n }, (_, k) => I.map(v => v + k * n)).flat() }];
};
/** Par colonne d'un demi-degré, de -24° à 24° autour de `cap`, les hauteurs d'œil (0,1°, de -4° à 30°) couvertes par la face des triangles. */
function couvert(mailles, [ox, oy], cap) {
  const T = mailles.filter(m => !m.modele && !/feuille|platane|arbre|tilleul|porte|sol$|fond$|seine/.test(m.nom)).flatMap(triangles), N = 340, col = [];
  for (let d = -24; d <= 24; d += 0.5) {
    const c = Math.cos(cap + d * Math.PI / 180), s = Math.sin(cap + d * Math.PI / 180), pris = new Uint8Array(N);
    for (const t of T) {
      const q = t.map(([x, h, z]) => [(x - ox) * c + (-z - oy) * s, -(x - ox) * s + (-z - oy) * c, h - 2.2]), bords = [];
      for (let i = 0; i < 3; i++) { const a = q[i], b = q[(i + 1) % 3]; if (a[1] > 0 !== b[1] > 0) { const k = a[1] / (a[1] - b[1]); bords.push([a[0] + k * (b[0] - a[0]), a[2] + k * (b[2] - a[2])]); } }
      if (bords.length < 2 || bords[0][0] < 3 || bords[1][0] < 3) continue;
      const [a, b, e] = q, n = [(b[1] - a[1]) * (e[2] - a[2]) - (b[2] - a[2]) * (e[1] - a[1]), (b[2] - a[2]) * (e[0] - a[0]) - (b[0] - a[0]) * (e[2] - a[2]), (b[0] - a[0]) * (e[1] - a[1]) - (b[1] - a[1]) * (e[0] - a[0])];
      if (n[0] * a[0] + n[1] * a[1] + n[2] * a[2] >= 0) continue;
      const g = bords.map(([r, h]) => (Math.atan2(h, r) * 180 / Math.PI + 4) * 10).sort((x, y) => x - y);
      for (let i = Math.max(0, Math.ceil(g[0])); i <= Math.min(N - 1, g[1]); i++) pris[i] = 1;
    }
    col.push(pris);
  }
  return col;
}
/** Degrés de ciel, en moyenne par colonne, où l'image porte fermée et l'image porte ouverte ne s'accordent pas. */
function ecart(ici, la, nomIci, nomLa, oeil, cap) {
  const F = couvert([...ici.mailles, ...ifs(ici)], oeil, cap), O = couvert([...ici.mailles.filter(m => !LOIN[nomIci][nomLa].test(m.nom)), ...ifs(ici), ...la.mailles.filter(m => !LOIN[nomLa][nomIci].test(m.nom)), ...ifs(la)], oeil, cap);
  return F.reduce((s, f, k) => s + f.reduce((n, v, i) => n + (v !== O[k][i]), 0), 0) / 10 / F.length;
}
it.each([100, 75, 56])('B1199, T789 : à %i m de la porte, porte fermée ou ouverte, les mêmes façades montent aussi haut, dans les deux sens', async d => {
  const e = (await charger('esplanade', true, process.env.T789_PAQUET && { fichier: process.env.T789_PAQUET, version: Number(process.env.T789_VERSION) })).paquet, cap = Math.atan2(SORTIE[1], SORTIE[0]);
  const aller = ecart(p, e, 'bourbon', 'esplanade', [OUEST[0] - d * SORTIE[0], OUEST[1] - d * SORTIE[1]], cap), retour = ecart(e, p, 'esplanade', 'bourbon', [OUEST[0] + d * SORTIE[0], OUEST[1] + d * SORTIE[1]], cap + Math.PI);
  // mesuré : 0,06 à 1,00° en moyenne ; avec l'ancienne vue (bourbon v11, esplanade v9), 2,79 à 5,80°
  for (const [n, q] of Object.entries({ aller, retour })) expect(q, n).toBeLessThan(1.5);
});

// La porte sud : la façade nord de l'hôtel, ses pavillons, le dôme et le jardin d'un côté, l'aérogare et les fronts de l'esplanade de l'autre.
it.each([100, 75, 56])('T789 : à %i m de la porte des Invalides, porte fermée ou ouverte, le même ciel, dans les deux sens', async d => {
  const lire = async (n, f, v) => (await charger(n, true, f && { fichier: f, version: Number(v) })).paquet, [X, Y] = [-196, -975.2], n = [0.365, -0.931];
  const e = await lire('esplanade', process.env.T789_PAQUET, process.env.T789_VERSION), i = await lire('invalides', process.env.T789_HOTEL, process.env.T789_HOTEL_VERSION), cap = Math.atan2(n[1], n[0]);
  const aller = ecart(e, i, 'esplanade', 'invalides', [X - d * n[0], Y - d * n[1]], cap), retour = ecart(i, e, 'invalides', 'esplanade', [X + d * n[0], Y + d * n[1]], cap + Math.PI);
  // mesuré : 0,07 à 0,92° ; avec les anciens paquets (esplanade v10, invalides v5), 6,68 à 7,78° à l’aller
  for (const [k, q] of Object.entries({ aller, retour })) expect(q, k).toBeLessThan(1.5);
});
