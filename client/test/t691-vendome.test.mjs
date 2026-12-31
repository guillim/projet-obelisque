// T691 : la vie et le mobilier de la place Vendôme, lus dans le paquet et joués dans la simulation, sans navigateur. Le pied des combles
// est fermé (aucun rayon parti de la place ne passe entre la corniche et l'ardoise), l'ardoise est gris-bleu, les candélabres et les bornes
// sont ceux du relevé, chacun avec son solide ; les passants tiennent toute la profondeur, hors des solides et de la chaussée ; les voitures
// garées ont leur sortie ; une voiture fait le tour de la colonne dans les deux sens, et passe entre la colonne et les fronts.
import { beforeAll, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { charger } from './lieu/index.mjs';

const ST = JSON.parse(fs.readFileSync(new URL('../../tools/lieux/vendome/fiche.json', import.meta.url), 'utf8')).paquet.style, O = ST.ordonnance;
const [CX, CY, CAP] = ST.repere, A = (CAP - 90) * Math.PI / 180, ca = Math.cos(A), sa = Math.sin(A);
const lieu = (x, y) => [(x - CX) * ca + (y - CY) * sa, (y - CY) * ca - (x - CX) * sa];
const jeu = (x, y) => [CX + x * ca - y * sa, CY + x * sa + y * ca];
const Z_EGOUT = 20.5;
let L;
beforeAll(async () => { L = await charger('vendome'); }, 60_000);

/** Triangles du paquet dans le repère du rendu, copies comprises : [ax, ay, az, bx, by, bz, cx, cy, cz]. */
function triangles(paquet, garder) {
  const T = [], modeles = new Map(paquet.mailles.map(m => [m.nom, m]));
  const verser = (m, pose) => {
    const p = m.att.position.a, ix = m.idx, n = ix ? ix.length : p.length / 3, c = pose ? Math.cos(pose[3]) : 1, s = pose ? Math.sin(pose[3]) : 0, k = pose ? pose[4] : 1;
    const pt = v => pose ? [pose[0] + (p[v * 3] * c + p[v * 3 + 2] * s) * k, pose[1] + p[v * 3 + 1] * k, pose[2] + (p[v * 3 + 2] * c - p[v * 3] * s) * k] : [p[v * 3], p[v * 3 + 1], p[v * 3 + 2]];
    for (let i = 0; i < n; i += 3) { const t = [0, 1, 2].flatMap(j => pt(ix ? ix[i + j] : i + j)); if (garder(t)) T.push(t); }
  };
  for (const m of paquet.mailles) if (!m.modele) verser(m);
  for (const c of paquet.inst ?? []) { const m = modeles.get(c.modele); if (m) for (let i = 0; i < c.poses.length; i += 5) verser(m, c.poses.slice(i, i + 5)); }
  return T;
}
/** Le rayon parti de `o` vers `d` touche-t-il le recto d'un triangle ? (Les matières du paquet ne dessinent que le recto.) */
function touche(T, o, d) {
  for (const t of T) {
    const e1x = t[3] - t[0], e1y = t[4] - t[1], e1z = t[5] - t[2], e2x = t[6] - t[0], e2y = t[7] - t[1], e2z = t[8] - t[2];
    const hx = d[1] * e2z - d[2] * e2y, hy = d[2] * e2x - d[0] * e2z, hz = d[0] * e2y - d[1] * e2x, det = e1x * hx + e1y * hy + e1z * hz;
    if (det < 1e-9) continue;
    const sx = o[0] - t[0], sy = o[1] - t[1], sz = o[2] - t[2], u = (sx * hx + sy * hy + sz * hz) / det; if (u < 0 || u > 1) continue;
    const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x, v = (d[0] * qx + d[1] * qy + d[2] * qz) / det; if (v < 0 || u + v > 1) continue;
    if ((e2x * qx + e2y * qy + e2z * qz) / det > 0) return true;
  }
  return false;
}
/** Rayons de l'œil d'un passant (1,6 m) vers le pied du comble de chaque front : ceux qui ne touchent rien voient le ciel. */
function trous(paquet) {
  const out = [];
  O.fronts.forEach(([x0, y0, x1, y1], k) => {
    const l = Math.hypot(x1 - x0, y1 - y0), t = [(x1 - x0) / l, (y1 - y0) / l], n = [t[1], -t[0]];
    const pres = q => { for (let i = 0; i < 9; i += 3) { const [a, b] = lieu(q[i], -q[i + 2]), s = (a - x0) * t[0] + (b - y0) * t[1], e = (a - x0) * n[0] + (b - y0) * n[1]; if (q[i + 1] > 18 && s > -8 && s < l + 8 && e > -16 && e < 5) return true; } return false; };
    const T = triangles(paquet, pres);
    const rendu = (s, e, z) => { const [X, Y] = jeu(x0 + t[0] * s + n[0] * e, y0 + t[1] * s + n[1] * e); return [X, z, -Y]; };
    for (let s = 2.5; s < l - 2.5; s += 0.25) for (let z = Z_EGOUT + 0.05; z < Z_EGOUT + 2.0; z += 0.1) for (const [ds, e] of [[0, 57], [0, 30], [12, 45], [-12, 45]]) {
      const o = rendu(s + ds, e, 1.6), c = rendu(s, 0, z);
      if (!touche(T, o, [c[0] - o[0], c[1] - o[1], c[2] - o[2]])) out.push([k, +s.toFixed(2), +z.toFixed(2), ds, e]);
    }
  });
  return out;
}

describe('toits', () => {
  it('aucun rayon parti de la place ne voit le ciel au pied des combles (fente des frontons, dessous des lucarnes)', () => {
    const t = trous(L.paquet);
    if (t.length) { const par = {}; for (const [k, s, z] of t) (par[k] ??= []).push(`${s}:${z}`); console.log(Object.entries(par).map(([k, v]) => `front ${k} : ${v.length} rayons, ${[...new Set(v)].slice(0, 30).join(' ')}`).join('\n')); }
    expect(t.length).toBe(0);
  }, 120_000);
});

const maille = nom => L.paquet.mailles.find(m => m.nom === nom);
const hauteur = nom => { const p = maille(nom).att.position.a; let h = 0; for (let i = 1; i < p.length; i += 3) h = Math.max(h, p[i]); return h; };
const dansPoly = (p, x, y) => { let d = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) d = !d; return d; };

