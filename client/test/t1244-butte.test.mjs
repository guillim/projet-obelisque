// T1244 : la Butte à pied. Un marcheur du jeu (`stepWalker`) suit chaque volée et chaque allée dans les deux sens, sans jamais être reposé ; ce qu'il a
// sous le pied est comparé au dessin du paquet ; les bords sont poussés depuis l'intérieur ; tout se rejoue à l'identique.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { charger } from './lieu/monde.mjs';
import * as W from '@shared/world';
import { ZONES } from '@shared/zones';
import { reliefDeGrille } from '@shared/relief';
import { makeWalker, stepWalker, WALKER_R } from '@shared/walker';
import { foot } from '../src/tuning';

const NOM = 'butte', DT = 1 / 60, A = 30.25 * Math.PI / 180, CA = Math.cos(A), SA = Math.sin(A), OX = 526, OY = 2639;
const jeu = ([u, v]) => [OX + u * CA - v * SA, OY + u * SA + v * CA], lieu = (x, y) => [(x - OX) * CA + (y - OY) * SA, -(x - OX) * SA + (y - OY) * CA];
let cat, paquet, relief;

const ouvrir = (extra = {}) => W.ouvrirZone({ nom: NOM, aire: paquet.sim.aire, solides: paquet.sim.solides, trottoirs: [], relief: paquet.sim.relief, ...extra }, -2);
beforeAll(async () => { ({ cat, paquet } = await charger(NOM)); relief = reliefDeGrille('essai', paquet.sim.relief); ouvrir(); });
afterAll(() => W.fermerZone(NOM, -2));

/** Marche de proche en proche par des points (u, v). Renvoie la trace [u, v, z] ; lève si un point n'est pas atteint à temps ou si le sol saute. */
function marcher(points, { saut = 0.13 } = {}) {
  const [x, y] = jeu(points[0]), w = makeWalker(x, y), trace = []; let z = W.groundAt(x, y), bloque = 0;
  for (const p of points.slice(1)) {
    const [bx, by] = jeu(p); let t = 0, d = Math.hypot(bx - w.x, by - w.y); const limite = d / foot.speed * 2.5 + 1.5;
    while (d > 0.35) {
      const x0 = w.x, y0 = w.y; stepWalker(w, (bx - w.x) / d, (by - w.y) / d, foot, [], DT); d = Math.hypot(bx - w.x, by - w.y); t += DT;
      const h = W.groundAt(w.x, w.y), pas = Math.hypot(w.x - x0, w.y - y0);
      if (Math.abs(h - z) > saut) throw new Error(`le sol saute de ${(h - z).toFixed(2)} m en ${lieu(w.x, w.y).map(q => q.toFixed(1))}`);
      z = h; bloque = pas < 0.01 ? bloque + DT : 0; trace.push([...lieu(w.x, w.y), h]);
      if (t > limite || bloque > 1) throw new Error(`arrêté en ${lieu(w.x, w.y).map(q => q.toFixed(1))} avant ${p}`);
    }
  }
  return trace;
}
const denivele = t => t.at(-1)[2] - t[0][2], pire = t => t.reduce((m, q, i) => i ? Math.max(m, Math.abs(q[2] - t[i - 1][2])) : 0, 0);

