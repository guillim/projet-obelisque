// T442 : défauts de décor relevés sur le trajet vers la gare Saint-Lazare, lus dans les paquets (rayons lancés de l'œil du joueur).
import { beforeAll, describe, expect, it } from 'vitest';
import { charger } from './lieu/index.mjs';

let T, H, R, O;
const HORS = /^(porte|repli-)/;
/** Première face touchée depuis l'œil (x, y, z du jeu) au cap et à la hausse donnés (degrés) : { nom, d, z, c } ou `null`, le ciel. */
function rayon(p, [x, y, z], cap, hausse, saute = HORS) {
  const a = cap * Math.PI / 180, e = hausse * Math.PI / 180, D = [Math.cos(a) * Math.cos(e), Math.sin(e), -Math.sin(a) * Math.cos(e)], O = [x, z, -y]; let r = null;
  const cx = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], pt = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2], moins = (u, v) => [u[0] - v[0], u[1] - v[1], u[2] - v[2]];
  for (const m of p.mailles) {
    if (m.modele || saute.test(m.nom)) continue;
    const P = m.att.position.a, C = m.att.color?.a, S = i => [P[3 * i], P[3 * i + 1], P[3 * i + 2]];
    for (let k = 0; k < m.idx.length; k += 3) {
      const A = S(m.idx[k]), e1 = moins(S(m.idx[k + 1]), A), e2 = moins(S(m.idx[k + 2]), A), h = cx(D, e2), det = pt(e1, h);
      if (det < 1e-9) continue;
      const s = moins(O, A), u = pt(s, h) / det; if (u < 0 || u > 1) continue;
      const q = cx(s, e1), v = pt(D, q) / det; if (v < 0 || u + v > 1) continue;
      const t = pt(e2, q) / det; if (t > 0.05 && (!r || t < r.d)) r = { nom: m.nom, d: t, z: O[1] + D[1] * t, c: C ? [0, 1, 2].map(j => C[m.idx[k] * (C.length / (P.length / 3)) + j]) : null };
    }
  }
  return r;
}
/** Mur nu : une face unie de relief là où l'on attend une façade peinte. */
const nu = r => !!r && /pierre|volumes/.test(r.nom) && r.z > 3 && r.z < 18;
const caps = (a, b, n = 24) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);
beforeAll(async () => { [T, H, R, O] = (await Promise.all(['tronchet', 'haussmann', 'havre', 'opera'].map(charger))).map(k => k.paquet); });

describe('T442 : décor du trajet vers la gare', () => {
  it('l’angle arrondi du boulevard a ses façades', () => {
    // T569 : l'angle est la rotonde du siège ; à 25° de hausse on ne voyait que le dessous de son balcon (8,3 m)
    const oeil = [328, 1091, 2.6], vus = caps(-14, 14).map(a => rayon(O, oeil, a, 28)), murs = vus.filter(r => /murs|-est-/.test(r?.nom ?? '')).length;
    expect(vus.filter(nu).length).toBeLessThan(vus.length * 0.35); expect(murs).toBeGreaterThan(vus.length * 0.6);
  });
  it('porte du boulevard fermée : ni fente de ciel vers la rue du Havre, ni pan nu à l’angle de l’est', () => {
    const oeil = [2, 941, 2.6];
    for (const a of caps(103, 111)) for (const h of [0.6, 3]) expect(rayon(T, oeil, a, h, /^(porte|repli-)|feuilles|platanes/), `cap ${a} hausse ${h}`).toBeTruthy();
    expect(caps(103, 111).filter(a => !rayon(T, oeil, a, 3, /^(porte|repli-)|feuilles|platanes|loin-haussmann-(mur|volumes)/)).length).toBeGreaterThan(10);
    expect(caps(56, 60).filter(a => nu(rayon(T, oeil, a, 6))).length).toBe(0);
  });
  it('hôtel de la gare, côté nord : aucun triangle d’ombre portée entre les arcades', () => {
    const vus = [[-214, 1204, 2.6], [-250, 1178, 2.6]].flatMap(o => [3, 6, 10].flatMap(h => caps(292, 322).map(a => rayon(R, o, a, h)))), murs = vus.filter(r => /murs|verre/.test(r?.nom ?? ''));   // T453 : les arcades sont vitrées à part
    expect(murs.length).toBeGreaterThan(vus.length * 0.6); expect(murs.filter(r => /ombre/.test(r.nom)).length).toBe(0);
  });
  it('place de la Madeleine sans son paquet : aucun texel étiré sur plusieurs mètres', () => {
    const m = T.mailles.find(q => q.nom === 'repli-sol'), P = m.att.position.a, U = m.att.uv.a; let vus = 0, poses = 0;
    for (let k = 0; k < m.idx.length; k += 3) { const [a, b, c] = m.idx.slice(k, k + 3), L = Math.max(...[[a, b], [b, c], [c, a]].map(([i, j]) => Math.hypot(P[3 * i] - P[3 * j], P[3 * i + 2] - P[3 * j + 2]))), d = Math.max(...[[a, b], [b, c], [c, a]].map(([i, j]) => Math.hypot(U[2 * i] - U[2 * j], U[2 * i + 1] - U[2 * j + 1])));
      if (L < 2) continue; vus++; if (d > 0) { poses++; expect(L / (d * 640), `${L} m`).toBeLessThan(1); } }
    // presque tout le sol est posé à sa taille : seul le lointain garde un texel unique
    expect(poses / vus).toBeGreaterThan(0.9);
  });
  it('arbres derrière la porte fermée : le modèle de tronc de la rue, pas des poteaux à quatre pans', () => {
    const Y = -960, pres = (p, a, b) => { const i = p.inst.find(q => q.modele === 'platane'), v = i.poses.a ?? i.poses, r = []; for (let k = 0; k < v.length; k += 5) if (v[k + 2] < -a && v[k + 2] > -b) r.push([v[k], v[k + 2]]); return r; };
    const la = pres(H, -Y, -Y + 34).filter(q => Math.abs(q[0]) < 90), ici = pres(T, -Y, -Y + 34); expect(la.length).toBeGreaterThan(3);
    for (const [x, z] of la) expect(ici.some(q => Math.hypot(q[0] - x, q[1] - z) < 0.02), `${x} ${-z}`).toBe(true);
  });
});
