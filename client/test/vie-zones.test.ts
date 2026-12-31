// Vie des zones (T270, shared/vie-zones.ts) : passants et voitures garées tirés du paquet, hors des solides et des files ; la foule
// agrandie ne change rien à la place ; un passant de la zone se pousse, marche à son allure, fait halte et reste hors des obstacles.
import { ASSIS_JARDIN } from '@shared/comportements/assis';
import { GENS } from '@shared/comportements/enfants';
import { describe, expect, it } from 'vitest';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';
import { addAmbient, stepAmbient, A_WALK, type AmbCrowd } from '@shared/ambiance';
import { makeCrowd, nearCrowd, specX, specY, stepCrowd } from '@shared/concert';
import { garer, haltes, installer, peupler, reserver, retirer, ZGENS_N, type Peuple } from '@shared/comportements/vie-zones';
import { fermerZone, LANES, makeProps, ouvrirZone, STATICS, type SolidShape } from '@shared/world';
import { boiteAire, nomPaquet, ZONES, type ZoneSim } from '@shared/zones';

const cat = ZONES[0], catPlace = ZONES.find(z => z.nom === 'madeleine')!;
// le paquet de la version du catalogue, pour ne pas suivre ses numéros à la main
const textes = import.meta.glob<string>('../public/zones/*.txt', { query: '?raw', import: 'default', eager: true });
const texte = textes[`../public/zones/${nomPaquet(cat)}`];
const brut = await decompresser(deBase64(texte));
const brutPlace = await decompresser(deBase64(textes[`../public/zones/${nomPaquet(catPlace)}`]));
const paquet = () => lirePaquet(brut.slice(), cat);
const props = makeProps();
const foule = () => addAmbient(makeCrowd(), props);
const dedans = (s: SolidShape, x: number, y: number, m: number) => s.kind === 'circle' ? Math.hypot(x - s.x, y - s.y) < s.r + m
  : Math.abs((x - s.x) * (s.ca ?? 1) + (y - s.y) * (s.sa ?? 0)) < s.hw + m && Math.abs((y - s.y) * (s.ca ?? 1) - (x - s.x) * (s.sa ?? 0)) < s.hh + m;
const fileA = (x: number, y: number) => Math.min(...LANES.map(l => { let d = 1e9; for (let i = 0; i < l.n; i++) d = Math.min(d, Math.hypot(l.x[i] - x, l.y[i] - y)); return d; }));
const poser = (sim: ZoneSim, vie = { gens: [] as number[][], garees: [] as number[][] }, c = cat) => { const g = garer(sim, vie, c); return { g, p: peupler(sim, vie, c) }; };
const libres = (p: Peuple, c: AmbCrowd) => { for (let i = c.amb.fin; i < c.amb.fin + p.liste.length; i++) c.out[i] = 0; };

