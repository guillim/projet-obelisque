// T826, étape 3 : `notredame`, bord sud : le parapet arrête le marcheur tout du long ; ni le fleuve, ni les deux ponts, ni la rive gauche ne se foulent.
import { describe, expect, it } from 'vitest';
import { charger, marcher, preparer } from './lieu/index.mjs';

const { cat, paquet } = await charger('notredame'), k = preparer(cat, paquet);
const pris = (x, y, g = k.g) => g[k.G.c(x, y)] === 2;
/** Face du parapet côté quai, d'ouest en est (jeu), hors des deux têtes de pont. */
const FACES = [[[2272, -372.86], [2278.5, -373.2], [2283.5, -373.76]], [[2311, -374.6], [2340, -379.4], [2375, -385.1], [2412, -391.2]], [[2441, -399.3], [2455.8, -400], [2483.4, -402], [2518, -404.4], [2542.3, -404.7], [2555, -403.9], [2582.3, -401.7], [2609.5, -399.3], [2632.4, -396.6], [2638, -395.9]]];
/** Un point tous les 2 m : l'avancée du marcheur vers le fleuve, comptée depuis la face (négative : il reste sur le quai). */
const avancees = g => FACES.flatMap(F => F.slice(1).flatMap((b, i) => {
  const a = F[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], r = [];
  for (let s = 0.5; s < l; s += 2) { let d = -3; while (d < 4 && pris(a[0] + t[0] * s + t[1] * d, a[1] + t[1] * s - t[0] * d, g)) d += 0.05; r.push([d, a[0] + t[0] * s, a[1] + t[1] * s]); }
  return r;
}));
/** Un arbre à moins de 3 m de ce point du parapet : lui seul peut arrêter plus tôt. */
const tronc = (x, y) => k.monde.statics.some(s => s.tag === 'zone-arbre' && Math.hypot(s.x - x, s.y - y) < 3);
const BAS = { 'petit bras ouest': [2290, -395], 'petit bras': [2360, -400], 'petit bras est': [2520, -425], berge: [2350, -383.5], 'Petit-Pont': [2295.5, -392], 'pont au Double': [2428, -410], 'rive gauche': [2400, -445] };

describe('notredame, bord sud (T826)', () => {
  it('on marche jusqu\'au parapet, jamais au-delà', () => {
    const l = avancees(k.g); expect(l.length).toBeGreaterThan(130);
    for (const [d, x, y] of l) { expect(d, `${x} ; ${y}`).toBeLessThan(0); if (d < -0.9) expect(tronc(x, y), `${x} ; ${y}`).toBe(true); }
  });
  it('contrôle : sans les solides du parapet, on le passe partout', () => {
    const g = marcher(k.G, k.cat, k.monde.sim, k.monde.statics.filter(s => s.tag !== 'zone-parapet'));
    for (const [d, x, y] of avancees(g)) if (!tronc(x, y)) expect(d, `${x} ; ${y}`).toBeGreaterThan(0.3);
  });
  it.each(Object.entries(BAS))('hors d\'atteinte : %s', (_, [x, y]) => expect(pris(x, y)).toBe(false));
  it('la statue porte un solide, le point zéro n\'arrête pas', () => { expect(pris(2390, -374)).toBe(false); expect(pris(2412, -325)).toBe(true); });
  it('l\'eau et la pierre à joints sont dans le paquet', () => {
    const de = nom => paquet.mailles.find(m => m.nom === nom);
    expect(de('notredame-seine').tri).toBeGreaterThan(0); expect(Object.keys(de('notredame-quais').att)).toContain('aLocal');
  });
});
