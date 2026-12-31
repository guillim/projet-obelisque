// T655, étape 5 : `maubeuge2` et `maubeuge3` se raccordent à leur porte comme `maubeuge1` et `maubeuge2` (t654-raccord) : fronts coupés aux
// mitoyens, vues lointaines tirées du paquet de l'autre, barrières, sol sans trou, plus de façade en travers de la rue. Et B1013 : la file
// libre de `maubeuge3` avant la porte de `maubeuge4` (un rang garé était à 2,8 m de sa bordure, 3,5 m entre les deux rangs).
import fs from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { empreinte, SALIS } from './lieu/empreintes.mjs';
import { charger } from './lieu/index.mjs';
import { sol } from './lieu/raccord.mjs';
import { HORS_JEU, ZONES } from './lieu/index.mjs';

let P, M, G;
const nu = (z, m) => m.nom.replace(`zone-${z}-`, '');
const lu = (x, y) => [(x - G.x) * G.nx + (y - G.y) * G.ny, (x - G.x) * G.ny - (y - G.y) * G.nx];
/** Les sommets d'un maillage : [mètres après la porte, mètres à droite de l'axe, hauteur]. */
const sommets = m => { const a = m.att.position.a, r = []; for (let k = 0; k < a.length; k += 3) r.push([...lu(a[k], -a[k + 2]), a[k + 1]]); return r; };
const de = (p, z, debut) => p.mailles.filter(m => !m.modele && nu(z, m).startsWith(debut));
/** Les fronts qui bordent la rue à la porte (à moins de 12 m de l'axe), dans le repère de la porte. */
const rangees = nom => JSON.parse(fs.readFileSync(new URL(`../../tools/lieux/${nom}/rangees.json`, import.meta.url), 'utf8')).rangees
  .map(r => ({ a: lu(r[0], r[1]), b: lu(r[2], r[3]) })).filter(r => Math.min(Math.abs(r.a[1]), Math.abs(r.b[1])) < 12 && Math.abs(r.a[1] + r.b[1]) / 2 < 12 && Math.abs(r.a[1] - r.b[1]) < 4);
const murs = (p, z) => p.mailles.filter(m => !m.modele && /^z-mur/.test(m.mat) && !/^(loin-|repli)/.test(nu(z, m))).flatMap(sommets).filter(s => Math.abs(s[1]) < 6 && s[2] > 2);

beforeAll(async () => { P = (await charger('maubeuge2')).paquet; M = await charger('maubeuge3'); G = M.cat; M = M.paquet; });

