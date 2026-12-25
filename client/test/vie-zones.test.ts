// Vie des zones (T270, shared/vie-zones.ts) : passants et voitures garées tirés du paquet, hors des solides et des files ; la foule
// agrandie ne change rien à la place ; un passant de la zone se pousse, marche à son allure, fait halte et reste hors des obstacles.
import { describe, expect, it } from 'vitest';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';
import { addAmbient, stepAmbient, A_WALK, type AmbCrowd } from '@shared/ambiance';
import { makeCrowd, nearCrowd, specX, specY, stepCrowd } from '@shared/concert';
import { garer, haltes, installer, peupler, reserver, retirer, ZGENS_N, type Peuple } from '@shared/comportements/vie-zones';
import { fermerZone, LANES, makeProps, ouvrirZone, STATICS, type SolidShape } from '@shared/world';
import { nomPaquet, ZONES, type ZoneSim } from '@shared/zones';

const cat = ZONES[0];
// le paquet de la version du catalogue, pour ne pas suivre ses numéros à la main
const textes = import.meta.glob<string>('../public/zones/*.txt', { query: '?raw', import: 'default', eager: true });
const texte = textes[`../public/zones/${nomPaquet(cat)}`];
const brut = await decompresser(deBase64(texte));
const paquet = () => lirePaquet(brut.slice(), cat);
const props = makeProps();
const foule = () => addAmbient(makeCrowd(), props);
const dedans = (s: SolidShape, x: number, y: number, m: number) => s.kind === 'circle' ? Math.hypot(x - s.x, y - s.y) < s.r + m
  : Math.abs((x - s.x) * (s.ca ?? 1) + (y - s.y) * (s.sa ?? 0)) < s.hw + m && Math.abs((y - s.y) * (s.ca ?? 1) - (x - s.x) * (s.sa ?? 0)) < s.hh + m;
const fileA = (x: number, y: number) => Math.min(...LANES.map(l => { let d = 1e9; for (let i = 0; i < l.n; i++) d = Math.min(d, Math.hypot(l.x[i] - x, l.y[i] - y)); return d; }));
const poser = (sim: ZoneSim, vie = { gens: [] as number[][], garees: [] as number[][] }) => { const g = garer(sim, vie, cat); return { g, p: peupler(sim, vie, cat) }; };
const libres = (p: Peuple, c: AmbCrowd) => { for (let i = c.amb.fin; i < c.amb.fin + p.liste.length; i++) c.out[i] = 0; };

describe('vie de la rue Royale', () => {
  const sim = paquet().sim, { g, p } = poser(sim);
  it('pose une soixantaine de passants, marcheurs, groupes et vitrines, hors des solides et des files', () => {
    expect(p.liste.length).toBe(ZGENS_N);
    const marcheurs = p.liste.filter(q => q.kind);
    expect(marcheurs.length).toBeGreaterThan(25); expect(marcheurs.length).toBeLessThan(55);
    expect(Math.max(...marcheurs.map(q => q.v)) - Math.min(...marcheurs.map(q => q.v))).toBeGreaterThan(0.3);
    for (const q of p.liste) for (let s = 0; s <= (q.kind ? q.len : 0); s += 0.5) {
      const x = q.x + q.ux * s, y = q.y + q.uy * s;
      expect(sim.solides.some(o => dedans(o, x, y, 0.2)), `${x},${y}`).toBe(false);
      expect(fileA(x, y)).toBeGreaterThan(2.5);
    }
    // personne l'un dans l'autre au départ
    const debout = p.liste.filter(q => !q.kind);
    for (let i = 0; i < debout.length; i++) for (let j = 0; j < i; j++) expect(Math.hypot(debout[i].x - debout[j].x, debout[i].y - debout[j].y)).toBeGreaterThan(0.48);
  });
  it('gare des voitures le long des trottoirs, hors des files, avec leurs ronds solides', () => {
    expect(g.length).toBeGreaterThan(8); expect(g.length).toBeLessThanOrEqual(20);
    expect(sim.solides.filter(s => s.tag === 'garee').length).toBe(3 * g.length);
    // à 1,05 m de la bordure du trottoir d'en face, telle que le paquet la donne
    const auBord = (v: { x: number; y: number }) => Math.min(...sim.trottoirs.flatMap(p => p.map(([ax, ay], i) => {
      const [bx, by] = p[(i + 1) % p.length];
      return Math.abs(ax - bx) < 0.01 && v.y > Math.min(ay, by) && v.y < Math.max(ay, by) ? Math.abs(v.x - ax) : Infinity;
    })));
    for (const v of g) { expect(fileA(v.x, v.y)).toBeGreaterThan(2); expect(auBord(v)).toBeCloseTo(1.05, 2); }
    // les deux côtés, chacun dans son sens
    expect(g.some(v => v.x > 0) && g.some(v => v.x < 0)).toBe(true);
    for (const v of g) expect(Math.sign(Math.sin(v.h))).toBe(Math.sign(v.x));
  });
  it('est la même sur tous les téléphones ; aucune voiture dans un jardin, les lignes du paquet priment', () => {
    const b = poser(paquet().sim);
    expect(b.p.liste).toEqual(p.liste); expect(b.g).toEqual(g);
    expect(garer({ ...paquet().sim, pietons: true }, { gens: [], garees: [] }, cat)).toEqual([]);
    expect(garer(paquet().sim, { gens: [], garees: [[7, 250, 0, 1, 0x123456]] }, cat)).toEqual([{ x: 7, y: 250, h: 0, model: 1, color: 0x123456 }]);
  });
});