describe('toits, suite', () => {
  it('l\'ardoise du brisis est gris chaud : au faîte du brisis (24,8 m), le rouge des sommets passe le bleu d\'un dixième au moins', () => {
    // v6 : (86, 82, 84), rapport bleu sur rouge calculé 0,95, lue noire sur capture ; v7 : 1,196 mesuré, lue bleu nuit sous le ciel ;
    // T692, v8 : (104, 98, 94), 0,667 mesuré : entre 0,6 et 0,8, sous les deux versions d'avant
    const m = maille('vendome-pierre'), p = m.att.position.a, c = m.att.color.a; let r = 0, b = 0, n = 0;
    for (let i = 0; i < p.length / 3; i++) if (Math.abs(p[i * 3 + 1] - (Z_EGOUT + 4.3)) < 0.02) { r += c[i * 3]; b += c[i * 3 + 2]; n++; }
    expect(n).toBeGreaterThanOrEqual(20); expect(b / r).toBeGreaterThan(0.6); expect(b / r).toBeLessThan(0.8);
  });
});

describe('mobilier du relevé', () => {
  it('les candélabres noirs à lanternes : plus de 40 copies de 5,9 m, chacune avec son solide, le modèle de loin à la même hauteur', () => {
    // v6 : aucune copie de ce nom
    const c = (L.paquet.inst ?? []).find(i => i.nom === 'i-candelabre'); expect(c).toBeTruthy();
    expect(c.poses.length / 5).toBeGreaterThan(40); expect(c.niveaux).toEqual([['candelabre-loin', 45]]);
    expect(hauteur('candelabre')).toBeGreaterThan(5.85); expect(hauteur('candelabre')).toBeLessThan(5.95); expect(Math.abs(hauteur('candelabre-loin') - hauteur('candelabre'))).toBeLessThan(0.01);
    const S = L.paquet.sim.solides.filter(s => s.tag === 'zone-reverbere');
    for (let i = 0; i < c.poses.length; i += 5) expect(Math.min(...S.map(s => Math.hypot(s.x - c.poses[i], s.y + c.poses[i + 2])))).toBeLessThan(0.05);
  });
  it('les bornes sont les cylindres d\'acier du relevé (0,13 m de demi-largeur), plus de 60, et il ne reste ni kiosque ni colonne d\'affichage', () => {
    // v6 : bornes de pierre à boule noire de 0,2 m, posées tous les 6 m
    // les autres solides de ce nom (arceaux à vélos, barrières) sont plus larges qu'une borne
    const S = L.paquet.sim.solides.filter(s => s.tag === 'zone-borne' && Math.max(s.hw, s.hh) < 0.25); expect(S.length).toBeGreaterThan(60);
    for (const s of S) expect(Math.max(s.hw, s.hh)).toBeLessThan(0.14);
    expect(L.paquet.sim.solides.filter(s => s.tag === 'zone-kiosque').length).toBe(0);
  });
});

describe('gens placés', () => {
  it('un portier devant l\'entrée de l\'hôtel et des gens devant les vitrines, tous sur le dallage', () => {
    // v6 : `vie.gens` vide
    const G = L.paquet.vie.gens; expect(G.length).toBeGreaterThanOrEqual(15);
    const [rang, j0, j1] = O.hotel, [x0, y0, x1, y1] = O.fronts[rang], l = Math.hypot(x1 - x0, y1 - y0), t = [(x1 - x0) / l, (y1 - y0) / l], s = ((j0 + j1) / 2 + 0.45 + 0.5) * l / 27, av = 0.8 + 0.5 + 3.0;
    const [px, py] = jeu(x0 + t[0] * s + t[1] * av, y0 + t[1] * s - t[0] * av);
    expect(Math.min(...G.map(g => Math.hypot(g[0] - px, g[1] - py)))).toBeLessThan(0.05);
    for (const [x, y] of G) expect(L.paquet.sim.trottoirs.some(p => dansPoly(p, x, y)), `(${x} ; ${y}) sur la chaussée`).toBe(true);
  });
});
