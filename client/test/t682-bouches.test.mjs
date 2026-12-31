// T682 : les trois passages entre `augustin` et `pepiniere`, les deux lieux montrés, sur les paquets livrés : un sol partout (une bande de 51 cm
// manquait au bout de la rue de l'Arcade et de la rue de Rome), les fronts de la rue de l'Arcade dessinés dès le coin (la moitié n'était à
// personne), et la rue de l'Arcade ouverte aux voitures sur la rue de Rome (une rangée de potelets la barrait).
import { expect, it } from 'vitest';
import fs from 'node:fs';
import { lieu as A } from '@shared/lieux/augustin';
import { lieu as P } from '@shared/lieux/pepiniere';
import { lieu as HV } from '@shared/lieux/havre';
import { CARREFOURS, nomPaquet, ZONES } from '@shared/zones';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';

const lire = async cat => { const t = fs.readFileSync(new URL(`../public/zones/${nomPaquet(cat)}`, import.meta.url), 'utf8'); return lirePaquet(await decompresser(deBase64(t)), cat, t.length); };
const a = A.zone, p = P.zone, PA = await lire(a), PP = await lire(p);
/** Triangles [x, y, z] × 3 des maillages retenus ; `sans` : les coupes que ce voisin montré remplace (rangées à la fin des indices) en moins. */
function triangles(paquet, garde, sans) {
  const r = [];
  for (const m of paquet.mailles) {
    if (m.modele || !garde(m)) continue;
    const q = m.att.position.a; let fin = m.idx.length; const ote = [];
    for (const [cle, n] of [...(m.coupes ?? [])].reverse()) { if (sans && cle.startsWith(sans)) ote.push([fin - n * 3, fin]); fin -= n * 3; }
    for (let k = 0; k < m.idx.length; k += 3) if (!ote.some(([i, j]) => k >= i && k < j)) r.push([0, 1, 2].map(j => { const i = m.idx[k + j]; return [q[i * 3], -q[i * 3 + 2], q[i * 3 + 1]]; }));
  }
  return r;
}
const PORTES = { pepiniere: p, arcade: p.liens.find(l => l.nom === 'arcade'), rome: p.liens.find(l => l.nom === 'rome') };
const dedans = ([u, v, w], x, y) => { const s = (i, j) => (j[0] - i[0]) * (y - i[1]) - (j[1] - i[1]) * (x - i[0]), d = s(u, v), e = s(v, w), f = s(w, u); return (d >= 0 && e >= 0 && f >= 0) || (d <= 0 && e <= 0 && f <= 0); };

it('sol : pas un trou de plus de 5 cm de part et d\'autre de chaque passage, sur toute la largeur de la rue', () => {
  const plat = t => t.every(q => Math.abs(q[2]) < 1);
  const sa = triangles(PA, m => m.nom === 'augustin-sol', 'pepiniere').filter(plat), sp = triangles(PP, m => m.nom === 'pepiniere-sol', 'augustin').filter(plat);
  const trous = (dx, dy) => Object.entries(PORTES).flatMap(([nom, g]) => [-7, -3.5, 0, 3.5, 7].flatMap(l => {
    const r = []; for (let s = -2.025; s < 2; s += 0.05) { const x = g.x + g.nx * s - g.ny * l, y = g.y + g.ny * s + g.nx * l; if (!sa.some(t => dedans(t, x, y)) && !sp.some(t => dedans(t, x - dx, y - dy))) r.push(`${nom} ${l} ${s.toFixed(2)}`); }
    return r.length > 1 ? r : [];
  }));
  expect(trous(0, 0)).toEqual([]);
  // témoin : notre feuille reculée de 51 cm, comme avant
  expect(trous(PORTES.rome.nx * 0.51, PORTES.rome.ny * 0.51).length).toBeGreaterThan(50);
});

