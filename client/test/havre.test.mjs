// T387 : la gare et l'hôtel du lieu `havre`, sur le paquet livré. Les règles communes sont dans `lieu-banc.mjs`.
import fs from 'node:fs';
import zlib from 'node:zlib';
import { expect, it } from 'vitest';
import { foot } from '../src/tuning';
import { charger, controler, preparer } from './lieu/index.mjs';

const { cat, paquet } = await charger('havre'), { G, g } = preparer(cat, paquet);
/** Point de la rue : `s` m après la porte le long de son axe, `t` m à droite. */
const rue = (s, t) => [cat.x + cat.nx * s + cat.ny * t, cat.y + cat.ny * s - cat.nx * t];

it('deux frontons d\'horloge au-dessus de 32 m, celui de l\'est dans l\'axe de la rue à 1 m près', () => {
  const hauts = [];
  for (const m of paquet.mailles.filter(m => /^havre-pierre/.test(m.nom))) {
    const p = m.att.position.a;
    for (let i = 0; i < p.length; i += 3) if (p[i + 1] > 32) { const dx = p[i] - cat.x, dy = -p[i + 2] - cat.y; if (dx * cat.nx + dy * cat.ny > 190) hauts.push(dx * cat.ny - dy * cat.nx); }
  }
  const est = hauts.filter(t => t > -40), ouest = hauts.filter(t => t <= -40), moyen = l => l.reduce((a, b) => a + b, 0) / l.length;
  expect(est.length).toBeGreaterThan(2); expect(ouest.length).toBeGreaterThan(2);
  expect(Math.abs(moyen(est))).toBeLessThan(1);
  expect(moyen(ouest)).toBeGreaterThan(-170); expect(moyen(ouest)).toBeLessThan(-155);
});

it('on fait le tour de l\'hôtel à pied, et on ne le traverse pas', () => {
  const lu = (s, t) => g[G.c(...rue(s, t))];
  for (const [s, t] of [[152, -80], [180, -130], [204, -80], [180, -27]]) expect(lu(s, t), `${s}, ${t}`).toBe(2);
  expect(lu(180, -80)).toBe(0);
});

it('aucun arbre : il n\'y en a pas en vrai', () => expect(paquet.inst.map(i => i.nom).sort()).toEqual(['i-bulle-dedans', 'i-corbeille-fil', 'i-horloges', 'i-ouvrants', 'i-potelet', 'i-valises']));

it('les portes du centre de la gare sont renfoncées de 0,45 m ou plus dans des murs texturés (T388)', () => {
  // repère de la façade : pied en (0,5 ; 214,4) du lieu, tourné de 1,84° ; le centre avance de 1,25 m
  const a = (34.7 + 1.84) * Math.PI / 180, c0 = 34.7 * Math.PI / 180, X = -43 + 0.5 * Math.cos(c0) - 214.4 * Math.sin(c0), Y = 1063 + 0.5 * Math.sin(c0) + 214.4 * Math.cos(c0);
  const plans = new Map();
  for (const m of paquet.mailles.filter(m => /^(havre-(murs|verre)|loin-lazare-verre)/.test(m.nom))) {
    const v = m.att.position.a;
    for (let i = 0; i < v.length; i += 3) {
      const x = v[i] - X, y = -v[i + 2] - Y, s = x * Math.cos(a) + y * Math.sin(a), d = y * Math.cos(a) - x * Math.sin(a);
      if (s > -119 && s < -45 && v[i + 1] < 0.1 && d < 0) { const k = Math.round(d * 20) / 20; plans.set(k, (plans.get(k) ?? 0) + 1); }
    }
  }
  expect(plans.get(-1.25) ?? 0).toBeGreaterThanOrEqual(30);
  expect(plans.get(-0.75) ?? 0).toBeGreaterThanOrEqual(30);
});