describe('vie de la rue Royale', () => {
  const sim = paquet().sim, { g, p } = poser(sim);
  // T556 : la place de la Madeleine, lieu à part, avec ses propres passants et ses voitures
  const place = lirePaquet(brutPlace.slice(), catPlace).sim, M = poser(place, undefined, catPlace);
  it('pose une soixantaine de passants, marcheurs, groupes et vitrines, hors des solides et des files', () => {
    expect(p.liste.length).toBe(ZGENS_N);
    const marcheurs = p.liste.filter(q => q.kind);
    expect(marcheurs.length).toBeGreaterThan(40); expect(marcheurs.length).toBeLessThan(110);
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
    const tout = [...g, ...M.g];
    expect(tout.length).toBeGreaterThan(80); expect(tout.length).toBeLessThan(140); expect(g.length).toBeGreaterThan(30);
    // aucune voiture de l'un sur une voiture de l'autre, de part et d'autre de la porte
    for (const v of g) for (const w of M.g) expect(Math.hypot(v.x - w.x, v.y - w.y)).toBeGreaterThan(4);
    // T281 : jusqu'au bout de la place, et le long de la grille de l'église des deux côtés
    expect(tout.filter(v => v.y > 620).length).toBeGreaterThan(5);
    for (const s of [-1, 1]) expect(tout.filter(v => Math.abs(v.x - s * 30.6) < 0.1).length).toBeGreaterThan(5);
    expect(sim.solides.filter(s => s.tag === 'garee').length).toBe(3 * g.length);
    // à 1,05 m de la bordure du trottoir d'en face, telle que le paquet la donne
    const auBord = (v: { x: number; y: number }) => Math.min(...sim.trottoirs.flatMap(p => p.map(([ax, ay], i) => {
      const [bx, by] = p[(i + 1) % p.length];
      return Math.abs(ax - bx) < 0.01 && v.y > Math.min(ay, by) && v.y < Math.max(ay, by) ? Math.abs(v.x - ax) : Infinity;
    })));
    for (const v of g) { expect(fileA(v.x, v.y)).toBeGreaterThan(2); if (Math.abs(Math.abs(v.x) - 30.6) > 0.1) expect(auBord(v), `${v.x},${v.y}`).toBeCloseTo(1.05, 2); }
    // les deux côtés, chacun dans son sens
    expect(g.some(v => v.x > 0) && g.some(v => v.x < 0)).toBe(true);
    for (const v of g) expect(Math.sign(Math.sin(v.h))).toBe(Math.sign(v.x));
  });
  it('en met partout sur la zone, et du monde aux terrasses, aux étals et au pied des marches', () => {
    // par tranche de 100 m depuis la porte : personne ne s'arrêtait au-delà de 300 m
    for (let t = 0; t < 5; t++) expect([...p.liste, ...M.p.liste].filter(q => q.y - cat.y >= t * 100 && q.y - cat.y < (t + 1) * 100).length, `tranche ${t}`).toBeGreaterThan(10);
    const pres = (tag: string, d: number) => place.solides.filter(o => o.tag === tag && o.kind === 'box').map(o => M.p.liste.filter(q => !q.kind && dedans(o, q.x, q.y, d)).length);
    for (const n of pres('zone-terrasse', 1.7)) expect(n).toBeGreaterThanOrEqual(2);
    for (const n of pres('zone-marches', 4)) expect(n).toBeGreaterThanOrEqual(5);
    expect(pres('zone-kiosque', 1.7).filter(n => n > 0).length).toBeGreaterThan(5);
  });
  it('est la même sur tous les téléphones ; aucune voiture dans un jardin, les lignes du paquet priment', () => {
    const b = poser(paquet().sim);
    expect(b.p.liste).toEqual(p.liste); expect(b.g).toEqual(g);
    expect(garer({ ...paquet().sim, pietons: true }, { gens: [], garees: [] }, cat)).toEqual([]);
    expect(garer(paquet().sim, { gens: [], garees: [[7, 250, 0, 1, 0x123456]] }, cat)).toMatchObject([{ x: 7, y: 250, h: 0, model: 1, color: 0x123456 }]);
  });
});

describe('vie du jardin des Tuileries', () => {
  const T = ZONES.find(z => z.nom === 'tuileries')!;
  const lire = async () => lirePaquet(await decompresser(deBase64(textes[`../public/zones/${nomPaquet(T)}`])), T);
  // les pelouses et les massifs : tuileries.test.mjs (T261)
  it('les promeneurs restent derrière la grille, dans l\'aire et hors des solides (bassins, arbres, chaises)', async () => {
    const paq = await lire(), sim = paq.sim, p = peupler(sim, paq.vie, T);
    expect(sim.pietons).toBe(true); expect(p.liste.length).toBe(ZGENS_N); expect(p.liste.filter(q => q.kind).length).toBeGreaterThan(20);
    for (const q of p.liste) for (let s = 0; s <= (q.kind ? q.len : 0); s += 0.5) {
      const x = q.x + q.ux * s, y = q.y + q.uy * s, ou = `${x},${y}`;
      // derrière la grille, dans l'aire, hors de tout solide
      expect(x, ou).toBeGreaterThan(T.x + 0.5);
      expect(sim.aire.some(b => dedans(b as SolidShape, x, y, 0)), ou).toBe(true);
      expect(sim.solides.some(o => dedans(o, x, y, 0.2)), ou).toBe(false);
    }
  });
  it('un segment de marche ne repart pas vers la place, à travers les bornes (couloir nu fabriqué)', () => {
    const sim: ZoneSim = { nom: 'tuileries', pietons: true, aire: [boiteAire([118, 0, 18, 2.9])], solides: [], trottoirs: [] };
    const p = peupler(sim, { gens: [], garees: [] }, T), marcheurs = p.liste.filter(q => q.kind);
    expect(marcheurs.length).toBeGreaterThan(0);
    for (const q of marcheurs) expect(Math.min(q.x, q.x + q.ux * q.len), `${q.x},${q.y}`).toBeGreaterThan(T.x + 0.5);
  });
});

describe('les passants dans la foule', () => {
  it('la foule agrandie ne change rien à la place', () => {
    const a = foule(), b = reserver(foule()), body = [{ x: 10, y: 0, r: 0.4 }];
    for (let k = 0; k < 600; k++) { stepAmbient(a, 1 / 60, body); stepCrowd(a, body, 1 / 60); stepAmbient(b, 1 / 60, body); haltes(b, 1 / 60); stepCrowd(b, body, 1 / 60); }
    // les passants, les gens assis (T280), puis ceux des vitrines (T482)
    expect(b.vitr).toBe(a.n + ZGENS_N + ASSIS_JARDIN); expect(b.n).toBe(b.vitr! + GENS.length);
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
