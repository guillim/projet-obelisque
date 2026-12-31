// T606 : la porte de la cour de Rome, entre `pepiniere` et `havre`, sur les paquets livrés. Les deux aires se recouvrent en coin et les deux
// feuilles de sol couvrent tout le carrefour : chaque point n'a qu'un sol, que le voisin soit montré ou remplacé par sa vue lointaine, et
// les barrières de ville de chaque lieu ne restent pas plantées dans l'aire de l'autre.
import { expect, it } from 'vitest';
import fs from 'node:fs';
import { boiteAire, nomPaquet } from '@shared/zones';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';
import { charger } from './lieu/index.mjs';
import { defautsChaine } from './lieu/chaine.mjs';

// `charger` rend le lieu tel qu'il est dessiné à portée de sa porte (bouts fermés ôtés, annexe jointe) ; `entier` : le paquet principal avec ses bouts
const H = await charger('havre'), P = await charger('pepiniere');
const entier = async cat => { const t = fs.readFileSync(new URL(`../public/zones/${nomPaquet(cat)}`, import.meta.url), 'utf8'); return lirePaquet(await decompresser(deBase64(t)), cat, t.length); };
const HE = await entier(H.cat), PE = await entier(P.cat);
const dansAire = (cat, x, y, m = 0) => cat.aire.map(boiteAire).some(b => { const dx = x - b.x, dy = y - b.y, c = b.ca ?? 1, s = b.sa ?? 0; return Math.abs(dx * c + dy * s) <= b.hw - m && Math.abs(dy * c - dx * s) <= b.hh - m; });
/** Triangles [[x, y] × 3] d'un maillage, à plat (sous `haut` m, au-dessus du dessous à -15 cm d'une vue lointaine). */
function faces(paquet, nom, haut = 0.5) {
  const m = paquet.mailles.find(q => q.nom === nom), p = m.att.position.a, r = [];
  for (let k = 0; k < m.idx.length; k += 3) {
    const t = [0, 1, 2].map(j => m.idx[k + j]);
    if (t.every(i => p[i * 3 + 1] < haut && p[i * 3 + 1] > -0.05)) r.push(t.map(i => [p[i * 3], -p[i * 3 + 2]]));
  }
  return r;
}
const dedans = ([a, b, c], x, y) => { const s = (p, q) => (q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0]), u = s(a, b), v = s(b, c), w = s(c, a); return (u >= 0 && v >= 0 && w >= 0) || (u <= 0 && v <= 0 && w <= 0); };
const couvre = (F, x, y) => F.some(t => dedans(t, x, y));
// le carrefour, au pas de 1,7 m (décalé : aucun point sur une arête de la découpe)
const POINTS = []; for (let x = -300.137; x < -212; x += 1.713) for (let y = 1048.291; y < 1126; y += 1.713) POINTS.push([x, y]);
const PORTE = [P.cat.liens.find(l => l.avec === 'havre').x, P.cat.liens.find(l => l.avec === 'havre').y];
const compter = (A, B) => POINTS.reduce((n, [x, y]) => n + (couvre(A, x, y) && couvre(B, x, y)), 0);

it('les deux lieux montrés : un seul sol en chaque point du carrefour, et aucun trou dans les deux aires', () => {
  const h = faces(H.paquet, 'havre-sol'), p = faces(P.paquet, 'pepiniere-sol');
  expect(compter(h, p)).toBe(0);
  const trous = POINTS.filter(([x, y]) => (dansAire(H.cat, x, y) || dansAire(P.cat, x, y)) && !couvre(h, x, y) && !couvre(p, x, y));
  // les seuls trous sont ceux de la trémie de la bulle (T581, sol percé), à plus de 35 m de la porte
  expect(trous.filter(([x, y]) => Math.hypot(x - PORTE[0], y - PORTE[1]) < 35)).toEqual([]);
  expect(trous.every(([x, y]) => Math.hypot(x + 289.4, y - 1127.5) < 13)).toBe(true);
  // cas témoin : avec les bouts fermés (les paquets d'avant), les deux feuilles se recouvrent sur tout le carrefour
  expect(compter(faces(HE, 'havre-sol'), faces(PE, 'pepiniere-sol'))).toBeGreaterThan(POINTS.length / 2);
});

it('un seul lieu montré : le sol de sa vue lointaine ne couvre que ce que son propre sol laisse', () => {
  for (const [k, nom, loin] of [[P, 'pepiniere-sol', 'loin-havre-sol'], [H, 'havre-sol', 'loin-pepiniere-sol']]) {
    const tete = faces(k.paquet, nom), vue = faces(k.paquet, loin);
    expect(vue.length).toBeGreaterThan(50);
    expect(compter(tete, vue)).toBe(0);
  }
});