describe('T655 : raccord de maubeuge2 et de maubeuge3', () => {
  it('chaque paquet dessine l\'autre, et le catalogue les échange', () => {
    const loin = de(P, 'maubeuge2', 'loin-maubeuge3-').map(m => nu('maubeuge2', m)), repli = de(M, 'maubeuge3', 'repli-').map(m => nu('maubeuge3', m));
    expect(loin.length).toBeGreaterThanOrEqual(4); expect(repli.length).toBeGreaterThanOrEqual(4);
    expect([...G.remplace].sort()).toEqual(loin.map(n => `zone-maubeuge2-${n}`).sort());
    expect([...G.repli].sort()).toEqual(repli.sort());
    // la vue de `maubeuge3` vers `maubeuge4` et celle de `maubeuge2` vers `maubeuge1` restent en place
    expect(de(M, 'maubeuge3', 'loin-maubeuge4-').length).toBeGreaterThanOrEqual(4); expect(de(P, 'maubeuge2', 'repli-').length).toBeGreaterThanOrEqual(4);
  });

  it('les fronts changent de paquet aux mitoyens de la porte, sans trou ni double', () => {
    const p = rangees('maubeuge2'), m = rangees('maubeuge3'), fins = [];
    for (const cote of [-1, 1]) {
      const fin = Math.max(...p.filter(r => r.a[1] * cote > 0).flatMap(r => [r.a[0], r.b[0]])), debut = Math.min(...m.filter(r => r.a[1] * cote > 0).flatMap(r => [r.a[0], r.b[0]]));
      expect(Math.abs(fin - debut), `côté ${cote} : maubeuge2 finit à ${fin.toFixed(2)} m, maubeuge3 commence à ${debut.toFixed(2)} m`).toBeLessThan(0.1);
      fins.push(fin);
    }
    // mitoyens du relevé : 4,87 m après la porte côté gauche, 0,85 m avant côté droit (avant le raccord : 72 m de fronts dessinés deux fois)
    expect(Math.abs(fins[0] - 4.87)).toBeLessThan(0.15); expect(Math.abs(fins[1] + 0.85)).toBeLessThan(0.15);
  });

  it('aucune façade en travers de la rue ; la vue lointaine et la vue de retour suivent la rue sur plus de 150 m', () => {
    const loin = de(P, 'maubeuge2', 'loin-maubeuge3-').filter(m => !nu('maubeuge2', m).endsWith('-sol')).flatMap(sommets), repli = de(M, 'maubeuge3', 'repli-').filter(m => !nu('maubeuge3', m).endsWith('-sol')).flatMap(sommets);
    expect(Math.max(...loin.map(s => s[0]))).toBeGreaterThan(150); expect(Math.min(...loin.map(s => s[0]))).toBeGreaterThan(-8);
    expect(Math.min(...repli.map(s => s[0]))).toBeLessThan(-150); expect(Math.max(...repli.map(s => s[0]))).toBeLessThan(8);
    // avant le raccord : une façade de fermeture de `maubeuge2` 34 à 37 m après la porte, une de `maubeuge3` 35 m avant, larges de 17 m
    const a = murs(P, 'maubeuge2'), b = murs(M, 'maubeuge3');
    expect(a.length).toBeGreaterThan(0); expect(b.length).toBeGreaterThan(0);
    expect(Math.max(...a.map(s => s[0]))).toBeLessThan(1); expect(Math.min(...b.map(s => s[0]))).toBeGreaterThan(-1);
  });

  it('chaque paquet a sa barrière contre son bord, d\'un mur à l\'autre', () => {
    const a = sommets(de(P, 'maubeuge2', 'porte-maubeuge3')[0]), b = sommets(M.mailles.find(m => nu('maubeuge3', m) === 'porte'));
    expect(Math.min(...a.map(s => s[0]))).toBeGreaterThan(-0.1); expect(Math.max(...a.map(s => s[0]))).toBeLessThan(1.2);
    expect(Math.min(...b.map(s => s[0]))).toBeGreaterThan(-4.3); expect(Math.max(...b.map(s => s[0]))).toBeLessThan(-2.9);
    // les murs sont à 8,2 m à gauche et 8,1 m à droite de l'axe
    for (const q of [a, b]) { expect(Math.min(...q.map(s => s[1]))).toBeLessThan(-7.5); expect(Math.max(...q.map(s => s[1]))).toBeGreaterThan(7.6); expect(Math.max(...q.map(s => Math.abs(s[1])))).toBeLessThan(8.3); }
  });

  it('le sol est le même des deux côtés de la porte, sans trou', () => {
    const lire = (p, z, autre, s, t) => { const x = G.x + G.nx * s + G.ny * t, y = G.y + G.ny * s - G.nx * t; let r = null;
      for (const [n, f] of [[`${z}-sol`, 'sol'], [`${autre}-sol`, `${autre}-sol`]]) { const m = p.mailles.find(q => nu(z, q) === n); if (!m) continue; const v = sol(p, [m.nom], x, y, f); if (v && (!r || v.h > r.h)) r = v; }
      return r; };
    let pire = 0, lus = 0, doubles = 0;
    // la chaussée va de -2,5 à 2,75 m de l'axe ; la feuille de sol tirée du voisin s'arrête à 26 m de la porte (`sol` de la fiche, B1015) :
    // au-delà le sol de la vue lointaine est d'une seule teinte (166 pour 154 à 175 dans `maubeuge3`, mesuré à 27 à 30 m)
    for (let s = -24; s <= 25.5; s += 1.5) for (const t of [-2, -0.5, 1, 2.3]) {
      const a = lire(P, 'maubeuge2', 'loin-maubeuge3', s, t), b = lire(M, 'maubeuge3', 'repli', s, t);
      expect(a, `maubeuge2, trou à ${s} m, ${t} m`).toBeTruthy(); expect(b, `maubeuge3, trou à ${s} m, ${t} m`).toBeTruthy();
      const x = G.x + G.nx * s + G.ny * t, y = G.y + G.ny * s - G.nx * t;
      if (sol(P, ['maubeuge2-sol'], x, y) && sol(P, ['loin-maubeuge3-sol'], x, y, 'loin-maubeuge3-sol')?.h > -0.1) doubles++;
      if (sol(M, ['maubeuge3-sol'], x, y) && sol(M, ['repli-sol'], x, y, 'repli-sol')?.h > -0.1) doubles++;
      if (a.h < 0.005 && b.h < 0.005) { lus++; pire = Math.max(pire, Math.abs(a.clarte - b.clarte)); }
    }
    console.log(`T655 raccord : plus grand écart de clarté du sol entre les deux paquets : ${pire} sur ${lus} points`);
    expect(doubles).toBe(0); expect(lus).toBeGreaterThanOrEqual(125); expect(pire).toBeLessThanOrEqual(8);
  });

  it('B1013 : avant la porte de maubeuge4, les deux rangs garés de maubeuge3 laissent plus de 4,7 m de file libre', () => {
    const c = [...ZONES, ...HORS_JEU].find(z => z.nom === 'maubeuge4'), rang = M.vie.garees.map(g => [(g[0] - c.x) * c.nx + (g[1] - c.y) * c.ny, (g[0] - c.x) * c.ny - (g[1] - c.y) * c.nx]).filter(q => q[0] > -40 && q[0] < 0);
    const gauche = rang.filter(q => q[1] < 0).map(q => q[1]), droite = rang.filter(q => q[1] > 0).map(q => q[1]);
    // T710 : deux à gauche au lieu de quatre. (1347.6 ; 2546.8) mordait de 0,66 m sur l'avancée de trottoir ; (1344.8 ; 2539.8) ne mordait pas, elle est partie
    // avec le bout de la rangée, coupée à cet endroit
    expect(gauche.length).toBeGreaterThanOrEqual(2); expect(droite.length).toBeGreaterThanOrEqual(3);
    // d'axe en axe : 5,3 m avant (3,5 m de file pour des voitures de 1,8 m), 6,7 m maintenant (4,9 m de file)
    expect(Math.min(...droite) - Math.max(...gauche)).toBeGreaterThan(6.5);
  });

  // T1310 : `maubeuge2` montre des murs de `maubeuge3` avec son propre atlas, et l'inverse : sali d'un seul côté, le mur changeait de lumière à la porte
  it('les deux paquets portent la même image de façade, salie', () => {
    const image = p => empreinte(p.tex.find(q => q.nom === 'facade')); expect([image(P), image(M)]).toEqual([SALIS.maubeuge2.facade, SALIS.maubeuge3.facade]); expect(image(P)).toBe(image(M));
  });
});