it('rue de l\'Arcade : les deux fronts existent du coin du boulevard à 25 m, l\'un ou l\'autre lieu montré à côté', () => {
  const u = [-0.4863, 0.8738], v = [0.8738, 0.4863], g = PORTES.arcade, mur = m => m.mat.startsWith('z-mur');
  /** Surface de façade (m²) par tranche de 4 m et par côté : faces debout tournées vers la rue. */
  const fronts = T => { const r = {}; for (const [q, w, z] of T) {
    const c = [0, 1].map(i => (q[i] + w[i] + z[i]) / 3), e1 = w.map((k, i) => k - q[i]), e2 = z.map((k, i) => k - q[i]);
    const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]], s = Math.hypot(...n) / 2, l = (c[0] - g.x) * v[0] + (c[1] - g.y) * v[1], t = (c[0] - g.x) * u[0] + (c[1] - g.y) * u[1];
    if (Math.abs(n[0] * v[0] + n[1] * v[1]) < 1.8 * s || Math.abs(l) > 9 || t < 0 || t > 25) continue;
    const k = l > 0 ? 'est' : 'ouest'; r[k] = (r[k] ?? 0) + s; } return r; };
  const montre = fronts([...triangles(PP, mur, 'augustin'), ...triangles(PA, mur, 'pepiniere')]), entier = fronts(triangles(PP, mur));
  for (const k of ['est', 'ouest']) { expect(entier[k]).toBeGreaterThan(400); expect(montre[k] / entier[k], `front ${k}`).toBeGreaterThan(0.95); }
});

it('rue de l\'Arcade : une voiture passe de la rue de Rome à la rue de l\'Arcade sans potelet ni bord d\'aire en travers', () => {
  const libre = (x, y, solides, aire) => aire.some(([bx, by, hw, hh, d]) => { const c = Math.cos(d * Math.PI / 180), s = Math.sin(d * Math.PI / 180), dx = x - bx, dy = y - by; return Math.abs(dx * c + dy * s) <= hw - 0.2 && Math.abs(dy * c - dx * s) <= hh - 0.2; })
    && !solides.some(q => { const c = q.ca ?? 1, s = q.sa ?? 0, dx = x - q.x, dy = y - q.y, e = Math.max(0, Math.abs(dx * c + dy * s) - q.hw), f = Math.max(0, Math.abs(dy * c - dx * s) - q.hh); return Math.hypot(e, f) < 1; });
  // l'axe roulé, élargi d'un mètre de chaque côté en plus du rayon des cercles de la voiture
  const route = [[-228, 1056], [-226, 1051.5], [-222, 1044], [-212, 1026]];
  const arrets = (solides, aire) => route.slice(1).flatMap(([x1, y1], k) => { const [x0, y0] = route[k], L = Math.hypot(x1 - x0, y1 - y0), r = []; for (let t = 0; t <= L; t += 0.25) for (const l of [-1, 0, 1]) { const x = x0 + (x1 - x0) * t / L - (y1 - y0) / L * l, y = y0 + (y1 - y0) * t / L + (x1 - x0) / L * l; if (!libre(x, y, solides, aire)) r.push(`${x.toFixed(1)} ${y.toFixed(1)}`); } return r; });
  expect(arrets(PP.sim.solides, p.aire)).toEqual([]);
  // témoins : la rangée d'avant (neuf potelets), puis l'aire d'avant, plus courte de 5,5 m
  const rangee = [...Array(9)].map((_, k) => ({ x: -227.13 + 1.129 * k, y: 1051.49 - 0.519 * k, hw: 0.07, hh: 0.07 }));
  expect(arrets([...PP.sim.solides, ...rangee], p.aire).length).toBeGreaterThan(3);
  expect(arrets(PP.sim.solides, [...p.aire.slice(0, -1), [-207.29, 1017.389, 5, 39, 29.1]]).length).toBeGreaterThan(0);
});