it('les barrières de ville de chaque lieu partent avec son bout fermé là où l\'aire de l\'autre commence', () => {
  // repère de la dernière boîte de la rue de la Pépinière (son bout, lu au catalogue depuis T708, fait face à la cour) et bord sud-ouest de la rue Saint-Lazare
  const [px, py, fin] = P.cat.aire[4], pe = (x, y) => [(x - px) * 0.8377 + (y - py) * 0.5461, (y - py) * 0.8377 - (x - px) * 0.5461];
  const ha = (x, y) => [(x + 255.7) * -0.8225 + (y - 1075.07) * -0.5688, (x + 255.7) * -0.5688 + (y - 1075.07) * 0.8225];
  const bas = (paquet, nom) => faces(paquet, nom, 1.3).map(t => [(t[0][0] + t[1][0] + t[2][0]) / 3, (t[0][1] + t[1][1] + t[2][1]) / 3]);
  const bout = ([x, y]) => { const [l, t] = pe(x, y); return l > fin + 0.2 && l < fin + 1.9 && t > -7.9 && t < 10.5; };
  const bord = ([x, y]) => { const [d, l] = ha(x, y); return d > 0.3 && d < 1.0 && l > 0.2 && l < 17.5; };
  expect(bas(P.paquet, 'pepiniere-mobilier3').filter(bout)).toEqual([]);
  expect(bas(PE, 'pepiniere-mobilier3').filter(bout).length).toBeGreaterThan(300);
  expect(bas(H.paquet, 'havre-mobilier2').filter(bord)).toEqual([]);
  expect(bas(HE, 'havre-mobilier2').filter(bord).length).toBeGreaterThan(300);
  // aucun solide d'un lieu planté dans l'aire de l'autre sans être dans la sienne (potelets du coin compris : ceux qui restent sont dans l'aire de havre à 0,6 m près)
  for (const [k, autre] of [[H, P], [P, H]]) expect(k.paquet.sim.solides.filter(s => dansAire(autre.cat, s.x, s.y, 0.7) && !dansAire(k.cat, s.x, s.y, -0.7)).map(s => `${s.tag} ${s.x.toFixed(1)} ${s.y.toFixed(1)}`)).toEqual([]);
  for (const [k, nom] of [[P, 'porte-havre'], [H, 'porte-pepiniere']]) expect(k.paquet.mailles.find(m => m.nom === nom)?.tri).toBeGreaterThan(300);
});

it('catalogue : le lien passe la règle des chaînes, et pas s\'il est reculé de 6 m dans la cour', () => {
  const fiche = n => n.cat, zones = [...new Set([...(P.zones ?? []), H.cat, P.cat])];
  const lien = P.cat.liens.find(l => l.avec === 'havre');
  expect(lien).toBeTruthy();
  const tous = z => defautsChaine(z).filter(t => /havre|pepiniere/.test(t) && /lien|porte|recouvrent/.test(t));
  const chaine = async () => (await Promise.all(['royale', 'madeleine', 'tronchet', 'haussmann', 'havre', 'augustin'].map(n => charger(n)))).map(fiche);
  return chaine().then(c => {
    expect(tous([...c, P.cat])).toEqual([]);
    const recule = { ...P.cat, liens: [{ ...lien, x: lien.x - lien.nx * 6, y: lien.y - lien.ny * 6 }] };
    expect(tous([...c, recule]).join(' | ')).toMatch(/dépasse sa porte/);
  });
});

// T671 : l'îlot au nord de la rue du Rocher, vu de la cour. `pepiniere` n'y dessinait que son bout de 8 m et un pignon nu ; `havre` y gardait
// les deux tiers d'une maison. Repère du front sur la rue de Rome : origine à l'angle, `s` le long du front, `d` vers la cour.
const ANGLE_ROCHER = [-315.7, 1098.6], FRONT_ROCHER = [-0.709, 0.705], MAISON = 22.7;
/** Triangles debout d'un paquet : [s, d, bas, haut, aire, vers la cour (-1 à 1), matériau, maillage], au centre du triangle. */
function debout(paquet, ANGLE = ANGLE_ROCHER, FRONT = FRONT_ROCHER, pente = 0.05) {
  const r = [];
  for (const m of paquet.mailles) {
    if (m.modele || !m.att.position) continue;
    const p = m.att.position.a;
    for (let k = 0; k < m.idx.length; k += 3) {
      const [a, b, c] = [0, 1, 2].map(j => { const i = m.idx[k + j]; return [p[i * 3], -p[i * 3 + 2], p[i * 3 + 1]]; });
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n);
      if (l < 1e-6 || Math.abs(n[2]) > pente * l) continue;
      const x = (a[0] + b[0] + c[0]) / 3 - ANGLE[0], y = (a[1] + b[1] + c[1]) / 3 - ANGLE[1];
      r.push([x * FRONT[0] + y * FRONT[1], x * FRONT[1] - y * FRONT[0], Math.min(a[2], b[2], c[2]), Math.max(a[2], b[2], c[2]), l / 2, (n[0] * FRONT[1] - n[1] * FRONT[0]) / l, m.mat, m.nom]);
    }
  }
  return r;
}
const somme = L => L.reduce((n, t) => n + t[4], 0);
/** Aire de façade peinte tournée vers la cour, entre `s0` et `s1` du front (murs et fonds de baies, à 1,2 m du plan) ; `loin` : celle de la vue lointaine, sinon celle du lieu. */
const facade = (paquet, s0, s1, loin = false, angle = ANGLE_ROCHER, front = FRONT_ROCHER) => somme(debout(paquet, angle, front).filter(t => t[6].startsWith('z-mur') && t[7].startsWith('loin-') === loin && t[0] > s0 && t[0] < s1 && Math.abs(t[1]) < 1.2 && t[5] > 0.9));

