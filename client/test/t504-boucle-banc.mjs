// T504 : la vraie boucle du Louvre, à pied : place, rue de Rivoli, guichets de Rohan, cour Napoléon, guichets du Carrousel, quai, place ; et
// du jardin à la rue par la cour. Vrai moteur, vrai catalogue, vraies aires et vrais solides (`lieu/chaine-reelle.mjs`). Pas d'écran.
import { expect, vi } from 'vitest';

const M = vi.hoisted(() => ({ cars: [], pedSt: [{ x: 0, y: 0 }], remotes: [], net: { online: false } }));
vi.mock('../src/jeu/monde', () => ({ cars: M.cars, pedSt: M.pedSt, PED_N: 1 }));
vi.mock('../src/jeu/reseau', () => ({ remotes: M.remotes }));
vi.mock('../src/net', () => ({ net: M.net }));
vi.mock('../src/jeu/explosions', () => ({ placeLibre: () => true, aSaPlace: () => {} }));
import { makeCar, stepCar } from '@shared/car';
import { DEFAULT_WALKER, makeWalker } from '@shared/walker';
import { SPRINT } from '@shared/sprint';
import { dansAire, PORTES, ZONES } from '@shared/zones';
import { STATICS } from '@shared/world';
import { car as REGLAGE } from '../src/tuning';
import { gareesOuvertes } from '../src/zones/zones';
import { aller, B, DT, jardin, NOMS, pas, rang, rester, souffler, toutes, vues } from './lieu/chaine-reelle.mjs';
import { tranches } from './tranches';

// T1203 : 3 fichiers (`t504-boucle-1` à `t504-boucle-3.test.mjs`) se partagent ces essais dans l'ordre d'écriture, coupés avant les rangs
// de COUPES (durées mesurées) : aucun fichier ne retient à lui seul une machine de GitHub. Chaque morceau garde ses blocs et ses crochets.
const PARTS = 3, COUPES = [1, 4];
const T = tranches(PARTS, COUPES), { describe, it } = T;
/** Le morceau `part` : `essais(k)` pour chaque k de 0 à PARTS - 1, un par fichier. */
export const essais = part => T.jouer(part);

const BOUCLE = [[104, 165], [140, 179], [560, 179], [760, 178], [1040, 177], [1067, 170], [1068.3, 163.5], [1068.3, 160], [1070, 138], [1072, 122], [1080, 100], [1088, 60], [1092, 0], [1086, -14], [1078, -60], [1064, -100], [1063, -116], [1064.5, -131], [1062, -152], [1030, -158], [900, -168], [610, -176], [560, -172], [200, -172], [112, -168], [60, -150]];
const TOUR = ['rivoli', 'rohan', 'louvre', 'galerie', 'quai'], place = async () => { const s = makeWalker(60, 150, 0); await rester(s, 1); return s; };

