// T384 : les fronts de la rue Tronchet sont des maisons distinctes, aux baies vraiment renfoncées (tools/lieux/commun/maisons.py).
import fs from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { charger } from './lieu/index.mjs';

const { fronts } = JSON.parse(fs.readFileSync(new URL('../../tools/lieux/tronchet/fiche.json', import.meta.url), 'utf8')).paquet.style;
let P; beforeAll(async () => { P = (await charger('tronchet')).paquet; });
/** Faces des murs tournées vers la rue du côté `s`, entre y0 et y1 : [recul depuis le plan du front (m), hauteur, y]. */
function faces(s, y0, y1) {
  const r = [];
  for (const m of P.mailles) { if (!m.nom.startsWith('tronchet-murs')) continue; const A = m.att.position.a, N = m.att.normal.a;
    for (let i = 0; i < A.length; i += 3) { const x = A[i] * s, y = -A[i + 2]; if (y > y0 && y < y1 && N[i] * s < -0.95 && x < 16) r.push([x, A[i + 1], y]); } }
  return r;
}
describe('T384 : maisons de la rue Tronchet', () => {
  it('deux voisines n\u2019ont jamais le même ton ni la même corniche ; corniches de 19 à 26,3 m', () => {
    for (const s of [-1, 1]) { const M = fronts.filter(f => f[0] === s); expect(M.length).toBeGreaterThan(15);
      for (let i = 1; i < M.length; i++) if (Math.abs(M[i][1] - M[i - 1][2]) < 0.5 && M[i][1] > 690) { expect(M[i][6], `ton, y ${M[i][1]}`).not.toBe(M[i - 1][6]); expect(M[i][3], `corniche, y ${M[i][1]}`).not.toBe(M[i - 1][3]); } }
    const h = fronts.map(f => f[3]); expect(Math.min(...h)).toBe(19); expect(Math.max(...h)).toBe(26.3);
  });
  it('chaque maison a ses croisées et ses vitrines à 0,26 m au moins derrière le mur', () => {
    let n = 0;
    for (const [s, y0, y1] of fronts) { const F = faces(s, y0 + 0.6, y1 - 0.6); if (!F.length) continue; n++;
      // le front de l'est est un peu de biais : le recul se lit contre le mur au même y, à 1,5 m près
      for (const [a, b, nom] of [[0, 3, 'vitrine'], [6, 18, 'croisée']]) { const Q = F.filter(f => f[1] >= a && f[1] <= b), creux = Math.max(...Q.map(f => f[0] - Math.min(...Q.filter(g => Math.abs(g[2] - f[2]) < 1.5).map(g => g[0]))));
        expect(creux, `${nom}, côté ${s}, y ${y0}`).toBeGreaterThan(0.25); } }
    expect(n).toBeGreaterThan(30);
  });
});
