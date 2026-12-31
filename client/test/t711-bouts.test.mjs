// T711 : les bouts fermés de la rue Vignon et de la rue de Sèze ont de vraies devantures, et l'aire de `vignon` va jusqu'à la barrière de la rue Tronchet
// (docs/lieux/vignon.md, « T711 »). Lit les paquets livrés et les fiches, pas le catalogue : `vignon` peut être hors du jeu. Avec les paquets et l'aire de T709, tout échoue.
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { boiteAire, dansZone } from '@shared/zones';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';

const fiche = n => JSON.parse(fs.readFileSync(new URL(`../../tools/lieux/${n}/fiche.json`, import.meta.url), 'utf8'));
/** Triangles [x, y, hauteur] des maillages `noms` du lieu `n` qui portent la clé `cle` (vide : dessinés porte ouverte aussi). */
async function commerces(n, cle, noms = /boutiques-(ombre|soleil)$/) {
  const version = fiche(n).paquet.version, t = fs.readFileSync(new URL(`../public/zones/${n}-v${version}.txt`, import.meta.url), 'utf8'), p = lirePaquet(await decompresser(deBase64(t)), { nom: n, version }, t.length), r = [];
  for (const m of p.mailles) {
    if (!noms.test(m.nom)) continue;
    const P = m.att.position.a, I = m.idx, coupes = m.coupes ?? []; let debut = 0;
    for (const [c, nb] of [['', I.length / 3 - coupes.reduce((s, q) => s + q[1], 0)], ...coupes]) {
      if (c === cle) for (let k = debut; k < debut + nb; k++) r.push([0, 1, 2].map(j => { const i = 3 * I[3 * k + j]; return [P[i], -P[i + 2], P[i + 1]]; }));
      debut += nb;
    }
  }
  return r;
}
/** Part de la ligne de a à b (pas de 0,25 m) devant laquelle un triangle de commerce passe à moins de 0,6 m, entre 0,5 et 3 m de haut. */
function garni(T, [ax, ay], [bx, by]) {
  const L = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / L, uy = (by - ay) / L, n = Math.floor(L / 0.25), l = new Uint8Array(n);
  for (const t of T) {
    const q = t.map(([x, y]) => [(x - ax) * ux + (y - ay) * uy, Math.abs((y - ay) * ux - (x - ax) * uy)]);
    if (q.some(v => v[1] > 0.6) || Math.max(...t.map(v => v[2])) < 0.5 || Math.min(...t.map(v => v[2])) > 3) continue;
    const a = Math.min(...q.map(v => v[0])), b = Math.max(...q.map(v => v[0])); for (let k = Math.max(0, Math.ceil(a / 0.25)); k < n && k * 0.25 <= b; k++) l[k] = 1;
  }
  return l.reduce((s, v) => s + v, 0) / n;
}

describe('T711 : les bouts fermés', () => {
  it('rue de Sèze vue de la place, porte fermée : des vitrines à la toile des commerces sur les deux rives', async () => {
    // mesuré le 28 déc. : 0,68 au nord (une porte d'immeuble et des croisées entre les commerces) et 0,93 au sud
    const T = await commerces('madeleine', 'vignon/voisin');
    expect(garni(T, [49, 672.6], [76, 672.6])).toBeGreaterThan(0.6); expect(garni(T, [66, 662.6], [77, 662.6])).toBeGreaterThan(0.85);
  });
  it('rue Vignon vue de la rue Tronchet, porte fermée : des vitrines sur les deux rives, jusqu\'à 90 m de la porte', async () => {
    // mesuré le 28 déc. : 0,57 à l'est, 0,79 à l'ouest
    const T = await commerces('tronchet', 'vignon-vignon/voisin');
    expect(garni(T, [51.1, 792], [29.5, 865.5])).toBeGreaterThan(0.5); expect(garni(T, [35.9, 804.1], [21.7, 852.6])).toBeGreaterThan(0.7);
  });
  it('les bacs qui ferment la rue Vignon partent en entier avec la barrière : aucun triangle n\'en reste devant les vitrines', async () => {
    const bacs = T => T.filter(t => t.every(([x, y, z]) => x > 14.05 && x < 15.05 && y > 899 && y < 914.5 && z < 1.5) && t.some(q => q[2] > 0.5));
    expect(bacs(await commerces('tronchet', 'vignon-vignon', /-mobilier/)).length).toBeGreaterThan(50); expect(bacs(await commerces('tronchet', '', /-mobilier/))).toEqual([]);
  });
  it('l\'aire de `vignon` va de la rue à la barrière de la rue Tronchet : 20 m à 50 degrés de la porte, à 1,3 m des murs, sans bord invisible', () => {
    const c = fiche('vignon').catalogue, B = c.aire.map(boiteAire), l = c.liens.find(q => q.avec === 'tronchet'), a = 50 * Math.PI / 180, hors = [];
    for (let s = 1; s <= 20; s += 0.25) { const x = l.x + s * Math.cos(a), y = l.y - s * Math.sin(a); if (!dansZone(x, y, 1.3, B)) hors.push([+x.toFixed(1), +y.toFixed(1)]); }
    expect(hors).toEqual([]);
    // la placette au nord de la bouche se parcourt aussi
    for (const [x, y] of [[13.5, 895], [13.5, 903], [13, 909]]) expect(dansZone(x, y, 0.4, B), `${x} ${y}`).toBe(true);
  });
});
