// T302, troisième partie (docs/domaines/zones.md) : dos des baraques à fleurs, bottes inégales, nord de l'église d'après le
// relevé, second ton de pierre. Lu dans le paquet publié, sans navigateur.
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { ZONES, nomPaquet } from '../../shared/zones';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';

const CAT = ZONES.find(z => z.nom === 'royale'), texte = fs.readFileSync(path.resolve(import.meta.dirname, '../public/zones', nomPaquet(CAT)), 'utf8');
const paquet = lirePaquet(await decompresser(deBase64(texte)), CAT, texte.length);
const maille = nom => paquet.mailles.find(m => m.nom === nom), mat = nom => paquet.mats.find(m => m.nom === nom);
const MOBILIER = ['royale-mobilier', 'royale-mobilier-no', 'royale-mobilier-ne'], BARAQUES = [[540, 546], [557, 571], [574, 581], [584, 599], [601, 616]];
/** Sommets du mobilier (x, y de la simulation, hauteur) dans une boîte. */
const dans = (x0, x1, y0, y1, z0, z1) => { const r = [];
  for (const nom of MOBILIER) { const P = maille(nom).att.position.a; for (let i = 0; i < P.length; i += 3) if (P[i] > x0 && P[i] < x1 && -P[i + 2] > y0 && -P[i + 2] < y1 && P[i + 1] > z0 && P[i + 1] < z1) r.push([P[i], -P[i + 2], P[i + 1]]); }
  return r; };
const meuble = (genre, x, y) => paquet.vie.mobilier.some(m => m[0] === genre && Math.abs(m[1] - x) < 0.02 && Math.abs(m[2] - y) < 0.02);

describe('T302 : place de la Madeleine, troisième partie', () => {
  it('le dos de chaque baraque à fleurs est garni (baies, tablette, cagettes) et son solide couvre les cagettes', () => {
    for (const [y0, y1] of BARAQUES) {
      // au-delà du mur du fond (x = 44,5) et sous la banne : rien n'y était avant (le toit déborde plus haut, à 2,45 m)
      const dos = dans(44.505, 45.2, y0, y1, 0, 2.0);
      expect(dos.length).toBeGreaterThan(60); expect(dos.some(p => p[2] < 0.35 && p[0] > 44.9)).toBe(true);
      const s = paquet.sim.solides.filter(q => q.tag === 'zone-kiosque' && Math.abs(q.y - (y0 + y1) / 2) < 0.02 && Math.abs(q.hh - (y1 - y0) / 2) < 0.02);
      expect(s.length).toBe(1); expect(s[0].x + s[0].hw).toBeGreaterThan(45.05); expect(s[0].x + s[0].hw).toBeLessThan(45.2);
      for (const p of dos) if (p[2] < 0.7) expect(p[0]).toBeLessThan(s[0].x + s[0].hw);
    }
  });

  it('les bottes de fleurs ne sont plus une grille : hauteurs inégales devant la grande baraque', () => {
    const tetes = dans(38.3, 40.15, 557, 571, 0.6, 1.6), hauteurs = new Set(tetes.map(p => Math.round(p[2] * 100)));
    expect(tetes.length).toBeGreaterThan(100); expect(hauteurs.size).toBeGreaterThanOrEqual(15);
  });

  it('au nord de l\u2019église, ce que le relevé donne : candélabres, feux et potelets des traversées, arceaux, bouche de métro', () => {
    expect(meuble('reverbere', -25.4, 647.1)).toBe(true); expect(meuble('reverbere', 34.4, 647.1)).toBe(true);
    const nord = g => paquet.vie.mobilier.filter(m => m[0] === g && m[2] > 645 && m[2] < 660);
    expect(nord('feu').length).toBe(4); expect(nord('potelet').length).toBe(16);
    for (const m of [...nord('feu'), ...nord('potelet')]) expect(paquet.sim.solides.some(s => Math.abs(s.x - m[1]) < 0.02 && Math.abs(s.y - m[2]) < 0.02)).toBe(true);
    // arceaux et deux-roues : sous 1,1 m, couverts par un solide ; la bouche de métro et son garde-corps
    for (const [x0, x1, y0, y1, n] of [[-41.5, -39.3, 626.3, 635.9, 100], [-6.0, 0.2, 659.5, 661.7, 100], [60.1, 62.3, 620.6, 625.1, 100], [59.3, 61.3, 629.4, 631.4, 7]]) {
      const P = dans(x0, x1, y0, y1, -0.01, 1.12); expect(P.length).toBeGreaterThan(n);
      for (const p of P) expect(paquet.sim.solides.some(s => Math.abs(p[0] - s.x) <= s.hw + 0.02 && Math.abs(p[1] - s.y) <= s.hh + 0.02)).toBe(true);
    }
  });

  it('un second ton de pierre pour des immeubles du nord et de la place : mêmes textures et même base, une autre couleur, pas d\u2019atlas de plus', () => {
    const rapports = [];
    for (const k of ['', '-dos', '-ombre']) {
      const a = mat('z-mur' + k), b = mat('z-mur' + k + '-b');
      expect(b.base).toBe(a.base); expect(b.tex).toEqual(a.tex);
      rapports.push(b.coul.map((v, i) => v / a.coul[i]));
    }
    for (const r of rapports) for (let i = 0; i < 3; i++) { expect(r[i]).toBeCloseTo(rapports[0][i], 3); expect(r[i]).toBeLessThan(0.9); expect(r[i]).toBeGreaterThan(0.6); }
    const tons = ['royale-murs-b', 'royale-murs-dos-b', 'royale-murs-ombre-b'].map(maille), unis = ['royale-murs', 'royale-murs-dos', 'royale-murs-ombre'].map(maille);
    tons.forEach((m, i) => { expect(m.mat).toBe(unis[i].mat + '-b'); expect(Object.keys(m.att).sort()).toEqual(Object.keys(unis[i].att).sort()); });
    // la rue au sud du carrefour garde son ordonnance d'un seul ton ; le second ton reste minoritaire
    for (const m of tons) { const P = m.att.position.a; for (let i = 2; i < P.length; i += 3) expect(-P[i]).toBeGreaterThan(360); }
    const part = tons.reduce((n, m) => n + m.tri, 0) / [...tons, ...unis].reduce((n, m) => n + m.tri, 0);
    expect(part).toBeGreaterThan(0.08); expect(part).toBeLessThan(0.45);
    expect(paquet.tex.filter(t => t.nom.startsWith('facade')).length).toBe(2); expect(paquet.mailles.length).toBeLessThanOrEqual(40);
  });
});
