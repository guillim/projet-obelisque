// T601 : le boulevard Malesherbes ouvert à ses deux bouts (docs/lieux/malesherbes.md). Sur les vrais paquets : le bout de boulevard
// que la place de la Madeleine dessinait part avec son annexe (rien en double, plus de chaînes en travers), et le boulevard ne
// dessine plus de mur dans la place.
import { describe, expect, it } from 'vitest';
import { ZONES } from '@shared/zones';
import { charger } from './lieu/monde.mjs';

/** La porte du lien et le débouché du boulevard sur la place : x de la porte, y du pan coupé du sud au mur du nord. */
const PORTE_X = -64.3, BOUCHE = [497.4, 562.9];
/** Centres [x, y] (mètres du jeu) des triangles d'un maillage, tel qu'il est dessiné. */
const centres = m => { const p = m.att.position.a, r = [];
  for (let i = 0; i < m.idx.length; i += 3) { const [a, b, c] = [m.idx[i], m.idx[i + 1], m.idx[i + 2]]; r.push([(p[3 * a] + p[3 * b] + p[3 * c]) / 3, -(p[3 * a + 2] + p[3 * b + 2] + p[3 * c + 2]) / 3]); }
  return r; };
const auDela = ([x, y]) => x < PORTE_X - 0.2 && y > BOUCHE[0] && y < BOUCHE[1];

