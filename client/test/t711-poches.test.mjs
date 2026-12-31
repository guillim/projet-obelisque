// T711 (B997) : à la jonction de deux boîtes de l'aire des six lieux de la rue de Maubeuge, un joueur qui pousse droit, dans l'axe d'une
// des deux rues ou entre les deux, passe dans la boîte d'après : il ne se plante pas dans le coin d'un bout de boîte que la suivante ne
// couvre pas. Puis, avec le mobilier du paquet, la traversée du carrefour de Châteaudun à pied, dans les deux sens.
import { afterEach, describe, expect, it } from 'vitest';
import { boiteAire, desinscrire, inscrire, ZONES } from '@shared/zones';
import { boxU, boxV, fermerZone, ouvrirZone } from '@shared/world';
import { WALKER_R } from '@shared/walker';
import { charger, monter } from './lieu/monde.mjs';
import { libre, plageLibre, pousser } from './lieu/passage.mjs';

const RUE = ['fayette', 'peletier', 'maubeuge1', 'maubeuge2', 'maubeuge3', 'maubeuge4'], cat = n => ZONES.find(z => z.nom === n);
/** Les boîtes où l'on marche, dans l'ordre où on les longe : [nom, boîte, cap de la rue], du carrefour La Fayette au viaduc. Le cap de la première boîte d'un lieu est celui de sa porte
 *  (celle de `fayette` est plus large que longue). Les pans coupés et raccords de largeur (B1023), de 8 m de large au plus et rangés après elles, sont dans l'aire mais ne sont pas des étapes. */
const PAN = 4.05, axe = (c, i) => (i ? (90 + (c.aire[i][4] ?? 0)) * Math.PI / 180 : Math.atan2(c.ny, c.nx));
const BOITES = RUE.flatMap(n => cat(n).aire.map((a, i) => [`${n} ${i + 1}`, boiteAire(a), axe(cat(n), i)]).filter(([, b]) => Math.min(b.hw, b.hh) > PAN));
/** Les aires de la rue, et celle d'`opera` où l'on rentre au retour. */
const ouvrirRue = () => { for (const n of ['opera', ...RUE]) { inscrire({ nom: n, aire: cat(n).aire.map(boiteAire), solides: [], trottoirs: [] }); ouverts.push(() => desinscrire(n)); } };

const ouverts = []; afterEach(() => { for (const f of ouverts.splice(0)) f(); });

/** Les poches d'une jonction : départs dans la boîte `a`, à 8 m du bord de `b` au moins, sur toute sa largeur ; cinq caps de l'axe de `a` à
 *  celui de `b`. Une poche : 9 s plus tard on est arrêté sans être entré de 2 m dans `b`. */
function poches([na, a, ha], [nb, b, hb], sens) {
  const r = [], long = Math.min(a.hh - 1, 25), dedans = w => b.hw - Math.abs(boxU(b, w.x, w.y)) >= WALKER_R - 0.01 && b.hh - Math.abs(boxV(b, w.x, w.y)) > 2;
  const d = Math.atan2(Math.sin(hb - ha), Math.cos(hb - ha));
  // le point de l'axe de `a` le plus près de `b`
  let s0 = 0, best = 1e9; for (let s = -a.hh; s <= a.hh; s += 0.25) { const e = Math.hypot(a.x + Math.cos(ha) * s - b.x, a.y + Math.sin(ha) * s - b.y) - 0; if (e < best) { best = e; s0 = s; } }
  for (const lat of [-0.9, -0.45, 0, 0.45, 0.9]) for (const k of [0.5, 0.75, 1]) {
    const s = s0 - sens * long, l = lat * (a.hw - WALKER_R), x = a.x + Math.cos(ha) * s - Math.sin(ha) * l, y = a.y + Math.sin(ha) * s + Math.cos(ha) * l;
    const h = ha + d * k + (sens < 0 ? Math.PI : 0), w = pousser(x, y, h, 9);
    if (!dedans(w) && Math.hypot(w.vx, w.vy) < 0.3) r.push(`${na} vers ${nb}, de (${x.toFixed(1)} ; ${y.toFixed(1)}) au cap ${(h * 180 / Math.PI).toFixed(0)} : arrêt en (${w.x.toFixed(1)} ; ${w.y.toFixed(1)})`);
  }
  return r;
}

