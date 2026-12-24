// T64c : pièces du festival de la place de nuit. Posées sur la demi-place, hors des voies, du concert, des ballons, des départs,
// du chantier et des cabines, sans toucher aucun solide du décor ; le manège passe au-dessus des têtes ; mouvements bornés.
import { describe, expect, it } from 'vitest';
import { abscisseAllumeur, ALLUMEURS, BOUCLES, cerclesFestival, LONGUEUR_ROUTE, procheRoute, surRoute, chaises, FINALE, flamme, flammeBouche, longueurBoucle, MANEGE, ondule, PIECES_FESTIVAL, posVelo, surBoucle, VELOS } from '@shared/festival';
import { staticGap, BALLOON_SPOTS, CHANTIERS, LANES, laneDist, START_LINE, STATICS, surfaceAt } from '@shared/world';
import { makeCrowd, STAGE } from '@shared/concert';
import { CAR_SPAWNS } from '@shared/proto';
import { CABINES } from '@shared/passage';
import { makeWalker, stepWalker, WALKER_R } from '@shared/walker';
import { foot } from '../src/tuning';

const C = cerclesFestival();
const ecart = (x: number, y: number, s: typeof STATICS[number]) => staticGap(s, x, y);

describe('festival de nuit : emplacements', () => {
  it('voitures d\'art, tunnel et fleurs, toutes solides', () => {
    expect(PIECES_FESTIVAL.map(p => p.nom)).toEqual(expect.arrayContaining(['pieuvre', 'sono', 'robot', 'arches']));
    expect(C.length).toBeGreaterThanOrEqual(PIECES_FESTIVAL.length);
  });
  it('sur la demi-place pavée, hors de tout solide du décor (on passe entre les deux)', () => {
    for (const c of C) {
      for (let a = 0; a < 8; a++) expect(surfaceAt(c.x + Math.cos(a) * c.r, c.y + Math.sin(a) * c.r)).toBe('plaza');
      for (const s of STATICS) expect(ecart(c.x, c.y, s) - c.r).toBeGreaterThan(2 * WALKER_R + 0.2);
    }
  });
  it('hors des voies des voitures, du concert, des ballons, de la ligne de départ, des chantiers et des cabines', () => {
    for (const c of C) {
      for (const l of LANES) expect(laneDist(l, c.x, c.y) - c.r).toBeGreaterThan(2.5);
      expect(Math.hypot(c.x - STAGE.x, c.y - STAGE.y)).toBeGreaterThan(25);
      for (const [x, y] of BALLOON_SPOTS) expect(Math.hypot(c.x - x, c.y - y)).toBeGreaterThan(c.r + 4);
      for (const s of CAR_SPAWNS) expect(Math.hypot(c.x - s[0], c.y - s[1])).toBeGreaterThan(c.r + 5);
      expect(Math.abs(c.y - START_LINE.y) > c.r + 3 || c.x < START_LINE.x0 - 2 || c.x > START_LINE.x1 + 2).toBe(true);
      for (const [x0, x1, y0, y1] of CHANTIERS) expect(c.x + c.r < x0 - 1 || c.x - c.r > x1 + 1 || c.y + c.r < y0 - 1 || c.y - c.r > y1 + 1).toBe(true);
      for (const k of CABINES) expect(Math.hypot(c.x - k.x, c.y - k.y)).toBeGreaterThan(15);
    }
  });
  it('solides une fois ajoutés : on contourne la pieuvre sans jamais y entrer, et ils se retirent', () => {
    const p = PIECES_FESTIVAL[0], w = makeWalker(p.x - 9, p.y, 0), mine = C.filter(c => Math.hypot(c.x - p.x, c.y - p.y) < 6);
    let pire = Infinity;
    STATICS.push(...C.map(c => ({ kind: 'circle' as const, x: c.x, y: c.y, r: c.r, tag: 'festival' })));
    try { for (let i = 0; i < 300; i++) { stepWalker(w, 1, 0, foot, [], 1 / 60); for (const c of mine) pire = Math.min(pire, Math.hypot(w.x - c.x, w.y - c.y) - c.r - WALKER_R); } }
    finally { STATICS.splice(STATICS.length - C.length, C.length); }
    expect(pire).toBeGreaterThan(-0.05);
    expect(Math.abs(w.y - p.y)).toBeGreaterThan(1);   // détourné
    expect(STATICS.some(s => s.tag === 'festival')).toBe(false);
  });
});

describe('festival de nuit : manège et mouvements', () => {
  it('les chaises volent au-dessus des têtes, hors de l\'emprise de l\'obélisque, sous sa pointe', () => {
    const c = chaises();
    expect(c.z).toBeGreaterThan(8);
    expect(c.r).toBeGreaterThan(4.7 + 2);
    expect(MANEGE.toit).toBeLessThan(25);
  });
  it('flammes : salves brèves et bornées', () => {
    for (const i of [0, 1]) { let on = 0; for (let k = 0; k < 1000; k++) { const f = flamme(i, k / 100); expect(f).toBeGreaterThanOrEqual(0); expect(f).toBeLessThanOrEqual(1); if (f > 0.05) on++; }
      expect(on / 1000).toBeGreaterThan(0.1); expect(on / 1000).toBeLessThan(0.35); }
  });
  it('grand final : toutes les 15 s, les huit bras et la bouche ensemble, puis plus rien', () => {
    for (const cycle of [0, 1, 4]) {
      const t = cycle * FINALE.periode + FINALE.debut + 0.8;
      for (let i = 0; i < 8; i++) expect(flamme(i, t)).toBe(1);
      expect(flammeBouche(t)).toBe(1);
      expect(flammeBouche(cycle * FINALE.periode + 2)).toBe(0);   // la bouche se tait hors de ses bouffées
    }
  });
  it('tentacules : ondulation bornée, nulle à la base', () => {
    for (let k = 0; k < 8; k++) for (let t = 0; t < 20; t += 0.7) { expect(ondule(k, 0, t).cap).toBeCloseTo(0, 12); const o = ondule(k, 1, t); expect(Math.abs(o.cap)).toBeLessThan(0.4); expect(Math.abs(o.el)).toBeLessThan(0.35); }
  });
});

