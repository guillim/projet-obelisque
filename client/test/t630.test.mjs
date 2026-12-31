// T630 : jardins, théâtre et fontaine du Rond-Point, lus dans le paquet. Chaque essai tombe si sa pièce est ôtée : sans plates-bandes
// aucune carte de fleurs basse, murs du théâtre en aplats (hors de l'atlas des façades), nappe fermée autour des enfants (un sommet à
// 0,26 rad de leur axe dans rondpoint v3), sol sans bande au bord des pelouses.
import { beforeAll, describe, expect, it } from 'vitest';
import { charger } from './lieu/index.mjs';

describe('T630 : le Rond-Point, jardins, théâtre, fontaine', () => {
  let M;
  beforeAll(async () => {
    const P = (await charger('rondpoint')).paquet; M = {};
    // par maillage : [x, y du jeu, hauteur, u, v]
    for (const m of P.mailles) { const p = m.att?.position?.a, t = m.att?.uv?.a; if (!p || !t) continue; const L = M[m.nom.replace(/^zone-/, '')] = []; for (let i = 0, j = 0; i < p.length; i += 3, j += 2) L.push([p[i], -p[i + 2], p[i + 1], t[j], t[j + 1]]); }
  });
  const de = re => Object.entries(M).filter(([n]) => re.test(n)).flatMap(([, L]) => L);

  it('six plates-bandes de fleurs en cartes découpées basses, près des bassins, et aucune ailleurs', () => {
    // la colonne des gerbes de l'atlas des houppiers (u ≥ 448 / 512), sous 1 m de haut
    const cartes = de(/^rondpoint-platanes/).filter(v => v[3] > 0.875 && v[2] < 1), sites = [[-937, -30.2], [-897, 48.5], [-937.1, 27.1], [-896, -51.4], [-855.4, -29.9], [-855.4, 27.9]];
    const par = sites.map(([x, y]) => cartes.filter(v => Math.hypot(v[0] - x, v[1] - y) < 16).length);
    for (const n of par) expect(n).toBeGreaterThanOrEqual(80);
    expect(par.reduce((a, b) => a + b, 0)).toBe(cartes.length);
    expect(Math.max(...cartes.map(v => v[2]))).toBeLessThan(0.75);
  });

  it('les murs du théâtre lisent la pierre à joints de l’atlas des façades : l’attique des seize pans de la rotonde', () => {
    const [cx, cy] = [-779.3, -101.5], murs = de(/^rondpoint-murs/).filter(v => Math.hypot(v[0] - cx, v[1] - cy) < 20.5 && Math.hypot(v[0] - cx, v[1] - cy) > 19.7);
    const attique = murs.filter(v => v[2] > 6.6 && v[2] < 9.5 && v[4] > 28.5 / 46 && v[4] < 30 / 46);
    expect(attique.length).toBeGreaterThanOrEqual(64);
    const pans = new Set(attique.map(v => Math.floor(((Math.atan2(v[1] - cy, v[0] - cx) * 180 / Math.PI + 360 - 11.25 + 1) % 360) / 22.5)));
    expect(pans.size).toBe(16);
    // corniche à modillons de l'atlas, de 9,4 à 10 m
    expect(de(/^rondpoint-murs/).filter(v => Math.hypot(v[0] - cx, v[1] - cy) < 21.5 && v[2] > 9.3 && v[2] < 10.1 && v[4] > 23 / 46 && v[4] < 24 / 46).length).toBeGreaterThanOrEqual(64);
  });

  it('fontaine du Cirque : l’eau de la grande vasque tombe en huit filets, aucun devant un des quatre enfants', () => {
    const [cx, cy] = [-708.9, 86.9], eau = M['rondpoint-jet'].filter(v => { const r = Math.hypot(v[0] - cx, v[1] - cy); return r > 1.9 && r < 2.3 && v[2] > 1 && v[2] < 2.55; });
    const angles = eau.map(v => Math.atan2(v[1] - cy, v[0] - cx)), ecart = a => Math.min(...[0, 1, 2, 3].map(k => { const d = Math.abs(a - (Math.PI / 4 + k * Math.PI / 2 - Math.PI)) % (2 * Math.PI); return Math.min(d, 2 * Math.PI - d); }));
    const tri = [...angles].sort((a, b) => a - b), trous = tri.filter((a, i) => (i ? a - tri[i - 1] : a + 2 * Math.PI - tri[tri.length - 1]) > 0.3).length;
    expect(trous).toBe(8);
    expect(Math.min(...angles.map(ecart))).toBeGreaterThan(0.3);
  });

  it('le bord des pelouses est une arête : des bandes du sol 2 cm au-dessus des dalles, par centaines', () => {
    // dalles à 0,10 m (`SLAB_H`), bandes à 0,12 m ; rondpoint v3 n'avait aucun sommet du sol entre 0,11 et 0,13 m
    const sol = M['rondpoint-sol'];
    expect(sol.filter(v => v[2] > 0.095 && v[2] < 0.105).length).toBeGreaterThan(0);
    // T701b : les sommets identiques sont réunis dans le paquet (749 places distinctes, avant comme après) : on compte des places
    expect(new Set(sol.filter(v => v[2] > 0.11 && v[2] < 0.13).map(v => v.join())).size).toBeGreaterThanOrEqual(700);
  });
});