describe('T601 : boulevard Malesherbes, de Saint-Augustin à la Madeleine', () => {
  it('catalogue : le lieu est dans le jeu, relié à la place de la Madeleine, et chaque voisin a son annexe', () => {
    const z = ZONES.find(q => q.nom === 'malesherbes'), m = ZONES.find(q => q.nom === 'madeleine'), a = ZONES.find(q => q.nom === 'augustin');
    expect(z?.parent).toBe('augustin');
    expect(z.liens).toEqual([{ avec: 'madeleine', x: PORTE_X, y: 512, nx: -1, ny: 0 }]);
    expect(m.annexes.map(x => x.voisin)).toEqual(['malesherbes', 'vignon']);
    expect(a.annexes.map(x => x.voisin)).toEqual(['malesherbes', 'pepiniere', 'pepiniere', 'pepiniere', 'mathurins']);
    expect(m.carrefour).toEqual(['royale', 'tronchet', 'malesherbes', 'vignon']);
    expect(m.remplace.filter(n => n.startsWith('zone-malesherbes-loin-madeleine-')).length).toBe(7);
  });

  it('place de la Madeleine, annexe à portée : plus rien de ses maillages au-delà de la porte dans le débouché, ni chaîne en travers', async () => {
    const { paquet } = await charger('madeleine');
    const siens = paquet.mailles.filter(m => !m.modele && !m.annexe);
    const restes = siens.map(m => [m.nom, centres(m).filter(auDela).length]).filter(([, n]) => n > 0);
    expect(restes).toEqual([]);
    // ce que la coupe a rangé : sans elle, ces triangles seraient dessinés avec ceux du boulevard (commerces en double)
    const otes = siens.reduce((n, m) => n + Object.values(m.otes ?? {}).reduce((a, b) => a + b, 0), 0);
    expect(otes).toBeGreaterThan(1000);
    expect(siens.find(m => m.nom === 'madeleine-boutiques-ombre').otes.malesherbes).toBeGreaterThan(100);
    expect(paquet.sim.solides.filter(s => s.x < -64.8 && s.y > 493 && s.y < 563)).toEqual([]);
    // sa barrière, juste passé le bord de l'aire, sur toute la largeur du débouché
    const porte = paquet.mailles.find(m => m.nom.endsWith('porte-malesherbes')), c = centres(porte), X = c.map(q => q[0]), Y = c.map(q => q[1]);
    expect(Math.max(...X)).toBeLessThan(-64.8); expect(Math.min(...X)).toBeGreaterThan(-66);
    expect(Math.min(...Y)).toBeLessThan(BOUCHE[0]); expect(Math.max(...Y)).toBeGreaterThan(BOUCHE[1] - 1);
  });

  it('T673, porte de Saint-Augustin : la clôture d\'avant l\'annexe n\'est plus en travers, ni dessinée ni solide', async () => {
    const { paquet } = await charger('augustin');
    // la clôture : 23,8 m autour de (-444,82 ; 828,59), le long du bord de l'aire (cap 48,3°), 1,05 m de haut
    const C = [-444.82, 828.59], U = [Math.cos(48.3 * Math.PI / 180), Math.sin(48.3 * Math.PI / 180)];
    const surElle = ([x, y], large = 0.3) => Math.abs((x - C[0]) * U[0] + (y - C[1]) * U[1]) < 11.9 && Math.abs((y - C[1]) * U[0] - (x - C[0]) * U[1]) < large;
    const siens = paquet.mailles.filter(m => !m.modele && !m.annexe && !m.mat.startsWith('z-sol') && !m.mat.startsWith('z-peinture') && !m.mat.startsWith('z-bordure'));
    expect(siens.map(m => [m.nom, centres(m).filter(q => surElle(q)).length]).filter(([, n]) => n > 0)).toEqual([]);
    // elle est rangée dans le bout fermé (10 triangles y étaient avant elle), et le sol devant la porte ne l'a pas suivie
    expect(siens.find(m => m.nom === 'augustin-mobilier2').otes.malesherbes).toBeGreaterThan(60);
    expect(paquet.sim.solides.filter(s => surElle([s.x, s.y], 1))).toEqual([]);
    // la barrière de l'annexe tient sa place, en travers de la chaussée
    expect(centres(paquet.mailles.find(m => m.nom.endsWith('porte-malesherbes'))).filter(q => surElle(q, 1.5)).length).toBeGreaterThan(100);
  });

  it('boulevard : barrière du lien contre son aire, et aucun mur à lui dans la place', async () => {
    const { paquet, cat } = await charger('malesherbes');
    const porte = paquet.mailles.find(m => m.nom === 'porte-madeleine'), X = centres(porte).map(q => q[0]);
    const bord = Math.max(...cat.aire.filter(b => !b[4]).map(([x, , hw]) => x + hw));
    expect(bord).toBeCloseTo(-61.5, 1);
    // T609 : sur le bord même de l'aire. Un demi-mètre en deçà (T601), elle se dessinait dans des cases où l'on marche : 257 cases de `marche-corps`
    expect(Math.min(...X)).toBeGreaterThan(bord - 0.35); expect(Math.max(...X)).toBeLessThan(bord + 0.35);
    // T673 : rien de fixe en travers du débouché, passé le bord de l'aire. Le brouillon y fermait la rue (16 barrières et 25 potelets, solides, 0,55 m dans la place) :
    // porte ouverte, on ne passait ni à pied ni en voiture. Seule la barrière du lien s'y tient, et elle s'efface
    const bouche = ([x, y]) => x > bord + 0.2 && x < bord + 1.5 && y > BOUCHE[0] + 0.5 && y < BOUCHE[1] - 0.5;
    expect(paquet.sim.solides.filter(s => bouche([s.x, s.y]))).toEqual([]);
    for (const i of paquet.inst) for (let k = 0; k < i.poses.length; k += 5) expect(bouche([i.poses[k], -i.poses[k + 2]]), i.nom).toBe(false);
    const fixes = paquet.mailles.filter(m => !m.modele && !/^(porte|loin-|repli-)/.test(m.nom) && !/^z-(sol|bordure|peinture)/.test(m.mat));
    expect(fixes.length).toBeGreaterThan(5);
    expect(fixes.map(m => [m.nom, centres(m).filter(bouche).length]).filter(([, n]) => n > 0)).toEqual([]);
    // les deux murs qui fermaient le cadre traversaient la place, du pan coupé à l'église : on les voyait surgir à l'ouverture
    const murs = paquet.mailles.filter(m => m.nom.startsWith('malesherbes-murs') || m.nom === 'malesherbes-pierre');
    expect(murs.length).toBeGreaterThan(1);
    expect(murs.map(m => [m.nom, centres(m).filter(([x, y]) => x > -60 && y > 460 && y < 660).length]).filter(([, n]) => n > 0)).toEqual([]);
  });
});