describe('festival de nuit : vélos lumineux', () => {
  it('les boucles restent sur la place pavée, hors des solides, des pièces, des voies et des ballons, sans saut', () => {
    for (let b = 0; b < BOUCLES.length; b++) {
      const L = longueurBoucle(b); let prev = surBoucle(b, 0);
      for (let s = 0.25; s <= L + 1e-6; s += 0.25) {
        const p = surBoucle(b, s);
        if (!(Math.hypot(p.x - prev.x, p.y - prev.y) < 0.3)) expect(Math.hypot(p.x - prev.x, p.y - prev.y)).toBeLessThan(0.3);
        let dh = p.h - prev.h; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); expect(Math.abs(dh)).toBeLessThan(0.1);   // pas de demi-tour
        prev = p;
        for (const dec of [-1.1, 1.1]) {   // largeur des groupes de front
          const x = p.x - Math.sin(p.h) * dec, y = p.y + Math.cos(p.h) * dec;
          // `expect` appelé seulement quand la condition est fausse : un par point et par obstacle coûtait l'essentiel de l'essai (T161)
          if (surfaceAt(x, y) !== 'plaza') expect(surfaceAt(x, y)).toBe('plaza');
          for (const st of STATICS) if (!(ecart(x, y, st) > 0.3)) expect(ecart(x, y, st)).toBeGreaterThan(0.3);
          for (const c of C) if (!(Math.hypot(x - c.x, y - c.y) - c.r > 0.3)) expect(Math.hypot(x - c.x, y - c.y) - c.r).toBeGreaterThan(0.3);
          for (const l of LANES) if (!(laneDist(l, x, y) > 1.7)) expect(laneDist(l, x, y)).toBeGreaterThan(1.7);
          for (const [bx, by] of BALLOON_SPOTS) if (!(Math.hypot(x - bx, y - by) > 1.2)) expect(Math.hypot(x - bx, y - by)).toBeGreaterThan(1.2);
        }
      }
    }
  });
  it('des groupes de cyclistes, à vitesse de vélo, qui ne se rentrent pas dedans', () => {
    expect(VELOS.length).toBeGreaterThanOrEqual(15);
    for (const v of VELOS) { expect(v.v).toBeGreaterThan(3); expect(v.v).toBeLessThan(7); }
    for (let t = 0; t < 60; t += 0.5) {
      const p = VELOS.map(v => posVelo(v, t));
      for (let i = 0; i < p.length; i++) for (let j = i + 1; j < p.length; j++) if (VELOS[i].b === VELOS[j].b) expect(Math.hypot(p[i].x - p[j].x, p[i].y - p[j].y)).toBeGreaterThan(0.9);
    }
  });
  it('allumeurs : le chemin évite solides, pièces, vélos, voies et foule du concert ; va-et-vient sans saut', () => {
    const L = LONGUEUR_ROUTE, foule = makeCrowd().box; let prev = surRoute(0);
    for (let s = 0.5; s <= 2 * L; s += 0.5) {
      const p = surRoute(s);
      if (!(Math.hypot(p.x - prev.x, p.y - prev.y) < 0.6)) expect(Math.hypot(p.x - prev.x, p.y - prev.y)).toBeLessThan(0.6);
      prev = p;
      if (s > L) continue;
      for (const st of STATICS) if (!(ecart(p.x, p.y, st) > 0.9)) expect(ecart(p.x, p.y, st)).toBeGreaterThan(0.9);   // palanche de 2,4 m : 1,2 m de part et d'autre
      for (const c of C) if (!(Math.hypot(p.x - c.x, p.y - c.y) - c.r > 1.5)) expect(Math.hypot(p.x - c.x, p.y - c.y) - c.r).toBeGreaterThan(1.5);
      for (const l of LANES) if (!(laneDist(l, p.x, p.y) > 2.5)) expect(laneDist(l, p.x, p.y)).toBeGreaterThan(2.5);
      for (let b = 0; b < BOUCLES.length; b++) for (let u = 0; u < longueurBoucle(b); u += 1) { const q = surBoucle(b, u); if (!(Math.hypot(q.x - p.x, q.y - p.y) > 2.5)) expect(Math.hypot(q.x - p.x, q.y - p.y)).toBeGreaterThan(2.5); }
      expect(p.x < foule[0] - 3 || p.x > foule[1] + 3 || p.y < foule[2] - 3 || p.y > foule[3] + 3).toBe(true);
    }
    // le meneur passe au plus près de chaque lampe du chemin dans l'ordre de la marche, et la file part déjà sur le chemin
    expect(abscisseAllumeur(ALLUMEURS.n - 1, 0)).toBe(0);
    expect(procheRoute(59, -40).d).toBeLessThan(0.01);   // sur le chemin, à l'abscisse de la marche
  });
});

