// T730 : sol de la place de Clichy d'après les travaux. Points relevés sur l'orthophoto IGN de 2024 et les bordures de la Ville, dans le
// repère du lieu : refuges de l'anneau et trottoirs d'un côté, voies que le remplissage de la chaussée manquait de l'autre (paquet v11 :
// tout est faux dans les deux listes, sauf les points témoins).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { charger } from './lieu/index.mjs';

const style = JSON.parse(readFileSync(new URL('../../tools/lieux/clichy/fiche.json', import.meta.url), 'utf8')).paquet.style;
const [ox, oy, cap] = style.repere, c = Math.cos(cap * Math.PI / 180), s = Math.sin(cap * Math.PI / 180);
const jeu = (x, y) => [ox + y * c + x * s, oy + y * s - x * c];
const dedans = (P, [x, y]) => { let d = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [a, b] = P[i], [e, f] = P[j]; if (b > y !== f > y && x < (e - a) * (y - b) / (f - b) + a) d = !d; } return d; };

const TROTTOIR = { 'refuge nord-est': [19.2, 452.1], 'refuge est, haut': [36.7, 440.9], 'refuge est, bas': [39.5, 432], 'refuge sud-est': [35.7, 417.1], 'refuge sud': [13.3, 409.3], 'refuge ouest': [-2.4, 426.2],
  'promenade': [54, 444], 'trottoir de la brasserie': [22, 457.5], 'trottoir du sud': [15, 404.5] };
const CHAUSSEE = { 'voie pavée de l\'ouest': [-33, 415], 'avenue de Clichy': [7, 465], 'rue Biot': [-32, 446] };

describe('sol de la place de Clichy (T730)', () => {
  it('refuges et trottoirs pleins, voies ouvertes', async () => {
    const { paquet: P } = await charger('clichy'), T = P.sim.trottoirs, sur = p => T.filter(t => dedans(t, jeu(...p))).length % 2 === 1;
    const etat = L => Object.fromEntries(Object.entries(L).map(([n, p]) => [n, sur(p)])), tous = (L, v) => Object.fromEntries(Object.keys(L).map(n => [n, v]));
    // témoins, justes avant comme après : le pied du monument, l'anneau
    expect([sur([18.5, 424]), sur([18.5, 413])]).toEqual([true, false]);
    expect(etat(TROTTOIR)).toEqual(tous(TROTTOIR, true));
    expect(etat(CHAUSSEE)).toEqual(tous(CHAUSSEE, false));
  });
});