it('T671 : vu de la cour, l\'îlot au nord de la rue du Rocher a une façade, vue lointaine comprise, et `havre` n\'y laisse pas une maison coupée', () => {
  // la mesure vient de la scène : la même maison telle que `havre` la dessine porte fermée (son paquet entier)
  const temoin = facade(HE, 0, MAISON);
  expect(temoin).toBeGreaterThan(150);
  // en relief chez nous (baies ouvertes sur un vitrage d'un autre matériau), à plat chez `havre` : plus de la moitié de son aire
  expect(facade(P.paquet, 0, MAISON)).toBeGreaterThan(0.5 * temoin);
  // `havre` montré avec nous : cette maison part entière, la suivante reste entière
  expect(facade(H.paquet, 0, MAISON)).toBe(0);
  expect(facade(H.paquet, MAISON, 2 * MAISON)).toBeCloseTo(facade(HE, MAISON, 2 * MAISON), 3);
  expect(facade(H.paquet, MAISON, 2 * MAISON)).toBeGreaterThan(150);
  // porte fermée, la vue lointaine de `havre` porte cette façade (son pignon entre deux maisons y flottait seul)
  expect(facade(H.paquet, 0, MAISON, true)).toBeGreaterThan(0.5 * temoin);
});

// T675 : la pointe de l'îlot entre la rue de Rome et la rue Saint-Lazare. Sa face ouest (29,6 m, de l'angle nord à l'angle sud du relevé) était
// dessinée par moitiés, le comble changeant de dessin au milieu ; l'angle sud n'avait pas de façade (le noyau nu de l'immeuble, 3 m de large).
const NORD = [-215.2, 1099.8], SUD = [-212.5, 1070.3], ROME = [-210.9, 1065.1];
const vers = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [[(b[0] - a[0]) / l, (b[1] - a[1]) / l], l]; };
/** Aire de ce qu'un paquet dessine lui-même (hors vue lointaine) au-dessus de 22 m dans la maison de la face ouest : comble, lucarnes, souches. */
const comble = (paquet, face, long) => somme(debout(paquet, NORD, face, 2).filter(t => !t[7].startsWith('loin-') && t[2] >= 22 && t[0] > 0 && t[0] < long - 0.5 && t[1] > -8.6 && t[1] < 1.2));

it('T675 : la face ouest de la pointe et son comble sont à `havre` seul, porte fermée comme ouverte, et l\'angle sud a une façade', () => {
  const [face, long] = vers(NORD, SUD), [pan, large] = vers(SUD, ROME);
  // la mesure vient de la scène : la face et son comble tels que `havre` les dessine seul, son paquet entier
  const temoin = facade(HE, 0, long, false, NORD, face), toit = comble(HE, face, long);
  expect(temoin).toBeGreaterThan(400);
  expect(toit).toBeGreaterThan(100);
  // `havre` à portée de la porte ou montré avec nous : il garde toute la face et tout le comble (il en cachait la moitié sud)
  expect(facade(H.paquet, 0, long, false, NORD, face)).toBeCloseTo(temoin, 3);
  expect(comble(H.paquet, face, long)).toBeCloseTo(toit, 3);
  // nous : plus rien de cette maison, ni mur ni comble (nous en gardions la moitié sud, en relief et à lucarnes)
  expect(facade(P.paquet, 0, long, false, NORD, face)).toBe(0);
  expect(comble(P.paquet, face, long)).toBe(0);
  // porte fermée de notre côté, la vue lointaine de `havre` porte la face entière
  expect(facade(P.paquet, 0, long, true, NORD, face)).toBeGreaterThan(0.98 * temoin);
  // l'angle sud : un pan coupé percé de baies entre la face ouest et le front de la rue de Rome, plus de la moitié de l'aire d'un mur plein
  expect(facade(P.paquet, 0, large, false, SUD, pan)).toBeGreaterThan(0.5 * temoin * large / long);
});
