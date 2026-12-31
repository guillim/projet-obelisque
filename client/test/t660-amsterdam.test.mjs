// T660 : rue d'Amsterdam, rues de côté fermées par un fond de maisons, commerces sous les immeubles modernes.
// Échoue sur `amsterdam` v5 : pas de `fonds` (le ciel jusqu'au bord du cadre), aucune boutique sous un front 'v'.
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { charger } from './lieu/index.mjs';

const st = JSON.parse(fs.readFileSync(new URL('../../tools/lieux/amsterdam/fiche.json', import.meta.url), 'utf8')).paquet.style;
const [OX, OY, CAP] = st.repere, C = Math.cos(CAP * Math.PI / 180), S = Math.sin(CAP * Math.PI / 180);
const lieu = (gx, gy) => [(gx - OX) * S - (gy - OY) * C, (gx - OX) * C + (gy - OY) * S];
/** Sommets des maillages dont le nom contient `mot`, dans le repère du lieu : [x, y, hauteur]. */
const sommets = (P, mot) => P.mailles.filter(m => m.nom.includes(mot)).flatMap(m => { const v = m.att.position.a, r = []; for (let i = 0; i < v.length; i += 3) r.push([...lieu(v[i], -v[i + 2]), v[i + 1]]); return r; });

describe('T660 : rue d’Amsterdam, rues de côté et commerces des immeubles modernes', () => {
  it('chaque trouée des fronts a un fond de maisons, loin de la barrière et en deçà du bord du cadre', () => {
    for (const cote of [-1, 1]) {
      const F = st.fronts.filter(f => f[0] === cote).sort((a, b) => a[1] - b[1]), deCote = st.fonds.filter(f => cote * (f[0] + f[2]) > 0);
      // les rues obliques s'éloignent de leur bouche : 15 m de marge le long de l'axe
      for (let i = 1; i < F.length; i++) if (F[i][1] - F[i - 1][2] > 5) expect(deCote.some(f => Math.max(f[1], f[3]) > F[i - 1][2] - 15 && Math.min(f[1], f[3]) < F[i][1] + 15), `trouée ${F[i - 1][2]}–${F[i][1]}, côté ${cote}`).toBe(true);
      // la rue de Liège, au-delà du dernier front
      expect(deCote.some(f => Math.min(f[1], f[3]) > F[F.length - 1][2] - 15)).toBe(true);
      for (const f of deCote) for (const x of [f[0], f[2]]) { expect(Math.abs(x)).toBeGreaterThan(15); expect(x).toBeGreaterThan(st.cadre[0]); expect(x).toBeLessThan(st.cadre[1]); }
    }
  });
  it('chaque fond est un mur du paquet, plus haut que 12 m, sur toute sa longueur', async () => {
    const { paquet: P } = await charger('amsterdam'), V = sommets(P, '-murs').filter(v => v[2] > 12);
    for (const [x0, y0, x1, y1] of st.fonds) {
      const L = Math.hypot(x1 - x0, y1 - y0), t = [(x1 - x0) / L, (y1 - y0) / L], s = V.filter(([x, y]) => Math.abs((x - x0) * t[1] - (y - y0) * t[0]) < 0.25).map(([x, y]) => (x - x0) * t[0] + (y - y0) * t[1]).filter(q => q > -0.3 && q < L + 0.3);
      expect(s.length, `fond (${x0} ; ${y0})`).toBeGreaterThan(3); expect(Math.min(...s)).toBeLessThan(0.3); expect(Math.max(...s)).toBeGreaterThan(L - 0.3);
    }
  });
  it('les immeubles modernes portent leurs commerces : des pièces de boutique au pied des fronts de verre', async () => {
    const { paquet: P } = await charger('amsterdam'), V = sommets(P, 'boutiques'), sous = st.commerces.filter(c => typeof c[0] === 'number' && st.fronts.some(f => f[0] === c[0] && f[5] === 'v' && c[1] >= f[1] && c[2] <= f[2]));
    expect(sous.map(c => c[3]).sort()).toEqual(['am-joujou', 'am-okiliam', 'am-pecule']);
    for (const [cote, a, b, cle] of sous) expect(V.filter(([x, y, z]) => cote * x > 4.5 && cote * x < 7.5 && y > a && y < b && z < 4.2).length, cle).toBeGreaterThan(20);
    // place de Budapest : la devanture posée sous l'immeuble courbe
    const [[bx, by], l] = st.commerces.find(c => typeof c[0] !== 'number');
    expect(V.filter(([x, y, z]) => Math.hypot(x - bx, y - by) < l / 2 + 1 && z < 4.2).length).toBeGreaterThan(20);
  });
  it('deux maisons voisines d’un même côté ne sont jamais pareilles (genre et ton)', () => {
    for (const cote of [-1, 1]) {
      const F = st.fronts.filter(f => f[0] === cote).sort((a, b) => a[1] - b[1]);
      for (let i = 1; i < F.length; i++) if (F[i][1] - F[i - 1][2] < 0.5) expect(`${F[i][5]}${F[i][6]}`, `y ${F[i][1]}, côté ${cote}`).not.toBe(`${F[i - 1][5]}${F[i - 1][6]}`);
    }
  });
});
