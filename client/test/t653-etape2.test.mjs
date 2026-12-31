// T653, étape 2 : début de la rue de Maubeuge. Fronts recalés immeuble par immeuble sur la gouttière de la BD TOPO (tranches du relevé,
// docs/details-maubeuge-sud.md), couloir bus et vélo côté impair, tour de Notre-Dame-de-Lorette aux proportions de la photo, vue du
// carrefour de la rue Lamartine. Échoue sur `maubeuge1` v1 : 23 tranches sur 25 à plus de 1,6 m, aucun tiret de couloir, tour de 12 m montant à 37 m.
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { charger } from './lieu/index.mjs';

const lire = f => JSON.parse(fs.readFileSync(new URL(`../../tools/lieux/maubeuge1/${f}.json`, import.meta.url), 'utf8'));
const style = lire('fiche').paquet.style, [OX, OY, CAP] = style.repere, A = (CAP - 90) * Math.PI / 180, c = Math.cos(A), s = Math.sin(A);
const lieu = (x, y) => [(x - OX) * c + (y - OY) * s, (y - OY) * c - (x - OX) * s], jeu = (x, y) => [OX + x * c - y * s, OY + x * s + y * c];
// la rue dans le repère du lieu : son axe à x = AXE ; s 0 du relevé (carrefour de Châteaudun, 738 ; 1648) à y = S0
const AXE = style.profil.x, S0 = lieu(738, 1648)[1], DEMI_CRAN = 1.6;
// un ruban peint déborde de 0,2 m de chaque côté de son trait (comme dans `t651-profil`)
const MARGE = 0.2;
// gouttières de la BD TOPO par tranche de s [début, fin, mètres], recopiées du relevé (« Immeubles »), de s 32 à 304
const PAIR = [[32, 52, 20.4], [52, 69, 20.4], [69, 87, 20.6], [88, 102, 20.6], [102, 119, 19.7], [143, 156, 18.4], [157, 172, 18.7], [173, 191, 19.7], [192, 206, 20.2], [207, 224, 21.4], [225, 241, 20.9], [241, 256, 24.2], [260, 283, 22.2], [283, 303, 22.0]];
const IMPAIR = [[32, 59, 18.0], [60, 74, 19.7], [74, 90, 19.5], [109, 134, 20.0], [134, 154, 21.4], [177, 188, 16.6], [189, 200, 17.4], [249, 260, 14.7], [260, 272, 17.3], [273, 289, 17.1], [289, 304, 16.7]];
// le clocher (B1080) : milieu de la façade et sens de la nef (fiche), le centre de la tour à 52,5 m de la façade ; relevé laser de l'IGN et OpenStreetMap : fût de 7 m, toit à 34,2 m
const [EX, EY, ECAP] = style.volumes.find(v => v.genre === 'eglise_loin').axe, TOUR = [EX + 52.5 * Math.cos(ECAP * Math.PI / 180), EY + 52.5 * Math.sin(ECAP * Math.PI / 180)];

/** Les maisons des rangées : front [a, b] dans le jeu, normale, hauteur de corniche. */
function maisons() {
  const M = [];
  for (const r of lire('rangees').rangees) {
    const L = Math.hypot(r[2] - r[0], r[3] - r[1]), u = [(r[2] - r[0]) / L, (r[3] - r[1]) / L];
    for (const [d0, d1, h] of r[7]) M.push({ o: [r[0], r[1]], u, n: [r[4], r[5]], d0, d1, h });
  }
  return M;
}
/** Vrai si rien ne coupe le regard de `o` (yeux à 1,6 m) vers `t` à la hauteur `z` : chaque maison est un bloc de 12 m de fond, comble de 3 m compris. */
function vu(M, o, t, z) {
  const d = Math.hypot(t[0] - o[0], t[1] - o[1]), n = Math.floor(d / 0.4);
  for (let k = 3; k < n; k++) {
    const x = o[0] + (t[0] - o[0]) * k / n, y = o[1] + (t[1] - o[1]) * k / n, h = 1.6 + (z - 1.6) * k / n;
    for (const m of M) { const a = (x - m.o[0]) * m.u[0] + (y - m.o[1]) * m.u[1], w = -((x - m.o[0]) * m.n[0] + (y - m.o[1]) * m.n[1]); if (a >= m.d0 && a <= m.d1 && w >= 0 && w <= 12 && m.h + 3 > h) return false; }
  }
  return true;
}