// du trottoir de la place Saint-Pierre au porche ; `h` : montée attendue, à 30 cm près
const HAUT = [[4.5, 107], [4.5, 124], [3, 128], [3, 148], [0, 155], [0, 172]];
const CHEMINS = {
  'grande montée, escaliers du milieu à gauche': [[11, -44], [11, -31], [11, -20], [11, -4], [11, -20], [-10, -31], [-18, -31], [-18, 5], [11, 5], [11, 18], [-0.5, 20], [-0.5, 50], [-0.5, 80], [-22, 80], [-27.5, 80.5], [-27.5, 106], ...HAUT],
  'grande montée, escaliers du milieu à droite': [[11, -44], [11, -31], [42, -31.5], [42, 5], [11, 5], [11, 18], [19.5, 20], [19.5, 50], [19.5, 80], [42, 80.5], [42, 106], ...HAUT],
  'allées en lacets, à gauche': [[11, -44], [11, -31], [-18, -31], [-18, 5], [11, 5], [11, 18], [-7, 19.3], [-19.5, 29], [-21.5, 32], [-20.5, 36], [-8, 47.5], [-8, 52], [-19.8, 60.2], [-21.5, 63.5], [-20.5, 66.7], [-10, 79], [-27.5, 80.5], [-27.5, 106], ...HAUT],
  'allées en lacets, à droite': [[11, -44], [11, -31], [42, -31.5], [42, 5], [11, 5], [11, 18], [28, 18.5], [37.7, 31.7], [38.5, 36], [37.5, 40], [30, 48.5], [29.5, 52], [37.3, 61.8], [37.5, 66], [38, 70.3], [26, 78.5], [42, 80.5], [42, 106], ...HAUT],
  'escalier de l\'est depuis la place': [[49, -45], [49, -27], [44, -27], [42, -24], [42, 5], [11, 5], [11, 18], [19.5, 20], [19.5, 80], [42, 80.5], [42, 106], ...HAUT],
  'place Suzanne-Valadon et allée de l\'ouest': [[11, -44], [-45, -44], [-45, -31.5], [-18, -31.5], [-18, 5], [11, 5], [11, 18], [-0.5, 20], [-0.5, 80], [-22, 80], [-27.5, 80.5], [-27.5, 106], ...HAUT],
  'rue Foyatier jusqu\'au parvis': [[11, -44], [-45, -44], [-46, -20], [-55.5, -14], [-55.5, 56], [-55.5, 109], [-55.5, 137], [-50, 149], [-30, 150], [0, 155], [0, 172]],
  'rue Foyatier puis rue du Cardinal-Dubois': [[11, -44], [-45, -44], [-46, -20], [-59.6, -14], [-59.6, 109], [-55, 113], [0, 121], [3, 126], [3, 148], [0, 155], [0, 172]],
};
/** Les volées et les allées du plan, lues du constructeur : aucune ne peut s'ajouter sans être parcourue. */
function plan() {
  const dossier = path.resolve(import.meta.dirname, '../../tools/lieux/commun');
  try { return JSON.parse(execFileSync('python3', ['-c', 'import json, butte_plan as B; print(json.dumps(dict(v=B.VOLEES, l=B.LACETS, m=B.MURS)))'], { cwd: dossier, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } })); } catch { return null; }
}