describe('T711 : aucune poche aux jonctions de la rue', () => {
  it('chaque jonction de deux boîtes se passe en poussant droit, dans les deux sens', () => {
    ouvrirRue();
    const P = [];
    for (let i = 0; i + 1 < BOITES.length; i++) P.push(...poches(BOITES[i], BOITES[i + 1], 1), ...poches(BOITES[i + 1], BOITES[i], -1));
    expect(BOITES.length).toBe(14); expect(P).toEqual([]);
  });

  // B1023 : [rue d'où l'on vient, rue où l'on va, sens] ; on longe le mur de chaque côté, au cap exact de la rue : c'est là qu'un redan de quelques décimètres arrête net
  const ALIGNEES = [['fayette 2', 'peletier 1'], ['peletier 2', 'maubeuge1 1'], ['maubeuge1 3', 'maubeuge2 1'], ['maubeuge2 2', 'maubeuge3 1'], ['maubeuge3 1', 'maubeuge3 2'], ['maubeuge3 3', 'maubeuge4 1']];
  it('aux portes et aux élargissements d\'une rue droite, on longe chaque mur sans être arrêté, dans les deux sens', () => {
    ouvrirRue();
    const r = [];
    for (const [na, nb] of ALIGNEES) for (const sens of [1, -1]) {
      const [de, vers] = (sens > 0 ? [na, nb] : [nb, na]).map(n => BOITES.find(b => b[0] === n)), b = de[1], h = de[2] + (sens < 0 ? Math.PI : 0);
      for (const cote of [-1, 1]) {
        const v = sens * (b.hh - 22), l = cote * (b.hw - WALKER_R), x = b.x + Math.cos(de[2]) * v - Math.sin(de[2]) * l, y = b.y + Math.sin(de[2]) * v + Math.cos(de[2]) * l, w = pousser(x, y, h, 7);
        if (Math.hypot(w.vx, w.vy) < 3) r.push(`${de[0]} vers ${vers[0]}, côté ${cote} : arrêt en (${w.x.toFixed(1)} ; ${w.y.toFixed(1)})`);
      }
    }
    expect(r).toEqual([]);
  });

  it('témoin : les boîtes d\'avant plantent le joueur aux carrefours de Châteaudun et Ambroise-Paré, au virage de la rue Le Peletier et au retour de `fayette`', () => {
    const avant = { fayette: [[420.409, 1129.827, 12.5, 14.3, 14.2], [521.482, 1245.495, 10.0, 149.5, -42.55]], peletier: [[687.683, 1426.856, 9.4, 99.5, -42.55], [750.453, 1547.29, 6.9, 51.95, 10.1]], maubeuge1: [[737.667, 1620.661, 7.0, 25.5, 9.9], [786.578, 1738.137, 7.45, 107.6, -28.4]], maubeuge4: [[1380.707, 2621.719, 7.85, 71.0, -21.3], [1389.034, 2814.997, 7.6, 132.5, 6.3]] };
    for (const [n, aire] of Object.entries(avant)) {
      inscrire({ nom: n, aire: aire.map(boiteAire), solides: [], trottoirs: [] }); ouverts.push(() => desinscrire(n));
      const [a, b] = aire.map((q, i) => [`${n} ${i + 1}`, boiteAire(q), i ? (90 + q[4]) * Math.PI / 180 : axe(cat(n), 0)]);
      expect(n === 'peletier' ? poches(a, b, 1).length : poches(b, a, -1).length, n).toBeGreaterThan(0);
    }
  });

  it('carrefour de Châteaudun, avec son mobilier : à pied vers le sud et vers le nord, sans lâcher la flèche', async () => {
    const { paquet } = await charger('maubeuge1'); ouvrirZone(paquet.sim, -2); ouverts.push(() => fermerZone('maubeuge1', -2));
    // le relecteur, planté en (741,8 ; 1640,5) : plein sud depuis (747 ; 1657) ; et de part et d'autre
    for (const [x, y] of [[745, 1658], [747, 1657], [749, 1655]]) for (const cap of [-90, -84]) { const w = pousser(x, y, cap * Math.PI / 180, 6); expect(w.y, `de ${x} ; ${y} au cap ${cap}, arrivé en ${w.x.toFixed(1)} ; ${w.y.toFixed(1)}`).toBeLessThan(1628); }
    for (const x of [735, 738]) for (const cap of [75, 62]) { const w = pousser(x, 1625, cap * Math.PI / 180, 8); expect(w.y, `de ${x} ; 1625 au cap ${cap}, arrivé en ${w.x.toFixed(1)} ; ${w.y.toFixed(1)}`).toBeGreaterThan(1655); }
  });
});

describe('T711 (B996) : les voitures garées de `maubeuge4` sont au bord du trottoir', () => {
  it('au moins 4,9 m de chaussée libre d\'un seul tenant tout le long de la seconde boîte', async () => {
    const { cat: c, paquet } = await charger('maubeuge4'), { sim } = monter(c, paquet), b = sim.aire[1];
    const bon = libre([{ ...sim, aire: [b] }]);
    const pres = [];
    // du carrefour (22 m après le bas de la boîte) à 6 m du bout
    for (let v = -b.hh + 22; v < b.hh - 6; v += 1) {
      const { max } = plageLibre(bon, b.x - v * b.sa, b.y + v * b.ca, b.ca, b.sa, -b.hw, b.hw);
      if (max < 4.9) pres.push(`(${(b.x - v * b.sa).toFixed(0)} ; ${(b.y + v * b.ca).toFixed(0)}) : ${max.toFixed(1)} m`);
    }
    expect(pres).toEqual([]);
  });
});
