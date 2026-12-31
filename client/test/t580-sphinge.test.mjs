// T580 : la sphinge de Sébastopol, sur la pile d'angle de la terrasse du Bord de l'Eau (docs/lieux/louvre.md). Le vrai paquet `galerie` ; tout
// échoue sans `Quais.pile_sphinge` ; l'arrêt a son témoin, le même lieu sans le solide de la pile.
import { afterEach, expect, it } from 'vitest';
import { fermerZone, ouvrirZone, stepClosures } from '@shared/world';
import { DEFAULT_WALKER, makeWalker, stepWalker } from '@shared/walker';
import { niveauModele } from '../src/zones/inst';
import { charger } from './lieu/index.mjs';

const { cat, paquet } = await charger('galerie'), DT = 1 / 60, PILE = [795.9, -160.3];
const maille = n => paquet.mailles.find(m => m.nom === n), lot = paquet.inst.find(i => i.modele === 'sphinge');
const pile = s => s.tag === 'zone-socle' && Math.hypot(s.x - PILE[0], s.y - PILE[1]) < 0.2;
/** Sommets d'un niveau dans le plan du jeu : [x, y, hauteur]. */
function points(n) { const { a } = maille(n).att.position, [px, py, pz, h] = lot.poses, r = []; for (let i = 0; i < a.length; i += 3) r.push([px + a[i] * Math.cos(h) + a[i + 2] * Math.sin(h), -(pz - a[i] * Math.sin(h) + a[i + 2] * Math.cos(h)), py + a[i + 1]]); return r; }
const bornes = P => [0, 1, 2].map(k => [Math.min(...P.map(p => p[k])), Math.max(...P.map(p => p[k]))]);
afterEach(() => fermerZone(cat.nom, cat.porte));

it('couchée sur sa pile, tête vers l\'avenue, à sa taille', () => {
  const P = points('sphinge'), [x, y, z] = bornes(P);
  // le socle du relevé (way 96233354) : 794,8 à 797,0 ; -161,1 à -159,5
  expect(x[0]).toBeGreaterThan(794.8); expect(x[1]).toBeLessThan(797); expect(y[0]).toBeGreaterThan(-161.1); expect(y[1]).toBeLessThan(-159.5);
  expect(x[1] - x[0]).toBeGreaterThan(1.6); expect(z[0]).toBeGreaterThan(5.9); expect(z[1] - z[0]).toBeGreaterThan(1.25); expect(z[1] - z[0]).toBeLessThan(1.5);
  const tete = P.filter(p => p[2] > z[1] - 0.4), cx = tete.reduce((s, p) => s + p[0], 0) / tete.length; expect(cx).toBeGreaterThan(796.05); expect(cx).toBeLessThan(796.6);
});
it('de loin la même silhouette, cinq fois moins de triangles, et aucun seuil sans marge', () => {
  const A = bornes(points('sphinge')), B = bornes(points('sphinge-loin')); for (const k of [0, 1, 2]) for (const i of [0, 1]) expect(Math.abs(A[k][i] - B[k][i]), `${k} ${i}`).toBeLessThan(0.12);
  expect(maille('sphinge-loin').tri * 5).toBeLessThan(maille('sphinge').tri); expect(maille('sphinge').tri).toBeLessThan(3800);
  const [[, seuil]] = lot.niveaux; for (const n of [0, 1]) for (const d of [-0.2, 0.2]) expect(niveauModele(seuil + d, n, [seuil])).toBe(n);
});
it('on ne traverse pas la pile ; sans son solide, on y entre', () => {
  // le long du trottoir du quai puis vers le nord : la pile dépasse du mur d'un mètre
  const bout = sans => { ouvrirZone({ nom: cat.nom, pietons: !!cat.pietons, ...paquet.sim, solides: sans ? paquet.sim.solides.filter(s => !pile(s)) : paquet.sim.solides }, cat.porte); for (let i = 0; i < 4 / DT; i++) stepClosures([], DT);
    const w = makeWalker(796.6, -164, Math.PI / 2); for (let i = 0; i < 240; i++) stepWalker(w, 0, 1, DEFAULT_WALKER, [], DT); fermerZone(cat.nom, cat.porte); return w.y; };
  expect(paquet.sim.solides.filter(pile).length).toBe(1); expect(bout(false)).toBeLessThan(-161.3); expect(bout(true)).toBeGreaterThan(-160.5);
});
