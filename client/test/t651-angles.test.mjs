// T651, étape 3 bis (B1010, B949) : l'angle arrondi de la rue Pillet-Will a sa façade (`style.angles_arrondis`, `tools/lieux/commun/angles.py`),
// et l'immeuble récent de s 277 à 310 côté D est vitré (`style.recents`, `tools/lieux/commun/facade_recente.py`).
// Échoue sur `fayette` v4 : aucun mur à l'angle (le noyau nu de l'immeuble), et une façade de pierre sans relief de métal.
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { charger } from './lieu/index.mjs';

const style = JSON.parse(fs.readFileSync(new URL('../../tools/lieux/fayette/fiche.json', import.meta.url), 'utf8')).paquet.style;
const [OX, OY] = style.repere, CAP = (style.repere[2] - 90) * Math.PI / 180, c = Math.cos(CAP), s = Math.sin(CAP);
const lieu = (x, y) => [(x - OX) * c + (y - OY) * s, (y - OY) * c - (x - OX) * s];
// l'angle Pillet-Will, repère de la rue (x, s) : le milieu de l'arc du relevé, et les bouts des deux rangées qu'il sépare, à 5,4 m l'un de l'autre (`rangees.json`)
const ARC = [12.1, 259.3], BOUTS = [[9.94, 258.23], [15.23, 259.1]];

/** Sommets [x, s, z] (repère de la rue) des maillages dont le nom passe `re`. */
async function sommets(re) {
  const { paquet: P } = await charger('fayette'), V = [];
  for (const m of P.mailles.filter(q => re.test(q.nom))) { const p = m.att.position.a; for (let i = 0; i < p.length; i += 3) V.push([...lieu(p[i], -p[i + 2]), p[i + 1]]); }
  return V;
}

describe('T651 : angles arrondis et immeuble récent de la rue La Fayette', () => {
  it('la fiche demande les angles, les variantes, les rez-de-chaussée sobres et nomme un immeuble récent', () => {
    expect(style.angles_arrondis).toBe(true); expect(style.variantes).toBe(true); expect(style.rdc_sobre).toBeTruthy(); expect(style.recents.length).toBeGreaterThan(0);
  });

  it("B1010 : des pans de façade suivent l'angle arrondi d'une rangée à l'autre, et le paquet les porte jusqu'à la corniche", async () => {
    // `rangees.json` : les fronts que la construction a dessinés. Avant, les deux rangées s'arrêtaient à 5 m l'une de l'autre, sans rien entre elles
    const R = JSON.parse(fs.readFileSync(new URL('../../tools/lieux/fayette/rangees.json', import.meta.url), 'utf8')).rangees.map(r => [lieu(r[0], r[1]), lieu(r[2], r[3])]);
    const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), pans = R.filter(([a, b]) => d(a, ARC) < 4.2 && d(b, ARC) < 4.2 && d(a, b) >= 1.6);
    expect(pans.length).toBeGreaterThan(0);
    for (const b of BOUTS) expect(Math.min(...pans.flat().map(q => d(q, b))), `bout ${b}`).toBeLessThan(0.4);
    const M = (await sommets(/-murs(-dos|-ombre)?(-[ab])?$/)).filter(v => v[2] > 15);
    for (const q of pans.flat()) expect(M.some(v => d(v, q) < 0.5), `mur au bout (${q.map(x => x.toFixed(1))})`).toBe(true);
  });

  it("B949 : l'immeuble récent a sa trame en volume, que la maison de pierre voisine n'a pas", async () => {
    const V = await sommets(/-mobilier\d*$/), [, y] = style.recents[0];
    // devant la façade D (x de 9,5 à 10,2), des étages à la corniche : la trame vitrée, contre la même bande devant l'hôtel de pierre (s 222 à 250)
    const bande = (a, b) => V.filter(v => v[0] > 9.5 && v[0] < 10.2 && v[1] > a && v[1] < b && v[2] > 6 && v[2] < 22).length;
    const recent = bande(y - 10, y + 18), pierre = bande(222, 250);
    expect(recent, `récent ${recent}, pierre ${pierre}`).toBeGreaterThan(10 * Math.max(1, pierre));
  });
});
