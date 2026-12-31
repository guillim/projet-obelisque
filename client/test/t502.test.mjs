// T502 : la rue de Rivoli (`rivoli`, `rohan`) : arcades au pas réel, galerie où l'on marche et dont les piliers arrêtent, portes et bouts de rue.
import { describe, expect, it } from 'vitest';
import { charger, marcher, preparer } from './lieu/index.mjs';

const A = -0.302 * Math.PI / 180, lieu = (x, y) => { x -= 584.2; y -= 187.89; return [x * Math.cos(A) + y * Math.sin(A), y * Math.cos(A) - x * Math.sin(A)]; };
/** Le repère de la rue (u vers l'est depuis la porte entre les deux lieux, n vers le nord depuis le nu des arcades) vers le jeu. */
const jeu = (u, n) => [584.2 + u * Math.cos(A) - n * Math.sin(A), 187.89 + u * Math.sin(A) + n * Math.cos(A)];
const CAS = { rivoli: { travees: 90, u: [-420, -10] }, rohan: { travees: 70, u: [1, 471] } };

describe.each(Object.keys(CAS))('%s', nom => {
  const cas = CAS[nom];
  /** Abscisses des lanternes du front de la rue : une par arcade. */
  const lire = async () => { const { cat, paquet } = await charger(nom), p = paquet.inst.find(i => i.nom === 'i-lanterne').poses, L = [];
    for (let i = 0; i < p.length; i += 5) { const [u, n] = lieu(p[i], -p[i + 2]); if (n > 0 && n < 0.9 && u > cas.u[0] && u < cas.u[1]) L.push(u); }
    return { k: preparer(cat, paquet), L: L.sort((a, b) => a - b) }; };
  // travées ajustées à la longueur de l'îlot : 0,155 m d'écart au plus, sur celui de la place des Pyramides
  it('arcades au pas de 3,6 m, chacune praticable entre deux piliers qui arrêtent', async () => {
    const { k, L } = await lire(); expect(L.length).toBeGreaterThan(cas.travees);
    const voisines = L.slice(1).map((u, i) => [L[i], u]).filter(([a, b]) => b - a < 4.5); expect(voisines.length).toBeGreaterThan(cas.travees - 10);
    for (const [a, b] of voisines) expect(Math.abs(b - a - 3.6), `pas à u = ${a}`).toBeLessThan(0.16);
    const pris = (g, u, n) => g[k.G.c(...jeu(u, n))] === 2;
    for (const u of L) for (const n of [0.45, 2.5]) expect(pris(k.g, u, n), `arcade ${u}, ${n}`).toBe(true);
    const sans = marcher(k.G, k.cat, k.monde.sim, k.monde.statics.filter(s => s.tag !== 'zone-pilier'));
    for (const [a, b] of voisines) { const m = (a + b) / 2; expect(pris(k.g, m, 0.45), `pilier ${m}`).toBe(false); expect(pris(sans, m, 0.45), `sans pilier ${m}`).toBe(true); }
  });
  it('de la porte au bout de la galerie sans repasser par la chaussée', async () => {
    const { k, L } = await lire();
    // un mur tout le long de la bordure, sauf devant la première arcade : la galerie seule mène d'un bout à l'autre de chaque îlot, et d'un îlot à l'autre
    const [x, y] = jeu((L[0] + L[L.length - 1]) / 2 + 8, -1.6), mur = { x, y, hw: (L[L.length - 1] - L[0]) / 2, hh: 0.4, tag: 'essai', z: 3, ca: Math.cos(A), sa: Math.sin(A) };
    const g = marcher(k.G, k.cat, k.monde.sim, [...k.monde.statics, mur]);
    for (const u of [L[1], L[L.length >> 1]]) expect(g[k.G.c(...jeu(u, 2.5))], `galerie ${u}`).toBe(2);
  });
});

it('la statue de Jeanne d\'Arc est au milieu de son refuge, dorée, et son socle arrête', async () => {
  const { cat, paquet } = await charger('rohan'), k = preparer(cat, paquet), i = paquet.inst.find(q => q.nom === 'i-jeanne'), [x, h, z] = i.poses, [u, n] = lieu(x, -z);
  expect(Math.abs(u - 223.6)).toBeLessThan(0.05); expect(n).toBeGreaterThan(4); expect(h).toBeGreaterThan(2.9); expect(k.g[k.G.c(x, -z)]).not.toBe(2);
  const m = paquet.mailles.find(q => q.nom === 'jeanne'), c = m.att.color.a; let r = 0, b = 0; for (let j = 0; j < c.length; j += 4) { r += c[j]; b += c[j + 2]; } expect(r / b).toBeGreaterThan(4);
});
