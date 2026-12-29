// B1084 : au bord d'un bassin, un corps qui était dehors n'y est jamais porté (la trottinette entre la margelle et la haie des petits bassins des
// Tuileries), et personne n'en sort d'un bond, dans aucun lieu qui a un bassin. Même règle à pied, sur tout engin, à terre, poussé par une voiture.
import { afterEach, describe, expect, it } from 'vitest';
import { DEFAULT_WALKER, ecartBassin, horsVoitures, makeWalker, pousserHors, stepWalker, WALKER_R } from '@shared/walker';
import { makeCar } from '@shared/car';
import { makePeds, stepKnocked } from '@shared/peds';
import { fermerZone, ouvrirZone, staticGap } from '@shared/world';
import { dansAire, ZONES } from '@shared/zones';
import { GENRES } from '@shared/montures';
import { M_ROULE, makeMonture, pasTrott } from '@shared/trottinette';
import { charger } from './lieu/index.mjs';
import { LIEUX } from './bassins.mjs';

const DT = 1 / 60, ouvertes = [], autour = { cars: [], props: [], gens: [], n: 0 }, sprint = { ...DEFAULT_WALKER, speed: 9 };
// m en un pas : la poussée d'un contact (1), son pas de marche et celui de la sortie ; un engin y ajoute l'élan et les coins de sa caisse
const BOND = 1.2, BOND_ENGIN = 1.35;
const ouvrir = async n => { const { paquet } = await charger(n), Z = ZONES.find(z => z.nom === n); ouvrirZone(paquet.sim, Z.porte); ouvertes.push(Z); return paquet.sim.solides; };
afterEach(() => { for (const Z of ouvertes.splice(0)) fermerZone(Z.nom, Z.porte); });

/** Places tous les `pas` m autour des boîtes : dans l'eau que rien ne recouvre, et au sec à moins de 1,6 m d'elle, où un corps tient debout. */
function places(solides, pas) {
  const B = solides.filter(s => s.tag === 'zone-bassin'), autres = solides.filter(s => s.tag !== 'zone-bassin'), vus = new Set(), eau = [], bord = [];
  for (const s of B) {
    const r = Math.hypot(s.hw, s.hh) + 1.6;
    for (let x = Math.ceil((s.x - r) / pas) * pas; x <= s.x + r; x += pas) for (let y = Math.ceil((s.y - r) / pas) * pas; y <= s.y + r; y += pas) {
      const k = `${x} ${y}`; if (vus.has(k)) continue; vus.add(k);
      const e = ecartBassin(x, y); if (e > 1.6 || !dansAire(x, y, WALKER_R)) continue;
      if (e > 0) { if (tient(x, y)) bord.push([x, y]); } else if (autres.every(o => staticGap(o, x, y) > 0)) eau.push([x, y]);
    }
  }
  return { eau, bord };
}
/** Un seul calcul par lieu : rouvert, un lieu a les mêmes solides. */
const deja = new Map(), placesDe = async nom => { const S = await ouvrir(nom); return deja.get(nom) ?? deja.set(nom, places(S, 1)).get(nom); };
const tient = (x, y) => { const w = makeWalker(x, y, 0); pousserHors(w); return Math.hypot(w.x - x, w.y - y) < 1e-6; };
const tientEngin = (g, x, y, h) => GENRES[g].caisse.every(([av, co]) => tient(x + Math.cos(h) * av - Math.sin(h) * co, y + Math.sin(h) * av + Math.cos(h) * co));
const trier = (P, n) => P.filter((_, i) => i % Math.ceil(P.length / n) === 0);
/** Joue `n` pas ; rend s'il a touché l'eau, son plus grand déplacement en un pas, et le pas où il est dehors pour de bon. */
function jouer(w, n, pas) {
  let eau = false, bond = 0, dehors = 0;
  for (let i = 1; i <= n; i++) { const a = w.x, b = w.y; pas(w); bond = Math.max(bond, Math.hypot(w.x - a, w.y - b)); const e = ecartBassin(w.x, w.y); if (e <= 0) eau = true; if (e < 0.2) dehors = i; }
  return { eau, bond, dehors };
}
/** À pied (g = -1) ou sur l'engin g, manche tenu au cap h. */
function lancer(g, x, y, h, n, tenu = 1) {
  const w = makeWalker(x, y, h), c = Math.cos(h) * tenu, s = Math.sin(h) * tenu; w.z = 0;
  if (g < 0) return { w, ...jouer(w, n, q => stepWalker(q, c, s, sprint, [], DT)) };
  const m = makeMonture(); m.e = M_ROULE; m.genre = g;
  return { w, ...jouer(w, n, q => pasTrott(m, [], q, c, s, autour, DT)) };
}