// ------------------------------------------------------------------ T708, corrections de la relecture
const C = p.annexes.find(x => x.voisin === 'havre'), HA = HV.zone, PH = await lire(HA);
const annexe = async (nom, v) => { const t = fs.readFileSync(new URL(`../public/zones/${nom}-v${v}.txt`, import.meta.url), 'utf8'); return lirePaquet(await decompresser(deBase64(t)), { nom, version: v }, t.length); };
/** Aire de mur debout (m²) à moins de `m` m du segment [x0, y0, x1, y1], centres pris entre ses bouts. */
const long = (T, [x0, y0, x1, y1], m = 1.2) => { const L = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / L, uy = (y1 - y0) / L; let s = 0;
  for (const [q, w, z] of T) { const cx = (q[0] + w[0] + z[0]) / 3 - x0, cy = (q[1] + w[1] + z[1]) / 3 - y0, t = cx * ux + cy * uy, d = cx * uy - cy * ux; if (t < 0 || t > L || Math.abs(d) > m) continue;
    const e1 = w.map((k, i) => k - q[i]), e2 = z.map((k, i) => k - q[i]); s += Math.abs((e1[1] * e2[2] - e1[2] * e2[1]) * uy - (e1[2] * e2[0] - e1[0] * e2[2]) * ux) / 2; }
  return s; };
const mur = m => m.mat.startsWith('z-mur');

it('T708 : le front sud de la rue de Rome reste entier jusqu\'à son angle quand le boulevard est montré, et l\'angle a une façade dans les deux états', () => {
  const FRONT = [-139, 1016.9, -129.5, 1013.3], entier = long(triangles(PP, mur), FRONT);
  expect(entier).toBeGreaterThan(100);
  expect(long(triangles(PP, mur, 'augustin'), FRONT) / entier).toBeGreaterThan(0.98);
  // porte fermée, notre pan coupé ; ouverte, celui du boulevard : l'angle est nu si l'un des deux manque
  const ANGLE = [-127.8, 1005, -127.8, 1011];
  expect(long(triangles(PP, mur), ANGLE, 1.8)).toBeGreaterThan(60);
  expect(long([...triangles(PP, mur, 'augustin'), ...triangles(PA, mur, 'pepiniere')], ANGLE, 1.8)).toBeGreaterThan(60);
});

it('T708 : `augustin` montré avec nous ne laisse aucun mur en travers de la cour de Rome', () => {
  const FOND = [-317, 1097, -268, 1109];
  expect(long(triangles(PA, mur, 'pepiniere'), FOND)).toBe(0);
  expect(long(triangles(PA, mur), FOND)).toBeGreaterThan(500);
});

it('T708 : porte de `havre` fermée, la gare est là, et le sol de la place à l\'est de la rue de Rome ne part pas avec le bout fermé', async () => {
  const GARE = [-316.1, 1127.5, -276.4, 1157], vraie = long(triangles(PH, mur, 'pepiniere'), GARE, 3), loin = triangles(await annexe('pepiniere-havre', C.version), m => m.nom.startsWith('loin-havre-mur'));
  expect(vraie).toBeGreaterThan(500);
  expect(long(loin, GARE, 3) / vraie).toBeGreaterThan(0.8);
  const sol = triangles(PP, m => m.nom === 'pepiniere-sol', 'havre').filter(t => t.every(q => Math.abs(q[2]) < 1));
  for (const [x, y] of [[-95, 1022], [-100, 1026], [-90, 1030]]) expect(sol.some(t => dedans(t, x, y)), `${x} ${y}`).toBe(true);
});

it('T708 : `havre` et `augustin` se chargent ensemble autour de nous (sans cela la gare n\'était demandée qu\'à 22 m de sa porte)', () => {
  const nous = CARREFOURS[ZONES.findIndex(z => z.nom === 'pepiniere')].map(k => ZONES[k].nom);
  expect(nous.sort()).toEqual(['augustin', 'havre']);
});
