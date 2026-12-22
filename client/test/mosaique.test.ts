// T64e : mosaïque de pixels, premier indice du passage secret. Silhouette (arche à gradins, symétrique, sans ouverture), image (couleurs et
// éléments présents), emplacement (dans le fossé, près des cabines, hors de tout le reste), solide, portée du bouton,
// séquence lumineuse qui court vers les cabines.
import { describe, expect, it } from 'vitest';
import { ALLUMES, COLS, DROITE, DUREE_LUMIERE, eclat, gros, LARGEUR, LIGNES, MOSAIQUE, MUR_R, PAS, PAS_LUMIERE, plein, presMosaique, SENS, teinte, TEINTES, type Teinte } from '@shared/mosaique';
import { CABINES, devantPorte, ARRET, presPorte, SECRETE } from '@shared/passage';
import { CHANTIERS, STATICS, surfaceAt } from '@shared/world';
import { makeWalker, stepWalker, WALKER_R } from '@shared/walker';
import { STAGE } from '@shared/concert';
import { foot } from '../src/tuning';

const DT = 1 / 60;
const F = { x: Math.cos(MOSAIQUE.h), y: Math.sin(MOSAIQUE.h) };
const ecart = (x: number, y: number, s: typeof STATICS[number]) => s.kind === 'circle' ? Math.hypot(x - s.x, y - s.y) - s.r : Math.hypot(Math.max(0, Math.abs(x - s.x) - s.hw), Math.max(0, Math.abs(y - s.y) - s.hh));
const devant = (f: number, u = 0) => ({ x: MOSAIQUE.x + F.x * f + DROITE.x * u, y: MOSAIQUE.y + F.y * f + DROITE.y * u });

describe('mosaïque : silhouette et image', () => {
  it('silhouette : une arche à gradins, symétrique, sans ouverture, pleine jusqu\'en bas, de 5 à 6 m', () => {
    const G = COLS / PAS, R = LIGNES / PAS, larg: number[] = [];
    for (let gr = 0; gr < R; gr++) {
      for (let gc = 0; gc < G; gc++) expect(gros(gc, gr)).toBe(gros(G - 1 - gc, gr));
      // une seule suite de gros pixels pleins par rangée : ni œil, ni trou, ni jambes écartées
      const l = Array.from({ length: G }, (_, gc) => gros(gc, gr)), a = l.indexOf(true), b = l.lastIndexOf(true);
      expect(a).toBeGreaterThanOrEqual(0); expect(l.slice(a, b + 1).every(Boolean)).toBe(true);
      larg.push(b - a + 1);
    }
    // le haut s'arrondit (ni corne ni antenne : la rangée du haut est la plus étroite, centrée, les coins du haut sont vides),
    // puis la largeur ne décroît plus jamais jusqu'au sol (pas de pieds en gradins)
    for (let gr = 1; gr < R; gr++) expect(larg[gr]).toBeGreaterThanOrEqual(larg[gr - 1]);
    expect(larg[0]).toBeLessThan(G / 2); expect(gros(0, 0)).toBe(false); expect(gros(G - 1, 0)).toBe(false);
    expect(larg[R - 1]).toBe(G); expect(larg.filter(n => n === G).length).toBeGreaterThanOrEqual(R - 4);
    expect(LARGEUR).toBeGreaterThan(5); expect(LARGEUR).toBeLessThan(6);
  });
  it('seulement la palette, et chaque élément du tableau est là', () => {
    const n: Partial<Record<Teinte, number>> = {};
    for (let r = 0; r < LIGNES; r++) for (let c = 0; c < COLS; c++) if (plein(c, r)) { const t = teinte(c, r); expect(TEINTES[t]).toBeDefined(); n[t] = (n[t] ?? 0) + 1; }
    for (const t of Object.keys(TEINTES) as Teinte[]) expect(n[t] ?? 0).toBeGreaterThan(0);
    expect(n.creme).toBeGreaterThanOrEqual(15);   // l'effigie
    expect(n.jaune!).toBeGreaterThan(30);         // le soleil
  });
});