export const tuileries = () => {
it('le cas relevé : la trottinette lancée sur la margelle, entre elle et la haie, reste dehors', async () => {
  await ouvrir('tuileries');
  const r = lancer(0, 544, 28.5, 0.79, 240);
  expect(r.eau, `finit en (${r.w.x.toFixed(1)} ; ${r.w.y.toFixed(1)})`).toBe(false);
  expect(r.bond).toBeLessThan(0.6);
});

it('petits bassins des Tuileries : manche tenu, à pied ou sur tout engin, on n\'entre pas dans l\'eau', { timeout: 120_000 }, async () => {
  const { bord } = await placesDe('tuileries'), P = bord.filter(([x, y]) => Math.hypot(x - 540, Math.abs(y) - 37) < 16), fautes = []; let n = 0;
  expect(P.length).toBeGreaterThan(60);
  for (let g = -1; g < GENRES.length; g++) for (const [x, y] of P) for (let k = 0; k < 8; k++) {
    const h = k * Math.PI / 4 + 0.005; n++;
    if (lancer(g, x, y, h, 150).eau) fautes.push([g, x, y, k]);
  }
  expect(n).toBeGreaterThan(4000); expect(fautes).toEqual([]);
});
};

export const pointeDuLouvre = () => it('un engin qui frotte la pointe d\'une margelle du Louvre n\'est pas jeté de l\'autre côté du bassin', async () => {
  await ouvrir('louvre');
  for (let g = 0; g < GENRES.length; g++) { const r = lancer(g, 1209, 4, 7 * Math.PI / 4 + 0.005, 150); expect(r.eau, GENRES[g].nom).toBe(false); expect(r.bond, GENRES[g].nom).toBeLessThan(BOND_ENGIN); }
});

export const bassins = lieux => describe.each(lieux)('bassins de %s', nom => {
  it('à pied : de l\'eau, on sort sans bond, manche lâché ou tenu, à terre aussi', { timeout: 120_000 }, async () => {
    const { eau } = await placesDe(nom), P = trier(eau, 150), sorties = [], bonds = []; expect(eau.length).toBeGreaterThan(20);
    for (const [x, y] of P) {
      const corps = makePeds(1, 1)[0]; corps.st = makeWalker(x, y, 0); corps.st.vx = 5; corps.down = 99;
      for (const r of [lancer(-1, x, y, x + y, 420, 0), lancer(-1, x, y, x + y, 420), jouer(corps.st, 420, () => stepKnocked(corps, DT))]) {
        if (r.bond > BOND) bonds.push([x, y, r.bond]); if (r.dehors >= 300) sorties.push([x, y]);
      }
    }
    expect(bonds).toEqual([]); expect(sorties).toEqual([]);
  });
  it('sur tout engin : du bord, ni dans l\'eau, ni jeté au loin ; de l\'eau, pas de bond', { timeout: 120_000 }, async () => {
    const { eau, bord } = await placesDe(nom), fautes = []; let n = 0;
    for (let g = 0; g < GENRES.length; g++) {
      for (const [x, y] of trier(bord, 40)) for (let k = 0; k < 8; k++) {
        const h = k * Math.PI / 4 + 0.005; if (!tientEngin(g, x, y, h)) continue;
        const r = lancer(g, x, y, h, 90); n++; if (r.eau || r.bond > BOND_ENGIN) fautes.push([GENRES[g].nom, x, y, k, r.eau, r.bond]);
      }
      for (const [x, y] of trier(eau, 20)) { const r = lancer(g, x, y, x + y, 420, 0); if (r.bond > BOND_ENGIN || r.dehors >= 300) fautes.push([GENRES[g].nom, x, y, 'eau', r.dehors, r.bond]); }
    }
    expect(n).toBeGreaterThan(400); expect(fautes).toEqual([]);
  });
  it('à terre lancé vers l\'eau, ou serré contre elle par une voiture, on n\'y entre pas', { timeout: 120_000 }, async () => {
    const { bord } = await placesDe(nom), fautes = [];
    for (const [x, y] of trier(bord, 100)) for (let k = 0; k < 8; k++) {
      const c = Math.cos(k * Math.PI / 4), s = Math.sin(k * Math.PI / 4), corps = makePeds(1, 1)[0]; corps.st = makeWalker(x, y, 0); corps.st.vx = 12 * c; corps.st.vy = 12 * s; corps.down = 3;
      const r = jouer(corps.st, 120, () => stepKnocked(corps, DT)); if (r.eau || r.bond > BOND) fautes.push([x, y, k, 'à terre', r.bond]);
      // la voiture avance sur lui à 6 m/s
      const w = makeWalker(x, y, 0), auto = makeCar(x - 5 * c, y - 5 * s, k * Math.PI / 4);
      const q = jouer(w, 60, () => { auto.x += c * 0.1; auto.y += s * 0.1; horsVoitures(w, [auto]); stepWalker(w, 0, 0, DEFAULT_WALKER, [auto], DT); }); if (q.eau) fautes.push([x, y, k, 'voiture', q.bond]);
    }
    expect(fautes).toEqual([]);
  });
});

export const listeComplete = () => it('la liste des lieux à bassin est complète', { timeout: 120_000 }, async () => {
  const avec = [];
  for (const Z of ZONES) if ((await charger(Z.nom)).paquet.sim.solides.some(s => s.tag === 'zone-bassin')) avec.push(Z.nom);
  expect(avec.sort()).toEqual(Object.values(LIEUX).flat().sort());
});