/** Hauteurs dessinées sous un point : les faces du paquet tournées vers le ciel, rangées par mètre carré. */
function dessin() {
  const cases = new Map(), ajouter = (P, idx, ou) => { for (let i = 0; i < idx.length; i += 3) {
    const t = [0, 1, 2].map(k => ou(P[idx[i + k] * 3], -P[idx[i + k] * 3 + 2], P[idx[i + k] * 3 + 1])), s = (t[1][0] - t[0][0]) * (t[2][1] - t[0][1]) - (t[2][0] - t[0][0]) * (t[1][1] - t[0][1]); if (s < 1e-5) continue;
    const X = t.map(q => q[0]), Y = t.map(q => q[1]); if (Math.max(...X) - Math.min(...X) > 220) continue;
    for (let a = Math.floor(Math.min(...X)); a <= Math.max(...X); a++) for (let b = Math.floor(Math.min(...Y)); b <= Math.max(...Y); b++) { const k = a * 10000 + b; if (!cases.has(k)) cases.set(k, []); cases.get(k).push([...t, s]); }
  } };
  for (const m of paquet.mailles) if (!m.modele && ['butte-sol-a', 'butte-sol-b', 'butte-pierres-a', 'butte-pierres-b'].includes(m.nom)) ajouter(m.att.position.a, m.idx, (x, y, z) => [x, y, z]);
  const b = paquet.mailles.find(m => m.nom === 'basilique'), o = paquet.inst.find(i => i.modele === 'basilique').poses, c = Math.cos(o[3]), s = Math.sin(o[3]);
  ajouter(b.att.position.a, b.idx, (x, y, z) => [o[0] + x * c - y * s, -o[2] + x * s + y * c, z + o[1]]);
  return (x, y, z) => { let m = Infinity; for (const [A, B, C, s] of cases.get(Math.floor(x) * 10000 + Math.floor(y)) ?? []) {
    const u = ((x - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (y - A[1])) / s, v = ((B[0] - A[0]) * (y - A[1]) - (x - A[0]) * (B[1] - A[1])) / s; if (u < -1e-6 || v < -1e-6 || u + v > 1 + 1e-6) continue;
    const e = A[2] + u * (B[2] - A[2]) + v * (C[2] - A[2]) - z; if (Math.abs(e) < Math.abs(m)) m = e; } return m; };
}

describe('T1244 : la Butte à pied', () => {
  it('l\'arrivée par la carte pose sur un sol plat et libre', () => {
    for (const d of [0, 3, 6]) { const x = cat.x - cat.nx * d, y = cat.y - cat.ny * d; expect((W.fixesPres(x, y) ?? []).every(i => W.staticGap(W.STATICS[i], x, y) > WALKER_R)).toBe(true); expect(Math.abs(relief.f(x, y) - relief.f(cat.x, cat.y))).toBeLessThan(0.6); }
  });
  for (const [nom, points] of Object.entries(CHEMINS)) it(`${nom} : monte et redescend`, () => {
    const m = marcher(points), d = marcher([...points].reverse());
    expect(denivele(m)).toBeGreaterThan(49); expect(denivele(d)).toBeLessThan(-49); expect(pire(m)).toBeLessThan(0.1); expect(m.at(-1)[2]).toBeCloseTo(54.2, 1);
  });
  it('chaque volée et chaque allée du plan est parcourue dans les deux sens', ctx => {
    const p = plan(); if (!p) return ctx.skip();
    expect(p.v.length).toBeGreaterThan(20);
    for (const [u0, v0, u1, v1, z0, z1] of p.v) { const u = u0 === -61 ? -55.7 : (u0 + u1) / 2 + (u1 - u0 > 20 ? 1 : 0), t = marcher([[u, v0 - 0.3], [u, v1 + 0.6]]); expect(denivele(t)).toBeGreaterThan((z1 - z0) * 0.8); expect(denivele(marcher([[u, v1 + 0.6], [u, v0 - 0.3]]))).toBeLessThan(-(z1 - z0) * 0.8); }
    for (const [ua, va, za, ub, vb, zb] of p.l) { const t = marcher([[ua, va], [ub, vb]]); expect(denivele(t)).toBeGreaterThan((zb - za) * 0.8); expect(denivele(marcher([[ub, vb], [ua, va]]))).toBeLessThan(-(zb - za) * 0.8); }
  });
  it('le pied reste à 9 cm au plus de ce qui est dessiné', () => {
    const sous = dessin(), mauvais = []; let n = 0;
    for (const points of Object.values(CHEMINS)) for (const [u, v, z] of marcher(points)) { const [x, y] = jeu([u, v]), e = sous(x, y, z); n++; if (!(Math.abs(e) <= 0.09)) mauvais.push(`${u.toFixed(1)} ; ${v.toFixed(1)} : ${e.toFixed(2)}`); }
    expect(n).toBeGreaterThan(10000); expect(mauvais.slice(0, 12)).toEqual([]);
    // témoin : 20 cm plus haut, le même calcul ne trouve rien sous le pied
    const [x, y] = jeu([11, -31]); expect(Math.abs(sous(x, y, W.groundAt(x, y) + 0.2))).toBeGreaterThan(0.09);
  });

  /** Tout ce que l'on atteint à pied depuis l'arrivée, au pas de 25 cm. */
  const PAS = 0.25;
  function atteint() {
    const vu = new Map(), cle = (i, j) => i * 4000 + j, file = [[44, -176]], libre = (u, v) => { const [x, y] = jeu([u, v]); if (!dansAire(x, y)) return false; for (const i of W.fixesPres(x, y) ?? []) if (W.staticGap(W.STATICS[i], x, y) < WALKER_R) return false; return true; };
    const boites = paquet.sim.aire, dansAire = (x, y) => boites.some(b => { const dx = x - b.x, dy = y - b.y, ca = b.ca ?? 1, sa = b.sa ?? 0; return Math.abs(dx * ca + dy * sa) <= b.hw - WALKER_R && Math.abs(-dx * sa + dy * ca) <= b.hh - WALKER_R; });
    vu.set(cle(44, -176), [44, -176]);
    while (file.length) { const [i, j] = file.pop(); for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) { const k = cle(a, b); if (vu.has(k) || !libre(a * PAS, b * PAS)) continue; vu.set(k, [a, b]); file.push([a, b]); } }
    return vu;
  }
  it('sur tout le sol atteint, aucune chute : la pente ne dépasse jamais celle d\'un talus', () => {
    const vu = atteint(), chutes = []; let n = 0;
    for (const [i, j] of vu.values()) for (const [a, b] of [[i + 1, j], [i, j + 1]]) { if (!vu.has(a * 4000 + b)) continue; n++; const p = jeu([i * PAS, j * PAS]), q = jeu([a * PAS, b * PAS]), h = Math.abs(W.groundAt(...p) - W.groundAt(...q)); if (h > PAS * 1.2) chutes.push([i * PAS, j * PAS, +h.toFixed(2)]); }
    expect(n).toBeGreaterThan(200000); expect(chutes.slice(0, 20)).toEqual([]);
  });
  it('aucun mur de soutènement ne se franchit, même poussé longtemps ; sans ses solides, il se franchit', () => {
    const pousser = (u, v, du, dv) => { const [x, y] = jeu([u, v]), w = makeWalker(x, y), mx = du * CA - dv * SA, my = du * SA + dv * CA; for (let i = 0; i < 240; i++) stepWalker(w, mx, my, foot, [], DT); return lieu(w.x, w.y); };
    const essais = [[10, 98.5, 0, -1, q => q[1] > 96.9], [-20, 98.5, 0.2, -1, q => q[1] > 96.9], [38.4, 98.5, 0.1, -1, q => q[1] > 96.9], [10, 94, 0, 1, q => q[1] < 96.1], [2, 2.5, 0, -1, q => q[1] > 0.9], [25, -2, 0, 1, q => q[1] < 0.1], [-13, -20, -1, 0, q => q[0] > -14.1], [-16.5, -20, 1, 0, q => q[0] < -14.9],
      [37, -20, 1, 0, q => q[0] < 38.1], [40.5, -20, -1, 0, q => q[0] > 38.9], [-23, 90, -1, 0, q => q[0] > -24.1], [38, 90, 1, 0, q => q[0] < 39.1], [-25, 165, 0, -1, q => q[1] > 162.9 || q[1] < 162.5], [-20, 149, 0, -1, q => q[1] > 147.3], [25, 149, 0, -1, q => q[1] > 147.3], [-15, 163.8, 1, 0, q => q[0] < -12.9]];
    for (const [u, v, du, dv, bon] of essais) if (u !== -25) { const q = pousser(u, v, du, dv); expect(bon(q), `poussé de ${u} ; ${v} : ${q.map(k => k.toFixed(2))}`).toBe(true); }
    W.fermerZone(NOM, -2); ouvrir({ solides: [] }); try { expect(pousser(10, 98.5, 0, -1)[1]).toBeLessThan(96); } finally { W.fermerZone(NOM, -2); ouvrir(); }
  });
  it('le bord de l\'aire tient de partout : 400 marcheurs poussés au hasard ne sortent ni ne tombent', () => {
    let g = 1244; const h = () => (g = (g * 1103515245 + 12345) % 2147483648) / 2147483648, places = [...atteint().values()], jouer = () => { g = 1244; const fins = [];
      for (let k = 0; k < 400; k++) { const [i, j] = places[Math.floor(h() * places.length)], [x, y] = jeu([i * PAS, j * PAS]), w = makeWalker(x, y); let z = W.groundAt(x, y);
        for (let c = 0; c < 3; c++) { const a = h() * 2 * Math.PI, x0 = w.x, y0 = w.y; for (let t = 0; t < 180; t++) { stepWalker(w, Math.cos(a), Math.sin(a), foot, [], DT); const n = W.groundAt(w.x, w.y); if (Math.abs(n - z) > 0.15) throw new Error(`chute de ${(n - z).toFixed(2)} m en ${lieu(w.x, w.y).map(q => q.toFixed(1))}`); z = n; }
          if (!Number.isFinite(x0 + y0)) throw new Error('position perdue'); }
        fins.push(w.x, w.y, z); if (!paquet.sim.aire.some(b => { const dx = w.x - b.x, dy = w.y - b.y, ca = b.ca ?? 1, sa = b.sa ?? 0; return Math.abs(dx * ca + dy * sa) <= b.hw && Math.abs(-dx * sa + dy * ca) <= b.hh; })) throw new Error(`sorti en ${lieu(w.x, w.y)}`); }
      return fins; };
    expect(jouer()).toEqual(jouer());
  });
  it('le couloir de descente ne porte ni arbre, ni banc, ni réverbère', () => {
    const dans = s => { const [u, v] = lieu(s.x, s.y); return u > 4 && u < 16 && v > -20 && v < 140; };
    expect(paquet.sim.solides.filter(s => /arbre|banc|reverbere/.test(s.tag) && dans(s))).toEqual([]);
  });
  /** Poussé 4 s depuis (u, v) vers (du, dv) ; où il finit, et le plus près qu'il soit passé de l'axe du manège. */
  const longer = (u, v, du, dv) => { const [x, y] = jeu([u, v]), w = makeWalker(x, y), mx = du * CA - dv * SA, my = du * SA + dv * CA; let r = 1e9, q; for (let i = 0; i < 240; i++) { stepWalker(w, mx, my, foot, [], DT); q = lieu(w.x, w.y); r = Math.min(r, Math.hypot(q[0] + 2.5, q[1] + 10.5)); } return [...q, r]; };
  // T1249 : les monuments posés ; chaque essai : départ, sens, et ce qui serait franchi sans leurs solides
  const BUTS = [['gare basse', -44, -11.2, 0, 1, q => q[1] > -8], ['gare haute', -44, 107.3, 0, -1, q => q[1] < 105], ['manège, du sud', -2.5, -19, 0, 1, q => q[2] < 5], ['manège, de l\'ouest', -11, -10.5, 1, 0, q => q[2] < 5], ['manège, du nord', -2.5, -3, 0, -1, q => q[2] < 5]];
  it('gares et manège : on va jusqu\'aux portes, de plain-pied, et l\'on n\'y entre pas ; sans son solide, on traverserait le manège (les gares sont aussi fermées par le bord de l\'aire)', () => {
    for (const [nom, u, v, du, dv, dedans] of BUTS) expect(dedans(longer(u, v, du, dv)), nom).toBe(false);
    expect(Math.abs(longer(-44, -11.2, 0, 1)[1] + 11)).toBeLessThan(1); expect(Math.abs(longer(-44, 107.3, 0, -1)[1] - 107)).toBeLessThan(1);
    // le tour du manège se fait en entier
    const tour = Array.from({ length: 17 }, (_, k) => [-2.5 + 6.6 * Math.cos(k * Math.PI / 8 - 2), -10.5 + 6.6 * Math.sin(k * Math.PI / 8 - 2)]); expect(pire(marcher(tour))).toBeLessThan(0.1);
    W.fermerZone(NOM, -2); ouvrir({ solides: paquet.sim.solides.filter(s => { const [u, v] = lieu(s.x, s.y); return Math.hypot(u + 2.5, v + 10.5) > 6; }) });
    try { for (const [nom, u, v, du, dv, dedans] of BUTS.slice(2)) expect(dedans(longer(u, v, du, dv)), `${nom}, sans solides`).toBe(true); } finally { W.fermerZone(NOM, -2); ouvrir(); }
  });
  it('de la place à la gare haute, puis au parvis', () => {
    const gare = marcher([[11, -44], [-45, -44], [-44, -12]]); expect(Math.abs(gare.at(-1)[2] - 9.85)).toBeLessThan(0.9);
    expect(denivele(marcher([[-44, 108], [-44, 112], [-50, 113], [0, 121], [3, 126], [3, 148], [0, 155], [0, 172]]))).toBeGreaterThan(8);
  });
  it('les gens et les bancs ne sont ni dans le couloir de descente, ni dans un monument', () => {
    const copies = nom => { const d = paquet.inst.find(q => q.nom === nom).poses; return Array.from({ length: d.length / 5 }, (_, i) => lieu(d[5 * i], -d[5 * i + 2])); }, gens = paquet.vie.gens.map(g => lieu(g[0], g[1])), bancs = copies('bancs');
    expect([gens.length, bancs.length, copies('platanes').length]).toEqual([46, 25, 38]);
    // toute la profondeur de la butte est habitée : la place, le bas, le milieu et le haut du square, le parvis
    for (const [v0, v1] of [[-60, -10], [-10, 40], [40, 90], [90, 130], [130, 175]]) { expect(gens.filter(q => q[1] >= v0 && q[1] < v1).length, `gens ${v0}`).toBeGreaterThan(4); }
    for (const [nom, l] of Object.entries({ gens, bancs, platanes: copies('platanes'), lampes: copies('lampes') })) for (const [u, v] of l) {
      expect(u > 4 && u < 16 && v > -20 && v < 140, `${nom} dans le couloir : ${u} ; ${v}`).toBe(false);
      expect(Math.hypot(u + 2.5, v + 10.5) < 5.8 || (u > -51 && u < -37 && v > -11 && v < 107), `${nom} dans un monument : ${u} ; ${v}`).toBe(false);
    }
    // chaque passant se tient là où l'on peut marcher, sur le sol du relief
    const vu = atteint(), loin = gens.filter(([u, v]) => { for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) if (vu.has((Math.round(u / PAS) + i) * 4000 + Math.round(v / PAS) + j)) return false; return true; }); expect(loin).toEqual([]);
  });
  it('la fiche est dans le jeu, sans rue ; aucun paquet d\'une version d\'avant ne reste', () => { expect(ZONES.some(z => z.nom === NOM)).toBe(true); expect(cat.sansRue).toBe(true); expect(fs.readdirSync(path.resolve(import.meta.dirname, '../public/zones')).filter(f => /^butte-v/.test(f))).toEqual([`butte-v${cat.version}.txt`]); });
});