describe('T653, étape 2 : volumes et sol du début de la rue de Maubeuge', () => {
  it('chaque tranche d’immeuble du relevé a un front à moins d’un demi-cran de sa gouttière IGN', () => {
    const M = maisons().map(m => { const a = lieu(m.o[0] + m.u[0] * m.d0, m.o[1] + m.u[1] * m.d0), b = lieu(m.o[0] + m.u[0] * m.d1, m.o[1] + m.u[1] * m.d1); return { a, b, h: m.h }; })
      .filter(m => Math.abs(m.b[0] - m.a[0]) < 0.25 * Math.hypot(m.b[0] - m.a[0], m.b[1] - m.a[1]));
    for (const [cote, T] of [[1, PAIR], [-1, IMPAIR]]) {
      for (const [s0, s1, ign] of T) {
        let mieux = null;
        for (const m of M) {
          const dx = (m.a[0] + m.b[0]) / 2 - AXE; if (Math.sign(dx) !== cote || Math.abs(dx) >= 12) continue;
          const ya = Math.min(m.a[1], m.b[1]) - S0, yb = Math.max(m.a[1], m.b[1]) - S0, rec = Math.min(yb, s1) - Math.max(ya, s0);
          if (!mieux || rec > mieux.rec) mieux = { rec, h: m.h };
        }
        expect(mieux.rec, `tranche ${cote} ${s0}`).toBeGreaterThan((s1 - s0) / 2); expect(Math.abs(mieux.h - ign), `tranche ${cote} ${s0} : ${mieux.h} m pour ${ign}`).toBeLessThan(DEMI_CRAN);
      }
    }
  });
  it('le couloir bus et vélo est bordé de tirets serrés côté impair, et aucune voiture n’y est garée', async () => {
    const { paquet: P } = await charger('maubeuge1'), T = [], { de, a, piste: [piste] } = style.profil;
    for (const m of P.mailles.filter(q => /-peinture/.test(q.nom))) {
      const p = m.att.position.a, k = m.att.color.a;
      for (let i = 0; i < p.length / 3; i += 4) {
        const L = [0, 1, 2, 3].map(j => lieu(p[3 * (i + j)], -p[3 * (i + j) + 2])), x0 = Math.min(...L.map(q => q[0])), x1 = Math.max(...L.map(q => q[0])), y0 = Math.min(...L.map(q => q[1])), y1 = Math.max(...L.map(q => q[1]));
        if (x1 - x0 < 0.12 + 2 * MARGE + 0.05 && Math.abs(y1 - y0 - 3 - 2 * MARGE) < 0.1 && y0 > de && y1 < a && k[4 * i] <= 3 * k[4 * i + 2]) T.push({ x: (x0 + x1) / 2, y0, y1 });
      }
    }
    T.sort((u, v) => u.y0 - v.y0);
    // tirets de 3 m séparés de 1,33 m : au moins la moitié de la longueur du profil en porte, à la largeur du couloir de la rive gauche (6 à 6,5 m de chaussée)
    const serres = T.filter((t, i) => i > 0 && Math.abs(t.y0 - T[i - 1].y1 - (1.33 - 2 * MARGE)) < 0.05);
    expect(serres.length * 4.33).toBeGreaterThan((a - de) / 2);
    for (const t of serres) { expect(t.x).toBeLessThan(AXE + 0.3); expect(t.x).toBeGreaterThan(AXE - 3.65 + piste - 0.3); }
    const G = P.vie.garees.map(g => lieu(g[0], g[1])).filter(([, y]) => y > de && y < a); expect(G.length).toBeGreaterThan(10);
    for (const [x] of G) expect(x).toBeGreaterThan(Math.max(...serres.map(t => t.x)) + 1);
  });
  it('la tour de l’église a les mesures du relevé laser : fût de 7 m, corniche de 8 à 9 m, toit à 34 m, croix au-dessus', async () => {
    const { paquet: P } = await charger('maubeuge1'), ca = Math.cos(ECAP * Math.PI / 180), sa = Math.sin(ECAP * Math.PI / 180); let haut = 0, toit = 0, n = 0; const fut = [1e9, -1e9], corniche = [1e9, -1e9];
    for (const m of P.mailles) {
      const p = m.att.position.a;
      for (let i = 0; i < p.length; i += 3) {
        const dx = p[i] - TOUR[0], dy = -p[i + 2] - TOUR[1]; if (Math.hypot(dx, dy) > 9 || p[i + 1] < 22) continue;
        const u = dx * sa - dy * ca; const h = p[i + 1]; haut = Math.max(haut, h); if (Math.abs(u) > 1.5) toit = Math.max(toit, h); n++;
        for (const [B, a, b] of [[fut, 27, 31], [corniche, 31, 34.5]]) if (h > a && h < b) { B[0] = Math.min(B[0], u); B[1] = Math.max(B[1], u); }
      }
    }
    const large = B => B[1] - B[0]; console.log(`B1080, tour : fût ${large(fut).toFixed(2)} m, corniche ${large(corniche).toFixed(2)} m, toit ${toit.toFixed(2)} m, croix ${haut.toFixed(2)} m`);
    expect(n).toBeGreaterThan(30); expect(large(fut)).toBeGreaterThan(6.8); expect(large(fut)).toBeLessThan(7.6); expect(large(corniche)).toBeGreaterThan(8); expect(large(corniche)).toBeLessThan(9);
    expect(toit).toBeGreaterThan(32.5); expect(toit).toBeLessThan(35); expect(haut).toBeGreaterThan(36); expect(haut).toBeLessThan(39);
  });
  it('la tour se voit du carrefour de la rue Lamartine (s 110 à 134, comme au calcul sur la BD TOPO) et de nulle part ailleurs dans la rue', () => {
    const M = maisons(), de = (s0, s1, pas) => { let k = 0; for (let v = s0; v <= s1; v += pas) for (const x of [-5, 0, 5]) if (vu(M, jeu(AXE + x, S0 + v), TOUR, 30)) k++; return k; };
    expect(de(110, 134, 2)).toBeGreaterThan(4); expect(de(20, 96, 4)).toBe(0); expect(de(150, 300, 4)).toBe(0);
  });
});