describe('mosaïque : emplacement', () => {
  it('dans l\'ancien fossé, à quelques mètres de la cabine du passage, tournée comme les portes', () => {
    for (const u of [-LARGEUR / 2, 0, LARGEUR / 2]) expect(surfaceAt(devant(0, u).x, devant(0, u).y)).toBe('block');
    const s = CABINES[SECRETE], d = Math.hypot(MOSAIQUE.x - s.x, MOSAIQUE.y - s.y);
    expect(d).toBeGreaterThan(6); expect(d).toBeLessThan(16);
    expect(Math.abs(Math.atan2(Math.sin(MOSAIQUE.h - s.h), Math.cos(MOSAIQUE.h - s.h)))).toBeLessThan(0.2);
  });
  it('laisse passer à pied autour d\'elle, hors chantier et hors scène', () => {
    const murs = STATICS.filter(s => s.tag === 'mosaique'), autres = STATICS.filter(s => s.tag !== 'mosaique');
    expect(murs.length).toBe(10);
    for (const m of murs) {
      expect(Math.min(...autres.map(s => ecart(m.x, m.y, s))) - MUR_R).toBeGreaterThan(2 * WALKER_R);
      for (const [x0, x1, y0, y1] of CHANTIERS) expect(m.x < x0 - 2 || m.x > x1 + 2 || m.y < y0 - 2 || m.y > y1 + 2).toBe(true);
      expect(Math.abs(m.x - STAGE.x) > STAGE.hw + 3 || Math.abs(m.y - STAGE.y) > STAGE.hh + 3).toBe(true);
    }
  });
  it('le mur est solide : on ne le traverse pas, même entre deux cercles', () => {
    for (const u of [-2.2, -0.9, 0.3, 1.6]) {
      const p = devant(1.5, u), w = makeWalker(p.x, p.y, MOSAIQUE.h + Math.PI);
      for (let i = 0; i < 240; i++) stepWalker(w, -F.x, -F.y, foot, [], DT);   // droit sur le mur (direction du monde)
      expect((w.x - MOSAIQUE.x) * F.x + (w.y - MOSAIQUE.y) * F.y).toBeGreaterThan(0.2);
    }
  });
});

describe('mosaïque : bouton et séquence', () => {
  it('REGARDER devant la mosaïque seulement, jamais devant la porte du passage', () => {
    expect(presMosaique(devant(2).x, devant(2).y)).toBe(true);
    expect(presMosaique(devant(2, LARGEUR / 2 - 0.2).x, devant(2, LARGEUR / 2 - 0.2).y)).toBe(true);
    expect(presMosaique(devant(-1.5).x, devant(-1.5).y)).toBe(false);   // derrière
    expect(presMosaique(devant(6).x, devant(6).y)).toBe(false);         // trop loin
    const p = devantPorte(CABINES[SECRETE], ARRET); expect(presMosaique(p.x, p.y)).toBe(false);
    expect(presPorte(devant(2).x, devant(2).y)).toBe(false);
    const q = devant(2); expect(Math.min(...STATICS.map(s => ecart(q.x, q.y, s)))).toBeGreaterThan(WALKER_R);   // on peut s'y tenir
  });
  it('les chevrons s\'allument l\'un après l\'autre en allant vers les cabines', () => {
    // les cabines sont du côté des colonnes croissantes (SENS) pour qui regarde la mosaïque
    for (const c of CABINES) expect(Math.sign((c.x - MOSAIQUE.x) * DROITE.x + (c.y - MOSAIQUE.y) * DROITE.y)).toBe(SENS);
    const milieu = ALLUMES.map(t => t.reduce((s, [c]) => s + c, 0) / t.length);
    for (let i = 1; i < milieu.length; i++) expect((milieu[i] - milieu[i - 1]) * SENS).toBeGreaterThan(0);
    for (const t of ALLUMES) { expect(t.length).toBeGreaterThanOrEqual(8); for (const [c, r] of t) expect(plein(c, r)).toBe(true); }
    // la tête passe sur chaque chevron dans l'ordre, puis tout s'éteint
    const premier = ALLUMES.map((_, i) => { for (let t = 0; t < DUREE_LUMIERE; t += DT) if (eclat(i, t) >= 1) return t; return -1; });
    for (let i = 1; i < premier.length; i++) expect(premier[i]).toBeGreaterThan(premier[i - 1]);
    expect(premier[0]).toBeGreaterThanOrEqual(0);
    expect(ALLUMES.every((_, i) => eclat(i, DUREE_LUMIERE + DT) === 0)).toBe(true);
    expect(DUREE_LUMIERE).toBeGreaterThan(3); expect(DUREE_LUMIERE).toBeLessThan(6);
    expect(PAS_LUMIERE).toBeGreaterThan(0.15);
  });
});