describe('vie du jardin des Tuileries', () => {
  const T = ZONES.find(z => z.nom === 'tuileries')!;
  const lire = async () => lirePaquet(await decompresser(deBase64(textes[`../public/zones/${nomPaquet(T)}`])), T).sim;
  const surAllee = (t: [number, number][][], x: number, y: number) => t.some(p => { let c = false;
    for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [xi, yi] = p[i], [xj, yj] = p[j]; if ((yi > y) !== (yj > y) && x < xi + (y - yi) * (xj - xi) / (yj - yi)) c = !c; }
    return c; });
  it('les promeneurs restent dans le jardin, hors des solides (bassins, arbres, chaises) et, avec des allées, hors des pelouses', async () => {
    const sim = await lire(), p = peupler(sim, { gens: [], garees: [] }, T);
    expect(sim.pietons).toBe(true); expect(p.liste.length).toBe(ZGENS_N); expect(p.liste.filter(q => q.kind).length).toBeGreaterThan(20);
    for (const q of p.liste) for (let s = 0; s <= (q.kind ? q.len : 0); s += 0.5) {
      const x = q.x + q.ux * s, y = q.y + q.uy * s, ou = `${x},${y}`;
      // derrière la grille, dans l'aire, hors de tout solide
      expect(x, ou).toBeGreaterThan(T.x + 0.5);
      expect(sim.aire.some(b => dedans(b as SolidShape, x, y, 0)), ou).toBe(true);
      expect(sim.solides.some(o => dedans(o, x, y, 0.2)), ou).toBe(false);
      if (sim.trottoirs.length) expect(surAllee(sim.trottoirs, x, y), ou).toBe(true);
    }
  });
  it('avec des allées dans le paquet, personne n\'en sort (allée fabriquée ; témoin : sans elle, des gens sont ailleurs)', async () => {
    const allee: [number, number][] = [[200, -6], [420, -6], [420, 6], [200, 6]];
    const sim = await lire(), sans = peupler(sim, { gens: [], garees: [] }, T), avec = peupler({ ...sim, trottoirs: [allee] }, { gens: [], garees: [] }, T);
    expect(sans.liste.some(q => !surAllee([allee], q.x, q.y))).toBe(true);
    expect(avec.liste.length).toBeGreaterThan(10);
    for (const q of avec.liste) for (let s = 0; s <= (q.kind ? q.len : 0); s += 0.5) expect(surAllee([allee], q.x + q.ux * s, q.y + q.uy * s), `${q.x},${q.y}`).toBe(true);
  });
});

describe('les passants dans la foule', () => {
  it('la foule agrandie ne change rien à la place', () => {
    const a = foule(), b = reserver(foule()), body = [{ x: 10, y: 0, r: 0.4 }];
    for (let k = 0; k < 600; k++) { stepAmbient(a, 1 / 60, body); stepCrowd(a, body, 1 / 60); stepAmbient(b, 1 / 60, body); haltes(b, 1 / 60); stepCrowd(b, body, 1 / 60); }
    expect(b.n).toBe(a.n + ZGENS_N);
    for (let i = 0; i < a.n; i++) expect([b.hx[i], b.hy[i], b.ox[i], b.h[i]]).toEqual([a.hx[i], a.hy[i], a.ox[i], a.h[i]]);
  });
  it('marchent à leur allure, font halte, restent hors des obstacles, se poussent et se retirent', () => {
    const sim = paquet().sim, { p } = poser(sim), c = reserver(foule()), fin = c.amb.fin;
    expect(nearCrowd(c, 10, 250, 1)).toBe(false);
    installer(c, p); libres(p, c); ouvrirZone(sim, cat.porte);
    try {
      let haltesVues = 0, loin = 0;
      const x0 = Array.from({ length: c.n }, (_, i) => c.hx[i]), y0 = Array.from({ length: c.n }, (_, i) => c.hy[i]);
      for (let k = 0; k < 60 * 60; k++) {
        stepAmbient(c, 1 / 60, [], false); haltes(c, 1 / 60);
        for (let i = fin; i < fin + p.liste.length; i++) {
          if (c.amb.st[i] === 3) haltesVues++;
          if (k % 30 === 0) { expect(STATICS.some(o => dedans(o as SolidShape, c.hx[i], c.hy[i], 0.15))).toBe(false); loin = Math.max(loin, Math.hypot(c.hx[i] - x0[i], c.hy[i] - y0[i])); }
        }
      }
      expect(haltesVues).toBeGreaterThan(600); expect(loin).toBeGreaterThan(8);
      // un corps sur un passant arrêté le pousse ; il revient ensuite
      const i = fin + p.liste.findIndex(q => !q.kind), x = c.hx[i], y = c.hy[i];
      expect(nearCrowd(c, x, y, 0.4)).toBe(true);
      for (let k = 0; k < 30; k++) stepCrowd(c, [{ x: x + 0.2, y, r: 0.35 }], 1 / 60);
      expect(x - specX(c, i)).toBeGreaterThan(0.2);
      for (let k = 0; k < 600; k++) stepCrowd(c, [], 1 / 60);
      expect(Math.hypot(specX(c, i) - x, specY(c, i) - y)).toBeLessThan(0.05);
      retirer(c);
      expect(nearCrowd(c, x, y, 0.4)).toBe(false);
      for (let j = fin; j < c.n; j++) { expect(c.out[j]).toBe(1); expect(c.loop[j]).toBe(A_WALK); }
    } finally { fermerZone(cat.nom, cat.porte); }
  });
});