// ---------------------------------------------------------------- T453 : verre percé qui reflète, œuvres des deux cours
/** Point du lieu (x à droite, y vers la gare) dans le jeu. */
const lieu = (x, y) => { const a = 34.7 * Math.PI / 180; return [cat.x + x * Math.cos(a) - y * Math.sin(a), cat.y + x * Math.sin(a) + y * Math.cos(a)]; };
/** Distances, le long du rayon (x, y, z) → (dx, dy), des faces tournées vers l'œil dans les maillages retenus. */
function percees(garde, o, d) {
  const r = [];
  for (const m of paquet.mailles.filter(m => !m.modele && garde(m))) {
    const p = m.att.position.a, P = i => [p[i * 3], -p[i * 3 + 2], p[i * 3 + 1]];
    for (let k = 0; k < m.idx.length; k += 3) {
      const [a, b, c] = [P(m.idx[k]), P(m.idx[k + 1]), P(m.idx[k + 2])], u = b.map((v, i) => v - a[i]), v = c.map((q, i) => q - a[i]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const s = n[0] * d[0] + n[1] * d[1]; if (s > -1e-9) continue;
      const t = (n[0] * (a[0] - o[0]) + n[1] * (a[1] - o[1]) + n[2] * (a[2] - o[2])) / s; if (t < 0) continue;
      const q = [o[0] + d[0] * t, o[1] + d[1] * t, o[2]], w = (e, f) => { const x = f.map((h, i) => h - e[i]), y = q.map((h, i) => h - e[i]); return (x[1] * y[2] - x[2] * y[1]) * n[0] + (x[2] * y[0] - x[0] * y[2]) * n[1] + (x[0] * y[1] - x[1] * y[0]) * n[2]; };
      if (w(a, b) >= 0 && w(b, c) >= 0 && w(c, a) >= 0) r.push(t);
    }
  }
  return r.sort((x, y) => x - y);
}

it('par les portes du centre, on voit l\'image de l\'immeuble d\'en face 18 m derrière le verre, et aucun mur devant elle (T453)', () => {
  const a = (34.7 + 1.84) * Math.PI / 180, d = [-Math.sin(a), Math.cos(a)], b = 1.84 * Math.PI / 180;
  for (const i of [2, 7, 12]) {
    const s = -119.5 + (i + 0.5) * 75.1 / 15, x = 0.5 + (s + 0.3) * Math.cos(b) + 3 * Math.sin(b), y = 214.4 + (s + 0.3) * Math.sin(b) - 3 * Math.cos(b), o = [...lieu(x, y), 2];
    const verre = percees(m => m.nom === 'havre-verre' || m.nom === 'loin-lazare-verre', o, d), murs = percees(m => m.nom !== 'havre-verre' && m.nom !== 'loin-lazare-verre', o, d);
    expect(verre.length, `baie ${i}`).toBeGreaterThanOrEqual(2);
    expect(verre[0]).toBeCloseTo(2.25, 1); expect(verre[1] - verre[0]).toBeCloseTo(18.25, 1);
    expect(murs.filter(t => t < verre[1])).toEqual([]);
    // témoin : à travers un trumeau, c'est la pierre qui arrête
    const p = percees(m => /^havre-(murs|pierre)/.test(m.nom), [o[0] + Math.cos(a) * 2.5, o[1] + Math.sin(a) * 2.5, 2], d);
    expect(p[0]).toBeLessThan(2);
  }
});

it('les deux œuvres sont à leur place : on en fait le tour à pied, on ne les traverse pas, et elles restent dessinées au loin (T453)', () => {
  const sans = preparer(cat, { ...paquet, sim: { ...paquet.sim, solides: paquet.sim.solides.filter(s => s.z < 5.5 || s.tag !== 'zone-pavillon') } });
  for (const [nom, x, y, r, haut] of [['horloges', 6.7, 181, 1.3, 6], ['valises', -164.5, 172, 2.9, 5.9]]) {
    const c = lieu(x, y), lu = (k, p) => k.g[k.G.c(...p)];
    for (let i = 0; i < 16; i++) expect(lu({ G, g }, lieu(x + r * Math.cos(i * Math.PI / 8), y + r * Math.sin(i * Math.PI / 8))), `${nom}, ${i}`).toBe(2);
    expect(lu({ G, g }, c)).toBe(0); expect(lu(sans, c), 'témoin : sans son solide, on passe').toBe(2);
    const lot = paquet.inst.find(i => i.nom === `i-${nom}`); expect(lot.niveaux).toEqual([['', 24]]); expect(Math.hypot(lot.poses[0] - c[0], -lot.poses[2] - c[1])).toBeLessThan(0.02);
    let n = 0, h = 0;
    for (const m of paquet.mailles.filter(m => !m.modele)) { const p = m.att.position.a; for (const i of m.idx) if (Math.hypot(p[i * 3] - c[0], -p[i * 3 + 2] - c[1]) < 2.4 && p[i * 3 + 1] > 1.8) { n++; h = Math.max(h, p[i * 3 + 1]); } }
    expect(n / 3).toBeGreaterThan(200); expect(Math.abs(h - haut)).toBeLessThan(0.5);
  }
});

it('aucun toit d\'abri à la hauteur de la caméra à pied : elle entrerait dans son épaisseur (T557)', () => {
  let toits = 0; const bas = [];
  for (const m of paquet.mailles.filter(m => /^havre-mobilier/.test(m.nom))) {
    const p = m.att.position.a, S = k => [p[3 * k], p[3 * k + 2], p[3 * k + 1]];
    for (let i = 0; i < m.idx.length; i += 3) {
      const [a, b, c] = [0, 1, 2].map(k => S(m.idx[i + k])), aire = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / 2;
      // les dalles des six abris : 4,6 m sur 1,6, deux triangles de 3,68 m² par face
      if (Math.max(a[2], b[2], c[2]) - Math.min(a[2], b[2], c[2]) > 0.01 || Math.abs(aire - 3.68) > 0.05 || a[2] < 1.5 || a[2] > 4) continue;
      toits++; if (Math.abs(a[2] - foot.camHeight) < 0.3) bas.push(a[2]);
    }
  }
  expect(toits).toBe(24); expect(bas).toEqual([]);
});

// T662 : de la place pour le raccord à l'est. Cinq petits maillages sont versés dans leur voisin de même matériau (`fondre` de la fiche) :
// les mêmes triangles, cinq appels de moins. Le paquet v13 échoue aux deux cas (38 appels ; murs, murs-dos, volumes et relief des boutiques à part).
it('T662 : un seul maillage par matériau, ordre et portée, hors les deux que leur poids garde coupés derrière la caméra', () => {
  const lots = new Map();
  for (const m of paquet.mailles.filter(m => !m.modele && !/^(repli-|loin-(amsterdam|lazare|pepiniere)-|porte(-amsterdam|-lazare|-pepiniere)?$)/.test(m.nom))) { const k = `${m.mat}/${m.ordre}/${m.portee ?? 0}`; lots.set(k, [...(lots.get(k) ?? []), m]); }
  const coupes = [...lots.values()].filter(l => l.length > 1);
  expect(coupes.map(l => l.map(m => m.nom).sort().join('+')).sort()).toEqual(['havre-murs-ombre-a+havre-murs-ombre-b', 'havre-pierre-a+havre-pierre-b']);
  // une moitié gardée à part pèse plus que toutes celles qu'on a versées (la plus lourde : 1 065 triangles)
  for (const l of coupes) for (const m of l) expect(m.tri, m.nom).toBeGreaterThan(1065);
  // le mobilier est d'un seul tenant et sa boîte couvre le lieu : sa portée de 200 m n'en ôte rien nulle part où l'on marche
  const mob = paquet.mailles.filter(m => /^havre-mobilier/.test(m.nom)); expect(mob.map(m => m.nom)).toEqual(['havre-mobilier2']);
  const P = mob[0].att.position.a, b = [Infinity, -Infinity, Infinity, -Infinity];
  for (let i = 0; i < P.length; i += 3) { b[0] = Math.min(b[0], P[i]); b[1] = Math.max(b[1], P[i]); b[2] = Math.min(b[2], -P[i + 2]); b[3] = Math.max(b[3], -P[i + 2]); }
  let loin = 0;
  for (let c = 0; c < g.length; c++) if (g[c] === 2) loin = Math.max(loin, Math.hypot(Math.max(b[0] - G.x(c), 0, G.x(c) - b[1]), Math.max(b[2] - G.y(c), 0, G.y(c) - b[3])));
  expect(loin).toBeLessThan(0.8 * mob[0].portee);
});
it('T662, T668b, T708 : 44 appels au pire endroit, raccords à amsterdam, à lazare et à pepiniere compris (39 sans le dernier, exception écrite)', () => {
  const r = controler(preparer(cat, paquet), ['budget-appels'])['budget-appels'];
  expect(r.valeur).toBeLessThanOrEqual(44);
});

// T663 : ce que l'aire ne voit de nulle part (relevé `tools/lieux/havre/caches.txt`, fait par `caches.py havre` et sa contre-épreuve) n'est plus dans
// le paquet. Le paquet v14 échoue aux deux cas : il porte les 402 triangles du relevé et compte 59 806 triangles au pire.
it('T663 : aucun triangle bâti du paquet n\'est dans le relevé des triangles jamais vus', () => {
  const brut = Buffer.from(fs.readFileSync(new URL('../../tools/lieux/havre/caches.txt', import.meta.url), 'utf8'), 'base64');
  const clefs = new Set(new Uint32Array(brut.buffer, brut.byteOffset, brut.length / 4));
  expect(clefs.size).toBeGreaterThan(300);
  const gardes = JSON.parse(fs.readFileSync(new URL('../../tools/lieux/havre/fiche.json', import.meta.url), 'utf8')).paquet.style.caches.garde;
  let restes = 0, vus = 0;
  for (const m of paquet.mailles.filter(m => !m.modele && /^(vcFlat|z-mur|z-monument)/.test(m.mat) && !/^(repli|loin|porte)/.test(m.nom))) {
    const P = m.att.position.a, I = m.idx, q = new Int32Array(9);
    for (let t = 0; t < I.length; t += 3) {
      for (let k = 0; k < 3; k++) for (let c = 0; c < 3; c++) q[3 * k + c] = Math.round(P[3 * I[t + k] + c] * 128);
      vus++; if (!clefs.has(zlib.crc32(new Uint8Array(q.buffer)))) continue;
      const x = (q[0] + q[3] + q[6]) / 384, y = -(q[2] + q[5] + q[8]) / 384;
      if (!gardes.some(([x0, y0, x1, y1]) => x > x0 && x < x1 && y > y0 && y < y1)) restes++;
    }
  }
  // T668, T971 : ceux des boîtes `style.caches.garde` restent (porte d'amsterdam ouverte, autocars reculés depuis le relevé)
  expect(vus).toBeGreaterThan(40000); expect(restes).toBe(0);
});
it('T663, T668b, T708, T731, T737 : 59 867 triangles au pire endroit, raccords à amsterdam, à lazare et à pepiniere compris (59 622 sans le dernier ; 80 de plus pour les murs partagés au bord des trois devantures proches)', () => {
  const r = controler(preparer(cat, paquet), ['budget-triangles'])['budget-triangles'];
  expect(r.valeur).toBeLessThanOrEqual(59867);
});