describe('la boucle du Louvre', () => {
  for (const [nom, v] of [['en marchant', DEFAULT_WALKER.speed], ['en sprint', SPRINT.v]]) it(`${nom}, dans les deux sens : aucun piège, une barrière attendue 2,5 s au plus, deux lieux dessinés au plus (trois au carrefour du quai), rien ne part en vue`, async () => {
    const s = await place(), ordre = [], coince = []; let max = 0, attente = 0, pire = 0, av = null, n = 0;
    // T822 : au bout est du quai, `galerie` est un carrefour (`louvre` et `arts`, portes à 48 m) : ces trois-là, et eux seuls, se dessinent ensemble
    // presque immobile : contre la barrière d'une porte qui n'a pas fini de s'ouvrir, c'est une attente, bornée ; ailleurs, un piège
    B.voir = () => {
      const V = vues(); max = Math.max(max, V.length - (['galerie', 'louvre', 'arts'].every(k => V.includes(k)) ? 1 : 0)); if (B.ici !== ordre.at(-1)) ordre.push(B.ici);
      if (av && n++ > 60 && Math.hypot(s.x - av[0], s.y - av[1]) < 0.3 * v * DT) { if (PORTES.some(p => Math.abs((s.x - p.x) * p.nx + (s.y - p.y) * p.ny) < 1 && Math.hypot(s.x - p.x, s.y - p.y) < 22)) attente++; else coince.push([Math.round(s.x), Math.round(s.y)].join()); } else { pire = Math.max(pire, attente); attente = 0; }
      av = [s.x, s.y];
    };
    for (const [P, T] of [[BOUCLE, TOUR], [[...BOUCLE].reverse(), [...TOUR].reverse()]]) {
      ordre.length = 0; n = 0; const r = await aller(s, P, v); expect(r.saut).toBeLessThan(v * DT * 1.05 + 0.01); expect(ordre.filter(k => k >= 0).map(k => NOMS[k])).toEqual(T);
    }
    expect(coince.length, coince.join(' ')).toBeLessThan(5); expect(pire * DT).toBeLessThan(2.5);
    expect(max).toBe(2); expect(B.retraits).toEqual([]);
  }, 120000);
  it('du jardin à la rue de Rivoli et au quai, par la cour', async () => {
    const s = await jardin(), axe = [[620, 0], [642, 26], [690, 26], [706, 0], [975, 0.8], [1008, 3], [1016, -20], [1072, -20]];
    await aller(s, [...axe, ...BOUCLE.slice(4, 11).reverse()], 12); expect(NOMS[B.ici]).toBe('rohan'); await aller(s, [...BOUCLE.slice(5, 20)], 12); expect(NOMS[B.ici]).toBe('galerie');
  }, 60000);
  it('à chaque image, derrière chaque porte, le vrai lieu ou son image : jamais les deux, jamais aucun', async () => {
    const s = await place(), faux = new Set(); let vu = 0;
    B.voir = () => { const V = vues(); vu++; for (const [a, b] of [['louvre', 'rohan'], ['louvre', 'galerie'], ['rohan', 'louvre'], ['galerie', 'louvre']]) if (V.includes(a) && toutes(a, `loin-${b}`) !== +!V.includes(b)) faux.add(`${a} vers ${b}, x ${Math.round(s.x / 10) * 10}`); };
    await aller(s, BOUCLE, 12); await aller(s, [...BOUCLE].reverse(), 12); expect(vu).toBeGreaterThan(5000); expect([...faux]).toEqual([]);
  }, 60000);
  it('les quatre lieux sont ouverts et leurs six portes dans le graphe', () => {
    expect(TOUR.filter(n => ZONES[rang(n)].horsJeu)).toEqual([]);
    const P = PORTES.map(p => [p.a < 0 ? 'place' : NOMS[p.a], NOMS[p.b]].sort().join()); for (const [a, b] of [['place', 'rivoli'], ['rivoli', 'rohan'], ['rohan', 'louvre'], ['louvre', 'galerie'], ['galerie', 'quai'], ['quai', 'place']]) expect(P).toContain([a, b].sort().join());
  });
});

/** Conduit de point en point ; dit où la voiture reste sur place neuf secondes. */
async function conduire(c, points, vmax) {
  let long = 0;
  for (const [x, y] of points) {
    let fixe = 0, x0 = c.x, y0 = c.y;
    for (let i = 1; Math.hypot(x - c.x, y - c.y) > 4; i++) {
      let e = Math.atan2(y - c.y, x - c.x) - c.h; e = Math.atan2(Math.sin(e), Math.cos(e)); const v = Math.hypot(c.vx, c.vy);
      stepCar(c, { steer: Math.max(-1, Math.min(1, e * 2)), throttle: v < vmax ? 1 : 0, brake: v > vmax * 1.2 ? 0.5 : 0, handbrake: false }, REGLAGE, DT); pas(c); if (i % 4 === 0) await souffler();
      if (i % 60 === 0) { fixe = Math.hypot(c.x - x0, c.y - y0) < 0.5 ? fixe + 1 : 0; long = Math.max(long, fixe); x0 = c.x; y0 = c.y; if (fixe > 8) return { fin: `arrêtée en (${c.x.toFixed(1)}, ${c.y.toFixed(1)}), ${NOMS[B.ici] ?? 'place'}`, long }; }
    }
  }
  return { fin: '', long };
}
const NORD = [[104, 165], [140, 176], [560, 176], [760, 176], [1040, 175]], SUD = [[104, -164], [150, -168], [560, -170], [610, -174], [800, -175], [890, -170], [905, -168], [930, -166], [1000, -160], [1062, -152]];

