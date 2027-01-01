// T654, étape 5 : le début de la rue de Maubeuge (`maubeuge1`) et sa suite (`maubeuge2`) se raccordent à leur porte : fronts coupés aux
// mitoyens, vues lointaines tirées du paquet de l'autre, barrières, sol sans trou, plus de façade en travers de la rue.
import fs from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { empreinte, SALIS } from './lieu/empreintes.mjs';
import { charger } from './lieu/index.mjs';
import { sol } from './lieu/raccord.mjs';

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

beforeAll(async () => { P = (await charger('maubeuge1')).paquet; M = await charger('maubeuge2'); G = M.cat; M = M.paquet; });

describe('T654 : raccord de maubeuge1 et de maubeuge2', () => {
  it('chaque paquet dessine l\'autre, et le catalogue les échange', () => {
    const loin = de(P, 'maubeuge1', 'loin-maubeuge2-').map(m => nu('maubeuge1', m)), repli = de(M, 'maubeuge2', 'repli-').map(m => nu('maubeuge2', m));
    expect(loin.length).toBeGreaterThanOrEqual(4); expect(repli.length).toBeGreaterThanOrEqual(4);
    expect([...G.remplace].sort()).toEqual(loin.map(n => `zone-maubeuge1-${n}`).sort());
    expect([...G.repli].sort()).toEqual(repli.sort());
  });

  it('les fronts changent de paquet aux mitoyens de la porte, sans trou ni double', () => {
    const p = rangees('maubeuge1'), m = rangees('maubeuge2');
    for (const cote of [-1, 1]) {
      const fin = Math.max(...p.filter(r => r.a[1] * cote > 0).flatMap(r => [r.a[0], r.b[0]])), debut = Math.min(...m.filter(r => r.a[1] * cote > 0).flatMap(r => [r.a[0], r.b[0]]));
      expect(Math.abs(fin - debut), `côté ${cote} : maubeuge1 finit à ${fin.toFixed(2)} m, maubeuge2 commence à ${debut.toFixed(2)} m`).toBeLessThan(0.3);
      // mitoyens relevés : 2,69 m avant la porte côté impair, 4,42 m côté pair
      expect(Math.abs(fin)).toBeLessThan(5);
    }
  });

  it('aucune façade en travers de la rue ; la vue lointaine et la vue de retour suivent la rue sur plus de 150 m', () => {
    const loin = de(P, 'maubeuge1', 'loin-maubeuge2-').filter(m => !nu('maubeuge1', m).endsWith('-sol')).flatMap(sommets), repli = de(M, 'maubeuge2', 'repli-').filter(m => !nu('maubeuge2', m).endsWith('-sol')).flatMap(sommets);
    expect(Math.max(...loin.map(s => s[0]))).toBeGreaterThan(150); expect(Math.min(...loin.map(s => s[0]))).toBeGreaterThan(-8);
    expect(Math.min(...repli.map(s => s[0]))).toBeLessThan(-150); expect(Math.max(...repli.map(s => s[0]))).toBeLessThan(8);
    // avant le raccord : une façade de fermeture de `maubeuge1` 19 m après la porte, une de `maubeuge2` 35 m avant, larges de 17 m
    const a = murs(P, 'maubeuge1'), b = murs(M, 'maubeuge2');
    expect(a.length).toBeGreaterThan(0); expect(b.length).toBeGreaterThan(0);
    expect(Math.max(...a.map(s => s[0]))).toBeLessThan(1); expect(Math.min(...b.map(s => s[0]))).toBeGreaterThan(-1);
  });

  it('chaque paquet a sa barrière contre son bord, d\'un mur à l\'autre', () => {
    const a = sommets(de(P, 'maubeuge1', 'porte-maubeuge2')[0]), b = sommets(M.mailles.find(m => nu('maubeuge2', m) === 'porte'));
    expect(Math.min(...a.map(s => s[0]))).toBeGreaterThan(-0.1); expect(Math.max(...a.map(s => s[0]))).toBeLessThan(1.2);
    expect(Math.min(...b.map(s => s[0]))).toBeGreaterThan(-4.3); expect(Math.max(...b.map(s => s[0]))).toBeLessThan(-2.9);
    // les murs sont à 8,4 m à gauche et 7,5 m à droite de l'axe
    for (const q of [a, b]) { expect(Math.min(...q.map(s => s[1]))).toBeLessThan(-7.9); expect(Math.max(...q.map(s => s[1]))).toBeGreaterThan(7.0); expect(Math.max(...q.map(s => Math.abs(s[1])))).toBeLessThan(8.6); }
  });

  it('le sol est le même des deux côtés de la porte, sans trou', () => {
    const lire = (p, z, autre, s, t) => { const x = G.x + G.nx * s + G.ny * t, y = G.y + G.ny * s - G.nx * t; let r = null;
      for (const [n, f] of [[`${z}-sol`, 'sol'], [`${autre}-sol`, `${autre}-sol`]]) { const m = p.mailles.find(q => nu(z, q) === n); if (!m) continue; const v = sol(p, [m.nom], x, y, f); if (v && (!r || v.h > r.h)) r = v; }
      return r; };
    let pire = 0, lus = 0, doubles = 0;
    for (let s = -24; s <= 30; s += 1.5) for (const t of [-3.5, -1.5, 0.5, 2]) {
      const a = lire(P, 'maubeuge1', 'loin-maubeuge2', s, t), b = lire(M, 'maubeuge2', 'repli', s, t);
      expect(a, `maubeuge1, trou à ${s} m, ${t} m`).toBeTruthy(); expect(b, `maubeuge2, trou à ${s} m, ${t} m`).toBeTruthy();
      // un seul sol par paquet : celui du lieu s'arrête où commence celui tiré du voisin (les deux, au même niveau, scintilleraient)
      const x = G.x + G.nx * s + G.ny * t, y = G.y + G.ny * s - G.nx * t;
      if (sol(P, ['maubeuge1-sol'], x, y) && sol(P, ['loin-maubeuge2-sol'], x, y, 'loin-maubeuge2-sol')?.h > -0.1) doubles++;
      if (sol(M, ['maubeuge2-sol'], x, y) && sol(M, ['repli-sol'], x, y, 'repli-sol')?.h > -0.1) doubles++;
      // sur la chaussée seulement : un abaissé de trottoir (1,2 cm) est dans les bordures d'un paquet et dans le sol tiré de l'autre
      if (a.h < 0.005 && b.h < 0.005) { lus++; pire = Math.max(pire, Math.abs(a.clarte - b.clarte)); }
    }
    console.log(`T654 raccord : plus grand écart de clarté du sol entre les deux paquets : ${pire} sur ${lus} points`);
    expect(doubles).toBe(0); expect(lus).toBeGreaterThanOrEqual(120); expect(pire).toBeLessThanOrEqual(8);
  });

  // T1310 : `maubeuge1` montre des murs de `maubeuge2` avec son propre atlas, et l'inverse : sali d'un seul côté, le mur changeait de lumière à la porte
  it('les deux paquets portent la même image de façade, salie', () => {
    const image = p => empreinte(p.tex.find(q => q.nom === 'facade')); expect([image(P), image(M)]).toEqual([SALIS.maubeuge1.facade, SALIS.maubeuge2.facade]); expect(image(P)).toBe(image(M));
  });
});
