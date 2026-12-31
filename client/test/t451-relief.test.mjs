// T451 : le relief des immeubles ordinaires est de la vraie géométrie là où on le longe (tools/lieux/commun/maisons.py) : balcons et consoles en saillie, croisées percées.
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { boulevard } from './blocs-zone.mjs';
import { charger } from './lieu/index.mjs';
import { otees } from './lieu/raccord.mjs';

/** Sommets d'un paquet devant ou derrière le plan d'un front : [saillie vers la rue (m), hauteur, abscisse], pour les mailles retenues. */
function sommets(P, r, garde) {
  const L = Math.hypot(r[2] - r[0], r[3] - r[1]), tx = (r[2] - r[0]) / L, ty = (r[3] - r[1]) / L, S = [];
  for (const m of P.mailles) { if (m.modele || !garde(m.nom)) continue; const A = m.att.position.a;
    for (let i = 0; i < A.length; i += 3) { const dx = A[i] - r[0], dy = -A[i + 2] - r[1], s = dx * tx + dy * ty, d = dx * r[4] + dy * r[5];
      if (s > 0.5 && s < L - 0.5 && Math.abs(d) < 1.5) S.push([d, A[i + 1], s]); } }
  return { S, L };
}

describe('T451 : relief des immeubles haussmanniens', () => {
  // le boulevard n'avait ni croisée percée ni balcon devant les deux étages qu'on a sous les yeux : 0 et 6 tranches sur 28 avant T451
  it('boulevard Haussmann : balcons en saillie et croisées percées sur tout le front', async () => {
    const P = (await boulevard()).paquet, r = JSON.parse(fs.readFileSync(new URL('../../tools/lieux/haussmann/rangees.json', import.meta.url), 'utf8')).rangees.find(q => Math.hypot(q[0] - 264.43, q[1] - 1074.29) < 0.5);
    const { S, L } = sommets(P, r, n => /volumes/.test(n)), murs = sommets(P, r, n => /murs/.test(n)).S, n = Math.floor(L / 6), tranches = Q => new Set(Q.map(p => Math.floor(p[2] / 6))).size;
    expect(tranches(S.filter(p => p[0] > 0.5 && p[0] < 1.2 && p[1] > 4.6 && p[1] < 12)), 'balcons').toBeGreaterThan(n * 0.6);
    expect(tranches(murs.filter(p => p[0] < -0.12 && p[1] > 5 && p[1] < 11)), 'croisées').toBeGreaterThan(n * 0.8);
  });
  // le détail peint se pèse : à taille et qualité égales, l'atlas sculpté fait 299 à 310 ko, l'ancien 218 à 228 ko
  it.each(['tronchet', 'haussmann', 'havre'])('%s : l\u2019atlas de façade est l\u2019atlas sculpté', async nom => {
    const t = (await charger(nom)).paquet.tex.find(q => q.nom === 'facade');
    // T901 : les rangées que plus aucun mur ne lit sont ôtées (`otees` de simple.json) ; les autres gardent leur taille, texel pour texel
    expect([t.l, t.h + otees(nom).reduce((n, [a, b]) => n + b - a, 0)]).toEqual([1024, 2048]); expect(t.data.length).toBeGreaterThan(260000);
  });
});