describe('en voiture', () => {
  for (const [nom, p, P] of [['rue de Rivoli', [60, 150, 0.2], NORD], ['quai', [60, -150, -0.2], SUD]]) for (const v of [8, 16, 30]) it(`${nom}, de la place au Louvre à ${v} m/s`, async () => {
    const c = makeCar(...p), r = await conduire(c, P, v); expect(r.fin).toBe(''); expect(r.long).toBeLessThan(4);
  }, 60000);
  for (const [nom, k, p, P] of [['nord', 15, [1064, -92, -1.5], [[1064, -100], [1063, -116], [1064.5, -131], [1062, -150]]], ['sud', 20, [1050, -156, 0.5], [[1062, -146], [1064.5, -131], [1063, -116], [1064, -100]]]]) it(`sous les guichets du Carrousel, en venant du ${nom}`, async () => {
    const s = await place(); await aller(s, BOUCLE.slice(0, k), 12); const r = await conduire(makeCar(...p), P, 6); expect(r.fin).toBe(''); expect(r.long).toBeLessThan(4);
  }, 60000);
  it('pas sous les guichets de Rohan, trop étroits : arrêtée devant leurs potelets', async () => {
    const s = await place(); await aller(s, BOUCLE.slice(0, 5), 12); const r = await conduire(makeCar(1060, 176, 0), [[1067, 172], [1068, 160], [1070, 138]], 6); expect(r.fin).toMatch(/arrêtée en \(10(6[6-9]|70)\.\d, 16[3-7]\.\d\), rohan/);
  }, 60000);
  for (const [nom, x, y, P, L] of [['de Rivoli', 60, 150, BOUCLE.slice(0, 3), ['rivoli', 'rohan']], ['du quai', 60, -150, [...BOUCLE].reverse().slice(0, 4), ['quai', 'galerie']]]) it(`chaque voiture garée ${nom} se prend et quitte sa place, et aucune ne sort de la chaussée ouverte`, async () => {
    const s = makeWalker(x, y, 0); await rester(s, 1); await aller(s, P, 12); let r = 7; const alea = () => (r = (r * 16807) % 2147483647) / 2147483647, G = gareesOuvertes(), restees = [], A = L.flatMap(n => ZONES[rang(n)].aire), dehors = new Set();
    expect(vues()).toEqual(L); expect(G.length).toBeGreaterThan(30);
    for (const p of G) {
      // comme `jeu/garees.ts` : la voiture prise n'est plus un obstacle à sa place
      const ronds = STATICS.filter(q => q.tag === 'garee' && Math.hypot(q.x - p.x, q.y - p.y) < 2).map(q => [q, q.x]); expect(ronds.length).toBe(3); for (const [q] of ronds) q.x = 1e6;
      let loin = 0;
      // six essais au volant, quinze secondes chacun : au hasard, on peut se coincer entre un arbre et un réverbère
      for (let essai = 0; essai < 6 && loin < 12; essai++) {
        const c = makeCar(p.x, p.y, p.h); let gaz = 1, vire = 0, lent = 0;
        for (let i = 0; i < 60 * 15; i++) {
          if (i % 50 === 0) { vire = alea() * 2 - 1; if (alea() < 0.2) gaz = -gaz; }
          lent = Math.hypot(c.vx, c.vy) < 0.4 ? lent + 1 : 0; if (lent > 30) { gaz = -gaz; vire = alea() * 2 - 1; lent = 0; }
          stepCar(c, { steer: vire, throttle: Math.max(0, gaz), brake: Math.max(0, -gaz), handbrake: false }, REGLAGE, DT); loin = Math.max(loin, Math.hypot(c.x - p.x, c.y - p.y));
          if (!dansAire(c.x, c.y, -0.5)) dehors.add([Math.round(c.x), Math.round(c.y)].join());
        }
      }
      for (const [q, x0] of ronds) q.x = x0;
      if (loin < 12) restees.push([p.x, p.y].map(Math.round).join()); 
    }
    expect(restees).toEqual([]); expect([...dehors]).toEqual([]);
  }, 60000);
});

describe('sans le paquet de Rohan', () => {
  it('témoin : le paquet de Rohan absent, la porte tient et l\'on n\'atteint pas la cour', async () => {
    const s = await place(); B.bloque = 'rohan'; await expect(aller(s, BOUCLE.slice(0, 9), 12)).rejects.toThrow(/arrêté/); expect(NOMS[B.ici]).toBe('rivoli');
  }, 60000);
});
